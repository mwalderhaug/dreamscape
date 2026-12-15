// IndexedDB. Alt ligger på enheten. Skjemaet utvides bare, aldri slettes, så oppdateringer mister ingenting.
const VERSION = 1;
const STORES = { dreams: 'id', nights: 'date', signs: 'id', practice: 'id', imports: 'id', kv: 'key' };
let db = null;

const wrap = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

export async function open(name = 'dreamscape') {
  db = await new Promise((ok, no) => {
    const req = indexedDB.open(name, VERSION);
    req.onupgradeneeded = () => {
      for (const [st, keyPath] of Object.entries(STORES))
        if (!req.result.objectStoreNames.contains(st)) req.result.createObjectStore(st, { keyPath });
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
    req.onblocked = () => no(new Error('Appen er åpen i et annet vindu. Lukk det og prøv igjen.'));
  });
  db.onversionchange = () => { db.close(); location.reload(); };
  return db;
}
export const all = st => wrap(db.transaction(st).objectStore(st).getAll());
export const get = (st, key) => wrap(db.transaction(st).objectStore(st).get(key));
// Løftet innfris først når transaksjonen er ferdig skrevet, ikke bare når kallet er mottatt.
function write(st, fn) {
  return new Promise((ok, no) => {
    const tx = db.transaction(st, 'readwrite');
    fn(tx.objectStore(st));
    tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error || new Error('Lagringen ble avbrutt'));
  });
}
export const put = (st, val) => write(st, o => o.put(val));
export const bulk = (st, vals) => write(st, o => { for (const v of vals) o.put(v); });
export const del = (st, key) => write(st, o => o.delete(key));
export const bulkDel = (st, keys) => write(st, o => { for (const k of keys) o.delete(k); });
export const clear = st => write(st, o => o.clear());
