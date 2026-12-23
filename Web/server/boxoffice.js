// The shared box office. Each edition is one text document in the database, in the
// same SEATCRAFT|1 format as the desktop app. A command locks the document, runs the
// very same controller and rules the browser uses, and saves the result.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { AppController } from '../public/js/controller.js';
import { FileStore, fail } from '../public/js/core.js';

export const EDITIONS = ['demo', 'production'];
const HOUR = 3600e3, SESSION = 7 * 24 * HOUR, MAX_GUEST_SEATS = 10;
const LIMITS = { login: { window: HOUR / 4, perIp: 10, total: 200 }, book: { window: HOUR, perIp: 60, total: 2000 } };

const sha = (s) => createHash('sha256').update(s).digest('hex');
const same = (a, b) => timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const text = (v, max) => typeof v === 'string' && v.length <= max;
const hashPassword = (p, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(p, salt, 64).toString('hex')}`;

function officeFrom(body, edition) {
  let current = body;
  const app = new AppController({ getItem: () => current, setItem: (_, v) => { current = v; } }, edition === 'demo');
  if (app.loadError) throw new Error(app.loadError);
  return { app, body: () => current };
}

// What a guest may see: no drafts, no names, no cancelled bookings, except their own.
function guestView(manager, mine) {
  const own = (b) => mine.has(`${b.eventId}/${b.id}`);
  return FileStore.serialize({
    venues: manager.venues,
    events: manager.events.filter((e) => e.isOnSale),
    bookings: manager.bookings.filter((b) => own(b) || b.isConfirmed).map((b) => own(b) ? b
      : { id: b.id, eventId: b.eventId, isConfirmed: true, tickets: b.tickets, customer: { name: 'Reserved' } }),
  });
}

export class BoxOffice {
  constructor(connect, setupCode, editions = EDITIONS) { Object.assign(this, { connect, setupCode, editions, db: null }); }

  // Connects on first use. If the database is away, the next request tries again.
  start() { return this.starting ||= this.#init().catch((e) => { this.starting = null; throw e; }); }

  async #init() {
    this.db = await this.connect();
    for (const edition of this.editions) {
      const [row] = await this.db.tx((q) => q('SELECT edition FROM documents WHERE edition = ?', [edition]));
      if (row) continue;
      const first = officeFrom(null, edition).body();
      await this.db.tx((q) => q('INSERT INTO documents (edition, version, body) VALUES (?, 1, ?)', [edition, first]))
        .catch(() => {}); // another process created it at the same moment
    }
  }

  async #isOrganizer(q, session) {
    if (!session) return false;
    const [s] = await q('SELECT expires FROM sessions WHERE id = ?', [sha(session)]);
    return !!s && Number(s.expires) > Date.now();
  }
  async #mine(q, edition, guest) {
    const rows = await q('SELECT event_id, booking_id FROM owners WHERE edition = ? AND guest = ?', [edition, sha(guest)]);
    return new Set(rows.map((r) => `${r.event_id}/${r.booking_id}`));
  }
  async #tooMany(q, kind, ip) {
    const { window, perIp, total } = LIMITS[kind], since = Date.now() - window;
    const [mine] = await q('SELECT COUNT(*) AS n FROM attempts WHERE kind = ? AND ip = ? AND at > ?', [kind, sha(ip), since]);
    const [all] = await q('SELECT COUNT(*) AS n FROM attempts WHERE kind = ? AND at > ?', [kind, since]);
    return Number(mine.n) >= perIp || Number(all.n) >= total;
  }
  async #note(q, kind, ip) {
    await q('DELETE FROM attempts WHERE at < ?', [Date.now() - HOUR]);
    await q('INSERT INTO attempts (kind, ip, at) VALUES (?, ?, ?)', [kind, sha(ip), Date.now()]);
  }
  async #state(q, { edition, guest, session }, seen) {
    const [doc] = await q('SELECT version, body FROM documents WHERE edition = ?', [edition]);
    const organizer = await this.#isOrganizer(q, session);
    const version = `${doc.version}${organizer ? 'o' : 'g'}`;
    if (seen === version) return { version, unchanged: true };
    const [password] = await q('SELECT name FROM settings WHERE name = ?', ['password']);
    const mine = await this.#mine(q, edition, guest);
    return {
      version, organizer, ready: !!password, mine: [...mine],
      text: organizer ? doc.body : guestView(officeFrom(doc.body, edition).app.m, mine),
    };
  }
  state(who, seen) { return this.db.tx((q) => this.#state(q, who, seen)); }

  // Runs one command; the answer always carries the state after it.
  async command(who, name, args) {
    const result = await this.db.tx((q) => this.#run(q, who, name, args || {}));
    return { result, state: await this.state(who) };
  }
  async #run(q, who, name, a) {
    const { edition, guest, ip } = who;
    // Locking the document first makes every command wait its turn.
    const [doc] = await q(`SELECT version, body FROM documents WHERE edition = ?${this.db.lock}`, [edition]);
    const organizer = await this.#isOrganizer(q, who.session), office = officeFrom(doc.body, edition), { app } = office;
    let result;

    if (name === 'book') {
      if (!text(a.eventId, 20) || !text(a.name, 200) || !text(a.requestId, 40) || !a.requestId || !Array.isArray(a.seats) || a.seats.length > 200 || !a.seats.every((s) => text(s, 5)))
        return fail('That booking could not be read.');
      // The same request sent twice (a retry after a lost connection) is the same booking.
      const [done] = await q('SELECT event_id, booking_id FROM owners WHERE edition = ? AND guest = ? AND request_id = ?', [edition, sha(guest), a.requestId]);
      if (done) return { ok: true, message: 'Booking confirmed.', bookingId: done.booking_id };
      if (!organizer) {
        if (!app.event(a.eventId)?.onSale) return fail('That event could not be found.');
        if (a.seats.length > MAX_GUEST_SEATS) return fail(`One booking can have at most ${MAX_GUEST_SEATS} seats.`);
        if (await this.#tooMany(q, 'book', ip)) return fail('Too many bookings from this connection. Please try again in an hour.');
      }
      const { ok, message, bookingId } = app.confirmBooking(a.eventId, a.name, a.seats);
      result = { ok, message, bookingId };
      if (ok) {
        await q('INSERT INTO owners (edition, guest, request_id, event_id, booking_id) VALUES (?, ?, ?, ?, ?)', [edition, sha(guest), a.requestId, a.eventId, bookingId]);
        await this.#note(q, 'book', ip);
      }
    } else if (name === 'cancel') {
      if (!text(a.eventId, 20) || !text(a.bookingId, 20)) return fail('That booking could not be read.');
      if (!organizer && !(await this.#mine(q, edition, guest)).has(`${a.eventId}/${a.bookingId}`)) return fail('Only the organizer can cancel this booking.');
      result = app.cancelBooking(a.eventId, a.bookingId);
    } else {
      if (!organizer) return fail('Please sign in as organizer first.');
      if (name === 'publish' && text(a.eventId, 20)) result = app.publishEvent(a.eventId);
      else if (name === 'fix' && text(a.eventId, 20) && text(a.venueId, 20) && Number.isInteger(a.start) && Number.isInteger(a.end)) result = app.applyFix(a);
      else if (name === 'create' && ['title', 'category', 'date', 'start', 'end', 'venueId', 'vipPrice', 'regularPrice'].every((k) => text(a[k], 120))) result = app.createEvent(a);
      else return fail('That request could not be read.');
    }

    if (result.ok) {
      // Never store something that could not be opened again.
      const check = FileStore.parse(office.body());
      if (!check.ok) { console.error('Rejected change:', check.message); throw new Error('unreadable result'); }
      await q('UPDATE documents SET version = version + 1, body = ? WHERE edition = ?', [office.body(), edition]);
    }
    return result;
  }

  // ------------------------------------------------------------- organizer
  async #open(q) {
    const id = randomBytes(32).toString('hex');
    await q('DELETE FROM sessions WHERE expires < ?', [Date.now()]);
    await q('INSERT INTO sessions (id, expires) VALUES (?, ?)', [sha(id), Date.now() + SESSION]);
    return { ok: true, message: '', session: id, maxAge: SESSION / 1000 };
  }
  login(ip, password) {
    return this.db.tx(async (q) => {
      if (await this.#tooMany(q, 'login', ip)) return fail('Too many attempts. Please wait 15 minutes and try again.');
      const [row] = await q('SELECT value FROM settings WHERE name = ?', ['password']);
      if (row && text(password, 200) && same(hashPassword(password, row.value.split(':')[0]), row.value)) return this.#open(q);
      await this.#note(q, 'login', ip);
      return fail('That password is not right.');
    });
  }
  // The first password needs the setup code. Once a password exists, the code does nothing.
  setup(ip, code, password) {
    return this.db.tx(async (q) => {
      if (await this.#tooMany(q, 'login', ip)) return fail('Too many attempts. Please wait 15 minutes and try again.');
      const [row] = await q('SELECT name FROM settings WHERE name = ?', ['password']);
      if (row) return fail('The organizer password is already set. Please sign in.');
      if (!this.setupCode || !text(code, 200) || !same(code, this.setupCode)) { await this.#note(q, 'login', ip); return fail('This setup link is not valid.'); }
      if (!text(password, 200) || password.length < 10) return fail('Please use at least 10 characters.');
      await q('INSERT INTO settings (name, value) VALUES (?, ?)', ['password', hashPassword(password)]);
      return this.#open(q);
    });
  }
  logout(session) { return this.db.tx(async (q) => { if (session) await q('DELETE FROM sessions WHERE id = ?', [sha(session)]); return { ok: true }; }); }
}
