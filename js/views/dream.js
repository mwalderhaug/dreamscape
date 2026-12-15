import { h, icon, fmtNight, fmtTime, fmt, signed, num } from '../util.js';
import { sheet, toast, chip, wordFor, LUCID, linkRow } from '../ui.js';
import { CATS } from '../lexicon.js';
import * as S from '../store.js';
import { openComposer } from '../compose.js';
import { findSign } from '../analyze.js';
import { openSign } from './signs.js';
import { st } from '../store.js';
import { readDream } from '../deep.js';
import { readingView } from './analysis.js';
import { openAi } from './settings.js';
import { applyAi, typed, wantsFix } from '../auto.js';

export const starDot = d => h('span', { class: 'dotstar' + (d.lucid >= 2 ? ' gold' : ''), style: { '--s': (d.vivid == null ? 5 : 4 + d.vivid * 0.7) + 'px' } });
export const metaLine = d => [d.vivid != null && `Livaktighet ${d.vivid}`, d.feeling != null && `Følelse ${signed(d.feeling)}`, d.lucid >= 1 && LUCID[d.lucid][0]].filter(Boolean).join(' · ');

export function dreamRow(d, onPick = openDream) {
  const tags = d.signs.filter(x => x.state === 'yes').map(x => S.signInfo(x.k)).filter(Boolean).map(i => (i.personal ? i.sign.name : CATS[i.cat].name));
  return h('button', { class: 'dream-row', onclick: () => onPick(d) }, starDot(d), h('span', { class: 'grow' }, h('b', null, d.title || 'Uten tekst'), h('small', null, d.draft ? 'Utkast' : d.stub ? 'Stikkord, kan fylles ut' : tags.slice(0, 3).join(', ') || metaLine(d) || d.text.slice(0, 60))), (d.draft || d.stub) && h('span', { class: 'pillmark' }, d.draft ? 'Fortsett' : 'Fyll ut'));
}

function marked(text, d) {
  const hits = []; for (const m of d.signs) if (m.state === 'yes') { const i = S.signInfo(m.k); let f = i?.personal ? findSign(i.sign, text) : null; if (!f && m.q) { const at = text.toLowerCase().indexOf(m.q.toLowerCase()); if (at >= 0) f = { i: at, q: text.slice(at, at + m.q.length) }; } if (f) hits.push(f); }
  hits.sort((a, b) => a.i - b.i); const out = []; let p = 0; for (const x of hits) { if (x.i < p) continue; out.push(text.slice(p, x.i), h('mark', null, x.q)); p = x.i + x.q.length; } out.push(text.slice(p)); return out;
}

export function openDream(d) {
  if (d.draft || d.stub) return openComposer({ dream: d });
  sheet(d.title || 'Drøm', ({ close, redraw }) => {
    const on = d.signs.filter(x => x.state === 'yes').map(x => S.signInfo(x.k)).filter(Boolean);
    const facts = [['Livaktighet', d.vivid, wordFor('vivid', d.vivid), String(d.vivid)], ['Følelse', d.feeling, wordFor('feeling', d.feeling), signed(d.feeling)], ['Lucid', d.lucid, LUCID[d.lucid]?.[0], null], ['Husker', d.recall, wordFor('recall', d.recall), String(d.recall)], ['Intensitet', d.intensity, wordFor('intensity', d.intensity), String(d.intensity)]].filter(f => f[1] != null);
    return [h('p', { class: 'when' }, `${cap(fmtNight(d.nightDate))}${d.nightDate && fmtNight(d.nightDate).startsWith('Natt') ? ', ' + fmt(d.nightDate, 'short') : ''}${d.source === 'historical' ? ' · fra den gamle journalen' : d.recordedAt ? ` · skrevet ${fmtTime(d.recordedAt)}` : ''}`, d.guessedYear && h('span', null, ' · årstallet er antatt')),
      h('p', { class: 'reading' }, marked(d.text, d)),
      facts.length > 0 && h('dl', { class: 'facts' }, facts.map(([n, , w, v]) => h('div', null, h('dt', null, n), h('dd', null, v && h('b', null, v + ' '), w)))),
      (d.after.length > 0 || d.nightmare) && h('p', { class: 'when' }, [d.nightmare && 'Mareritt', d.after.length && 'Våknet ' + d.after.join(', ').toLowerCase()].filter(Boolean).join(' · ')),
      on.length > 0 && h('div', { class: 'chips' }, on.map(i => chip(i.personal ? i.sign.name : CATS[i.cat].name, i.cat, { state: 'on', onclick: () => openSign(i.key) }))),
      h('div', { class: 'row-btns' }, h('button', { class: 'btn soft', 'aria-label': 'Slett drømmen', onclick: async () => { close(); await S.trash(d); toast('Drømmen ligger i papirkurven', { action: 'Angre', onAction: () => S.restore(d) }); } }, icon('trash', 20), 'Slett'), h('button', { class: 'btn primary', onclick: () => { close(); openComposer({ dream: d, focus: false }); } }, icon('edit', 20), 'Rediger')),
      d.ai?.reading ? readingView(d.ai.reading) : d.text.length >= 12 && !(st.settings.mac.on && !st.settings.ai.enabled) && h('button', { class: 'btn soft wide', onclick: async e => { const b = e.currentTarget; if (!st.settings.ai.enabled || !(await S.getSecret())) return openAi(); b.disabled = true; b.textContent = 'Leser drømmen …'; try { const r = await readDream({ key: await S.getSecret(), model: st.settings.ai.model, dream: d, fix: wantsFix }); const n = await applyAi(r.res, st.settings.ai.model); toast(n ? 'Analysert, og skrivefeil er rettet' : 'Drømmen er analysert'); } catch (x) { toast(x.message); } redraw(); } }, icon('insight', 20), 'Finn mening og sammenhenger'),
      d.original && d.original !== d.text && h('details', { class: 'tbl' }, h('summary', null, d.importId ? 'Originalteksten' : 'Slik du skrev den'), h('p', { class: 'orig' }, d.original), typed(d) && h('button', { class: 'link', onclick: async () => { await S.useOriginal(d); toast('Teksten er slik du skrev den'); redraw(); } }, 'Bruk denne i stedet'))];
  }, { tall: d.text.length > 400 || !!d.ai?.reading });
}
const cap = t => t[0].toUpperCase() + t.slice(1);
export { linkRow, num };
