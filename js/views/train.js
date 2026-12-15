import { h, icon, plural, today, fmt } from '../util.js';
import { sheet, toast, layer, shareFile } from '../ui.js';
import * as S from '../store.js';
import { st } from '../store.js';
import { watchList, checkOfDay, mildDreams, mildSign, goal, GOALS, icsFile } from '../coach.js';
import { reduced } from '../sky.js';
import { openSign } from './signs.js';

export function trainView() {
  const g = goal(), c = checkOfDay(), watch = watchList(3), day = today(), todays = st.practice.filter(p => p.type === 'rc' && p.date === day).length, total = st.practice.filter(p => p.type === 'rc').length, eve = st.practice.filter(p => p.type !== 'rc').length;
  const dots = h('div', { class: 'dots' + (g.n > 10 ? ' small' : ''), role: 'img', 'aria-label': `${g.have} av ${g.n}` }, Array.from({ length: g.n }, (_, i) => h('i', { class: i < g.have ? 'on' : '' })));
  return [h('header', { class: 'top' }, h('h1', null, 'Trening')), h('div', { class: 'stack' },
    h('section', { class: 'card evening' }, h('div', { class: 'grow' }, h('h2', null, 'Kveldsøvelsen'), h('p', null, 'Gå inn i en god drøm i tankene, og oppdag at du drømmer. To minutter i senga.'), h('div', { class: 'row-btns' }, h('button', { class: 'btn primary', onclick: () => openMild() }, 'Start'), h('button', { class: 'btn ghost', onclick: () => openMild(true) }, 'Bare 20 sekunder'))), h('span', { class: 'bigmoon', 'aria-hidden': 'true' })),
    h('section', { class: 'card' }, h('small', null, c.sign ? `Dagens sjekk, fra tegnet «${c.sign}»` : 'Dagens sjekk'), h('p', { class: 'ask' }, c.ask), h('p', null, `Spør deg selv ${c.when}. ${c.test}`), h('button', { class: 'btn soft wide', onclick: async () => { const p = await S.logPractice('rc', c.key); toast('Telt. Mente du spørsmålet på ordentlig?', { action: 'Angre', onAction: () => S.undoPractice(p) }); } }, icon('check', 20), todays ? `Jeg sjekket (${todays} i dag)` : 'Jeg sjekket')),
    h('section', { class: 'card' }, h('div', { class: 'sec-head' }, h('h3', null, 'Ukas mål'), h('button', { class: 'link', onclick: goalSheet }, 'Bytt')), h('p', null, g.name), dots, h('p', { class: 'muted' }, g.raw >= g.n ? 'Nådd. Resten av uka er bonus.' : g.have ? `${g.have} av ${g.n}. Uka varer til søndag.` : 'Nytt mål hver mandag. Det som ikke ble gjort, følger ikke med.')),
    h('section', null, h('h2', null, 'Vær ekstra våken for dette'), h('p', { class: 'muted' }, watch.some(w => w.n) ? 'Hentet fra det som går igjen i drømmene dine.' : 'Gode sjekker til å begynne med. De blir personlige når du har noen drømmetegn.'), h('div', { class: 'rows' }, watch.map(w => h(w.key ? 'button' : 'div', { class: 'watch', onclick: w.key ? () => openSign(w.key) : null }, h('span', { class: 'grow' }, h('b', null, w.ask), h('small', null, w.when[0].toUpperCase() + w.when.slice(1))), w.key && icon('next', 18))))),
    h('section', { class: 'card' }, h('h3', null, 'Påminnelser på telefonen'), h('p', null, 'Legg sjekkene i Kalender-appen, så får du et varsel med ditt eget spørsmål.'), h('button', { class: 'btn soft', onclick: reminders }, icon('bell', 20), 'Sett opp')),
    (total > 0 || eve > 0) && h('p', { class: 'fine' }, `Totalt ${plural(total, 'sjekk', 'sjekker')} og ${plural(eve, 'kveldsøvelse', 'kveldsøvelser')}. Tallet går bare oppover.`))];
}
function goalSheet() {
  sheet('Ukas mål', ({ close }) => [h('p', { class: 'lead' }, 'Velg noe du klarer på en dårlig uke.'), Object.entries(GOALS).map(([k, g]) => h('div', { class: 'field' }, h('span', { class: 'scale-name' }, { rc: 'Virkelighetssjekker', nights: 'Morgener med drømmer', mild: 'Kveldsøvelser' }[k]), h('div', { class: 'chips big' }, g.sizes.map(n => h('button', { class: 'chip ' + (st.settings.goal?.type === k && st.settings.goal?.n === n ? 'on' : 'off'), onclick: () => { S.set({ goal: { type: k, n } }); close(); } }, n))))), h('button', { class: 'btn ghost', onclick: () => { S.set({ goal: null }); close(); } }, 'La appen velge, litt forskjellig hver uke')]);
}
function reminders() {
  let times = [...st.settings.reminders];
  sheet('Påminnelser', ({ redraw }) => [h('p', { class: 'lead' }, 'Velg Kalender i delingsmenyen, eller lagre i Filer og åpne filen derfra. Trykk så «Legg til alle».'), h('div', { class: 'times' }, times.map((t, i) => h('div', { class: 'timerow' }, h('input', { class: 'input', type: 'time', value: t, 'aria-label': `Tidspunkt ${i + 1}`, onchange: e => { if (e.target.value) times[i] = e.target.value; } }), h('button', { class: 'iconbtn', 'aria-label': 'Fjern', onclick: () => { times.splice(i, 1); redraw(); } }, icon('close', 20))))), times.length < 6 && h('button', { class: 'btn ghost', onclick: () => { times.push('12:00'); redraw(); } }, 'Legg til et tidspunkt'),
    h('button', { class: 'btn primary wide', disabled: !times.length, onclick: async () => { times.sort(); const p = shareFile('virkelighetssjekk.ics', 'text/calendar', icsFile(times)); S.set({ reminders: times }); await p; } }, 'Legg i Kalender'), h('p', { class: 'fine' }, 'Spørsmålene hentes fra tegnene dine nå. Navn på personer blir ikke med i kalenderen.')]);
}

/** MILD før leggetid. Krever ingen vekking. Starter alltid fra en hyggelig eller nøytral drøm. */
export function openMild(short = false) {
  const pool = mildDreams(); let di = 0, step = 0, timer = null; const box = h('div', { class: 'mild' });
  const el = h('div', { class: 'compose mildwrap' }, h('header', { class: 'compose-head' }, h('button', { class: 'iconbtn', 'aria-label': 'Lukk', onclick: () => api.close() }, icon('close')), h('span', { class: 'grow' })), box);
  const api = layer(el, { kind: 'full', label: 'Kveldsøvelse', onClose: () => { clearInterval(timer); S.emit(); } });
  const btn = (t, fn, cls = 'primary') => h('button', { class: `btn ${cls} wide`, onclick: fn }, t), go = n => { clearInterval(timer); step = n; draw(); };
  const breathe = (secs, after) => { const ring = h('div', { class: 'breath' + (reduced() ? ' still' : '') }, h('i'), h('span')), txt = ring.lastChild; let left = secs; const tick = () => { txt.textContent = left > 0 ? (Math.floor((secs - left) / 5) % 2 ? 'pust ut' : 'pust inn') : 'ferdig'; if (left-- <= 0) { clearInterval(timer); after?.(); } }; tick(); timer = setInterval(tick, 1000); return ring; };
  const done = async () => { clearInterval(timer); await S.logPractice(short ? 'intent' : 'mild', null); const n = st.practice.filter(p => p.type !== 'rc').length; box.replaceChildren(h('div', { class: 'mild-in' }, h('span', { class: 'bigmoon' }), h('h2', null, 'Natta.'), h('p', null, 'La setningen være det siste du tenker på. Når du våkner, ligg stille et øyeblikk før du åpner appen.'), h('p', { class: 'muted' }, `Øvelse nummer ${n}.`)), h('div', { class: 'mild-foot' }, btn('Lukk', () => api.close(), 'soft'))); };
  const intention = () => { box.replaceChildren(h('div', { class: 'mild-in' }, breathe(20), h('p', { class: 'muted' }, 'Si det rolig til deg selv tre ganger. Prøv å mene det.'), h('p', { class: 'mantra' }, 'Neste gang jeg drømmer, husker jeg at jeg drømmer.')), h('div', { class: 'mild-foot' }, btn('Ferdig', done))); };
  function draw() {
    const d = pool[di], sign = d && mildSign(d);
    if (short || step === 2) return intention();
    if (step === 0) return box.replaceChildren(h('div', { class: 'mild-in' }, h('p', { class: 'muted' }, 'Steg 1 av 3'), h('h2', null, d ? 'Gå tilbake hit' : 'Tenk på en god drøm'), d ? h('div', { class: 'mild-dream' }, h('b', null, d.title), h('p', null, d.text.slice(0, 260) + (d.text.length > 260 ? ' …' : '')), h('small', null, fmt(d.nightDate, 'full'))) : h('p', null, 'Velg en drøm som var hyggelig eller helt vanlig, eller finn på en. Et sted, et lys, noen du liker.')), h('div', { class: 'mild-foot' }, btn('Jeg har den', () => go(1)), pool.length > 1 && btn('Vis en annen', () => { di = (di + 1) % pool.length; draw(); }, 'ghost')));
    box.replaceChildren(h('div', { class: 'mild-in' }, h('p', { class: 'muted' }, 'Steg 2 av 3'), breathe(60), h('h2', null, 'Se det for deg'), h('p', null, sign ? ['Lukk øynene. Du er der igjen. Så legger du merke til det: ', h('b', null, sign), '.'] : 'Lukk øynene. Du er der igjen. Så legger du merke til noe som ikke stemmer.'), h('p', null, 'Da skjønner du at du drømmer. Se deg rundt, rolig. Hva gjør du nå?')), h('div', { class: 'mild-foot' }, btn('Videre', () => go(2))));
  }
  draw();
}
