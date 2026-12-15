import { h, icon, today, fmt, fmtNight, dateOf, plural, num, keyOf, signed, mean, s } from '../util.js';
import { seg, empty, sheet } from '../ui.js';
import * as S from '../store.js';
import { monthSky } from '../sky.js';
import { openComposer } from '../compose.js';
import { dreamRow, openDream } from './dream.js';

const ui = { mode: 'list', q: '', f: 'all', limit: 60, month: null };
const FILTERS = [['all', 'Alle'], ['lucid', 'Klare'], ['good', 'Gode'], ['heavy', 'Tunge'], ['stub', 'Stikkord'], ['new', 'Nye'], ['old', 'Gamle']];
const test = { all: () => true, lucid: d => d.lucid >= 1, good: d => d.feeling >= 2, heavy: d => d.nightmare === true || (d.feeling != null && d.feeling <= -2), stub: d => d.stub || d.draft, new: d => d.source !== 'historical', old: d => d.source === 'historical' };

export function journalView() {
  const all = S.sorted(), box = h('div', { class: 'stack' });
  if (!all.length) return [h('header', { class: 'top' }, h('h1', null, 'Journal')), empty('Ingen drømmer ennå', 'Skriv den første, eller hent inn den gamle journalen din.', h('div', { class: 'row-btns' }, h('button', { class: 'btn soft', onclick: async () => (await import('./import.js')).openImport() }, 'Importer'), h('button', { class: 'btn primary', onclick: () => openComposer() }, 'Skriv en drøm')))];
  const body = h('div'), draw = () => body.replaceChildren(...[ui.mode === 'list' ? list() : ui.mode === 'cal' ? calendar() : skyMap()].flat());
  const search = h('div', { class: 'search' }, icon('search', 20), h('input', { type: 'search', placeholder: 'Søk i drømmene', value: ui.q, 'aria-label': 'Søk i drømmene', oninput: e => { ui.q = e.target.value; ui.limit = 60; draw(); } }));
  function list() {
    const q = ui.q.trim().toLowerCase(), have = FILTERS.filter(([k]) => k === 'all' || all.some(test[k])), res = all.filter(d => test[ui.f](d) && (!q || (d.title + ' ' + d.text + ' ' + [...S.keysOf(d)].map(k => S.signInfo(k)?.sign?.name || '').join(' ')).toLowerCase().includes(q)));
    const out = [], chips = h('div', { class: 'chips scroll' }, have.map(([k, n]) => h('button', { class: 'chip ' + (ui.f === k ? 'on' : 'off'), 'aria-pressed': String(ui.f === k), onclick: () => { ui.f = k; ui.limit = 60; draw(); } }, n)));
    let cur = null, sec = null; for (const d of res.slice(0, ui.limit)) { if (d.nightDate !== cur || !sec) { cur = d.nightDate; sec = h('div', { class: 'rows' }); out.push(h('section', { class: 'nightgrp' }, h('h3', null, cur ? fmtNight(cur) : 'Uten dato'), sec)); } sec.append(dreamRow(d)); }
    const moreBtn = res.length > ui.limit && h('button', { class: 'btn soft wide', onclick: () => { ui.limit += 120; draw(); } }, `Vis flere (${num(res.length - ui.limit, 0)} igjen)`);
    if (moreBtn) { const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { io.disconnect(); moreBtn.click(); } }, { rootMargin: '300px' }); io.observe(moreBtn); }
    return [search, have.length > 2 && chips, (q || ui.f !== 'all') && h('p', { class: 'muted count' }, plural(res.length, 'drøm', 'drømmer')), !res.length && h('p', { class: 'muted' }, 'Ingen treff.'), ...out, moreBtn].filter(Boolean);
  }
  function calendar() {
    const m = ui.month || (ui.month = today().slice(0, 7)), first = dateOf(m + '-01'), days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), lead = (first.getDay() + 6) % 7, cells = [];
    const go = n => { const x = new Date(first); x.setMonth(x.getMonth() + n); ui.month = keyOf(x).slice(0, 7); draw(); };
    for (let i = 0; i < lead; i++) cells.push(h('span'));
    for (let d = 1; d <= days; d++) { const k = `${m}-${String(d).padStart(2, '0')}`, ds = S.ofNight(k), none = S.night(k).recall === 'none', fut = k > today(), fe = ds.map(x => x.feeling).filter(x => x != null);
      cells.push(h('button', { class: 'day' + (k === today() ? ' now' : '') + (ds.length ? ' has' : ''), disabled: fut, style: ds.length ? { '--a': Math.min(0.22 + ds.length * 0.14, 0.9) } : {}, 'aria-label': `${fmt(k)}: ${ds.length ? plural(ds.length, 'drøm', 'drømmer') : none ? 'husket ingenting' : 'ikke registrert'}`, onclick: () => openDay(k) }, h('b', null, d), h('span', { class: 'pips' }, none && !ds.length ? h('i', { class: 'none' }) : ds.slice(0, 4).map(x => h('i', { class: x.lucid >= 2 ? 'gold' : '' }))), fe.length > 0 && h('span', { class: 'sr' }, `følelse ${signed(mean(fe))}`))); }
    const inM = all.filter(d => d.nightDate?.startsWith(m));
    return [h('div', { class: 'calhead' }, h('button', { class: 'iconbtn', 'aria-label': 'Forrige måned', onclick: () => go(-1) }, icon('back')), h('h2', null, fmt(m + '-01', 'month')), h('button', { class: 'iconbtn', 'aria-label': 'Neste måned', disabled: m >= today().slice(0, 7), onclick: () => go(1) }, icon('next'))), h('div', { class: 'cal', role: 'grid' }, ['ma', 'ti', 'on', 'to', 'fr', 'lø', 'sø'].map(x => h('small', null, x)), cells),
      h('p', { class: 'muted count' }, inM.length ? `${plural(inM.length, 'drøm', 'drømmer')} på ${plural(new Set(inM.map(d => d.nightDate)).size, 'natt', 'netter')}. Gul prikk er en klardrøm.` : 'Ingen drømmer denne måneden.')];
  }
  function skyMap() {
    const by = new Map(); for (const d of all) if (d.nightDate) { const m = d.nightDate.slice(0, 7); if (!by.has(m)) by.set(m, []); by.get(m).push(d); }
    const pick = d => openDream(d), ms = [...by], out = [h('p', { class: 'muted skycap' }, 'Én stjerne per drøm, dagene i måneden fra venstre mot høyre. Større stjerner var mer livaktige, gule var klare.')]; let i = 0;
    const holder = h('div', { class: 'skymap' }), fill = n => { for (const [m, ds] of ms.slice(i, i + n)) holder.append(h('section', null, h('h3', null, fmt(m + '-01', 'month')), monthSky(m, ds, pick))); i += n; }; fill(8);
    const more = h('div', { class: 'sentinel' }); const io = new IntersectionObserver(e => { if (e[0].isIntersecting) { fill(8); if (i >= ms.length) io.disconnect(); } }, { rootMargin: '500px' }); io.observe(more); out.push(holder, more); return out;
  }
  draw(); box.append(seg([['list', 'Liste'], ['cal', 'Kalender'], ['sky', 'Himmel']], ui.mode, v => { ui.mode = v; draw(); }, 'Visning'), body);
  return [h('header', { class: 'top split' }, h('h1', null, 'Journal'), h('button', { class: 'chip add', onclick: async () => (await import('./import.js')).openImport() }, icon('inbox', 17), 'Gamle drømmer')), box];
}

export function openDay(k) {
  sheet(fmtNight(k), ({ close, redraw }) => { const ds = S.ofNight(k), n = S.night(k); return [ds.length ? h('div', { class: 'rows' }, ds.map(d => dreamRow(d, x => { close(); openDream(x); }))) : h('p', { class: 'lead' }, n.recall === 'none' ? 'Du husket ingen drømmer denne natten.' : 'Ingenting registrert.'),
    h('div', { class: 'row-btns' }, !ds.length && h('button', { class: 'btn soft', onclick: async () => { await S.saveNight({ ...n, recall: n.recall === 'none' ? null : 'none' }); redraw(); } }, n.recall === 'none' ? 'Fjern svaret' : 'Husket ingenting'), h('button', { class: 'btn primary', onclick: () => { close(); openComposer({ nightDate: k }); } }, 'Skriv en drøm'))]; });
}
export { s };
