# Dreamscape

En privat drømmejournal for klardrømming. Ren HTML, CSS og JavaScript uten byggesteg. Alt lagres på enheten (IndexedDB).

- `js/compose.js` er skriveskjermen, den viktigste filen. Hvert tastetrykk speiles til localStorage og lagres i databasen.
- `js/lexicon.js` og `js/analyze.js` finner drømmetegn med ordlister. Hvert treff har et sitat fra teksten.
- `js/insights.js` regner ut mønstre, `js/coach.js` lager øvelser, `js/importer.js` leser gamle journaler.
- `js/ai.js` er valgfri, av som standard. `vendor/anthropic.js` er Anthropics SDK, pakket med `npx esbuild vendor/entry.mjs --bundle --minify --format=esm --outfile=vendor/anthropic.js`.

## Kjøre og teste
```
npm start              # http://127.0.0.1:8990
npm test               # logikk
node test/e2e.mjs      # hele appen i Chrome (krever playwright globalt)
```
`?demo` viser oppdiktede drømmer i en egen database.

## Før publisering
`node release.mjs` setter ny versjon i `sw.js`, så telefonen henter endringene. Databasen utvides bare, aldri slettes.
