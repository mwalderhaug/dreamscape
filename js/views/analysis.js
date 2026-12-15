import { h, icon, fmt, plural, num, clock, sentenceAt } from '../util.js';
import { sheet, toast, quote, confirmSheet, copy } from '../ui.js';
import * as S from '../store.js';
import { st } from '../store.js';
import { MODELS } from '../ai.js';
import { analyzeJournal, askJournal, journalCost, journalInput, manualJournal, finishManual } from '../deep.js';
import { openAi } from './settings.js';

const NOTE = 'Betydningene er ideer, ikke fakta. Du vet best hva som stemmer.';
const open = async id => { const d = S.byId(id); if (d) (await import('./dream.js')).openDream(d); };
const cite = (id, q) => { const d = S.byId(id); if (!d || d.deletedAt) return null; const i = d.text.toLowerCase().indexOf(q.toLowerCase()); return h('button', { class: 'example', onclick: () => open(id) }, i >= 0 ? quote(sentenceAt(d.text, i, q.length)) : h('blockquote', null, q), h('small', null, `${d.title} · ${fmt(d.nightDate, 'full')}`)); };

export function readingView(r) {
  return h('section', { class: 'deep' }, r.core && h('p', { class: 'core' }, r.core),
    r.meanings.length > 0 && h('div', null, h('h3', null, 'Hva den kan handle om'), r.meanings.map(m => h('div', { class: 'mean' }, h('b', null, m.title), h('p', null, m.text), h('small', null, `«${m.quote}»`)))),
    r.links.some(l => S.byId(l.id)) && h('div', null, h('h3', null, 'Henger sammen med'), r.links.map(l => S.byId(l.id) && h('div', { class: 'mean' }, h('p', null, l.text), cite(l.id, l.quote)))),
    r.lucid && h('div', { class: 'checkbox' }, h('small', null, 'Her kunne du skjønt at du drømte'), h('p', { class: 'ask' }, `«${r.lucid.quote}»`), h('p', null, r.lucid.text)),
    r.question && h('div', null, h('h3', null, 'Noe å tenke på'), h('p', { class: 'core small' }, r.question)), h('p', { class: 'fine' }, NOTE));
}
export function analysisBody(a) {
  return [h('p', { class: 'core' }, a.overview),
    ...a.themes.map(t => h('section', { class: 'theme' }, h('h2', null, t.title), h('p', null, t.pattern), h('p', { class: 'maybe' }, t.meaning), h('details', { class: 'tbl' }, h('summary', null, `Se ${plural(t.evidence.length, 'sitat', 'sitater')} fra drømmene`), t.evidence.map(e => cite(e.id, e.quote))))),
    a.connections.length > 0 && h('section', null, h('h2', null, 'Sammenhenger'), a.connections.map(t => h('div', { class: 'mean' }, h('b', null, t.title), h('p', null, t.text), h('details', { class: 'tbl' }, h('summary', null, 'Se sitater'), t.evidence.map(e => cite(e.id, e.quote)))))),
    a.change && h('section', null, h('h2', null, 'Det som endrer seg'), h('p', { class: 'lead' }, a.change)),
    a.lucid.length > 0 && h('section', null, h('h2', null, 'Tren på dette nå'), a.lucid.map(l => h('div', { class: 'mean' }, h('b', null, l.sign), h('p', null, l.text)))),
    a.questions.length > 0 && h('section', null, h('h2', null, 'Ta med deg'), a.questions.map(q => h('p', { class: 'core small' }, q))),
    h('p', { class: 'fine' }, `${NOTE} Bygger på ${plural(a.n, 'drøm', 'drømmer')}.`)].filter(Boolean);
}
export function openAnalysis(a) { if (!a.seen) { a.seen = true; S.saveAnalysis(a); } sheet(`Analyse ${fmt(a.at.slice(0, 10), 'full')}`, () => h('div', { class: 'stack deep-in' }, analysisBody(a)), { tall: true }); }

let running = false, asked = null, waiting = '';
/** Fanen Analyse i Innsikt. */
export function analysisTab(draw) {
  const ai = st.settings.ai, last = st.analyses[0], n = S.live().filter(d => !d.draft && d.text.length > 15).length;
  if (last && !last.seen) { last.seen = true; S.saveAnalysis(last, true); }
  if (n < 3) return [h('div', { class: 'empty' }, h('h3', null, 'Analysen venter på drømmene dine'), h('p', null, `Den trenger minst 3. Du har ${n}. Gamle drømmer teller også.`), h('button', { class: 'btn soft', onclick: async () => (await import('./import.js')).openImport() }, 'Legg inn gamle drømmer'))];
  const run = async () => { const key = await S.getSecret(); if (!key) return openAi(); running = true; draw(); try { await analyzeJournal({ key, model: ai.model }); toast('Analysen er klar'); } catch (e) { toast(e.message); } running = false; draw(); };
  const start = () => confirmSheet('Analysere hele journalen?', `${plural(journalInput().n, 'drøm', 'drømmer')} sendes til Anthropic. Anslått pris er rundt ${num(Math.max(0.01, journalCost(ai.model)), 2)} dollar. Det tar gjerne et minutt eller to, med appen åpen.`, 'Analyser', run);
  const box = h('textarea', { class: 'input', rows: 2, placeholder: 'Hvorfor drømmer jeg så mye om skolen?', 'aria-label': 'Spør drømmene dine', autocorrect: 'on', lang: 'nb' });
  const ask = async () => { const q = box.value.trim(); if (!q || waiting) return; const key = await S.getSecret(); if (!key) return openAi(); waiting = q; draw(); try { asked = await askJournal({ key, model: ai.model, question: q }); } catch (e) { toast(e.message); } waiting = ''; draw(); };
  if (!ai.enabled) return [h('section', { class: 'card fill' }, h('h2', null, 'La KI lete for deg'), h('p', null, 'Den finner temaer, sammenhenger og mulige betydninger på tvers av drømmene, og sier hvilke tegn du bør trene på.'), h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: openAi }, 'Slå på KI')), h('button', { class: 'link', onclick: () => manual(draw) }, 'Bruk ChatGPT eller Claude-appen i stedet')), ...(last ? analysisBody(last) : [])];
  return [running && h('p', { class: 'working', role: 'status' }, h('i'), 'Leser hele journalen. Hold appen åpen.'),
    ...(last ? [h('div', { class: 'sec-head' }, h('small', null, fmt(last.at.slice(0, 10), 'full')), !running && h('button', { class: 'link', onclick: start }, 'Lag en ny')), ...analysisBody(last)] : [!running && h('section', { class: 'card fill' }, h('h2', null, 'Finn det du ikke ser selv'), h('p', null, 'Temaer, sammenhenger og mulige betydninger på tvers av alt du har skrevet.'), h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: start }, 'Analyser journalen')))]),
    h('section', null, h('h2', null, 'Spør drømmene dine'), waiting ? h('p', { class: 'working', role: 'status' }, h('i'), `Leter etter svar på «${waiting}»`) : h('div', { class: 'field' }, box, h('button', { class: 'btn soft wide', onclick: ask }, 'Spør')), asked && !waiting && h('div', { class: 'mean' }, h('b', null, asked.question), h('p', null, asked.answer), asked.evidence.map(e => cite(e.id, e.quote)))),
    st.analyses.length > 1 && h('section', null, h('h2', null, 'Tidligere analyser'), h('div', { class: 'rows' }, st.analyses.slice(1, 13).map(a => h('button', { class: 'set-row', onclick: () => openAnalysis(a) }, h('span', { class: 'grow' }, h('b', null, fmt(a.at.slice(0, 10), 'full')), h('small', null, a.themes.map(t => t.title).slice(0, 3).join(', '))), icon('next', 18)))))].filter(Boolean);
}
function manual(draw) {
  const m = manualJournal(), area = h('textarea', { class: 'input', rows: 5, placeholder: 'Lim inn svaret her', 'aria-label': 'Svar fra KI-appen' });
  sheet('Analyse uten nøkkel', ({ close }) => h('ol', { class: 'steps' }, h('li', null, h('p', null, `Kopier ${plural(m.n, 'drøm', 'drømmer')} med instruksjon.`), h('button', { class: 'btn soft', onclick: async () => toast((await copy(m.prompt)) ? 'Kopiert. Lim det inn i KI-appen.' : 'Klarte ikke å kopiere') }, 'Kopier')), h('li', null, h('p', null, 'Lim det inn i KI-appen, og kopier hele svaret. Drømmene sendes da til den appen.')), h('li', null, h('p', null, 'Lim svaret inn her.'), area, h('button', { class: 'btn primary', onclick: async () => { try { await finishManual(area.value, m); close(); draw(); toast('Analysen er klar'); } catch (e) { toast(e.message); } } }, 'Vis analysen'))), { tall: true });
}
export { MODELS, clock };
