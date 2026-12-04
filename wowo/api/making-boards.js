// Boards: the client for the pin boards part of the wowo server.
// Plans live in making.js.
//
// Owner: the making app.
import { ME, reply, fail, emit, newId, later } from "./making.js";
import { BOARDS, PINS, pin } from "./making-board-data.js";
import { FRIENDS, PEOPLE } from "./people.js";

// ---------- boards ----------
/**
 * @typedef {{ id: string, kind: "photo"|"sticky"|"person"|"ticket"|"link"|"song", x: number, y: number,
 *   w: number, r: number, color: string, by: string|null }} Pin  (plus fields for its kind:
 *   photo: caption, bg · sticky: text · person: screenName, note · ticket: dow, day, title, detail ·
 *   link: title, note · song: title, artist)
 */
const boardsSeen = new Set();
const SIZE = {
  photo: [150, 170],
  sticky: [150, 90],
  person: [212, 90],
  ticket: [230, 70],
  link: [230, 90],
  song: [200, 60]
};
const FRIEND_PINS = [
  [
    "kai_skates",
    () =>
      pin("sticky", 0, 0, 160, -2, "#4a85f2", {
        text: "found a cheaper bus pass. ask me",
        by: "kai_skates"
      })
  ],
  [
    "noorlights",
    () =>
      pin("photo", 0, 0, 140, 3, "#3cc552", {
        caption: "chalk bag!",
        bg: sky,
        by: "noorlights"
      })
  ],
  [
    "kai_skates",
    () =>
      pin("song", 0, 0, 200, 2, "#ffd23f", {
        title: "rope and rhythm",
        artist: "Belay Boys",
        by: "kai_skates"
      })
  ]
];

const boardCopy = (b) => ({
  ...b,
  members: [...b.members],
  count: (PINS[b.id]?.length ?? 0) + b.older
});
const findBoard = (id) => BOARDS.find((b) => b.id === id);
const missingBoard = (id) => fail(404, "not_found", `There is no board ${id}.`);

/** The spot on the cork (650 x 560) that covers the least of the other pins; a free spot if there is one. */
function findSpace(pins, kind, w) {
  const h = SIZE[kind]?.[1] ?? 90;
  const covered = (x, y) =>
    pins.reduce((sum, p) => {
      const dx = Math.min(x + w, p.x + p.w) - Math.max(x, p.x);
      const dy =
        Math.min(y + h, p.y + (SIZE[p.kind]?.[1] ?? 90)) - Math.max(y, p.y);
      return (
        sum +
        (dx > -8 && dy > -8 ? Math.max(dx + 8, 0) * Math.max(dy + 8, 0) : 0)
      );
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

function friendPins(board) {
  FRIEND_PINS.forEach(([name, make], i) =>
    later(20000 + i * 25000, () => {
      const pins = PINS[board.id];
      const added = make();
      Object.assign(added, findSpace(pins, added.kind, added.w));
      pins.push(added);
      emit("boards.pin", {
        boardId: board.id,
        pin: added,
        count: boardCopy(board).count
      });
      void name;
    })
  );
}

/**
 * June's boards and the ones shared with her. `count` is every pin on the board.
 * @endpoint GET /api/boards → Board[]  (id, emoji, name, section "mine"|"shared", owner, members, count)
 */
export function listBoards() {
  return reply(BOARDS.map(boardCopy));
}

/**
 * One board with its newest pins. Friends add pins to shared boards (push "boards.pin").
 * @endpoint GET /api/boards/{id} → Board & { pins: Pin[] } | 404 not_found
 */
export function getBoard(id) {
  const board = findBoard(id);
  if (!board) return missingBoard(id);
  for (const b of BOARDS) b.recent = b === board;
  if (!boardsSeen.has(id)) {
    boardsSeen.add(id);
    if (id === "b_climb") friendPins(board);
  }
  return reply({ ...boardCopy(board), pins: PINS[id] });
}

/**
 * A new, empty board only June can add to.
 * @endpoint POST /api/boards { name, emoji? } → Board | 400 invalid
 */
export function createBoard({ name, emoji = "📌" } = {}) {
  const text = String(name ?? "").trim();
  if (!text) return fail(400, "invalid", "Give your board a name.");
  const board = {
    id: newId("b"),
    emoji,
    name: text,
    section: "mine",
    owner: ME.screenName,
    members: [ME.screenName],
    older: 0
  };
  BOARDS.splice(
    BOARDS.findIndex((b) => b.section === "shared"),
    0,
    board
  );
  PINS[board.id] = [];
  return reply(boardCopy(board));
}

/**
 * Adds a pin. Without `x` and `y` the server picks a free spot.
 * @endpoint POST /api/boards/{id}/pins { kind, ...fields, note? } → Pin | 404 not_found | 400 invalid
 */
export function addPin(boardId, fields = {}) {
  const board = findBoard(boardId);
  if (!board) return missingBoard(boardId);
  const kind = fields.kind in SIZE ? fields.kind : "sticky";
  if (kind === "sticky" && !String(fields.text ?? "").trim())
    return fail(400, "invalid", "Write something on the note.");
  const w =
    fields.w ??
    (kind === "photo" ? 150 : kind === "sticky" ? 160 : SIZE[kind][0]);
  const spot =
    fields.x == null || fields.y == null
      ? findSpace(PINS[boardId], kind, w)
      : { x: fields.x, y: fields.y };
  const colors = ["#e8443a", "#4a85f2", "#3cc552", "#8757fb", "#ffd23f"];
  const added = {
    ...fields,
    id:
      fields.id && !PINS[boardId].some((p) => p.id === fields.id)
        ? fields.id
        : newId("pin"),
    kind,
    ...spot,
    w,
    r: fields.r ?? Number((Math.random() * 6 - 3).toFixed(1)),
    color: fields.color ?? colors[PINS[boardId].length % colors.length],
    by: fields.by ?? null
  };
  PINS[boardId].push(added);
  return reply(added);
}

/**
 * Moves a pin.
 * @endpoint PATCH /api/boards/{id}/pins/{pinId} { x, y } → Pin | 404 not_found
 */
export function movePin(boardId, pinId, x, y) {
  const found = PINS[boardId]?.find((p) => p.id === pinId);
  if (!found) return fail(404, "not_found", "That pin is gone.");
  found.x = Math.round(x);
  found.y = Math.round(y);
  return reply(found);
}

/**
 * Changes a sticky note's text.
 * @endpoint PATCH /api/boards/{id}/pins/{pinId} { text } → Pin | 404 not_found | 400 invalid
 */
export function editPin(boardId, pinId, text) {
  const found = PINS[boardId]?.find((p) => p.id === pinId);
  if (!found) return fail(404, "not_found", "That pin is gone.");
  if (!String(text).trim())
    return fail(400, "invalid", "A note needs some words.");
  found.text = String(text).trim();
  return reply(found);
}

/**
 * Takes a pin off the board.
 * @endpoint DELETE /api/boards/{id}/pins/{pinId} → Pin | 404 not_found
 */
export function removePin(boardId, pinId) {
  const list = PINS[boardId];
  const at = list?.findIndex((p) => p.id === pinId) ?? -1;
  if (at < 0) return fail(404, "not_found", "That pin is gone.");
  return reply(list.splice(at, 1)[0]);
}

// ---------- working with a board ----------
/** The note colors. A sticky stores the name; the window turns it into paper. */
export const TINTS = ["yellow", "pink", "blue", "green", "orange"];

/**
 * Renames a board. Anyone who can add to a board can rename it.
 * @endpoint PATCH /api/boards/{id} { name } → Board | 404 not_found | 400 invalid
 */
export function renameBoard(id, name) {
  const board = findBoard(id);
  if (!board) return missingBoard(id);
  const text = String(name ?? "").trim();
  if (!text) return fail(400, "invalid", "A board needs a name.");
  if (text.length > 40) return fail(400, "invalid", "Keep the name under 40 letters.");
  board.name = text;
  return reply(boardCopy(board));
}

/**
 * Changes a sticky note's color.
 * @endpoint PATCH /api/boards/{id}/pins/{pinId} { tint: "yellow"|"pink"|"blue"|"green"|"orange" } → Pin | 404 not_found | 400 invalid
 */
export function setPinTint(boardId, pinId, tint) {
  const found = PINS[boardId]?.find((p) => p.id === pinId);
  if (!found) return fail(404, "not_found", "That pin is gone.");
  if (found.kind !== "sticky") return fail(400, "invalid", "Only notes come in colors.");
  if (!TINTS.includes(tint)) return fail(400, "invalid", `There is no color called ${tint}.`);
  found.tint = tint;
  return reply(found);
}

/**
 * Puts a pin on top of the others (the last pin is the top one).
 * @endpoint POST /api/boards/{id}/pins/{pinId}/raise → { id } | 404 not_found
 */
export function raisePin(boardId, pinId) {
  const list = PINS[boardId];
  const at = list?.findIndex((p) => p.id === pinId) ?? -1;
  if (at < 0) return fail(404, "not_found", "That pin is gone.");
  list.push(list.splice(at, 1)[0]);
  return reply({ id: pinId });
}

const ORDER = ["photo", "sticky", "person", "ticket", "link", "song"];
const TILT = [-2, 1.5, -1, 2.5, -2.5, 1];
const heightOf = (p) => (p.kind === "photo" ? p.w + 18 : (SIZE[p.kind]?.[1] ?? 90));
/**
 * Lines the pins up in three tidy columns, photos first. Friends keep their pins;
 * only places change.
 * @endpoint POST /api/boards/{id}/arrange → Pin[] | 404 not_found
 */
export function arrangePins(boardId) {
  const list = PINS[boardId];
  if (!list) return missingBoard(boardId);
  const colW = 212;
  const gap = 16;
  const tops = [30, 30, 30];
  const sorted = [...list].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  sorted.forEach((p, i) => {
    const c = tops.indexOf(Math.min(...tops));
    p.x = 26 + c * (colW + gap) + Math.round((colW - p.w) / 2);
    p.y = tops[c];
    p.r = TILT[i % TILT.length];
    tops[c] += heightOf(p) + gap;
  });
  return reply(list);
}

/**
 * Moves a pin to another board. The server picks a free spot there.
 * @endpoint POST /api/boards/{id}/pins/{pinId}/move { to } → { pin, from, to, toName } | 404 not_found | 400 invalid
 */
export function movePinToBoard(boardId, pinId, to) {
  const list = PINS[boardId];
  const at = list?.findIndex((p) => p.id === pinId) ?? -1;
  if (at < 0) return fail(404, "not_found", "That pin is gone.");
  const target = findBoard(to);
  if (!target) return missingBoard(to);
  if (to === boardId) return fail(400, "invalid", "That pin is already on this board.");
  const [pin] = list.splice(at, 1);
  Object.assign(pin, findSpace(PINS[to], pin.kind, pin.w));
  PINS[to].push(pin);
  return reply({ pin, from: boardId, to, toName: target.name });
}

const COUNT_ME_IN = ["count me in!", "i'll bring snacks", "saving this for later"];
let counted = 0;
/**
 * Adds a friend to a board so they can add pins. A friend who is here pins a note a
 * few seconds later (push "boards.pin"), the way friends will on the server.
 * @endpoint POST /api/boards/{id}/members { screenName } → Board | 404 not_found | 409 already_member
 */
export function inviteToBoard(id, screenName) {
  const board = findBoard(id);
  if (!board) return missingBoard(id);
  if (!FRIENDS.includes(screenName)) return fail(404, "not_found", `${screenName} is not your friend.`);
  if (board.members.includes(screenName))
    return fail(409, "already_member", `${screenName} is already on ${board.name}.`);
  board.members.push(screenName);
  if (PEOPLE[screenName].status === "here") {
    later(6000, () => {
      const pins = PINS[id];
      const added = pin("sticky", 0, 0, 160, 2, "#4a85f2", {
        text: COUNT_ME_IN[counted++ % COUNT_ME_IN.length],
        by: screenName,
        tint: "pink"
      });
      Object.assign(added, findSpace(pins, "sticky", added.w));
      pins.push(added);
      emit("boards.pin", { boardId: id, pin: added, count: boardCopy(board).count });
    });
  }
  return reply(boardCopy(board));
}
