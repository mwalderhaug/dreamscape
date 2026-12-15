// Lager js/typos.js: vanlige ord, og alle «feil» som egentlig er gyldige ord i bokmål, nynorsk eller engelsk. Krever macOS.
import { readFileSync, writeFileSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os';
writeFileSync('js/typos.js', `export const WORDS = ''; export const SKIP = '';\n`); const { variants } = await import('../js/tidy.js');
const bin = tmpdir() + '/ds-spell', src = bin + '.swift'; writeFileSync(src, `import AppKit
let c = NSSpellChecker.shared
while let w = readLine() { for l in ["nb", "nn", "en"] { if c.checkSpelling(of: w, startingAt: 0, language: l, wrap: false, inSpellDocumentWithTag: 0, wordCount: nil).location == NSNotFound { print(l, w); break } } }`);
execFileSync('swiftc', ['-O', src, '-o', bin]); const valid = list => new Map(execFileSync(bin, { input: list.join('\n') + '\n', maxBuffer: 1e8 }).toString().trim().split('\n').map(l => l.split(' ').reverse()));
const words = [...new Set(readFileSync('test/words.txt', 'utf8').split(/\s+/).filter(Boolean))], ok = valid(words), use = words.filter(w => ok.has(w)); console.log('ord', use.length, 'ukjent for ordboken:', words.filter(w => !ok.has(w)).join(' '));
const cand = [...new Set(use.flatMap(w => [...variants(w)]))].filter(v => !use.includes(v)), skip = [...valid(cand).keys()].sort(); writeFileSync('js/typos.js', `// Laget av test/typos.mjs\nexport const WORDS = '${use.join(' ')}';\nexport const SKIP = '${skip.join(' ')}';\n`); console.log('mulige feil', cand.length, 'gyldige ord som aldri røres', skip.length);
