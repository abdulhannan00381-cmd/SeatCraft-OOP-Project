// 02 · Seat selection — works for every venue layout.
import { esc, look, shortTitle } from '../theme.js';
import { eventArt } from '../art.js';
import { venuePlan, viewFromSeat, seatIcon } from '../plan.js';
import { btn, segments, stepper } from '../ui.js';

const s = { eventId: '', qty: 2, pref: 'Any', name: '' };
const STEPS = ['seats', 'details', 'done'];
let popped = [];

function resetFlow() { Object.assign(s, { selected: [], step: 'seats', message: '', isError: false, inspected: '', done: null }); }
resetFlow();
const say = (message, isError) => { s.message = message; s.isError = isError; };
const viewSeat = (app) => s.inspected || s.selected[0] || app.bestTogether(s.eventId, 1, 'Any')[0] || '';

const header = (ev) => `<section class="gutter seat-head">
  ${btn('secondary', '←', 'back', { cls: 'square44', label: 'Back to Discover' })}${eventArt(ev, { cls: 'thumb', text: false })}
  <div class="grow"><p class="eyebrow stage">${esc(`${ev.category} · ${ev.venueName}`.toUpperCase())}</p><h1 class="display h46">${esc(ev.title.toUpperCase())}</h1>
  <p class="mono s13 soft">${esc(`${ev.displayDate} · ${ev.timeRange} · ${ev.venueName}`.toUpperCase())}</p></div>
  <ol class="steps">${['SEATS', 'DETAILS', 'CONFIRMED'].map((t, i) => {
    const now = STEPS.indexOf(s.step);
    return `<li class="${i === now ? 'now' : i < now ? 'past' : ''}"${i === now ? ' aria-current="step"' : ''}><b class="display">0${i + 1}</b>${t}</li>`;
  }).join('')}</ol></section>`;

function rail(app, ev) {
  if (s.step === 'done') {
    const d = s.done;
    return `<div class="stack18"><div class="row gap14"><span class="tick">✓</span><div><p class="eyebrow ok">REFERENCE ${d.bookingId}</p><h2 class="display h34" tabindex="-1" data-k="done">BOOKING CONFIRMED</h2></div></div>
      <div class="receipt"><div style="background:${look(ev).block}"><p class="mono">${esc(`${shortTitle(ev)} · ${ev.dayLabel}`.toUpperCase())}</p><p class="display">${d.seatsText}</p><p>${esc(d.customer)}</p></div>
        <div>${d.tickets.map((t) => `<p class="between mono s13 soft"><span>${t.id} · ${t.seat} · ${t.category}</span><span>${t.priceText}</span></p>`).join('')}<hr><p class="between"><span>Total</span><span class="mono">${d.totalText}</span></p></div></div>
      ${btn('primary', 'View ticket', 'ticket', { cls: 'wide h54' })}${btn('outline', 'Download ticket (PDF + image)&ensp;↓', 'download', { cls: 'wide' })}${btn('secondary', 'Book more seats', 'again', { cls: 'wide' })}</div>`;
  }
  const p = app.priceSelection(s.eventId, s.selected), n = s.selected.length, seat = viewSeat(app);
  return `<div class="stack18"><div class="between"><h2 class="display h32">YOUR SEATS</h2><span class="mono s12 muted">${n} ${n === 1 ? 'seat' : 'seats'}</span></div>
    ${n ? '' : `<p class="s15 soft rail-hint">Choose any open seat, or let us find the best seats together. Armchairs in ${ev.vipRowsText.toLowerCase().replace(/ (.*)/, (x) => x.toUpperCase())} are VIP.</p>`}
    <div>${p.items.map((i) => `<div class="picked"><b class="display">${i.id}</b><div class="grow"><p>Row ${i.row} · Seat ${i.number}</p><p class="mono s12 muted">${i.category} · ${i.priceText}</p></div>
      ${s.step === 'seats' ? btn('secondary', '×', 'seat', { arg: i.id, cls: 'square32', label: 'Remove seat ' + i.id, k: 'rm' + i.id }) : ''}</div>`).join('')}</div>
    <div id="seat-view">${viewFromSeat(app.viewFromSeat(s.eventId, seat), seat)}</div>
    <div class="perforation"></div>
    ${p.lines.map((l) => `<p class="between s14 soft"><span>${l.label}</span><span class="mono">${l.amount}</span></p>`).join('')}
    <div class="between end"><span class="eyebrow muted">TOTAL</span><b class="display total">${p.totalText}</b></div>
    <p class="mono s11 dim right">No booking fees</p>
    ${s.step === 'seats' ? `<div class="stack12">${btn('primary', 'Continue', 'details', { cls: 'wide h54' })}<p class="s13 muted">Seats aren't reserved until you confirm the booking.</p></div>`
      : `<form class="stack12" data-submit="confirm"><label class="eyebrow muted" for="customer">CUSTOMER NAME</label>
        <input id="customer" class="field" data-input="name" data-k="name" value="${esc(s.name)}" placeholder="Full name" autocomplete="off" maxlength="80">
        <button class="btn primary wide h54" data-k="confirm">Confirm booking</button>${btn('secondary', 'Back to seats', 'seats', { cls: 'wide' })}
        <p class="s13 muted">We'll make sure these seats are still free the moment you confirm.${app.shared ? ' Only you and the organizers can see the name.' : ''}</p></form>`}</div>`;
}

const messageBar = () => `<div class="message-slot" role="status">${s.message ? `<p class="message ${s.isError ? 'error' : ''}">${esc(s.message)}</p>` : ''}</div>`;

function toggle(id, ctx) {
  if (s.step !== 'seats') { say('Go back to seats to change your selection.', true); return ctx.render(); }
  s.inspected = id;
  if (ctx.app.isSeatBooked(s.eventId, id)) { say(`Seat ${id} is already taken. Please choose another seat.`, true); return ctx.render(); }
  if (s.selected.includes(id)) s.selected = s.selected.filter((x) => x !== id);
  else { s.selected = [...s.selected, id]; popped = [id]; }
  s.message = '';
  ctx.render();
}

export default {
  setEvent(id) { if (id !== s.eventId) { s.eventId = id; resetFlow(); } },
  get eventId() { return s.eventId; },
  render({ app }) {
    const onSale = app.events.filter((e) => e.onSale), ev = onSale.find((e) => e.id === s.eventId);
    // Someone else may have booked a selected seat meanwhile.
    const lost = ev ? s.selected.filter((x) => app.isSeatBooked(s.eventId, x)) : [];
    if (lost.length) {
      s.selected = s.selected.filter((x) => !lost.includes(x));
      if (!s.message) say(`${lost.join(' and ')} ${lost.length > 1 ? 'were' : 'was'} just booked by someone else. Please choose another seat.`, true);
    }
    if (s.step === 'details' && !s.selected.length) s.step = 'seats';
    const chips = `<nav class="gutter chips" aria-label="Events on sale">${onSale.map((e) => `<button type="button" class="chip" data-act="choose" data-arg="${e.id}" data-k="chip${e.id}" aria-pressed="${e.id === s.eventId}">
      <i style="background:${look(e).accent}"></i><span><b class="clip">${esc(shortTitle(e))}</b><span class="mono">${e.dayLabel} · ${e.startText} · ${esc(e.venueName.split(' ')[0])}</span><span class="mono ${e.remaining <= 10 ? 'amber' : ''}">${e.remaining} seats left</span></span></button>`).join('')}</nav>`;
    if (!ev) return chips + `<section class="gutter none"><h1 class="display h64">${onSale.length ? 'CHOOSE AN EVENT ABOVE' : 'NOTHING TO BOOK YET'}</h1>
      <p class="s17 ink2">${onSale.length ? 'Pick an event to see its seating plan.' : 'Publish an event in the Organizer and its seating plan will appear here.'}</p>${btn('secondary', '← Back to Discover', 'back')}</section>`;

    const plan = venuePlan(app.venuePlan(ev.venueId, ev.id), { selected: s.selected, inspected: viewSeat(app), popped, interactive: true, vipPrice: ev.vipPriceText, regularPrice: ev.regularPriceText });
    popped = [];
    return chips + header(ev) + `<div class="with-rail rail420"><section class="plan-col">
      <div class="between wrap mono s12 soft"><span><span class="vip">VIP</span> · ${ev.vipRowsText.toUpperCase()} · ${ev.vipPriceText} · ${ev.vipOpen} open&emsp;&ensp;REGULAR · ${ev.regularRowsText.toUpperCase()} · ${ev.regularPriceText} · ${ev.regularOpen} open</span><span class="muted">${ev.remaining} of ${ev.capacity} seats open</span></div>
      <div class="row gap14 wrap best"><span class="eyebrow ink">BEST SEATS TOGETHER</span>${stepper(s.qty, 'qty')}${segments([['Any', 'ANY'], ['VIP', 'VIP'], ['Regular', 'REGULAR']], s.pref, 'pref', 'mono')}${btn('outline', 'Find seats', 'best', { cls: 'h36' })}</div>
      ${messageBar()}<div class="plan-scroll" data-scroll="plan">${plan}</div>
      <ul class="legend"><li>${seatIcon(false, 'available')}Regular · ${ev.regularPriceText}</li><li>${seatIcon(true, 'available')}VIP armchair · ${ev.vipPriceText}</li><li>${seatIcon(false, 'selected')}Your selection</li><li>${seatIcon(false, 'booked')}Taken</li></ul>
      </section><aside class="rail">${rail(app, ev)}</aside></div>`;
  },
  // Pointing at a seat updates the ring and the view without redrawing the page.
  look(id, { app }) {
    if (!id || id === s.inspected || s.step === 'done') return;
    s.inspected = id;
    document.querySelectorAll('.seat.inspected').forEach((e) => e.classList.remove('inspected'));
    document.querySelector(`[data-seat="${id}"]`)?.classList.add('inspected');
    document.getElementById('seat-view').innerHTML = viewFromSeat(app.viewFromSeat(s.eventId, id), id);
  },
  inputs: { name(v) { s.name = v; } },
  actions: {
    seat: toggle,
    choose: (id, { openSeats }) => openSeats(id),
    back: (_, { go }) => go('discover'),
    qty(d, { render }) { s.qty = Math.min(6, Math.max(1, s.qty + +d)); render(); },
    pref(p, { render }) { s.pref = p; render(); },
    best(_, { app, render }) {
      if (s.step !== 'seats') return;
      const seats = app.bestTogether(s.eventId, s.qty, s.pref);
      if (!seats.length) say(`There are no ${s.qty} seats together${s.pref === 'Any' ? '' : ' in ' + s.pref}. Try fewer seats or another category.`, true);
      else {
        popped = seats.filter((x) => !s.selected.includes(x));
        s.selected = seats; s.inspected = seats[0];
        say(`Best ${s.qty} seats together: ${seats.join(' · ')} in row ${seats[0][0]}, closest to the centre.`, false);
      }
      render();
      const box = document.querySelector('.plan-scroll'), seat = box?.querySelector('.glyph.selected');
      if (seat) box.scrollLeft += seat.getBoundingClientRect().left - box.getBoundingClientRect().left - box.clientWidth / 2;
    },
    details(_, { render }) {
      if (!s.selected.length) { say('Choose at least one seat to continue.', true); return render(); }
      s.step = 'details'; s.message = '';
      render('name');
    },
    seats(_, { render }) { s.step = 'seats'; s.message = ''; render(); },
    async confirm(_, { app, render }) {
      const r = await app.confirmBooking(s.eventId, s.name, app.priceSelection(s.eventId, s.selected).sorted);
      if (!r.ok) {
        say(r.message, true);
        if (r.message.includes('already booked')) s.step = 'seats';
        return render(s.step === 'details' ? 'name' : undefined);
      }
      Object.assign(s, { done: r.details, selected: [], step: 'done', message: '' });
      render('done');
    },
    ticket: (_, { openTicket }) => openTicket(s.eventId, s.done.bookingId),
    download: (_, { openTicket }) => openTicket(s.eventId, s.done.bookingId, true),
    again(_, { render }) { resetFlow(); s.name = ''; render(); },
  },
};
