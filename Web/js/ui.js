// Small HTML helpers shared by the pages.
import { esc } from './theme.js';
import { util } from './core.js';

export const btn = (kind, text, act, { arg = '', cls = '', label = '', disabled = false, k = '' } = {}) =>
  `<button type="button" class="btn ${kind} ${cls}" data-act="${act}" data-arg="${esc(arg)}" data-k="${esc(k || act + arg)}"${label ? ` aria-label="${esc(label)}"` : ''}${disabled ? ' disabled' : ''}>${text}</button>`;
export const link = (text, act, { arg = '', active = false } = {}) =>
  `<button type="button" class="navlink${active ? ' active' : ''}" data-act="${act}" data-arg="${esc(arg)}" data-k="${esc(act + arg)}"${active ? ' aria-current="true"' : ''}>${text}</button>`;
export const segments = (items, current, act, cls = '') => `<div class="segments ${cls}" role="group">` + items.map(([value, text, arg]) =>
  `<button type="button" data-act="${act}" data-arg="${esc(arg ?? value)}" data-k="${esc(act + (arg ?? value))}" aria-pressed="${value === current}">${esc(text)}</button>`).join('') + '</div>';
export const stepper = (value, act) => `<div class="stepper">${btn('secondary', '−', act, { arg: '-1', cls: 'square', label: 'Fewer seats' })}<span aria-live="polite">${value}</span>${btn('secondary', '+', act, { arg: '1', cls: 'square', label: 'More seats' })}</div>`;

export function today() {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function mondayOf(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return util.addDays(ymd, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7));
}
export const byDate = (a, b) => a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1;
