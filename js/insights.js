// Regner ut mønstre fra det som faktisk er registrert. Ubesvart = mangler, aldri null.
import { mean, addDays, diffDays, today, weekStart, sentenceAt, num, signed, plural, fmt, rng, hash, dateOf } from './util.js';
import { CATS, STOP } from './lexicon.js';
import { analyze, findSign } from './analyze.js';
import { st, live, keysOf, signInfo, suggestions, mark, sorted, signById } from './store.js';

export const labelOf = key => { const x = signInfo(key); return !x ? '' : x.personal ? x.sign.name : CATS[x.cat].name; };
export const catOf = key => signInfo(key)?.cat;

export function quoteFor(d, key) {
  const info = signInfo(key); if (!info) return null;
  let hit = null;
  if (info.personal) hit = findSign(info.sign, d.text);
  else {
    const a = analyze(d.text, { signs: [], ignored: [], names: st.names });
    const c = a.cats.find(x => x.key === info.cat) || a.personal.find(x => x.cat === info.cat);
    if (c) hit = c;
  }
  if (!hit) { const q = mark(d, key)?.q; if (q) { const i = d.text.toLowerCase().indexOf(q.toLowerCase()); if (i >= 0) hit = { i, q: d.text.slice(i, i + q.length) }; } }
  return hit ? sentenceAt(d.text, hit.i, hit.q.length) : sentenceAt(d.text, 0, 0);
}

/** Rangering av tegn. scope: 'personal' | 'cats' */
export function ranking(dreams = live(), scope = null) {
  const total = dreams.length, map = new Map(), t = today();
  for (const d of dreams) for (const k of keysOf(d)) { if (!map.has(k)) map.set(k, []); map.get(k).push(d); }
  const out = [];
  for (const [key, list] of map) {
    const personal = key.startsWith('p:');
    if (scope === 'personal' && !personal) continue; if (scope === 'cats' && personal) continue;
    const rest = dreams.filter(d => !list.includes(d));
    const feel = list.map(d => d.feeling).filter(x => x != null), feelRest = rest.map(d => d.feeling).filter(x => x != null);
    const viv = list.map(d => d.vivid).filter(x => x != null);
    const recent = list.filter(d => d.nightDate && diffDays(t, d.nightDate) < 60).length;
    const recentAll = dreams.filter(d => d.nightDate && diffDays(t, d.nightDate) < 60).length;
    const olderAll = total - recentAll;
    out.push({ key, personal, cat: catOf(key), label: labelOf(key), n: list.length, share: list.length / total, dreams: sorted(list),
      feel: feel.length ? mean(feel) : null, feelN: feel.length, feelDiff: feel.length >= 4 && feelRest.length >= 4 ? mean(feel) - mean(feelRest) : null,
      vivid: viv.length ? mean(viv) : null, lucid: list.filter(d => d.lucid >= 2).length,
      last: sorted(list)[0]?.nightDate || null,
      trend: recentAll >= 8 && olderAll >= 8 ? recent / recentAll - (list.length - recent) / olderAll : null, recent });
  }
  return out.sort((a, b) => b.n - a.n || (a.last < b.last ? 1 : -1));
}

/** «Person» sier lite når du har egne personer som tegn. Da brukes bare de. */
const specific = k => k[0] === 'p' || !st.signs.some(x => x.cat === k.slice(2));
/** Tegn som opptrer sammen oftere enn tilfeldig. */
export function combos(dreams = live(), min = 3) {
  const total = dreams.length; if (total < 8) return [];
  const count = new Map(), pair = new Map();
  for (const d of dreams) {
    const ks = [...keysOf(d)].filter(specific).sort();
    for (const k of ks) count.set(k, (count.get(k) || 0) + 1);
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const a = signInfo(ks[i]), b = signInfo(ks[j]);
      if (a.cat === b.cat && a.personal !== b.personal) continue;
      const id = ks[i] + '&' + ks[j]; if (!pair.has(id)) pair.set(id, []); pair.get(id).push(d);
    }
  }
  const res = [];
  for (const [id, list] of pair) {
    if (list.length < min) continue;
    const [a, b] = id.split('&'), lift = (list.length * total) / (count.get(a) * count.get(b));
    if (lift >= 1.3) res.push({ a, b, n: list.length, lift, dreams: sorted(list), score: list.length * Math.log(lift) * (a[0] === 'p' || b[0] === 'p' ? 1.3 : 1) });
  }
  res.sort((x, y) => y.score - x.score);
  const used = new Map(), out = [];
  for (const r of res) { if ((used.get(r.a) || 0) > 1 || (used.get(r.b) || 0) > 1) continue; used.set(r.a, (used.get(r.a) || 0) + 1); used.set(r.b, (used.get(r.b) || 0) + 1); out.push(r); }
  return out.slice(0, 5);
}

const stem = w => (w.length > 5 ? w.replace(/(?:ene|ane|ende|ens|ets|en|et|er|a|e|s)$/u, '') : w);
/** Ord som går igjen i flere drømmer, men som ikke er et tegn ennå. */
export function recurringWords(dreams = live(), min = 3) {
  const map = new Map(), taken = new Set([...st.signs.flatMap(x => [x.name, ...(x.aliases || [])]).map(x => stem(x.toLowerCase())), ...st.settings.ignored.filter(x => x.startsWith('ord:')).map(x => x.slice(4))]);
  for (const d of dreams) {
    const seen = new Set();
    for (const m of (d.text || '').matchAll(/\p{L}{4,}/gu)) {
      const w = m[0].toLowerCase(); if (STOP.has(w)) continue;
      const k = stem(w); if (STOP.has(k) || taken.has(k) || seen.has(k)) continue; seen.add(k);
      if (!map.has(k)) map.set(k, { k, forms: new Map(), dreams: [] });
      const e = map.get(k); e.forms.set(w, (e.forms.get(w) || 0) + 1); e.dreams.push(d);
    }
  }
  const cover = st.signs.map(sg => new Set(live().filter(d => mark(d, 'p:' + sg.id)?.state === 'yes').map(d => d.id)));
  return [...map.values()].filter(e => e.dreams.length >= min && e.dreams.length / dreams.length < 0.5
      && !cover.some(c => e.dreams.every(d => c.has(d.id)) && st.signs.some(sg => findSign(sg, [...e.forms.keys()].join(' ')))))
    .map(e => ({ k: e.k, word: [...e.forms].sort((a, b) => b[1] - a[1])[0][0], forms: [...e.forms.keys()], n: e.dreams.length, dreams: e.dreams }))
    .sort((a, b) => b.n - a.n).slice(0, 12);
}

/** Forslag samlet per tegn: ett svar gjelder alle drømmene. */
export function pendingGroups(dreams = live()) {
  const groups = new Map(), rejected = new Set(st.settings.rejectedGroups);
  for (const d of dreams) for (const p of suggestions(d)) {
    if (!groups.has(p.id)) groups.set(p.id, { id: p.id, type: p.type, name: p.name, cat: p.cat, lib: p.lib || null, dreams: [], places: 0, quotes: new Map() });
    const g = groups.get(p.id); g.dreams.push(d); g.quotes.set(d.id, p.q); if (p.cat === 'place') g.places++;
  }
  const out = [], min = Math.min(6, Math.max(2, Math.ceil(dreams.length * 0.015)));
  for (const g of groups.values()) {
    if (rejected.has(g.id)) continue;
    if (g.type === 'personal') { if (g.dreams.length < min) continue; if (g.id.startsWith('navn:')) g.cat = g.places > g.dreams.length / 2 ? 'place' : 'person'; }
    else if (g.dreams.length < min) continue;
    g.dreams = sorted(g.dreams); out.push(g);
  }
  return out.sort((a, b) => (a.type === b.type ? b.dreams.length - a.dreams.length : a.type === 'personal' ? -1 : 1));
}
export function groupQuote(g, d) {
  const q = g.quotes.get(d.id), i = d.text.toLowerCase().indexOf(q.toLowerCase());
  return i >= 0 ? sentenceAt(d.text, i, q.length) : sentenceAt(d.text, 0, 0);
}

// ---- Tid
/** Netter med svar: enten drømmer, eller et aktivt «husket ingenting». */
export function nightSeries(from, to, dreams = live()) {
  const by = new Map();
  for (const d of dreams) if (d.nightDate) { if (!by.has(d.nightDate)) by.set(d.nightDate, []); by.get(d.nightDate).push(d); }
  const out = [];
  for (let k = from; k <= to; k = addDays(k, 1)) {
    const list = by.get(k) || [], n = st.nights.get(k);
    const v = list.map(d => d.vivid).filter(x => x != null), f = list.map(d => d.feeling).filter(x => x != null), l = list.map(d => d.lucid).filter(x => x != null);
    out.push({ key: k, n: list.length ? list.length : n?.recall === 'none' ? 0 : null, vivid: v.length ? mean(v) : null, feeling: f.length ? mean(f) : null, lucid: l.length ? Math.max(...l) : null, dreams: list });
  }
  return out;
}
/** Slår sammen netter til uker eller måneder når perioden er lang. */
export function bucket(series, by) {
  const groups = new Map();
  for (const p of series) { const k = by === 'week' ? weekStart(p.key) : p.key.slice(0, 7) + '-01'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  return [...groups].map(([key, ps]) => {
    const val = f => { const a = ps.map(p => p[f]).filter(x => x != null); return a.length ? mean(a) : null; };
    const ds = ps.flatMap(p => p.dreams), pick = f => { const a = ds.map(d => d[f]).filter(x => x != null); return a.length ? mean(a) : null; };
    return { key, n: val('n'), vivid: pick('vivid'), feeling: pick('feeling'), dreams: ds, nights: ps.filter(p => p.n != null).length };
  });
}
export function firstNight() { const a = live().map(d => d.nightDate).filter(Boolean).sort(); return a[0] || today(); }

export function totals(dreams = live()) {
  const nights = new Set(dreams.map(d => d.nightDate).filter(Boolean)), per = {};
  for (const d of dreams) if (d.nightDate) per[d.nightDate] = (per[d.nightDate] || 0) + 1;
  return { dreams: dreams.length, nights: nights.size, best: Math.max(0, ...Object.values(per)), lucid: dreams.filter(d => d.lucid >= 2).length, hint: dreams.filter(d => d.lucid === 1).length, per };
}

export function milestones() {
  const list = live(), t = totals(list), chron = [...sorted(list)].reverse().filter(d => d.nightDate);
  const when = n => chron[n - 1]?.nightDate || null;
  const rc = st.practice.filter(p => p.type === 'rc').length, mild = st.practice.filter(p => p.type !== 'rc').length;
  const firstLucid = chron.find(d => d.lucid >= 2);
  const multi = (n => { const k = Object.keys(t.per).sort().find(x => t.per[x] >= n); return k || null; });
  const defs = [
    ['Første drøm', t.dreams, 1, when(1)], ['10 drømmer', t.dreams, 10, when(10)], ['25 drømmer', t.dreams, 25, when(25)], ['50 drømmer', t.dreams, 50, when(50)], ['100 drømmer', t.dreams, 100, when(100)], ['250 drømmer', t.dreams, 250, when(250)], ['500 drømmer', t.dreams, 500, when(500)], ['1000 drømmer', t.dreams, 1000, when(1000)],
    ['3 drømmer på én natt', t.best, 3, multi(3)], ['6 drømmer på én natt', t.best, 6, multi(6)],
    ['Første klardrøm', firstLucid ? 1 : 0, 1, firstLucid?.nightDate], ['5 klardrømmer', t.lucid, 5, null], ['10 klardrømmer', t.lucid, 10, null],
    ['Første personlige tegn', st.signs.length, 1, null], ['5 personlige tegn', st.signs.length, 5, null],
    ['25 virkelighetssjekker', rc, 25, null], ['100 virkelighetssjekker', rc, 100, null], ['10 kveldsøvelser', mild, 10, null], ['30 kveldsøvelser', mild, 30, null],
  ].map(([name, have, need, date]) => ({ name, have: Math.min(have, need), need, done: have >= need, date }));
  return { done: defs.filter(d => d.done), next: defs.filter(d => !d.done).sort((a, b) => b.have / b.need - a.have / a.need).slice(0, 3) };
}

/** Funn i klartekst, bare når det er nok data. Ukens funn roterer, så det er noe nytt hver uke. */
export function facts() {
  const list = live(), t = today(), out = [];
  const rank = ranking(list, 'personal'), cats = ranking(list, 'cats').filter(r => specific(r.key));
  if (rank[0]?.n >= 3) out.push({ id: 'top', text: `${rank[0].label} er det vanligste personlige tegnet ditt: ${num(rank[0].share * 100, 0)} % av drømmene.`, key: rank[0].key });
  const rising = [...rank, ...cats].filter(r => r.trend != null && r.recent >= 3 && r.trend > 0.08).sort((a, b) => b.trend - a.trend)[0];
  if (rising) out.push({ id: 'up', text: `${rising.label} dukker opp oftere enn før: ${plural(rising.recent, 'gang', 'ganger')} de siste 60 dagene.`, key: rising.key });
  const c = combos(list)[0];
  if (c) out.push({ id: 'combo', text: `«${labelOf(c.a)}» og «${labelOf(c.b)}» opptrer ofte sammen: ${plural(c.n, 'drøm', 'drømmer')}.`, key: c.a });
  const mood = [...rank, ...cats].filter(r => r.feelDiff != null && Math.abs(r.feelDiff) >= 1.2).sort((a, b) => Math.abs(b.feelDiff) - Math.abs(a.feelDiff))[0];
  if (mood) out.push({ id: 'mood', text: `Drømmer med «${mood.label}» føles ${mood.feelDiff > 0 ? 'bedre' : 'tyngre'} enn resten (${signed(mood.feel)} i snitt).`, key: mood.key });
  const s30 = nightSeries(addDays(t, -29), t, list).filter(x => x.n != null), p30 = nightSeries(addDays(t, -59), addDays(t, -30), list).filter(x => x.n != null);
  if (s30.length >= 6 && p30.length >= 6) {
    const a = mean(s30.map(x => x.n)), b = mean(p30.map(x => x.n));
    if (a - b >= 0.25) out.push({ id: 'recall', text: `Du husker flere drømmer enn måneden før: ${num(a)} per natt mot ${num(b)}.` });
    const va = list.filter(d => d.vivid != null && d.nightDate && diffDays(t, d.nightDate) < 30).map(d => d.vivid), vb = list.filter(d => d.vivid != null && d.nightDate && diffDays(t, d.nightDate) >= 30 && diffDays(t, d.nightDate) < 60).map(d => d.vivid);
    if (va.length >= 6 && vb.length >= 6 && Math.abs(mean(va) - mean(vb)) >= 0.7) out.push({ id: 'vivid', text: `Drømmene er ${mean(va) > mean(vb) ? 'mer' : 'mindre'} livaktige enn måneden før: ${num(mean(va))} mot ${num(mean(vb))}.` });
  }
  const wd = list.filter(d => d.nightDate).reduce((m, d) => { const k = dateOf(d.nightDate).getDay(); m[k] = (m[k] || 0) + 1; return m; }, {});
  const top = Object.entries(wd).sort((a, b) => b[1] - a[1]);
  if (list.length >= 30 && top[0][1] / list.length > 0.22) out.push({ id: 'wd', text: `Flest drømmer husker du natt til ${['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'][top[0][0]]}.` });
  const words = list.reduce((n, d) => n + (d.text.match(/\p{L}+/gu) || []).length, 0);
  if (words > 1500) out.push({ id: 'words', text: `Du har skrevet ${num(words, 0)} ord om drømmene dine.` });
  return out;
}
export function weeklyFact() {
  const f = facts(); if (!f.length) return null;
  const wk = Math.floor(dateOf(weekStart(today())).getTime() / 6048e5);
  return f[wk % f.length];
}

/** En gammel drøm: samme dato et tidligere år, ellers en tilfeldig (fast for dagen) som er minst 30 dager gammel. */
export function lookBack() {
  const t = today(), list = live().filter(d => d.nightDate && d.text.length > 30 && diffDays(t, d.nightDate) >= 30 && d.nightmare !== true && !(d.feeling != null && d.feeling <= -3));
  if (!list.length) return null;
  const same = list.filter(d => d.nightDate.slice(5) === t.slice(5));
  const pool = same.length ? same : sorted(list), d = pool[Math.floor(rng(hash(t))() * pool.length)];
  const days = diffDays(t, d.nightDate), yrs = Math.round(days / 365.25);
  return { d, when: same.length ? (yrs === 1 ? 'I dag for ett år siden' : `I dag for ${yrs} år siden`) : days > 330 ? (yrs === 1 ? 'For rundt et år siden' : `For rundt ${yrs} år siden`) : fmt(d.nightDate, 'full') };
}

// ---- Søvn og medisin: sammenfall, ikke årsak
export const regimeOn = key => st.settings.regime.filter(r => r.from <= key && (!r.to || key < r.to));
export function tookOn(key, name) {
  const item = regimeOn(key).find(r => r.name === name), dev = st.nights.get(key)?.meds?.[name];
  if (dev) return dev.took === false ? false : dev.dose ? null : true;
  return !!item;
}
function permP(a, b) {
  const pool = [...a, ...b], obs = Math.abs(mean(a) - mean(b)), r = rng(pool.length * 7919 + a.length); let hit = 0; const N = 2000;
  for (let i = 0; i < N; i++) { for (let j = pool.length - 1; j > 0; j--) { const k = Math.floor(r() * (j + 1)); [pool[j], pool[k]] = [pool[k], pool[j]]; } if (Math.abs(mean(pool.slice(0, a.length)) - mean(pool.slice(a.length))) >= obs - 1e-9) hit++; }
  return (hit + 1) / (N + 1);
}
export const MIN_GROUP = 6;
export function associations() {
  const regs = st.settings.regime; const start = [...regs.map(r => r.from), ...[...st.nights.keys()]].sort()[0]; if (!start) return [];
  const series = nightSeries(start < firstNight() ? firstNight() : start, today()).filter(x => x.n != null), out = [];
  const cmp = (label, yesName, noName, test) => {
    const yes = series.filter(x => test(x) === true), no = series.filter(x => test(x) === false);
    const row = { label, yesName, noName, yesN: yes.length, noN: no.length, enough: yes.length >= MIN_GROUP && no.length >= MIN_GROUP, res: [] };
    if (row.enough) for (const [f, name] of [['n', 'Drømmer husket'], ['vivid', 'Livaktighet']]) {
      const a = yes.map(x => x[f]).filter(x => x != null), b = no.map(x => x[f]).filter(x => x != null);
      if (a.length >= MIN_GROUP && b.length >= MIN_GROUP) { const p = permP(a, b); row.res.push({ name, a: mean(a), b: mean(b), p, strength: p < 0.05 ? 'tydelig' : p < 0.15 ? 'svak' : 'ingen' }); }
    }
    out.push(row);
  };
  const sleepVals = series.map(x => st.nights.get(x.key)?.sleepHours).filter(x => x != null).sort((a, b) => a - b);
  if (sleepVals.length) { const med = sleepVals[Math.floor(sleepVals.length / 2)]; cmp('Søvnlengde', `${num(med)} timer eller mer`, `Under ${num(med)} timer`, x => { const v = st.nights.get(x.key)?.sleepHours; return v == null ? null : v >= med; }); }
  if (series.some(x => st.nights.get(x.key)?.sleepQuality != null)) cmp('Søvnkvalitet', 'God natt (4–5)', 'Dårligere (1–3)', x => { const v = st.nights.get(x.key)?.sleepQuality; return v == null ? null : v >= 4; });
  for (const name of new Set(regs.map(r => r.name))) cmp(name, 'Med', 'Uten', x => tookOn(x.key, name));
  return out;
}
export { signById };
