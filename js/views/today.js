import { h, icon, today, addDays, diffDays, dateOf, fmt, clock, plural, hash, cap } from '../util.js';
import { toast, quote } from '../ui.js';
import * as S from '../store.js';
import { st } from '../store.js';
import { heroSky, hills } from '../sky.js';
import { openComposer, openQuick, sleepFields } from '../compose.js';
import { pendingGroups, weeklyFact, lookBack, groupQuote, regimeOn } from '../insights.js';
import { checkOfDay } from '../coach.js';
import { dreamRow, openDream } from './dream.js';
import { openSign, openDeck, groupAsk } from './signs.js';
import { openMild } from './train.js';
import { openSettings, openNight, backupNow } from './settings.js';
import { openAnalysis } from './analysis.js';
import { macStep, sendToMac, fetchFromMac } from '../mac.js';

export const phase = (hr = clock.now().getHours()) => (hr < 4 ? 'night' : hr < 12 ? 'morning' : hr < 20 ? 'day' : 'evening');
let sky = null;
addEventListener('dream-saved', e => setTimeout(() => sky?.isConnected && sky.pulse(e.detail.id), 380));

export function todayView({ night }) {
  const key = today(), list = S.ofNight(key), ph = phase(), n = S.night(key), c = checkOfDay(), mildDone = st.practice.some(p => p.type !== 'rc' && p.date === key && new Date(p.ts).getHours() >= 18);
  const real = list.filter(d => !d.draft), date = cap(fmt(key, 'long'));
  let eyebrow = date, title, sub = null, act = null;
  if (ph === 'night' || ph === 'morning') {
    if (real.length) { title = 'Husker du én til?'; sub = `${plural(real.length, 'drøm', 'drømmer')} fra i natt er lagret.`; }
    else if (n.recall === 'none') { title = 'Helt greit.'; sub = 'Ingen drømmer i natt er også et svar. Kommer det noe, er det bare å skrive.'; }
    else title = 'Hva husker du?';
  } else if (ph === 'day') {
    title = c.ask; sub = `Prøv ${c.when}.`;
    act = h('button', { class: 'btn primary', onclick: async () => { const p = await S.logPractice('rc', c.key); toast(c.test, { action: 'Angre', onAction: () => S.undoPractice(p) }); } }, icon('check', 20), 'Jeg sjekket');
  } else {
    title = mildDone ? 'Sov godt.' : 'Klar for natten?'; sub = mildDone ? 'Kveldsøvelsen er gjort. Legg telefonen der du når den når du våkner.' : 'Kveldsøvelsen tar to minutter, i senga.';
    act = !mildDone && h('button', { class: 'btn primary', onclick: () => openMild() }, icon('moon', 20), 'Start kveldsøvelsen');
  }
  sky = heroSky({ night });
  const draft = list.find(d => d.draft);
  const write = h('button', { class: 'writebtn', onclick: () => openComposer(draft ? { dream: draft } : {}) }, h('span', null, draft ? `Fortsett på «${draft.title || 'utkastet'}»` : ph === 'day' || ph === 'evening' ? 'Skriv ned en drøm' : 'Skriv det du husker …'), icon('edit', 22));
  const early = ph === 'night' || ph === 'morning';
  const hero = h('section', { class: 'hero ph-' + ph }, sky, hills(), h('div', { class: 'hero-in' }, h('button', { class: 'iconbtn gear', 'aria-label': 'Innstillinger', onclick: () => openSettings() }, icon('gear')),
    h('p', { class: 'eyebrow' }, eyebrow), h('h1', null, title), sub && h('p', { class: 'sub' }, sub), act, write,
    early && h('div', { class: 'under' }, h('button', { class: 'link', onclick: () => openQuick() }, 'Flere? Ta stikkord først'), !real.length && n.recall !== 'none' && h('button', { class: 'link', onclick: async () => { await S.saveNight({ ...n, recall: 'none' }); toast('Notert. Netter uten drømmer teller også.', { action: 'Angre', onAction: () => S.saveNight({ ...S.night(key), recall: null }) }); } }, 'Husker ingenting'))));

  const out = [hero, h('div', { class: 'stack' })], stack = out[1], add = (...x) => stack.append(...x.filter(Boolean));
  if (list.length) add(h('section', null, h('h2', null, 'I natt'), h('div', { class: 'rows' }, list.map(d => dreamRow(d)))));
  if (!S.live().length) add(h('section', { class: 'first' }, h('h2', null, 'Himmelen er tom ennå'), h('p', null, 'Hver drøm du skriver ned blir en stjerne. Drømmer fra samme natt blir et stjernebilde. Ingenting forsvinner om du tar en pause.'), h('button', { class: 'btn soft', onclick: async () => (await import('./import.js')).openImport() }, icon('inbox', 20), 'Legg inn gamle drømmer')));
  if (st.settings.sleepLog) add(h('section', { class: 'card' }, sleepFields(structuredClone(n)), regimeOn(key).length > 0 && h('button', { class: 'set-row flat', onclick: () => openNight(key) }, icon('pill', 22), h('span', { class: 'grow' }, h('b', null, Object.keys(n.meds || {}).length ? 'Medisin: noe var annerledes' : 'Medisin: som vanlig'), h('small', null, 'Trykk bare hvis noe var annerledes i går')), icon('next', 18))));
  const fresh = st.analyses.find(a => !a.seen); if (fresh) add(h('button', { class: 'card cta', onclick: () => openAnalysis(fresh) }, h('span', { class: 'grow' }, h('b', null, 'Ukens analyse er klar'), h('small', null, fresh.themes.map(t => t.title).slice(0, 2).join(' og ') || 'Se hva som går igjen')), icon('next', 20)));
  add(nextThing(key));
  const f = weeklyFact(); if (f) add(h('button', { class: 'card fact', onclick: () => f.key && openSign(f.key), disabled: !f.key }, h('small', null, 'Ukens funn'), h('p', null, f.text)));
  const lb = lookBack(); if (lb) add(h('button', { class: 'card look', onclick: () => openDream(lb.d) }, h('small', null, lb.when), h('h3', null, lb.d.title), h('p', null, lb.d.text.slice(0, 180) + (lb.d.text.length > 180 ? ' …' : ''))));
  return out;
}

/** Høyst én oppgave om gangen. */
function nextThing(key) {
  const old = S.live().filter(d => (d.stub || d.draft) && d.nightDate && d.nightDate < key && diffDays(key, d.nightDate) <= 4).sort((a, b) => (a.nightDate < b.nightDate ? 1 : -1));
  if (old.length) return h('section', { class: 'card fill' }, h('h3', null, `${plural(old.length, 'stikkord kan', 'stikkord kan')} fylles ut`), h('p', null, old.slice(0, 3).map(d => d.title).join(', ')), h('div', { class: 'row-btns' }, h('button', { class: 'btn soft', onclick: async () => { for (const d of old) { d.stub = false; d.draft = false; } await S.saveDreams(old); toast('De blir som de er'); } }, 'La dem være'), h('button', { class: 'btn primary', onclick: () => openComposer({ dream: old[0], queue: old.slice(1) }) }, 'Fyll ut')));
  const step = macStep();
  if (step) return h('section', { class: 'card fill' }, h('h3', null, step === 'send' ? 'Send nattens drømmer til Mac-en?' : 'Hent analysen fra Mac-en'), h('p', null, step === 'send' ? 'Claude leser dem om morgenen.' : 'Den ligger i iCloud Drive, i mappen Dreamscape, når Mac-en er ferdig.'), h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: step === 'send' ? sendToMac : fetchFromMac }, step === 'send' ? 'Send' : 'Hent')));
  const groups = pendingGroups();
  if (groups.length && st.settings.hintSeen.ask !== key) {
    const g = groups[hash(key) % Math.min(groups.length, 3)], done = () => S.set({ hintSeen: { ...st.settings.hintSeen, ask: groups.length > 4 ? null : key } });
    return h('section', { class: 'card askcard' }, h('h3', null, groupAsk(g)), h('p', { class: 'muted' }, `Står i ${plural(g.dreams.length, 'drøm', 'drømmer')}.`), quote(groupQuote(g, g.dreams[0])), h('div', { class: 'row-btns' }, h('button', { class: 'btn soft', onclick: async () => { await S.rejectGroup(g); done(); } }, 'Nei'), h('button', { class: 'btn primary', onclick: async () => { await S.acceptGroup(g); done(); toast(`«${g.name}» er med i oversikten`); } }, 'Ja')), groups.length > 1 && h('button', { class: 'link', onclick: openDeck }, `Se alle ${groups.length} forslagene`));
  }
  const nw = S.live().filter(d => !st.settings.lastBackup || d.createdAt > st.settings.lastBackup).length;
  if (nw >= 25) return h('section', { class: 'card fill' }, h('h3', null, 'Ta en kopi av journalen?'), h('p', null, `${plural(nw, 'drøm', 'drømmer')} finnes bare på denne telefonen.`), h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: backupNow }, icon('share', 20), 'Lagre en kopi')));
  return null;
}
export { addDays, dateOf };
