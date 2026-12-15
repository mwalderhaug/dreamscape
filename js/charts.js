// Små grafer: én skala, tynne streker, trykk for verdier, og en tabell bak hver.
import { h, s, fmt, num, signed, clamp } from './util.js';

const W = 340, H = 138, PB = 20, PT = 10, PL = 22, PR = 6;
const xLabel = (p, by) => (by === 'month' ? fmt(p.key, 'mon') : fmt(p.key, 'short'));

/** kind: 'col' (antall) · 'line' (0–10) · 'div' (−5…+5) */
export function chart({ kind, points, field, max, by = 'night', unit = '', name }) {
  const vals = points.map(p => p[field]), has = vals.some(v => v != null), dv = kind === 'div';
  const top = dv ? 5 : max || Math.max(2, Math.ceil(Math.max(0, ...vals.filter(v => v != null)))), lo = dv ? -5 : 0;
  const slot = (W - PL - PR) / points.length, x = i => PL + slot * (i + 0.5), y = v => PT + (1 - (v - lo) / (top - lo)) * (H - PT - PB);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${name}. Tabell under.` });
  const ticks = dv ? [-5, 0, 5] : top <= 5 ? Array.from({ length: top + 1 }, (_, i) => i).filter(t => top <= 3 || t % 2 === 0 || t === top) : [0, top / 2, top];
  for (const t of ticks) svg.append(s('line', { x1: PL, x2: W - PR, y1: y(t), y2: y(t), class: t === 0 ? 'axis' : 'grid' }), s('text', { x: PL - 6, y: y(t) + 3.5, 'text-anchor': 'end', class: 'tick' }, dv ? signed(t, 0) : num(t, 0)));
  const step = Math.max(1, Math.ceil(points.length / 5)); points.forEach((p, i) => { if ((points.length - 1 - i) % step === 0) { const px = x(i); svg.append(s('text', { x: clamp(px, PL + 12, W - PR - 14), y: H - 4, 'text-anchor': 'middle', class: 'tick' }, xLabel(p, by))); } });
  const marks = s('g'); svg.append(marks); const bw = clamp(slot - 2, 2.5, 18);
  if (kind !== 'line') points.forEach((p, i) => {
    const v = p[field]; if (v == null) return; if (v === 0 && !dv) { marks.append(s('circle', { cx: x(i), cy: y(0) - 3, r: 1.8, class: 'zero' })); return; }
    const a = y(Math.max(v, 0)), b = y(Math.min(v, 0)), hh = Math.max(b - a, 2), r = Math.min(4, bw / 2, hh), L = x(i) - bw / 2, R = x(i) + bw / 2;
    marks.append(s('path', { d: v >= 0 ? `M${L} ${b}V${a + r}Q${L} ${a} ${L + r} ${a}H${R - r}Q${R} ${a} ${R} ${a + r}V${b}Z` : `M${L} ${a}V${a + hh - r}Q${L} ${a + hh} ${L + r} ${a + hh}H${R - r}Q${R} ${a + hh} ${R} ${a + hh - r}V${a}Z`, class: 'bar ' + (dv ? (v >= 0 ? 'pos' : 'neg') : '') }));
  });
  else {
    const pts = points.map((p, i) => [x(i), p[field], i]).filter(p => p[1] != null); const dense = pts.length > 24;
    if (dense || pts.length > 2) { const roll = pts.map((p, i) => { const win = pts.slice(Math.max(0, i - 3), i + 4); return [p[0], win.reduce((a, b) => a + b[1], 0) / win.length]; }); const use = by === 'night' ? roll : pts; marks.append(s('path', { d: 'M' + use.map(p => `${p[0].toFixed(1)} ${y(p[1]).toFixed(1)}`).join('L'), class: 'line' })); }
    for (const p of pts) marks.append(s('circle', { cx: p[0], cy: y(p[1]), r: by === 'night' ? (dense ? 2 : 2.8) : 4, class: by === 'night' && pts.length > 2 ? 'dot soft' : 'dot' }));
  }
  const tip = h('div', { class: 'tip', hidden: true }), cur = s('line', { class: 'cursor', y1: PT, y2: H - PB, visibility: 'hidden' }); svg.append(cur);
  const show = e => {
    const r = svg.getBoundingClientRect(), i = clamp(Math.floor((((e.clientX - r.left) / r.width) * W - PL) / slot), 0, points.length - 1), p = points[i], v = p[field];
    cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.setAttribute('visibility', 'visible'); tip.hidden = false;
    tip.replaceChildren(h('b', null, v == null ? 'Ikke registrert' : (dv ? signed(v) : num(v)) + (unit ? ' ' + unit : '')), h('span', null, by === 'night' ? fmt(p.key, 'short') : by === 'week' ? 'Uken fra ' + fmt(p.key, 'short') : fmt(p.key, 'month')));
    tip.style.left = clamp((x(i) / W) * 100, 16, 84) + '%';
  };
  const hide = () => { tip.hidden = true; cur.setAttribute('visibility', 'hidden'); };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show); svg.addEventListener('pointerleave', hide);
  const rows = points.filter(p => p[field] != null);
  return h('div', { class: 'chartbox' }, svg, tip, !has && h('p', { class: 'nodata' }, 'Ingen vurderinger i perioden'),
    rows.length > 0 && h('details', { class: 'tbl' }, h('summary', null, 'Vis som tabell'), h('table', null, h('tbody', null, rows.slice().reverse().map(p => h('tr', null, h('td', null, by === 'month' ? fmt(p.key, 'month') : (by === 'week' ? 'Uke fra ' : '') + fmt(p.key, 'short')), h('td', null, dv ? signed(p[field]) : num(p[field]))))))));
}

/** Klare drømmer per periode i tre trinn av samme gulltone. */
export function lucidChart(points, by) {
  const data = points.map(p => ({ key: p.key, c: [1, 2, 3].map(l => p.dreams.filter(d => d.lucid === l).length) })), top = Math.max(2, ...data.map(d => d.c[0] + d.c[1] + d.c[2]));
  const slot = (W - PL - PR) / data.length, bw = clamp(slot - 2, 2.5, 18), y = v => PT + (1 - v / top) * (H - PT - PB), svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Klare drømmer over tid' });
  for (const t of top <= 3 ? Array.from({ length: top + 1 }, (_, i) => i) : [0, Math.round(top / 2), top]) svg.append(s('line', { x1: PL, x2: W - PR, y1: y(t), y2: y(t), class: t ? 'grid' : 'axis' }), s('text', { x: PL - 6, y: y(t) + 3.5, 'text-anchor': 'end', class: 'tick' }, t));
  const step = Math.max(1, Math.ceil(data.length / 5));
  data.forEach((d, i) => { const cx = PL + slot * (i + 0.5); let acc = 0; d.c.forEach((n, l) => { if (!n) return; const a = y(acc + n), b = y(acc) - (acc ? 2 : 0); svg.append(s('rect', { x: cx - bw / 2, y: a, width: bw, height: Math.max(1.5, b - a), rx: 2, class: 'lu' + (l + 1) }, s('title', null, `${fmt(d.key, 'short')}: ${n}`))); acc += n; }); if ((data.length - 1 - i) % step === 0) svg.append(s('text', { x: clamp(cx, PL + 12, W - PR - 14), y: H - 4, 'text-anchor': 'middle', class: 'tick' }, xLabel(d, by))); });
  return h('div', { class: 'chartbox' }, svg, h('div', { class: 'legend' }, ['Ante det', 'Visste det', 'Styrte'].map((n, i) => h('span', null, h('i', { class: 'lu' + (i + 1) }), n))));
}
