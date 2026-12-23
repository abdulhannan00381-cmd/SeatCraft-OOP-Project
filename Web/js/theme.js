// Per-event presentation (Theme.qml): accents, short titles and generated-art palettes.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const ROOT = new URL('..', import.meta.url).pathname;

const LOOK = {
  EVT01: { title: 'University TechTalk 2026', art: 'tt', accent: '#6B73E8', block: '#1E2257', edge: '#8B95FF', short: 'TechTalk 2026',
    blurb: 'Four speakers, one stage — an afternoon on applied AI, systems and the projects students are building next.' },
  EVT02: { title: 'Hamlet, Reimagined', art: 'hm', accent: '#E07AA8', block: '#3E1428', edge: '#E07AA8', short: 'Hamlet',
    blurb: "The Dramatics Society's modern staging of Shakespeare's tragedy." },
  EVT03: { title: 'Robotics Expo Finals', art: 'rb', accent: '#3FD8C6', block: '#0B3A3E', edge: '#5FF0DC', short: 'Robotics Expo',
    blurb: "Twelve student teams, one arena. Live runs, judges' questions and the final podium." },
  EVT04: { title: 'Qawwali Under the Stars', art: 'qw', accent: '#F0A050', block: '#45260F', edge: '#F0A050', short: 'Qawwali',
    blurb: 'An evening of qawwali in the open air — lanterns, harmonium and a full ensemble.' },
  EVT05: { title: 'Startup Pitch Night', art: 'sp', accent: '#F5B544', block: '#3A2408', edge: '#F5B544', short: 'Pitch Night',
    blurb: 'Eight founding teams, five minutes each, one panel. The audience votes for the final award.' },
  EVT06: { title: 'Winter Jazz Ensemble', art: 'jz', accent: '#F2D08A', block: '#0E3328', edge: '#F2D08A', short: 'Winter Jazz',
    blurb: 'The university big band closes the term with standards and new student arrangements.' },
};
// Bespoke art only when ID *and* title match, so a new EVT01 never inherits the TechTalk poster.
export const hasArt = (id, title) => LOOK[id]?.title === title;

const PALETTES = [
  ['#2F3590', '#050507', '#C9D2FF', '#1E2257'], ['#0B3F44', '#020909', '#5FF0DC', '#0B3A3E'], ['#0A1033', '#D2722A', '#FFD58A', '#45260F'],
  ['#3A2408', '#040302', '#F5B544', '#3A2408'], ['#0E3328', '#020806', '#F2D08A', '#0E3328'], ['#5A0B18', '#120305', '#FFB4A8', '#4A0E18'],
  ['#3B1460', '#07030D', '#D7A8FF', '#2E1050'], ['#0A2A5E', '#020611', '#7FC8FF', '#0A244F'], ['#5E1240', '#0B0208', '#FF9FCB', '#4A0F33'],
  ['#26330A', '#050702', '#C8F03A', '#222E09'],
].map(([top, bottom, accent, block]) => ({ top, bottom, accent, block }));

export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; ++i) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
export function rand(seed, i) {
  const x = Math.sin((seed % 100000) * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
export const palette = (title, category) => PALETTES[hash(`${title}|${category}`) % PALETTES.length];

const RULES = [
  ['theatre', /drama|theatre|theater|\bplay\b|hamlet|shakespeare|comedy|improv|musical|stage show/],
  ['film', /film|movie|cinema|screening|documentary/],
  ['sport', /sport|cricket|football|futsal|match|tournament|marathon|\brace\b|athletic|basketball|badminton|hockey|olympiad/],
  ['festival', /festival|\bfest\b|\bfair\b|mela|carnival|food|gala|celebration|\beid\b|diwali|new year|party/],
  ['art', /\bart\b|\barts\b|exhibition|gallery|design|photograph|paint|sculpt/],
  ['music', /jazz|music|concert|qawwali|\bband\b|choir|orchestra|song|\bdj\b|recital|sitar|rock|gig|mushaira|karaoke/],
  ['tech', /robot|tech|hack|code|coding|\bai\b|data|cyber|software|engineer|expo|science|game|esports|drone/],
  ['talk', /talk|summit|pitch|lecture|conference|seminar|keynote|panel|workshop|debate|forum|symposium|startup|career|session/],
];
const BY_CATEGORY = { talks: 'talk', music: 'music', tech: 'tech', theatre: 'theatre', sports: 'sport', film: 'film', festival: 'festival', art: 'art' };
export function artKind(title, category) {
  const t = title.toLowerCase();
  return RULES.find(([, re]) => re.test(t))?.[0] || BY_CATEGORY[category.toLowerCase()] || 'event';
}

export function look(ev) {
  if (hasArt(ev.id, ev.title)) return LOOK[ev.id];
  const p = palette(ev.title, ev.category);
  return { accent: p.accent, block: p.block, edge: p.accent, short: ev.title, blurb: '' };
}
export const shortTitle = (ev) => look(ev).short;
export const blurb = (ev) => look(ev).blurb;
export const artUrl = (id) => `${ROOT}assets/art/${LOOK[id].art}.svg`;
