import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { tidy, sameStory, typoMap } from '../js/tidy.js'; import { parseText } from '../js/importer.js';
test('retter trøtte morgenfingre', () => {
  for (const [a, b] of [['jge drømet at jge vra på skloen.plutslig vra jeg i en heis', 'Jeg drømte at jeg var på skolen. Plutselig var jeg i en heis'], ['jeg viste ikek hvor jeg vra , og mamma vra der', 'Jeg viste ikke hvor jeg var, og mamma var der'], ['inatt  falt jeg', 'I natt falt jeg'], ['vi gikk gjenom skogen. det var mørkt', 'Vi gikk gjennom skogen. Det var mørkt']]) assert.equal(tidy(a).text, b);
});
test('lar riktig tekst være i fred', () => {
  const demo = [...readFileSync('js/demo.js', 'utf8').matchAll(/\['([A-ZÆØÅ][^']{30,})'/g)].map(m => m[1]); assert.ok(demo.length > 15);
  for (const t of [...demo, 'Vi møttes kl. 10.30, f.eks. ved ca. tre bord.', 'Jeg så Vra og Ikek i Skloen.', 'Det var … rart ... tenkte jeg.', 'Eg veit ikkje kvar eg var.', 'I was in a castle with Emma. She said no.', 'NTNU og NRK']) assert.deepEqual(tidy(t), { text: t, n: 0 });
  for (const [k, v] of typoMap()) assert.ok(k !== v && v);
});
test('KI-rettelse godtas når det bare er skrivefeil', () => {
  for (const [a, b] of [['jge va i en hies og de var mørt', 'Jeg var i en heis, og det var mørkt.'], ['igår drømte jeg om ihvertfall tre katter', 'I går drømte jeg om i hvert fall tre katter.'], ['emma kom på bessøk å vi spite kake sammen i hagen', 'Emma kom på besøk, og vi spiste kake sammen i hagen.']]) assert.ok(sameStory(a, b), b);
});
test('KI-rettelse forkastes når innholdet endres', () => {
  const a = 'Jeg var i en heis med Emma. Han sa at jeg ikke måtte gå. Det var 3 dører.';
  for (const b of ['Jeg var i en heis med Emma. Han sa at jeg måtte gå. Det var 3 dører.', 'Jeg var i en heis med Emma. Hun sa at jeg ikke måtte gå. Det var 3 dører.', 'Jeg var i en heis med Anna. Han sa at jeg ikke måtte gå. Det var 3 dører.', 'Jeg var i en heis med Emma. Han sa at jeg ikke måtte gå. Det var 5 dører.', a + ' Så fløy vi ut av vinduet og over hele byen.', 'En drøm om å sitte fast.', '', 'Jeg var i en heis med Emma.']) assert.ok(!sameStory(a, b), b);
});
test('«Uten dato» starter en ny drøm uten dato', () => { const r = parseText('12. mars 2024\nDrøm 1:\nEn.\nUten dato\nDrøm:\nTo.'); assert.deepEqual(r.items.map(i => [i.nightDate, i.text]), [['2024-03-12', 'En.'], [null, 'To.']]); });
