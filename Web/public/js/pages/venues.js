// 03 · Venues — every venue with its plan, zones and upcoming events.
import { esc, look, shortTitle } from '../theme.js';
import { venuePlan, seatIcon } from '../plan.js';
import { btn, segments } from '../ui.js';

const modes = {};
const ABOUT = {
  FAN: 'Our flagship hall. Curved rows give every seat a clear line to the stage — built for talks, recitals and performances.',
  FLAT: 'A flexible, level-floor hall beside the labs. Ideal for showcases, demos and workshops where the action happens up close.',
  TIERED: 'Stepped tiers wrap around an open stage under the sky — the home of our evening concerts and festivals.',
};

function block(app, v, i) {
  const next = v.events[0], availability = modes[v.id] === 'availability' && next;
  const fact = (l, a, b, big) => `<div><dt class="eyebrow ${l === 'VIP' ? 'vip' : 'muted'}">${l}</dt><dd class="${big ? 'display h40' : 's16 b'}">${a}</dd><dd class="mono s12 muted">${b}</dd></div>`;
  return `<section class="venue"><div class="venue-info"><p class="mono s13 amber">0${i + 1} · ${v.layout}</p><h2 class="display h58">${esc(v.name.toUpperCase())}</h2><p class="s16 ink2 about">${ABOUT[v.layoutCode]}</p>
    <dl class="venue-facts">${fact('CAPACITY', v.capacity, v.grid, true)}${fact('LAYOUT', v.layout, 'Centre aisle · 2 exits')}${fact('VIP', `${v.vipRowsText} · ${v.vipCapacity} seats`, 'Armchairs with side rests')}${fact('REGULAR', `${v.regularRowsText} · ${v.regularCapacity} seats`, 'Standard seats')}</dl>
    <p class="eyebrow muted">COMING UP HERE</p>${v.events.length ? '' : '<p class="s15 soft">No events on sale yet.</p>'}
    ${v.events.map((e) => `<div class="upcoming"><i style="background:${look(e).accent}"></i><div class="grow"><p class="s15 b clip">${esc(e.title)}</p><p class="mono s11 muted">${e.dayLabel} · ${e.startText} · ${e.vipPriceText} / ${e.regularPriceText}</p></div>
      ${btn('outline', `${e.remaining} left&ensp;→`, 'open', { arg: e.id, cls: 'h40', label: `Choose seats for ${e.title}, ${e.remaining} seats left` })}</div>`).join('')}</div>
    <div class="venue-plan"><div class="between wrap"><p class="eyebrow muted">${esc((availability ? `Availability · ${next.title} · ${next.dayLabel}` : `Seating plan · ${v.capacity} seats`).toUpperCase())}</p>
      ${next ? segments([['zones', 'SEATING ZONES', v.id + '/zones'], ['availability', 'AVAILABILITY · ' + shortTitle(next).toUpperCase(), v.id + '/availability']], availability ? 'availability' : 'zones', 'mode', 'mono') : ''}</div>
      <div class="plan-frame">${venuePlan(app.venuePlan(v.id, availability ? next.id : ''), { mode: availability ? 'seats' : 'zones', label: `${v.name} seating plan, ${v.capacity} seats` })}</div>
      <ul class="legend small"><li>${seatIcon(true, 'available', 22)}VIP</li><li>${seatIcon(false, 'available', 22)}Regular</li>${availability ? `<li>${seatIcon(false, 'booked', 22)}Taken for ${esc(shortTitle(next))}</li>` : ''}<li><i class="exit-key"></i>Exit</li></ul></div></section>`;
}

export default {
  render({ app }) {
    const venues = app.venues, stat = (n, l) => `<div><b class="display">${n}</b><span class="eyebrow muted">${l}</span></div>`;
    return `<div class="gutter venues"><section class="venues-head"><div><p class="eyebrow muted">VENUES</p><h1 class="display h104">THREE STAGES.<br><span class="amber">ONE BOX OFFICE.</span></h1></div>
      <div class="venue-stats">${stat(venues.length, 'VENUES')}${stat(venues.reduce((a, v) => a + v.capacity, 0), 'SEATS IN TOTAL')}${stat(app.totals.eventsOnSale, 'EVENTS ON SALE')}</div></section>${venues.map((v, i) => block(app, v, i)).join('')}</div>`;
  },
  actions: {
    open: (id, { openSeats }) => openSeats(id),
    mode(key, { render }) { const [id, m] = key.split('/'); modes[id] = m; render(); },
  },
};
