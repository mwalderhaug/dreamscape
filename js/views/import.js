import { h, icon, plural, fmt, uid, clock } from '../util.js';
import { sheet, toast, seg } from '../ui.js';
import * as S from '../store.js';
import { st } from '../store.js';
import * as db from '../db.js';
import { readFile, parseText, toDreams } from '../importer.js';
import { pendingGroups } from '../insights.js';
import { openDeck } from './signs.js';
import { restoreBackup } from './settings.js';
import { openComposer } from '../compose.js';
import { transcribePrompt } from '../ai.js';
import { linkRow, copy } from '../ui.js';

export function openImport() {
  let src = [], mode = 'auto', year = clock.now().getFullYear() - 2, err = [], pasted = '';
  sheet('Gamle drømmer', ({ redraw, close }) => {
    const pick = h('input', { type: 'file', multiple: true, hidden: true, accept: '.txt,.md,.markdown,.docx,.rtf,.html,.htm,.csv,.json,text/*', onchange: async e => {
      err = []; for (const f of e.target.files) { try { const r = await readFile(f); if (r.backup) { const n = await restoreBackup(r.backup); close(); toast(`Hentet ${plural(n, 'drøm', 'drømmer')} fra kopien`); return; } src.push(r); } catch (x) { err.push(x.message); } } redraw(); } });
    const old = st.imports.map(i => ({ i, n: st.dreams.filter(d => d.importId === i.id && !d.deletedAt).length })).filter(x => x.n);
    if (!src.length) {
      const area = h('textarea', { class: 'input', rows: 8, placeholder: '12. mars 2024\nDrøm 1: Jeg sto i en heis …', value: pasted, 'aria-label': 'Lim inn journalen', oninput: e => { pasted = e.target.value; go.disabled = !pasted.trim(); } }), go = h('button', { class: 'btn primary wide', disabled: !pasted.trim(), onclick: () => { src = [{ name: 'Innlimt tekst', text: pasted }]; redraw(); } }, 'Se hva som ble funnet');
      return [h('p', { class: 'lead' }, 'Gamle drømmer teller med når appen leter etter drømmetegn. Datoen kan mangle.'), err.map(x => h('p', { class: 'notice' }, x)),
        h('section', { class: 'block' }, h('h3', null, 'Lim inn alt på én gang'), h('p', { class: 'muted' }, 'Fra Notater, Word eller en annen app. Appen finner datoene, og du ser resultatet før noe lagres.'), h('div', { class: 'field' }, area, go)),
        h('section', { class: 'block rows' }, linkRow('journal', 'Velg filer', 'Word, tekst, Markdown, CSV eller JSON', () => pick.click()), linkRow('edit', 'Skriv inn én og én', 'Husker du ikke datoen, er det greit', () => { close(); openComposer({ old: true }); }),
          h('details', { class: 'paper' }, h('summary', { class: 'set-row' }, icon('today', 22), h('span', { class: 'grow' }, h('b', null, 'Journalen er på papir'), h('small', null, 'Ta bilder, og la en KI-app skrive av')), icon('down', 18)), h('ol', { class: 'steps' }, h('li', null, h('p', null, 'Kopier instruksjonen.'), h('button', { class: 'btn soft', onclick: async () => toast((await copy(transcribePrompt)) ? 'Kopiert' : 'Klarte ikke å kopiere') }, 'Kopier')), h('li', null, h('p', null, 'Lim den inn i Claude eller ChatGPT sammen med bilder av sidene. Bildene sendes da til den appen.')), h('li', null, h('p', null, 'Kopier svaret, og lim det inn øverst her.'))))), pick,
        old.length > 0 && h('section', { class: 'block rows' }, h('h3', null, 'Tidligere importer'), old.map(({ i, n }) => h('div', { class: 'set-row' }, h('span', { class: 'grow' }, h('b', null, i.name), h('small', null, `${plural(n, 'drøm', 'drømmer')}, hentet ${fmt(i.at.slice(0, 10), 'full')}`)), h('button', { class: 'link', onclick: async () => { const l = st.dreams.filter(d => d.importId === i.id && !d.deletedAt); for (const d of l) d.deletedAt = clock.now().toISOString(); await S.saveDreams(l); toast('Importen ligger i papirkurven', { action: 'Angre', onAction: () => { l.forEach(d => { d.deletedAt = null; }); S.saveDreams(l); } }); redraw(); } }, 'Angre'))))];
    }
    const parsed = src.map(x => ({ ...parseText(x.text, { mode, year, fileDate: x.fileDate }), x })), items = parsed.flatMap(p => p.items), have = new Set(S.live().map(d => d.hash).filter(Boolean)), fresh = items.filter(i => !have.has(i.hash)), dates = fresh.map(i => i.nightDate).filter(Boolean).sort(), und = fresh.filter(i => !i.nightDate).length, guess = fresh.some(i => i.guessedYear) && !parsed.some(p => p.anyYear);
    return [h('p', { class: 'found' }, h('b', null, fresh.length), ` ${fresh.length === 1 ? 'drøm' : 'drømmer'} funnet`), dates.length > 0 && h('p', { class: 'lead' }, `Fra ${fmt(dates[0], 'full')} til ${fmt(dates.at(-1), 'full')}.`), und > 0 && h('p', { class: 'muted' }, `${plural(und, 'drøm', 'drømmer')} mangler dato. De blir med i drømmetegnene, men ikke i grafene.`), items.length > fresh.length && h('p', { class: 'muted' }, `${plural(items.length - fresh.length, 'drøm', 'drømmer')} finnes fra før og hoppes over.`), err.map(x => h('p', { class: 'notice' }, x)),
      guess && h('label', { class: 'field' }, h('span', { class: 'scale-name' }, 'Datoene mangler årstall. Hvilket år starter journalen?'), h('input', { class: 'input', type: 'number', inputmode: 'numeric', value: year, min: 1950, max: 2100, onchange: e => { const y = +e.target.value; if (y > 1949 && y < 2101) { year = y; redraw(); } } })),
      h('div', { class: 'field' }, h('span', { class: 'scale-name' }, 'Ny drøm begynner ved'), seg([['auto', 'Overskrift eller nummer'], ['para', 'Tom linje'], ['date', 'Ny dato']], mode, v => { mode = v; redraw(); }, 'Oppdeling')),
      h('div', { class: 'examples' }, fresh.slice(0, 4).map(i => h('div', { class: 'example' }, h('small', null, i.nightDate ? fmt(i.nightDate, 'full') : 'Uten dato'), i.title && h('b', null, i.title), h('p', null, i.text.slice(0, 160) + (i.text.length > 160 ? ' …' : ''))))), fresh.length > 4 && h('p', { class: 'muted' }, `… og ${fresh.length - 4} til.`),
      h('div', { class: 'row-btns' }, h('button', { class: 'btn soft', onclick: () => { src = []; err = []; redraw(); } }, 'Tilbake'), h('button', { class: 'btn primary', disabled: !fresh.length, onclick: async e => {
        e.currentTarget.disabled = true; const id = uid(), seen = new Set(have), list = toDreams(fresh, id, seen).filter(d => !seen.has(d.hash) && seen.add(d.hash)), imp = { id, name: src.map(x => x.name).join(', '), at: clock.now().toISOString(), raw: src.map(x => ({ name: x.name, text: x.text })) };
        await db.put('imports', imp); st.imports.push(imp); for (const d of list) S.applyMatches(d); await S.saveDreams(list); close(); const n = pendingGroups().length;
        toast(`${plural(list.length, 'drøm', 'drømmer')} er på himmelen`); if (n) openDeck(); } }, `Importer ${fresh.length}`))];
  }, { tall: true });
}
