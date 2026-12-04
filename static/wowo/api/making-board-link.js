// Boards without a server: the board itself travels inside a link.
//
//   https://memo.mx/wowo/#board=1<data>
//
// `1` is the format version; <data> is the board JSON, compressed with
// CompressionStream("deflate-raw") and base64url-encoded. A `0` prefix means
// the same JSON with no compression (browsers without CompressionStream).
// The part after # never reaches any server: browsers do not send it.
//
// Everything that comes from a link or a file is untrusted, so `cleanBoard`
// and `cleanPin` keep only known fields with safe values.
//
// No DOM here: this file runs in Node too.

export const KINDS = ["photo", "sticky", "person", "ticket", "link", "song"];
export const TINTS = ["yellow", "pink", "blue", "green", "orange"];
/** Pushpin colors, by name. */
export const PIN_COLORS = { red: "#e8443a", blue: "#4a85f2", green: "#3cc552", purple: "#8757fb", yellow: "#ffd23f" };
export const MAX_PINS = 300;
/** A photo pin whose picture did not come along. */
export const NO_PHOTO = "linear-gradient(135deg,#d9d4c7,#b9b2a2)";

// ---------- bytes ----------
export function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function fromBase64Url(text) {
  const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "===".slice((b64.length + 3) % 4));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** Packs any JSON value into the text that goes after #board=. */
export async function packBoard(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  if (typeof CompressionStream === "function") {
    try {
      return "1" + toBase64Url(await pipe(bytes, new CompressionStream("deflate-raw")));
    } catch {
      /* fall through to plain */
    }
  }
  return "0" + toBase64Url(bytes);
}

/** Unpacks the text after #board=. Throws on anything that is not a packed board. */
export async function unpackBoard(text) {
  const data = decodeURIComponent(String(text ?? "").trim());
  if (!/^[01][A-Za-z0-9_-]+$/.test(data)) throw new Error("not a board link");
  let bytes = fromBase64Url(data.slice(1));
  if (data[0] === "1") {
    if (typeof DecompressionStream !== "function") throw new Error("this browser cannot open board links");
    bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

// ---------- clean ----------
const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : v == null ? "" : String(v).slice(0, max));
const num = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};
const time = (v) => num(v, 0, 8.64e15, 0);
const id = (v, prefix) => (/^[\w-]{1,40}$/.test(String(v ?? "")) ? String(v) : `${prefix}_${Math.random().toString(36).slice(2, 14)}`);

/** A gradient or a color the cork can paint. No url(), no images. */
export function safeBg(v) {
  const s = str(v, 400).trim();
  if (/^#[0-9a-f]{3,8}$/i.test(s)) return s;
  if (/^((linear|radial)-gradient\([\w\s#%.,()-]*\)\s*,?\s*)+$/i.test(s) && !/url|image|expression|var\(/i.test(s)) return s;
  return "";
}
/** An http(s) address, or "". */
export function safeUrl(v) {
  const s = str(v, 2000).trim();
  return /^https?:\/\/[^\s"'<>\\()]+$/i.test(s) ? s : "";
}
/** An image address: http(s), or a small data URL of a picture. */
export function safeSrc(v, maxData = 600000) {
  const s = str(v, maxData + 1).trim();
  if (/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length <= maxData) return s;
  return safeUrl(s);
}
const safeColor = (v, fallback = PIN_COLORS.red) => (/^#[0-9a-f]{3,8}$/i.test(String(v ?? "")) ? String(v) : fallback);

/** One pin with only the fields its kind uses. */
export function cleanPin(raw = {}) {
  const kind = KINDS.includes(raw.kind) ? raw.kind : "sticky";
  const p = {
    id: id(raw.id, "pin"),
    kind,
    x: Math.round(num(raw.x, 0, 4000, 24)),
    y: Math.round(num(raw.y, 0, 4000, 40)),
    w: Math.round(num(raw.w, 60, 400, 160)),
    r: Math.round(num(raw.r, -12, 12, 0) * 10) / 10,
    color: safeColor(raw.color),
    by: raw.by ? str(raw.by, 40) : null,
    updatedAt: time(raw.updatedAt)
  };
  if (kind === "sticky") {
    p.text = str(raw.text, 600) || "…";
    if (TINTS.includes(raw.tint)) p.tint = raw.tint;
  } else if (kind === "photo") {
    p.caption = str(raw.caption, 80);
    const src = safeSrc(raw.src);
    if (src) p.src = src;
    if (src && raw.shrunk) p.shrunk = true;
    p.bg = safeBg(raw.bg) || (src ? "" : NO_PHOTO);
    if (!p.bg) delete p.bg;
  } else if (kind === "link") {
    p.title = str(raw.title, 80) || "A link";
    p.note = str(raw.note, 120);
    const url = safeUrl(raw.url);
    if (url) p.url = url;
  } else if (kind === "person") {
    p.screenName = str(raw.screenName, 40) || "someone";
    p.note = str(raw.note, 120);
  } else if (kind === "ticket") {
    p.dow = str(raw.dow, 4).toUpperCase();
    p.day = Math.round(num(raw.day, 1, 31, 1));
    p.title = str(raw.title, 80) || "A plan";
    p.detail = str(raw.detail, 120);
  } else if (kind === "song") {
    p.title = str(raw.title, 80) || "A song";
    p.artist = str(raw.artist, 80);
  }
  return p;
}

/** A whole board, cleaned. Keeps its id and origin so copies can find each other. */
export function cleanBoard(raw = {}) {
  const boardId = id(raw.id, "b");
  const seen = new Set();
  const pins = (Array.isArray(raw.pins) ? raw.pins : [])
    .slice(0, MAX_PINS)
    .map(cleanPin)
    .filter((p) => !seen.has(p.id) && seen.add(p.id));
  const gone = {};
  if (raw.gone && typeof raw.gone === "object") {
    for (const [k, v] of Object.entries(raw.gone).slice(-200)) if (/^[\w-]{1,40}$/.test(k)) gone[k] = time(v);
  }
  const from = raw.from && typeof raw.from === "object" ? { by: str(raw.from.by, 40) || "someone", at: time(raw.from.at) } : null;
  return {
    id: boardId,
    origin: /^[\w-]{1,40}$/.test(String(raw.origin ?? "")) ? String(raw.origin) : boardId,
    emoji: str(raw.emoji, 8) || "📌",
    name: str(raw.name, 40).trim() || "A board",
    owner: raw.owner ? str(raw.owner, 40) : null,
    createdAt: time(raw.createdAt),
    updatedAt: time(raw.updatedAt),
    renamedAt: time(raw.renamedAt),
    from,
    pins,
    gone
  };
}

/** What a link carries: who shared it, when, and the board. */
export function cleanShare(raw) {
  if (!raw || typeof raw !== "object" || !raw.board) throw new Error("not a board link");
  return { by: str(raw.by, 40) || "someone", at: time(raw.at), board: cleanBoard(raw.board) };
}

// ---------- merge ----------
/**
 * Merges their copy into mine. Pins match by id and the newest `updatedAt`
 * wins; a removal wins over an older edit. Photos that stayed on one computer
 * keep their picture when the other side only changed the caption.
 */
export function mergeBoards(mine, theirs) {
  const gone = { ...mine.gone };
  for (const [k, t] of Object.entries(theirs.gone ?? {})) gone[k] = Math.max(gone[k] ?? 0, t);
  const mineById = new Map(mine.pins.map((p) => [p.id, p]));
  const theirsById = new Map(theirs.pins.map((p) => [p.id, p]));
  const order = [...mine.pins.map((p) => p.id), ...theirs.pins.map((p) => p.id).filter((k) => !mineById.has(k))];
  let added = 0;
  let changed = 0;
  let removed = 0;
  const pins = [];
  for (const k of order) {
    const a = mineById.get(k);
    const b = theirsById.get(k);
    let win = a && b ? ((b.updatedAt ?? 0) > (a.updatedAt ?? 0) ? b : a) : (a ?? b);
    const lose = win === a ? b : a;
    if (win.kind === "photo" && lose?.kind === "photo" && lose.src && (!win.src || (win.shrunk && !lose.shrunk))) {
      win = { ...win, src: lose.src };
      if (lose.shrunk) win.shrunk = true;
      else delete win.shrunk;
      if (win.bg === NO_PHOTO) delete win.bg;
    }
    if ((gone[k] ?? -1) >= (win.updatedAt ?? 0)) {
      if (a) removed++;
      continue;
    }
    if (!a) added++;
    else if (win !== a && JSON.stringify(win) !== JSON.stringify(a)) changed++;
    pins.push(win);
  }
  const theirName = (theirs.renamedAt ?? 0) > (mine.renamedAt ?? 0);
  const board = {
    ...mine,
    name: theirName ? theirs.name : mine.name,
    emoji: theirName ? theirs.emoji : mine.emoji,
    renamedAt: Math.max(mine.renamedAt ?? 0, theirs.renamedAt ?? 0),
    pins: pins.slice(0, MAX_PINS),
    gone: Object.fromEntries(Object.entries(gone).slice(-200)),
    updatedAt: Date.now()
  };
  return { board, added, changed, removed };
}
