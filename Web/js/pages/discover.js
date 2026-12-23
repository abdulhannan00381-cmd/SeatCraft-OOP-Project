// 01 · Discover — featured event, quick book, calendar, posters, venues.
import { esc, look, shortTitle, blurb, hasArt, ROOT } from '../theme.js';
import { eventArt } from '../art.js';
import { venuePlan } from '../plan.js';
import { btn, link, stepper, today, mondayOf, byDate } from '../ui.js';
import { shortDay } from '../controller.js';

const s = { cat: 'All', day: '', qty: 2 };

const empty = () => `<section class="empty-hero gutter"><p class="eyebrow stage">WELCOME TO SEATCRAFT</p><h1 class="display">NO EVENTS ON SALE YET</h1>
  <p class="lead">Create your first event in the Organizer, publish it, and it will appear here ready for booking. Your three venues are already set up.</p>
  <div class="row gap14">${btn('primary', 'Go to Organizer&ensp;→', 'go', { arg: 'organizer' })}${btn('secondary', 'See the venues', 'go', { arg: 'venues' })}</div></section>`;

function hero(app, f, onSale) {
  const best = app.bestTogether(f.id, s.qty, 'Any'), price = app.priceSelection(f.id, best);
  const words = shortTitle(f).toUpperCase().split(' ');
  const year = words.length > 1 && /^\d{4}$/.test(words.at(-1)) ? words.pop() : '';
  const custom = f.id === 'EVT01' && hasArt(f.id, f.title);
  const sameDay = onSale.filter((e) => e.date === f.date && e.id !== f.id);
  const about = blurb(f) ? `${f.title}. ${blurb(f)}` : `${f.category} at ${f.venueName} — ${f.displayDate}. ${f.remaining} of ${f.capacity} seats still open.`;
  return `<section class="hero">
    ${custom ? `<img class="hero-art" src="${ROOT}assets/art/hero_tt.svg" alt="">` : eventArt(f, { text: false, cls: 'hero-poster' })}
    <div class="hero-shade"></div>
    <div class="hero-copy">
      <p class="eyebrow stage">FEATURED · ${esc(f.category.toUpperCase())} · ${f.displayDate.toUpperCase()}</p>
      <h1 class="display"><span class="hero-title ${year ? 'one' : ''}" data-fit="140,48">${esc(words.join(' '))}</span>${year ? `<span class="hero-year">${year}</span>` : ''}</h1>
      <p class="hero-blurb">${esc(about)}</p>
      <p class="mono hero-meta">${f.timeRange}<i>/</i>${esc(f.venueName)}<i>/</i>VIP ${f.vipPriceText} · Regular ${f.regularPriceText}</p>
      <div class="row gap14">${btn('primary', 'Choose seats&ensp;→', 'open', { arg: f.id, k: 'choose' })}${btn('secondary', 'View seating plan', 'open', { arg: f.id, k: 'viewplan' })}</div>
    </div>
    <aside class="quick" aria-label="Quick book">
      <div class="between"><span class="eyebrow ink">QUICK BOOK</span><span class="mono s12"><b class="amber">${f.remaining}</b> of ${f.capacity} open</span></div>
      ${venuePlan(app.venuePlan(f.venueId, f.id), { mode: 'locator', highlight: best, label: `Best ${s.qty} seats together: ${best.join(', ')}` })}
      <div class="between">${stepper(s.qty + (s.qty === 1 ? ' seat' : ' seats'), 'qty')}
        <div class="right"><div class="display quick-seats">${best.length ? best[0] + (best.length > 1 ? '–' + best.at(-1) : '') : 'None free'}</div>
        <div class="mono s11 muted">${best.length ? `${price.items[0].category} · row ${best[0][0]} · together` : 'Try fewer seats'}</div></div></div>
      ${btn('outline', `Review best seats&emsp;${best.length ? price.totalText : ''}&ensp;→`, 'open', { arg: f.id, cls: 'wide h44', disabled: !best.length, k: 'review' })}
      ${sameDay.length ? `<hr><p class="eyebrow muted">ALSO ON ${f.dayLabel.toUpperCase()}</p>` + sameDay.map((e) =>
        `<button type="button" class="also between" data-act="open" data-arg="${e.id}"><span class="clip">${esc(e.title)}</span><span class="mono s12 muted">${e.startText} · ${esc(e.venueName.split(' ')[0])}</span></button>`).join('') : ''}
    </aside></section>`;
}

const poster = (e) => {
  const low = e.remaining <= 10;
  return `<button type="button" class="poster" data-act="open" data-arg="${e.id}" data-k="poster${e.id}" aria-label="${esc(`${e.title}, ${e.dayLabel}, ${e.startText}, ${e.venueName}, ${e.remaining} seats left`)}">
    ${eventArt(e)}<span class="display poster-title">${esc(e.title.toUpperCase())}</span>
    <span class="mono s11 muted clip">${esc(`${e.weekday} ${e.dayNumber} ${e.month} · ${e.startText} · ${e.venueName}`.toUpperCase())}</span>
    <span class="between"><span class="s13 soft">${esc(e.category)}</span><span class="mono s12 ${low ? 'amber' : ''}">${e.remaining} left${low ? ' · selling fast' : ''}</span></span>
    <span class="bar ${low ? 'low' : ''}"><i style="width:${100 * e.booked / Math.max(1, e.capacity)}%"></i></span></button>`;
};

export default {
  render({ app }) {
    const onSale = app.events.filter((e) => e.onSale), soonest = [...onSale].sort(byDate), now = today();
    // Featured = the next event on sale, or the earliest one if all are in the past.
    const f = soonest.find((e) => e.date >= now) || soonest[0];
    const shown = onSale.filter((e) => (s.cat === 'All' || e.category === s.cat) && (!s.day || e.date === s.day));
    const days = app.calendar(mondayOf(f ? f.date : now), 14);
    const cats = ['All', ...[...new Set(onSale.map((e) => e.category))].sort()];
    const count = (c) => c === 'All' ? onSale.length : onSale.filter((e) => e.category === c).length;
    return (f ? hero(app, f, onSale) : empty()) + `
      <section class="gutter calendar-head between"><div><p class="eyebrow muted">CALENDAR</p><h2 class="display h40">${`${days[0].label.slice(4)} – ${days[13].label.slice(4)}`.toUpperCase()}</h2></div>
        <div class="row gap26 wrap">${cats.map((c) => link(`${esc(c)}&ensp;${count(c)}`, 'cat', { arg: c, active: s.cat === c })).join('')}</div></section>
      <div class="scroll-x gutter" data-scroll="calendar"><div class="calendar">${days.map((d) => `<button type="button" class="day ${s.day === d.date ? 'on' : ''} ${d.onSale ? 'has' : ''}" data-act="day" data-arg="${d.date}" data-k="day${d.date}" aria-pressed="${s.day === d.date}" aria-label="${d.label}, ${d.onSale} events">
        <span class="mono">${d.weekday}</span><span class="display">${d.day}</span><span class="dots">${'<i></i>'.repeat(d.onSale)}</span></button>`).join('')}</div></div>
      <section class="gutter posters-head between"><h2 class="display h40">NOW BOOKING</h2><div class="row gap14"><span class="mono s12 muted">${shown.length} of ${onSale.length} events${s.day ? ' · ' + shortDay(s.day).slice(4) : ''}${s.cat !== 'All' ? ' · ' + esc(s.cat) : ''}</span>
        ${s.cat !== 'All' || s.day ? link('Clear filters', 'clear') : ''}</div></section>
      ${shown.length ? '' : '<p class="gutter s16 soft">No events match this filter. Try another day or category.</p>'}
      <div class="gutter posters">${shown.map(poster).join('')}</div>
      <section class="gutter venue-strip"><p class="eyebrow muted">VENUES</p><div>${app.venues.map((v) => {
        const n = v.events[0];
        return `<button type="button" data-act="go" data-arg="venues" data-k="strip${v.id}"><span class="display">${esc(v.name.toUpperCase())}</span>
          <span class="mono s11 muted">${`${v.capacity} seats · ${v.layout} · VIP ${v.vipRowsText.replace(/Rows? /, '')}`.toUpperCase()}</span>
          <span class="s14 soft">${n ? esc(`Next: ${n.title} · ${n.weekday} ${n.startText}`) : 'No events on sale'}</span></button>`;
      }).join('')}</div></section>`;
  },
  actions: {
    open: (id, { openSeats }) => openSeats(id),
    qty(d, { render }) { s.qty = Math.min(6, Math.max(1, s.qty + +d)); render(); },
    cat(c, { render }) { s.cat = c; render(); },
    day(d, { render }) { s.day = s.day === d ? '' : d; render(); },
    clear(_, { render }) { s.cat = 'All'; s.day = ''; render(); },
  },
};
