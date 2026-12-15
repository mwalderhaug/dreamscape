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
import { linkRow, copy, confirmSheet } from '../ui.js';
import { readPages, pagesCost } from '../pages.js';
import { openAi } from './settings.js';
import { num } from '../util.js';

export function openImport() {
  let src = [], mode = 'auto', year = clock.now().getFullYear() - 2, err = [], pasted = '', reading = '', stop = null, read = 0;
  sheet('Gamle drømmer', ({ redraw, close }) => {
    const pick = h('input', { type: 'file', multiple: true, hidden: true, accept: '.txt,.md,.markdown,.docx,.rtf,.html,.htm,.csv,.json,text/*', onchange: async e => {
      err = []; for (const f of e.target.files) { try { const r = await readFile(f); if (r.backup) { const n = await restoreBackup(r.backup); close(); toast(`Hentet ${plural(n, 'drøm', 'drømmer')} fra kopien`); return; } src.push(r); } catch (x) { err.push(x.message); } } redraw(); } });
    const shots = h('input', { type: 'file', multiple: true, hidden: true, accept: 'image/*', 'aria-label': 'Bilder av sidene', onchange: e => { const files = [...e.target.files]; e.target.value = ''; if (!files.length) return; const model = st.settings.ai.model;
      confirmSheet('Lese sidene?', `${plural(files.length, 'bilde', 'bilder')} sendes til Anthropic. Anslått pris er rundt ${num(Math.max(0.01, pagesCost(files.length, model)), 2)} dollar. Hold appen åpen så lenge.`, 'Les sidene', async () => {
        const before = pasted.trim(); stop = new AbortController(); reading = `Leser ${plural(files.length, 'side', 'sider')}`; err = []; redraw();
        try { await readPages({ key: await S.getSecret(), model, files, signal: stop.signal, onPart: (t, n) => { pasted = (before ? before + '\n' : '') + t; read = n; reading = `Lest ${n} av ${files.length} sider`; redraw(); } }); if (!pasted.trim()) err = ['Fant ingen tekst på bildene. Prøv med bedre lys og én side per bilde.']; }
        catch (x) { err = [stop.signal.aborted ? 'Stoppet.' : x.message, ...(read ? [`Teksten fra de første ${read} sidene er tatt vare på.`] : [])]; }
        reading = ''; stop = null; redraw(); }); } });
    const old = st.imports.map(i => ({ i, n: st.dreams.filter(d => d.importId === i.id && !d.deletedAt).length })).filter(x => x.n);
    if (!src.length) {
      const area = h('textarea', { class: 'input', rows: 8, placeholder: '12. mars 2024\nDrøm 1: Jeg sto i en heis …', value: pasted, 'aria-label': 'Lim inn journalen', oninput: e => { pasted = e.target.value; go.disabled = !pasted.trim(); } }), go = h('button', { class: 'btn primary wide', disabled: !pasted.trim(), onclick: () => { src = [{ name: read ? 'Papirjournal' : 'Innlimt tekst', text: pasted }]; redraw(); } }, 'Se hva som ble funnet');
      const canRead = st.settings.ai.enabled;
      if (reading) return [h('p', { class: 'working', role: 'status' }, h('i'), reading + '. Hold appen åpen.'), h('button', { class: 'btn soft wide', onclick: () => stop?.abort() }, 'Stopp')];
      return [h('p', { class: 'lead' }, 'Gamle drømmer teller med når appen leter etter drømmetegn. Datoen kan mangle.'), err.map(x => h('p', { class: 'notice' }, x)),
        h('section', { class: 'block' }, h('h3', null, read ? 'Se over teksten' : 'Lim inn alt på én gang'), h('p', { class: 'muted' }, read ? 'Dette er lest fra bildene. Håndskrift kan bli feil, særlig navn og datoer. Rett det du ser. [uleselig] betyr at ordet ikke lot seg lese.' : 'Fra Notater, Word eller en annen app. Appen finner datoene, og du ser resultatet før noe lagres.'), h('div', { class: 'field' }, area, go)),
        h('section', { class: 'block rows' }, linkRow('journal', 'Velg filer', 'Word, tekst, Markdown, CSV eller JSON', () => pick.click()), linkRow('edit', 'Skriv inn én og én', 'Husker du ikke datoen, er det greit', () => { close(); openComposer({ old: true }); }),
          h('details', { class: 'paper' }, h('summary', { class: 'set-row' }, icon('today', 22), h('span', { class: 'grow' }, h('b', null, 'Journalen er på papir'), h('small', null, 'Ta bilder av sidene, så leses de for deg')), icon('down', 18)), h('div', { class: 'paper-in' }, h('p', { class: 'muted' }, 'Ta bildene i Kamera først, én side per bilde, i godt lys og i riktig rekkefølge. Velg så alle samlet her.'), h('button', { class: 'btn primary wide', onclick: () => (canRead ? shots.click() : openAi()) }, canRead ? 'Velg bilder av sidene' : 'Slå på KI for å lese bilder')), h('details', { class: 'tbl' }, h('summary', null, 'Bruk ChatGPT eller Claude-appen i stedet'), h('ol', { class: 'steps' }, h('li', null, h('p', null, 'Kopier instruksjonen.'), h('button', { class: 'btn soft', onclick: async () => toast((await copy(transcribePrompt)) ? 'Kopiert' : 'Klarte ikke å kopiere') }, 'Kopier')), h('li', null, h('p', null, 'Lim den inn i Claude eller ChatGPT sammen med bilder av sidene. Bildene sendes da til den appen.')), h('li', null, h('p', null, 'Kopier svaret, og lim det inn øverst her.')))))), pick, shots,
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
  }, { tall: true, onClose: () => stop?.abort() });
}
