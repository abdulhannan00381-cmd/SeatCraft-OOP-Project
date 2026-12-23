// AppController — the only bridge between the screens and the core.
// It shapes core objects for display and forwards actions to the managers.
// No booking or scheduling rule lives here or in the pages.
import { BookingManager, ScheduleManager, FileStore, Event, Venue, util, ok, fail, sortSeats } from './core.js';
import { populateSeedData, populateVenues } from './seed.js';

const LAYOUT = { FAN: 'Fan auditorium', FLAT: 'Flat-floor hall', TIERED: 'Tiered amphitheatre' };
const money = util.formatMoney, T = util.formatTime;
const span = (a, b) => `${T(a)}–${T(b)}`;
const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1);
const joinAnd = (x) => x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} and ${x.at(-1)}`;
const rowsText = (rows) => !rows ? '' : rows.length === 1 ? 'Row ' + rows : `Rows ${rows[0]}–${rows.at(-1)}`;
export const shortDay = (ymd) => util.formatDate(ymd).replace(/ \d{4}$/, '');

function sector(cx, cy, ri, ro, th) {
  const P = (r, a) => `${f1(cx + r * Math.sin(a))} ${f1(cy + r * Math.cos(a))}`;
  return `M${P(ro, -th)} A${ro} ${ro} 0 0 0 ${P(ro, th)} L${P(ri, th)} A${ri} ${ri} 0 0 1 ${P(ri, -th)} Z`;
}
const PLATES = {
  FAN: { vipPlate: sector(460, -270, 402, 504, 0.74), regularPlate: sector(460, -270, 518, 668, 0.56),
    stage: 'M298 20 L622 20 L654 62 Q460 104 266 62 Z', stageLabelY: 46, vipLabelY: 108, regularLabelY: 410, exitY: 404, exits: [40, 846] },
  FLAT: { vipPlate: 'M162 128 L758 128 L758 192 L162 192 Z', regularPlate: 'M162 202 L758 202 L758 390 L162 390 Z',
    stage: 'M290 24 L630 24 L630 76 L290 76 Z', stageLabelY: 50, vipLabelY: 110, regularLabelY: 408, exitY: 236, exits: [30, 856] },
  TIERED: { vipPlate: sector(460, -20, 212, 250, 1.28), regularPlate: sector(460, -20, 254, 474, 1.06),
    stage: 'M301 0 A160 160 0 0 0 619 0 Z', stageLabelY: 80, vipLabelY: 162, regularLabelY: 450, exitY: 412, exits: [30, 856] },
};

export class AppController {
  constructor(storage, demo) {
    this.storage = storage;
    this.demo = demo;
    this.path = `SeatCraft/${demo ? 'Demo' : 'Production'}/seatcraft.txt`;
    this.store = new FileStore(storage, this.path);
    this.loadError = '';
    this.use(new BookingManager());
    this.reload();
  }
  use(manager) {
    this.m = manager;
    this.schedule = new ScheduleManager(manager);
    manager.setSaveHook((m) => this.store.save(m));
  }
  fresh() { const m = new BookingManager(); (this.demo ? populateSeedData : populateVenues)(m); return m; }

  // Reads the saved data. Also called before every command and when another tab
  // saves, so two open tabs can never sell the same seat twice.
  reload() {
    if (this.store.exists()) {
      const r = this.store.load();
      this.loadError = r.ok ? '' : r.message;
      if (r.ok) this.use(r.manager);
      return;
    }
    const m = this.fresh(), saved = this.store.save(m);
    this.loadError = saved.ok ? '' : 'SeatCraft could not create its data file. ' + saved.message;
    this.use(m);
  }
  #command(run) {
    this.reload();
    return this.loadError ? fail(this.loadError) : run();
  }
  rawData() { return this.store.read() || ''; }
  restoreSampleData() {
    const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    const backup = `${this.path}.damaged-${stamp}`;
    try { this.storage.setItem(backup, this.rawData()); }
    catch { return fail('The damaged file could not be set aside, so nothing was changed.'); }
    const m = this.fresh(), r = this.store.save(m);
    if (!r.ok) return r;
    this.use(m); this.loadError = '';
    return ok(`The damaged file was kept as ${backup.split('/').pop()}.`);
  }

  // ---------------------------------------------------------------- display
  #event(e) {
    const v = this.m.venue(e.venueId), s = this.m.summary(e.id), p = util.dateParts(e.date);
    return {
      id: e.id, title: e.title, category: e.category, date: e.date, displayDate: e.displayDate, dayLabel: shortDay(e.date),
      weekday: p.weekday, dayNumber: p.d, month: p.month, start: e.start, end: e.end, startText: T(e.start), timeRange: e.timeRange,
      venueId: e.venueId, venueName: v.name, vipPriceText: money(e.vipPrice), regularPriceText: money(e.regularPrice), onSale: e.isOnSale,
      capacity: s.capacity, booked: s.confirmedSeats, remaining: s.remaining, vipOpen: s.vipOpen, regularOpen: s.regularOpen,
      value: s.confirmedValue, valueText: money(s.confirmedValue), hasConflict: this.schedule.conflictsFor(e.id).length > 0,
      vipRowsText: rowsText(v.vipRows), regularRowsText: rowsText(v.regularRows),
    };
  }
  get events() { return this.m.events.map((e) => this.#event(e)); }
  event(id) { const e = this.m.event(id); return e ? this.#event(e) : null; }
  get venues() {
    return this.m.venues.map((v) => ({
      id: v.id, name: v.name, layout: LAYOUT[v.layout], layoutCode: v.layout, capacity: v.capacity, vipCapacity: v.vipCapacity,
      regularCapacity: v.capacity - v.vipCapacity, vipRowsText: rowsText(v.vipRows), regularRowsText: rowsText(v.regularRows),
      grid: `${v.rows.length} ${v.layout === 'TIERED' ? 'tiers' : 'rows'} × ${v.seatsPerRow} seats`,
      events: this.m.events.filter((e) => e.venueId === v.id && e.isOnSale).map((e) => this.#event(e)),
    }));
  }
  get totals() {
    const t = { seatsSold: 0, capacityOnSale: 0, value: 0, eventsOnSale: 0, drafts: 0 };
    for (const e of this.m.events) {
      const s = this.m.summary(e.id);
      t.value += s.confirmedValue;
      if (!e.isOnSale) { t.drafts++; continue; }
      t.eventsOnSale++; t.seatsSold += s.confirmedSeats; t.capacityOnSale += s.capacity;
    }
    return { ...t, percent: t.capacityOnSale ? Math.round(100 * t.seatsSold / t.capacityOnSale) : 0,
      valueText: money(t.value), conflicts: this.schedule.findConflicts().length };
  }
  calendar(first, days) {
    const clashDates = new Set(this.schedule.findConflicts().map((c) => c.date));
    return Array.from({ length: days }, (_, i) => {
      const date = util.addDays(first, i), on = this.m.events.filter((e) => e.date === date);
      return { date, weekday: util.dateParts(date).weekday.toUpperCase(), day: date.slice(8), label: shortDay(date),
        count: on.length, onSale: on.filter((e) => e.isOnSale).length, conflict: clashDates.has(date) };
    });
  }

  venuePlan(venueId, eventId) {
    const v = this.m.venue(venueId);
    if (!v) return null;
    const taken = eventId ? this.m.bookedSeats(eventId) : new Set();
    const [w, h] = v.layout === 'TIERED' ? [32, 30] : [40, 38];
    const seats = [], labels = [];
    [...v.rows].forEach((row, ri) => {
      for (let n = 1; n <= v.seatsPerRow; ++n) {
        const id = row + n;
        seats.push({ id, row, number: n, ...v.pose(ri, n), w, h, vip: v.categoryOf(id) === 'VIP', booked: taken.has(id) });
      }
      // Row letters at both ends of each row.
      const push = v.layout === 'FLAT' ? 44 : 30;
      for (const [n, dir] of [[1, -1], [v.seatsPerRow, 1]]) {
        const p = v.pose(ri, n), a = p.rotation * Math.PI / 180;
        labels.push({ text: row, x: p.x + dir * push * Math.cos(a), y: p.y + dir * push * Math.sin(a) });
      }
    });
    return { seats, labels, ...PLATES[v.layout] };
  }

  viewFromSeat(eventId, seatId) {
    const v = this.m.venueOf(eventId);
    if (!v || !v.hasSeat(seatId)) return null;
    const { row, number: n } = Venue.parseSeatId(seatId), ri = v.rowIndex(row), p = v.pose(ri, n);
    const a = v.layout === 'FLAT' ? Math.atan2(p.x - 460, p.y - 50) : -p.rotation * Math.PI / 180;
    const metres = v.distanceToStageMetres(row), f = v.distanceToStageMetres(v.rows[0]) / metres;
    const sk = Math.max(-0.7, Math.min(0.7, a * 1.1));
    const W = 250 * f + 40, hh = 40 * f + 10, yb = 52 + 44 * f;
    const L = f1(180 - W / 2), R = f1(180 + W / 2), B = f1(yb);
    let heads = '';
    [[150, 24, 64], [130, 16, 44], [117, 11, 32], [108, 8, 24]].slice(0, ri).forEach(([yy, rx, spc], j) => {
      const off = (j % 2) * spc / 2 + a * 40;
      for (let k = -6; k <= 6; ++k) {
        const x = 180 + k * spc + off, ry = f1(rx * 1.1);
        if (x > -30 && x < 390 && Math.abs(x - 180) > spc * 0.35)
          heads += `M${f1(x - rx)} ${yy} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0 `;
      }
    });
    const mid = (v.seatsPerRow + 1) / 2;
    const side = Math.abs(n - mid) <= v.seatsPerRow / 6 ? 'centre view' : n < mid ? 'left side' : 'right side';
    const front = ri === 0 ? 'front row' : `${ri} ${ri === 1 ? 'row' : 'rows'} in front`;
    return {
      stage: `M${L} ${f1(yb - hh * (1 - sk))} L${R} ${f1(yb - hh * (1 + sk))} L${R} ${B} L${L} ${B} Z`,
      floor: `M${L} ${B} L${R} ${B} L360 150 L0 150 Z`, heads,
      speaker: { x: 180, y: yb - hh * 0.55, r: 5 * f + 1 },
      caption: `Row ${row} · ${metres.toFixed(1)} m from the stage · ${side} · ${front}`,
    };
  }

  priceSelection(eventId, seats) {
    const e = this.m.event(eventId), v = this.m.venueOf(eventId);
    if (!e) return { items: [], lines: [], sorted: [], totalText: 'Rs 0' };
    const sorted = sortSeats(v, seats), n = { VIP: 0, Regular: 0 };
    const items = sorted.map((id) => {
      const category = v.categoryOf(id);
      n[category]++;
      return { id, row: id[0], number: id.slice(1), category, priceText: money(e.priceFor(category)) };
    });
    const lines = ['VIP', 'Regular'].filter((c) => n[c]).map((c) => ({ label: `${n[c]} × ${c}`, amount: money(n[c] * e.priceFor(c)) }));
    return { items, lines, sorted, totalText: money(n.VIP * e.vipPrice + n.Regular * e.regularPrice) };
  }
  bestTogether(eventId, qty, pref) { return this.m.bestTogether(eventId, qty, pref); }
  isSeatBooked(eventId, seatId) { return this.m.isSeatBooked(eventId, seatId); }

  // --------------------------------------------------------------- bookings
  searchBookings(query, filter) {
    return this.m.search(query).filter((b) => filter === 'All' || b.isConfirmed === (filter === 'Confirmed')).map((b) => ({
      eventId: b.eventId, bookingId: b.id, customer: b.customer.name, eventTitle: this.m.event(b.eventId).title,
      seats: b.seatIds.join(', '), totalText: money(b.total()), confirmed: b.isConfirmed, status: b.isConfirmed ? 'Confirmed' : 'Cancelled',
    }));
  }
  bookingDetails(eventId, bookingId) {
    const b = this.m.booking(eventId, bookingId), e = this.m.event(eventId);
    if (!b) return null;
    const vip = b.tickets.filter((t) => t.category === 'VIP').length, reg = b.tickets.length - vip;
    return {
      eventId, bookingId, customer: b.customer.name, eventTitle: e.title, category: e.category, displayDate: e.displayDate,
      timeRange: e.timeRange, venueId: e.venueId, venueName: this.m.venue(e.venueId).name,
      seats: b.seatIds, seatsText: b.seatIds.join(' · '), seatsAnd: joinAnd(b.seatIds), count: b.tickets.length,
      categoryLine: [vip && `${vip} × VIP`, reg && `${reg} × REGULAR`].filter(Boolean).join(' + '),
      totalText: money(b.total()), confirmed: b.isConfirmed, status: b.isConfirmed ? 'Confirmed' : 'Cancelled',
      tickets: b.tickets.map((t) => ({ id: t.id, seat: t.seatId, category: t.category, priceText: money(t.calculatePrice()) })),
    };
  }
  confirmBooking(eventId, name, seats) {
    return this.#command(() => {
      const r = this.m.createBooking(eventId, name, seats);
      return r.ok ? { ...r, details: this.bookingDetails(eventId, r.bookingId) } : r;
    });
  }
  cancelBooking(eventId, bookingId) { return this.#command(() => this.m.cancelBooking(eventId, bookingId)); }

  // --------------------------------------------------------------- schedule
  timeline(date) {
    const conflicts = this.schedule.findConflicts();
    return this.m.venues.map((v) => {
      const lanes = [];
      const blocks = this.m.events.filter((e) => e.venueId === v.id && e.date === date).sort((a, b) => a.start - b.start).map((e) => {
        let lane = lanes.findIndex((end) => end <= e.start);
        if (lane < 0) lane = lanes.length;
        lanes[lane] = e.end;
        const s = this.m.summary(e.id);
        return { eventId: e.id, title: e.title, category: e.category, start: e.start, end: e.end, timeText: span(e.start, e.end),
          occupancy: e.isOnSale ? `${s.confirmedSeats}/${s.capacity}` : 'DRAFT', lane, conflict: this.schedule.conflictsFor(e.id).length > 0 };
      });
      return { id: v.id, name: v.name, capacity: v.capacity, lanes: Math.max(1, lanes.length), blocks,
        overlaps: conflicts.filter((c) => c.date === date && c.venueId === v.id).map((c) => ({ start: c.overlapStart, end: c.overlapEnd, minutes: c.minutes })) };
    });
  }
  conflicts() {
    return this.schedule.findConflicts().map((c) => {
      const side = (id) => {
        const e = this.m.event(id);
        return { id, title: e.title, timeRange: e.timeRange, status: e.isOnSale ? 'ON SALE' : 'DRAFT',
          booked: this.m.summary(id).confirmedSeats, locked: this.schedule.isLocked(id) };
      };
      return { venueName: this.m.venue(c.venueId).name, venueId: c.venueId, date: c.date, dateText: shortDay(c.date),
        overlapText: span(c.overlapStart, c.overlapEnd), minutes: c.minutes, first: side(c.firstEventId), second: side(c.secondEventId),
        fixes: this.schedule.suggestFixes(c).map((f) => ({ ...f, timeText: span(f.start, f.end) })) };
    });
  }
  applyFix(f) { return this.#command(() => this.schedule.apply(f)); }
  publishEvent(id) { return this.#command(() => this.schedule.publish(id)); }
  createEvent(form) {
    return this.#command(() => {
      const title = form.title.trim();
      if (!title) return fail('Please give the event a title.');
      const start = util.parseTime(form.start), end = util.parseTime(form.end);
      if (start === null || end === null) return fail('Times must look like 18:30.');
      const e = new Event(this.m.nextEventId(), title, form.category, form.date, start, end, form.venueId,
        util.parseInt(form.vipPrice.trim()) || 0, util.parseInt(form.regularPrice.trim()) || 0, false);
      const r = this.m.createEvent(e);
      return r.ok ? { ...r, eventId: e.id, hasConflict: this.schedule.conflictsFor(e.id).length > 0 } : r;
    });
  }
}
