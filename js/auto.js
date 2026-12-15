// KI-retting og analyse av nye drømmer. Er du uten nett, eller lukker appen, tas de neste gang appen åpnes.
import * as S from './store.js';
import { st } from './store.js';
import { clock, plural } from './util.js';
import { readDream, analyzeJournal, weeklyDue, LIMITS } from './deep.js';
import { toast } from './ui.js';

export const typed = d => !d.importId; // Importerte tekster rettes aldri, bare det du selv har skrevet her
export const wantsFix = d => st.settings.ai.fix !== false && typed(d) && !d.noFix;
const inText = (title, text) => { const low = text.toLowerCase(); return (title.toLowerCase().match(/\p{L}{4,}/gu) || []).every(w => low.includes(w.slice(0, 4))); };
/** @returns antall drømmer som fikk rettet tekst */
export async function applyAi(res, model) {
  let fixed = 0;
  for (const r of res) {
    const d = r.dream; d.ai = { at: clock.now().toISOString(), model, signs: r.signs, reading: r.reading || d.ai?.reading || null };
    if (r.fixed && wantsFix(d) && d.text === r.sent && r.fixed !== d.text) { d.original ??= d.text; d.text = r.fixed; fixed++; for (const m of d.signs) if (m.q && !d.text.toLowerCase().includes(m.q.toLowerCase())) m.q = ''; }
    if (d.titleAuto && r.title && inText(r.title, d.text)) { d.title = r.title; d.titleAuto = false; }
  }
  if (res.length) await S.saveDreams(res.map(r => r.dream)); return fixed;
}
let busy = false, stopped = false;
const see = fn => ({ action: 'Se', onAction: fn });
export async function autoRun() {
  const s = st.settings.ai; if (busy || stopped || !s.enabled || !s.auto || !s.since || !navigator.onLine || document.querySelector('.write')) return;
  const todo = S.sorted().filter(d => typed(d) && d.source !== 'historical' && !d.ai && !d.draft && !d.stub && d.text.length >= 12 && d.createdAt >= s.since).reverse(), week = weeklyDue(); if (!todo.length && !week) return;
  busy = true; let fixed = 0, last = null;
  try {
    const key = await S.getSecret(); if (!key) return;
    for (const d of todo) { fixed += await applyAi((await readDream({ key, model: s.model, dream: d, fix: wantsFix })).res, s.model); last = d; }
    if (last) toast((todo.length === 1 ? 'Drømmen er analysert' : `${todo.length} drømmer er analysert`) + (fixed ? ', og skrivefeil er rettet' : ''), see(async () => (await import('./views/dream.js')).openDream(last)));
    if (week && !document.querySelector('.write')) { const a = await analyzeJournal({ key, model: s.model, limit: LIMITS.auto }); if (!last) toast('Ukens analyse er klar', see(async () => (await import('./views/analysis.js')).openAnalysis(a))); }
  } catch (e) { if (navigator.onLine) { stopped = true; toast('KI-analysen gikk ikke: ' + e.message); } } finally { busy = false; }
}
let t; const soon = ms => { clearTimeout(t); t = setTimeout(autoRun, ms); };
addEventListener('dream-saved', () => soon(900)); addEventListener('compose-closed', () => soon(900)); addEventListener('online', () => soon(500));
document.addEventListener('visibilitychange', () => { if (!document.hidden) { stopped = false; soon(1500); } });
export const start = () => soon(1800);
