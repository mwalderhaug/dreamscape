// Valgfri KI-analyse. Av som standard. Kaller Claude direkte fra telefonen med din egen nøkkel,
// eller gir deg en tekst du kan lime inn i en KI-app du allerede bruker.
import { CATS, CAT_KEYS } from './lexicon.js';

export const MODELS = {
  'claude-opus-5-5': { name: 'Claude Opus 5.5', note: 'Grundigst', in: 4, out: 20, fallback: true },
  'claude-haiku-5-5': { name: 'Claude Haiku 5.5', note: 'Billigst', in: 0.1, out: 0.5, fallback: false },
};
const SYSTEM = `Du finner drømmetegn i en privat drømmejournal, som trening i klardrømming.

Et drømmetegn er noe i selve teksten som kan avsløre at man drømmer. Kategoriene:
${CAT_KEYS.map(k => `- ${k}: ${CATS[k].name}. ${CATS[k].hint}.`).join('\n')}

Regler:
- Ta bare med det som står uttrykkelig i teksten. Ikke tolk, ikke gjett hva drømmen betyr, ikke legg til noe.
- "quote" skal være en ordrett kopi fra drømmeteksten, høyst 12 ord. Finner du ikke et slikt sitat, utelat tegnet.
- "name" er kort: navnet på personen, stedet eller situasjonen (for eksempel «Emma», «Skolen», «Blir jaget»). Bruk kategoriens navn når det ikke finnes noe mer konkret.
- Høyst 8 tegn per drøm. Ingen tegn er et gyldig svar.
- "title" er 2–6 ord, satt sammen av ord fra drømmen, på samme språk som drømmen.`;

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['dreams'],
  properties: { dreams: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'title', 'signs'], properties: {
    id: { type: 'string' }, title: { type: 'string' },
    signs: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['category', 'name', 'quote'], properties: { category: { type: 'string', enum: CAT_KEYS }, name: { type: 'string' }, quote: { type: 'string' } } } },
  } } } },
};
const payload = (dreams, known) => JSON.stringify({ kjente_personlige_tegn: known, dreams: dreams.map((d, i) => ({ id: 'd' + (i + 1), text: d.text })) });

const flat = t => t.toLowerCase().replace(/[\s«»"“”'’]+/g, ' ').trim();
/** Forkaster alt KI-en ikke kan belegge med et ordrett sitat fra drømmen. */
export function verify(json, dreams) {
  let dropped = 0; const res = [];
  for (const r of Array.isArray(json?.dreams) ? json.dreams : []) {
    const d = dreams[Number(String(r.id).replace(/\D/g, '')) - 1]; if (!d) { dropped++; continue; }
    const body = flat(d.text), signs = [];
    for (const g of Array.isArray(r.signs) ? r.signs : []) {
      const q = String(g?.quote || '').trim();
      if (!CATS[g?.category] || q.length < 2 || !body.includes(flat(q))) { dropped++; continue; }
      signs.push({ cat: g.category, name: String(g.name || CATS[g.category].name).trim().slice(0, 40), q });
    }
    res.push({ dream: d, title: String(r.title || '').trim().slice(0, 60), signs: signs.slice(0, 8) });
  }
  return { res, dropped };
}

export async function analyzeWithClaude({ key, model, dreams, known = [], signal }) {
  const { default: Anthropic } = await import('../vendor/anthropic.js');
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, timeout: 120000 }), m = MODELS[model] || MODELS['claude-opus-5-5'];
  const req = { model, max_tokens: 16000, system: SYSTEM, messages: [{ role: 'user', content: payload(dreams, known) }], output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } } };
  let msg;
  try {
    msg = m.fallback ? await client.beta.messages.create({ ...req, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }, { signal }) : await client.messages.create(req, { signal });
  } catch (e) {
    if (e instanceof Anthropic.APIUserAbortError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new Error('Nøkkelen ble ikke godtatt. Sjekk at den er limt inn riktig.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new Error('Nøkkelen har ikke tilgang til denne modellen.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('For mange forespørsler akkurat nå. Prøv igjen om litt.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Fikk ikke kontakt. Er du på nett?');
    if (e instanceof Anthropic.APIError) throw new Error(/credit/i.test(e.message) ? 'Kontoen hos Anthropic er tom for kreditt.' : `Anthropic svarte med en feil (${e.status}).`);
    throw e;
  }
  if (msg.stop_reason === 'refusal') throw new Error('KI-en ville ikke behandle denne teksten. Ordtreffene virker som før.');
  if (msg.stop_reason === 'max_tokens') throw new Error('Svaret ble for langt. Prøv med færre drømmer om gangen.');
  const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
  return verify(JSON.parse(text), dreams);
}
/** Grovt anslag i dollar. */
export const estimate = (dreams, model) => { const m = MODELS[model], chars = dreams.reduce((n, d) => n + d.text.length, 0); return (chars / 2.7 + Math.ceil(dreams.length / 6) * 900) / 1e6 * m.in + dreams.length * 350 / 1e6 * m.out; };

export const manualPrompt = (dreams, known = []) => `${SYSTEM}\n\nSvar bare med JSON i denne formen, uten annen tekst:\n{"dreams":[{"id":"d1","title":"…","signs":[{"category":"…","name":"…","quote":"…"}]}]}\n\nDrømmene:\n${payload(dreams, known)}`;
export function parseManual(text, dreams) {
  const a = text.indexOf('{'), b = text.lastIndexOf('}'); if (a < 0 || b <= a) throw new Error('Fant ikke noe svar å lese. Kopier hele svaret fra KI-appen.');
  let j; try { j = JSON.parse(text.slice(a, b + 1).replace(/[“”]/g, '"')); } catch { try { j = JSON.parse(text.slice(a, b + 1)); } catch { throw new Error('Svaret er ikke fullstendig. Kopier hele svaret på nytt.'); } }
  return verify(j, dreams);
}
