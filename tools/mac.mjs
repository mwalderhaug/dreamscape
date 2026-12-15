// Morgenjobben på Mac-en. node tools/mac.mjs les|ferdig [mappe]
// «les» finner nye drømmer og papirsider, og legger oppgavene i arbeidsmappen. Claude skriver svar.json. «ferdig» kontrollerer svarene og lager filen telefonen henter.
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync, renameSync, rmSync } from 'node:fs'; import { homedir } from 'node:os'; import { join } from 'node:path'; import { execFileSync } from 'node:child_process';
import { st, refreshNames, sorted } from '../js/store.js'; import { READ, READ_SCHEMA, BIG, BIG_SCHEMA, readInput, checkReading, journalInput, checkJournal, weeklyDue } from '../js/deep.js'; import { transcribePrompt } from '../js/ai.js';
const cmd = process.argv[2], dir = process.argv[3] || join(homedir(), 'Library/Mobile Documents/com~apple~CloudDocs/Dreamscape'), work = process.env.DS_WORK || join(homedir(), 'Library/Application Support/Dreamscape'), ark = join(dir, 'Arkiv'), pages = join(dir, 'Sider');
for (const d of [work, ark, pages]) mkdirSync(d, { recursive: true });
const MAX = 10, fix = d => !d.importId && !d.noFix, BUDGET = 90000, p = f => join(work, f), save = (f, x) => writeFileSync(p(f), JSON.stringify(x, null, 1));
const OUT = join(dir, 'Analyse til Dreamscape.json'), before = () => { try { return JSON.parse(readFileSync(OUT, 'utf8')); } catch { return { results: [], analyses: [] }; } };
const waiting = () => sorted().filter(d => !d.draft && !d.stub && !d.ai?.reading && d.text.trim().length >= 12).sort((a, b) => (a.source === 'historical') - (b.source === 'historical'));
function input(file) { const j = JSON.parse(readFileSync(file, 'utf8')); if (j.app !== 'dreamscape' || j.kind === 'analysis' || !Array.isArray(j.dreams)) return false; Object.assign(st, { dreams: j.dreams, signs: j.signs || [], analyses: j.analyses || [], nights: new Map() }); st.settings.ignored = j.settings?.ignored || []; refreshNames();
  // Det som alt er analysert, men ikke hentet på telefonen ennå, tas ikke på nytt.
  const prev = before(); for (const r of prev.results) { const d = st.dreams.find(x => x.id === r.id); if (d && !d.ai?.reading && (d.text === r.sent || d.text === r.fixed)) d.ai = { reading: r.reading }; }
  st.analyses = [...prev.analyses.filter(a => !st.analyses.some(x => x.id === a.id)), ...st.analyses].sort((a, b) => (a.at < b.at ? 1 : -1)); return true; }
const newest = () => readdirSync(dir).filter(f => /^dreamscape-.*\.json$/.test(f)).map(f => join(dir, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
if (cmd === 'les') {
  for (const f of ['oppgaver.json', 'svar.json', 'tilstand.json']) rmSync(p(f), { force: true });
  const file = newest().find(f => { try { return input(f); } catch { return false; } }), todo = file ? waiting().slice(0, MAX) : [], journal = file && weeklyDue();
  const imgs = readdirSync(pages).filter(f => /\.(heic|heif|jpe?g|png)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'nb', { numeric: true })).slice(0, 20), shots = imgs.map((f, i) => { const out = p(`side-${String(i + 1).padStart(2, '0')}.jpg`); execFileSync('sips', ['-s', 'format', 'jpeg', '-Z', '2000', join(pages, f), '--out', out], { stdio: 'ignore' }); return out; });
  if (!todo.length && !journal && !shots.length) { console.log('INGENTING NYTT'); process.exit(); }
  if (todo.length || journal) save('oppgaver.json', { instruks_drøm: READ, form_drøm: READ_SCHEMA, drømmer: todo.map(d => ({ id: d.id, inn: JSON.parse(readInput(d, fix).content) })), ...(journal ? { instruks_journal: BIG, form_journal: BIG_SCHEMA, journal: JSON.parse(journalInput(BUDGET).content) } : {}) });
  save('tilstand.json', { file: file || null, todo: todo.map(d => d.id), journal: !!journal, imgs });
  console.log(JSON.stringify({ drømmer: todo.length, journal: !!journal, oppgaver: todo.length || journal ? p('oppgaver.json') : null, svar: p('svar.json'), papirsider: shots, papirtekst: shots.length ? p('papir.txt') : null, ...(shots.length ? { instruks_papir: transcribePrompt } : {}) }, null, 1));
} else if (cmd === 'ferdig') {
  const t = JSON.parse(readFileSync(p('tilstand.json'), 'utf8')), day = new Date().toLocaleDateString('sv-SE'); let ok = 0, bad = [], analyses = [];
  if (t.file && (t.todo.length || t.journal)) {
    input(t.file); const left = waiting().length - t.todo.length, svar = JSON.parse(readFileSync(p('svar.json'), 'utf8')), results = [];
    for (const id of t.todo) { const d = st.dreams.find(x => x.id === id); try { const i = readInput(d, fix), r = checkReading(svar.drømmer?.[id] || {}, d, i, fix).res[0]; results.push({ id, sent: r.sent, fixed: r.fixed, title: r.title, signs: r.signs, reading: r.reading }); ok++; } catch (e) { bad.push(id + ': ' + e.message); } }
    if (t.journal) try { const i = journalInput(BUDGET); analyses = [checkJournal(svar.journal || {}, i.ids, i.n, 'mac')]; } catch (e) { bad.push('journal: ' + e.message); }
    const prev = before();
    if (results.length || analyses.length) writeFileSync(OUT, JSON.stringify({ app: 'dreamscape', kind: 'analysis', at: new Date().toISOString(), results: [...results, ...prev.results.filter(r => !t.todo.includes(r.id))].slice(0, 400), analyses: [...analyses, ...prev.analyses].slice(0, 6) }));
    if (!bad.length && left <= 0) for (const f of newest().filter(f => statSync(f).mtimeMs <= statSync(t.file).mtimeMs)) renameSync(f, join(ark, f.split('/').pop()));
  }
  if (t.imgs.length && existsSync(p('papir.txt'))) { writeFileSync(join(dir, `Gamle drømmer fra papir ${day}.txt`), readFileSync(p('papir.txt'), 'utf8').trim() + '\n', { flag: 'a' }); mkdirSync(join(ark, 'Sider'), { recursive: true }); for (const f of t.imgs) renameSync(join(pages, f), join(ark, 'Sider', f)); }
  if (!bad.length) for (const f of readdirSync(work)) if (/^(oppgaver|svar|tilstand)\.json$|^papir\.txt$|^side-\d+\.jpg$/.test(f)) rmSync(p(f));
  console.log(JSON.stringify({ drømmer: ok, journal: analyses.length > 0, papirsider: t.imgs.length, feil: bad }, null, 1)); if (bad.length) process.exit(1);
} else { console.error('Bruk: node tools/mac.mjs les|ferdig [mappe]'); process.exit(1); }
