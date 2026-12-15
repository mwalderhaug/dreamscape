import { h, icon, clock, today, debounce } from './util.js';
import * as S from './store.js';
import { st } from './store.js';
import { toast } from './ui.js';
import { openComposer } from './compose.js';
import { start as startAuto } from './auto.js';
import { todayView } from './views/today.js';
import { journalView } from './views/journal.js';
import { insightView } from './views/insight.js';
import { trainView } from './views/train.js';

const TABS = [['today', 'I dag', todayView], ['journal', 'Journal', journalView], ['insight', 'Innsikt', insightView], ['train', 'Trening', trainView]];
let tab = 'today', shownDay = null, shownHour = null; const scroll = {};
const view = document.getElementById('view'), nav = document.getElementById('nav');

export function isNight() { const s = st.settings.night; if (s !== 'auto') return s === 'on'; const d = clock.now(), m = d.getHours() * 60 + d.getMinutes(); return m >= 21 * 60 + 30 || m < 8 * 60; }
function theme() { const n = isNight(); document.documentElement.dataset.night = n ? '1' : '0'; document.querySelector('meta[name=theme-color]').content = n ? '#05060f' : '#0f1430'; return n; }

function render() {
  const night = theme(); shownDay = today(); shownHour = clock.now().getHours();
  const y = view.scrollTop, search = view.querySelector('input[type=search]') === document.activeElement; if (search) return; // ikke riv bort feltet mens du søker
  view.replaceChildren(...[TABS.find(t => t[0] === tab)[2]({ night })].flat().filter(Boolean)); view.scrollTop = y; view.dataset.tab = tab;
}
function go(id) { if (id === tab) { view.scrollTo({ top: 0, behavior: 'smooth' }); return; } scroll[tab] = view.scrollTop; tab = id; drawNav(); render(); view.scrollTop = scroll[id] || 0; view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); }
function drawNav() {
  const b = ([id, name]) => h('button', { class: 'tab', 'aria-current': id === tab ? 'page' : null, onclick: () => go(id) }, icon(id), h('span', null, name));
  nav.replaceChildren(b(TABS[0]), b(TABS[1]), h('button', { class: 'rec', 'aria-label': 'Skriv ned en drøm', onclick: () => { const d = S.ofNight(today()).find(x => x.draft); openComposer(d ? { dream: d } : {}); } }, icon('plus', 28)), b(TABS[2]), b(TABS[3]));
}

S.setErrorHandler(e => { console.error(e); toast(e?.name === 'QuotaExceededError' ? 'Telefonen er full, så drømmen ble ikke lagret. Frigjør plass og prøv igjen.' : 'Klarte ikke å lagre. Kopier teksten før du lukker appen.', { ms: 9000 }); });
S.subscribe(debounce(render, 0));
document.addEventListener('visibilitychange', () => { if (!document.hidden && (shownDay !== today() || shownHour !== clock.now().getHours())) render(); });
setInterval(() => { if (!document.hidden && document.documentElement.dataset.night !== (isNight() ? '1' : '0')) render(); }, 60000);

// iPhone melder for lav høyde når appen åpnes fra Hjem-skjermen: statuslinja trekkes fra selv om appen ligger under den.
// Høyere html-element får iPhone til å utvide hele flaten, også det som er festet til bunnen. Ikke flytt noe i tillegg.
let gap = 0;
function fillScreen() {
  const portrait = innerHeight > innerWidth, now = navigator.standalone && portrait ? screen.height - innerHeight : 0;
  if (now > 0 && now <= 100) gap = now; // beholdes når høyden er rettet, ellers ville den hoppet frem og tilbake
  document.documentElement.style.setProperty('--gap', (portrait ? gap : 0) + 'px');
}
fillScreen(); for (const e of ['resize', 'orientationchange', 'pageshow']) addEventListener(e, fillScreen);

async function boot() {
  const demo = new URLSearchParams(location.search).has('demo');
  try { await S.load({ demo }); } catch (e) {
    console.error(e); view.replaceChildren(h('div', { class: 'empty' }, h('h3', null, 'Får ikke åpnet lageret'), h('p', null, e?.message?.startsWith('Appen') ? e.message : 'Nettleseren slipper ikke appen til lagring. Er du i privat modus? Åpne appen i et vanlig vindu.'), h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Prøv igjen'))); return;
  }
  if (demo) { const { seed } = await import('./demo.js'); await seed(); document.body.prepend(h('div', { class: 'demobar' }, h('span', null, 'Eksempeldata, ikke dine drømmer'), h('button', { onclick: () => { location.href = './'; } }, 'Avslutt'))); document.body.classList.add('demo'); }
  drawNav(); render(); startAuto();
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').catch(e => console.warn('Uten offline-støtte:', e));
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Appen er oppdatert', { action: 'Last på nytt', onAction: () => location.reload() }); });
  }
}
boot();
