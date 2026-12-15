// Skjermbilder av alle flater med eksempeldata. node test/shots.mjs [klokkeslett] [ut-mappe]
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
const hour = process.argv[2] || '09:10', out = process.argv[3] || 'test/out', tag = hour.replace(':', '');
const b = await chromium.launch({ channel: 'chrome' }), c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'nb-NO', timezoneId: 'Europe/Oslo', serviceWorkers: 'block' });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.stack)); p.on('console', m => m.type() === 'error' && errs.push('CONSOLE ' + m.text()));
await p.clock.setFixedTime(new Date(`2026-12-15T${hour}:00`));
const shot = async n => { await p.waitForTimeout(450); await p.screenshot({ path: `${out}/${tag}-${n}.png` }); };
await p.goto('http://127.0.0.1:8990/?demo'); await p.waitForSelector('.hero'); await p.addStyleTag({ content: '.demobar{display:none!important}' });
await shot('1-idag'); await p.evaluate(() => document.getElementById('view').scrollTo(0, 560)); await shot('1b-idag');
const tab = n => p.click(`#nav .tab:has-text("${n}")`), seg = n => p.click(`#view .seg button:has-text("${n}")`);
await tab('Journal'); await shot('2-journal'); await seg('Kalender'); await shot('2b-kalender'); await seg('Himmel'); await shot('2c-himmel');
await tab('Innsikt'); await shot('3-innsikt'); await p.evaluate(() => document.getElementById('view').scrollTo(0, 700)); await shot('3b-innsikt'); await p.evaluate(() => document.getElementById('view').scrollTo(0, 0)); await seg('Utvikling'); await shot('3c-utvikling');
for (const [i, y] of [[1, 620], [2, 1280], [3, 2000]]) { await p.evaluate(v => document.getElementById('view').scrollTo(0, v), y); await shot('3d-utvikling' + i); }
await tab('Trening'); await shot('4-trening'); await p.evaluate(() => document.getElementById('view').scrollTo(0, 620)); await shot('4b-trening');
await p.click('.rec'); await p.waitForSelector('.write'); await p.keyboard.type('Emma og jeg sto i en heis som gikk sidelengs. Plutselig var vi på en båt, og jeg var livredd. Telefonen virket ikke.'); await shot('5-skriv');
await p.locator('.track.vivid').click({ position: { x: 250, y: 20 } }); await p.locator('.track.feeling').click({ position: { x: 60, y: 20 } }); await p.click('.lu:nth-child(2)'); await p.evaluate(() => document.querySelector('.compose-body').scrollTo(0, 300)); await shot('5b-vurder');
await p.click('.compose-foot .primary'); await shot('6-lagret');
console.log(errs.length ? errs.join('\n') : 'ingen feil'); await b.close();
