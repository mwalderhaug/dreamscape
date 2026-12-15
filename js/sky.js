// Himmelen: hver stjerne er en drøm. Størrelse = livaktighet, gull = klardrøm. Drømmer fra samme natt henger sammen.
import { h, s, rng, hash, clock, today, addDays, dateOf, fmt, clamp } from './util.js';
import { live, sorted, ofNight } from './store.js';

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const starR = d => 1.5 + (d.vivid == null ? 0.5 : d.vivid * 0.2);
export const isLucid = d => d.lucid >= 2;

function moonPhase(date) { const p = ((date.getTime() / 864e5 - 10962.76) / 29.530588) % 1; return (p + 1) % 1; } // 0 = nymåne, 0,5 = fullmåne
export function drawMoon(g, x, y, r, dim) {
  const p = moonPhase(clock.now()), wax = p < 0.5, k = Math.cos(p * 2 * Math.PI);
  g.save(); g.globalAlpha = dim ? 0.35 : 1;
  const glow = g.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4); glow.addColorStop(0, 'rgba(214,200,255,.26)'); glow.addColorStop(1, 'rgba(214,200,255,0)'); g.fillStyle = glow; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  g.fillStyle = 'rgba(190,180,240,.13)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = '#ece4fb'; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !wax); g.ellipse(x, y, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, wax ? k > 0 : k < 0); g.fill();
  g.restore();
}

function place(list, w, hgt, x1 = w) {
  const nights = new Map(); for (const d of list) { const k = d.nightDate || d.id; if (!nights.has(k)) nights.set(k, []); nights.get(k).push(d); }
  const out = [];
  for (const [k, ds] of nights) {
    const r = rng(hash('n' + k)), pts = []; let ax, ay, best = -1;
    for (let t = 0; t < 9; t++) { // Velger den ledigste plassen av ni, så nettene sprer seg
      const x = 0.07 * w + r() * 0.86 * w, y = hgt * (0.06 + r() * 0.8); if (x > x1 && y < 130) continue;
      const near = Math.min(999, ...out.flat().map(p => Math.hypot(p.x - x, (p.y - y) * 1.25))); if (near > best) { best = near; ax = x; ay = y; }
    } let ang = r() * 6.28;
    ds.sort((a, b) => (a.order || 0) - (b.order || 0)).forEach((d, i) => { const prev = pts.at(-1); let x = ax, y = ay; if (i) { ang += 0.7 + r() * 1.1; x = prev.x + Math.cos(ang) * (15 + r() * 16); y = prev.y + Math.sin(ang) * (11 + r() * 12); } pts.push({ d, x: clamp(x, 10, w - 10), y: clamp(y, 10, hgt - 6), ph: r() * 6.28 }); });
    out.push(pts);
  }
  return out;
}

/** Himmelen på forsiden. */
export function heroSky({ night = false } = {}) {
  const cv = h('canvas', { class: 'sky', 'aria-hidden': 'true' }); let raf = 0, last = 0, cons = [], dust = [], w = 0, hg = 0, fresh = null;
  const size = () => {
    const r = cv.getBoundingClientRect(); if (!r.width) return false; const dpr = Math.min(devicePixelRatio || 1, 2.5);
    w = r.width; hg = r.height; cv.width = w * dpr; cv.height = hg * dpr; cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    const since = addDays(today(), -60), rd = rng(7); dust = Array.from({ length: Math.round(w / 7) }, () => ({ x: rd() * w, y: rd() * hg * 0.85, a: 0.06 + rd() * 0.17, r: 0.35 + rd() * 0.45 }));
    let list = sorted(live()).filter(d => d.nightDate).slice(0, 60); const near = list.filter(d => d.nightDate >= since); if (near.length >= 12) list = near;
    const head = cv.parentElement.querySelector('.eyebrow'), floor = head ? head.getBoundingClientRect().top - r.top - 22 : hg * 0.5; cons = place(list.slice(0, floor < 200 ? 24 : 60), w, Math.max(floor, 90), w - 110); return true;
  };
  const draw = t => {
    const g = cv.getContext('2d'); g.clearRect(0, 0, w, hg); const dim = night ? 0.42 : 1;
    for (const p of dust) { g.globalAlpha = p.a * dim; g.fillStyle = '#cfd0ff'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
    g.globalAlpha = 1; drawMoon(g, w - 58, 78, 17, night);
    for (const pts of cons) {
      if (pts.length > 1) { g.globalAlpha = 0.2 * dim; g.strokeStyle = '#c9c4ff'; g.lineWidth = 0.8; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); }
      for (const p of pts) {
        const tw = 0.78 + 0.22 * Math.sin(t / 1500 + p.ph), gold = isLucid(p.d), born = fresh?.id === p.d.id ? clamp((t - fresh.t) / 1100, 0, 1) : 1;
        const r = starR(p.d) * (born < 1 ? 1 + 3 * (1 - born) : 1), col = gold ? '242,213,151' : '232,228,255';
        g.globalAlpha = dim * tw * (born < 1 ? born : 1); const gl = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * (gold ? 5.5 : 4)); gl.addColorStop(0, `rgba(${col},.46)`); gl.addColorStop(0.35, `rgba(${col},.13)`); gl.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gl; g.beginPath(); g.arc(p.x, p.y, r * 5.5, 0, 7); g.fill();
        g.fillStyle = `rgb(${col})`; g.beginPath(); g.arc(p.x, p.y, r * 0.72, 0, 7); g.fill();
      }
    }
    g.globalAlpha = 1;
  };
  const loop = t => { if (!cv.isConnected) return; if (t - last > 55 && !document.hidden) { last = t; draw(t); } raf = requestAnimationFrame(loop); };
  const start = () => { cancelAnimationFrame(raf); if (!size()) return; draw(performance.now()); if (!reduced() && !night) raf = requestAnimationFrame(loop); };
  requestAnimationFrame(start); const ro = new ResizeObserver(() => { if (!cv.isConnected) return ro.disconnect(); const r = cv.getBoundingClientRect(); if (Math.abs(r.width - w) > 1 || Math.abs(r.height - hg) > 1) start(); }); ro.observe(cv);
  cv.pulse = id => { fresh = { id, t: performance.now() }; start(); };
  return cv;
}

/** Lag av åser i akvarell. Ren SVG, samme former hver gang. */
export function hills() {
  const L = [
    ['M0 92C40 60 78 66 118 84s84 30 130 4 84-40 142-14V300H0Z', '#ad9bd4', '#7a76ba', 0.36],
    ['M0 128c52-34 96-22 140 0s92 22 136-8 76-34 114-18V300H0Z', '#8378c0', '#545aa0', 0.58],
    ['M0 150c34 10 70 34 122 24s78-48 134-46 92 34 134 24V300H0Z', '#5c64ab', '#3a498e', 0.78],
    ['M0 196c44-28 92-30 138-8s96 30 142 6 74-26 110-14V300H0Z', '#4d5fa6', '#2b3872', 0.92],
    ['M0 226c60 18 104-12 160-14s86 28 132 26 66-20 98-22V300H0Z', '#3b4a88', '#161c42', 1],
  ];
  const svg = s('svg', { class: 'hills', viewBox: '0 0 390 300', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), defs = s('defs'); svg.append(defs);
  L.forEach(([d, a, b, o], i) => { defs.append(s('linearGradient', { id: 'hl' + i, x1: 0, y1: 0, x2: 0.25, y2: 1 }, s('stop', { offset: 0, 'stop-color': a }), s('stop', { offset: 0.62, 'stop-color': b }), s('stop', { offset: 1, 'stop-color': i === 4 ? '#0f1430' : b }))); svg.append(s('path', { d, fill: `url(#hl${i})`, opacity: o }), s('path', { d: d.replace(/V300H0Z$/, ''), fill: 'none', stroke: a, 'stroke-width': 1, opacity: 0.35 * o, 'vector-effect': 'non-scaling-stroke' })); });
  return svg;
}

/** Stjernekartet i Journal: én stripe per måned, dagene fra venstre mot høyre. */
export function monthSky(month, dreams, onPick) {
  const W = 360, H = 190, svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'monthsky', role: 'group', 'aria-label': fmt(month + '-01', 'month') }, s('defs', null, ...[['w', '#cfc6ff'], ['g', '#f2d597']].map(([n, c]) => s('radialGradient', { id: `gl${n}${month}` }, s('stop', { offset: 0, 'stop-color': c, 'stop-opacity': 0.6 }), s('stop', { offset: 0.35, 'stop-color': c, 'stop-opacity': 0.17 }), s('stop', { offset: 1, 'stop-color': c, 'stop-opacity': 0 })))));
  const days = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate(), by = new Map(); for (const d of dreams) { if (!by.has(d.nightDate)) by.set(d.nightDate, []); by.get(d.nightDate).push(d); }
  const rd = rng(hash(month)); for (let i = 0; i < 34; i++) svg.append(s('circle', { cx: rd() * W, cy: rd() * H, r: 0.3 + rd() * 0.5, fill: '#cfd0ff', opacity: 0.08 + rd() * 0.16 }));
  for (const [k, ds] of by) {
    const r = rng(hash('m' + k)), x0 = 22 + ((dateOf(k).getDate() - 1) / (days - 1)) * (W - 44); let x = x0, y = 36 + r() * (H - 92), ang = r() * 6.28; const pts = [];
    ds.sort((a, b) => (a.order || 0) - (b.order || 0)).forEach((d, i) => { if (i) { ang += 0.8 + r(); x = clamp(x + Math.cos(ang) * 13, 12, W - 12); y = clamp(y + Math.sin(ang) * 16 + 4, 18, H - 24); } pts.push([x, y, d]); });
    if (pts.length > 1) svg.append(s('polyline', { points: pts.map(p => p[0] + ',' + p[1]).join(' '), fill: 'none', stroke: '#c9c4ff', 'stroke-width': 0.8, opacity: 0.35 }));
    for (const [px, py, d] of pts) svg.append(s('g', { class: 'st' + (isLucid(d) ? ' gold' : ''), tabindex: 0, role: 'button', 'aria-label': `${d.title}, ${fmt(k, 'full')}`, onclick: () => onPick(d), onkeydown: e => e.key === 'Enter' && onPick(d) }, s('circle', { cx: px, cy: py, r: starR(d) * (isLucid(d) ? 5 : 4), class: 'halo', fill: `url(#gl${isLucid(d) ? 'g' : 'w'}${month})` }), s('circle', { cx: px, cy: py, r: starR(d) * 1.05, class: 'core' }), s('circle', { cx: px, cy: py, r: 13, fill: 'transparent' })));
  }
  return svg;
}
export { ofNight };
