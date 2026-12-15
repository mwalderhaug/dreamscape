import { h, icon, today, fmt, plural, num, clock, fmtNight, uid, keyOf } from '../util.js';
import { sheet, toast, toggle, linkRow, seg, shareFile, copy, confirmSheet, chip } from '../ui.js';
import * as S from '../store.js';
import { st } from '../store.js';
import * as db from '../db.js';
import { regimeOn, pendingGroups } from '../insights.js';
import { sleepFields } from '../compose.js';
import { MODELS, estimate, analyzeWithClaude, manualPrompt, parseManual } from '../ai.js';
import { signed } from '../util.js';
import { CATS } from '../lexicon.js';
import { LUCID } from '../ui.js';
import { openSign, openDeck } from './signs.js';
import { dreamRow } from './dream.js';
import { applyAi, wantsFix } from '../auto.js';
import { monthlyCost } from '../deep.js';
import { sendToMac, fetchFromMac } from '../mac.js';
import { batches } from '../ai.js';

export const VERSION = '1.4.0';

export function openSettings() {
  const s = st.settings, api = sheet('Innstillinger', ({ redraw, close }) => {
    const trashN = st.dreams.filter(d => d.deletedAt).length;
    return [
      h('section', { class: 'block' }, h('h3', null, 'Nattlys'), h('p', { class: 'muted' }, 'Mørkere og varmere skjerm. Auto er på fra 21.30 til 08.00.'), seg([['auto', 'Auto'], ['on', 'Alltid'], ['off', 'Av']], s.night, v => S.set({ night: v }), 'Nattlys')),
      h('section', { class: 'block rows' }, toggle('Søvn og medisin', 'Egen logg, helt valgfri', s.sleepLog, async v => { await S.set({ sleepLog: v }); redraw(); }), s.sleepLog && linkRow('pill', 'Fast regime', regimeOn(today()).length ? regimeOn(today()).map(r => r.name).join(', ') : 'Legg inn det du tar fast, én gang', openRegime)),
      h('section', { class: 'block rows' }, h('h3', null, 'Journalen'), linkRow('star', 'Mine drømmetegn', plural(st.signs.length, 'tegn', 'tegn'), openMySigns), linkRow('inbox', 'Gamle drømmer', 'Lim inn, velg filer eller skriv dem inn', async () => (await import('./import.js')).openImport()), linkRow('share', 'Sikkerhetskopi og eksport', s.lastBackup ? 'Sist ' + fmt(s.lastBackup.slice(0, 10), 'full') : 'Ingen kopi ennå', openBackup), trashN > 0 && linkRow('trash', 'Papirkurv', plural(trashN, 'drøm', 'drømmer'), openTrash)),
      h('section', { class: 'block rows' }, h('h3', null, 'Hjelp med teksten'), toggle('Rett vanlige skrivefeil', 'Skjer på telefonen når du trykker Ferdig', s.tidy !== false, v => S.set({ tidy: v })), linkRow('insight', 'KI-analyse', s.ai.enabled ? (s.ai.auto ? 'På. Retter, finner tegn og mening' : 'På, når du ber om det') : 'Av. Ingenting sendes fra telefonen.', openAi)),
      h('section', { class: 'block rows' }, h('h3', null, 'Om'), linkRow('lock', 'Personvern', 'Hva som lagres, og hvor', openPrivacy), !st.demo && linkRow('journal', 'Se appen med eksempeldata', 'Oppdiktede drømmer, helt adskilt fra dine', () => { location.href = './?demo'; })),
      h('p', { class: 'fine center' }, `Dreamscape ${VERSION}`)];
  }, { tall: true }); return api;
}

function openMySigns() { sheet('Mine drømmetegn', () => [st.signs.length ? h('div', { class: 'chips' }, [...st.signs].sort((a, b) => a.name.localeCompare(b.name, 'nb')).map(x => chip(x.name, x.cat, { onclick: () => openSign('p:' + x.id) }))) : h('p', { class: 'lead' }, 'Ingen ennå. De dukker opp når du sier ja til forslag.'), pendingGroups().length > 0 && h('button', { class: 'btn soft wide', onclick: openDeck }, 'Se forslagene')], { tall: true }); }
function openTrash() { sheet('Papirkurv', ({ redraw, close }) => { const l = st.dreams.filter(d => d.deletedAt); return l.length ? [h('p', { class: 'muted' }, 'Trykk på en drøm for å hente den tilbake.'), h('div', { class: 'rows' }, l.map(d => dreamRow(d, async () => { await S.restore(d); toast('Drømmen er tilbake'); redraw(); }))), h('button', { class: 'btn ghost', onclick: () => confirmSheet('Tøm papirkurven?', `${plural(l.length, 'drøm', 'drømmer')} slettes for godt.`, 'Slett for godt', async () => { st.dreams = st.dreams.filter(d => !d.deletedAt); await db.bulkDel('dreams', l.map(d => d.id)); S.emit(); close(); }, true) }, 'Tøm papirkurven')] : h('p', { class: 'lead' }, 'Papirkurven er tom.'); }, { tall: true }); }
function openPrivacy() { sheet('Personvern', () => [h('div', { class: 'prose' }, h('p', null, 'Drømmene ligger bare på denne telefonen, i appens eget lager. Det finnes ingen konto, ingen server og ingen sporing.'), h('p', null, 'Appen er bygget slik at den bare kan kontakte to steder: stedet den lastes fra, og Anthropic hvis du slår på KI-analyse.'), h('p', null, 'Diktering skjer gjennom telefonen. Den følger innstillingene dine hos Apple.'), h('p', null, 'Sletter du appen fra Hjem-skjermen, slettes også drømmene. Ta derfor en sikkerhetskopi av og til. Kopien er en vanlig fil som kan leses av alle som får tak i den.'))]); }

// ---- Regime og avvik
const COMMON = ['Antihistamin', 'Concerta', 'D-vitamin', 'Elvanse', 'Escitalopram', 'Jern', 'Magnesium', 'Melatonin', 'Multivitamin', 'Omega-3', 'P-piller', 'Ritalin', 'Sertralin', 'Venlafaksin'];
export function openRegime() {
  sheet('Fast regime', ({ redraw }) => {
    const now = regimeOn(today()), free = COMMON.filter(c => !now.some(r => r.name === c)), inp = h('input', { class: 'input', placeholder: 'Noe annet', 'aria-label': 'Navn på noe annet' });
    const add = async name => { name = name.trim(); if (!name || now.some(r => r.name.toLowerCase() === name.toLowerCase())) return; await S.set({ regime: [...st.settings.regime, { id: uid(), name, dose: '', when: '', from: today(), to: null }] }); redraw(); };
    const change = async (r, patch) => { // En ny dose starter en ny periode, så historikken holder seg riktig.
      if (r.from === today() || !(r.dose || '').trim()) Object.assign(r, patch); else { r.to = today(); st.settings.regime.push({ ...r, ...patch, id: uid(), from: today(), to: null }); } await S.set({ regime: st.settings.regime }); redraw(); };
    return [h('p', { class: 'lead' }, 'Legges inn én gang og gjelder hver dag fremover. Etterpå trykker du bare når noe var annerledes.'),
      now.map(r => h('div', { class: 'med' }, h('div', { class: 'sec-head' }, h('b', null, r.name), h('button', { class: 'iconbtn', 'aria-label': `Avslutt ${r.name}`, onclick: async () => { if (r.from === today()) st.settings.regime = st.settings.regime.filter(x => x !== r); else r.to = today(); await S.set({ regime: st.settings.regime }); redraw(); } }, icon('close', 20))), h('div', { class: 'med-in' }, h('input', { class: 'input', value: r.dose, placeholder: 'Dose, valgfritt', 'aria-label': `Dose for ${r.name}`, onchange: e => change(r, { dose: e.target.value.trim() }) }), h('select', { class: 'input', 'aria-label': 'Når', onchange: e => { r.when = e.target.value; S.set({ regime: st.settings.regime }); } }, ['', 'Morgen', 'Dag', 'Kveld'].map(w => { const o = h('option', { value: w }, w || 'Når'); o.selected = r.when === w; return o; }))))),
      h('div', { class: 'field' }, h('span', { class: 'scale-name' }, 'Legg til'), h('div', { class: 'chips' }, free.map(c => chip(c, 'pill', { state: 'sug', onclick: () => add(c) })))), h('form', { class: 'addrow', onsubmit: e => { e.preventDefault(); add(inp.value); } }, inp, h('button', { class: 'btn soft', type: 'submit' }, 'Legg til'))];
  }, { tall: true });
}
export function openNight(key) {
  sheet(fmtNight(key), () => {
    const n = structuredClone(S.night(key)), list = regimeOn(key), save = () => S.saveNight(n); n.meds ||= {};
    return [sleepFields(n), list.length ? h('section', { class: 'block' }, h('h3', null, 'Dagen før'), h('p', { class: 'muted' }, 'Står det «som vanlig», trenger du ikke gjøre noe.'), list.map(r => { const other = h('input', { class: 'input', placeholder: 'Hvilken dose?', value: n.meds[r.name]?.dose || '', 'aria-label': `Annen dose av ${r.name}`, onchange: e => { n.meds[r.name] = { took: true, dose: e.target.value.trim() || 'annen' }; save(); } }), mode = () => (n.meds[r.name] ? (n.meds[r.name].took === false ? 'no' : 'dose') : 'ok'); other.hidden = mode() !== 'dose';
      return h('div', { class: 'med' }, h('div', { class: 'sec-head' }, h('b', null, r.name), h('small', null, [r.dose, r.when].filter(Boolean).join(', '))), seg([['ok', 'Som vanlig'], ['no', 'Tok ikke'], ['dose', 'Annen dose']], mode(), v => { if (v === 'ok') delete n.meds[r.name]; else n.meds[r.name] = v === 'no' ? { took: false } : { took: true, dose: 'annen' }; other.hidden = v !== 'dose'; save(); }, r.name), other); })) : h('button', { class: 'btn soft', onclick: openRegime }, 'Legg inn et fast regime')];
  }, { tall: true });
}

// ---- Kopi
const payload = () => ({ app: 'dreamscape', version: 1, exportedAt: clock.now().toISOString(), dreams: st.dreams.filter(d => !d.deletedAt), nights: [...st.nights.values()], signs: st.signs, practice: st.practice, imports: st.imports, analyses: st.analyses, settings: st.settings });
export async function backupNow() {
  const ok = await shareFile(`dreamscape-${today()}.json`, 'application/json', JSON.stringify(payload()));
  if (ok) { await S.set({ lastBackup: clock.now().toISOString() }); toast('Kopien er laget. Legg den i iCloud eller Filer.'); }
}
export function markdown() {
  const out = ['# Drømmejournal', '']; let cur;
  for (const d of S.sorted().reverse()) { if (d.nightDate !== cur) { cur = d.nightDate; out.push(`## ${cur ? `${fmt(cur, 'full')} (${cur})` : 'Uten dato'}`, ''); } const tags = d.signs.filter(x => x.state === 'yes').map(x => S.signInfo(x.k)).filter(Boolean).map(i => (i.personal ? i.sign.name : CATS[i.cat].name)), m = [d.vivid != null && `Livaktighet: ${d.vivid}/10`, d.feeling != null && `Følelse: ${signed(d.feeling)}`, d.lucid != null && `Lucid: ${LUCID[d.lucid][0]}`, d.nightmare && 'Mareritt: ja', tags.length && `Drømmetegn: ${tags.join(', ')}`].filter(Boolean); out.push(`### ${d.title || 'Drøm'}`, '', d.text, '', ...(m.length ? [m.join(' · '), ''] : [])); }
  return out.join('\n');
}
function openBackup() {
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); const r = await restoreBackup(j); toast(`Hentet ${plural(r, 'drøm', 'drømmer')} fra kopien`); } catch (err) { toast(err.message?.startsWith('Dette') ? err.message : 'Klarte ikke å lese filen.'); } e.target.value = ''; } });
  sheet('Sikkerhetskopi og eksport', () => [h('p', { class: 'lead' }, 'Alt ligger på telefonen. En kopi i iCloud gjør at du aldri mister journalen.'), h('div', { class: 'rows' }, linkRow('share', 'Lagre en full kopi', 'Alt, kan hentes inn igjen her', backupNow), linkRow('journal', 'Eksporter som lesbar tekst', 'Markdown, åpnes i Notater eller Word', () => shareFile(`drommejournal-${today()}.md`, 'text/markdown', markdown())), linkRow('inbox', 'Hent inn en kopi', 'Slås sammen med det du har. Ingenting overskrives av noe eldre.', () => file.click())), file]);
}
export async function restoreBackup(j) {
  if (j?.app !== 'dreamscape' || !Array.isArray(j.dreams)) throw new Error('Dette er ikke en kopi fra Dreamscape.');
  const newer = (a, b) => !b || (a.updatedAt || '') > (b.updatedAt || ''), dr = j.dreams.filter(d => d?.id && typeof d.text === 'string' && newer(d, S.byId(d.id))).map(d => ({ ...S.newDream(), ...d, after: d.after || [], signs: Array.isArray(d.signs) ? d.signs : [] }));
  const map = new Map(), sg = (j.signs || []).filter(x => { const same = st.signs.find(y => y.id !== x.id && y.name.toLowerCase() === x.name.toLowerCase()); if (same) map.set('p:' + x.id, 'p:' + same.id); return !same && !S.signById(x.id); });
  if (map.size) for (const d of dr) for (const m of d.signs) if (map.has(m.k)) m.k = map.get(m.k);
  const ni = (j.nights || []).filter(n => newer(n, st.nights.get(n.date))), pr = (j.practice || []).filter(p => !st.practice.some(x => x.id === p.id)), im = (j.imports || []).filter(p => !st.imports.some(x => x.id === p.id));
  await Promise.all([db.bulk('dreams', dr), db.bulk('signs', sg), db.bulk('nights', ni), db.bulk('practice', pr), db.bulk('imports', im), j.analyses?.length && db.put('kv', { key: 'analyses', value: [...st.analyses, ...j.analyses.filter(a => !st.analyses.some(x => x.id === a.id))].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 40) })]);
  if (j.settings && !S.live().length) await db.put('kv', { key: 'settings', value: { ...j.settings, hintSeen: {} } }); else if (j.settings?.regime?.length && !st.settings.regime.length) await S.set({ regime: j.settings.regime, sleepLog: j.settings.sleepLog });
  await S.load({ demo: st.demo }); S.emit(); return dr.length;
}

// ---- KI
export function openAi() {
  let busy = null, msg = '', left = '';
  const api = sheet('KI-analyse', ({ redraw }) => {
    const s = st.settings.ai, todo = S.sorted().filter(d => d.text.length > 20 && !d.ai && !d.draft && !d.stub), run = async () => {
      const key = await S.getSecret(); if (!key) { toast('Legg inn en nøkkel først.'); return; } const ctl = new AbortController(); busy = ctl; let done = 0, drop = 0, hits = 0, fixed = 0; redraw();
      try { for (const part of batches(todo)) { msg = `Leser ${done + part.length} av ${todo.length}`; redraw(); const r = await analyzeWithClaude({ key, model: s.model, dreams: part, known: st.signs.map(x => x.name), fix: wantsFix, signal: ctl.signal }); for (const x of r.res) hits += x.signs.length; drop += r.dropped; fixed += await applyAi(r.res, s.model); done += part.length; } msg = `Ferdig med ${plural(done, 'drøm', 'drømmer')}. ${fixed ? `Rettet skrivefeil i ${fixed}. ` : ''}${num(hits, 0)} forslag${drop ? `, og ${drop} uten gyldig sitat ble forkastet` : ''}.`; } catch (e) { msg = ctl.signal.aborted ? `Stoppet etter ${plural(done, 'drøm', 'drømmer')}.` : e.message; } busy = null; redraw(); };
    const inp = h('input', { class: 'input', type: 'password', autocomplete: 'off', placeholder: 'sk-ant-…', 'aria-label': 'API-nøkkel fra Anthropic' }), on = s.enabled && left;
    return [h('p', { class: 'lead' }, 'KI-en retter trøtte skrivefeil, finner drømmetegn, kobler drømmene sammen og foreslår hva de kan handle om. Én gang i uka får du en analyse av hele journalen.'),
      h('div', { class: 'notice' }, h('b', null, 'Dette sendes til Anthropic'), h('p', null, 'Teksten i drømmene dine, også de gamle, med datoer, vurderinger og navnene på tegnene. Aldri søvn eller medisin.')),
      !on && h('section', { class: 'block' }, h('h3', null, 'Gratis, via Mac-en din'), h('p', { class: 'muted' }, 'Claude på Mac-en leser drømmene hver morgen. Send dem til mappen Dreamscape i iCloud Drive, og hent analysen når den er klar.'), h('div', { class: 'row-btns' }, h('button', { class: 'btn soft', onclick: fetchFromMac }, 'Hent analysen'), h('button', { class: 'btn primary', onclick: sendToMac }, 'Send til Mac-en'))),
      !on && h('h3', null, 'Helautomatisk, med egen nøkkel'),
      !on && h('ol', { class: 'steps' }, h('li', null, h('p', null, 'Gå til platform.claude.com, lag en konto og fyll på litt kreditt. Abonnement på Claude eller ChatGPT gjelder ikke her.')), h('li', null, h('p', null, 'Velg API Keys, og lag en nøkkel.')), h('li', null, h('p', null, `Lim den inn her. Den blir bare på telefonen. Anslått pris med to drømmer om dagen er rundt ${num(monthlyCost(s.model), 0)} dollar i måneden.`), h('form', { class: 'field', onsubmit: async e => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; await S.setSecret(v); left = '1'; await S.set({ ai: { ...st.settings.ai, enabled: true, auto: true, fix: true, since: clock.now().toISOString() } }); toast('KI er på. Nye drømmer analyseres av seg selv.'); redraw(); } }, inp, h('button', { class: 'btn primary', type: 'submit' }, 'Slå på KI')))),
      on && h('section', { class: 'block rows' }, toggle('Analyser av seg selv', 'Nye drømmer når du er ferdig og har nett, og hele journalen hver uke', s.auto, async v => { await S.set({ ai: { ...st.settings.ai, auto: v, since: v ? clock.now().toISOString() : null } }); redraw(); }), toggle('Rett skrivefeil', 'Gjelder det du skriver her, aldri importerte tekster', s.fix !== false, v => S.set({ ai: { ...st.settings.ai, fix: v } }))),
      on && h('section', { class: 'block' }, h('h3', null, 'Modell'), seg(Object.entries(MODELS).map(([k, m]) => [k, m.note]), s.model, async v => { await S.set({ ai: { ...st.settings.ai, model: v } }); redraw(); }, 'Modell'), h('p', { class: 'hint' }, `${MODELS[s.model].name}, rundt ${num(monthlyCost(s.model), monthlyCost(s.model) < 1 ? 2 : 0)} dollar i måneden med to drømmer om dagen. Det er et anslag.`)),
      on && (busy ? h('button', { class: 'btn soft wide', onclick: () => busy.abort() }, 'Stopp') : h('button', { class: 'btn primary wide', disabled: !todo.length, onclick: () => confirmSheet('Sende drømmene?', `${plural(todo.length, 'drøm', 'drømmer')} sendes til Anthropic. KI-en leter etter drømmetegn i dem. Anslått pris er rundt ${num(Math.max(0.01, estimate(todo, s.model)), 2)} dollar.`, 'Send', run) }, todo.length ? `Finn tegn i ${plural(todo.length, 'drøm', 'drømmer')}` : 'Alle drømmer er gjennomgått')),
      msg && h('p', { class: 'lead', role: 'status' }, msg), msg && !busy && pendingGroups().length > 0 && h('button', { class: 'btn soft wide', onclick: openDeck }, 'Se forslagene'),
      h('details', { class: 'more' }, h('summary', null, 'Uten nøkkel', icon('down', 18)), h('div', { class: 'more-in' }, h('p', { class: 'muted' }, 'Kopier drømmene inn i Claude, ChatGPT eller en annen KI-app du har, og lim svaret inn igjen. Hele journalen analyserer du under Innsikt, Analyse.'), h('button', { class: 'btn soft', disabled: !todo.length, onclick: () => openManual(todo) }, 'Kopier og lim inn'))),
      on && h('button', { class: 'btn ghost', onclick: () => confirmSheet('Slå av KI?', 'Nøkkelen slettes fra telefonen. Analysene du har, blir værende.', 'Slå av', async () => { await S.setSecret(''); left = ''; await S.set({ ai: { ...st.settings.ai, enabled: false, auto: false } }); redraw(); }) }, 'Slå av og slett nøkkelen')];
  }, { tall: true, onClose: () => busy?.abort() });
  S.getSecret().then(k => { left = k ? '1' : ''; api.redraw(); });
}
function openManual(todo) {
  const part = todo.slice(0, 25), area = h('textarea', { class: 'input', rows: 6, placeholder: 'Lim inn svaret her', 'aria-label': 'Svar fra KI-appen' });
  sheet('Kopier og lim inn', ({ close }) => [h('ol', { class: 'steps' }, h('li', null, h('p', null, `Kopier instruksjonen. Den inneholder ${plural(part.length, 'drøm', 'drømmer')}.`), h('button', { class: 'btn soft', onclick: async () => toast((await copy(manualPrompt(part, st.signs.map(x => x.name), wantsFix))) ? 'Kopiert. Lim den inn i KI-appen.' : 'Klarte ikke å kopiere.') }, 'Kopier')), h('li', null, h('p', null, 'Lim den inn i KI-appen, og kopier hele svaret.')), h('li', null, h('p', null, 'Lim svaret inn her.'), area, h('button', { class: 'btn primary', onclick: async () => { try { const r = parseManual(area.value, part, wantsFix), f = await applyAi(r.res, 'manuell'); close(); toast(`${f ? `Rettet ${plural(f, 'drøm', 'drømmer')}. ` : ''}${r.res.reduce((n, x) => n + x.signs.length, 0)} forslag hentet${r.dropped ? `, ${r.dropped} forkastet` : ''}`); if (pendingGroups().length) openDeck(); } catch (e) { toast(e.message); } } }, 'Hent forslagene'))), todo.length > 25 && h('p', { class: 'fine' }, `Tar 25 om gangen. ${todo.length - 25} gjenstår etter denne.`)], { tall: true });
}
export { keyOf };
