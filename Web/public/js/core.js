// SeatCraft core — a one-to-one port of the C++ classes in Source/src/core.
// Every booking and scheduling rule lives here. No DOM, no storage: the file
// runs unchanged in the browser and in Node (see tests/acceptance.mjs).

export const ok = (message = '') => ({ ok: true, message });
export const fail = (message) => ({ ok: false, message });

// ------------------------------------------------------------------ helpers
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const util = {
  parseInt(s) { return /^\d{1,9}$/.test(s) ? Number(s) : null; },
  formatId: (prefix, n) => `${prefix}-${String(n).padStart(4, '0')}`,
  parseIdNumber(id, prefix) {
    if (!id.startsWith(prefix + '-')) return -1;
    const n = util.parseInt(id.slice(prefix.length + 1));
    return n === null || n <= 0 ? -1 : n;
  },
  // "15:00" -> 900 minutes after midnight, or null
  parseTime(t) {
    const m = /^(\d\d):(\d\d)$/.exec(t);
    if (!m || +m[1] > 23 || +m[2] > 59) return null;
    return +m[1] * 60 + +m[2];
  },
  formatTime: (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`,
  isValidDate(ymd) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(ymd);
    if (!m) return false;
    const [y, mo, d] = [+m[1], +m[2], +m[3]];
    if (y < 2000 || y > 2100 || mo < 1 || mo > 12) return false;
    return d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
  },
  dateParts(ymd) {
    const [y, m, d] = ymd.split('-').map(Number);
    return { y, m, d, weekday: DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()], month: MONTHS[m - 1] };
  },
  formatDate(ymd) {
    if (!util.isValidDate(ymd)) return ymd;
    const p = util.dateParts(ymd);
    return `${p.weekday} ${p.d} ${p.month} ${p.y}`;
  },
  addDays(ymd, n) {
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
  },
  formatMoney: (n) => (n < 0 ? '-Rs ' : 'Rs ') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','),
  hasForbiddenChars: (s) => /[|\n\r]/.test(s),
};

// ------------------------------------------------------------------ tickets
// Ticket is abstract; the concrete class decides the category (polymorphism).
export class Ticket {
  #price;
  constructor(id, seatId, price) {
    if (new.target === Ticket) throw new TypeError('Ticket is abstract');
    this.id = id; this.seatId = seatId; this.#price = price;
  }
  // Fixed when the booking is confirmed, so later price changes never alter it.
  calculatePrice() { return this.#price; }
  get category() { throw new Error('abstract'); }
  static create(category, id, seatId, price) {
    return category === 'VIP' ? new VIPTicket(id, seatId, price) : new RegularTicket(id, seatId, price);
  }
}
export class RegularTicket extends Ticket { get category() { return 'Regular'; } }
export class VIPTicket extends Ticket { get category() { return 'VIP'; } }

// ------------------------------------------------------------------- venues
const FAN_RADII = [430, 478, 546, 594, 642, 690, 738, 786];      // gap after B = cross aisle
const TIER_RADII = [230, 274, 318, 362, 406, 450, 494, 538];
const FAN_DISTANCE = [4.0, 5.0, 6.4, 7.4, 8.4, 9.4, 10.4, 11.4];

export class Venue {
  constructor(id, name, layout, rows, seatsPerRow, vipRows, aisleAfter) {
    Object.assign(this, { id, name, layout, rows, seatsPerRow, vipRows, aisleAfter });
    Object.freeze(this);
  }
  get capacity() { return this.rows.length * this.seatsPerRow; }
  get vipCapacity() { return this.vipRows.length * this.seatsPerRow; }
  get regularRows() { return [...this.rows].filter((r) => !this.vipRows.includes(r)).join(''); }

  static parseSeatId(seatId) {
    const m = /^([A-Z])([1-9]\d{0,8})$/.exec(seatId);
    return m ? { row: m[1], number: +m[2] } : null;
  }
  rowIndex(row) { return this.rows.indexOf(row); }
  hasSeat(seatId) {
    const s = Venue.parseSeatId(seatId);
    return !!s && this.rowIndex(s.row) >= 0 && s.number <= this.seatsPerRow;
  }
  categoryOf(seatId) { return this.vipRows.includes(seatId[0]) ? 'VIP' : 'Regular'; }

  // Seat centre inside a 920 x 470 plan plus the rotation that faces the stage.
  pose(rowIndex, seatNo) {
    const left = seatNo <= this.aisleAfter;
    if (this.layout === 'FLAT') {
      const mid = (this.seatsPerRow + 1) / 2;
      return { x: 460 + (seatNo - mid) * 54 + (left ? -22 : 22), y: 160 + rowIndex * 66, rotation: 0 };
    }
    const fan = this.layout === 'FAN';
    const r = (fan ? FAN_RADII : TIER_RADII)[rowIndex];
    const cy = fan ? -270 : -20, pitch = fan ? 44 : 36, halfAisle = fan ? 17 : 18;
    const k = left ? this.aisleAfter - seatNo : seatNo - this.aisleAfter - 1;
    const a = (left ? -1 : 1) * (halfAisle + (k + 0.5) * pitch) / r;
    return { x: 460 + r * Math.sin(a), y: cy + r * Math.cos(a), rotation: -a * 180 / Math.PI };
  }
  distanceToStageMetres(row) {
    const i = this.rowIndex(row);
    if (i < 0) return 0;
    if (this.layout === 'FAN') return FAN_DISTANCE[i];
    return this.layout === 'FLAT' ? 3 + 1.2 * i : 5 + 1.5 * i;
  }
  // Rows in the order "Best seats together" tries them.
  preferredRows(pref) {
    if (pref === 'VIP') return this.vipRows;
    const regular = this.regularRows;
    if (pref === 'Regular') return regular;
    // Any: first regular row, the VIP row behind the front, then the rest.
    return [...new Set([regular[0], this.vipRows.at(-1), ...regular, ...this.vipRows])].filter(Boolean).join('');
  }
  validate() {
    if (!this.id || !this.name) return fail('Venue needs an ID and a name.');
    if (!this.rows || this.rows.length > 8) return fail(`Venue ${this.id} must have 1 to 8 rows.`);
    if (!/^[A-Z]+$/.test(this.rows) || new Set(this.rows).size !== this.rows.length)
      return fail(`Venue ${this.id} has invalid or repeated row letters.`);
    if ([...this.vipRows].some((r) => !this.rows.includes(r))) return fail(`Venue ${this.id} lists a VIP row that does not exist.`);
    if (this.seatsPerRow < 2 || this.seatsPerRow > 20) return fail(`Venue ${this.id} must have 2 to 20 seats per row.`);
    if (this.aisleAfter < 1 || this.aisleAfter >= this.seatsPerRow) return fail(`Venue ${this.id} has its aisle outside the row.`);
    return ok();
  }
}

// ------------------------------------------------------------------- events
// Only the managers in this module hold these keys, which stands in for the
// C++ "friend" rule: nothing else can move, publish or cancel anything.
const MOVE = Symbol('moveTo'), SET_STATUS = Symbol('setStatus');

export class Event {
  #start; #end; #venueId; #onSale;
  constructor(id, title, category, date, start, end, venueId, vipPrice, regularPrice, onSale) {
    Object.assign(this, { id, title, category, date, vipPrice, regularPrice });
    this.#start = start; this.#end = end; this.#venueId = venueId; this.#onSale = onSale;
  }
  get start() { return this.#start; }
  get end() { return this.#end; }
  get venueId() { return this.#venueId; }
  get isOnSale() { return this.#onSale; }
  priceFor(category) { return category === 'VIP' ? this.vipPrice : this.regularPrice; }
  get timeRange() { return `${util.formatTime(this.start)} – ${util.formatTime(this.end)}`; }
  get displayDate() { return util.formatDate(this.date); }

  // Same venue, same date, overlapping [start, end). Back-to-back is fine.
  clashesWith(o) {
    return this.id !== o.id && this.venueId === o.venueId && this.date === o.date && this.start < o.end && o.start < this.end;
  }
  validate() {
    if (!this.id || !this.title) return fail('An event needs an ID and a title.');
    if (util.hasForbiddenChars(this.title) || util.hasForbiddenChars(this.category))
      return fail(`Event ${this.id} contains a "|" or a line break.`);
    if (!util.isValidDate(this.date)) return fail(`Event ${this.id} has an invalid date.`);
    if (this.start < 0 || this.end > 1440 || this.end <= this.start) return fail(`Event ${this.id} must end after it starts, on the same day.`);
    if (!(this.vipPrice > 0) || !(this.regularPrice > 0)) return fail(`Event ${this.id} needs positive prices.`);
    return ok();
  }
  [MOVE](venueId, start, end) { this.#venueId = venueId; this.#start = start; this.#end = end; }
  [SET_STATUS](onSale) { this.#onSale = onSale; }
}

// ----------------------------------------------------------------- bookings
export class Customer {
  constructor(name) { this.name = name; }
  static validateName(name) {
    const t = name.trim();
    if (!t) return fail('Please enter the customer name.');
    if (t.length > 60) return fail('The customer name can be at most 60 characters.');
    if (util.hasForbiddenChars(t)) return fail('Please remove the "|" character or line breaks from the name.');
    return ok();
  }
}

// A booking owns its customer and one ticket per seat. Cancellation is whole-booking only.
export class Booking {
  #confirmed;
  constructor(id, eventId, customer, confirmed = true) {
    Object.assign(this, { id, eventId, customer, tickets: [] });
    this.#confirmed = confirmed;
  }
  get isConfirmed() { return this.#confirmed; }
  get seatIds() { return this.tickets.map((t) => t.seatId); }
  total() { return this.tickets.reduce((sum, t) => sum + t.calculatePrice(), 0); }
  addTicket(t) { this.tickets.push(t); }
  [SET_STATUS](confirmed) { this.#confirmed = confirmed; }
}

const joinAnd = (items) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

export class BookingManager {
  #venues = []; #events = []; #bookings = []; #saveHook = null;

  // Runs after every change. If it fails the change is undone, so success is
  // only ever shown after a real save.
  setSaveHook(hook) { this.#saveHook = hook; }
  persist() { return this.#saveHook ? this.#saveHook(this) : ok(); }

  // ---- setup
  addVenue(v) {
    const r = v.validate();
    if (!r.ok) return r;
    if (this.venue(v.id)) return fail(`Venue ${v.id} is listed twice.`);
    this.#venues.push(v);
    return ok();
  }
  addEvent(e) {
    const r = e.validate();
    if (!r.ok) return r;
    if (this.event(e.id)) return fail(`Event ${e.id} is listed twice.`);
    if (!this.venue(e.venueId)) return fail(`Event ${e.id} refers to an unknown venue ${e.venueId}.`);
    this.#events.push(e);
    return ok();
  }
  restoreBooking(b) {
    const e = this.event(b.eventId);
    if (!e) return fail(`Booking ${b.id} refers to an unknown event ${b.eventId}.`);
    if (util.parseIdNumber(b.id, 'BKG') < 0) return fail(`Booking ID ${b.id} is not valid.`);
    if (this.booking(b.eventId, b.id)) return fail(`Booking ${b.id} appears twice for ${b.eventId}.`);
    const nameOk = Customer.validateName(b.customer.name);
    if (!nameOk.ok) return fail(`Booking ${b.id}: ${nameOk.message}`);
    if (!b.tickets.length) return fail(`Booking ${b.id} has no tickets.`);

    const v = this.venue(e.venueId), taken = this.bookedSeats(e.id), seats = new Set();
    const ticketIds = new Set(this.bookingsFor(e.id).flatMap((o) => o.tickets.map((t) => t.id)));
    for (const t of b.tickets) {
      if (util.parseIdNumber(t.id, 'TKT') < 0) return fail(`Ticket ID ${t.id} is not valid.`);
      if (ticketIds.has(t.id)) return fail(`Ticket ${t.id} appears twice for ${e.id}.`);
      ticketIds.add(t.id);
      if (!v.hasSeat(t.seatId)) return fail(`Ticket ${t.id} uses seat ${t.seatId}, which does not exist in ${v.name}.`);
      if (v.categoryOf(t.seatId) !== t.category) return fail(`Ticket ${t.id} has the wrong category for seat ${t.seatId}.`);
      if (t.calculatePrice() <= 0) return fail(`Ticket ${t.id} has no price.`);
      if (seats.has(t.seatId)) return fail(`Booking ${b.id} lists seat ${t.seatId} twice.`);
      seats.add(t.seatId);
      if (b.isConfirmed && taken.has(t.seatId)) return fail(`Seat ${t.seatId} has two confirmed tickets for ${e.id}.`);
    }
    this.#bookings.push(b);
    return ok();
  }

  // ---- queries
  get venues() { return [...this.#venues]; }
  get events() { return [...this.#events]; }
  get bookings() { return [...this.#bookings]; }
  venue(id) { return this.#venues.find((v) => v.id === id) || null; }
  event(id) { return this.#events.find((e) => e.id === id) || null; }
  venueOf(eventId) { const e = this.event(eventId); return e ? this.venue(e.venueId) : null; }
  bookingsFor(eventId) { return this.#bookings.filter((b) => b.eventId === eventId); }
  booking(eventId, id) { return this.#bookings.find((b) => b.eventId === eventId && b.id === id) || null; }
  bookingCount(eventId) { return this.bookingsFor(eventId).length; }

  // Always rebuilt from confirmed bookings (one source of truth).
  bookedSeats(eventId) {
    return new Set(this.bookingsFor(eventId).filter((b) => b.isConfirmed).flatMap((b) => b.seatIds));
  }
  isSeatBooked(eventId, seatId) { return this.bookedSeats(eventId).has(seatId); }

  summary(eventId) {
    const s = { capacity: 0, confirmedSeats: 0, remaining: 0, vipCapacity: 0, vipOpen: 0, regularOpen: 0, confirmedValue: 0, confirmedBookings: 0, cancelledBookings: 0 };
    const v = this.venueOf(eventId);
    if (!v) return s;
    s.capacity = v.capacity; s.vipCapacity = v.vipCapacity;
    let vipBooked = 0;
    for (const b of this.bookingsFor(eventId)) {
      if (!b.isConfirmed) { s.cancelledBookings++; continue; }
      s.confirmedBookings++;
      s.confirmedValue += b.total();
      s.confirmedSeats += b.tickets.length;
      vipBooked += b.tickets.filter((t) => t.category === 'VIP').length;
    }
    s.remaining = s.capacity - s.confirmedSeats;
    s.vipOpen = s.vipCapacity - vipBooked;
    s.regularOpen = s.remaining - s.vipOpen;
    return s;
  }

  // Matches booking ID, customer name or event title. Newest first.
  search(query) {
    const q = query.trim().toLowerCase();
    return this.#bookings.filter((b) => !q || [b.id, b.customer.name, this.event(b.eventId)?.title || '']
      .some((x) => x.toLowerCase().includes(q))).reverse();
  }

  // Best block of adjacent open seats, never across the aisle.
  bestTogether(eventId, quantity, pref = 'Any') {
    const v = this.venueOf(eventId);
    if (!v || quantity < 1) return [];
    const taken = this.bookedSeats(eventId), mid = (v.seatsPerRow + 1) / 2;
    for (const row of v.preferredRows(pref)) {
      let best = [], bestScore = Infinity;
      for (const [from, to] of [[1, v.aisleAfter], [v.aisleAfter + 1, v.seatsPerRow]]) {
        for (let start = from; start + quantity - 1 <= to; ++start) {
          const nums = Array.from({ length: quantity }, (_, i) => start + i);
          if (nums.some((n) => taken.has(row + n))) continue;
          const score = nums.reduce((a, n) => a + Math.abs(n - mid), 0);
          if (score < bestScore) { bestScore = score; best = nums.map((n) => row + n); }
        }
      }
      if (best.length) return best;
    }
    return [];
  }

  // IDs continue after the highest saved ID of the event, cancelled ones included.
  #highest(eventId, tickets) {
    const nums = this.bookingsFor(eventId).flatMap((b) => tickets
      ? b.tickets.map((t) => util.parseIdNumber(t.id, 'TKT')) : [util.parseIdNumber(b.id, 'BKG')]);
    return Math.max(0, ...nums);
  }
  nextBookingId(eventId) { return util.formatId('BKG', this.#highest(eventId, false) + 1); }
  nextTicketId(eventId) { return util.formatId('TKT', this.#highest(eventId, true) + 1); }
  nextEventId() {
    const high = Math.max(0, ...this.#events.map((e) => +(/^EVT(\d{1,9})$/.exec(e.id)?.[1] || 0)));
    return 'EVT' + String(high + 1).padStart(2, '0');
  }

  // ---- commands
  createBooking(eventId, customerName, seatIds) {
    const e = this.event(eventId);
    if (!e) return fail('That event could not be found.');
    if (!e.isOnSale) return fail(`Tickets for ${e.title} are not on sale yet.`);
    const nameOk = Customer.validateName(customerName);
    if (!nameOk.ok) return nameOk;
    if (!seatIds.length) return fail('Choose at least one seat to continue.');

    const v = this.venue(e.venueId), taken = this.bookedSeats(eventId), seen = new Set();
    for (const s of seatIds) {
      if (!v.hasSeat(s)) return fail(`Seat ${s} does not exist in ${v.name}.`);
      if (seen.has(s)) return fail(`Seat ${s} was selected twice.`);
      seen.add(s);
      if (taken.has(s)) return fail(`Seat ${s} is already booked. Please choose another seat.`);
    }
    const ordered = sortSeats(v, seatIds);
    const b = new Booking(this.nextBookingId(eventId), eventId, new Customer(customerName.trim()));
    let ticketNo = this.#highest(eventId, true) + 1;
    for (const s of ordered) {
      const c = v.categoryOf(s);
      b.addTicket(Ticket.create(c, util.formatId('TKT', ticketNo++), s, e.priceFor(c)));
    }
    this.#bookings.push(b);
    const saved = this.persist();
    if (!saved.ok) {
      this.#bookings.pop();
      return fail('The booking could not be saved, so it was not confirmed. ' + saved.message);
    }
    return { ...ok(`Booking ${b.id} confirmed for ${b.customer.name}: ${joinAnd(ordered)} (${util.formatMoney(b.total())}).`), bookingId: b.id };
  }

  cancelBooking(eventId, bookingId) {
    const id = bookingId.trim(), b = this.booking(eventId, id);
    if (!b) return fail(`No booking ${id} was found for this event.`);
    if (!b.isConfirmed) return fail(`Booking ${b.id} is already cancelled.`);
    b[SET_STATUS](false);
    const saved = this.persist();
    if (!saved.ok) {
      b[SET_STATUS](true);
      return fail('The cancellation could not be saved, so the booking is unchanged. ' + saved.message);
    }
    return ok(`Booking ${b.id} cancelled. ${joinAnd(b.seatIds)}${b.seatIds.length > 1 ? ' are' : ' is'} available again.`);
  }

  createEvent(e) {
    const added = this.addEvent(e);
    if (!added.ok) return added;
    const saved = this.persist();
    if (!saved.ok) { this.#events.pop(); return fail('The new event could not be saved. ' + saved.message); }
    return ok(`${e.title} was added as ${e.isOnSale ? 'on sale.' : 'a draft.'}`);
  }
}

// Front-to-back, then left-to-right.
export function sortSeats(venue, seats) {
  return [...seats].sort((a, b) => venue.rowIndex(a[0]) - venue.rowIndex(b[0]) || +a.slice(1) - +b.slice(1));
}

// ---------------------------------------------------------------- schedule
export class ScheduleManager {
  constructor(manager) { this.m = manager; }

  findConflicts() {
    const ev = this.m.events, out = [];
    ev.forEach((a, i) => ev.slice(i + 1).forEach((b) => {
      if (!a.clashesWith(b)) return;
      const overlapStart = Math.max(a.start, b.start), overlapEnd = Math.min(a.end, b.end);
      out.push({ firstEventId: a.id, secondEventId: b.id, venueId: a.venueId, date: a.date, overlapStart, overlapEnd, minutes: overlapEnd - overlapStart });
    }));
    return out;
  }
  conflictsFor(id) { return this.findConflicts().filter((c) => c.firstEventId === id || c.secondEventId === id); }
  // An event with any bookings is locked: its time and venue are promised to guests.
  isLocked(id) { return this.m.bookingCount(id) > 0; }

  clashesFor(eventId, venueId, start, end) {
    const me = this.m.event(eventId);
    if (!me) return [];
    return this.m.events.filter((o) => o.id !== eventId && o.venueId === venueId && o.date === me.date && start < o.end && o.start < end).map((o) => o.id);
  }

  // Ways to clear one conflict by moving the event that is not locked.
  suggestFixes(c) {
    const a = this.m.event(c.firstEventId), b = this.m.event(c.secondEventId), fixes = [];
    if (!a || !b) return fixes;
    const la = this.isLocked(a.id), lb = this.isLocked(b.id);
    if (la && lb) return fixes;                       // needs a manual decision
    let mover, anchor;
    if (la) [mover, anchor] = [b, a];
    else if (lb) [mover, anchor] = [a, b];
    else if (!b.isOnSale || (a.isOnSale && b.start >= a.start)) [mover, anchor] = [b, a];
    else [mover, anchor] = [a, b];
    const duration = mover.end - mover.start, T = util.formatTime, here = this.m.venue(mover.venueId);

    // 1) Same venue, first free slot after the anchor ends.
    let start = anchor.end;
    for (let guard = 0; guard < 20 && start + duration <= 1440; ++guard) {
      const hit = this.clashesFor(mover.id, mover.venueId, start, start + duration);
      if (!hit.length) {
        fixes.push({ eventId: mover.id, venueId: mover.venueId, start, end: start + duration,
          description: `Start ${mover.title} at ${T(start)} in ${here.name} (${T(start)}–${T(start + duration)}), right after ${anchor.title} ends.` });
        break;
      }
      const next = Math.max(start, ...hit.map((id) => this.m.event(id).end));
      if (next === start) break;
      start = next;
    }
    // 2) Same time, any other venue that is free.
    for (const v of this.m.venues) {
      if (v.id !== mover.venueId && !this.clashesFor(mover.id, v.id, mover.start, mover.end).length)
        fixes.push({ eventId: mover.id, venueId: v.id, start: mover.start, end: mover.end,
          description: `Move ${mover.title} to ${v.name} at the same time (${mover.timeRange}) — ${v.capacity} seats.` });
    }
    // 3) Same venue, finishing just before the anchor starts.
    const early = anchor.start - duration;
    if (early >= 480 && !this.clashesFor(mover.id, mover.venueId, early, anchor.start).length)
      fixes.push({ eventId: mover.id, venueId: mover.venueId, start: early, end: anchor.start,
        description: `Start ${mover.title} earlier, ${T(early)}–${T(anchor.start)}, before ${anchor.title}.` });
    return fixes;
  }

  reschedule(eventId, venueId, start, end) {
    const e = this.m.event(eventId);
    if (!e) return fail('That event could not be found.');
    if (this.isLocked(eventId)) return fail(`${e.title} already has bookings, so its time and venue can't be changed.`);
    const v = this.m.venue(venueId);
    if (!v) return fail('That venue could not be found.');
    if (start < 0 || end > 1440 || end <= start) return fail('The event must end after it starts, on the same day.');
    const hit = this.clashesFor(eventId, venueId, start, end);
    if (hit.length) return fail(`That time clashes with ${this.m.event(hit[0]).title} in ${v.name}.`);
    const old = [e.venueId, e.start, e.end];
    e[MOVE](venueId, start, end);
    const saved = this.m.persist();
    if (!saved.ok) { e[MOVE](...old); return fail('The schedule change could not be saved. ' + saved.message); }
    return ok(`${e.title} now runs ${e.timeRange} in ${v.name}.`);
  }
  apply(fix) { return this.reschedule(fix.eventId, fix.venueId, fix.start, fix.end); }

  publish(eventId) {
    const e = this.m.event(eventId);
    if (!e) return fail('That event could not be found.');
    if (e.isOnSale) return fail(`${e.title} is already on sale.`);
    const [c] = this.conflictsFor(eventId);
    if (c) {
      const other = c.firstEventId === eventId ? c.secondEventId : c.firstEventId;
      return fail(`Resolve the clash with ${this.m.event(other).title} before publishing.`);
    }
    e[SET_STATUS](true);
    const saved = this.m.persist();
    if (!saved.ok) { e[SET_STATUS](false); return fail('Publishing could not be saved. ' + saved.message); }
    return ok(`${e.title} is now on sale.`);
  }
}

// ----------------------------------------------------------------- storage
// Same text format as the desktop app's seatcraft.txt, so files are interchangeable.
// `storage` is anything with getItem / setItem (localStorage in the browser).
export class FileStore {
  constructor(storage, path) { this.storage = storage; this.path = path; }
  read() { try { return this.storage.getItem(this.path); } catch { return null; } }
  exists() { return this.read() !== null; }

  load() {
    const text = this.read();
    if (text === null) return fail(`Could not open ${this.path}.`);
    const r = FileStore.parse(text);
    return r.ok ? r : fail(`${this.path} is damaged and was not loaded (${r.message}). The file has been left unchanged.`);
  }
  save(manager) {
    try { this.storage.setItem(this.path, FileStore.serialize(manager)); return ok(); }
    catch { return fail(`Could not write to ${this.path}. Check that this browser allows sites to store data.`); }
  }

  static serialize(m) {
    const T = util.formatTime, lines = ['SEATCRAFT|1'];
    for (const v of m.venues) lines.push(['VENUE', v.id, v.name, v.layout, v.rows, v.seatsPerRow, v.vipRows, v.aisleAfter].join('|'));
    for (const e of m.events)
      lines.push(['EVENT', e.id, e.title, e.category, e.date, T(e.start), T(e.end), e.venueId, e.vipPrice, e.regularPrice, e.isOnSale ? 'ONSALE' : 'DRAFT'].join('|'));
    for (const b of m.bookings) {
      lines.push(['BOOKING', b.id, b.eventId, b.customer.name, b.isConfirmed ? 'CONFIRMED' : 'CANCELLED'].join('|'));
      for (const t of b.tickets) lines.push(['TICKET', t.id, b.id, t.seatId, t.category.toUpperCase(), t.calculatePrice()].join('|'));
    }
    return lines.join('\n') + '\n';
  }

  // Returns {ok, manager} only when the whole file is valid.
  static parse(text) {
    const m = new BookingManager();
    let pending = null, pendingLine = 0;
    const err = (line, msg) => fail(`Line ${line}: ${msg}`);
    const flush = () => {
      if (!pending) return ok();
      const r = m.restoreBooking(pending);
      pending = null;
      return r.ok ? r : err(pendingLine, r.message);
    };
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; ++i) {
      const raw = lines[i].replace(/\r$/, ''), n = i + 1;
      if (!raw.trim()) continue;
      const f = raw.split('|'), kind = f[0];
      if (kind === 'SEATCRAFT') {
        if (f.length !== 2 || f[1] !== '1') return err(n, 'This file was written by an unsupported version.');
      } else if (kind === 'VENUE') {
        if (f.length !== 8) return err(n, 'A venue record needs 8 fields.');
        if (!['FAN', 'FLAT', 'TIERED'].includes(f[3])) return err(n, `Unknown venue layout "${f[3]}".`);
        const perRow = util.parseInt(f[5]), aisle = util.parseInt(f[7]);
        if (perRow === null || aisle === null) return err(n, 'Venue numbers are not valid.');
        const r = m.addVenue(new Venue(f[1], f[2], f[3], f[4], perRow, f[6], aisle));
        if (!r.ok) return err(n, r.message);
      } else if (kind === 'EVENT') {
        if (f.length !== 11) return err(n, 'An event record needs 11 fields.');
        const start = util.parseTime(f[5]), end = util.parseTime(f[6]);
        if (start === null || end === null) return err(n, 'Event times must look like 15:00.');
        const vip = util.parseInt(f[8]), reg = util.parseInt(f[9]);
        if (vip === null || reg === null) return err(n, 'Event prices are not valid.');
        if (!['ONSALE', 'DRAFT'].includes(f[10])) return err(n, `Unknown event status "${f[10]}".`);
        const r = m.addEvent(new Event(f[1], f[2], f[3], f[4], start, end, f[7], vip, reg, f[10] === 'ONSALE'));
        if (!r.ok) return err(n, r.message);
      } else if (kind === 'BOOKING') {
        const r = flush();
        if (!r.ok) return r;
        if (f.length !== 5) return err(n, 'A booking record needs 5 fields.');
        if (!['CONFIRMED', 'CANCELLED'].includes(f[4])) return err(n, `Unknown booking status "${f[4]}".`);
        pending = new Booking(f[1], f[2], new Customer(f[3]), f[4] === 'CONFIRMED');
        pendingLine = n;
      } else if (kind === 'TICKET') {
        if (f.length !== 6) return err(n, 'A ticket record needs 6 fields.');
        if (!pending || pending.id !== f[2]) return err(n, `Ticket ${f[1]} is not directly after booking ${f[2]}.`);
        const category = { VIP: 'VIP', REGULAR: 'Regular' }[f[4]], price = util.parseInt(f[5]);
        if (!category) return err(n, `Unknown ticket category "${f[4]}".`);
        if (price === null) return err(n, 'Ticket price is not valid.');
        pending.addTicket(Ticket.create(category, f[1], f[3], price));
      } else return err(n, `Unknown record type "${kind}".`);
    }
    const r = flush();
    if (!r.ok) return r;
    if (!m.venues.length) return fail('The file contains no venues.');
    return { ...ok(), manager: m };
  }
}
