// Små verktøy: DOM, datoer, tall. Ingen avhengigheter.

export const clock = { now: () => new Date() };

const SVGNS = 'http://www.w3.org/2000/svg';

function apply(el, props, isSvg) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') isSvg ? el.setAttribute('class', v) : (el.className = v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) if (val != null) el.style.setProperty(p, val);
    } else if (k === 'data') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (!isSvg && (k === 'value' || k === 'checked' || k === 'disabled')) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
}
function append(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false || kid === true) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
}
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (tag === 'button' && !(props && props.type)) el.type = 'button';
  apply(el, props, false); append(el, kids);
  return el;
}
export function s(tag, props, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  apply(el, props, true); append(el, kids);
  return el;
}

const ICONS = {
  today: 'M12 3v2M5.6 5.6 7 7M3 12h2M19 12h2M17 7l1.4-1.4M8 15a4 4 0 1 1 8 0M3 18h18M7 21h10',
  journal: 'M6 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1ZM5 18a2 2 0 0 1 2-2h12M9 8h6M9 11.5h4',
  insight: 'M6 17.5a1.5 1.5 0 1 0 0-.01M12 6a1.5 1.5 0 1 0 0-.01M18.5 13a1.5 1.5 0 1 0 0-.01M6.8 16.2l4.5-8.9M13 7l4.6 5M7.6 17.1l9.4-3.6',
  train: 'M12 3a9 9 0 1 0 9 9M12 7.5a4.5 4.5 0 1 0 4.5 4.5M12 12l7.5-7.5M16 4.5V8h3.5',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 7m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M9 17m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  calendar: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM4 10.5h16M8.5 3.5V7M15.5 3.5V7',
  star: 'M12 3.5c.7 4.6 3.4 7.6 8 8.5-4.600.9-7.300 3.900-8 8.500-.7-4.600-3.400-7.600-8-8.500 4.600-.9 7.300-3.900 8-8.500Z',
  person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.5 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6',
  place: 'M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21ZM12 7.200a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z',
  emotion: 'M12 20s-8-4.800-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.200 12 20 12 20Z',
  shift: 'M4 8h13M13.500 4.500 17 8l-3.500 3.500M20 16H7M10.500 12.500 7 16l3.500 3.500',
  impossible: 'M5 19c5 0 10-3 13-13M18 6l-5 .8M18 6l.8 5M4 13c2 0 4-.8 5.500-2',
  time: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8v4.500l3 2',
  object: 'M12 3.500 19.500 8v8L12 20.500 4.500 16V8L12 3.500ZM4.500 8l7.500 4.500L19.500 8M12 12.500v8',
  identity: 'M8 5.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM16 5.500a3 3 0 0 1 0 6M3 19c.5-3.300 2.300-5 5-5s4.500 1.700 5 5M16 14c2.700 0 4.500 1.700 5 5',
  memory: 'M4 12h3M17 12h3M9.500 12h.01M12 12h.01M14.500 12h.01M6 6.500A8 8 0 0 1 18 6.500M6 17.500a8 8 0 0 0 12 0',
  illogic: 'M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500h.01M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17Z',
  falseawake: 'M3 12s3.200-6 9-6 9 6 9 6-3.200 6-9 6-9-6-9-6ZM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z',
  recurring: 'M19.500 11A7.500 7.500 0 0 0 6 7.300L4 9.500M4 5v4.500h4.500M4.500 13A7.500 7.500 0 0 0 18 16.700l2-2.200M20 19v-4.500h-4.500',
  pill: 'M10.500 4.500a4.200 4.200 0 0 1 6 0l3 3a4.200 4.200 0 0 1-6 6l-6 6a4.200 4.200 0 0 1-6-6l9-9ZM8 10l6 6',
  bed: 'M3 18v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5M3 16h18M5 11V7.500A1.500 1.500 0 0 1 6.500 6h11A1.500 1.500 0 0 1 19 7.500V11M9 11V9.500h6V11',
  share: 'M12 15V4M8 7.500 12 3.500l4 4M6 11.500v7a1.500 1.500 0 0 0 1.500 1.500h9a1.500 1.500 0 0 0 1.500-1.500v-7',
  inbox: 'M12 4v10M8 10.500 12 14.500l4-4M5 14.500v4A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500v-4',
  edit: 'M14.500 5.500l4 4L8 20H4v-4L14.500 5.500Z',
  trash: 'M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500',
  lock: 'M6.500 11h11v8.500h-11V11ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  bell: 'M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5l1.500-1.500ZM10.500 20.500h3',
  hand: 'M8 12V6.500a1.500 1.500 0 0 1 3 0V11M11 10.500v-6a1.500 1.500 0 0 1 3 0V11M14 11V6.500a1.500 1.500 0 0 1 3 0V14a6.500 6.500 0 0 1-12 3.500L3.500 14a1.500 1.500 0 0 1 2.500-1.500L8 15',
};
export function icon(name, size = 24) {
  return s('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', class: 'ic' },
    s('path', { d: ICONS[name] || ICONS.star }));
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
export const hash = str => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function debounce(fn, ms) {
  let t, last;
  const d = (...a) => { last = a; clearTimeout(t); t = setTimeout(() => { t = null; fn(...last); }, ms); };
  d.flush = () => { if (t) { clearTimeout(t); t = null; fn(...last); } };
  d.cancel = () => { clearTimeout(t); t = null; };
  return d;
}
export const num = (n, d = 1) => n == null ? '–' : new Intl.NumberFormat('nb-NO', { maximumFractionDigits: d }).format(n);
export const signed = (n, d = 1) => n == null ? '–' : (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n), d);
export const plural = (n, one, many) => `${num(n, 0)} ${n === 1 ? one : many}`;
export const cap = t => t ? t[0].toLocaleUpperCase('nb') + t.slice(1) : t;

// ---- Datoer. En natt heter det samme som dagen du våkner.
const p2 = n => String(n).padStart(2, '0');
export const keyOf = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const today = () => keyOf(clock.now());
export const dateOf = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (key, n) => { const d = dateOf(key); d.setDate(d.getDate() + n); return keyOf(d); };
export const diffDays = (a, b) => Math.round((dateOf(a) - dateOf(b)) / 864e5);
export const weekStart = key => { const d = dateOf(key); return addDays(key, -((d.getDay() + 6) % 7)); };
const F = {
  long: new Intl.DateTimeFormat('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' }),
  full: new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }),
  short: new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short' }),
  month: new Intl.DateTimeFormat('nb-NO', { month: 'long', year: 'numeric' }),
  mon: new Intl.DateTimeFormat('nb-NO', { month: 'short' }),
  wd: new Intl.DateTimeFormat('nb-NO', { weekday: 'short' }),
  time: new Intl.DateTimeFormat('nb-NO', { hour: '2-digit', minute: '2-digit' }),
};
export const fmt = (key, how = 'long') => key ? F[how].format(dateOf(key)).replace(/\.$/, '') : 'Uten dato';
export const fmtTime = iso => F.time.format(new Date(iso));
export function fmtNight(key) {
  if (!key) return 'Uten dato';
  const n = diffDays(today(), key);
  if (n === 0) return 'I natt';
  if (n === 1) return 'Natt til i går';
  if (n > 1 && n < 7) return 'Natt til ' + F.long.format(dateOf(key)).split(' ')[0];
  return dateOf(key).getFullYear() === clock.now().getFullYear() ? F.long.format(dateOf(key)) : F.full.format(dateOf(key));
}

export function sentences(text) {
  const out = []; const re = /[^.!?\n…]+(?:[.!?…]+|\n|$)/g; let m;
  while ((m = re.exec(text))) { const t = m[0]; if (t.trim()) out.push({ i: m.index, t }); if (m.index === re.lastIndex) re.lastIndex++; }
  return out;
}
export function sentenceAt(text, i, len = 0, max = 150) {
  const st = sentences(text).find(x => i >= x.i && i < x.i + x.t.length) || { i: 0, t: text };
  let a = st.i, b = st.i + st.t.length;
  if (b - a > max) { a = Math.max(a, i - Math.floor((max - len) / 2)); b = Math.min(b, a + max); }
  const lead = text.slice(a, b).match(/^\s*/)[0].length; a += lead;
  return { pre: (a > st.i + lead ? '…' : '') + text.slice(a, i), hit: text.slice(i, i + len), post: text.slice(i + len, b).replace(/\s+$/, '') + (b < st.i + st.t.length ? '…' : '') };
}
