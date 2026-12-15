// Setter versjonen i sw.js ut fra innholdet, så telefonen bare henter nytt når noe er endret. Kjør før hver publisering.
import { createHash } from 'node:crypto'; import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? walk(`${d}/${f.name}`) : [`${d}/${f.name}`]));
const files = ['index.html', 'manifest.webmanifest', ...walk('css'), ...walk('js'), ...walk('icons'), 'vendor/anthropic.js'].filter(f => !f.endsWith('.DS_Store')).sort(), x = createHash('sha256');
let sw = readFileSync('sw.js', 'utf8'); for (const f of files) x.update(f).update(readFileSync(f)); x.update(sw.replace(/const VERSION = '[^']*'/, ''));
const v = x.digest('hex').slice(0, 10); sw = sw.replace(/const VERSION = '[^']*'/, `const VERSION = '${v}'`); writeFileSync('sw.js', sw);
const listed = [...sw.matchAll(/'([\w/]+)'/g)].map(m => m[1]), miss = walk('js').filter(f => !listed.includes(f.slice(3, -3))); if (miss.length) { console.error('Mangler i sw.js:', miss); process.exit(1); }
for (const f of ['css/app.css', 'icons/icon-180.png', 'vendor/anthropic.js']) if (!existsSync(f)) { console.error('Mangler', f); process.exit(1); }
console.log('versjon', v);
