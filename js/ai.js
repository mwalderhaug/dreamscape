// Valgfri KI-analyse. Av som standard. Kaller Claude direkte fra telefonen med din egen nøkkel,
// eller gir deg en tekst du kan lime inn i en KI-app du allerede bruker.
import { CATS, CAT_KEYS } from './lexicon.js';
import { sameStory } from './tidy.js';

export const MODELS = {
  'claude-opus-5-5': { name: 'Claude Opus 5.5', note: 'Grundigst', in: 4, out: 20, fallback: true },
  'claude-haiku-5-5': { name: 'Claude Haiku 5.5', note: 'Billigst', in: 0.1, out: 0.5, fallback: false },
};
export const SYSTEM = `Du finner drømmetegn i en privat drømmejournal, som trening i klardrømming.

Et drømmetegn er noe i selve teksten som kan avsløre at man drømmer. Kategoriene:
${CAT_KEYS.map(k => `- ${k}: ${CATS[k].name}. ${CATS[k].hint}.`).join('\n')}

Regler:
- Ta bare med det som står uttrykkelig i teksten. Ikke tolk, ikke gjett hva drømmen betyr, ikke legg til noe.
- "quote" skal være en ordrett kopi fra drømmeteksten, høyst 12 ord. Finner du ikke et slikt sitat, utelat tegnet.
- "name" er kort: navnet på personen, stedet eller situasjonen (for eksempel «Emma», «Skolen», «Blir jaget»). Bruk kategoriens navn når det ikke finnes noe mer konkret.
- Høyst 8 tegn per drøm. Ingen tegn er et gyldig svar.
- "title" er 2–6 ord, satt sammen av ord fra drømmen, på samme språk som drømmen.
- "corrected": har drømmen "rett": true, skriver du hele teksten på nytt med skrivefeil, tegnsetting, store bokstaver og orddeling rettet. Den er skrevet av en som nettopp har våknet. Behold ordvalg, rekkefølge, målform, dialekt og ufullstendige setninger. Drømmer er ulogiske, så noe som virker feil i innholdet kan være riktig. Er du i tvil om hvilket ord som var ment, la det stå. Ikke legg til, fjern eller skriv om noe. Ellers er "corrected" en tom streng.
- "quote" hentes fra den rettede teksten når du har rettet den.`;

export const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['dreams'],
  properties: { dreams: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'title', 'corrected', 'signs'], properties: {
    id: { type: 'string' }, title: { type: 'string' }, corrected: { type: 'string' },
    signs: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['category', 'name', 'quote'], properties: { category: { type: 'string', enum: CAT_KEYS }, name: { type: 'string' }, quote: { type: 'string' } } } },
  } } } },
};
const payload = (dreams, known, fix) => JSON.stringify({ kjente_personlige_tegn: known, dreams: dreams.map((d, i) => ({ id: 'd' + (i + 1), rett: !!fix?.(d), text: d.text })) });
/** Høyst seks drømmer om gangen, færre når de er lange. */
export function batches(dreams) { const out = []; let cur = [], size = 0; for (const d of dreams) { if (cur.length && (cur.length === 6 || size + d.text.length > 12000)) { out.push(cur); cur = []; size = 0; } cur.push(d); size += d.text.length; } if (cur.length) out.push(cur); return out; }

export const flat = t => t.toLowerCase().replace(/[\s«»"“”'’]+/g, ' ').trim();
/** Forkaster alt KI-en ikke kan belegge med et ordrett sitat fra drømmen. */
export function verify(json, dreams, sent = dreams.map(d => d.text), fix = null) {
  let dropped = 0, refused = 0; const res = [];
  for (const r of Array.isArray(json?.dreams) ? json.dreams : []) {
    const d = dreams[Number(String(r.id).replace(/\D/g, '')) - 1]; if (!d) { dropped++; continue; }
    const was = sent[dreams.indexOf(d)], cand = String(r.corrected || '').trim(), fixed = fix?.(d) && cand && sameStory(was, cand) ? cand : ''; if (fix?.(d) && cand && !fixed) refused++;
    const body = flat(was) + ' \n ' + flat(fixed), signs = [];
    for (const g of Array.isArray(r.signs) ? r.signs : []) {
      const q = String(g?.quote || '').trim();
      if (!CATS[g?.category] || q.length < 2 || !body.includes(flat(q))) { dropped++; continue; }
      signs.push({ cat: g.category, name: String(g.name || CATS[g.category].name).trim().slice(0, 40), q });
    }
    res.push({ dream: d, sent: was, fixed, title: String(r.title || '').trim().slice(0, 60), signs: signs.slice(0, 8) });
  }
  return { res, dropped, refused };
}

/** Ett kall til Claude med fast svarform. Feil oversettes til noe man kan gjøre noe med. */
export async function callClaude({ key, model, system, content, schema, effort = 'low', signal }) {
  const { default: Anthropic } = await import('../vendor/anthropic.js');
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, timeout: 300000 }), m = MODELS[model] || MODELS['claude-opus-5-5'];
  const req = { model, max_tokens: 16000, system, messages: [{ role: 'user', content }], output_config: { effort, format: { type: 'json_schema', schema } } };
  let msg;
  try {
    msg = m.fallback ? await client.beta.messages.create({ ...req, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }, { signal }) : await client.messages.create(req, { signal });
  } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new Error('Nøkkelen ble ikke godtatt. Sjekk at den er limt inn riktig.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('Nøkkelen har ikke tilgang til denne modellen.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('For mange forespørsler akkurat nå. Prøv igjen om litt.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Mistet kontakten underveis. Prøv igjen med appen åpen.');
    if (e instanceof Anthropic.APIError) throw new Error(/credit/i.test(e.message) ? 'Kontoen hos Anthropic er tom for kreditt. Fyll på under Billing på platform.claude.com.' : `Anthropic svarte med en feil (${e.status}).`);
    throw e;
  }
  if (msg.stop_reason === 'refusal') throw new Error('KI-en ville ikke behandle denne teksten. Resten av appen virker som før.');
  if (msg.stop_reason === 'max_tokens') throw new Error('Svaret ble for langt. Prøv med færre drømmer om gangen.');
  return JSON.parse(msg.content.filter(b => b.type === 'text').map(b => b.text).join(''));
}
export async function analyzeWithClaude({ key, model, dreams, known = [], fix = null, signal }) {
  const sent = dreams.map(d => d.text);
  return verify(await callClaude({ key, model, system: SYSTEM, content: payload(dreams, known, fix), schema: SCHEMA, signal }), dreams, sent, fix);
}
/** Grovt anslag i dollar. */
export const estimate = (dreams, model) => { const m = MODELS[model], chars = dreams.reduce((n, d) => n + d.text.length, 0); return (chars / 2.7 + Math.ceil(dreams.length / 6) * 900) / 1e6 * m.in + (dreams.length * 350 + chars / 2.7) / 1e6 * m.out; };

export const manualPrompt = (dreams, known = [], fix = null) => `${SYSTEM}\n\nSvar bare med JSON i denne formen, uten annen tekst:\n{"dreams":[{"id":"d1","title":"…","corrected":"","signs":[{"category":"…","name":"…","quote":"…"}]}]}\n\nDrømmene:\n${payload(dreams, known, fix)}`;
export function readJson(text) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}'); if (a < 0 || b <= a) throw new Error('Fant ikke noe svar å lese. Kopier hele svaret fra KI-appen.');
  let j; try { j = JSON.parse(text.slice(a, b + 1).replace(/[“”]/g, '"')); } catch { try { j = JSON.parse(text.slice(a, b + 1)); } catch { throw new Error('Svaret er ikke fullstendig. Kopier hele svaret på nytt.'); } }
  return j;
}
export const parseManual = (text, dreams, fix = null) => verify(readJson(text), dreams, undefined, fix);

/** Til papirjournaler: en KI-app skriver av bildene, og svaret limes inn i importen. */
export const transcribePrompt = `Skriv av drømmejournalen på bildene ordrett, på samme språk. Ikke rett, ikke tolk og ikke legg til noe. Skriv [uleselig] der du ikke kan lese.

Bruk dette formatet:
12. mars 2024
Drøm 1:
teksten i drømmen
Drøm 2:
teksten i drømmen

Datoen står alene på en linje, med årstall hvis det finnes. Mangler drømmen dato, skriver du «Uten dato» på den linjen. Svar bare med teksten.`;
