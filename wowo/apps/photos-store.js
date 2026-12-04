// The user's own photos, kept in this browser. Nothing is uploaded.
//
// IndexedDB "wowo-photos" holds four stores: photos (metadata), thumbs
// (small JPEGs), originals (the files as picked) and albums. Everything but
// the originals is also held in memory, so reads are synchronous after
// `ready()`. When IndexedDB is missing, blocked or full, photos still work for
// this tab and `persistent()` turns false.
import { exifDate, isImage, thumbnail } from "./photos-import.js";

const DB_NAME = "wowo-photos";
const STORES = ["photos", "thumbs", "originals", "albums"];
const MAX_NAME = 40;
const MAX_CAPTION = 140;

/**
 * @typedef {{ id: string, key: string, name: string, type: string, size: number, w: number, h: number,
 *   caption: string, takenAt: number, dated: "exif"|"file", addedAt: number, albums: string[] }} MyPhoto
 * @typedef {{ id: string, name: string, createdAt: number }} MyAlbum
 */

const mem = {
  /** @type {Map<string, MyPhoto>} */ photos: new Map(),
  /** @type {Map<string, MyAlbum>} */ albums: new Map(),
  /** @type {Map<string, Blob>} */ thumbs: new Map(),
  /** @type {Map<string, Blob>} */ originals: new Map() // only the ones IndexedDB could not keep
};
const thumbUrls = new Map();
const fullUrls = new Map(); // a few original object URLs, oldest first
const listeners = new Set();
let db = null;
let booting = null;
let saved = true;
let asked = false;

const newId = (prefix) =>
  `${prefix}_${(globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random().toString(16).slice(2)}`).replace(/-/g, "").slice(0, 12)}`;

// Photos IndexedDB could not take live only in memory; never save half of one.
const kept = (list) => list.filter((p) => !mem.originals.has(p.id));

// ---------- IndexedDB ----------
function openDb() {
  return new Promise((resolve) => {
    try {
      if (!globalThis.indexedDB) return resolve(null);
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => {
        for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: "id" });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** Runs `fn` with the named stores in one transaction. Resolves with fn's request result. */
function tx(names, mode, fn) {
  return new Promise((resolve, reject) => {
    try {
      const t = db.transaction(names, mode);
      const out = fn(...names.map((n) => t.objectStore(n)));
      t.oncomplete = () => resolve(out?.result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error ?? new Error("aborted"));
    } catch (error) {
      reject(error);
    }
  });
}

/** Writes through to IndexedDB. False when it could not (then memory is all there is). */
async function save(names, fn) {
  if (!db) return false;
  try {
    await tx(names, "readwrite", fn);
    return true;
  } catch (error) {
    console.warn("wowo photos: could not save", error);
    saved = false;
    return false;
  }
}

/** Loads everything but the originals. Safe to call often. */
export function ready() {
  booting ??= (async () => {
    db = await openDb();
    if (!db) return void (saved = false);
    try {
      const [photos, albums, thumbs] = await Promise.all(
        ["photos", "albums", "thumbs"].map((n) => tx([n], "readonly", (s) => s.getAll()))
      );
      for (const p of photos ?? []) mem.photos.set(p.id, { ...p, albums: p.albums ?? [] });
      for (const a of albums ?? []) mem.albums.set(a.id, a);
      for (const t of thumbs ?? []) if (t?.blob) mem.thumbs.set(t.id, t.blob);
    } catch (error) {
      console.warn("wowo photos: could not read saved photos", error);
      db = null;
      saved = false;
    }
  })();
  return booting;
}

/** False when photos are only kept until this tab closes. */
export const persistent = () => saved && Boolean(db);

// ---------- change events ----------
/** Calls `fn()` whenever photos or albums change. Returns an unsubscribe. */
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function changed() {
  for (const fn of listeners) {
    try {
      fn();
    } catch (error) {
      console.error("wowo photos: listener failed", error);
    }
  }
}

// ---------- reading ----------
export function thumbUrl(id) {
  if (thumbUrls.has(id)) return thumbUrls.get(id);
  const blob = mem.thumbs.get(id);
  if (!blob) return "";
  const url = URL.createObjectURL(blob);
  thumbUrls.set(id, url);
  return url;
}
const view = (p) => ({ ...p, albums: [...p.albums], thumbUrl: thumbUrl(p.id) });

/** One photo with its thumbnail URL, or null. */
export function get(id) {
  const p = mem.photos.get(id);
  return p ? view(p) : null;
}

/** Every photo, newest taken first. Call after `ready()`. */
export function photos() {
  return [...mem.photos.values()].map(view).sort((a, b) => b.takenAt - a.takenAt || b.addedAt - a.addedAt);
}

/** Every album, oldest first, with `count` and `cover` (a thumbnail URL). */
export function albums() {
  const all = [...mem.photos.values()].sort((a, b) => b.takenAt - a.takenAt);
  return [...mem.albums.values()]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((a) => {
      const inside = all.filter((p) => p.albums.includes(a.id));
      return { ...a, count: inside.length, cover: inside[0] ? thumbUrl(inside[0].id) : "" };
    });
}

/** The original file as a Blob, or null. */
export async function originalBlob(id) {
  if (mem.originals.has(id)) return mem.originals.get(id);
  if (!db) return null;
  try {
    return (await tx(["originals"], "readonly", (s) => s.get(id)))?.blob ?? null;
  } catch {
    return null;
  }
}

/** An object URL for the original. The last few are kept; older ones are let go. */
export async function originalUrl(id) {
  if (fullUrls.has(id)) return fullUrls.get(id);
  const blob = await originalBlob(id);
  if (!blob || !mem.photos.has(id)) return "";
  if (fullUrls.has(id)) return fullUrls.get(id);
  const url = URL.createObjectURL(blob);
  fullUrls.set(id, url);
  while (fullUrls.size > 6) {
    const [old, oldUrl] = fullUrls.entries().next().value;
    URL.revokeObjectURL(oldUrl);
    fullUrls.delete(old);
  }
  return url;
}

// ---------- adding and removing ----------
/**
 * Adds picked or dropped files. Files already here (same name, size and date)
 * are not copied again, but still join `album`. `onProgress(done, total)` runs
 * after each file.
 * @returns {Promise<{ added: string[], again: string[], failed: string[] }>}
 */
export async function addFiles(files, { album = null, onProgress } = {}) {
  await ready();
  const list = [...files].filter(isImage);
  const out = { added: [], again: [], failed: [] };
  if (saved && !asked) {
    asked = true;
    navigator.storage?.persist?.().catch(() => {});
  }
  let done = 0;
  let lastPing = Date.now();
  for (const file of list) {
    const key = `${file.name}|${file.size}|${file.lastModified}`;
    const twin = [...mem.photos.values()].find((p) => p.key === key);
    if (twin) {
      out.again.push(twin.id);
      if (album && mem.albums.has(album) && !twin.albums.includes(album)) {
        twin.albums.push(album);
        if (kept([twin]).length) await save(["photos"], (s) => s.put(twin));
      }
    } else {
      try {
        const [made, taken] = await Promise.all([thumbnail(file), exifDate(file)]);
        const p = {
          id: newId("me"),
          key,
          name: file.name || "photo.jpg",
          type: file.type || "image/jpeg",
          size: file.size,
          w: made.w,
          h: made.h,
          caption: "",
          takenAt: taken ?? (file.lastModified || Date.now()),
          dated: taken ? "exif" : "file",
          addedAt: Date.now(),
          albums: album && mem.albums.has(album) ? [album] : []
        };
        mem.photos.set(p.id, p);
        mem.thumbs.set(p.id, made.blob);
        const ok = await save(["photos", "thumbs", "originals"], (ps, ts, os) => {
          ps.put(p);
          ts.put({ id: p.id, blob: made.blob });
          os.put({ id: p.id, blob: file });
        });
        if (!ok) mem.originals.set(p.id, file);
        out.added.push(p.id);
      } catch (error) {
        console.warn("wowo photos: could not read", file.name, error);
        out.failed.push(file.name);
      }
    }
    onProgress?.(++done, list.length);
    // Show photos as they arrive, without repainting after every single one.
    if (Date.now() - lastPing > 600) {
      lastPing = Date.now();
      changed();
    }
  }
  changed();
  return out;
}

/** Deletes photos from this browser, originals and all. */
export async function removePhotos(ids) {
  for (const id of ids) {
    mem.photos.delete(id);
    mem.thumbs.delete(id);
    mem.originals.delete(id);
    for (const urls of [thumbUrls, fullUrls]) {
      if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
      urls.delete(id);
    }
  }
  changed();
  await save(["photos", "thumbs", "originals"], (...stores) => {
    for (const s of stores) for (const id of ids) s.delete(id);
  });
}

/** Sets a photo's caption. */
export async function setCaption(id, text) {
  const p = mem.photos.get(id);
  if (!p) return;
  p.caption = String(text ?? "").trim().slice(0, MAX_CAPTION);
  changed();
  if (kept([p]).length) await save(["photos"], (s) => s.put(p));
}

// ---------- albums ----------
const cleanName = (name) => {
  const text = String(name ?? "").trim().replace(/\s+/g, " ");
  if (!text) throw new Error("Give the album a name.");
  if (text.length > MAX_NAME) throw new Error(`Keep the name under ${MAX_NAME} letters.`);
  return text;
};

/** Makes an album. Throws with a readable message when the name will not do. */
export async function createAlbum(name, ids = []) {
  const a = { id: newId("alb"), name: cleanName(name), createdAt: Date.now() };
  mem.albums.set(a.id, a);
  await save(["albums"], (s) => s.put(a));
  await addToAlbum(a.id, ids); // also announces the change
  return { ...a };
}

export async function renameAlbum(id, name) {
  const a = mem.albums.get(id);
  if (!a) return;
  a.name = cleanName(name);
  changed();
  await save(["albums"], (s) => s.put(a));
}

/** Deletes an album. Its photos stay in All photos. */
export async function deleteAlbum(id) {
  if (!mem.albums.delete(id)) return;
  const touched = [...mem.photos.values()].filter((p) => p.albums.includes(id));
  for (const p of touched) p.albums = p.albums.filter((x) => x !== id);
  changed();
  await save(["albums", "photos"], (as, ps) => {
    as.delete(id);
    for (const p of kept(touched)) ps.put(p);
  });
}

async function setAlbums(ids, edit) {
  const touched = [];
  for (const id of ids) {
    const p = mem.photos.get(id);
    if (!p) continue;
    const next = edit(p.albums);
    if (next.join() !== p.albums.join()) {
      p.albums = next;
      touched.push(p);
    }
  }
  changed();
  if (kept(touched).length) await save(["photos"], (s) => kept(touched).forEach((p) => s.put(p)));
  return touched.length;
}

/** Puts photos in an album (they stay where they were too). Returns how many were added. */
export const addToAlbum = (album, ids) =>
  mem.albums.has(album) ? setAlbums(ids, (list) => (list.includes(album) ? list : [...list, album])) : Promise.resolve(0);

/** Takes photos out of an album (they stay in All photos). */
export const removeFromAlbum = (album, ids) => setAlbums(ids, (list) => list.filter((x) => x !== album));

/** Moves photos from one album to another. */
export const moveToAlbum = (from, to, ids) =>
  mem.albums.has(to) ? setAlbums(ids, (list) => [...new Set([...list.filter((x) => x !== from), to])]) : Promise.resolve(0);
