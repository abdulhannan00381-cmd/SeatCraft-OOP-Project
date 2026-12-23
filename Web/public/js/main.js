// Shell: top bar, routing (#discover, #seats/EVT01, #bookings/EVT01/BKG-0013 ...),
// rendering and event delegation.
import { AppController } from './controller.js';
import { SharedController } from './shared.js';
import { esc } from './theme.js';
import { btn } from './ui.js';
import { saveBlob } from './ticket.js';
import discover from './pages/discover.js';
import seats from './pages/seats.js';
import bookings from './pages/bookings.js';
import venues from './pages/venues.js';
import organizer from './pages/organizer.js';
import login from './pages/login.js';

const pages = { discover, seats, bookings, venues, organizer };
const root = document.getElementById('app');
const demo = document.documentElement.dataset.edition !== 'production';

let storage;
try { storage = window.localStorage; } catch { storage = null; }
storage ||= { getItem: () => null, setItem() { throw new Error('no storage'); } };

// Shared: bookings live on the server. Otherwise they stay in this browser (/demo/).
const app = document.documentElement.dataset.store === 'shared' ? new SharedController(storage, demo) : new AppController(storage, demo);
let page = 'discover', result = '';
const scrollY = {};

const ctx = {
  app, render,
  get page() { return current(); },
  signedIn() { organizer.init(app); history.replaceState(null, '', '#organizer'); render(); },
  go: (p) => { location.hash = p === 'seats' && seats.eventId ? `seats/${seats.eventId}` : p; },
  openSeats: (id) => { location.hash = `seats/${id}`; },
  openTicket(e, b, download = false) {
    const target = `#bookings/${e}/${b}`;
    if (location.hash === target) { bookings.select(e, b); render(); } else location.hash = target;
    if (download) setTimeout(() => bookings.download(ctx), 600);
  },
};

const current = () => page === 'organizer' && app.shared && !app.organizer ? login : pages[page];

const offlinePage = () => `<section class="load-error"><h1 class="display">WE COULDN'T REACH THE BOX OFFICE</h1><p class="s16 ink2 loose">Please check your connection and try again. Your bookings are safe on the server.</p><div>${btn('primary', 'Try again', 'retry')}</div></section>`;
const errorPage = () => `<section class="load-error"><h1 class="display">WE COULDN'T OPEN YOUR BOOKINGS</h1><p class="mono s13 pink">${esc(app.loadError)}</p>
  <p class="s16 ink2 loose">Nothing has been changed. You can save a copy of the data, or start again with the ${demo ? 'sample programme' : 'three venues'} — the damaged file will be kept beside it for inspection.</p>
  <div class="row gap12 wrap">${btn('primary', `Start again with the ${demo ? 'sample programme' : 'three venues'}`, 'restore')}${btn('secondary', 'Save a copy of the data', 'export')}</div>${result ? `<p class="s14 muted">${esc(result)}</p>` : ''}</section>`;

// Shrinks [data-fit="max,min"] text until it fits its box (Qt's Text.Fit).
function fitText() {
  for (const el of root.querySelectorAll('[data-fit]')) {
    const [max, min] = el.dataset.fit.split(',').map(Number);
    const limit = Math.min(max, parseFloat(getComputedStyle(el).getPropertyValue('--fit-max')) || max);
    let size = limit;
    el.style.fontSize = size + 'px';
    while (size > min && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) el.style.fontSize = --size + 'px';
  }
}

// Redraws the current page, keeping keyboard focus and inner scroll positions.
function render(focusKey) {
  const active = document.activeElement, key = focusKey || (root.contains(active) ? active.dataset.k : ''), caret = active?.selectionStart;
  const scrolls = [...root.querySelectorAll('[data-scroll]')].map((e) => [e.dataset.scroll, e.scrollLeft, e.scrollTop]);
  root.innerHTML = app.offline ? offlinePage() : app.loadError ? errorPage() : current().render(ctx);
  document.querySelector('.topbar').hidden = !!(app.loadError || app.offline);
  fitText();
  for (const [k, x, y] of scrolls) { const e = root.querySelector(`[data-scroll="${k}"]`); if (e) { e.scrollLeft = x; e.scrollTop = y; } }
  // On phones the seat plan is wider than the screen: start in the middle.
  const plan = root.querySelector('.plan-scroll');
  if (plan && !scrolls.some(([k]) => k === 'plan')) plan.scrollLeft = (plan.scrollWidth - plan.clientWidth) / 2;
  if (key) {
    const e = root.querySelector(`[data-k="${CSS.escape(key)}"]`);
    e?.focus({ preventScroll: !focusKey });
    if (e?.matches('input') && caret != null && !focusKey) e.setSelectionRange(caret, caret);
  }
}

function route() {
  const [p, a, b] = location.hash.slice(1).split('/'), next = pages[p] ? p : 'discover', changed = next !== page;
  if (changed) scrollY[page] = window.scrollY;
  page = next;
  if (page === 'seats' && a) seats.setEvent(a);
  if (page === 'bookings' && a && b) bookings.select(a, b);
  if (page === 'organizer' && a === 'setup' && b) login.setCode(b);
  const nav = page === 'seats' ? 'discover' : page;
  document.querySelectorAll('.topbar [data-page]').forEach((l) => {
    l.classList.toggle('active', l.dataset.page === nav);
    if (l.dataset.page === nav) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current');
  });
  render();
  if (changed) window.scrollTo(0, page === 'seats' || (page === 'bookings' && a) ? 0 : scrollY[page] || 0);
}

const shared = {
  go: (p) => ctx.go(p),
  restore() { const r = app.restoreSampleData(); result = r.message; if (r.ok) organizer.init(app); render(); },
  async retry() { await app.refresh(); if (!app.offline) organizer.init(app); render(); },
  async logout() { await app.logout(); render(); },
  export() { saveBlob(new Blob([app.rawData()], { type: 'text/plain' }), 'seatcraft.txt'); },
};
// One action at a time: a second click while the server is answering does nothing.
let busy = false;
async function act(name, arg) {
  if (busy) return;
  busy = true;
  try { await (current().actions[name] || shared[name])?.(arg, ctx); } finally { busy = false; }
}

root.addEventListener('click', (e) => { const t = e.target.closest('[data-act]'); if (t && !t.disabled) act(t.dataset.act, t.dataset.seat || t.dataset.arg); });
root.addEventListener('keydown', (e) => {
  const seat = e.target.closest?.('[data-seat]');
  if (seat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act('seat', seat.dataset.seat); }
});
root.addEventListener('submit', (e) => { e.preventDefault(); act(e.target.dataset.submit); });
root.addEventListener('input', (e) => { const n = e.target.dataset.input; if (n) current().inputs?.[n]?.(e.target.value, ctx); });
for (const type of ['pointerover', 'focusin'])
  root.addEventListener(type, (e) => { const seat = e.target.closest?.('[data-seat]'); if (seat && page === 'seats') seats.look(seat.dataset.seat, ctx); });

window.addEventListener('hashchange', route);
// Another tab saved: show its changes here too.
window.addEventListener('storage', (e) => { if (!app.shared && (e.key === app.path || e.key === null)) { app.reload(); render(); } });
let timer;
window.addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(fitText, 100); });
document.fonts?.ready.then(fitText);

if (app.shared) {
  await app.refresh();
  // Keep every open screen current with bookings made elsewhere.
  const poll = async () => { if (!document.hidden && !busy && !app.offline && await app.refresh() && !busy) render(); };
  setInterval(poll, 8000);
  document.addEventListener('visibilitychange', poll);
}
if (!app.loadError) organizer.init(app);
// The display font is local and loads at once; without it the web fallback is used.
await document.fonts?.load('700 condensed 48px "SeatCraft Display"').catch(() => {});
route();
