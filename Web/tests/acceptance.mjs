// The desktop app's acceptance checks (Source/tests/acceptance_tests.cpp), run against js/core.js.
import { BookingManager, ScheduleManager, FileStore, Ticket, Event } from '../public/js/core.js';
import { populateSeedData, populateVenues } from '../public/js/seed.js';

let checks = 0, failed = 0;
const CHECK = (cond, name) => { ++checks; if (!cond) { ++failed; console.log('  FAIL: ' + (name || new Error().stack.split('\n')[2].trim())); } };
const section = (n) => console.log(n);
const memory = () => { const d = new Map(); return { getItem: (k) => d.has(k) ? d.get(k) : null, setItem: (k, v) => d.set(k, String(v)) }; };
const seeded = () => { const m = new BookingManager(); populateSeedData(m); return m; };
const reload = (store) => { const r = store.load(); CHECK(r.ok); return r.manager; };

section('Seed data matches the approved design');
{
  const m = seeded();
  CHECK(m.venues.length === 3);
  CHECK(m.events.length === 6);
  CHECK(m.summary('EVT01').confirmedSeats === 12);
  CHECK(m.summary('EVT01').confirmedValue === 11600);
  CHECK(m.summary('EVT03').remaining === 9);
  CHECK(m.summary('EVT04').remaining === 32);
  CHECK(m.summary('EVT05').remaining === 42);
  CHECK(m.summary('EVT05').cancelledBookings === 1);
  CHECK(m.summary('EVT06').remaining === 55);
  CHECK(m.nextBookingId('EVT01') === 'BKG-0013');
  CHECK(m.nextTicketId('EVT01') === 'TKT-0013');
}

const m = seeded(), store = new FileStore(memory(), 'test');
CHECK(store.save(m).ok);
m.setSaveHook((x) => store.save(x));

section('01  Select C5 and C6, Ayesha Khan, confirm');
{
  const r = m.createBooking('EVT01', 'Ayesha Khan', ['C5', 'C6']), b = m.booking('EVT01', r.bookingId);
  CHECK(r.ok);
  CHECK(r.bookingId === 'BKG-0013');
  CHECK(b.tickets.length === 2);
  CHECK(b.total() === 1600);
  CHECK(b.tickets[0].id === 'TKT-0013' && b.tickets[1].id === 'TKT-0014');
  CHECK(m.summary('EVT01').confirmedSeats === 14);
  CHECK(m.summary('EVT01').remaining === 46);
  CHECK(m.summary('EVT01').confirmedValue === 13200);
}
section('02  A2 is already booked');
CHECK(!m.createBooking('EVT01', 'Test Person', ['A2']).ok);
CHECK(m.summary('EVT01').confirmedSeats === 14);

section('03  No seats / blank name / forbidden characters');
{
  const before = m.nextBookingId('EVT01');
  CHECK(!m.createBooking('EVT01', 'Someone', []).ok);
  CHECK(!m.createBooking('EVT01', '   ', ['A1']).ok);
  CHECK(!m.createBooking('EVT01', 'Bad|Name', ['A1']).ok);
  CHECK(!m.createBooking('EVT01', 'Someone', ['Z99']).ok);
  CHECK(!m.createBooking('EVT01', 'Someone', ['A1', 'A1']).ok);
  CHECK(m.nextBookingId('EVT01') === before);
}
section('04  One Regular + one VIP = Rs 2,000 (polymorphism)');
{
  const r = m.createBooking('EVT01', 'Mixed Pair', ['D1', 'A1']), b = m.booking('EVT01', r.bookingId);
  CHECK(r.ok);
  CHECK(b.total() === 2000);
  CHECK(b.tickets[0].category === 'VIP');
  CHECK(b.tickets[1].category === 'Regular');
  CHECK(m.cancelBooking('EVT01', r.bookingId).ok);
  let abstract = false; try { new Ticket('x', 'A1', 1); } catch { abstract = true; }
  CHECK(abstract, 'Ticket is abstract');
}
section('05  Restart keeps BKG-0013, its IDs and prices');
{
  const re = reload(store), b = re.booking('EVT01', 'BKG-0013');
  CHECK(b.isConfirmed && b.total() === 1600);
  CHECK(re.isSeatBooked('EVT01', 'C5') && re.isSeatBooked('EVT01', 'C6'));
  CHECK(re.nextBookingId('EVT01') === 'BKG-0015');
}
section('06  Cancel BKG-0013, restart: seats free, history kept, IDs not reused');
{
  CHECK(m.cancelBooking('EVT01', 'BKG-0013').ok);
  const re = reload(store);
  CHECK(!re.isSeatBooked('EVT01', 'C5'));
  CHECK(re.booking('EVT01', 'BKG-0013')?.isConfirmed === false);
  CHECK(re.summary('EVT01').confirmedValue === 11600);
  CHECK(re.nextBookingId('EVT01') === 'BKG-0015');
  CHECK(re.nextTicketId('EVT01') === 'TKT-0017');
}
section('07  Unknown ID / already cancelled');
CHECK(!m.cancelBooking('EVT01', 'BKG-9999').ok);
CHECK(!m.cancelBooking('EVT01', 'BKG-0013').ok);
CHECK(m.search('BKG-9999').length === 0);
CHECK(m.search('ayesha').length > 0);

section('08  Storage that cannot be written: no success, data unchanged');
{
  const t = seeded(), bad = new FileStore({ getItem: () => null, setItem() { throw new Error('quota'); } }, 'x');
  t.setSaveHook((x) => bad.save(x));
  CHECK(!t.createBooking('EVT01', 'Ayesha Khan', ['C5']).ok);
  CHECK(!t.isSeatBooked('EVT01', 'C5'));
  CHECK(t.nextBookingId('EVT01') === 'BKG-0013');
  CHECK(!t.cancelBooking('EVT01', 'BKG-0012').ok && t.booking('EVT01', 'BKG-0012').isConfirmed);
  CHECK(!new ScheduleManager(t).reschedule('EVT02', 'OA', 990, 1110).ok && t.event('EVT02').venueId === 'MA');
}
section('09  Malformed data is reported and left untouched');
{
  const mem = memory(), text = 'SEATCRAFT|1\nVENUE|MA|Main Auditorium|FAN|ABCDE|12|AB|6\n' +
    'EVENT|EVT01|TechTalk|Talks|2026-11-12|15:00|17:00|MA|1200|800|ONSALE\n' +
    'BOOKING|BKG-0001|EVT01|A|CONFIRMED\nTICKET|TKT-0001|BKG-0001|C5|REGULAR|800\n' +
    'BOOKING|BKG-0002|EVT01|B|CONFIRMED\nTICKET|TKT-0002|BKG-0002|C5|REGULAR|800\n';
  mem.setItem('d', text);
  const r = new FileStore(mem, 'd').load();
  CHECK(!r.ok);
  CHECK(r.message.includes('Line 6'));
  CHECK(!r.manager);
  CHECK(mem.getItem('d') === text);
}
section('10  Schedule: same venue overlap is a conflict, other venues are fine');
{
  const s = new ScheduleManager(m), c = s.findConflicts();
  CHECK(c.length === 1);
  CHECK(c[0].venueId === 'MA' && c[0].minutes === 30);
  CHECK(!m.event('EVT01').clashesWith(m.event('EVT03')));
  CHECK(!s.publish('EVT02').ok);
  CHECK(!s.reschedule('EVT01', 'MA', 600, 720).ok);
}
section('11  Suggested fixes clear the conflict; back-to-back is allowed');
{
  const s = new ScheduleManager(m), fixes = s.suggestFixes(s.findConflicts()[0]);
  CHECK(fixes.length >= 2);
  CHECK(fixes[0].eventId === 'EVT02' && fixes[0].venueId === 'MA' && fixes[0].start === 1020);
  CHECK(fixes.some((f) => f.venueId === 'OA'));
  CHECK(s.apply(fixes[0]).ok);
  CHECK(s.findConflicts().length === 0);
  CHECK(s.publish('EVT02').ok);
  CHECK(m.event('EVT02').isOnSale);
  const re = reload(store);
  CHECK(re.event('EVT02').start === 1020 && re.event('EVT02').isOnSale);
}
section('12  Best seats together');
{
  const f = seeded();
  CHECK(f.bestTogether('EVT01', 2, 'Any').join() === 'C5,C6');
  const vip4 = f.bestTogether('EVT01', 4, 'VIP');
  CHECK(vip4.length === 4 && vip4[0] === 'A8');
  CHECK(f.bestTogether('EVT04', 1, 'VIP').length === 0);
  CHECK(f.bestTogether('EVT03', 3, 'Any').length === 0);
}
section('13  Venue geometry');
{
  const f = seeded(), p = f.venue('MA').pose(2, 5);
  CHECK(p.x > 350 && p.x < 380 && p.y > 260 && p.y < 285);
  CHECK(f.venue('MA').capacity === 60 && f.venue('EH').capacity === 40 && f.venue('OA').capacity === 84);
}
section('14  Production edition starts with venues only');
{
  const p = new BookingManager(); populateVenues(p);
  CHECK(p.venues.length === 3 && p.events.length === 0);
  CHECK(FileStore.parse(FileStore.serialize(p)).ok);
  CHECK(!p.createEvent(new Event('EVT01', 'X', 'Talks', '2026-02-30', 600, 660, 'MA', 1, 1, false)).ok);
}
console.log(`\n${checks - failed} / ${checks} checks passed`);

// Optional: compare the seed and a scripted run byte for byte with a data file written by the C++ app.
if (process.argv[2]) {
  const { readFileSync } = await import('node:fs');
  const x = seeded(); x.createBooking('EVT01', 'Ayesha Khan', ['C5', 'C6']);
  const s = new ScheduleManager(x); s.apply(s.suggestFixes(s.findConflicts()[0])[0]);
  // The desktop app's --screenshots script also adds and publishes these eight events.
  const T = (t) => +t.slice(0, 2) * 60 + +t.slice(3);
  for (const [title, cat, date, a, b, v, vip, reg] of [
    ['Inter-University Cricket Final', 'Sports', '2026-11-19', '14:00', '17:00', 'OA', 800, 400],
    ['Spring Film Screening: Dune', 'Film', '2026-11-19', '18:00', '20:30', 'MA', 700, 400],
    ['Final Year Art Exhibition', 'Art', '2026-11-19', '11:00', '15:00', 'EH', 400, 200],
    ['Debate Championship 2026', 'Talks', '2026-11-20', '14:00', '17:00', 'MA', 600, 300],
    ['The Comedy Improv Night', 'Theatre', '2026-11-20', '21:15', '23:00', 'MA', 900, 500],
    ['AI & Robotics Hackathon Demo Day', 'Tech', '2026-11-21', '10:00', '13:00', 'EH', 600, 300],
    ['Campus Food Festival', 'Festival', '2026-11-21', '16:00', '21:00', 'OA', 500, 300],
    ['Classical Music Recital', 'Music', '2026-11-21', '18:00', '20:00', 'MA', 900, 500]]) {
    const id = x.nextEventId();
    x.createEvent(new Event(id, title, cat, date, T(a), T(b), v, vip, reg, false)); s.publish(id);
  }
  const same = readFileSync(process.argv[2], 'utf8').replace(/\r/g, '') === FileStore.serialize(x);
  console.log('Identical to the C++ data file: ' + same);
  if (!same) failed++;
}
process.exit(failed ? 1 : 0);
