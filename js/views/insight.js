import { h, icon, today, addDays, num, signed, plural, mean, fmt, diffDays } from '../util.js';
import { seg, empty, toast, chip, sheet } from '../ui.js';
import { CATS } from '../lexicon.js';
import * as S from '../store.js';
import { st } from '../store.js';
import { ranking, combos, recurringWords, pendingGroups, labelOf, catOf, nightSeries, bucket, totals, milestones, associations, firstNight, weeklyFact, quoteFor, MIN_GROUP } from '../insights.js';
import { chart, lucidChart } from '../charts.js';
import { openSign, openDeck } from './signs.js';
import { KINDS } from '../compose.js';
import { analysisTab } from './analysis.js';

const ui = { tab: 'signs', range: 30, scope: 'personal', all: false };

export function insightView() {
  const body = h('div', { class: 'stack' }), draw = () => body.replaceChildren(...(ui.tab === 'signs' ? signs(draw) : ui.tab === 'deep' ? analysisTab(() => { if (body.isConnected) draw(); else S.emit(); }) : progress(draw)).filter(Boolean));
  draw();
  return [h('header', { class: 'top' }, h('h1', null, 'Innsikt')), h('div', { class: 'stack' }, seg([['signs', 'Drømmetegn'], ['deep', 'Analyse'], ['progress', 'Utvikling']], ui.tab, v => { ui.tab = v; draw(); }, 'Innsikt'), body)];
}

function signs(draw) {
  const all = S.live(), pers = ranking(all, 'personal'), cats = ranking(all, 'cats'), groups = pendingGroups();
  if (all.length < 1) return [empty('Her vokser mønstrene frem', 'Etter noen drømmer ser du hvilke personer, steder og situasjoner som går igjen hos deg.')];
  const list = ui.scope === 'personal' ? pers : cats, top = list.slice(0, ui.all ? 60 : 7), max = list[0]?.n || 1;
  const row = (r, i) => h('button', { class: 'rank', onclick: () => openSign(r.key) }, h('span', { class: 'rank-ic' }, icon(CATS[r.cat].icon, 20)), h('span', { class: 'grow' }, h('span', { class: 'rank-top' }, h('b', null, r.label), h('span', null, r.trend > 0.06 && r.recent >= 3 ? h('em', null, 'oftere nå') : '', h('b', null, r.n))), h('span', { class: 'bar' }, h('i', { style: { width: Math.max(3, (r.n / max) * 100) + '%' } }))));
  const cs = combos(all), mood = [...pers, ...cats.filter(r => !st.signs.some(x => x.cat === r.cat))].filter(r => r.feelDiff != null && Math.abs(r.feelDiff) >= 1).sort((a, b) => Math.abs(b.feelDiff) - Math.abs(a.feelDiff)).slice(0, 4), words = recurringWords(all).slice(0, 8);
  return [
    groups.length > 0 && h('button', { class: 'card cta', onclick: openDeck }, h('span', { class: 'grow' }, h('b', null, `${plural(groups.length, 'mulig tegn', 'mulige tegn')} å se på`), h('small', null, 'Ett svar gjelder alle drømmene det står i')), icon('next', 20)),
    h('section', null, h('div', { class: 'sec-head' }, h('h2', null, 'Dine drømmetegn'), seg([['personal', 'Personlige'], ['cats', 'Typer']], ui.scope, v => { ui.scope = v; ui.all = false; draw(); }, 'Hva som vises')),
      top.length ? h('div', { class: 'ranks' }, top.map(row)) : h('p', { class: 'muted' }, ui.scope === 'personal' ? 'Ingen personlige tegn ennå. Trykk på et forslag mens du skriver, eller velg selv.' : 'Ingen bekreftede typer ennå.'),
      list.length > 7 && h('button', { class: 'btn ghost', onclick: () => { ui.all = !ui.all; draw(); } }, ui.all ? 'Vis færre' : `Vis alle ${list.length}`)),
    cs.length > 0 && h('section', null, h('h2', null, 'Opptrer sammen'), h('p', { class: 'muted' }, 'Oftere enn de ville gjort tilfeldig.'), h('div', { class: 'rows' }, cs.map(c => h('button', { class: 'combo', onclick: () => sheet(`${labelOf(c.a)} og ${labelOf(c.b)}`, ({ close }) => [h('p', { class: 'lead' }, `Sammen i ${plural(c.n, 'drøm', 'drømmer')}. Det er ${num(c.lift)} ganger så ofte som ventet.`), h('div', { class: 'examples' }, c.dreams.slice(0, 8).map(d => h('button', { class: 'example', onclick: async () => { close(); (await import('./dream.js')).openDream(d); } }, h('b', null, d.title), h('small', null, fmt(d.nightDate, 'full')))))], { tall: true }) }, h('span', { class: 'pair' }, icon(CATS[catOf(c.a)].icon, 18), labelOf(c.a)), h('span', { class: 'pair' }, icon(CATS[catOf(c.b)].icon, 18), labelOf(c.b)), h('b', null, c.n))))),
    mood.length > 0 && h('section', null, h('h2', null, 'Følelsen som følger med'), h('p', { class: 'muted' }, 'Snittet når tegnet er med, mot resten av drømmene.'), h('div', { class: 'rows' }, mood.map(r => h('button', { class: 'moodrow', onclick: () => openSign(r.key) }, h('span', { class: 'grow' }, r.label), h('span', { class: 'dv' }, h('i', { class: r.feelDiff < 0 ? 'neg' : 'pos', style: { [r.feelDiff < 0 ? 'right' : 'left']: '50%', width: Math.min(50, Math.abs(r.feelDiff) * 10) + '%' } })), h('b', null, signed(r.feelDiff)))))),
    words.length > 0 && h('section', null, h('h2', null, 'Ord som går igjen'), h('p', { class: 'muted' }, 'Ikke drømmetegn ennå. Trykk for å gjøre et ord til et tegn.'), h('div', { class: 'chips' }, words.map(w => chip(w.word, 'star', { n: w.n, onclick: () => wordSheet(w) })))),
    h('p', { class: 'fine' }, 'Tallene teller bare tegn du har sagt ja til. Forslag kommer fra ord i teksten din, ikke fra tolkning.'),
  ];
}
function wordSheet(w) {
  sheet(`«${w.word}»`, ({ close }) => [h('p', { class: 'lead' }, `Står i ${plural(w.n, 'drøm', 'drømmer')}. Hva slags tegn er det?`), h('div', { class: 'chips' }, KINDS.map(([k, n]) => chip(n, k, { onclick: async () => { const sg = await S.addSign({ name: w.word[0].toUpperCase() + w.word.slice(1), cat: k, aliases: w.forms.filter(f => f !== w.word) }); const c = await S.tagAll(sg); close(); toast(`«${sg.name}» er nå et drømmetegn i ${plural(c, 'drøm', 'drømmer')}`); } }))), h('button', { class: 'btn ghost', onclick: () => { S.set({ ignored: [...st.settings.ignored, 'ord:' + w.k] }); close(); } }, 'Ikke vis dette ordet')]);
}

function progress(draw) {
  const all = S.live(), t = totals(all); if (!all.length) return [empty('Utviklingen din', 'Grafene fylles etter hvert som du skriver. Hull i rekka er helt greit.')];
  const to = today(), span = ui.range || Math.min(3650, diffDays(to, firstNight()) + 1), from = addDays(to, -(span - 1)), by = span <= 31 ? 'night' : span <= 190 ? 'week' : 'month', raw = nightSeries(from, to, all), pts = by === 'night' ? raw : bucket(raw, by), prev = ui.range ? nightSeries(addDays(from, -span), addDays(from, -1), all) : [];
  const ds = raw.flatMap(p => p.dreams), pds = prev.flatMap(p => p.dreams), avg = (a, f) => { const v = a.map(x => x[f]).filter(x => x != null); return { m: mean(v), n: v.length }; };
  const R = avg(raw, 'n'), Rp = avg(prev, 'n'), V = avg(ds, 'vivid'), Vp = avg(pds, 'vivid'), F = avg(ds, 'feeling'), Fp = avg(pds, 'feeling'), L = ds.filter(d => d.lucid >= 2).length;
  const cmp = (a, b, sgn = num) => (a.n >= 5 && b.n >= 5 && Math.abs(a.m - b.m) >= 0.15 ? `Perioden før: ${sgn(b.m)}.` : a.n >= 5 && b.n >= 5 ? 'Omtrent som perioden før.' : null);
  const card = (title, sub, c) => h('section', { class: 'card graph' }, h('h3', null, title), sub && h('p', { class: 'muted' }, sub), c), per = by === 'night' ? 'per natt' : by === 'week' ? 'per uke' : 'per måned', ms = milestones(), f = weeklyFact(), as = st.settings.sleepLog ? associations() : [];
  return [
    h('div', { class: 'tiles' }, [[t.dreams, 'drømmer'], [t.nights, t.nights === 1 ? 'natt' : 'netter'], [t.lucid, 'klare'], [t.best, 'flest på én natt']].map(([n, l]) => h('div', null, h('b', null, num(n, 0)), h('span', null, l)))),
    f && h('section', { class: 'card fact' }, h('small', null, 'Ukens funn'), h('p', null, f.text)),
    seg([[30, '30 dager'], [90, '3 md.'], [365, '1 år'], [0, 'Alt']], ui.range, v => { ui.range = v; draw(); }, 'Periode'),
    card(R.m == null ? 'Drømmer per natt' : `${num(R.m)} drømmer per natt i snitt`, [cmp(R, Rp), raw.some(p => p.n === 0) ? 'Små prikker er netter uten minne.' : null].filter(Boolean).join(' '), chart({ kind: 'col', points: pts, field: 'n', by, unit: by === 'night' ? '' : 'per natt', name: `Drømmer husket ${per}` })),
    card(V.m == null ? 'Livaktighet' : `Livaktigheten er ${num(V.m)} av 10`, cmp(V, Vp), chart({ kind: 'line', points: pts, field: 'vivid', max: 10, by, name: 'Livaktighet' })),
    card(F.m == null ? 'Følelse' : F.m >= 0.5 ? `Mest fine drømmer (${signed(F.m)})` : F.m <= -0.5 ? `Mest tunge drømmer (${signed(F.m)})` : `Følelsene jevner seg ut (${signed(F.m)})`, cmp(F, Fp, signed), chart({ kind: 'div', points: pts, field: 'feeling', by, name: 'Følelse' })),
    card(L ? `${plural(L, 'klardrøm', 'klardrømmer')} i perioden` : 'Klardrømmer', L ? null : 'Å ane at du drømmer teller også. Det kommer ofte først.', lucidChart(by === 'night' ? bucket(raw, 'week') : pts, by === 'night' ? 'week' : by)),
    as.length > 0 && h('section', { class: 'card' }, h('h3', null, 'Søvn, medisin og drømmer'), h('p', { class: 'muted' }, 'Sammenfall i tallene dine, ikke årsaker. Mye annet kan forklare en forskjell. Snakk med legen din før du endrer noe.'), as.map(assoc)),
    h('section', null, h('h2', null, 'Milepæler'), h('div', { class: 'rows' }, ms.next.map(m => h('div', { class: 'mile' }, h('span', { class: 'grow' }, h('b', null, m.name), h('span', { class: 'bar' }, h('i', { style: { width: Math.max(2, (m.have / m.need) * 100) + '%' } }))), h('small', null, `${m.have} av ${m.need}`)))),
      ms.done.length > 0 && medals(ms.done.slice().reverse())),
  ];
}
const medals = list => { const one = m => h('span', { class: 'medal' }, icon('star', 18), h('span', null, h('b', null, m.name), m.date && h('small', null, fmt(m.date, 'full')))); return [h('div', { class: 'medals' }, list.slice(0, 4).map(one)), list.length > 4 && h('details', { class: 'tbl' }, h('summary', null, `Vis alle ${list.length} du har nådd`), h('div', { class: 'medals' }, list.slice(4).map(one)))]; };
function assoc(a) {
  if (!a.enough) return h('div', { class: 'assoc none' }, h('span', { class: 'grow' }, h('b', null, a.label), h('small', null, a.yesN >= MIN_GROUP || a.noN >= MIN_GROUP ? `Trenger ${MIN_GROUP} netter i hver gruppe. Nå: ${a.yesN} og ${a.noN}.` : 'For få netter ennå.')));
  const hit = a.res.filter(r => r.strength !== 'ingen'), sum = !hit.length ? 'Ingen forskjell å snakke om' : hit.map(r => `${r.strength === 'tydelig' ? 'Forskjell' : 'Kanskje en forskjell'} i ${r.name.toLowerCase()}`).join('. ');
  return h('details', { class: 'assoc' }, h('summary', null, h('span', { class: 'grow' }, h('b', null, a.label), h('small', null, sum)), icon('down', 18)),
    h('table', null, h('tr', null, h('th'), h('th', null, a.yesName), h('th', null, a.noName)), a.res.map(r => h('tr', null, h('td', null, r.name), h('td', null, num(r.a)), h('td', null, num(r.b))))),
    h('p', { class: 'fine' }, `${a.yesN} mot ${a.noN} netter. ${hit.length ? 'Selv en tydelig forskjell kan skyldes noe annet.' : 'Forskjellene er innenfor det tilfeldigheter gir.'}`));
}
export { quoteFor };
