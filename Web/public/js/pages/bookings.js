// 04 · Ticket & bookings — the selected booking as a ticket, plus search and cancellation.
import { esc, shortTitle } from '../theme.js';
import { eventArt } from '../art.js';
import { venuePlan } from '../plan.js';
import { btn, segments } from '../ui.js';
import { saveTicket } from '../ticket.js';

const s = { e: '', b: '', query: '', filter: 'All', confirmOpen: false, flash: '', flashOk: true, pdf: '' };
let shownKey = '';

const clearPdf = () => { if (s.pdf) URL.revokeObjectURL(s.pdf); s.pdf = ''; };
function select(e, b) {
  s.e = e; s.b = b; s.confirmOpen = false; s.flash = ''; clearPdf();
}
function current(app) {
  if (app.bookingDetails(s.e, s.b)) return [s.e, s.b];
  const [first] = app.searchBookings('', 'All');
  return first ? [first.eventId, first.bookingId] : ['', ''];
}
const field = (l, v) => `<div><p class="tl">${l}</p><p class="tv">${esc(v)}</p></div>`;

function ticketCard(b) {
  const ev = { id: b.eventId, title: b.eventTitle, category: b.category };
  return `<div class="ticket-scroll" data-scroll="ticket"><article class="ticket" aria-label="Ticket ${b.bookingId}">
    ${eventArt(ev, { inner: `<div class="ticket-short"><p class="display">${esc(shortTitle(ev).toUpperCase())}</p><p class="mono">${esc(`${b.eventId} · ${b.category}`.toUpperCase())}</p></div>` })}
    <div class="ticket-main"><p class="tl admit">ADMIT ${b.count} · ${b.categoryLine}</p><h2 class="display ticket-title" data-fit="48,22">${esc(b.eventTitle.toUpperCase())}</h2>
      <div class="ticket-fields">${field('DATE', b.displayDate)}${field('TIME', b.timeRange)}${field('VENUE', b.venueName)}${field('NAME', b.customer)}</div>
      <div class="ticket-seats"><div><p class="tl">SEATS</p><p class="display" data-fit="62,14">${b.seatsText}</p></div>${b.count < 4 ? '<p class="mono">Show this ticket at the entrance</p>' : ''}</div></div>
    <div class="ticket-perf"></div>
    <div class="ticket-stub"><div><p class="tl">BOOKING</p><p class="mono id">${b.bookingId}</p></div><div><p class="tl">ADMIT</p><p class="display count">${b.count}</p></div><div><p class="tl">TOTAL</p><p class="display sum">${b.totalText}</p></div></div>
    ${b.confirmed ? '' : '<div class="stamp"><span class="display">CANCELLED</span></div>'}</article></div>`;
}

function list(app, e, b) {
  const rows = app.searchBookings(s.query, s.filter);
  if (!rows.length) return `<p class="list-empty">${s.query.trim() ? `No booking matches “${esc(s.query)}”. Check the ID (e.g. BKG-0013) or try part of the customer's name.` : 'No bookings here yet.'}</p>`;
  return rows.map((r) => `<button type="button" class="booking ${r.eventId === e && r.bookingId === b ? 'on' : ''}" data-act="select" data-arg="${r.eventId}/${r.bookingId}" data-k="row${r.eventId}${r.bookingId}"${r.eventId === e && r.bookingId === b ? ' aria-current="true"' : ''}>
    <span class="mono s13">${r.eventId} · ${r.bookingId}</span><span class="status ${r.confirmed ? '' : 'off'}">${r.status}</span>
    <b class="clip">${esc(r.customer)}</b><span class="mono s12 soft clip right">${r.seats}</span><span class="s12 muted clip whole">${esc(r.eventTitle)} · ${r.totalText}</span></button>`).join('');
}

export default {
  select,
  render({ app }) {
    const [ce, cb] = current(app), b = app.bookingDetails(ce, cb), all = app.searchBookings('', 'All'), confirmed = all.filter((x) => x.confirmed).length;
    if (shownKey !== ce + cb) { s.confirmOpen = false; shownKey = ce + cb; }
    const main = !b ? '<p class="s16 soft">No bookings yet. Book seats from Discover and they will appear here.</p>' : `
      <div class="between wrap ticket-head"><div><p class="eyebrow muted">BOOKING ${ce} · ${cb}</p><h1 class="display h72">YOUR TICKET</h1></div>
        <div class="row gap5 wrap">${btn('outline', 'Download ticket&ensp;↓', 'download', { label: 'Download ticket as PDF and image' })}${b.confirmed ? btn('danger', 'Cancel booking', 'askCancel') : ''}${btn('secondary', 'Book more seats', 'more')}</div></div>
      ${ticketCard(b)}
      <div class="ticket-detail"><div class="per-seat"><p class="eyebrow muted">ONE TICKET PER SEAT</p>${b.tickets.map((t) => `<div><b class="display">${t.seat}</b><div><p class="mono s13">${t.id}</p><p class="s13 muted">${t.category} · ${t.priceText}</p></div></div>`).join('')}</div>
        <div class="locator"><div class="between"><span class="eyebrow ink">WHERE YOU'RE SITTING</span><span class="mono s10 muted clip">${esc(b.venueName.toUpperCase())}</span></div>
          ${venuePlan(app.venuePlan(b.venueId, ce), { mode: 'locator', highlight: b.seats, dim: !b.confirmed, label: 'Seat locator. ' + b.seatsAnd })}
          <p class="mono s11 muted">${b.confirmed ? 'Your seats: ' : 'Released: '}${b.seatsText}${b.venueId === 'MA' ? ' · enter by the centre aisle' : ' · nearest exit on the side aisle'}</p></div></div>
      ${s.confirmOpen && b.confirmed ? `<div class="cancel-box" role="alertdialog" aria-label="Cancel the whole booking?"><div class="grow"><h2 class="display h28">CANCEL THE WHOLE BOOKING?</h2>
        <p class="s14 ink2">${b.seatsAnd} will be released for ${esc(b.eventTitle)} and become available to other guests. The booking stays in history as Cancelled. This can't be undone.</p></div>
        ${btn('secondary', 'Keep booking', 'keep')}${btn('danger', 'Confirm cancellation', 'cancel')}</div>` : ''}
      ${s.flash ? `<div class="flash ${s.flashOk ? '' : 'error'}" role="status"><span>${esc(s.flash)}</span>${s.pdf ? `<a class="navlink" href="${s.pdf}" target="_blank" rel="noopener">Open PDF</a>` : ''}</div>` : ''}
      <dl class="facts"><div><dt>REFERENCE</dt><dd class="mono">${ce} · ${cb}</dd></div><div><dt>EVENT DATE</dt><dd>${b.displayDate}</dd></div><div><dt>ISSUED BY</dt><dd>Box office · Desk 01</dd></div><div><dt>STATUS</dt><dd class="${b.confirmed ? 'ok' : 'bad'}">${b.status}</dd></div></dl>`;
    return `<div class="with-rail rail440"><section class="ticket-col">${main}</section>
      <aside class="rail list-rail"><div class="list-head"><div><h2 class="display h36">BOOKINGS</h2><p class="mono s12 muted">${all.length} records · ${confirmed} confirmed · ${all.length - confirmed} cancelled${app.shared && !app.organizer ? '<br>Made in this browser' : ''}</p></div>
        <div><label class="eyebrow muted" for="search">SEARCH BY BOOKING ID OR NAME</label><input id="search" class="field" type="search" data-input="search" data-k="search" value="${esc(s.query)}" placeholder="e.g. BKG-0013 or Ayesha" autocomplete="off"></div>
        ${segments([['All', 'All'], ['Confirmed', 'Confirmed'], ['Cancelled', 'Cancelled']], s.filter, 'filter')}</div>
        <div class="booking-list" id="booking-list" data-scroll="list">${list(app, ce, cb)}</div></aside></div>`;
  },
  inputs: {
    search(v, { app }) { s.query = v; const el = document.getElementById('booking-list'); el.innerHTML = list(app, ...current(app)); el.scrollTop = 0; },
  },
  async download({ app, render }) {
    const [e, b] = current(app), details = app.bookingDetails(e, b);
    if (!details) return;
    const r = await saveTicket(details);
    clearPdf();
    s.flash = r.message; s.flashOk = r.ok;
    if (r.ok) s.pdf = URL.createObjectURL(r.pdf);
    render();
  },
  actions: {
    select(key, { openTicket }) { openTicket(...key.split('/')); },
    filter(f, { render }) { s.filter = f; render(); },
    download(_, ctx) { return ctx.page.download(ctx); },
    askCancel(_, { render }) { s.confirmOpen = true; s.flash = ''; clearPdf(); render('keep'); },
    keep(_, { render }) { s.confirmOpen = false; render(); },
    async cancel(_, { app, render }) {
      const [e, b] = current(app), d = app.bookingDetails(e, b), r = await app.cancelBooking(e, b);
      s.confirmOpen = false; s.flashOk = r.ok;
      s.flash = r.ok ? `Booking ${b} has been cancelled. ${d.seatsAnd}${d.count > 1 ? ' are' : ' is'} now available again for ${d.eventTitle}.` : r.message;
      render();
    },
    more(_, { app, openSeats }) { openSeats(current(app)[0]); },
  },
};
