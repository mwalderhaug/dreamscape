// Import av gamle journaler. Originalteksten lagres urørt; alt annet bygges oppå.
import { uid, hash, keyOf, clock } from './util.js';

const MON = ['jan(?:uar|uary)?', 'feb(?:ruar|ruary)?', 'mar(?:s|ch)?', 'apr(?:il)?', 'ma[iy]', 'jun[ie]?', 'jul[iy]?', 'aug(?:ust)?', 'sep(?:t|tember)?', 'o[kc]t(?:ober)?', 'nov(?:ember)?', 'de[sc](?:ember)?'];
const MONRE = `(?:${MON.join('|')})`;
const WD = '(?:(?:man|tirs|ons|tors|fre|lør|søn)dag|(?:mon|tues|wednes|thurs|fri|satur|sun)day|man|tir|ons|tor|fre|lør|søn|mon|tue|wed|thu|fri|sat|sun)';
const LEAD = `^[\\s#*_>\\-–—•\\[(]*(?:(?:dato|date)\\s*[:=]\\s*)?(?:natt(?:en)?\\s+(?:til|mot)\\s+)?(?:${WD}\\.?,?\\s+)?(?:den\\s+)?`;
const PATS = [
  { re: new RegExp(LEAD + '(\\d{4})[-./](\\d{1,2})[-./](\\d{1,2})(?:T\\S+)?(?!\\d)', 'iu'), f: m => [+m[1], +m[2], +m[3]] },
  { re: new RegExp(LEAD + '(\\d{1,2})\\s*[./-]\\s*(\\d{1,2})\\s*[./-]\\s*(\\d{4}|\\d{2})(?!\\d)', 'iu'), f: m => { let d = +m[1], mo = +m[2]; if (mo > 12 && d <= 12) [d, mo] = [mo, d]; return [yr(m[3]), mo, d]; } },
  { re: new RegExp(LEAD + `(?:\\d{1,2}\\.?\\s*[-–/]\\s*)?(\\d{1,2})\\.?\\s*(${MONRE})\\b\\.?,?\\s*(\\d{4}|['’]?\\d{2}(?![\\d:.]))?`, 'iu'), f: m => [m[3] ? yr(m[3].replace(/\D/g, '')) : null, monthOf(m[2]), +m[1]] },
  { re: new RegExp(LEAD + `(${MONRE})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b,?\\s*(\\d{4})?`, 'iu'), f: m => [m[3] ? +m[3] : null, monthOf(m[1]), +m[2]] },
  { re: new RegExp(LEAD + '(\\d{1,2})[./](\\d{1,2})\\.?(?=\\s*(?:[:–—]|-\\s|$))', 'iu'), f: m => [null, +m[2], +m[1]] },
];
const yr = t => { const n = +t; return n < 100 ? 2000 + n : n; };
const monthOf = t => MON.findIndex(x => new RegExp(`^${x}$`, 'i').test(t)) + 1;

/** Dato først på en linje. @returns {{y:number|null,m:number,d:number,rest:string}|null} */
export function lineDate(line) {
  for (const { re, f } of PATS) {
    const m = line.match(re); if (!m) continue;
    const [y, mo, d] = f(m);
    if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(y || 2024, mo, 0).getDate()) || (y && (y < 1950 || y > 2100))) continue;
    const rest = line.slice(m[0].length).replace(/^[\s*_\])]+/, '');
    if (!y && /^\p{Ll}/u.test(rest) && !/^kl/i.test(rest)) continue;
    return { y, m: mo, d, rest: rest.replace(/^[:,\-–—.)\s]+/, '') };
  }
  return null;
}
const NUMW = 'en|én|ei|to|tre|fire|fem|seks|sju|syv|åtte|one|two|three|four|five|six';
const HEAD = new RegExp(`^[\\s#*_>\\-–—•]*(?:drøm|dream)(?!\\p{L})\\s*(?:nr\\.?\\s*|#\\s*)?(\\d{1,2}|${NUMW})?(?!\\p{L})\\s*[*_]*\\s*(?:[:.)\\-–—]\\s*(.*)|)$`, 'iu');
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,}|={3,}|~{3,}|(?:\*\s){2,}\*)\s*$/;
const NUMBERED = /^\s*(?:\*\*)?(\d{1,2})[.)]\s+(\S.*)$/;

const take = (txt, re) => txt.match(re)?.[1];
export function readMeta(text) {
  const out = {};
  const v = take(text, /(?:^|\n)[\s*\-]*(?:livaktighet|vividness|tydelighet)\s*[:=]\s*(\d{1,2})(?:\s*\/\s*10)?/i); if (v != null && +v <= 10) out.vivid = +v;
  const l = take(text, /(?:^|\n)[\s*\-]*(?:lucid(?:ity)?|klardrøm|klarhet)\s*[:=]\s*(ja|nei|yes|no|[0-3])(?!\w)/i); if (l) out.lucid = /ja|yes/i.test(l) ? 2 : /nei|no/i.test(l) ? 0 : +l;
  if (/(?:^|\n)[\s*\-]*(?:mareritt|nightmare)\s*[:=]\s*(?:ja|yes)/i.test(text)) out.nightmare = true;
  return out;
}

/** mode: 'auto' (overskrifter og nummer) · 'para' (tomme linjer) · 'date' (én per dato) */
export function parseText(raw, { mode = 'auto', year = null, fileDate = null } = {}) {
  const lines = raw.replace(/\r\n?/g, '\n').replace(/ /g, ' ').split('\n'), blocks = [];
  let cur = { date: null, time: null, lines: [] };
  for (const line of lines) {
    if (/^[\s*_#]*(?:uten|ukjent) dato[\s*_:.]*$/i.test(line)) { blocks.push(cur); cur = { date: null, none: true, time: null, lines: [] }; continue; }
    const hit = line.length < 4000 ? lineDate(line) : null;
    if (hit) {
      if (cur.date || cur.lines.some(l => l.trim())) blocks.push(cur);
      let rest = hit.rest, time = null;
      const tm = rest.match(/^(?:kl\.?\s*)?(\d{1,2})[:.](\d{2})(?!\d)\s*(?:am|pm)?[\s,:\-–—]*/i);
      if (tm && +tm[1] < 24 && +tm[2] < 60) { time = [+tm[1], +tm[2]]; rest = rest.slice(tm[0].length); }
      cur = { date: hit, time, lines: rest.trim() ? [rest] : [] };
    } else cur.lines.push(line);
  }
  blocks.push(cur);

  // Manglende årstall: gå bakover fra nærmeste dato med år, ellers valgt år.
  const dated = blocks.filter(b => b.date), anyYear = dated.some(b => b.date.y);
  let guessed = 0;
  if (dated.some(b => !b.date.y)) {
    const desc = dated.length > 1 && dated[0].date.y && dated.at(-1).date.y ? dated[0].date.y > dated.at(-1).date.y : false;
    let y = dated.find(b => b.date.y)?.date.y || year || clock.now().getFullYear() - 2, prev = null;
    for (const b of dated) {
      if (b.date.y) y = b.date.y;
      else { if (prev) { if (!desc && b.date.m < prev.m - 6) y++; if (desc && b.date.m > prev.m + 6) y--; } b.date.y = y; b.guess = true; guessed++; }
      prev = b.date;
    }
  }
  const items = [];
  for (const b of blocks) {
    let nightDate = b.date ? keyOf(new Date(b.date.y, b.date.m - 1, b.date.d, 12)) : b.none ? null : fileDate, order = 0;
    for (const p of split(b.lines, mode)) {
      const text = p.lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(); if (!text.replace(/[\s\p{P}]/gu, '')) continue;
      order++;
      const at = nightDate ? new Date(...nightDate.split('-').map((x, i) => (i === 1 ? +x - 1 : +x)), b.time?.[0] ?? 8, b.time?.[1] ?? 0) : null;
      items.push({ nightDate, order, title: p.title || '', text, original: p.raw.join('\n').trim(), recordedAt: at ? at.toISOString() : null, guessedYear: !!b.guess, meta: readMeta(text), hash: hash((nightDate || '') + text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')) });
    }
  }
  return { items, guessed, anyYear, undated: items.filter(i => !i.nightDate).length };
}
function split(lines, mode) {
  const clean = { lines: [], raw: [], title: '' };
  if (mode === 'date') return [{ ...clean, lines, raw: lines }];
  const out = []; let cur = { lines: [], raw: [], title: '' };
  const push = () => { if (cur.lines.some(l => l.trim()) || cur.title) { if (!cur.lines.some(l => l.trim())) { cur.lines = [cur.title]; cur.title = ''; } out.push(cur); } cur = { lines: [], raw: [], title: '' }; };
  if (mode === 'para') { for (const l of lines) { if (!l.trim()) push(); else { cur.lines.push(l); cur.raw.push(l); } } push(); return out; }
  const nums = lines.map(l => l.match(NUMBERED)?.[1]).filter(Boolean).map(Number);
  const numbered = nums.length >= 2 && nums[0] === 1 && nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], head = l.match(HEAD), n = numbered && l.match(NUMBERED);
    if (RULE.test(l)) { push(); continue; }
    if (head || n) {
      push(); cur.raw.push(l);
      const rest = (head ? head[2] || '' : n[2]).replace(/[*_]+$/, '').trim();
      const body = lines.slice(i + 1, i + 3).some(x => x.trim() && !x.match(HEAD) && !(numbered && x.match(NUMBERED)));
      if (rest && rest.length < 60 && body && !/[.!?]$/.test(rest)) cur.title = rest; else if (rest) cur.lines.push(rest);
      continue;
    }
    cur.lines.push(l); cur.raw.push(l);
  }
  push(); return out;
}

// ---- Filformater
async function inflate(bytes) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
export async function readDocx(buf) {
  const u = new Uint8Array(buf), v = new DataView(buf); let e = u.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Filen er ikke et gyldig Word-dokument.');
  let p = v.getUint32(e + 16, true);
  for (let i = 0, n = v.getUint16(e + 10, true); i < n; i++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    if (new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)) === 'word/document.xml') {
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), data = u.subarray(start, start + size);
      const doc = new DOMParser().parseFromString(new TextDecoder().decode(method === 8 ? await inflate(data) : data), 'application/xml');
      return [...doc.getElementsByTagName('w:p')].map(par => [...par.getElementsByTagName('*')].map(n => (n.nodeName === 'w:t' ? n.textContent : n.nodeName === 'w:tab' ? '\t' : n.nodeName === 'w:br' ? '\n' : '')).join('')).join('\n');
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('Fant ingen tekst i Word-dokumentet.');
}
function readHtml(t) {
  const doc = new DOMParser().parseFromString(t, 'text/html'); doc.querySelectorAll('script,style,head').forEach(n => n.remove());
  doc.querySelectorAll('br').forEach(n => n.replaceWith('\n')); doc.querySelectorAll('p,div,li,h1,h2,h3,h4,tr').forEach(n => n.append('\n'));
  return doc.body.textContent;
}
function readRtf(t) {
  return t.replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|\*)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, '').replace(/\\u(-?\d+)\s?\??/g, (_, n) => String.fromCharCode(n < 0 ? +n + 65536 : +n))
    .replace(/\\'([0-9a-f]{2})/gi, (_, x) => new TextDecoder('windows-1252').decode(Uint8Array.of(parseInt(x, 16)))).replace(/\\(?:par|line)\b ?/g, '\n').replace(/\\\n/g, '\n').replace(/\\[a-z]+-?\d* ?/gi, '').replace(/[{}]/g, '');
}
export function parseCsv(t) {
  const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',', rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; } else cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); } return rows;
}
const rowsToText = rows => rows.filter(r => r.text).map(r => `${r.date || ''}\n${r.title ? `Drøm: ${r.title}\n` : ''}${r.text}`).join('\n\n');
function readJson(t) {
  const j = JSON.parse(t); if (j?.app === 'dreamscape') return { backup: j };
  const arr = Array.isArray(j) ? j : j.entries || j.dreams || j.items || j.data; if (!Array.isArray(arr)) throw new Error('Fant ingen liste med drømmer i JSON-filen.');
  const g = (o, ...ks) => { for (const k of ks) if (o[k]) return String(o[k]); return ''; };
  return { text: rowsToText(arr.map(o => ({ date: g(o, 'date', 'dato', 'creationDate', 'created', 'createdAt', 'timestamp').slice(0, 10), title: g(o, 'title', 'tittel'), text: g(o, 'text', 'tekst', 'content', 'body', 'description', 'dream', 'drøm') }))) };
}
export async function readFile(file) {
  const ext = file.name.split('.').pop().toLowerCase(), fd = lineDate(file.name.replace(/\.[^.]+$/, '').replace(/_/g, '-'));
  const fileDate = fd && fd.y ? keyOf(new Date(fd.y, fd.m - 1, fd.d, 12)) : null;
  if (ext === 'docx') return { name: file.name, fileDate, text: await readDocx(await file.arrayBuffer()) };
  if (['pdf', 'pages', 'doc', 'odt'].includes(ext)) throw new Error(`${file.name}: åpne filen, marker alt, kopier og lim inn teksten her i stedet.`);
  const buf = await file.arrayBuffer(); let t;
  try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { t = new TextDecoder('windows-1252').decode(buf); }
  t = t.replace(/^﻿/, '');
  if (ext === 'json') return { name: file.name, fileDate, ...readJson(t) };
  if (ext === 'html' || ext === 'htm') return { name: file.name, fileDate, text: readHtml(t) };
  if (ext === 'rtf') return { name: file.name, fileDate, text: readRtf(t) };
  if (ext === 'csv') {
    const rows = parseCsv(t), head = rows[0].map(x => x.toLowerCase().trim()), at = re => head.findIndex(x => re.test(x)), ti = at(/tekst|text|drøm|dream|beskriv|content|innhold|body/), di = at(/dato|date|dag/), ni = at(/tittel|title/);
    if (ti >= 0) return { name: file.name, fileDate, text: rowsToText(rows.slice(1).map(r => ({ date: r[di], title: r[ni], text: r[ti] }))) };
  }
  return { name: file.name, fileDate, text: t };
}

export function toDreams(items, importId, have) {
  const now = clock.now().toISOString();
  return items.filter(i => !have.has(i.hash)).map(i => ({ id: uid(), nightDate: i.nightDate, recordedAt: i.recordedAt, order: i.order, text: i.text, title: i.title, titleAuto: !i.title, vivid: i.meta.vivid ?? null, feeling: null, lucid: i.meta.lucid ?? null,
    recall: null, intensity: null, after: [], nightmare: i.meta.nightmare ?? null, signs: [], source: 'historical', importId, original: i.original, guessedYear: i.guessedYear, hash: i.hash, stub: false, draft: false, deletedAt: null, createdAt: now, updatedAt: now }));
}
