// Offline-støtte. Filene hentes inn én gang og byttes samlet når det kommer en ny versjon. Drømmene ligger i IndexedDB og røres aldri her.
const VERSION = '54e19a8dab';
const CACHE = 'dreamscape-' + VERSION;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'vendor/anthropic.js',
  ...['app', 'util', 'db', 'store', 'lexicon', 'analyze', 'insights', 'coach', 'importer', 'ai', 'ui', 'sky', 'charts', 'compose', 'tidy', 'typos', 'auto', 'deep', 'pages', 'mac', 'demo', 'views/today', 'views/journal', 'views/insight', 'views/train', 'views/dream', 'views/signs', 'views/settings', 'views/import', 'views/analysis'].map(n => `js/${n}.js`)];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('dreamscape-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Andre apper på samme adresse kan tømme mellomlageret. Da fylles det opp igjen neste gang appen åpnes med nett.
const refill = async () => { const c = await caches.open(CACHE), have = new Set((await c.keys()).map(r => r.url)), miss = FILES.filter(f => !have.has(new URL(f, location).href)); if (miss.length) await c.addAll(miss); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') e.waitUntil(refill().catch(() => {}));
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('./'))) || fetch(e.request)));
});
