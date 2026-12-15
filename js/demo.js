// Oppdiktet eksempeljournal. Ligger i en egen database og blandes aldri med ekte drømmer.
import * as db from './db.js';
import * as S from './store.js';
import { st } from './store.js';
import { uid, rng, today, addDays, clock, dateOf } from './util.js';

const T = [
  ['Emma og jeg sto i heisen på den gamle skolen. Den gikk sidelengs, og ingen reagerte. Plutselig var vi på en strand, og det var natt.', 2], ['Jeg kom for sent til eksamen i et auditorium jeg aldri har sett. Bokstavene flyttet seg på arket, og jeg var stresset.', -3],
  ['Jeg fløy over byen, lavt over takene. Det føltes helt normalt der og da. Så skjønte jeg at jeg drømte.', 5, 2], ['Pappa kjørte toget, og vi skulle til hytta. Telefonen virket ikke. Plutselig var vi ute på havet.', 1],
  ['Jeg drømte at jeg våknet, sto opp og lagde kaffe. Klokka gikk baklengs.', 0, 1], ['Noen fulgte etter meg i skogen. Jeg løp fra dem, men fant ikke veien ut. Jeg var livredd.', -4],
  ['Emma hadde åpnet en butikk full av klokker. Alle viste forskjellig tid.', 3], ['Jeg var 12 år igjen og gikk på barneskolen, men Jonas fra jobben satt ved siden av meg.', 1],
  ['En stor bølge kom mot huset. Vannet var varmt, og jeg pustet under vann.', 2, 1], ['Jonas og jeg lette etter en bil i et parkeringshus uten ende. Vi fant ikke frem. Det ga ingen mening.', -1],
  ['Jeg var på skolen og hadde glemt hvorfor. Emma sa at jeg måtte se på hendene mine. Jeg hadde for mange fingre.', 3, 2], ['Mormor lagde vafler på hytta. Det luktet akkurat som før.', 4],
  ['Jeg sto på en scene uten tekst. Salen var full av katter, og katten snakket til meg.', 1], ['Vi krangla om noe i en heis. Plutselig sto jeg alene i en korridor.', -2],
  ['Jeg svevde mellom trærne i skogen, og styrte med hendene. Jeg visste at det var en drøm.', 5, 3], ['Toget stoppet midt på havet. Pappa var ikke redd, men jeg var det.', -2],
  ['Emma ringte, men telefonen virket ikke. Plutselig var jeg hjemme i barndomshjemmet.', -1], ['Et hus med rom jeg aldri har sett før. Bak en dør lå stranda.', 3],
];
export async function seed() {
  if (st.dreams.length) return;
  const r = rng(42), t = today(), signs = [['Emma', 'person'], ['Jonas', 'person'], ['Pappa', 'person', 'person:Pappa'], ['Skolen', 'place', 'place:Skolen'], ['Heisen', 'place', 'place:Heisen'], ['Havet', 'place', 'place:Havet']];
  for (const [name, cat, lib = null] of signs) st.signs.push({ id: uid(), name, cat, lib, aliases: [], createdAt: clock.now().toISOString() });
  const dreams = [], nights = [];
  for (let i = 150; i >= 0; i--) {
    const k = addDays(t, -i), p = i > 60 ? 0.5 : 0.74; if (i !== 0 && r() > p) { if (r() < 0.25) nights.push({ date: k, recall: 'none', sleepHours: null, sleepQuality: null, meds: {}, note: '' }); continue; }
    const n = i === 0 ? 2 : 1 + Math.floor(r() * (i > 60 ? 2 : 3.3)), q = 2 + Math.floor(r() * 4);
    nights.push({ date: k, recall: null, sleepHours: 5.5 + Math.round(r() * 7) / 2, sleepQuality: q, meds: r() < 0.22 ? { Melatonin: { took: false } } : {}, note: '' });
    for (let o = 1; o <= n; o++) { const [text, f, lu = 0] = T[Math.floor(r() * T.length)], at = dateOf(k); at.setHours(6 + o, Math.floor(r() * 59)); const blank = r() < 0.12;
      const d = S.newDream({ nightDate: k, order: o, text, recordedAt: at.toISOString(), vivid: blank ? null : Math.min(10, Math.max(1, Math.round(2.2 + (150 - i) / 55 + r() * 4 + (lu > 1 ? 1.5 : 0)))), feeling: blank ? null : Math.max(-5, Math.min(5, f + Math.round(r() * 2 - 1))), lucid: blank ? null : lu, draft: false, source: i > 100 ? 'historical' : 'new' }); dreams.push(d); }
  }
  await db.bulk('signs', st.signs); await db.bulk('nights', nights); nights.forEach(n => st.nights.set(n.date, n)); for (const d of dreams) S.applyMatches(d);
  const now = clock.now(); for (let i = 0; i < 34; i++) { const d = new Date(now - i * 14 * 36e5); st.practice.push({ id: uid(), ts: d.toISOString(), date: addDays(t, -Math.floor(i * 14 / 24)), type: i % 4 === 3 ? 'mild' : 'rc', sign: null }); } await db.bulk('practice', st.practice);
  await S.saveDreams(dreams); for (const d of dreams) for (const s of S.suggestions(d)) if (s.type === 'cat' && r() < 0.8) S.setMark(d, s.id, 'yes', 'user', s.q); await S.saveDreams(dreams);
  await S.set({ sleepLog: true, regime: [{ id: uid(), name: 'Melatonin', dose: '', when: 'Kveld', from: addDays(t, -150), to: null }], lastBackup: clock.now().toISOString() });
}
