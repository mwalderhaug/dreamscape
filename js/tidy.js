// Retter vanlige skrivefeil på telefonen, uten nett og uten KI. Er det tvil om hva ordet skulle være, får det stå.
import { WORDS, SKIP } from './typos.js';

const KEYS = { q: 'wa', w: 'qes', e: 'wrd', r: 'etf', t: 'ryg', y: 'tuh', u: 'yij', i: 'uok', o: 'ipl', p: 'oåø', å: 'pø', a: 'qsz', s: 'awdx', d: 'sefc', f: 'drgv', g: 'fthb', h: 'gyjn', j: 'hukm', k: 'jil', l: 'koø', ø: 'læp', æ: 'øå', z: 'ax', x: 'zsc', c: 'xdv', v: 'cfb', b: 'vgn', n: 'bhm', m: 'nj' };
export function variants(w) {
  const out = new Set(), n = w.length;
  for (let i = 0; i < n - 1; i++) out.add(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
  if (n >= 4) for (let i = 1; i < n; i++) { out.add(w.slice(0, i) + w.slice(i + 1)); out.add(w.slice(0, i) + w[i] + w.slice(i)); }
  if (n >= 6) for (let i = 1; i < n; i++) for (const k of KEYS[w[i]] || '') out.add(w.slice(0, i) + k + w.slice(i + 1));
  out.delete(w); return out;
}
const FIXED = { jg: 'jeg', jeig: 'jeg', vr: 'var', dt: 'det', md: 'med', ikk: 'ikke', idag: 'i dag', igår: 'i går', inatt: 'i natt', ikveld: 'i kveld', imorgen: 'i morgen', imorges: 'i morges', ihvertfall: 'i hvert fall', istedenfor: 'i stedet for', istedet: 'i stedet', tilslutt: 'til slutt', iallefall: 'i alle fall', vertfall: 'hvert fall', hverfall: 'hvert fall' };
let map = null;
export function typoMap() {
  if (map) return map;
  const words = WORDS.split(' '), known = new Set(words), skip = new Set(SKIP.split(' ')), hits = new Map();
  for (const w of words) for (const v of variants(w)) if (!known.has(v) && !skip.has(v)) hits.set(v, hits.has(v) && hits.get(v) !== w ? null : w);
  map = new Map([...hits].filter(([, w]) => w)); for (const [k, v] of Object.entries(FIXED)) map.set(k, v);
  return map;
}
const up = t => t[0].toLocaleUpperCase('nb') + t.slice(1);
/** @returns {{text:string, n:number}} n = antall rettede ord */
export function tidy(text) {
  const m = typoMap(); let n = 0;
  let t = text.replace(/\p{L}+/gu, (w, i) => {
    const low = w.toLowerCase(), hit = m.get(low); if (!hit) return w;
    if (w !== low) { if (w.length > 1 && w.slice(1) !== low.slice(1)) return w; if (!/(?:^|[.!?…\n]\s*["«]?)$/.test(text.slice(0, i))) return w; } // Stor bokstav midt i en setning er trolig et navn
    n++; return w === low ? hit : up(hit);
  });
  t = t.replace(/(\S) {2,}/g, '$1 ').replace(/(\p{L}) +([,.!?])(?![.!?])/gu, '$1$2').replace(/(\p{Ll}{2}[.!?,])(\p{L}{2})/gu, '$1 $2')
    .replace(/^(\s*["«]?)(\p{Ll})/u, (_, a, b) => a + up(b)).replace(/(\p{L}{2}[.!?]["»]?\s+)(\p{Ll})/gu, (x, a, b, i, all) => (/(?:^|[^\p{L}])(?:kl|nr|ca|osv|mfl|str|eks|evt|feks|dvs|pga)\.\s+$/iu.test(all.slice(0, i) + a) ? x : a + up(b)));
  return { text: t, n };
}

// ---- Kontroll av KI-rettelser: skrivefeil er greit, nytt innhold er det ikke.
function lev(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
const NEG = new Set('ikke ikkje aldri ingen ingenting uten not never no'.split(' ')), PRON = new Set('jeg du han hun vi dere meg deg ham henne oss hans hennes min din i he she we you him her'.split(' '));
/** Sant bare hvis den rettede teksten forteller det samme, med de samme ordene. */
export function sameStory(orig, fixed) {
  const split = t => t.match(/[\p{L}\p{N}]+/gu) || [], A = split(orig), B = split(fixed), a = A.map(x => x.toLowerCase()), b = B.map(x => x.toLowerCase()), n = a.length, m = b.length;
  if (!n || !m || n > 4000 || (orig.match(/\d+/g) || []).join() !== (fixed.match(/\d+/g) || []).join()) return false;
  if (a.join('') === b.join('')) return true;
  const D = new Float32Array((n + 1) * (m + 1)), at = (i, j) => i * (m + 1) + j, memo = new Map(), sub = (x, y) => { if (x === y) return 0; const k = x + '|' + y; if (!memo.has(k)) memo.set(k, lev(x, y) / Math.max(x.length, y.length)); return memo.get(k); };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) D[at(i, j)] = !i ? j : !j ? i : Math.min(D[at(i - 1, j)] + 1, D[at(i, j - 1)] + 1, D[at(i - 1, j - 1)] + sub(a[i - 1], b[j - 1]) * 1.6);
  let i = n, j = m, foreign = 0, ins = 0, del = 0, run = 0; const near = (x, y) => Math.abs(x - y) < 1e-3;
  while (i || j) {
    if (i && j && near(D[at(i, j)], D[at(i - 1, j - 1)] + sub(a[i - 1], b[j - 1]) * 1.6)) {
      const x = a[i - 1], y = b[j - 1]; run = 0;
      if (x !== y) { const dist = lev(x, y); if (PRON.has(x) && PRON.has(y)) return false; if (NEG.has(x) !== NEG.has(y) && NEG.has(x)) return false; if (i > 1 && /^\p{Lu}/u.test(A[i - 1]) && dist > 1 && !/[.!?]\s*$/.test(orig.slice(0, Math.max(0, orig.indexOf(A[i - 1]))))) return false; if (sub(x, y) > 0.6) foreign++; }
      i--; j--;
    } else if (j && near(D[at(i, j)], D[at(i, j - 1)] + 1)) { if (NEG.has(b[j - 1]) || ++run > 2) return false; ins++; j--; }
    else { if (NEG.has(a[i - 1]) || ++run > 3) return false; del++; i--; }
  }
  const lim = r => Math.max(2, Math.round(n * r)); return foreign <= Math.max(1, Math.round(n * 0.04)) && ins <= lim(0.1) && del <= lim(0.1);
}
