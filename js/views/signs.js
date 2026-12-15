import { h, icon, num, signed, plural, fmt } from '../util.js';
import { sheet, toast, chip, quote, confirmSheet, layer } from '../ui.js';
import { CATS } from '../lexicon.js';
import * as S from '../store.js';
import { st } from '../store.js';
import { ranking, quoteFor, labelOf, pendingGroups, groupQuote } from '../insights.js';
import { checkFor } from '../coach.js';
import { KINDS } from '../compose.js';

export function openSign(key) {
  const info = S.signInfo(key); if (!info) return;
  sheet(labelOf(key), ({ close, redraw }) => {
    const r = ranking().find(x => x.key === key), c = checkFor(key); let shown = 3;
    if (!r) return [h('p', { class: 'lead' }, 'Ingen drømmer har dette tegnet ennå.'), info.personal && edit()];
    const ex = h('div', { class: 'examples' }), draw = () => ex.replaceChildren(...r.dreams.slice(0, shown).map(d => h('button', { class: 'example', onclick: async () => { const { openDream } = await import('./dream.js'); openDream(d); } }, quote(quoteFor(d, key)), h('small', null, `${d.title} · ${fmt(d.nightDate, 'full')}`))), r.n > shown ? h('button', { class: 'btn ghost', onclick: () => { shown += 10; draw(); } }, `Vis flere av ${r.n}`) : '');
    draw();
    return [h('p', { class: 'lead' }, `I ${plural(r.n, 'drøm', 'drømmer')}, ${num(r.share * 100, 0)} % av alle.`, r.last ? ` Sist ${fmt(r.last, 'full')}.` : ''),
      (r.feelN >= 3 || r.vivid != null || r.lucid > 0) && h('dl', { class: 'facts' }, r.feelN >= 3 && h('div', null, h('dt', null, 'Følelse i snitt'), h('dd', null, h('b', null, signed(r.feel)))), r.vivid != null && h('div', null, h('dt', null, 'Livaktighet i snitt'), h('dd', null, h('b', null, num(r.vivid)))), r.lucid > 0 && h('div', null, h('dt', null, 'Klardrømmer'), h('dd', null, h('b', null, r.lucid)))),
      c && h('div', { class: 'checkbox' }, h('small', null, 'Spør deg selv ' + c.when), h('p', { class: 'ask' }, c.ask), h('p', null, c.test)),
      h('h3', null, 'Fra drømmene dine'), ex, info.personal && edit()];
    function edit() {
      const sg = info.sign, name = h('input', { class: 'input', value: sg.name, 'aria-label': 'Navn' }), al = h('input', { class: 'input', value: (sg.aliases || []).join(', '), placeholder: 'For eksempel kallenavn, skilt med komma', 'aria-label': 'Andre ord som betyr det samme' });
      return h('details', { class: 'more' }, h('summary', null, 'Endre tegnet', icon('down', 18)), h('div', { class: 'more-in' }, h('label', { class: 'field' }, h('span', { class: 'scale-name' }, 'Navn'), name), h('label', { class: 'field' }, h('span', { class: 'scale-name' }, 'Andre ord for det samme'), al), h('div', { class: 'chips' }, KINDS.map(([k, n]) => chip(n, k, { state: sg.cat === k ? 'on' : 'off', onclick: async () => { await S.updateSign(sg, { cat: k }); redraw(); } }))),
        h('div', { class: 'row-btns' }, h('button', { class: 'btn soft', onclick: () => confirmSheet(`Fjerne «${sg.name}»?`, 'Drømmene blir værende. Bare merkingen forsvinner.', 'Fjern', async () => { close(); await S.removeSign(sg); toast('Tegnet er fjernet'); }, true) }, 'Fjern tegnet'), h('button', { class: 'btn primary', onclick: async () => { await S.updateSign(sg, { name: name.value.trim() || sg.name, aliases: al.value.split(',').map(x => x.trim()).filter(Boolean) }); const n = await S.tagAll(sg); close(); toast(n ? `Lagret. Fant det i ${plural(n, 'drøm', 'drømmer')} til.` : 'Lagret'); } }, 'Lagre'))));
    }
  }, { tall: true });
}

export const groupAsk = g => (g.type === 'personal' ? ['Er «', h('b', null, g.name), '» et av drømmetegnene dine?'] : ['Ta med «', h('b', null, g.name), '» fra disse drømmene?']);

/** Ett spørsmål om gangen. Ett svar gjelder alle drømmene der ordene står. */
export function openDeck() {
  const all = pendingGroups(), PER = 7; let groups = all.slice(0, PER), i = 0, yes = 0; const box = h('div', { class: 'deck' }), count = h('span', { class: 'status' });
  const el = h('div', { class: 'compose' }, h('header', { class: 'compose-head' }, h('button', { class: 'iconbtn', 'aria-label': 'Lukk', onclick: () => api.close() }, icon('close')), h('div', { class: 'who' }, h('b', null, 'Mulige tegn')), count), h('div', { class: 'compose-body mid' }, box));
  const api = layer(el, { kind: 'full', label: 'Mulige drømmetegn', onClose: () => { S.emit(); if (yes) toast(`${plural(yes, 'nytt tegn', 'nye tegn')} er med i oversikten`); } });
  const next = () => { i++; draw(); };
  function draw() {
    const g = groups[i]; count.textContent = g ? `${i + 1} av ${groups.length}` : '';
    if (!g) return box.replaceChildren(h('div', { class: 'empty' }, h('h3', null, all.length > groups.length ? 'Det holder for nå' : 'Det var alle'), h('p', null, all.length > groups.length ? `${all.length - groups.length} til venter. De går ingen steder.` : 'Nye forslag dukker opp når noe går igjen i flere drømmer.'), all.length > groups.length && h('button', { class: 'btn soft', onclick: () => { groups = all.slice(0, groups.length + PER); draw(); } }, 'Noen til'), ' ', h('button', { class: 'btn primary', onclick: () => api.close() }, 'Ferdig')));
    let name = g.name, cat = g.cat; const inp = h('input', { class: 'input', value: name, 'aria-label': 'Navn på tegnet', oninput: e => { name = e.target.value.trim() || g.name; } });
    const kinds = h('div', { class: 'chips' }), paintK = () => kinds.replaceChildren(...KINDS.map(([k, n]) => chip(n, k, { state: cat === k ? 'on' : 'off', onclick: () => { cat = k; paintK(); } }))); paintK();
    box.replaceChildren(h('div', { class: 'deck-card' }, h('span', { class: 'deck-ic' }, icon(CATS[g.cat].icon, 30)), h('h2', null, groupAsk(g)), h('p', { class: 'lead' }, `Ordene står i ${plural(g.dreams.length, 'drøm', 'drømmer')}.`), h('div', { class: 'examples' }, g.dreams.slice(0, 3).map(d => h('div', { class: 'example' }, quote(groupQuote(g, d)), h('small', null, fmt(d.nightDate, 'full'))))), g.type === 'personal' && h('details', { class: 'tbl' }, h('summary', null, 'Endre navn eller type'), inp, kinds)),
      h('div', { class: 'deck-btns' }, h('button', { class: 'btn soft', onclick: async () => { next(); await S.rejectGroup(g); } }, 'Nei'), h('button', { class: 'btn primary', onclick: async () => { yes++; next(); await S.acceptGroup(g, name, cat); } }, 'Ja, ta det med')), h('button', { class: 'btn ghost', onclick: next }, 'Vet ikke, spør senere'));
  }
  draw();
}
export const mySigns = () => st.signs;
