// Finner mulige drømmetegn i en tekst. Alt er ordtreff med sitat; ingenting diktes opp.
import { CATS, CAT_KEYS, RULES, EMOTIONS, PEOPLE, PLACES, SCENES, KNOWN_PLACES, NOT_NAMES, STOP, rx } from './lexicon.js';
import { WORDS } from './typos.js';
import { sentences, hash } from './util.js';

const compiled = Object.fromEntries(Object.entries(RULES).map(([k, list]) => [k, list.map(rx)]));
const libs = {};
for (const [cat, list] of [['emotion', EMOTIONS], ['person', PEOPLE], ['place', PLACES], ['recurring', SCENES]])
  for (const [name, src] of list) libs[`${cat}:${name}`] = { cat, name, re: rx(src) };

const NEG = /(?:^|[^\p{L}])(?:ikke|aldri|ikkje|not|never|verken)\s+(?:\p{L}+\s+)?$/iu;
function first(re, text, skipNeg) {
  re.lastIndex = 0; let m;
  while ((m = re.exec(text))) {
    if (!(skipNeg && NEG.test(text.slice(Math.max(0, m.index - 24), m.index)))) return { i: m.index, q: m[0].trim() };
    if (m.index === re.lastIndex) re.lastIndex++;
  }
  return null;
}

const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const signRx = new Map();
export function patternOf(sign) {
  const id = sign.id + '|' + sign.name + '|' + (sign.aliases || []).join(',') + '|' + (sign.lib || '');
  if (!signRx.has(id)) {
    const words = [sign.name, ...(sign.aliases || [])].map(w => w.trim()).filter(Boolean).map(w => esc(w) + `(?:s|')?`);
    signRx.set(id, [rx(words.join('|')), sign.lib && libs[sign.lib] ? libs[sign.lib].re : null].filter(Boolean));
  }
  return signRx.get(id);
}
export function findSign(sign, text) {
  for (const re of patternOf(sign)) { const hit = first(re, text, sign.cat === 'emotion'); if (hit) return hit; }
  return null;
}

// Egennavn: ord med stor bokstav midt i en setning.
export function properNames(text, known) {
  const out = new Map();
  for (const st of sentences(text)) {
    const re = /\p{Lu}[\p{Ll}\p{M}]+(?:-\p{Lu}\p{Ll}+)?(?:\s\p{Lu}[\p{Ll}]+)*/gu; let m;
    const lead = st.t.match(/^[\s"'«“\-–—•*#\d.):]*/)[0].length;
    while ((m = re.exec(st.t))) {
      const prev = st.t[m.index - 1];
      if (prev && /[\p{L}\p{N}]/u.test(prev)) continue;
      let name = m[0], at = m.index;
      if (at <= lead) {
        const parts = name.split(/\s/);
        if (NOT_NAMES.has(parts[0])) { if (parts.length < 2) continue; at += parts[0].length + 1; name = parts.slice(1).join(' '); }
        else if (!(known && known.has(name)) && parts.length < 2) continue;
      }
      if (name.split(/\s/).every(w => NOT_NAMES.has(w))) continue;
      if (known && /s$/.test(name) && known.has(name.slice(0, -1))) name = name.slice(0, -1);
      if (name.length < 3 || out.has(name)) continue;
      const before = st.t.slice(0, at).match(/(\p{L}+)\s*$/u)?.[1]?.toLowerCase();
      const cat = KNOWN_PLACES.has(name.split(/\s/)[0]) || before === 'i' || before === 'på' || before === 'in' ? 'place' : 'person';
      out.set(name, { name, cat, i: st.i + at, q: name });
    }
  }
  return [...out.values()];
}

const COMMON = new Set(WORDS.split(' '));
const cache = new Map();
const ctxKey = ctx => hash((ctx.signs || []).map(x => x.id + x.name + (x.aliases || []).join()).join('|') + '#' + (ctx.ignored || []).join('|') + '#' + (ctx.names ? ctx.names.size : 0));

/** @returns {{cats:{key,i,q}[], personal:{id:string,name,cat,lib?,i,q}[], matches:{sign,i,q}[]}} */
export function analyze(text, ctx = {}) {
  const key = hash(text) + ':' + text.length + ':' + ctxKey(ctx);
  if (cache.has(key)) return cache.get(key);
  const signs = ctx.signs || [], ignored = new Set((ctx.ignored || []).map(x => x.toLowerCase()));
  const matches = [], personal = [], cats = [], taken = new Set();
  for (const sign of signs) {
    const hit = findSign(sign, text);
    if (hit) matches.push({ sign, ...hit });
    taken.add(sign.name.toLowerCase()); if (sign.lib) taken.add(sign.lib.toLowerCase());
    for (const a of sign.aliases || []) taken.add(a.toLowerCase());
  }
  for (const [id, lib] of Object.entries(libs)) {
    if (taken.has(id.toLowerCase()) || taken.has(lib.name.toLowerCase()) || ignored.has(id.toLowerCase())) continue;
    const hit = first(lib.re, text, lib.cat === 'emotion');
    if (hit) personal.push({ id, name: lib.name, cat: lib.cat, lib: id, ...hit });
  }
  for (const n of properNames(text, ctx.names)) {
    const low = n.name.toLowerCase();
    if (taken.has(low) || ignored.has('navn:' + low) || matches.some(m => m.i <= n.i && n.i < m.i + m.q.length)) continue;
    personal.push({ id: 'navn:' + low, ...n });
  }
  const covered = new Set([...matches.map(m => m.sign.cat), ...personal.map(p => p.cat)]);
  for (const k of CAT_KEYS) {
    if (!compiled[k]) continue;
    if (covered.has(k)) continue;
    for (const re of compiled[k]) { const hit = first(re, text, false); if (hit) { cats.push({ key: k, ...hit }); break; } }
  }
  const res = { cats, personal, matches };
  if (cache.size > 6000) cache.clear();
  cache.set(key, res);
  return res;
}

// Alle navn som finnes midt i en setning et sted i journalen. Brukes til å kjenne igjen navn først i setninger.
export function collectNames(dreams) {
  const set = new Set();
  const starts = new Map(), low = new Set();
  for (const d of dreams) {
    const text = d.text || ''; for (const n of properNames(text, null)) set.add(n.name);
    for (const m of text.matchAll(/(?<!\p{L})\p{Ll}{3,}/gu)) low.add(m[0]);
    const here = new Set(); for (const x of sentences(text)) { const w = x.t.match(/^[\s"'«“\-–—•*]*(\p{Lu}\p{Ll}{2,})(?!\p{L})/u)?.[1]; if (w) here.add(w); } for (const w of here) starts.set(w, (starts.get(w) || 0) + 1);
  }
  // Står et ord først i setninger i flere drømmer, men aldri med liten bokstav og aldri i ordlista, er det nok et navn.
  for (const [w, n] of starts) { const l = w.toLowerCase(); if (n >= 2 && !low.has(l) && !COMMON.has(l) && !STOP.has(l) && !NOT_NAMES.has(w)) set.add(w); }
  return set;
}

const FILL = /^(?:(?:jeg )?(?:drømte|drøymde) (?:om )?(?:at )?|i drømmen |i natt |(?:det )?(?:var|handlet|begynte) (?:om |med )?(?:at )?|først |så |husker (?:at |bare )?(?:at )?|noe om (?:at )?|I (?:dreamed|dreamt|had a dream) (?:that |about )?|the dream (?:was|started) )+/iu;
export function makeTitle(text) {
  const firstSent = (sentences(text)[0]?.t || text).trim().replace(/^[\s\-–—•*#"«]+/, '');
  let t = firstSent.replace(FILL, '').replace(/[.!?…:;,\s]+$/, '').trim() || firstSent;
  if (t.length > 36) {
    const cutAt = t.slice(0, 37).search(/[,;:–—]\s[^,;:–—]*$/);
    t = cutAt > 14 ? t.slice(0, cutAt) : t.slice(0, 37).replace(/\s+\S*$/, '');
    t = t.replace(/(?:\s+(?:og|i|på|med|som|at|en|et|ei|til|av|for|fra|om|den|det|jeg|vi|var|er|hadde|men|så|the|a|an|and|of|in|to|was))+$/iu, '');
  }
  return t ? t[0].toLocaleUpperCase('nb') + t.slice(1) : 'Uten tekst';
}

export const catName = k => CATS[k]?.name || k;
