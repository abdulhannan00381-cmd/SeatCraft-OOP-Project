// Ticket download: draws the ticket card on a canvas (same layout as on screen)
// and saves it as PNG and as a one-page A4 landscape PDF.
import { eventArt } from './art.js';
import { hasArt, artUrl, shortTitle, look } from './theme.js';

const W = 896, H = 330, SCALE = 3, INK = '#14110D', GREY = '#6B6358', PAPER = '#F3EEE6';
const DISPLAY = '"SeatCraft Display", "Big Shoulders Display", "Arial Narrow", sans-serif';
const BODY = '"Segoe UI", "Instrument Sans", system-ui, sans-serif';
const MONO = 'Consolas, "IBM Plex Mono", Menlo, monospace';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i); i.onerror = () => reject(new Error('image')); i.src = src;
  });
}

export async function drawTicket(b) {
  await Promise.all(['700 condensed 48px "SeatCraft Display"', '700 48px "Big Shoulders Display"', '600 15px "Instrument Sans"', '400 12px "IBM Plex Mono"'].map((f) => document.fonts.load(f).catch(() => {})));
  const ev = { id: b.eventId, title: b.eventTitle, category: b.category };
  const holder = document.createElement('div');
  let src = null;
  if (hasArt(ev.id, ev.title)) src = artUrl(ev.id);
  else {
    holder.innerHTML = eventArt(ev);
    // An SVG used as an image cannot see the page's fonts, so it carries its own declaration.
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style');
    style.textContent = "@font-face{font-family:'SeatCraft Display';src:local('Bahnschrift');font-weight:300 700;font-stretch:75% 100%}";
    holder.querySelector('svg').prepend(style);
    src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(holder.querySelector('svg')));
  }
  const art = await loadImage(src);

  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE; canvas.height = H * SCALE;
  const c = canvas.getContext('2d');
  c.scale(SCALE, SCALE);
  const text = (s, x, y, font, color, spacing = 0) => { c.font = font; c.fillStyle = color; if ('letterSpacing' in c) c.letterSpacing = spacing + 'px'; c.fillText(s, x, y); };
  const display = (px) => `700 condensed ${px}px ${DISPLAY}`;
  const fit = (s, px, max, min) => { if ('letterSpacing' in c) c.letterSpacing = '0px'; for (; px > min; px--) { c.font = display(px); if (c.measureText(s).width <= max) break; } return px; };
  const label = (s, x, y) => text(s, x, y, `10px ${MONO}`, GREY, 1.4);
  const ellipsis = (s, max) => { if (c.measureText(s).width <= max) return s; while (s && c.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; };

  c.beginPath(); c.roundRect(0, 0, W, H, [0, 10, 10, 0]); c.clip();
  c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
  c.save(); c.beginPath(); c.rect(0, 0, 230, H); c.clip();
  c.fillStyle = look(ev).block; c.fillRect(0, 0, 230, H);
  const k = Math.max(230 / 200, H / 300);
  c.drawImage(art, (230 - 200 * k) / 2, (H - 300 * k) / 2, 200 * k, 300 * k);
  const short = shortTitle(ev).toUpperCase();
  text(short, 20, 291, display(fit(short, 30, 195, 12)), '#fff');
  text(`${b.eventId} · ${b.category}`.toUpperCase(), 20, 307, `10px ${MONO}`, 'rgba(255,255,255,.8)', 1.4);
  c.restore();

  text(`ADMIT ${b.count} · ${b.categoryLine}`, 260, 41, `11px ${MONO}`, GREY, 1.6);
  const title = b.eventTitle.toUpperCase();
  let px = fit(title, 48, 414, 22);
  text(ellipsis(title, 414), 260, 111, display(px), INK);
  [['DATE', b.displayDate], ['TIME', b.timeRange], ['VENUE', b.venueName], ['NAME', b.customer]].forEach(([l, value], i) => {
    const x = 260 + i * 109;
    label(l, x, 152);
    c.font = `600 15px ${BODY}`; if ('letterSpacing' in c) c.letterSpacing = '0px';
    const lines = [''];
    for (const w of value.split(' ')) {
      const t = lines.at(-1) ? lines.at(-1) + ' ' + w : w;
      if (lines.length === 2 || c.measureText(t).width <= 87 || !lines.at(-1)) lines[lines.length - 1] = t; else lines.push(w);
    }
    lines.forEach((s, j) => text(ellipsis(s, 87), x, 177 + j * 20, `600 15px ${BODY}`, INK));
  });
  label('SEATS', 260, 232);
  px = fit(b.seatsText, 62, 414, 14);
  text(b.seatsText, 260, 284, display(px), INK);
  const after = 260 + c.measureText(b.seatsText).width + 28;
  text('Show this ticket at the entrance', after < 460 ? after : 260, after < 460 ? 283 : 308, `12px ${MONO}`, GREY);

  c.fillStyle = 'rgba(20,17,13,.25)';
  for (let i = 0; i < 22; i++) c.fillRect(704, 16 + i * 13, 2, 7);
  c.fillStyle = '#0B0A09';
  for (const y of [0, H]) { c.beginPath(); c.arc(704, y, 13, 0, 7); c.fill(); }

  label('BOOKING', 732, 35); text(b.bookingId, 732, 57, `20px ${MONO}`, INK);
  label('ADMIT', 732, 89); text(String(b.count), 732, 162, display(88), INK);
  label('TOTAL', 732, 208); text(b.totalText, 732, 232, display(fit(b.totalText, 26, 145, 14)), INK);

  if (!b.confirmed) {
    c.fillStyle = 'rgba(243,238,230,.55)'; c.fillRect(0, 0, W, H);
    c.translate(W / 2, H / 2); c.rotate(-8 * Math.PI / 180);
    c.font = display(84); if ('letterSpacing' in c) c.letterSpacing = '4px';
    const w = c.measureText('CANCELLED').width;
    c.strokeStyle = '#C8341F'; c.lineWidth = 5; c.beginPath(); c.roundRect(-w / 2 - 24, -54, w + 48, 108, 6); c.stroke();
    text('CANCELLED', -w / 2, 30, display(84), '#C8341F', 4);
  }
  return canvas;
}

const toBlob = (canvas, type, q) => new Promise((res, rej) => canvas.toBlob((b) => b ? res(b) : rej(new Error('blob')), type, q));

// Minimal PDF 1.4 writer: one A4 landscape page, dark panel, ticket image, caption.
export async function ticketPdf(canvas, name, caption) {
  // JPEG has no transparency, so the rounded corners get the panel colour.
  const flat = document.createElement('canvas');
  flat.width = canvas.width; flat.height = canvas.height;
  const c = flat.getContext('2d');
  c.fillStyle = '#0B0A09'; c.fillRect(0, 0, flat.width, flat.height); c.drawImage(canvas, 0, 0);
  const jpeg = new Uint8Array(await (await toBlob(flat, 'image/jpeg', 0.95)).arrayBuffer());

  const PW = 841.89, PH = 595.28, M = 34.02, iw = PW - 2 * M, ih = iw * canvas.height / canvas.width;
  const y = (PH - ih) / 2 + 14, latin = (s) => s.replace(/[()\\]/g, '\\$&').replace(/[^\x20-\xff]/g, '?');
  const textW = caption.length * 4.75;
  const page = `0.0431 0.0392 0.0353 rg ${M} ${M} ${iw.toFixed(2)} ${(PH - 2 * M).toFixed(2)} re f\n` +
    `q ${iw.toFixed(2)} 0 0 ${ih.toFixed(2)} ${M} ${y.toFixed(2)} cm /T Do Q\n` +
    `BT 0.6588 0.6314 0.5882 rg /F 10 Tf ${((PW - textW) / 2).toFixed(2)} ${(y - 24).toFixed(2)} Td (${latin(caption)}) Tj ET`;
  const parts = [], offsets = [];
  let length = 0;
  const put = (x) => { const u = typeof x === 'string' ? Uint8Array.from(x, (ch) => ch.charCodeAt(0)) : x; parts.push(u); length += u.length; };
  const obj = (n, head, stream) => { offsets[n] = length; put(`${n} 0 obj\n${head}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>');
  obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</XObject<</T 4 0 R>>/Font<</F 5 0 R>>>>/Contents 6 0 R>>`);
  obj(4, `<</Type/XObject/Subtype/Image/Width ${canvas.width}/Height ${canvas.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>`, jpeg);
  obj(5, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>');
  obj(6, `<</Length ${page.length}>>`, page);
  obj(7, `<</Title(SeatCraft ticket ${latin(name)})/Creator(SeatCraft)>>`);
  const xref = length;
  put(`xref\n0 8\n0000000000 65535 f \n${offsets.slice(1).map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 8/Root 1 0 R/Info 7 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function saveTicket(b) {
  const name = `${b.eventId}-${b.bookingId}`;
  try {
    const canvas = await drawTicket(b);
    const png = await toBlob(canvas, 'image/png');
    const pdf = await ticketPdf(canvas, name, `SeatCraft · Booking ${b.eventId} · ${b.bookingId} · Show this ticket at the entrance`);
    saveBlob(pdf, name + '.pdf');
    setTimeout(() => saveBlob(png, name + '.png'), 400);
    return { ok: true, pdf, message: `Ticket saved to your Downloads folder as ${name}.pdf (and a PNG image beside it).` };
  } catch {
    return { ok: false, message: 'The ticket could not be captured. Please try again.' };
  }
}
