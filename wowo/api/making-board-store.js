// Where boards live: only in this browser. IndexedDB first, then
// localStorage, then memory (private windows, Node, storage turned off).
// Nothing here talks to a server. Every call is wrapped so a browser that
// refuses storage still gets working boards for this visit.
//
// No DOM here: this file runs in Node too (it falls back to memory there).

const DB = "wowo-boards";
const STORE = "kv";
const LS = "wowo.boards.";
const memory = new Map();
let opening;
/** "indexeddb" | "localstorage" | "memory": where the last write went. */
export let kept = "memory";

function db() {
  opening ??= new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB?.open(DB, 1);
      if (!req) return resolve(null);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
      setTimeout(() => resolve(null), 3000);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

async function idb(mode, fn) {
  const conn = await db();
  if (!conn) throw new Error("no indexeddb");
  return new Promise((resolve, reject) => {
    const tx = conn.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

/** Reads a saved value, or undefined. */
export async function readKey(key) {
  try {
    const value = await idb("readonly", (s) => s.get(key));
    kept = "indexeddb";
    if (value !== undefined) return value;
  } catch {
    /* try the next place */
  }
  try {
    const raw = globalThis.localStorage.getItem(LS + key);
    if (kept === "memory") kept = "localstorage";
    if (raw) return JSON.parse(raw);
  } catch {
    /* try the next place */
  }
  return structuredClone(memory.get(key));
}

/** Saves a value. Returns where it went. */
export async function writeKey(key, value) {
  memory.set(key, structuredClone(value));
  try {
    await idb("readwrite", (s) => s.put(value, key));
    return (kept = "indexeddb");
  } catch {
    /* try the next place */
  }
  try {
    globalThis.localStorage.setItem(LS + key, JSON.stringify(value));
    return (kept = "localstorage");
  } catch {
    return (kept = "memory");
  }
}

/** Forgets a value everywhere. */
export async function dropKey(key) {
  memory.delete(key);
  try {
    await idb("readwrite", (s) => s.delete(key));
  } catch {
    /* not there */
  }
  try {
    globalThis.localStorage?.removeItem(LS + key);
  } catch {
    /* not there */
  }
}
