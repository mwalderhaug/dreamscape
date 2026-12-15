// Alt i minnet + IndexedDB under. Skjermene leser herfra og skriver via funksjonene her.
import * as db from './db.js';
import { uid, today, clock, debounce } from './util.js';
import { analyze, collectNames, findSign, makeTitle } from './analyze.js';
import { CATS } from './lexicon.js';

export const DEFAULTS = {
  night: 'auto', sleepLog: false, regime: [], ignored: [], rejectedGroups: [],
  ai: { enabled: false, model: 'claude-opus-5-5', auto: false, fix: true, since: null },
  goal: null, mac: { on: false, sent: null, got: null }, reminders: ['10:00', '14:00', '18:00'], lastBackup: null, hintSeen: {}, dictation: true, tidy: true,
};
export const st = { dreams: [], nights: new Map(), signs: [], practice: [], imports: [], analyses: [], settings: structuredClone(DEFAULTS), names: new Set(), demo: false };

const subs = new Set();
export const subscribe = fn => { subs.add(fn); return () => subs.delete(fn); };
let queued = false;
export function emit() { if (queued) return; queued = true; queueMicrotask(() => { queued = false; subs.forEach(f => f()); }); }

let onError = e => console.error(e);
export const setErrorHandler = fn => { onError = fn; };
const guard = p => p.catch(e => { onError(e); throw e; });

const MIRROR = () => (st.demo ? 'ds.demo.mirror' : 'ds.mirror');

export async function load({ demo = false } = {}) {
  st.demo = demo;
  await db.open(demo ? 'dreamscape-demo' : 'dreamscape');
  const [dreams, nights, signs, practice, imports, kv] = await Promise.all(['dreams', 'nights', 'signs', 'practice', 'imports', 'kv'].map(db.all));
  Object.assign(st, { dreams, signs, practice, imports, nights: new Map(nights.map(n => [n.date, n])) });
  st.analyses = kv.find(x => x.key === 'analyses')?.value || [];
  const saved = kv.find(x => x.key === 'settings')?.value || {};
  st.settings = { ...structuredClone(DEFAULTS), ...saved, mac: { ...DEFAULTS.mac, ...saved.mac }, ai: { ...DEFAULTS.ai, ...saved.ai } };
  // Speilet i localStorage skrives for hvert tastetrykk. Er det nyere enn databasen, ble appen drept midt i skrivingen.
  try {
    const m = JSON.parse(localStorage.getItem(MIRROR()) || 'null');
    if (m?.id && (m.text || '').trim()) {
      const cur = st.dreams.find(d => d.id === m.id);
      if (!cur || (m.updatedAt > cur.updatedAt && !cur.deletedAt)) { const d = { ...cur, ...m }; if (cur) Object.assign(cur, d); else st.dreams.push(d); await db.put('dreams', d); }
    }
    localStorage.removeItem(MIRROR());
  } catch { /* speilet er bare en reserve */ }
  refreshNames();
}
export function refreshNames() { st.names = collectNames(st.dreams.filter(d => !d.deletedAt)); }

// ---- Drømmer
export const live = () => st.dreams.filter(d => !d.deletedAt);
export const byId = id => st.dreams.find(d => d.id === id);
export const sortKey = d => (d.nightDate || '0000') + '|' + (d.recordedAt || '') + '|' + String(d.order || 0).padStart(3, '0');
export const sorted = (list = live()) => [...list].sort((a, b) => (sortKey(a) < sortKey(b) ? 1 : -1));
export const ofNight = key => live().filter(d => d.nightDate === key).sort((a, b) => (a.order || 0) - (b.order || 0));

export function newDream(over = {}) {
  const now = clock.now().toISOString(), nightDate = 'nightDate' in over ? over.nightDate : today();
  const order = Math.max(0, ...ofNight(nightDate).map(d => d.order || 0)) + 1;
  return { id: uid(), nightDate, recordedAt: now, order, text: '', title: '', titleAuto: true, vivid: null, feeling: null, lucid: null,
    recall: null, intensity: null, after: [], nightmare: null, signs: [], source: 'new', importId: null, original: null, stub: false, draft: true, deletedAt: null, createdAt: now, updatedAt: now, ...over };
}
export function mirror(d) { try { localStorage.setItem(MIRROR(), JSON.stringify({ ...d, updatedAt: clock.now().toISOString() })); } catch { /* fullt lager: databasen tar over */ } }
export const clearMirror = () => { try { localStorage.removeItem(MIRROR()); } catch { /* ingen fare */ } };

export async function saveDream(d, { quiet = false } = {}) {
  d.updatedAt = clock.now().toISOString();
  if (d.titleAuto) d.title = d.text.trim() ? makeTitle(d.text) : '';
  if (!st.dreams.includes(d)) st.dreams.push(d);
  await guard(db.put('dreams', d));
  if (!quiet) { refreshNames(); emit(); }
}
export async function saveDreams(list) {
  const now = clock.now().toISOString(), have = new Set(st.dreams);
  for (const d of list) { d.updatedAt = now; if (d.titleAuto) d.title = makeTitle(d.text); if (!have.has(d)) st.dreams.push(d); }
  await guard(db.bulk('dreams', list)); refreshNames(); emit();
}
/** Tilbake til teksten slik den ble skrevet. Den rettes ikke igjen. */
export async function useOriginal(d) { d.text = d.original; d.noFix = true; if (!d.importId) d.original = null; await saveDream(d); }
export async function dropDream(d) { st.dreams = st.dreams.filter(x => x !== d); await guard(db.del('dreams', d.id)); emit(); }
export async function trash(d) { d.deletedAt = clock.now().toISOString(); await saveDream(d); }
export async function restore(d) { d.deletedAt = null; await saveDream(d); }

// ---- Netter
export const night = key => st.nights.get(key) || { date: key, recall: null, sleepHours: null, sleepQuality: null, meds: {}, note: '' };
export async function saveNight(n) { n.updatedAt = clock.now().toISOString(); st.nights.set(n.date, n); await guard(db.put('nights', n)); emit(); }

// ---- Innstillinger
export async function set(patch) { Object.assign(st.settings, patch); await guard(db.put('kv', { key: 'settings', value: st.settings })); emit(); }
export async function saveAnalysis(a, quiet = false) { if (!st.analyses.some(x => x.id === a.id)) st.analyses = [a, ...st.analyses].slice(0, 40); await guard(db.put('kv', { key: 'analyses', value: st.analyses })); if (!quiet) emit(); }
export const getSecret = async () => (await db.get('kv', 'aiKey'))?.value || '';
export const setSecret = v => (v ? db.put('kv', { key: 'aiKey', value: v }) : db.del('kv', 'aiKey'));

// ---- Drømmetegn. Nøkkel 'c:<kategori>' eller 'p:<id>'. state: 'yes' | 'no'.
export const signById = id => st.signs.find(x => x.id === id);
export const ctx = () => ({ signs: st.signs, ignored: st.settings.ignored, names: st.names });
export const mark = (d, key) => d.signs.find(x => x.k === key);
export function setMark(d, key, state, src = 'user', q = '') {
  const cur = mark(d, key);
  if (state == null) d.signs = d.signs.filter(x => x.k !== key);
  else if (cur) Object.assign(cur, { state, src, q: q || cur.q });
  else d.signs.push({ k: key, state, src, q });
}
/** Bekreftede tegn, inkludert kategorien et personlig tegn hører til. */
export function keysOf(d) {
  const out = new Set();
  for (const m of d.signs) if (m.state === 'yes') {
    if (m.k.startsWith('p:')) { const sign = signById(m.k.slice(2)); if (!sign) continue; out.add(m.k); out.add('c:' + sign.cat); } else out.add(m.k);
  }
  return out;
}
export const signInfo = key => {
  if (key.startsWith('c:')) return { key, personal: false, cat: key.slice(2) };
  const sign = signById(key.slice(2)); return sign ? { key, personal: true, cat: sign.cat, sign } : null;
};
export async function addSign({ name, cat, lib = null, aliases = [] }) {
  const exist = st.signs.find(x => x.name.toLowerCase() === name.trim().toLowerCase());
  if (exist) return exist;
  const sign = { id: uid(), name: name.trim(), cat, lib, aliases, createdAt: clock.now().toISOString() };
  st.signs.push(sign); await guard(db.put('signs', sign)); emit(); return sign;
}
export async function updateSign(sign, patch) { Object.assign(sign, patch); await guard(db.put('signs', sign)); emit(); }
export async function removeSign(sign) {
  st.signs = st.signs.filter(x => x !== sign);
  const touched = st.dreams.filter(d => mark(d, 'p:' + sign.id));
  for (const d of touched) setMark(d, 'p:' + sign.id, null);
  await guard(db.del('signs', sign.id)); await guard(db.bulk('dreams', touched)); emit();
}
/** Merker alle drømmer der tegnet faktisk står i teksten. Det du har fjernet, forblir fjernet. */
export async function tagAll(sign) {
  const key = 'p:' + sign.id, hit = [];
  for (const d of live()) { if (mark(d, key)) continue; const f = findSign(sign, d.text); if (f) { setMark(d, key, 'yes', 'match', f.q); hit.push(d); } }
  if (hit.length) await guard(db.bulk('dreams', hit));
  emit(); return hit.length;
}
export function applyMatches(d) { for (const m of analyze(d.text, ctx()).matches) { const key = 'p:' + m.sign.id; if (!mark(d, key)) setMark(d, key, 'yes', 'match', m.q); } }

/** Alle åpne forslag for en drøm: ordtreff fra teksten, pluss KI-forslag hvis de finnes. */
export function suggestions(d) {
  const a = analyze(d.text || '', ctx()), have = keysOf(d), out = [], seen = new Set(), ign = new Set(st.settings.ignored);
  const add = x => { if (seen.has(x.id)) return; seen.add(x.id); out.push(x); };
  for (const p of a.personal) add({ type: 'personal', id: p.id, name: p.name, cat: p.cat, lib: p.lib || null, q: p.q, src: 'rule' });
  for (const g of d.ai?.signs || []) {
    const low = g.name.toLowerCase(), known = st.signs.find(x => x.name.toLowerCase() === low || (x.aliases || []).some(y => y.toLowerCase() === low));
    if (known) { if (!mark(d, 'p:' + known.id)) add({ type: 'known', id: 'p:' + known.id, name: known.name, cat: known.cat, q: g.q, src: 'ai' }); }
    else if (low !== CATS[g.cat].name.toLowerCase()) { const id = 'navn:' + low; if (!ign.has(id) && !out.some(o => o.name.toLowerCase() === low)) add({ type: 'personal', id, name: g.name, cat: g.cat, lib: null, q: g.q, src: 'ai' }); }
    else if (!have.has('c:' + g.cat) && !mark(d, 'c:' + g.cat)) add({ type: 'cat', id: 'c:' + g.cat, name: CATS[g.cat].name, cat: g.cat, q: g.q, src: 'ai' });
  }
  for (const k of a.cats) { const id = 'c:' + k.key; if (!have.has(id) && !mark(d, id)) add({ type: 'cat', id, name: CATS[k.key].name, cat: k.key, q: k.q, src: 'rule' }); }
  return out;
}
/** Godtar et forslag i én drøm. Personlige forslag blir et nytt tegn, og finnes igjen i andre drømmer. */
export async function accept(d, sug) {
  if (sug.type === 'cat' || sug.type === 'known') { setMark(d, sug.id, 'yes', sug.src, sug.q); return null; }
  const sign = await addSign({ name: sug.name, cat: sug.cat, lib: sug.lib });
  setMark(d, 'p:' + sign.id, 'yes', sug.src, sug.q); return sign;
}
export async function acceptGroup(g, name = g.name, cat = g.cat) {
  let sign = null;
  if (g.type === 'personal') { sign = await addSign({ name, cat, lib: g.lib, aliases: name !== g.name && !g.lib ? [g.name] : [] }); for (const d of g.dreams) if (!mark(d, 'p:' + sign.id)) setMark(d, 'p:' + sign.id, 'yes', 'rule', g.quotes.get(d.id)); }
  else for (const d of g.dreams) setMark(d, g.id, 'yes', 'rule', g.quotes.get(d.id));
  await guard(db.bulk('dreams', g.dreams)); if (sign) await tagAll(sign); emit(); return sign;
}
export async function rejectGroup(g) {
  if (g.type === 'personal') await set({ ignored: [...st.settings.ignored, g.id] });
  else { for (const d of g.dreams) setMark(d, g.id, 'no', 'user'); await guard(db.bulk('dreams', g.dreams)); emit(); }
}

// ---- Trening
export async function logPractice(type, sign = null) { const p = { id: uid(), ts: clock.now().toISOString(), date: today(), type, sign }; st.practice.push(p); await guard(db.put('practice', p)); emit(); return p; }
export async function undoPractice(p) { st.practice = st.practice.filter(x => x !== p); await guard(db.del('practice', p.id)); emit(); }

export { debounce };
