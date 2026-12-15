// Bro til Claude på Mac-en gjennom en mappe i iCloud Drive. Krever ingen nøkkel. Søvn og medisin er aldri med.
import * as S from './store.js';
import { st } from './store.js';
import { h, clock, today, plural } from './util.js';
import { shareFile, toast } from './ui.js';
import { applyAi } from './auto.js';

export const macPayload = () => ({ app: 'dreamscape', kind: 'to-mac', version: 1, exportedAt: clock.now().toISOString(), dreams: S.live().filter(d => !d.draft).map(({ hash, ...d }) => d), signs: st.signs, analyses: st.analyses, settings: { ignored: st.settings.ignored } });
export async function sendToMac() {
  const hm = clock.now().toTimeString().slice(0, 5).replace(':', ''), ok = await shareFile(`dreamscape-${today()}-${hm}.json`, 'application/json', JSON.stringify(macPayload())); if (!ok) return;
  await S.set({ mac: { ...st.settings.mac, on: true, sent: clock.now().toISOString() } }); toast('Legg filen i iCloud Drive, i mappen Dreamscape.');
}
export async function applyMac(j) {
  if (j?.app !== 'dreamscape' || j.kind !== 'analysis') throw new Error('Dette er ikke en analyse fra Mac-en. Velg filen «Analyse til Dreamscape».');
  const res = (j.results || []).map(r => ({ ...r, dream: S.byId(r.id) })).filter(r => r.dream && !r.dream.deletedAt), fixed = await applyAi(res, 'mac'); let news = null;
  for (const a of j.analyses || []) if (!st.analyses.some(x => x.id === a.id)) { news = { ...a, seen: false }; await S.saveAnalysis(news); }
  await S.set({ mac: { ...st.settings.mac, on: true, got: clock.now().toISOString() } }); return { res, fixed, news };
}
export function fetchFromMac() {
  const inp = h('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-label': 'Analysefil fra Mac-en', onchange: async () => { const f = inp.files[0]; inp.remove(); if (!f) return; try {
    const { res, fixed, news } = await applyMac(JSON.parse(await f.text())), last = res[0]?.dream; toast(res.length ? `${plural(res.length, 'drøm', 'drømmer')} er analysert${fixed ? ', og skrivefeil er rettet' : ''}` : news ? 'Ukens analyse er klar' : 'Ingenting nytt i filen', last || news ? { action: 'Se', onAction: async () => (last ? (await import('./views/dream.js')).openDream(last) : (await import('./views/analysis.js')).openAnalysis(news)) } : {});
  } catch (e) { toast(e instanceof SyntaxError ? 'Klarte ikke å lese filen.' : e.message); } } }); document.body.append(inp); inp.click();
}
/** Hva som er neste steg i runden: 'send', 'fetch' eller ingenting. */
export function macStep() { const m = st.settings.mac; if (!m.on) return null; const fresh = S.live().some(d => !d.draft && !d.stub && !d.ai?.reading && d.source !== 'historical' && d.createdAt > (m.sent || '')); return fresh ? 'send' : m.sent && m.sent > (m.got || '') ? 'fetch' : null; }
