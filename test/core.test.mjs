import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, makeTitle, collectNames, findSign } from '../js/analyze.js';
import { parseText, lineDate, toDreams, parseCsv } from '../js/importer.js';
import { sentenceAt } from '../js/util.js';

const cats = t => analyze(t, {}).cats.map(c => c.key), pers = t => analyze(t, {}).personal.map(p => p.name);

test('finner kategorier på norsk', () => {
  for (const [t, k] of [
    ['Jeg gikk i gangen, og plutselig var jeg på en båt.', 'shift'], ['Vi satt i bilen. Plutselig sto vi på toppen av et fjell.', 'shift'], ['Så var jeg et helt annet sted.', 'shift'],
    ['Jeg pustet under vann.', 'impossible'], ['Katten snakket til meg.', 'impossible'], ['Klokka gikk baklengs.', 'time'], ['Jeg var 12 år igjen.', 'time'],
    ['Telefonen virket ikke.', 'object'], ['Bokstavene flyttet seg.', 'object'], ['Jeg var ikke meg selv.', 'identity'], ['Jeg visste ikke hvordan jeg kom dit.', 'memory'],
    ['Det ga ingen mening.', 'illogic'], ['Jeg drømte at jeg våknet.', 'falseawake'], ['Jeg har drømt dette før.', 'recurring'],
  ]) assert.ok(cats(t).includes(k), `${k}: ${t} → ${cats(t)}`);
});
test('engelsk virker også', () => { assert.ok(cats('Suddenly I was in a castle.').includes('shift')); assert.ok(cats('It was a false awakening.').includes('falseawake')); });
test('sier ikke mer enn teksten', () => {
  const a = analyze('Jeg spiste frokost og leste avisen.', {});
  assert.deepEqual([a.cats, a.personal, a.matches], [[], [], []]);
  assert.ok(!pers('Jeg var ikke redd.').includes('Frykt'));
  assert.ok(!cats('Klokka var åtte.').includes('time'));
});
test('hvert treff har sitat som står i teksten', () => {
  const t = 'Emma og jeg var på skolen. Plutselig sto vi på stranda, og jeg var livredd. Telefonen virket ikke.';
  const a = analyze(t, {});
  for (const x of [...a.cats, ...a.personal]) assert.equal(t.slice(x.i, x.i + x.q.length), x.q);
  assert.ok(a.personal.length >= 3);
});
test('navn', () => {
  assert.deepEqual(pers('Jeg møtte Emma i byen.'), ['Emma']);
  assert.ok(!pers('Deretter gikk jeg hjem. Hunden kom.').length);
  const names = collectNames([{ text: 'Vi så Jonas.' }]);
  assert.ok(analyze('Jonas løp.', { names }).personal.some(p => p.name === 'Jonas'));
  assert.equal(analyze('Vi dro til Emmas hytte med Emma.', { names: new Set(['Emma']) }).personal.filter(p => p.name.startsWith('Emma')).length, 1);
});
test('personlige tegn kjennes igjen, også i genitiv og alias', () => {
  const s = { id: '1', name: 'Emma', cat: 'person', aliases: ['Emms'] };
  assert.ok(findSign(s, 'Det var Emmas bil')); assert.ok(findSign(s, 'emms ringte')); assert.ok(!findSign(s, 'Emmanuel kom'));
  const a = analyze('Emma kom.', { signs: [s] }); assert.equal(a.matches.length, 1); assert.equal(a.personal.length, 0);
});
test('titler bruker egne ord', () => {
  assert.equal(makeTitle('Jeg drømte at jeg fløy over byen. Det var fint.'), 'Jeg fløy over byen');
  assert.ok(makeTitle('Vi var på en lang tur gjennom skogen med alle sammen og så kom det en bjørn').length <= 37);
  assert.equal(makeTitle('heis'), 'Heis');
});
test('datoer i mange former', () => {
  const ok = (t, y, m, d) => { const r = lineDate(t); assert.ok(r, t); assert.deepEqual([r.y, r.m, r.d], [y, m, d], t); };
  ok('2024-03-12', 2024, 3, 12); ok('12.03.2024', 2024, 3, 12); ok('12.3.24: Heisen', 2024, 3, 12); ok('12/3-24', 2024, 3, 12); ok('Mandag 12. mars 2024', 2024, 3, 12); ok('## 12. mars', null, 3, 12);
  ok('March 13, 2025', 2025, 3, 13); ok('13 March 2025', 2025, 3, 13); ok('Natt til 1. mai 2023', 2023, 5, 1); ok('tirsdag 5. des. 2023 kl. 07:30', 2023, 12, 5); ok('12.-13. mars 2024', 2024, 3, 13); ok('**14.02.2024**', 2024, 2, 14);
  for (const t of ['Jeg gikk 12 steg', '10.30 våknet jeg', '99.99.2024', '3 mann kom', 'Drømte om 2024', '12. mars var vi ute']) assert.equal(lineDate(t), null, t);
});
test('deler opp journal', () => {
  const raw = `Innledning uten dato\n\n12. mars 2024\nDrøm 1: Heisen\nJeg sto i en heis.\nDen gikk sidelengs.\n\nDrøm 2\nJeg fløy.\n\n13.03.2024\n1. Møtte Emma på skolen.\n2. Falt ned en trapp.\n\n14. mars\nDrømte at jeg kom for sent.\n\nDet var kaldt.`;
  const r = parseText(raw); const i = r.items;
  assert.equal(i.length, 6); assert.equal(i[0].nightDate, null); assert.equal(i[1].title, 'Heisen'); assert.equal(i[1].text, 'Jeg sto i en heis.\nDen gikk sidelengs.');
  assert.equal(i[1].original, 'Drøm 1: Heisen\nJeg sto i en heis.\nDen gikk sidelengs.'); assert.equal(i[2].order, 2); assert.equal(i[3].nightDate, '2024-03-13'); assert.equal(i[5].nightDate, '2024-03-14'); assert.ok(i[5].guessedYear);
  assert.equal(parseText(raw, { mode: 'para' }).items.filter(x => x.nightDate === '2024-03-14').length, 2);
});
test('år ruller over nyttår', () => { const r = parseText('30. desember 2023\nA b\n2. januar\nC d'); assert.equal(r.items[1].nightDate, '2024-01-02'); });
test('ingen tekst går tapt', () => {
  const raw = '1.1.2024\nEn.\n---\nTo.\n2.1.2024 Tre på samme linje'; const all = parseText(raw).items.map(i => i.text).join(' ');
  for (const w of ['En.', 'To.', 'Tre på samme linje']) assert.ok(all.includes(w), w);
});
test('samme import to ganger gir ingen dubletter', () => { const p = parseText('1.1.2024\nHei på deg'); const d = toDreams(p.items, 'x', new Set()); assert.equal(toDreams(p.items, 'y', new Set(d.map(x => x.hash))).length, 0); });
test('csv med linjeskift i felt', () => assert.deepEqual(parseCsv('dato;tekst\n1.1.24;"a\nb ""c"""'), [['dato', 'tekst'], ['1.1.24', 'a\nb "c"']]));
test('sitat med kontekst', () => { const t = 'Først. Så kom Emma inn. Slutt.'; const q = sentenceAt(t, t.indexOf('Emma'), 4); assert.equal(q.pre + q.hit + q.post, 'Så kom Emma inn.'); });
test('titler slutter ikke på småord', () => { for (const t of ['Jeg kom for sent til eksamen i et auditorium jeg aldri har sett.', 'Vi satt på toget og så var det noen som ropte på oss']) assert.ok(!/\s(?:i|et|en|og|på|var|som|det)$/i.test(makeTitle(t)), makeTitle(t)); });
test('navn som alltid står først i setningen', () => { const s = collectNames([{ text: 'Emma lo. Huset brant.' }, { text: 'Emma gikk. Huset var tomt. Kanskje.' }, { text: 'Kanskje. Krokodillen sov.' }, { text: 'Krokodillen kom. En krokodillen.' }]); assert.deepEqual([...s], ['Emma']); });
