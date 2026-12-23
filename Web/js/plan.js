// Seat drawings: SeatGlyph.qml, VenuePlan.qml and ViewFromSeat.qml as SVG.
import { esc } from './theme.js';

let uid = 0;

// One seat in a 40 x 38 box: cushion, backrest and, for VIP, armrests.
export function seatShapes(vip, state, number) {
  const cls = `${vip ? 'vip' : 'reg'} ${state}`;
  return `<g class="glyph ${cls}">` +
    (state === 'selected' ? '<rect class="glow" y="-3.5" width="40" height="36" rx="12"/>' : '') +
    (vip ? '<rect class="arm" x=".5" y="8" width="5" height="22" rx="2.5"/><rect class="arm" x="34.5" y="8" width="5" height="22" rx="2.5"/>' : '') +
    '<rect class="back" x="5" y="28" width="30" height="7" rx="3.5"/><g class="cushion"><rect class="pad" x="7.7" y="3.7" width="24.6" height="21.6" rx="5.3"/>' +
    (state === 'booked' ? '<rect class="slash" x="8" y="13.7" width="24" height="1.6" transform="rotate(-40 20 14.5)"/>'
      : number ? `<text x="20" y="18">${number}</text>` : '') + '</g></g>';
}
export const seatIcon = (vip, state, w = 26) => `<svg class="seat-icon" width="${w}" height="${Math.round(w * 0.96)}" viewBox="0 0 40 38" aria-hidden="true">${seatShapes(vip, state)}</svg>`;

// mode: seats (real seats) | zones (no booked state) | locator (small dots with highlights)
export function venuePlan(plan, { mode = 'seats', selected = [], highlight = [], dim = false, inspected = '', popped = [], interactive = false, vipPrice = '', regularPrice = '', label = '' } = {}) {
  if (!plan) return '';
  const id = 'p' + ++uid, sel = new Set(selected), hi = new Set(highlight), locator = mode === 'locator';
  const seats = plan.seats.map((s) => {
    const at = `translate(${s.x.toFixed(2)} ${s.y.toFixed(2)}) rotate(${s.rotation.toFixed(2)})`;
    if (locator) {
      const w = s.w * 0.62, h = s.h * 0.62;
      return `<rect transform="${at}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="4" class="dot ${hi.has(s.id) ? (dim ? 'dim' : 'hi') : s.vip ? 'vip' : ''}"/>`;
    }
    const state = s.booked ? 'booked' : sel.has(s.id) ? 'selected' : 'available';
    const a11y = interactive ? ` role="button" tabindex="0" data-act="seat" data-seat="${s.id}" data-k="seat-${s.id}" aria-pressed="${state === 'selected'}" aria-label="Row ${s.row} seat ${s.number}, ${s.vip ? 'VIP, ' + vipPrice : 'Regular, ' + regularPrice}, ${state === 'booked' ? 'taken' : state}"` : '';
    return `<g class="seat${inspected === s.id ? ' inspected' : ''}${popped.includes(s.id) ? ' pop' : ''}" transform="${at} scale(${s.w / 40}) translate(-20 -19)"${a11y}><rect class="hit" x="-3" y="-3" width="46" height="44" rx="6"/>${seatShapes(s.vip, state, s.number)}</g>`;
  }).join('');
  const zone = (y, text, cls) => `<text class="zone ${cls}" x="460" y="${y + 3}">${text}</text>`;
  return `<svg class="plan ${interactive ? 'interactive' : ''}" viewBox="0 0 920 470" ${interactive ? 'role="group" aria-label="Seating plan"' : `role="img" aria-label="${esc(label || 'Seating plan')}"`}>
    <defs><radialGradient id="${id}l" gradientUnits="userSpaceOnUse" cx="460" cy="70" r="440"><stop stop-color="#E4E8FF" stop-opacity=".13"/><stop offset="1" stop-color="#E4E8FF" stop-opacity="0"/></radialGradient>
    <linearGradient id="${id}s" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop stop-color="#2A2D52"/><stop offset="1" stop-color="#14152A"/></linearGradient></defs>
    <rect width="920" height="470" fill="url(#${id}l)"/>
    <path class="plate vip" d="${plan.vipPlate}"/><path class="plate" d="${plan.regularPlate}"/>
    <path d="${plan.stage}" fill="url(#${id}s)" stroke="#C9D2FF" stroke-opacity=".6" stroke-width="1.5"/>
    <text class="stage-label" x="462" y="${plan.stageLabelY + 3}">S T A G E</text>` +
    (locator ? '' : zone(plan.vipLabelY, 'VIP' + (vipPrice ? ' · ' + vipPrice : ''), 'vip') + zone(plan.regularLabelY, 'REGULAR' + (regularPrice ? ' · ' + regularPrice : ''), '') +
      plan.exits.map((x) => `<g class="exit"><rect x="${x + 0.5}" y="${plan.exitY + 0.5}" width="33" height="25"/><text x="${x + 17}" y="${plan.exitY + 16}">EXIT</text></g>`).join('')) +
    plan.labels.map((l) => `<text class="row-label" x="${l.x.toFixed(1)}" y="${(l.y + 3).toFixed(1)}">${l.text}</text>`).join('') + seats + '</svg>';
}

// Approximate view of the stage from one seat.
export function viewFromSeat(v, seatId) {
  if (!v) return '';
  return `<div class="view"><svg viewBox="0 0 360 150" role="img" aria-label="Approximate view of the stage from seat ${seatId}">
    <defs><linearGradient id="viewbg" x2="0" y2="1"><stop stop-color="#14162E"/><stop offset="1" stop-color="#050506"/></linearGradient></defs>
    <rect width="360" height="150" fill="url(#viewbg)"/><path d="${v.floor}" fill="#1A1C3A"/>
    <path d="${v.stage}" fill="#2A2D60" stroke="#C9D2FF" stroke-opacity=".6"/><path d="${v.heads}" fill="#030304"/>
    <circle cx="${v.speaker.x}" cy="${v.speaker.y}" r="${v.speaker.r}" fill="#050506"/></svg><span class="view-tag">VIEW FROM ${seatId}</span></div>
    <p class="mono view-caption">${v.caption}</p>`;
}
