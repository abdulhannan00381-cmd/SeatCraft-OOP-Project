// Checks of the shared booking server: privacy, permissions, races, retries.
import { fileURLToPath } from 'node:url';
import { openDb } from '../server/db.js';
import { BoxOffice } from '../server/boxoffice.js';
import { httpServer } from '../server/http.js';
import { FileStore } from '../public/js/core.js';

let checks = 0, failed = 0;
const CHECK = (cond, name) => { ++checks; if (!cond) { ++failed; console.log('  FAIL: ' + name); } };
const db = await openDb({ SQLITE_FILE: ':memory:' });
const office = new BoxOffice(async () => db, 'the-setup-code');
const server = httpServer(office, fileURLToPath(new URL('../public', import.meta.url)));
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

let ids = 0;
class Browser {
  constructor(n, ip = `10.0.0.${n}`) { this.guest = String(n).padStart(64, '0'); this.ip = ip; this.cookie = ''; }
  async post(path, data = {}, headers = {}) {
    const res = await fetch(`${base}/api/${path}`, { method: 'POST', headers: { 'X-SeatCraft': '1', 'X-Real-IP': this.ip, Cookie: this.cookie, ...headers }, body: JSON.stringify({ edition: 'demo', guest: this.guest, ...data }) });
    const set = res.headers.get('set-cookie');
    if (set) { this.setCookie = set; this.cookie = set.split(';')[0]; }
    return { status: res.status, ...(await res.json()) };
  }
  run(name, args, edition = 'demo') { return this.post('command', { name, args, edition }); }
  book(seats, extra = {}) { return this.run('book', { eventId: 'EVT01', name: 'Guest', seats, requestId: 'r' + ++ids, ...extra }); }
}
const a = new Browser(1), b = new Browser(2), boss = new Browser(3);

console.log('Privacy');
let s = (await a.post('state')).state;
CHECK(FileStore.parse(s.text).ok, 'guest view opens');
CHECK(!/Khan|Zafar|Qadir|Siddiqui/.test(s.text), 'no customer names');
CHECK(!s.text.includes('Hamlet') && !s.text.includes('CANCELLED'), 'no drafts or cancelled bookings');
CHECK(FileStore.parse(s.text).manager.summary('EVT01').remaining === 48, 'taken seats are visible');
CHECK((await a.post('state', { version: s.version })).state.unchanged, 'unchanged state is not sent again');

console.log('Booking');
let r = await a.book(['C5', 'C6'], { name: 'Ayesha Private', requestId: 'same' });
CHECK(r.result.ok && r.result.bookingId === 'BKG-0013' && r.state.text.includes('Ayesha Private'), 'guest books and sees the own name');
CHECK((await a.book(['C5', 'C6'], { requestId: 'same' })).result.bookingId === 'BKG-0013', 'a retry is the same booking');
s = (await b.post('state')).state;
CHECK(!s.text.includes('Ayesha Private') && s.mine.length === 0, 'others do not see the name');
CHECK(FileStore.parse(s.text).manager.isSeatBooked('EVT01', 'C5'), 'others see the seat as taken');
CHECK((await b.book(['C5'])).result.message.includes('already booked'), 'a taken seat is refused');
const race = await Promise.all(Array.from({ length: 20 }, (_, i) => new Browser(100 + i).book(['D1'])));
CHECK(race.filter((x) => x.result.ok).length === 1, 'twenty simultaneous requests: one wins');
CHECK(!(await b.book(['A1', 'A4', 'A5', 'A6', 'A8', 'A9', 'A10', 'A11', 'A12', 'B1', 'B2'])).result.ok, 'at most 10 seats for guests');
CHECK((await b.book([], {})).result.message.includes('at least one seat'), 'empty selection');
CHECK(!(await b.book(['E1'], { name: 'x|y\nEVENT|' })).result.ok, 'separator in a name');
CHECK(!(await b.book(['E1'], { eventId: 'EVT02' })).result.ok, 'draft events cannot be booked');
CHECK((await b.book('E1')).result.ok === false && (await b.run('book', null)).result.ok === false, 'malformed bookings');

console.log('Permissions');
CHECK((await b.run('cancel', { eventId: 'EVT01', bookingId: 'BKG-0013' })).result.message.includes('Only the organizer'), 'a guest cannot cancel another booking');
for (const [n, x] of [['publish', { eventId: 'EVT02' }], ['fix', { eventId: 'EVT02', venueId: 'MA', start: 1020, end: 1140 }], ['create', {}], ['toString', {}], ['constructor', {}]])
  CHECK((await b.run(n, x)).result.message.includes('sign in'), `${n} needs the organizer`);
CHECK((await b.post('state', {}, { Cookie: 'seatcraft=' + 'a'.repeat(64) })).state.organizer === false, 'invented session');
CHECK((await b.post('state', {}, { 'X-SeatCraft': '' })).status === 400, 'forged cross-site request');
CHECK((await b.post('state', { edition: 'other' })).status === 400 && (await b.post('state', { guest: 'x' })).status === 400, 'bad edition or guest');
CHECK((await a.run('cancel', { eventId: 'EVT01', bookingId: 'BKG-0013' })).result.ok, 'a guest cancels the own booking');

console.log('Organizer');
CHECK(!(await boss.post('login', { password: '' })).result.ok, 'no login before setup');
CHECK(!(await boss.post('setup', { code: 'wrong', password: 'long enough password' })).result.ok, 'wrong setup code');
CHECK(!(await boss.post('setup', { code: 'the-setup-code', password: 'short' })).result.ok, 'short password');
r = await boss.post('setup', { code: 'the-setup-code', password: 'test-only-password' });
CHECK(r.result.ok && r.state.organizer && r.state.text.includes('Ayesha Private') && r.state.text.includes('Hamlet'), 'organizer sees everything');
CHECK(/HttpOnly/.test(boss.setCookie) && /SameSite=Strict/.test(boss.setCookie), 'cookie flags');
CHECK(!(await b.post('setup', { code: 'the-setup-code', password: 'another password' })).result.ok, 'the setup code works once');
CHECK((await boss.run('fix', { eventId: 'EVT02', venueId: 'MA', start: 1020, end: 1140 })).result.ok, 'fix');
CHECK((await boss.run('publish', { eventId: 'EVT02' })).result.ok, 'publish');
CHECK((await b.post('state')).state.text.includes('Hamlet'), 'published events reach guests');
const form = { title: 'New', category: 'Talks', date: '2027-01-10', start: '18:00', end: '20:00', venueId: 'EH', vipPrice: '100', regularPrice: '50' };
CHECK((await boss.run('create', form)).result.ok && !(await boss.run('create', { ...form, title: 'a|b' })).result.ok, 'create');
CHECK((await boss.run('cancel', { eventId: 'EVT01', bookingId: 'BKG-0007' })).result.ok, 'organizer cancels any booking');
CHECK(!(await boss.post('state', { edition: 'production' })).state.text.includes('EVENT|'), 'editions are separate');
await boss.post('logout');
CHECK(!(await boss.post('state')).state.organizer, 'sign out');
CHECK((await boss.post('login', { password: 'test-only-password' })).result.ok, 'sign in');
const intruder = new Browser(50);
for (let i = 0; i < 10; i++) await intruder.post('login', { password: 'guess' + i });
CHECK((await intruder.post('login', { password: 'test-only-password' })).result.message.includes('Too many'), 'guessing is stopped');
CHECK((await intruder.post('login', { password: 'test-only-password' }, { 'X-Forwarded-For': '9.9.9.9' })).result.message.includes('Too many'), 'a faked address does not help');

console.log('Files');
for (const [p, status] of [['/', 200], ['/production/', 200], ['/demo/', 200], ['/production', 301], ['/js/core.js', 200], ['/server.js', 404], ['/../server.js', 404], ['/%2e%2e/package.json', 404], ['/.env', 404]])
  CHECK((await fetch(base + p, { redirect: 'manual' })).status === status, p);

server.close(); await db.close();
console.log(`\n${checks - failed} / ${checks} server checks passed`);
process.exit(failed ? 1 : 0);
