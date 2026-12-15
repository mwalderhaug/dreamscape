// Byggeklosser som brukes på alle skjermene.
import { h, icon, clamp } from './util.js';
import { CATS } from './lexicon.js';

const stack = [];
const host = () => document.getElementById('layers');
const base = () => document.getElementById('app');
function syncInert() { base().inert = stack.length > 0; stack.forEach((l, i) => { l.el.inert = i < stack.length - 1; }); }

/** Et lag over appen. kind: 'sheet' (fra bunnen) · 'full' (hele skjermen) */
export function layer(el, { kind = 'sheet', label, onClose } = {}) {
  const from = document.activeElement;
  const wrap = h('div', { class: `layer ${kind}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
  if (kind === 'sheet') wrap.append(h('div', { class: 'scrim', onclick: () => api.close() }));
  wrap.append(el); host().append(wrap);
  const api = { el: wrap, close(res) {
    const i = stack.indexOf(api); if (i < 0) return; stack.splice(i, 1); syncInert();
    wrap.classList.add('out'); const done = () => wrap.remove(); wrap.addEventListener('animationend', e => e.target === el && done()); setTimeout(done, 320);
    onClose?.(res); from?.isConnected && from.focus?.({ preventScroll: true });
  } };
  stack.push(api); syncInert(); return api;
}
export const topLayer = () => stack.at(-1);
addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) { e.preventDefault(); (stack.at(-1).escape || stack.at(-1).close)(); } });

export function sheet(title, build, opts = {}) {
  const body = h('div', { class: 'sheet-body' }); let api;
  const head = h('header', { class: 'sheet-head' }, h('h2', null, title), h('button', { class: 'iconbtn', 'aria-label': 'Lukk', onclick: () => api.close() }, icon('close')));
  const panel = h('div', { class: 'panel' + (opts.tall ? ' tall' : '') }, head, body);
  api = layer(panel, { label: title, ...opts });
  const redraw = () => { const y = body.scrollTop; body.replaceChildren(...[build({ close: api.close, redraw, body })].flat(Infinity).filter(Boolean)); body.scrollTop = y; };
  redraw(); api.redraw = redraw; return api;
}

export function toast(msg, { action, onAction, ms = 4200 } = {}) {
  const box = document.getElementById('toasts'); box.replaceChildren();
  const t = h('div', { class: 'toast', role: 'status' }, h('span', null, msg), action && h('button', { onclick: () => { t.remove(); onAction(); } }, action));
  box.append(t); setTimeout(() => t.remove(), action ? Math.max(ms, 7000) : ms);
}
export const confirmSheet = (title, text, yes, fn, danger = false) => sheet(title, ({ close }) => [h('p', { class: 'lead' }, text),
  h('div', { class: 'row-btns' }, h('button', { class: 'btn soft', onclick: () => close() }, 'Avbryt'), h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => { close(); fn(); } }, yes))]);

export function seg(options, value, onChange, label) {
  const el = h('div', { class: 'seg', role: 'tablist', 'aria-label': label });
  options.forEach(([v, name]) => el.append(h('button', { role: 'tab', 'aria-selected': String(v === value), onclick: e => { if (v === value) return; value = v; [...el.children].forEach(b => b.setAttribute('aria-selected', String(b === e.currentTarget))); onChange(v); } }, name)));
  return el;
}

const VIVID = ['Nesten borte', 'Nesten borte', 'Tåkete', 'Tåkete', 'Middels', 'Middels', 'Tydelig', 'Tydelig', 'Svært tydelig', 'Svært tydelig', 'Som virkelig'];
const FEEL = ['Forferdelig', 'Vond', 'Ubehagelig', 'Litt trist', 'Litt tung', 'Nøytral', 'Litt fin', 'Fin', 'God', 'Veldig god', 'Fantastisk'];
const LEVEL = ['Ingenting', 'Svært lite', 'Lite', 'Lite', 'Noe', 'Middels', 'En del', 'Mye', 'Svært mye', 'Nesten alt', 'Alt'];
export const wordFor = (kind, v) => v == null ? 'Ikke vurdert' : kind === 'feeling' ? FEEL[v + 5] : kind === 'vivid' ? VIVID[v] : kind === 'intensity' ? ['Ingen', 'Svak', 'Svak', 'Mild', 'Mild', 'Middels', 'Middels', 'Sterk', 'Sterk', 'Svært sterk', 'Overveldende'][v] : LEVEL[v];

/** Skala du trykker på eller drar over. Starter ubesvart. Trykk på samme verdi for å fjerne svaret. */
export function scale({ label, kind, value, onChange }) {
  const min = kind === 'feeling' ? -5 : 0, max = min + 10, show = v => (v > 0 && min < 0 ? '+' + v : v < 0 ? '−' + -v : String(v));
  const out = h('span', { class: 'scale-val' }), cells = Array.from({ length: 11 }, (_, i) => h('span', { class: 'cell' }, show(min + i).replace('+', '')));
  const track = h('div', { class: `track ${kind}`, role: 'slider', tabindex: '0', 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max }, cells);
  const paint = () => {
    out.replaceChildren(...(value == null ? [h('span', { class: 'un' }, 'Ikke vurdert')] : [h('b', null, show(value)), ' ', wordFor(kind, value)]));
    track.classList.toggle('set', value != null); track.setAttribute('aria-valuetext', value == null ? 'Ikke vurdert' : `${show(value)}, ${wordFor(kind, value)}`);
    value == null ? track.removeAttribute('aria-valuenow') : track.setAttribute('aria-valuenow', value);
    cells.forEach((c, i) => { const v = min + i; c.className = 'cell' + (value == null ? '' : v === value ? ' on' : kind === 'feeling' ? (value < 0 ? v > value && v < 0 : v < value && v > 0) ? ' mid' : '' : v < value ? ' mid' : '') + (kind === 'feeling' ? (v < 0 ? ' neg' : v > 0 ? ' pos' : ' zero') : ''); });
  };
  const put = v => { if (v === value) return; value = v; paint(); onChange(v); };
  const at = e => { const r = track.getBoundingClientRect(); return min + clamp(Math.floor(((e.clientX - r.left) / r.width) * 11), 0, 10); };
  let down = null;
  track.addEventListener('pointerdown', e => { down = { v: at(e), was: value, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId }; });
  track.addEventListener('pointermove', e => { if (!down) return; if (!down.moved && Math.abs(e.clientX - down.x) < 8) return; if (!down.moved) { down.moved = true; track.setPointerCapture(e.pointerId); } put(at(e)); });
  track.addEventListener('pointerup', e => { if (!down) return; if (!down.moved && Math.abs(e.clientY - down.y) < 12) put(down.v === down.was ? null : down.v); down = null; });
  track.addEventListener('pointercancel', () => { down = null; });
  track.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); put(value == null ? (min < 0 ? 0 : 5) : clamp(value + d, min, max)); } else if (e.key === 'Delete' || e.key === 'Backspace') put(null); });
  paint();
  return h('div', { class: 'scale' }, h('div', { class: 'scale-head' }, h('span', { class: 'scale-name' }, label), out), track);
}
export const LUCID = [['Nei', 'Visste ikke at jeg drømte'], ['Ante det', 'En anelse om at det var en drøm'], ['Visste det', 'Skjønte at jeg drømte'], ['Styrte', 'Kunne påvirke drømmen']];
export function lucidPick({ value, onChange }) {
  const hint = h('span', { class: 'scale-val' }), btns = LUCID.map(([n], i) => h('button', { class: 'lu', 'aria-pressed': 'false', onclick: () => { value = value === i ? null : i; paint(); onChange(value); } }, h('span', { class: 'orb o' + i }), n));
  const paint = () => { btns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === value))); hint.replaceChildren(value == null ? h('span', { class: 'un' }, 'Ikke vurdert') : LUCID[value][1]); };
  paint(); return h('div', { class: 'scale' }, h('div', { class: 'scale-head' }, h('span', { class: 'scale-name' }, 'Lucid'), hint), h('div', { class: 'lus' }, btns));
}

export function chip(name, cat, { state = 'off', onclick, n } = {}) {
  return h('button', { class: `chip ${state}`, 'aria-pressed': String(state === 'on'), onclick }, icon(state === 'sug' ? 'plus' : CATS[cat] ? CATS[cat].icon : cat || 'star', 17), name, n != null && h('span', { class: 'n' }, n));
}
export const quote = q => h('blockquote', null, q.pre, q.hit && h('mark', null, q.hit), q.post);
export const empty = (title, text, btn) => h('div', { class: 'empty' }, h('h3', null, title), h('p', null, text), btn);
export const toggle = (name, hint, on, fn) => h('label', { class: 'set-row' }, h('span', { class: 'grow' }, h('b', null, name), hint && h('small', null, hint)), h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: on, onchange: e => fn(e.target.checked) }));
export const linkRow = (ic, name, hint, fn, right) => h('button', { class: 'set-row', onclick: fn }, icon(ic, 22), h('span', { class: 'grow' }, h('b', null, name), hint && h('small', null, hint)), right || icon('next', 18));

export async function shareFile(name, type, content) {
  const file = new File([content], name, { type });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const url = URL.createObjectURL(file), a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); return true;
}
export async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const t = h('textarea', { style: { position: 'fixed', opacity: 0 } }); t.value = text; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } }
