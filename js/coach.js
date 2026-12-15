// Øvelser bygget på dine egne tegn. Krever aldri vekking om natten, mindre søvn eller endret medisin.
import { st, live, signInfo, sorted } from './store.js';
import { ranking, labelOf } from './insights.js';
import { today, weekStart, addDays, hash, diffDays, clock } from './util.js';
import { analyze } from './analyze.js';

// when: situasjonen · ask: spørsmålet · test: en sjekk som ofte feiler i drømmer
const BY_CAT = {
  shift: { when: 'når du kommer til et nytt sted', ask: 'Hvordan kom jeg hit?', test: 'Gå bakover i tankene, steg for steg. I en drøm stopper sporet fort.' },
  person: { when: 'når du møter eller tenker på noen fra drømmene dine', ask: 'Gir det mening at denne personen er her nå?', test: 'Hold for nesen og prøv å puste. I en drøm går det som regel.' },
  place: { when: 'når du er på et sted som går igjen i drømmene dine', ask: 'Er jeg her på ordentlig?', test: 'Les en tekst, se bort, og les den igjen. I drømmer endrer den seg ofte.' },
  emotion: { when: 'når du merker at noe kjennes sterkt', ask: 'Kan dette være en drøm?', test: 'Se på hendene dine og tell fingrene rolig.' },
  impossible: { when: 'når noe overrasker deg', ask: 'Kunne dette skjedd i virkeligheten?', test: 'Press en finger mot håndflaten. Forvent at den går gjennom.' },
  time: { when: 'når du ser på klokka', ask: 'Stemmer tiden?', test: 'Se bort og se på klokka en gang til. Hopper den, drømmer du.' },
  object: { when: 'når du tar opp telefonen', ask: 'Virker telefonen som den skal?', test: 'Les det som står på skjermen to ganger.' },
  identity: { when: 'når du ser deg i speilet', ask: 'Er dette meg, slik jeg er nå?', test: 'Se på hendene dine, og så i speilet igjen.' },
  memory: { when: 'når du setter deg ned et sted', ask: 'Hva gjorde jeg for ti minutter siden?', test: 'Klarer du ikke svare, sjekk om du drømmer.' },
  illogic: { when: 'når noe virker litt rart', ask: 'Hadde jeg reagert på dette i våken tilstand?', test: 'Hold for nesen og prøv å puste.' },
  falseawake: { when: 'hver gang du våkner', ask: 'Er jeg faktisk våken?', test: 'Gjør en sjekk før du står opp. Det tar fem sekunder.' },
  recurring: { when: 'når noe føles kjent', ask: 'Har jeg drømt dette før?', test: 'Se på hendene dine og tell fingrene rolig.' },
};
const BY_SCENE = {
  'Blir jaget': ['når du har det travelt eller går fort', 'Er det noen etter meg, eller drømmer jeg?'],
  'Faller': ['når du går i en trapp', 'Står jeg støtt på ordentlig?'],
  'Kommer for sent': ['når du er redd for å komme for sent', 'Er dette drømmen om å komme for sent?'],
  'Eksamen': ['når du tenker på en eksamen', 'Har jeg egentlig denne eksamenen?'],
  'Finner ikke veien': ['når du leter etter noe eller noen', 'Er det jeg som har gått feil, eller endrer stedet seg?'],
  'Flyr': ['når du hopper eller går ned en trapp', 'Blir jeg i lufta litt for lenge?'],
  'Krangel': ['når en samtale blir anspent', 'Ville vi snakket slik i virkeligheten?'],
  'Flom og bølger': ['når du er ved vann', 'Oppfører vannet seg som det skal?'],
  'Mister tenner': ['når du pusser tennene', 'Sitter de som de skal?'],
};
export function checkFor(key) {
  const info = key && signInfo(key); if (!info) return null;
  const base = BY_CAT[info.cat];
  if (!info.personal) return { key, sign: labelOf(key), ...base };
  const name = info.sign.name;
  if (info.cat === 'person') return { key, sign: name, when: `når du ser eller tenker på ${name[0].toLowerCase() + name.slice(1) === name.toLowerCase() && info.sign.lib ? name.toLowerCase() : name}`, ask: 'Gir det mening at vi møtes akkurat nå?', test: base.test };
  if (info.cat === 'place') return { key, sign: name, when: `når du er ved eller tenker på ${info.sign.lib ? name.toLowerCase() : name}`, ask: 'Hvordan kom jeg hit?', test: base.test };
  if (info.cat === 'emotion') return { key, sign: name, when: `når du kjenner ${name.toLowerCase()}`, ask: 'Kan dette være en drøm?', test: base.test };
  const sc = BY_SCENE[name];
  if (sc) return { key, sign: name, when: sc[0], ask: sc[1], test: base.test };
  return { key, sign: name, when: `når du ser eller tenker på ${info.sign.lib ? name.toLowerCase() : `«${name}»`}`, ask: 'Drømmer jeg nå?', test: base.test };
}
const BASIC = [
  { key: null, sign: null, when: 'når du går gjennom en dør', ask: 'Hvordan kom jeg hit?', test: BY_CAT.shift.test },
  { key: null, sign: null, when: 'når du ser på klokka', ask: 'Stemmer tiden?', test: BY_CAT.time.test },
  { key: null, sign: null, when: 'når du vasker hendene', ask: 'Drømmer jeg nå?', test: 'Se på hendene dine og tell fingrene rolig.' },
];
/** De tre viktigste situasjonene. Personlige tegn først, ett per kategori, så de ikke blir like. */
export function watchList(n = 3) {
  const rank = [...ranking(live(), 'personal').filter(r => r.n >= 2), ...ranking(live(), 'cats').filter(r => r.n >= 2)], out = [], cats = new Set(), spent = new Set(st.signs.map(x => x.cat));
  for (const r of rank) { if (cats.has(r.cat) || (!r.personal && spent.has(r.cat))) continue; const c = checkFor(r.key); if (!c) continue; cats.add(r.cat); out.push({ ...c, n: r.n }); if (out.length === n) break; }
  for (const b of BASIC) { if (out.length >= n) break; if (!out.some(o => o.ask === b.ask)) out.push({ ...b, n: 0 }); }
  return out;
}
/** Dagens sjekk: én om gangen, bytter hver dag. */
export function checkOfDay() { const l = watchList(3); return l[hash(today()) % l.length]; }

/** En hyggelig eller nøytral drøm til visualisering. Aldri mareritt eller tunge drømmer. */
export function mildDreams() {
  const heavy = d => d.nightmare === true || (d.feeling != null && d.feeling < 0)
    || (d.feeling == null && analyze(d.text, {}).personal.some(p => /^emotion:(Frykt|Sorg|Skam|Sinne|Stress|Skyld)|^recurring:(Blir jaget|Krig|Mister|Flom)/.test(p.id)));
  const ok = sorted(live().filter(d => d.text.trim().length > 25 && !d.stub && !heavy(d)));
  const score = d => (d.signs.some(m => m.state === 'yes') ? 2 : 0) + (d.feeling || 0) / 3 + (d.vivid || 0) / 10 + (d.nightDate && diffDays(today(), d.nightDate) < 60 ? 1 : 0);
  return ok.sort((a, b) => score(b) - score(a)).slice(0, 8);
}
export function mildSign(d) {
  const m = d.signs.filter(x => x.state === 'yes').sort((a, b) => (b.k[0] === 'p') - (a.k[0] === 'p'))[0];
  if (m) return m.k[0] === 'p' ? labelOf(m.k) : `«${m.q || labelOf(m.k)}»`;
  const a = analyze(d.text, {}); const hit = a.cats[0] || a.personal[0];
  return hit ? `«${hit.q}»` : null;
}

// ---- Ukas mål. Starter på nytt hver mandag uten å telle som tap.
export const GOALS = {
  rc: { name: n => `Sjekk virkeligheten ${n} ganger`, sizes: [5, 10, 20], count: f => st.practice.filter(p => p.type === 'rc' && p.date >= f).length },
  nights: { name: n => `Skriv ned drømmer ${n} morgener`, sizes: [2, 3, 5], count: f => new Set(live().filter(d => d.nightDate >= f && d.source !== 'historical').map(d => d.nightDate)).size },
  mild: { name: n => `Gjør kveldsøvelsen ${n} kvelder`, sizes: [2, 3, 5], count: f => new Set(st.practice.filter(p => p.type !== 'rc' && p.date >= f).map(p => p.date)).size },
};
export function goal() {
  const wk = weekStart(today()), g = st.settings.goal;
  const auto = ['nights', 'rc', 'mild'][Math.floor(new Date(wk).getTime() / 6048e5) % 3];
  const type = g?.type || auto, n = g?.n || GOALS[type].sizes[0];
  return { type, n, have: Math.min(n, GOALS[type].count(wk)), raw: GOALS[type].count(wk), name: GOALS[type].name(n), chosen: !!g, ends: addDays(wk, 6) };
}

/** Påminnelser som kalenderfil. En webapp kan ikke varsle på klokkeslett uten en server, men Kalender kan. */
export function icsFile(times) {
  const list = watchList(3), d = clock.now(), p = n => String(n).padStart(2, '0');
  const day = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`, stamp = d.toISOString().replace(/[-:]|\.\d+/g, '');
  const esc = t => t.replace(/[\;,]/g, m => '\\' + m);
  const ev = times.map((t, i) => {
    const [hh, mm] = t.split(':'), c = list[i % list.length];
    return ['BEGIN:VEVENT', `UID:dreamscape-rc-${i}@lokal`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${hh}${mm}00`, `DTEND:${day}T${hh}${mm}00`, 'RRULE:FREQ=DAILY', `SUMMARY:${esc(c.ask)}`, `DESCRIPTION:${esc(c.test)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(c.ask)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n');
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dreamscape//NO', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR', ''].join('\r\n');
}
