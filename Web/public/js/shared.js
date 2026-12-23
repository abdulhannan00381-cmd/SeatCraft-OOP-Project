// The controller for shared bookings. Screens read from a local copy exactly as
// before; every command goes to the server, which decides and answers with the new state.
import { AppController } from './controller.js';
import { fail } from './core.js';

const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');

export class SharedController extends AppController {
  constructor(browserStorage, demo) {
    let copy = null;
    super({ getItem: () => copy, setItem: (_, v) => { copy = v; } }, demo);
    Object.assign(this, { shared: true, edition: demo ? 'demo' : 'production', organizer: false, ready: true, mine: new Set(), version: '', offline: true });
    // A random key kept in this browser proves which bookings were made here.
    const name = 'SeatCraft/guest';
    let guest = null;
    try { guest = browserStorage.getItem(name); } catch { /* storage is off */ }
    if (!/^[0-9a-f]{64}$/.test(guest || '')) {
      guest = hex(32);
      try { browserStorage.setItem(name, guest); } catch { /* this visit only */ }
    }
    this.guest = guest;
  }

  async #post(path, data = {}) {
    const res = await fetch('/api/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SeatCraft': '1' }, signal: AbortSignal.timeout(20000),
      body: JSON.stringify({ edition: this.edition, guest: this.guest, ...data }),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const answer = await res.json();
    this.#take(answer.state);
    return answer.result;
  }
  #take(state) {
    this.offline = false;
    if (state.unchanged) return;
    this.storage.setItem(this.path, state.text);
    this.reload();
    Object.assign(this, { version: state.version, organizer: state.organizer, ready: state.ready, mine: new Set(state.mine) });
  }
  // Returns true when something changed.
  async refresh() {
    const before = this.version;
    try { await this.#post('state', { version: before }); } catch { return false; }
    return this.version !== before;
  }
  async #send(path, data) {
    try { return await this.#post(path, data); }
    catch { return fail('SeatCraft could not reach the server. Please check your connection and try again.'); }
  }
  #do(name, args) { return this.#send('command', { name, args }); }

  // Guests only see the bookings made in this browser.
  #visible(eventId, bookingId) { return this.organizer || this.mine.has(`${eventId}/${bookingId}`); }
  searchBookings(query, filter) { return super.searchBookings(query, filter).filter((b) => this.#visible(b.eventId, b.bookingId)); }
  bookingDetails(eventId, bookingId) { return this.#visible(eventId, bookingId) ? super.bookingDetails(eventId, bookingId) : null; }

  async confirmBooking(eventId, name, seats) {
    // Trying the same booking again reuses its ID, so a lost answer never books twice.
    const attempt = JSON.stringify([eventId, name.trim(), seats]);
    if (this.attempt !== attempt) { this.attempt = attempt; this.requestId = hex(16); }
    const r = await this.#do('book', { eventId, name, seats, requestId: this.requestId });
    if (!r.ok) return r;
    this.attempt = '';
    return { ...r, details: this.bookingDetails(eventId, r.bookingId) };
  }
  cancelBooking(eventId, bookingId) { return this.#do('cancel', { eventId, bookingId }); }
  applyFix({ eventId, venueId, start, end }) { return this.#do('fix', { eventId, venueId, start, end }); }
  publishEvent(eventId) { return this.#do('publish', { eventId }); }
  createEvent(form) { return this.#do('create', form); }
  login(password) { return this.#send('login', { password }); }
  setup(code, password) { return this.#send('setup', { code, password }); }
  logout() { return this.#send('logout'); }
}
