// Registrering. Det viktigste i appen: ett trykk til du skriver, og hvert tastetrykk lagres.
import { h, icon, debounce, today, fmt, fmtNight, fmtTime, uid, num, plural, addDays } from './util.js';
import { layer, sheet, toast, scale, lucidPick, chip } from './ui.js';
import { CATS, CAT_KEYS } from './lexicon.js';
import { tidy } from './tidy.js';
import * as S from './store.js';
import { st } from './store.js';

const AFTER = ['Rolig', 'Glad', 'Lettet', 'Nostalgisk', 'Trist', 'Redd', 'Forvirret', 'Sliten', 'Opplagt', 'Uberørt'];
const hasContent = d => !!(d.text.trim() || d.vivid != null || d.feeling != null || d.lucid != null || d.signs.some(x => x.state === 'yes'));

/** Holder laget over tastaturet på iPhone, der bare det synlige utsnittet krymper. */
function followViewport(el) {
  const vv = visualViewport; if (!vv) return () => {};
  const fit = () => { const kb = innerHeight - vv.height > 120, gap = kb ? 0 : parseFloat(document.documentElement.style.getPropertyValue('--gap')) || 0; el.style.setProperty('--vh', vv.height + gap + 'px'); el.style.setProperty('--vt', vv.offsetTop + 'px'); el.classList.toggle('kb', kb); };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit();
  return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); };
}

function dictation(area, onText) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null, btn;
  const tip = () => { area.focus(); toast('Trykk på mikrofonen på tastaturet og snakk. Teksten lagres mens du prater.'); };
  const stop = () => { rec?.stop(); };
  btn = h('button', { class: 'mic', 'aria-label': 'Snakk inn drømmen', 'aria-pressed': 'false', onclick: () => {
    if (rec) return stop(); if (!SR || !st.settings.dictation) return tip();
    let base = area.value && !/\s$/.test(area.value) ? area.value + ' ' : area.value; rec = new SR(); rec.lang = 'nb-NO'; rec.continuous = true; rec.interimResults = true;
    rec.onresult = e => { let fin = '', tmp = ''; for (let i = 0; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript) : (tmp += e.results[i][0].transcript)); area.value = base + (fin + tmp).replace(/^\s+/, ''); onText(); };
    rec.onerror = e => { if (e.error === 'no-speech' || e.error === 'aborted') return; S.set({ dictation: false }); tip(); };
    rec.onend = () => { rec = null; btn.setAttribute('aria-pressed', 'false'); };
    try { rec.start(); btn.setAttribute('aria-pressed', 'true'); } catch { rec = null; tip(); }
  } }, icon('mic'));
  return { btn, stop };
}

/** Må kalles rett fra et trykk, ellers åpner ikke iPhone tastaturet. */
export function openComposer({ dream = null, nightDate = null, focus = true, queue = [], old = false, onClose } = {}) {
  const OLD = { source: 'historical', recordedAt: null };
  let d = dream || S.newDream(old ? { nightDate: null, order: 1, ...OLD } : nightDate ? { nightDate } : {}), fresh = !dream, wasStub = !!dream?.stub, saved = 0, fixes = 0;
  const before = dream ? structuredClone(dream) : null;
  const area = h('textarea', { class: 'write', placeholder: 'Skriv det du husker. Stikkord holder.', rows: 5, 'aria-label': 'Drømmebeskrivelse', autocapitalize: 'sentences', spellcheck: 'true', autocorrect: 'on', lang: 'nb', enterkeyhint: 'enter' });
  const status = h('span', { class: 'status', 'aria-live': 'polite' }), who = h('button', { class: 'who', onclick: pickNight }), signsBox = h('div', { class: 'chips' }), rate = h('div', { class: 'rate' }), more = h('div');
  const body = h('div', { class: 'compose-body' }, h('div', { class: 'write-wrap' }, area), rate, h('section', { class: 'block' }, h('h3', null, 'Drømmetegn'), signsBox), more);
  const mic = dictation(area, () => changed());
  const nextBtn = h('button', { class: 'btn soft', onclick: () => finish(true) }, 'Lagre og neste drøm'), doneBtn = h('button', { class: 'btn primary', onclick: () => finish(false) }, 'Ferdig');
  const jump = h('button', { class: 'btn ghost jump', onclick: () => { area.blur(); setTimeout(() => rate.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); } }, 'Vurder', icon('down', 18));
  const el = h('div', { class: 'compose' }, h('header', { class: 'compose-head' }, h('button', { class: 'iconbtn', 'aria-label': 'Lukk. Teksten er lagret.', onclick: () => close() }, icon('close')), who, status), body, h('footer', { class: 'compose-foot' }, mic.btn, jump, nextBtn, doneBtn));
  const unfollow = followViewport(el);
  const api = layer(el, { kind: 'full', label: 'Registrer drøm', onClose: () => { unfollow(); mic.stop(); document.removeEventListener('visibilitychange', flush); removeEventListener('pagehide', flush); onClose?.(); S.emit(); dispatchEvent(new Event('compose-closed')); } });
  api.escape = () => close();

  const persist = debounce(async () => { if (!hasContent(d)) return; try { await S.saveDream(d, { quiet: true }); S.clearMirror(); status.textContent = 'Lagret'; } catch { status.textContent = 'Ikke lagret'; } }, 350);
  const paintSigns = debounce(drawSigns, 300);
  function flush() { if (document.visibilityState === 'hidden' || !document.hasFocus()) persist.flush(); }
  document.addEventListener('visibilitychange', flush); addEventListener('pagehide', flush);
  function changed() { d.text = area.value; grow(); if (d.text.trim()) S.mirror(d); status.textContent = d.text.trim() ? 'Lagrer …' : ''; persist(); paintSigns(); }
  function touched() { S.mirror(d); persist(); }
  function grow() { area.style.height = 'auto'; area.style.height = Math.max(area.scrollHeight + 4, 150) + 'px'; }
  area.addEventListener('input', changed);

  function head() {
    who.replaceChildren(h('b', null, fresh || d.draft ? (old ? 'Gammel drøm' : `Drøm ${d.order}`) : d.title || 'Drøm'), h('small', null, d.nightDate ? fmtNight(d.nightDate) : 'Uten dato. Trykk for å sette en', d.recordedAt && d.source !== 'historical' ? ` · ${fmtTime(d.recordedAt)}` : '', icon('down', 12)));
    nextBtn.hidden = !fresh && !queue.length; nextBtn.textContent = queue.length && !fresh ? 'Lagre og neste' : 'Lagre og neste drøm'; doneBtn.textContent = 'Ferdig';
  }
  function drawRate() {
    rate.replaceChildren(
      scale({ label: 'Livaktighet', kind: 'vivid', value: d.vivid, onChange: v => { d.vivid = v; touched(); } }),
      scale({ label: 'Følelse', kind: 'feeling', value: d.feeling, onChange: v => { d.feeling = v; touched(); } }),
      lucidPick({ value: d.lucid, onChange: v => { d.lucid = v; touched(); } }));
  }
  function drawSigns() {
    S.applyMatches(d); const on = d.signs.filter(x => x.state === 'yes').map(x => S.signInfo(x.k)).filter(Boolean), sug = S.suggestions(d).slice(0, 7);
    signsBox.replaceChildren(
      ...on.map(i => chip(i.personal ? i.sign.name : CATS[i.cat].name, i.cat, { state: 'on', onclick: () => { S.setMark(d, i.key, 'no'); touched(); drawSigns(); } })),
      ...sug.map(x => chip(x.name, x.cat, { state: 'sug', onclick: async () => { await S.accept(d, x); touched(); drawSigns(); } })),
      h('button', { class: 'chip add', onclick: () => pickSigns(d, () => { touched(); drawSigns(); }) }, icon('search', 17), 'Velg selv'));
    signsBox.parentElement.querySelector('.hint')?.remove();
    if (sug.length) signsBox.after(h('p', { class: 'hint' }, 'Stiplede er forslag fra ordene dine. Trykk for å ta dem med.'));
  }
  function drawMore(open = false) {
    const n = S.night(d.nightDate || today()), box = h('details', { class: 'more', open }, h('summary', null, 'Mer om drømmen', icon('down', 18)), h('div', { class: 'more-in' },
      scale({ label: 'Hvor mye husker du?', kind: 'recall', value: d.recall, onChange: v => { d.recall = v; touched(); } }),
      scale({ label: 'Hvor sterke var følelsene?', kind: 'intensity', value: d.intensity, onChange: v => { d.intensity = v; touched(); } }),
      h('div', { class: 'field' }, h('span', { class: 'scale-name' }, 'Da du våknet'), h('div', { class: 'chips' }, AFTER.map(a => { const b = h('button', { class: 'chip ' + (d.after.includes(a) ? 'on' : 'off'), 'aria-pressed': String(d.after.includes(a)), onclick: () => { d.after = d.after.includes(a) ? d.after.filter(x => x !== a) : [...d.after, a]; const on = d.after.includes(a); b.className = 'chip ' + (on ? 'on' : 'off'); b.setAttribute('aria-pressed', String(on)); touched(); } }, a); return b; }))),
      h('label', { class: 'set-row' }, h('span', { class: 'grow' }, h('b', null, 'Mareritt')), h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: d.nightmare === true, onchange: e => { d.nightmare = e.target.checked ? true : null; touched(); } })),
      d.nightDate && sleepFields(n),
      h('label', { class: 'field' }, h('span', { class: 'scale-name' }, 'Tittel'), h('input', { class: 'input', value: d.titleAuto ? '' : d.title, placeholder: d.text.trim() ? d.title || 'Lages av teksten din' : 'Lages av teksten din', maxlength: 80, oninput: e => { const v = e.target.value.trim(); d.titleAuto = !v; if (v) d.title = v; touched(); } })),
      d.original && d.original !== d.text && h('details', { class: 'tbl' }, h('summary', null, d.importId ? 'Originalteksten fra importen' : 'Slik du skrev den'), h('p', { class: 'orig' }, d.original))));
    more.replaceChildren(box);
  }
  function pickNight() {
    area.blur(); sheet('Hvilken natt?', ({ close: c }) => [!old && h('div', { class: 'chips big' }, [0, 1, 2, 3].map(i => { const k = addDays(today(), -i); return h('button', { class: 'chip ' + (d.nightDate === k ? 'on' : 'off'), onclick: () => { move(k); c(); } }, fmtNight(k)); })),
      h('label', { class: 'field' }, h('span', { class: 'scale-name' }, old ? 'Dagen du våknet' : 'Annen dato (dagen du våknet)'), h('input', { class: 'input', type: 'date', max: today(), value: d.nightDate || '', onchange: e => { if (e.target.value) { move(e.target.value); c(); } } })), (old || d.source === 'historical') && h('button', { class: 'btn ghost', onclick: () => { move(null); c(); } }, 'Vet ikke datoen')]);
  }
  function move(k) { if (k === d.nightDate) return; d.nightDate = k; d.order = Math.max(0, ...S.ofNight(k).filter(x => x !== d).map(x => x.order || 0)) + 1; touched(); head(); drawMore(more.querySelector('details')?.open); }

  function show(newD, isFresh) { d = newD; fresh = isFresh; wasStub = d.stub; area.value = d.text; status.textContent = ''; head(); drawRate(); drawSigns(); drawMore(); body.scrollTop = 0; requestAnimationFrame(grow); }

  async function finish(next) {
    if (!d.text.trim()) { if (next || hasContent(d)) { area.focus(); area.classList.remove('nudge'); void area.offsetWidth; area.classList.add('nudge'); toast('Ett ord er nok.'); return; } return close(); }
    persist.cancel(); const cur = d; const typedText = cur.text, t = !cur.importId && !cur.noFix && st.settings.tidy !== false ? tidy(cur.text) : { text: cur.text, n: 0 };
    if (t.n) cur.original ??= typedText; cur.text = t.text; cur.draft = false; cur.stub = false; S.applyMatches(cur); saved++; fixes += t.n;
    const after = fresh || queue.length ? queue.shift() : null, go = next && (fresh || after);
    if (go) { show(after || S.newDream({ nightDate: cur.nightDate, order: cur.order + 1, ...(old ? OLD : {}) }), !after); area.focus(); body.classList.remove('slide'); void body.offsetWidth; body.classList.add('slide'); status.textContent = old ? `${plural(saved, 'drøm', 'drømmer')} lagret` : `Drøm ${cur.order} er lagret`; }
    try { await S.saveDream(cur, { quiet: !!go }); S.clearMirror(); } catch { return; }
    dispatchEvent(new CustomEvent('dream-saved', { detail: cur }));
    if (!go) {
      api.close(); const what = dream && !wasStub && !before.draft && saved === 1 ? 'Endringene er lagret' : saved > 1 ? `${plural(saved, 'drøm', 'drømmer')} er på himmelen` : cur.nightDate ? 'Drømmen er på himmelen' : 'Drømmen er lagret';
      const undo = before && !wasStub && !before.draft ? () => S.saveDream(Object.assign(cur, before)) : fixes && saved === 1 ? () => { cur.text = typedText; cur.noFix = true; cur.original = null; return S.saveDream(cur); } : null;
      toast(what + (fixes ? `. Rettet ${plural(fixes, 'skrivefeil', 'skrivefeil')}` : ''), undo ? { action: undo && fixes && !before ? 'Angre rettingen' : 'Angre', onAction: undo } : {});
    }
  }
  async function close() {
    persist.cancel(); S.clearMirror();
    if (hasContent(d) && d.text.trim()) { S.applyMatches(d); if (!fresh && !d.draft) d.stub = wasStub; await S.saveDream(d); if (fresh) toast(`Lagret som utkast. Du finner den under ${d.nightDate === today() ? 'I dag' : 'Journal'}.`); }
    else if (st.dreams.includes(d)) { if (fresh) await S.dropDream(d); else Object.assign(d, before); }
    api.close();
  }
  show(d, fresh); if (focus) area.focus(); if (dream && focus) area.setSelectionRange(area.value.length, area.value.length);
  return api;
}

export function sleepFields(n) {
  const val = h('b'), q = h('div', { class: 'moons' });
  const paint = () => { val.textContent = n.sleepHours == null ? '–' : `${num(n.sleepHours)} t`; q.replaceChildren(...[1, 2, 3, 4, 5].map(i => h('button', { class: 'moonbtn' + (n.sleepQuality >= i ? ' on' : ''), 'aria-label': `Søvnkvalitet ${i} av 5`, 'aria-pressed': String(n.sleepQuality === i), onclick: () => { n.sleepQuality = n.sleepQuality === i ? null : i; S.saveNight(n); paint(); } }, icon('moon', 22)))); };
  const step = x => { const last = [...st.nights.values()].filter(y => y.sleepHours != null && y.date < n.date).sort((a, b) => (a.date < b.date ? 1 : -1))[0]?.sleepHours; n.sleepHours = n.sleepHours == null ? last ?? 7.5 : Math.min(16, Math.max(0, n.sleepHours + x)); S.saveNight(n); paint(); };
  paint();
  return h('div', { class: 'sleep' }, h('div', { class: 'sleep-row' }, h('span', { class: 'scale-name' }, 'Timer søvn'), h('div', { class: 'stepper' }, h('button', { 'aria-label': 'Mindre søvn', onclick: () => step(-0.5) }, '−'), val, h('button', { 'aria-label': 'Mer søvn', onclick: () => step(0.5) }, '+'))), h('div', { class: 'sleep-row' }, h('span', { class: 'scale-name' }, 'Søvnkvalitet'), q));
}

export const KINDS = [['person', 'Person'], ['place', 'Sted'], ['object', 'Ting'], ['recurring', 'Situasjon'], ['emotion', 'Følelse']];
export function pickSigns(d, onChange) {
  let q = ''; const list = h('div'), make = h('div');
  const input = h('input', { class: 'input', type: 'search', placeholder: 'Søk eller lag et nytt tegn', 'aria-label': 'Søk eller lag et nytt drømmetegn', oninput: e => { q = e.target.value.trim(); paint(); } });
  const tog = key => { const on = S.mark(d, key)?.state === 'yes'; S.setMark(d, key, on ? 'no' : 'yes'); onChange(); paint(); };
  function paint() {
    const low = q.toLowerCase(), mine = st.signs.filter(x => x.name.toLowerCase().includes(low)), cats = CAT_KEYS.filter(k => !low || (CATS[k].name + CATS[k].hint).toLowerCase().includes(low)), isOn = k => (S.mark(d, k)?.state === 'yes' ? 'on' : 'off');
    make.replaceChildren(); if (q && !st.signs.some(x => x.name.toLowerCase() === low)) make.append(h('div', { class: 'make' }, h('p', null, 'Lag «', h('b', null, q), '» som'), h('div', { class: 'chips' }, KINDS.map(([c, name]) => chip(name, c, { onclick: async () => { const sg = await S.addSign({ name: q, cat: c }); S.setMark(d, 'p:' + sg.id, 'yes'); const n = await S.tagAll(sg); onChange(); if (n > 0) toast(`Fant «${sg.name}» i ${plural(n, 'drøm', 'drømmer')} til`); input.value = q = ''; paint(); } })))));
    list.replaceChildren(...[mine.length > 0 && h('section', { class: 'block' }, h('h3', null, 'Mine tegn'), h('div', { class: 'chips' }, mine.map(x => chip(x.name, x.cat, { state: isOn('p:' + x.id), onclick: () => tog('p:' + x.id) })))),
      cats.length > 0 && h('section', { class: 'block' }, h('h3', null, 'Kategorier'), h('div', { class: 'catlist' }, cats.map(k => h('button', { class: 'cat ' + isOn('c:' + k), 'aria-pressed': String(isOn('c:' + k) === 'on'), onclick: () => tog('c:' + k) }, icon(CATS[k].icon, 22), h('span', null, h('b', null, CATS[k].name), h('small', null, CATS[k].hint)), isOn('c:' + k) === 'on' && icon('check', 20)))))].filter(Boolean));
  }
  paint(); return sheet('Drømmetegn', () => [input, make, list], { tall: true });
}

/** Stikkord først: én linje per drøm, så ingen glipper mens du skriver den første. */
export function openQuick() {
  const key = today(), rows = h('div', { class: 'quick' }); let items = [];
  const save = debounce(it => { if (it.d.text.trim()) S.saveDream(it.d, { quiet: true }).catch(() => {}); }, 300);
  const add = (focus = true) => {
    const it = { d: S.newDream({ nightDate: key, stub: true, order: Math.max(0, ...S.ofNight(key).map(x => x.order || 0), ...items.map(i => i.d.order)) + 1 }) };
    it.in = h('input', { class: 'input', placeholder: items.length ? 'Neste drøm …' : 'Heis, gammel skole, for sent …', 'aria-label': `Stikkord for drøm ${it.d.order}`, autocorrect: 'on', lang: 'nb', enterkeyhint: 'next', autocapitalize: 'sentences', oninput: () => { it.d.text = it.in.value; save.flush(); save(it); if (it === items.at(-1) && it.in.value.trim()) add(false); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); const n = items[items.indexOf(it) + 1]; if (n) n.in.focus(); } } });
    it.el = h('div', { class: 'qrow' }, h('span', { class: 'qn' }, it.d.order), it.in); items.push(it); rows.append(it.el); if (focus) it.in.focus();
  };
  const finish = async fill => {
    save.cancel(); const list = items.filter(i => i.d.text.trim()).map(i => i.d); for (const i of items) if (!i.d.text.trim() && st.dreams.includes(i.d)) await S.dropDream(i.d);
    if (!list.length) return api.close(); list.forEach(x => { x.draft = false; S.applyMatches(x); });
    if (fill) { api.close(); openComposer({ dream: list[0], queue: list.slice(1) }); S.saveDreams(list); } else { await S.saveDreams(list); api.close(); toast(`${plural(list.length, 'drøm', 'drømmer')} er sikret. Fyll ut når du vil.`); }
  };
  const el = h('div', { class: 'compose' }, h('header', { class: 'compose-head' }, h('button', { class: 'iconbtn', 'aria-label': 'Lukk', onclick: () => finish(false) }, icon('close')), h('div', { class: 'who' }, h('b', null, 'Stikkord først'), h('small', null, 'Én linje per drøm')), h('span', { class: 'status' })), h('div', { class: 'compose-body' }, rows), h('footer', { class: 'compose-foot' }, h('button', { class: 'btn soft', onclick: () => finish(false) }, 'Det holder nå'), h('button', { class: 'btn primary', onclick: () => finish(true) }, 'Fyll ut')));
  const un = followViewport(el), api = layer(el, { kind: 'full', label: 'Stikkord først', onClose: () => { un(); S.emit(); } }); api.escape = () => finish(false);
  add(true); return api;
}
export { fmt, uid };
