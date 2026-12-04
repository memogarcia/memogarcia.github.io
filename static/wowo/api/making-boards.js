// Boards: pin boards that live only in this browser. There is no boards
// server: boards are saved with making-board-store.js, and sharing puts the
// whole board inside a link (making-board-link.js). The functions keep the
// async, copy-returning shape of the other api/ clients so the window code
// reads the same.
//
// Owner: the making app.
import { ME, ApiError } from "./mock.js";
import { readKey, writeKey, dropKey } from "./making-board-store.js";
import { SEED } from "./making-board-data.js";
import { TINTS, PIN_COLORS, cleanBoard, cleanPin, mergeBoards } from "./making-board-link.js";

export { TINTS, PIN_COLORS };

/**
 * @typedef {{ id: string, kind: "photo"|"sticky"|"person"|"ticket"|"link"|"song", x: number, y: number,
 *   w: number, r: number, color: string, by: string|null, updatedAt: number }} Pin  (plus fields for its kind:
 *   photo: caption, bg?, src? · sticky: text, tint? · person: screenName, note · ticket: dow, day, title, detail ·
 *   link: title, note, url? · song: title, artist)
 * @typedef {{ id: string, origin: string, emoji: string, name: string, owner: string|null, createdAt: number,
 *   updatedAt: number, renamedAt: number, from: { by: string, at: number }|null, pins: Pin[],
 *   gone: Record<string, number> }} Board
 */

const SIZE = { photo: [150, 170], sticky: [160, 90], person: [212, 90], ticket: [230, 70], link: [230, 90], song: [200, 60] };
const copy = (v) => Promise.resolve(structuredClone(v));
const no = (status, code, message) => Promise.reject(new ApiError(status, code, message));
const newId = (prefix) =>
  `${prefix}_${(globalThis.crypto?.randomUUID?.() ?? Math.random().toString(16).slice(2) + Date.now().toString(16)).replace(/-/g, "").slice(0, 12)}`;

// ---------- the saved list ----------
let boards = [];
let recent = null;
const ready = (async () => {
  try {
    const index = await readKey("index");
    if (index?.ids) {
      const loaded = await Promise.all(index.ids.map((k) => readKey(`board:${k}`)));
      boards = loaded.filter(Boolean).map(cleanBoard);
      recent = index.recent ?? null;
      return;
    }
  } catch {
    /* start fresh below */
  }
  boards = SEED.map((b) => cleanBoard(structuredClone(b)));
  recent = "b_climb";
  await saveIndex();
  await Promise.all(boards.map(save));
})();

const saveIndex = () => writeKey("index", { ids: boards.map((b) => b.id), recent }).catch(() => {});
/** Saves one board. Storage trouble never breaks the window: memory still has it. */
const save = (board) => writeKey(`board:${board.id}`, board).catch(() => {});

const find = (id) => boards.find((b) => b.id === id);
const missing = (id) => no(404, "not_found", `There is no board ${id}.`);
const summary = (b) => ({
  id: b.id,
  origin: b.origin,
  emoji: b.emoji,
  name: b.name,
  section: b.from ? "link" : "mine",
  from: b.from,
  count: b.pins.length,
  recent: b.id === recent,
  updatedAt: b.updatedAt
});
const touch = (board, pin) => {
  const t = Date.now();
  board.updatedAt = t;
  if (pin) pin.updatedAt = t;
  return save(board);
};
async function withPin(boardId, pinId, fn) {
  await ready;
  const board = find(boardId);
  const pin = board?.pins.find((p) => p.id === pinId);
  if (!pin) return no(404, "not_found", "That pin is gone.");
  const bad = fn(pin, board);
  if (bad) return no(400, "invalid", bad);
  await touch(board, pin);
  return copy(pin);
}

/** The spot on the cork (650 x 560) that covers the least of the other pins. */
function findSpace(pins, kind, w) {
  const h = SIZE[kind]?.[1] ?? 90;
  const covered = (x, y) =>
    pins.reduce((sum, p) => {
      const dx = Math.min(x + w, p.x + p.w) - Math.max(x, p.x);
      const dy = Math.min(y + h, p.y + (SIZE[p.kind]?.[1] ?? 90)) - Math.max(y, p.y);
      return sum + (dx > -8 && dy > -8 ? Math.max(dx + 8, 0) * Math.max(dy + 8, 0) : 0);
    }, 0);
  let best = { x: 24, y: 46, score: Infinity };
  for (let y = 46; y <= 560 - h; y += 12) {
    for (let x = 24; x <= 650 - w - 24; x += 12) {
      const score = covered(x, y);
      if (score < best.score) best = { x, y, score };
      if (!score) return { x, y };
    }
  }
  return { x: best.x, y: best.y };
}

// ---------- boards ----------
/** Every board in this browser, as summaries. */
export async function listBoards() {
  await ready;
  return copy(boards.map(summary));
}

/** One board with all its pins. */
export async function getBoard(id) {
  await ready;
  const board = find(id);
  if (!board) return missing(id);
  if (recent !== id) {
    recent = id;
    saveIndex();
  }
  return copy({ ...summary(board), ...board });
}

const checkName = (name) => {
  const text = String(name ?? "").trim();
  if (!text) return [null, "Give your board a name."];
  if (text.length > 40) return [null, "Keep the name under 40 letters."];
  return [text, null];
};

/** A new, empty board. */
export async function createBoard({ name, emoji = "📌" } = {}) {
  await ready;
  const [text, bad] = checkName(name);
  if (bad) return no(400, "invalid", bad);
  const t = Date.now();
  const id = newId("b");
  const board = cleanBoard({ id, origin: id, emoji, name: text, owner: ME.screenName, createdAt: t, updatedAt: t, renamedAt: t, pins: [] });
  boards.splice(boards.findIndex((b) => b.from) >>> 0, 0, board);
  await Promise.all([save(board), saveIndex()]);
  return copy(summary(board));
}

export async function renameBoard(id, name) {
  await ready;
  const board = find(id);
  if (!board) return missing(id);
  const [text, bad] = checkName(name);
  if (bad) return no(400, "invalid", bad);
  board.name = text;
  board.renamedAt = Date.now();
  await touch(board);
  return copy(summary(board));
}

/** Deletes a board from this browser. Returns the whole board so it can come back. */
export async function deleteBoard(id) {
  await ready;
  const at = boards.findIndex((b) => b.id === id);
  if (at < 0) return missing(id);
  const [gone] = boards.splice(at, 1);
  if (recent === id) recent = boards[0]?.id ?? null;
  await Promise.all([dropKey(`board:${id}`), saveIndex()]);
  return copy({ board: gone, at });
}

/** Puts a deleted board back. */
export async function restoreBoard({ board, at = 0 }) {
  await ready;
  const clean = cleanBoard(board);
  if (find(clean.id)) return copy(summary(find(clean.id)));
  boards.splice(Math.min(at, boards.length), 0, clean);
  await Promise.all([save(clean), saveIndex()]);
  return copy(summary(clean));
}

// ---------- pins ----------
/** Adds a pin. Without `x` and `y` it lands on a free spot. */
export async function addPin(boardId, fields = {}) {
  await ready;
  const board = find(boardId);
  if (!board) return missing(boardId);
  if (board.pins.length >= 300) return no(400, "invalid", "This board is full. Start a new one.");
  const kind = fields.kind in SIZE ? fields.kind : "sticky";
  if (kind === "sticky" && !String(fields.text ?? "").trim()) return no(400, "invalid", "Write something on the note.");
  const w = fields.w ?? SIZE[kind][0];
  const spot = fields.x == null || fields.y == null ? findSpace(board.pins, kind, w) : { x: fields.x, y: fields.y };
  const colors = Object.values(PIN_COLORS);
  const taken = board.pins.some((p) => p.id === fields.id);
  const pin = cleanPin({
    r: Number((Math.random() * 6 - 3).toFixed(1)),
    color: colors[board.pins.length % colors.length],
    by: ME.screenName,
    ...fields,
    id: fields.id && !taken ? fields.id : newId("pin"),
    kind,
    ...spot,
    w,
    updatedAt: Date.now()
  });
  delete board.gone[pin.id];
  board.pins.push(pin);
  await touch(board);
  return copy(pin);
}

export const movePin = (boardId, pinId, x, y) =>
  withPin(boardId, pinId, (p) => {
    p.x = Math.max(0, Math.round(x));
    p.y = Math.max(0, Math.round(y));
  });

/** Changes a sticky note's words. */
export const editPin = (boardId, pinId, text) =>
  withPin(boardId, pinId, (p) => {
    if (!String(text).trim()) return "A note needs some words.";
    p.text = String(text).trim().slice(0, 600);
  });

/** Changes any of a pin's own fields (title, url, caption…). Unknown fields are dropped. */
export const updatePin = (boardId, pinId, fields) =>
  withPin(boardId, pinId, (p) => {
    const next = cleanPin({ ...p, ...fields, id: p.id, kind: p.kind });
    if (p.kind === "sticky" && !String(fields.text ?? p.text).trim()) return "A note needs some words.";
    for (const k of Object.keys(p)) delete p[k];
    Object.assign(p, next);
  });

/** A sticky note's paper color. */
export const setPinTint = (boardId, pinId, tint) =>
  withPin(boardId, pinId, (p) => {
    if (!TINTS.includes(tint)) return `There is no color called ${tint}.`;
    p.tint = tint;
  });

/** Any pin's pushpin color, by name. */
export const setPinColor = (boardId, pinId, name) =>
  withPin(boardId, pinId, (p) => {
    if (!PIN_COLORS[name]) return `There is no color called ${name}.`;
    p.color = PIN_COLORS[name];
  });

/** Takes a pin off the board. Remembers the removal so merges do not bring it back. */
export async function removePin(boardId, pinId) {
  await ready;
  const board = find(boardId);
  const at = board?.pins.findIndex((p) => p.id === pinId) ?? -1;
  if (at < 0) return no(404, "not_found", "That pin is gone.");
  const [pin] = board.pins.splice(at, 1);
  board.gone[pinId] = Date.now();
  await touch(board);
  return copy(pin);
}

/** Puts a pin on top of the others (the last pin is the top one). */
export async function raisePin(boardId, pinId) {
  await ready;
  const list = find(boardId)?.pins;
  const at = list?.findIndex((p) => p.id === pinId) ?? -1;
  if (at < 0) return no(404, "not_found", "That pin is gone.");
  list.push(list.splice(at, 1)[0]);
  await save(find(boardId));
  return copy({ id: pinId });
}

const ORDER = ["photo", "sticky", "person", "ticket", "link", "song"];
const TILT = [-2, 1.5, -1, 2.5, -2.5, 1];
const heightOf = (p) => (p.kind === "photo" ? p.w + 18 : (SIZE[p.kind]?.[1] ?? 90));
/** Lines the pins up in three tidy columns, photos first. */
export async function arrangePins(boardId) {
  await ready;
  const board = find(boardId);
  if (!board) return missing(boardId);
  const colW = 212;
  const gap = 16;
  const tops = [30, 30, 30];
  const t = Date.now();
  [...board.pins]
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
    .forEach((p, i) => {
      const c = tops.indexOf(Math.min(...tops));
      p.x = 26 + c * (colW + gap) + Math.round((colW - p.w) / 2);
      p.y = tops[c];
      p.r = TILT[i % TILT.length];
      p.updatedAt = t;
      tops[c] += heightOf(p) + gap;
    });
  await touch(board);
  return copy(board.pins);
}

/** Moves a pin to another board, onto a free spot there. */
export async function movePinToBoard(boardId, pinId, to) {
  await ready;
  const from = find(boardId);
  const at = from?.pins.findIndex((p) => p.id === pinId) ?? -1;
  if (at < 0) return no(404, "not_found", "That pin is gone.");
  const target = find(to);
  if (!target) return missing(to);
  if (to === boardId) return no(400, "invalid", "That pin is already on this board.");
  const [pin] = from.pins.splice(at, 1);
  from.gone[pinId] = Date.now();
  Object.assign(pin, findSpace(target.pins, pin.kind, pin.w));
  delete target.gone[pinId];
  target.pins.push(pin);
  await Promise.all([touch(from), touch(target, pin)]);
  return copy({ pin, from: boardId, to, toName: target.name });
}

// ---------- links and files ----------
/** The whole board, ready to go into a link: who shares it, when, and the board. */
export async function shareable(id) {
  await ready;
  const board = find(id);
  if (!board) return missing(id);
  return copy({ v: 1, by: ME.screenName, at: Date.now(), board });
}

/** My copy of a board that came back in a link (same origin), if I have one. */
export async function findCopy(board) {
  await ready;
  const mine = find(board.id) ?? boards.find((b) => b.origin === board.origin);
  return mine ? copy(summary(mine)) : null;
}

/**
 * Brings in a board from a link or a file.
 * mode "copy": a new board in this browser, marked with who shared it.
 * mode "merge": merges into `into` (pins by id, newest edit wins).
 */
export async function importBoard(incoming, { mode = "copy", into = null, by = "someone", at = Date.now() } = {}) {
  await ready;
  const theirs = cleanBoard(incoming);
  if (mode === "merge") {
    const mine = find(into);
    if (!mine) return missing(into);
    const result = mergeBoards(mine, theirs);
    if (mine.from) result.board.from = { by, at };
    boards[boards.indexOf(mine)] = result.board;
    await save(result.board);
    return copy({ ...result, board: summary(result.board) });
  }
  const id = find(theirs.id) ? newId("b") : theirs.id;
  const board = { ...theirs, id, from: { by, at }, updatedAt: Date.now() };
  boards.push(board);
  await Promise.all([save(board), saveIndex()]);
  return copy({ board: summary(board), added: board.pins.length, changed: 0, removed: 0 });
}

/** Every board, for a backup file. */
export async function exportBoards() {
  await ready;
  return copy({ kind: "wowo-boards", v: 1, exportedAt: new Date().toISOString(), boards });
}

/**
 * Restores a backup file: boards with an id this browser has are merged,
 * the rest are added as they were.
 */
export async function importBackup(file) {
  await ready;
  const list = Array.isArray(file?.boards) ? file.boards : [];
  let added = 0;
  let merged = 0;
  let first = null;
  for (const raw of list.slice(0, 200)) {
    const theirs = cleanBoard(raw);
    const mine = find(theirs.id);
    first ??= theirs.id;
    if (mine) {
      const { board } = mergeBoards(mine, theirs);
      boards[boards.indexOf(mine)] = board;
      await save(board);
      merged++;
    } else {
      boards.push(theirs);
      await save(theirs);
      added++;
    }
  }
  await saveIndex();
  return copy({ added, merged, first });
}
