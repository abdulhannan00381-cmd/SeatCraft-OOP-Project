// 05 · Organizer — programme KPIs, venue timeline, conflict resolution, events.
import { esc, look, shortTitle } from '../theme.js';
import { eventArt } from '../art.js';
import { btn, today, mondayOf, byDate } from '../ui.js';
import { util } from '../core.js';

const s = { week: '', day: '', fix: 0, notice: '', noticeOk: true };
const WARN = '<span class="warn">⚠️</span> ';
const showDate = (ymd) => { s.week = mondayOf(ymd); s.day = ymd; };
const notify = (r) => { s.notice = r.message; s.noticeOk = r.ok; };

// Open on the week that matters: a conflict first, else the next event, else today.
function init(app) {
  const [c] = app.conflicts(), evs = app.events.sort(byDate), next = evs.find((e) => e.date >= today()) || evs.at(-1);
  showDate(c ? c.date : next ? next.date : today());
}

function timeline(app, conflict, fix) {
  const lanes = app.timeline(s.day), blocks = lanes.flatMap((v) => v.blocks);
  // 12:00–22:00, widened if an event starts earlier or ends later.
  const preview = fix && conflict.date === s.day ? fix : null, all = preview ? [...blocks, preview] : blocks;
  const t0 = Math.floor(Math.min(720, ...all.map((b) => b.start)) / 60) * 60, t1 = Math.ceil(Math.max(1320, ...all.map((b) => b.end)) / 60) * 60;
  const pc = (m) => (100 * (m - t0) / (t1 - t0)).toFixed(3) + '%', wide = (a, b) => (100 * (b - a) / (t1 - t0)).toFixed(3) + '%';
  const hours = Array.from({ length: (t1 - t0) / 60 + 1 }, (_, i) => t0 + i * 60), now = new Date(), min = now.getHours() * 60 + now.getMinutes();
  return `<div class="scroll-x" data-scroll="timeline"><div class="timeline"><div class="ruler">${hours.map((h) => `<span style="left:${pc(h)}">${h === 1440 ? '24:00' : util.formatTime(h)}</span>`).join('')}</div>
    ${lanes.map((v) => {
      const show = preview && preview.venueId === v.id;
      return `<div class="lane" style="height:${v.lanes * 68 + 12 + (v.overlaps.length ? 24 : 0)}px"><div class="lane-name"><p class="clip">${esc(v.name)}</p><p class="mono s11 dim">${v.capacity} SEATS</p>${v.overlaps.length ? `<p class="mono s11 bad">${WARN}CONFLICT</p>` : ''}</div>
        <div class="track">${hours.map((h) => `<i class="hour" style="left:${pc(h)}"></i>`).join('')}
        ${!v.blocks.length && !show ? '<p class="free">No events · available all day</p>' : ''}
        ${v.blocks.map((b) => { const l = look({ id: b.eventId, title: b.title, category: b.category }); return `<div class="block" title="${esc(`${b.title} · ${b.timeText}`)}" style="left:${pc(b.start)};width:${wide(b.start, b.end)};top:${8 + b.lane * 68}px;background:${l.block};border-color:${b.conflict ? '#FF6B5E' : l.edge}"><p class="clip">${esc(b.title)}</p><p class="between mono"><span>${b.timeText}</span><span>${b.occupancy}</span></p></div>`; }).join('')}
        ${show ? `<div class="preview" style="left:${pc(preview.start)};width:${wide(preview.start, preview.end)}"><p class="mono clip">PREVIEW · ${esc(shortTitle(app.event(preview.eventId)).toUpperCase())}</p><p class="mono">${preview.timeText}</p></div>` : ''}
        ${v.overlaps.map((o) => `<div class="overlap" style="left:${pc(o.start)};width:${wide(o.start, o.end)}"><span>${o.minutes} MIN OVERLAP</span></div>`).join('')}
        ${s.day === today() && min >= t0 && min <= t1 ? `<i class="now" style="left:${pc(min)}"></i>` : ''}</div></div>`;
    }).join('')}</div></div>
    <ul class="timeline-key"><li><i class="k-overlap"></i>Overlap in one venue — blocks publishing</li><li><i class="k-preview"></i>Preview of the selected fix</li><li>Back-to-back is fine: an event may start the minute another ends</li></ul>`;
}

function table(events) {
  if (!events.length) return '<p class="s16 soft no-events">No events yet. Use “+ New event” to add your first one — it starts as a draft, then publish it to put it on sale.</p>';
  return `<div class="scroll-x" data-scroll="table"><div class="events" role="table" aria-label="Events"><div class="event-row head" role="row">${['EVENT', 'WHEN · WHERE', 'OCCUPANCY', 'VALUE', 'STATUS'].map((h) => `<span role="columnheader">${h}</span>`).join('')}</div>
    ${events.map((e) => {
      const pct = 100 * e.booked / Math.max(1, e.capacity), [status, cls] = e.hasConflict ? ['CONFLICT', 'bad'] : e.onSale ? ['ON SALE', 'ok'] : ['READY', 'amber'];
      return `<div class="event-row" role="row"><div class="cell-event" role="cell">${eventArt(e, { cls: 'mini', text: false })}<div><p class="s14 b clip">${esc(e.title)}</p><p class="mono s11 dim">${e.id} · ${esc(e.category)}</p></div></div>
        <div role="cell"><p class="mono s12 clip">${e.dayLabel} · ${e.timeRange}</p><p class="s13 soft clip">${esc(e.venueName)}</p></div>
        <div role="cell"><span class="bar occ ${pct > 70 ? 'low' : ''}"><i style="width:${pct}%"></i></span><p class="mono s11 muted">${e.onSale ? `${e.booked} / ${e.capacity} · ${Math.round(pct)}%` : 'Not on sale'}</p></div>
        <span class="mono s13" role="cell">${e.value ? e.valueText : '—'}</span>
        <div class="row gap8" role="cell"><span class="pill ${cls}">${status}</span>${!e.onSale && !e.hasConflict ? btn('outline', 'Publish', 'publish', { arg: e.id, cls: 'h30', label: 'Publish ' + e.title }) : ''}</div></div>`;
    }).join('')}</div></div>`;
}

function conflictPanel(conflicts, c, fix) {
  const n = conflicts.length;
  return `<div class="stack16"><div><p class="eyebrow bad">${WARN}${n} ${n === 1 ? 'CONFLICT BLOCKS' : 'CONFLICTS BLOCK'} PUBLISHING</p><h2 class="display h34 tight">${esc(`${c.venueName} · ${c.dateText}`.toUpperCase())}</h2></div>
    <div class="pair">${[c.first, c.second].map((e) => `<div class="between"><div><p class="s14 b">${esc(e.title)}</p><p class="mono s11 muted">${e.timeRange} · ${e.status} · ${e.booked} BOOKED</p></div><span class="mono s11 ${e.locked ? 'dim' : 'bad'}">${e.locked ? 'LOCKED' : c.minutes + ' MIN OVERLAP'}</span></div>`).join('')}</div>
    <p class="s13 soft loose">${c.fixes.length ? 'Events with bookings keep their time and venue. Pick a fix — the preview on the timeline shows where the event would land before you apply it.' : "Both events already have bookings, so SeatCraft can't move either automatically. Contact the organisers to agree a change."}</p>
    ${c.fixes.length ? `<div class="stack16" role="radiogroup" aria-label="Suggested fixes">${c.fixes.map((f, i) => `<button type="button" class="fix" role="radio" aria-checked="${f === fix}" data-act="fix" data-arg="${i}" data-k="fix${i}"><i></i><span><span class="mono s11 ${i ? 'muted' : 'amber'}">${f.venueId === c.venueId ? 'Same venue' : 'New venue'} · ${f.timeText}${i ? '' : '&emsp;RECOMMENDED'}</span><span class="s14">${esc(f.description)}</span></span></button>`).join('')}</div>
      ${btn('primary', 'Apply &amp; re-check schedule', 'apply', { cls: 'wide h52' })}` : ''}</div>`;
}

export default {
  init,
  render({ app }) {
    const t = app.totals, conflicts = app.conflicts(), c = conflicts[0], fix = c?.fixes[Math.min(s.fix, c.fixes.length - 1)];
    const days = app.calendar(s.week, 7), events = app.events.sort(byDate), week = events.filter((e) => days.some((d) => d.date === e.date)).length, drafts = events.filter((e) => !e.onSale);
    const kpi = (l, v, sub, cls = '', extra = '') => `<div><p class="eyebrow ${cls || 'muted'}">${l}</p><p class="display kpi ${cls}">${v}${extra}</p><p class="mono s12 muted">${esc(sub)}</p></div>`;
    return `<section class="gutter org-head between wrap"><div><p class="eyebrow muted">ORGANIZER · PROGRAMME</p><div class="row gap18"><h1 class="display h72">WEEK OF ${`${days[0].label.slice(4)} – ${days[6].label.slice(4)}`.toUpperCase()}</h1>
        ${btn('secondary', '‹', 'week', { arg: '-7', cls: 'square40', label: 'Previous week' })}${btn('secondary', '›', 'week', { arg: '7', cls: 'square40', label: 'Next week' })}</div></div>
        <div class="row gap12 wrap">${app.shared ? btn('secondary', 'Sign out', 'logout') : ''}${btn('secondary', 'View venues', 'go', { arg: 'venues' })}${btn('primary', '+ New event', 'new')}</div></section>
      <section class="gutter"><div class="kpis">${kpi('SEATS SOLD · ON SALE', t.seatsSold, `${t.percent}% · ${t.eventsOnSale} events on sale`, '', `<small> / ${t.capacityOnSale}</small>`)}${kpi('CONFIRMED VALUE', t.valueText, 'Cancelled bookings excluded')}
        ${kpi('THIS WEEK', `${week} ${week === 1 ? 'event' : 'events'}`, `${app.venues.length} venues · ${t.drafts ? `${t.drafts} draft${t.drafts > 1 ? 's' : ''}` : 'all on sale'}`)}${kpi('SCHEDULE CONFLICTS', t.conflicts, c ? `${c.venueName} · ${c.dateText} ${c.overlapText}` : 'All venues clear', t.conflicts ? 'bad' : 'ok')}</div></section>
      <div class="with-rail rail440"><section class="org-main"><div><h2 class="display h34">VENUE TIMELINE</h2><p class="s14 muted">Same venue + overlapping time = conflict. Different venues may run at the same time.</p>
        <div class="week">${days.map((d) => `<button type="button" class="${s.day === d.date ? 'on' : ''}" data-act="day" data-arg="${d.date}" data-k="wd${d.date}" aria-pressed="${s.day === d.date}" aria-label="${d.label}, ${d.count} events${d.conflict ? ', conflict' : ''}"><span class="mono">${d.weekday}</span><b class="display">${d.day}</b><span class="mono ${d.conflict ? 'bad' : 'dim'}">${d.conflict ? WARN : ''}${d.count ? `${d.count} ${d.count > 1 ? 'EVENTS' : 'EVENT'}` : '—'}</span></button>`).join('')}</div>
        ${timeline(app, c, fix)}</div><div><h2 class="display h34">EVENTS</h2>${table(events)}</div></section>
      <aside class="rail org-rail">${s.notice ? `<p class="notice ${s.noticeOk ? '' : 'error'}" role="status">${esc(s.notice)}</p>` : ''}
        ${c ? conflictPanel(conflicts, c, fix) : `<div class="stack12"><p class="eyebrow ok">✓ NO CONFLICTS</p><h2 class="display h34">SCHEDULE IS CLEAR</h2><p class="s14 soft">${t.drafts ? 'Draft events are ready to publish. Publishing puts them on sale in Discover.' : events.length ? 'Every event is on sale and no venue is double-booked.' : 'No venue is double-booked. Add your first event to start the programme.'}</p>${drafts.map((e) => btn('primary', 'Publish ' + esc(e.title), 'publish', { arg: e.id, cls: 'wide', k: 'pubside' + e.id })).join('')}</div>`}
        <div class="latest"><h2 class="display h26">LATEST BOOKINGS</h2>${app.searchBookings('', 'All').slice(0, 5).map((b) => `<div class="${b.confirmed ? '' : 'off'}"><p class="between"><b class="s14 clip">${esc(b.customer)}${b.confirmed ? '' : ' · cancelled'}</b><span class="mono s12">${b.confirmed ? '' : '−'}${b.totalText}</span></p><p class="mono s11 muted">${b.eventId} · ${b.bookingId} · ${b.seats}</p></div>`).join('') || '<p class="s14 muted">No bookings yet.</p>'}</div></aside></div>`;
  },
  actions: {
    week(d, { render }) { s.week = util.addDays(s.week, +d); s.day = s.week; render(); },
    day(d, { render }) { s.day = d; render(); },
    fix(i, { app, render }) { s.fix = +i; showDate(app.conflicts()[0].date); render(); },
    async apply(_, { app, render }) {
      const c = app.conflicts()[0], fix = c?.fixes[Math.min(s.fix, c.fixes.length - 1)];
      if (fix) notify(await app.applyFix(fix));
      s.fix = 0; render();
    },
    async publish(id, { app, render }) { notify(await app.publishEvent(id)); render(); },
    new(_, { app, render }) { openNewEvent(app, s.day, (r, date) => {
      s.notice = r.message + (r.hasConflict ? ' It clashes with another event — see the conflict panel.' : '');
      s.noticeOk = !r.hasConflict; showDate(date); render();
    }); },
  },
};

// ------------------------------------------------------ new event dialog
function openNewEvent(app, date, created) {
  const d = document.getElementById('new-event');
  const input = (name, label, value, attrs = '') => `<label><span class="eyebrow muted">${label}</span><input class="field" name="${name}" value="${esc(value)}" autocomplete="off" ${attrs}></label>`;
  const options = (items) => items.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
  d.innerHTML = `<form><h2 class="display h40" id="new-event-title">NEW EVENT</h2><p class="s14 muted">New events start as drafts. Publish them from the Organizer once the schedule is clear.</p>
    ${input('title', 'TITLE', '', 'placeholder="Event title" autofocus maxlength="120"')}
    <div class="form-grid"><label><span class="eyebrow muted">CATEGORY</span><select class="field" name="category">${options(['Talks', 'Music', 'Tech', 'Theatre', 'Sports', 'Film', 'Festival', 'Art'].map((x) => [x, x]))}</select></label>
      <label><span class="eyebrow muted">VENUE</span><select class="field" name="venueId">${options(app.venues.map((v) => [v.id, v.name]))}</select></label>
      ${input('date', 'DATE (YYYY-MM-DD)', date, 'inputmode="numeric"')}
      <div><span class="eyebrow muted">START – END</span><div class="row gap8"><input class="field" name="start" value="18:00" aria-label="Start time"><span class="muted">–</span><input class="field" name="end" value="20:00" aria-label="End time"></div></div>
      ${input('vipPrice', 'VIP PRICE (Rs)', '1000', 'inputmode="numeric"')}${input('regularPrice', 'REGULAR PRICE (Rs)', '600', 'inputmode="numeric"')}</div>
    <p class="form-error" role="alert"></p><div class="row gap14 form-end"><button type="button" class="btn secondary" value="cancel">Cancel</button><button class="btn primary">Add draft event</button></div></form>`;
  const form = d.querySelector('form');
  form.onsubmit = async (ev) => {
    ev.preventDefault();
    const data = Object.fromEntries(new FormData(form)), button = form.querySelector('.primary');
    button.disabled = true;
    const r = await app.createEvent(data);
    button.disabled = false;
    if (!r.ok) { form.querySelector('.form-error').textContent = r.message; return; }
    d.close(); created(r, data.date);
  };
  form.querySelector('[value=cancel]').onclick = () => d.close();
  d.onpointerdown = (ev) => { if (ev.target === d) d.close(); };
  d.showModal();
}
