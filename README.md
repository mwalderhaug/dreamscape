# Dreamscape

En privat drømmejournal for klardrømming. Ren HTML, CSS og JavaScript uten byggesteg. Alt lagres på enheten (IndexedDB).

- `js/compose.js` er skriveskjermen, den viktigste filen. Hvert tastetrykk speiles til localStorage og lagres i databasen.
- `js/lexicon.js` og `js/analyze.js` finner drømmetegn med ordlister. Hvert treff har et sitat fra teksten.
- `js/insights.js` regner ut mønstre, `js/coach.js` lager øvelser, `js/importer.js` leser gamle journaler.
- `js/tidy.js` retter vanlige skrivefeil uten nett. Ordlista lages med `node test/typos.mjs` (macOS).
- `js/deep.js` lager dype analyser, `js/auto.js` kjører dem av seg selv. Alt KI-en sier må ha et ordrett sitat fra en drøm, ellers forkastes det.
- `js/ai.js` er av til brukeren legger inn sin egen nøkkel. `vendor/anthropic.js` er Anthropics SDK, pakket med `npx esbuild vendor/entry.mjs --bundle --minify --format=esm --outfile=vendor/anthropic.js`.

## Kjøre og teste
```
npm start              # http://127.0.0.1:8990
npm test               # logikk
node test/e2e.mjs      # hele appen i Chrome (krever playwright globalt)
```
`?demo` viser oppdiktede drømmer i en egen database.

## Før publisering
`node release.mjs` setter ny versjon i `sw.js`, så telefonen henter endringene. Databasen utvides bare, aldri slettes.
