// First-run data, identical to SeedData.cpp: three venues, and for the Demo
// edition six events (one draft that clashes on purpose) with bookings.
import { Venue, Event, Booking, Customer, Ticket, util, ok } from './core.js';

const NAMES = ['Ali Raza', 'Hira Shah', 'Noor Fatima', 'Ahmed Khan', 'Mehwish Ali', 'Saad Qureshi', 'Iqra Javed',
  'Fahad Malik', 'Ayesha Siddiqui', 'Bilal Khan', 'Zainab Hussain', 'Hamza Ali', 'Sara Ahmed', 'Usman Tariq',
  'Mariam Iqbal', 'Kashif Mehmood', 'Rabia Anwar', 'Talha Butt', 'Amna Riaz', 'Danish Akhtar', 'Sana Mir',
  'Omar Farooq', 'Laiba Aslam', 'Waqar Younis', 'Hina Pervaiz', 'Asad Rafiq', 'Kiran Naz', 'Junaid Sheikh',
  'Areeba Khalid', 'Shoaib Nadeem'];

const range = (row, from, to) => Array.from({ length: to - from + 1 }, (_, i) => row + (from + i));

// Splits seats into bookings as evenly as possible (earlier bookings get the extra seat).
function fill(seats, count, firstNumber, nameOffset) {
  const base = Math.floor(seats.length / count), extra = seats.length % count;
  let pos = 0;
  return Array.from({ length: count }, (_, i) => {
    const size = base + (i < extra ? 1 : 0);
    const mine = seats.slice(pos, pos += size);
    return [firstNumber + i, NAMES[(nameOffset + i) % 30], mine];
  });
}

function must(r) { if (!r.ok) throw new Error(r.message); }

function addBookings(m, eventId, list) {
  const e = m.event(eventId), v = m.venueOf(eventId);
  let ticketNo = 1;
  for (const [number, customer, seats, cancelled] of list) {
    const b = new Booking(util.formatId('BKG', number), eventId, new Customer(customer), !cancelled);
    for (const s of seats) {
      const c = v.categoryOf(s);
      b.addTicket(Ticket.create(c, util.formatId('TKT', ticketNo++), s, e.priceFor(c)));
    }
    must(m.restoreBooking(b));
  }
}

export function populateVenues(m) {
  must(m.addVenue(new Venue('MA', 'Main Auditorium', 'FAN', 'ABCDE', 12, 'AB', 6)));
  must(m.addVenue(new Venue('EH', 'Engineering Hall E-101', 'FLAT', 'ABCD', 10, 'A', 5)));
  must(m.addVenue(new Venue('OA', 'Open-Air Amphitheatre', 'TIERED', 'ABCDEF', 14, 'A', 7)));
  return ok();
}

export function populateSeedData(m) {
  populateVenues(m);
  const at = util.parseTime;
  for (const [id, title, cat, date, start, end, venue, vip, reg, onSale] of [
    ['EVT01', 'University TechTalk 2026', 'Talks', '2026-11-12', '15:00', '17:00', 'MA', 1200, 800, true],
    ['EVT02', 'Hamlet, Reimagined', 'Theatre', '2026-11-12', '16:30', '18:30', 'MA', 900, 600, false],
    ['EVT03', 'Robotics Expo Finals', 'Tech', '2026-11-12', '15:00', '18:00', 'EH', 700, 500, true],
    ['EVT04', 'Qawwali Under the Stars', 'Music', '2026-11-14', '19:30', '22:00', 'OA', 1500, 900, true],
    ['EVT05', 'Startup Pitch Night', 'Talks', '2026-11-18', '18:00', '20:30', 'MA', 1000, 600, true],
    ['EVT06', 'Winter Jazz Ensemble', 'Music', '2026-11-20', '19:00', '21:00', 'MA', 1400, 900, true],
  ]) must(m.addEvent(new Event(id, title, cat, date, at(start), at(end), venue, vip, reg, onSale)));

  // EVT01: 12 seats booked, C5/C6 left open for BKG-0013.
  addBookings(m, 'EVT01', [
    [7, 'Zara Noor', ['E6', 'E7', 'E10']], [8, 'Usman Ali', ['D3', 'D8']], [9, 'Bilal Ahmed', ['A2', 'A3']],
    [10, 'Sana Iqbal', ['A7', 'B9']], [11, 'Hamza Raza', ['B4']], [12, 'Maria Tariq', ['C2', 'C9']]]);

  // EVT03: 31 of 40 booked.
  addBookings(m, 'EVT03', [
    ...fill([...range('A', 2, 9).filter((s) => s !== 'A4' && s !== 'A5'), ...range('B', 1, 4), ...range('B', 7, 10),
      ...range('C', 3, 10), ...range('D', 1, 4), ...range('D', 7, 9)], 20, 1, 0),
    [21, 'Hassan Javed', ['A4', 'A5']]]);

  // EVT04: row A full, the centre of rows B–F taken (52 of 84).
  addBookings(m, 'EVT04', [
    ...fill([...range('A', 1, 14).filter((s) => s !== 'A7' && s !== 'A8'), ...[...'BCDE'].flatMap((r) => range(r, 4, 11)), ...range('F', 5, 10)], 29, 1, 5),
    [30, 'Fatima Malik', ['A7', 'A8']]]);

  // EVT05: 18 booked plus one cancelled booking (E5 released).
  addBookings(m, 'EVT05', [
    ...fill(['A5', 'A6', 'B6', 'B7', 'C3', 'C4', 'C10', 'C11', 'D4'], 3, 1, 12),
    [4, 'Imran Shah', ['E5'], true],
    ...fill(['D5', 'D7', 'E1', 'E2', 'E3', 'E10', 'E11', 'E12'], 4, 5, 16),
    [9, 'Omar Siddiqui', ['D6']]]);

  addBookings(m, 'EVT06', [[1, 'Nadia Hassan', ['A6', 'A7']], [2, 'Faisal Qadir', ['C6', 'C7']], [3, 'Mahnoor Zafar', ['D12']]]);
  return ok();
}
