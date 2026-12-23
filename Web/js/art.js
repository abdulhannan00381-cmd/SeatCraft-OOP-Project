// Event key art. The six sample events use their hand-drawn SVG posters; every
// other event gets a generated poster (GeneratedArt.qml): the motif follows the
// name/type, the colours and composition come from a hash of the title.
import { esc, hasArt, artUrl, hash, rand, palette, artKind, look } from './theme.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
// Qt.lighter / Qt.darker: scale the HSV value, overflow lowers the saturation.
function shade(hex, factor) {
  const c = rgb(hex), max = Math.max(...c), min = Math.min(...c);
  if (!max) return hex;
  let v = max * factor, s = (max - min) / max;
  if (v > 1) { s = Math.max(0, s - (v - 1)); v = 1; }
  const range = max - min || 1;
  return toHex(c.map((x) => v * (1 - s * (max - x) / range)));
}
const lighter = shade, darker = (hex, f) => shade(hex, 1 / f);

let uid = 0;
const measure = (() => {
  let ctx;
  return (text, size) => {
    ctx ||= document.createElement('canvas').getContext('2d');
    ctx.font = `700 condensed ${size}px "SeatCraft Display", "Big Shoulders Display", "Arial Narrow", sans-serif`;
    return ctx.measureText(text).width;
  };
})();
// Largest size (26 to 12 px) at which the title fits two lines of 172 px.
function fitTitle(text) {
  const words = text.split(/\s+/);
  for (let size = 26; ; size--) {
    const lines = [];
    for (const w of words) {
      const joined = lines.length ? lines.at(-1) + ' ' + w : w;
      if (lines.length && measure(joined, size) <= 172) lines[lines.length - 1] = joined; else lines.push(w);
    }
    if (size === 12 || (lines.length <= 2 && lines.length * size * 1.08 <= 58 && lines.every((l) => measure(l, size) <= 172)))
      return { size, lines: lines.slice(0, 2) };
  }
}

export function generatedArt(title, category, showText = true) {
  const id = 'g' + ++uid, seed = hash(`${title}|${category}`), r = (i) => rand(seed, i), p = palette(title, category), A = p.accent;
  const line = (d, o, w) => `<path d="${d}" fill="none" stroke="${A}" stroke-opacity="${o}" stroke-width="${w}"/>`;
  const ring = (cx, cy, rad, o, w = 1) => `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="${A}" stroke-opacity="${o}" stroke-width="${w}"/>`;
  const fade = (k, x1, y1, x2, y2, o) => `<linearGradient id="${id}${k}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop stop-color="${A}" stop-opacity="${o}"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></linearGradient>`;
  const glow = (k, cx, cy, rad, o) => `<radialGradient id="${id}${k}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${rad}"><stop stop-color="${A}" stop-opacity="${o}"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></radialGradient>`;
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

  const motifs = {
    talk() {
      const dx = (r(3) - 0.5) * 50;
      return fade('f', 0, 0, 0, 240, 0.55) +
        `<path d="M${90 + dx} 0 L${110 + dx} 0 L${152 + dx} 236 L${48 + dx} 236 Z" fill="url(#${id}f)"/>` + ring(100 + dx, 110, 46 + r(4) * 20, 0.35) +
        `<ellipse cx="${100 + dx}" cy="238" rx="70" ry="10" fill="${A}" fill-opacity=".22"/>
         <path d="M0 274 q14-14 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 L200 300 L0 300 Z" fill="#050507"/>
         <rect x="${93 + dx}" y="196" width="14" height="42" rx="7" fill="#050507"/><circle cx="${100 + dx}" cy="179.5" r="7.5" fill="#050507"/>
         <rect x="${118.5 + dx}" y="210.5" width="25" height="27" fill="${darker(p.top, 1.6)}" stroke="${A}" stroke-opacity=".4"/>`;
    },
    music() {
      const a = 150 + r(5) * 30, b = 185 + r(7) * 20, c = 120 + r(9) * 20;
      return line(`M0 ${a} Q25 ${110 + r(6) * 30} 50 ${a} T100 ${a} T150 ${a} T200 ${a}`, 0.9, 3) +
        line(`M0 ${b} Q33 ${150 + r(8) * 20} 66 ${b} T133 ${b} T200 ${b}`, 0.5, 2) +
        line(`M0 ${c} Q20 ${100 + r(10) * 20} 40 ${c} T80 ${c} T120 ${c} T160 ${c} T200 ${c}`, 0.3, 1.5) +
        ring(100, 250, 34, 0.35) + ring(100, 250, 58, 0.2) +
        `<g font-family="'Segoe UI Symbol', sans-serif" fill="${A}"><text x="${30 + r(11) * 40}" y="${106 + r(12) * 30}" font-size="34">♪</text>
         <text x="${120 + r(13) * 40}" y="${232 + r(14) * 30}" font-size="30" fill-opacity=".8">♫</text></g><circle cx="100" cy="250" r="8" fill="${A}"/>`;
    },
    tech() {
      const n = Array.from({ length: 6 }, (_, i) => [20 + r(20 + i) * 160, 112 + r(30 + i) * 110]);
      return line('M0 230H200M0 250H200M0 274H200M100 230V300M100 230L20 300M100 230L180 300M100 230L-60 300M100 230L260 300', 0.22, 1) +
        line(`M${n[0].join(' ')}` + n.slice(1).map(([x, y]) => ` H${x} V${y}`).join(''), 0.8, 2.5) +
        n.map(([x, y], i) => `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" rx="${i % 2 ? 5 : 1}" fill="${i % 2 ? A : darker(p.top, 2)}" stroke="${A}" stroke-width="2"/>`).join('');
    },
    theatre() {
      return `<linearGradient id="${id}c"><stop stop-color="${darker(p.top, 1.1)}"/><stop offset=".5" stop-color="${lighter(p.top, 1.5)}"/><stop offset="1" stop-color="${darker(p.top, 1.4)}"/></linearGradient>` +
        times(8, (i) => `<rect x="${i < 4 ? i * 11 : 200 - (i - 3) * 11}" y="0" width="11" height="${300 - (i % 4) * 18}" fill="url(#${id}c)"/>`) +
        `<rect width="200" height="26" fill="${darker(p.top, 1.3)}"/>` + times(9, (i) => `<rect x="${i * 24 - 4}" y="18" width="24" height="16" rx="8" fill="${darker(p.top, 1.3)}"/>`) +
        glow('m', 100, 170, 80, 0.5) + `<rect width="200" height="300" fill="url(#${id}m)"/>
         <path d="M74 140 Q100 128 126 140 Q128 180 100 196 Q72 180 74 140 Z" fill="${A}" fill-opacity=".15" stroke="${A}" stroke-width="2"/>
         <path d="M84 154 Q90 150 96 156 Q90 160 84 154 Z M104 156 Q110 150 116 154 Q110 160 104 156 Z" fill="${darker(p.top, 2.5)}"/>
         <path d="${r(40) > 0.5 ? 'M88 176 Q100 186 112 176' : 'M88 182 Q100 172 112 182'}" fill="none" stroke="${A}" stroke-width="2" stroke-linecap="round"/>
         <rect y="250" width="200" height="50" fill="${darker(p.bottom, 1.2)}"/>`;
    },
    sport() {
      const x = 92 + r(41) * 30, y = 212 + r(42) * 30;
      return line('M30 160 A70 40 0 1 0 170 160 A70 40 0 1 0 30 160 Z', 0.5, 2) + line('M10 160 A90 58 0 1 0 190 160 A90 58 0 1 0 10 160 Z', 0.25, 1.5) +
        fade('f', 0, 0, 0, 200, 0.35) + `<path d="M0 0 L24 0 L110 200 L80 200 Z M200 0 L176 0 L90 200 L120 200 Z" fill="url(#${id}f)"/>
         <circle cx="${x}" cy="${y}" r="22" fill="${A}"/><g transform="translate(${x} ${y}) rotate(30)" fill="${darker(p.top, 2)}"><rect x="-1" y="-22" width="2" height="44"/><rect x="-22" y="-1" width="44" height="2"/></g>`;
    },
    film() {
      const y = 150 + r(43) * 30;
      return fade('f', 200, 40, 0, 260, 0.5) + `<path d="M190 40 L200 30 L200 60 L0 300 L0 200 Z" fill="url(#${id}f)"/>
        <g transform="rotate(${-14 - r(44) * 8} 110 ${y + 32}) translate(-20 ${y})"><rect width="260" height="64" fill="#0A0908"/>` +
        times(13, (i) => `<rect x="${6 + i * 20}" y="5" width="10" height="7" rx="2" fill="${A}" fill-opacity=".6"/><rect x="${6 + i * 20}" y="52" width="10" height="7" rx="2" fill="${A}" fill-opacity=".6"/>`) +
        times(5, (i) => `<rect x="${10.5 + i * 50}" y="16.5" width="41" height="31" fill="${A}" fill-opacity="${0.12 + i * 0.06}" stroke="${A}" stroke-opacity=".5"/>`) +
        `</g><rect x="150.5" y="96.5" width="39" height="25" rx="4" fill="${darker(p.top, 2)}" stroke="${A}"/>`;
    },
    festival() {
      const cx = 60 + r(50) * 80, cy = 200 + r(51) * 30;
      return line('M0 100 Q100 160 200 100 M0 140 Q100 190 200 130', 0.6, 1) +
        line(times(14, (i) => { const a = i / 14 * Math.PI * 2, o = 30 + r(60 + i) * 18; return `M${cx + Math.cos(a) * 8} ${cy + Math.sin(a) * 8} L${cx + Math.cos(a) * o} ${cy + Math.sin(a) * o} `; }), 0.8, 1.5) +
        times(9, (i) => { const t = (i + 0.5) / 9; return `<circle cx="${t * 200}" cy="${100 + 120 * t * (1 - t)}" r="4" fill="${i % 3 ? A : '#FFF1D6'}"/>`; }) +
        times(8, (i) => { const t = (i + 0.5) / 8; return `<path transform="translate(${t * 200 - 8} ${138 + 100 * t * (1 - t)})" d="M0 0H16L8 16Z" fill="${i % 2 ? A : lighter(p.top, 2)}"/>`; });
    },
    art() {
      const x = 90 + r(72) * 40, y = 150 + r(73) * 40;
      return `<circle cx="${65 + r(70) * 60}" cy="${135 + r(71) * 40}" r="45" fill="${A}" opacity=".85"/>
        <rect x="${x}" y="${y}" width="70" height="70" fill="${lighter(p.top, 1.9)}" transform="rotate(${r(74) * 30} ${x + 35} ${y + 35})"/>
        <path d="M20 270 L${70 + r(75) * 40} ${190 + r(76) * 30} L130 270 Z" fill="${darker(p.bottom, 1.4)}"/>` + line(`M10 ${230 + r(77) * 20} L190 ${200 + r(78) * 30}`, 1, 3);
    },
    event: () => ring(100, 170, 30, 0.5, 1.5) + ring(100, 170, 55, 0.3, 1.5) + ring(100, 170, 82, 0.15, 1.5) +
      `<path d="M0 262 Q100 222 200 262 L200 300 L0 300 Z" fill="#050505"/><circle cx="100" cy="170" r="12" fill="${A}"/>`,
  };

  let text = '';
  if (showText) {
    const t = fitTitle(title.toUpperCase());
    text = `<text font-family="'SeatCraft Display', 'Big Shoulders Display', 'Arial Narrow', sans-serif" font-weight="700" font-stretch="condensed" font-size="${t.size}" fill="${lighter(A, 1.25)}">` +
      t.lines.map((l, i) => `<tspan x="14" y="${16 + t.size * (0.95 + i * 1.08)}">${esc(l)}</tspan>`).join('') +
      `</text><text x="14" y="82" font-family="Consolas, 'IBM Plex Mono', monospace" font-size="9" fill="${A}" fill-opacity=".7">${esc(category.toUpperCase())} · SEATCRAFT</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="400" height="600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="${id}b" x2="0" y2="1"><stop stop-color="${p.top}"/><stop offset="1" stop-color="${p.bottom}"/></linearGradient>${glow('g', 60 + r(1) * 80, 90 + r(2) * 80, 120, 0.35)}</defs>
    <rect width="200" height="300" fill="url(#${id}b)"/><rect width="200" height="300" fill="url(#${id}g)"/>${motifs[artKind(title, category)]()}${text}</svg>`;
}

export function eventArt(ev, { text = true, cls = '', inner = '' } = {}) {
  const art = hasArt(ev.id, ev.title) ? `<img src="${artUrl(ev.id)}" alt="">` : generatedArt(ev.title, ev.category, text);
  return `<div class="art ${cls}" style="background:${look(ev).block}">${art}${inner}</div>`;
}
