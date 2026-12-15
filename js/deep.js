// Dype analyser: én drøm i lys av de andre, hele journalen, og spørsmål til den.
// Tolkninger er alltid merket som muligheter, og hvert poeng må ha et ordrett sitat fra en ekte drøm. Uten sitat forsvinner det.
import { SYSTEM, SCHEMA, MODELS, callClaude, verify, flat, readJson } from './ai.js';
import { CATS, STOP } from './lexicon.js';
import * as S from './store.js';
import { st } from './store.js';
import { ranking, combos, labelOf, totals } from './insights.js';
import { clock, today, diffDays, num } from './util.js';

const TONE = `Slik skriver du:
- Norsk bokmål, «du»-form, varmt og konkret, uten mystikk og uten faguttrykk.
- Bygg på følelsene, relasjonene, situasjonen og det som går igjen hos akkurat denne personen. Ikke bruk drømmeleksikon («vann betyr følelser»).
- Er en setning sann for hvem som helst, dropp den. Si heller én skarp ting enn tre runde.
- Tolkninger er muligheter: «kan», «kanskje», «det ligner på». Ingen kan vite sikkert hva en drøm betyr.
- Skill mellom det som står i drømmene, og det du tenker om det.
- Ikke still diagnoser, og ikke gi råd om medisin. Skriver personen om å ville skade seg selv i våken tilstand, si rolig at det er verdt å snakke med noen, for eksempel Mental Helse på 116 123.
- Alle sitater er ordrette kopier, høyst 15 ord. Finner du ikke et ordrett sitat, utelat poenget.`;
const obj = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties }), str = { type: 'string' }, arr = items => ({ type: 'array', items });
const EVID = arr(obj({ dream: str, quote: str }));

const READ = `${SYSTEM}

Reglene over gjelder "dreams". I tillegg lager du "reading", en dypere lesning av drømmen d1. Der skal du tolke.
- core: én eller to setninger om hva drømmen egentlig kretser rundt.
- links: høyst 4 sammenhenger med "tidligere". Bare når noe konkret går igjen. dream er id-en, quote er ordrett fra den tidligere drømmen, text sier hva som binder dem sammen og hva som er annerledes nå.
- meanings: 2 eller 3 mulige betydninger som er tydelig forskjellige. title er 2–5 ord, text er 2–4 setninger, quote er fra d1.
- lucid: øyeblikket der personen kunne skjønt at det var en drøm. quote er fra d1, text sier hva det er lurt å legge merke til neste gang. Tomme strenger hvis det ikke finnes noe.
- question: ett åpent spørsmål som er verdt å tenke på i dag.

${TONE}`;
const READ_SCHEMA = obj({ ...SCHEMA.properties, reading: obj({ core: str, links: arr(obj({ dream: str, quote: str, text: str })), meanings: arr(obj({ title: str, text: str, quote: str })), lucid: obj({ quote: str, text: str }), question: str }) });

const BIG = `Du leser en hel privat drømmejournal og finner det eieren ikke ser selv. Hen trener på klardrømming.

Du får drømmene og ferdig utregnede tall. Bruk tallene som de står, ikke tell selv.
- overview: 3–5 setninger om hva drømmene dreier seg om i denne perioden.
- themes: 3–5 gjennomgående temaer. pattern er det som faktisk går igjen. meaning er hva det kan handle om. evidence er 2–4 sitater fra ulike drømmer.
- connections: høyst 3 sammenhenger mellom personer, steder, følelser eller hendelser som ikke er åpenbare. evidence som over.
- change: hva som har endret seg over tid. Tom streng hvis det er for lite å gå på.
- lucid: 1–3 tegn det lønner seg å trene på nå. sign er navnet, text er en konkret vane i hverdagen. Ingen nattlige oppvåkninger, mindre søvn eller endret medisin.
- questions: 2 spørsmål som er verdt å bære med seg.

${TONE}`;
const BIG_SCHEMA = obj({ overview: str, themes: arr(obj({ title: str, pattern: str, meaning: str, evidence: EVID })), connections: arr(obj({ title: str, text: str, evidence: EVID })), change: str, lucid: arr(obj({ sign: str, text: str })), questions: arr(str) });
const ASK = `Du svarer på spørsmål om en privat drømmejournal, bare ut fra drømmene du får. answer er 2–6 setninger. evidence er 1–4 sitater som støtter svaret. Finnes ikke svaret i drømmene, si det rett ut og la evidence være tom.

${TONE}`;
const ASK_SCHEMA = obj({ answer: str, evidence: EVID });

const words = d => new Set((d.text.toLowerCase().match(/\p{L}{4,}/gu) || []).filter(w => !STOP.has(w)).map(w => w.slice(0, 6)));
/** De tidligere drømmene som ligner mest: felles tegn teller mest, så felles uvanlige ord, pluss de to siste. */
export function related(d, n = 12) {
  const rest = S.sorted().filter(x => x !== d && !x.draft && x.text.length > 15), mine = words(d), keys = S.keysOf(d), df = new Map(), ws = new Map();
  for (const x of rest) { const w = words(x); ws.set(x, w); for (const k of w) if (mine.has(k)) df.set(k, (df.get(k) || 0) + 1); }
  const score = x => { let s = 0; for (const k of S.keysOf(x)) if (keys.has(k)) s += k[0] === 'p' ? 3 : 1; for (const k of ws.get(x)) if (mine.has(k)) s += Math.log(1 + rest.length / df.get(k)) / 2; return s; };
  const top = rest.map(x => [score(x), x]).filter(x => x[0] > 0.8).sort((a, b) => b[0] - a[0]).slice(0, n - 2).map(x => x[1]);
  return [...new Set([...top, ...rest.slice(0, 2)])];
}
const tags = d => [...S.keysOf(d)].filter(k => k[0] === 'p' || !st.signs.some(x => x.cat === k.slice(2))).map(labelOf);
const card = (d, id, max = 1e9) => ({ id, dato: d.nightDate || 'ukjent', følelse: d.feeling, livaktighet: d.vivid, klar: d.lucid, tegn: tags(d), text: d.text.length > max ? d.text.slice(0, max) + ' …' : d.text });

const holds = (d, q) => { const f = flat(String(q || '')); return f.length > 2 && (flat(d.text).includes(f) || (d.original && flat(d.original).includes(f))); };
const proof = (list, ids) => { const seen = new Set(); return (list || []).map(e => ({ id: ids.get(e.dream)?.id, quote: String(e.quote || '').trim(), d: ids.get(e.dream) })).filter(e => e.d && holds(e.d, e.quote) && !seen.has(e.id + e.quote) && seen.add(e.id + e.quote)).map(({ id, quote }) => ({ id, quote })); };
const txt = (x, n = 1200) => String(x || '').trim().slice(0, n);

export function readInput(dream, fix) { const ids = new Map(related(dream).map((d, i) => ['t' + (i + 1), d])); return { ids, sent: dream.text, content: JSON.stringify({ kjente_personlige_tegn: st.signs.map(x => x.name), dreams: [{ ...card(dream, 'd1'), rett: !!fix?.(dream) }], tidligere: [...ids].map(([id, d]) => card(d, id, 700)) }) }; }
export async function readDream({ key, model, dream, fix, signal }) { const i = readInput(dream, fix); return checkReading(await callClaude({ key, model, system: READ, content: i.content, schema: READ_SCHEMA, effort: 'medium', signal }), dream, i, fix); }
/** Samme kontroll enten svaret kommer fra API-et eller fra Claude på Mac-en. */
export function checkReading(j, dream, { ids, sent }, fix) {
  const v = verify(j, [dream], [sent], fix), r = v.res[0]; if (!r) throw new Error('Svaret kunne ikke leses. Prøv igjen.');
  const self = { text: sent + ' ' + r.fixed, original: dream.original }, g = j.reading || {};
  const links = (g.links || []).filter(l => ids.has(l.dream) && holds(ids.get(l.dream), l.quote)).slice(0, 4).map(l => ({ id: ids.get(l.dream).id, quote: txt(l.quote, 200), text: txt(l.text) }));
  const meanings = (g.meanings || []).filter(m => holds(self, m.quote)).slice(0, 3).map(m => ({ title: txt(m.title, 60), text: txt(m.text), quote: txt(m.quote, 200) }));
  r.reading = { core: txt(g.core, 500), links, meanings, lucid: holds(self, g.lucid?.quote) ? { quote: txt(g.lucid.quote, 200), text: txt(g.lucid.text, 500) } : null, question: txt(g.question, 300) };
  return v;
}

/** Nyeste drømmer først; er journalen stor, tas et jevnt utvalg av de eldre med. */
export function pickForBudget(limit) {
  const all = S.sorted().filter(d => !d.draft && d.text.length > 15), size = d => Math.min(d.text.length, 2500) + 120; let sum = all.reduce((n, d) => n + size(d), 0); if (sum <= limit) return all;
  const out = []; sum = 0; let i = 0; for (; i < all.length && sum < limit * 0.65; i++) { out.push(all[i]); sum += size(all[i]); }
  const rest = all.slice(i), avg = rest.reduce((n, d) => n + size(d), 0) / Math.max(1, rest.length), step = Math.max(1, rest.length / Math.max(1, (limit - sum) / avg)); for (let k = 0; k < rest.length && sum < limit; k += step) { const d = rest[Math.floor(k)]; out.push(d); sum += size(d); } return out;
}
const facts = () => { const t = totals(), top = ranking(S.live(), 'personal').slice(0, 12); return { drømmer: t.dreams, netter: t.nights, klardrømmer: t.lucid, tegn: top.map(r => ({ navn: r.label, drømmer: r.n, siste_60_dager: r.recent, følelse_snitt: r.feel == null ? null : +r.feel.toFixed(1) })), opptrer_sammen: combos().map(c => ({ tegn: [labelOf(c.a), labelOf(c.b)], drømmer: c.n })) }; };
export const LIMITS = { auto: 60000, full: 220000 };
export function journalInput(limit = LIMITS.full) { const ds = pickForBudget(limit), ids = new Map(ds.map((d, i) => ['d' + (i + 1), d])); return { ids, n: ds.length, content: JSON.stringify({ i_dag: today(), tall: facts(), dreams: [...ids].map(([id, d]) => card(d, id, 2500)) }) }; }
export function checkJournal(j, ids, n, model) {
  const ev = x => ({ ...x, evidence: proof(x.evidence, ids) });
  const a = { id: 'a' + Date.now().toString(36), at: clock.now().toISOString(), model, n, overview: txt(j.overview, 1500), themes: (j.themes || []).map(ev).filter(x => x.evidence.length).slice(0, 5).map(x => ({ title: txt(x.title, 80), pattern: txt(x.pattern), meaning: txt(x.meaning), evidence: x.evidence.slice(0, 4) })), connections: (j.connections || []).map(ev).filter(x => x.evidence.length).slice(0, 3).map(x => ({ title: txt(x.title, 80), text: txt(x.text), evidence: x.evidence.slice(0, 4) })), change: txt(j.change), lucid: (j.lucid || []).slice(0, 3).map(x => ({ sign: txt(x.sign, 60), text: txt(x.text, 500) })), questions: (j.questions || []).slice(0, 3).map(q => txt(q, 300)), seen: false };
  if (!a.overview && !a.themes.length) throw new Error('Analysen hadde ingen funn med gyldige sitater. Prøv igjen.'); return a;
}
export async function analyzeJournal({ key, model, limit, signal }) { const i = journalInput(limit), j = await callClaude({ key, model, system: BIG, content: i.content, schema: BIG_SCHEMA, effort: 'high', signal }), a = checkJournal(j, i.ids, i.n, model); await S.saveAnalysis(a); return a; }
export async function askJournal({ key, model, question, signal }) { const i = journalInput(LIMITS.full), j = await callClaude({ key, model, system: ASK, content: JSON.stringify({ spørsmål: question, ...JSON.parse(i.content) }), schema: ASK_SCHEMA, effort: 'medium', signal }); return { question, answer: txt(j.answer, 2500), evidence: proof(j.evidence, i.ids).slice(0, 4), n: i.n }; }

export function manualJournal() { const i = journalInput(90000); return { ids: i.ids, n: i.n, prompt: `${BIG}\n\nSvar bare med JSON i denne formen, uten annen tekst:\n{"overview":"…","themes":[{"title":"…","pattern":"…","meaning":"…","evidence":[{"dream":"d1","quote":"…"}]}],"connections":[{"title":"…","text":"…","evidence":[{"dream":"d1","quote":"…"}]}],"change":"…","lucid":[{"sign":"…","text":"…"}],"questions":["…"]}\n\n${i.content}` }; }
export async function finishManual(text, m) { const a = checkJournal(readJson(text), m.ids, m.n, 'manuell'); await S.saveAnalysis(a); return a; }

/** Anslag i dollar for ett kall. */
export const cost = (chars, outTokens, model) => { const m = MODELS[model]; return chars / 2.7 / 1e6 * m.in + outTokens / 1e6 * m.out; };
export const journalCost = (model, limit = LIMITS.full) => cost(journalInput(limit).content.length + 3500, 6000, model);
/** To drømmer om dagen og én analyse i uka. */
export const monthlyCost = model => 60 * cost(14000, 1800, model) + 4.3 * cost(LIMITS.auto, 6000, model);
export const weeklyDue = () => { const last = st.analyses[0], list = S.live().filter(d => !d.draft && d.text.length > 15); if (list.length < 5) return false; if (!last) return true; return diffDays(today(), last.at.slice(0, 10)) >= 7 && list.filter(d => d.createdAt > last.at).length >= 4; };
export { CATS, num };
export { READ, READ_SCHEMA, BIG, BIG_SCHEMA };
