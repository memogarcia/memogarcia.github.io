// The Boards window: a cork board of pins with a toolbar (Add, Invite, Tidy up,
// filters), a selection bar for the pin you pick (colors, Open, Remove), and
// pins you can drag onto another board in the list.
import { $, $$, esc, toast, open, winBy, home_pos } from "../desk.js";
import { on } from "../api/mock.js";
import {
  listBoards,
  getBoard,
  addPin,
  editPin,
  removePin,
  createBoard,
  renameBoard,
  setPinTint,
  arrangePins,
  movePinToBoard,
  inviteToBoard,
  TINTS
} from "../api/making-boards.js";
import { listPlans } from "../api/making.js";
import { listLibrary, getPlaylist } from "../api/media.js";
import { listFriends } from "../api/people.js";
import { im } from "../talk.js";
import { viewPhoto } from "./media.js";
import { guard } from "./making-util.js";
import { boardPins, editing } from "./making-board-pins.js";
import { barHtml, corkHtml, listHtml, pinHtml } from "./making-board-view.js";
import { openPlanByTitle } from "./making-plans.js";

const state = {
  id: null,
  board: null,
  boards: [],
  offs: [],
  token: 0,
  dragged: null,
  sel: null, // the selected pin's id
  filter: "all",
  menu: null, // { step: "kinds" | "photo" | "person" | "plan" | "link" | "song" | "invite", items? }
  naming: false,
  fresh: new Set() // boards a friend pinned to since you last looked
};
const { drag, nudgePin, paintSelection, pinEl, pinOf, placeBar, select } = boardPins(state, moveToBoard);
const EMOJI = ["📌", "🗺️", "🎁", "🌿", "🎬", "📚", "🏕️", "🎨", "🍰", "✈️"];
// ---------- paint ----------
function paintBar(win) {
  const wasOpen = Boolean($(".bd-menu", win));
  $(".bd-bar", win).innerHTML = barHtml(state.board, state);
  if (state.menu?.step === "link") $(".bd-menu input", win)?.focus();
  else if (!wasOpen && state.menu) $(".bd-menu button", win)?.focus({ preventScroll: true });
}
const paintList = (win) => {
  $(".bd-list", win).innerHTML = listHtml(state);
  if (state.naming) $(".bd-new input", win)?.focus();
};
function applyFilter(win) {
  const f = state.filter;
  for (const el of $$(".cork .pin", win)) el.classList.toggle("faded", f !== "all" && el.dataset.kind !== f);
}

async function refreshList(win) {
  const boards = await guard(win, listBoards());
  if (boards) {
    state.boards = boards;
    paintList(win);
  }
}

/** Shows a board. `freshPin` gets a drop-in animation. */
export async function showBoard(win, id, freshPin) {
  const token = ++state.token;
  const [boards, board] = await Promise.all([
    guard(win, listBoards()),
    guard(win, id ? getBoard(id) : listBoards().then((l) => getBoard((l.find((b) => b.recent) ?? l[0]).id)))
  ]);
  if (!boards || !board || token !== state.token) return;
  if (state.id !== board.id) {
    state.sel = null;
    state.filter = "all";
    state.menu = null;
  }
  state.id = board.id;
  state.board = board;
  state.boards = boards;
  state.fresh.delete(board.id);
  $(".ttl", win).textContent = `Boards · ${board.name}`;
  paintList(win);
  paintBar(win);
  const cork = $(".cork", win);
  cork.innerHTML = corkHtml(board, state.sel);
  applyFilter(win);
  cork.classList.remove("swap");
  void cork.offsetWidth;
  cork.classList.add("swap");
  paintSelection(win);
  if (freshPin) $(`[data-pin="${CSS.escape(freshPin)}"]`, cork)?.classList.add("drop");
}

const emptyCheck = (win) => {
  const empty = $(".bd-empty", win);
  if (empty) empty.hidden = Boolean($(".cork .pin", win));
};

// ---------- selection ----------
// ---------- pins ----------
async function remove(win, el) {
  const id = state.id;
  const pin = pinOf(el.dataset.pin);
  if (state.sel === el.dataset.pin) state.sel = null;
  el.remove();
  paintSelection(win);
  emptyCheck(win);
  const gone = await guard(win, removePin(id, el.dataset.pin));
  if (!gone) return;
  state.board.pins = state.board.pins.filter((p) => p.id !== gone.id);
  refreshList(win);
  paintBar(win);
  toast(`Removed from <b>${esc(state.board.name)}</b>. <b>Undo</b>`, {
    ms: 5000,
    onClick: async () => {
      const back = await guard(win, addPin(id, pin ?? gone));
      if (!back) return;
      if (state.id === id) {
        state.board.pins.push(back);
        $(".bd-empty", win)?.insertAdjacentHTML("beforebegin", pinHtml(back, true, state.sel));
        applyFilter(win);
        emptyCheck(win);
        paintBar(win);
      }
      refreshList(win);
    }
  });
}

async function activate(win, el) {
  const pin = pinOf(el.dataset.pin);
  if (!pin) return;
  if (pin.kind === "photo") viewPhoto($(".img", el));
  else if (pin.kind === "person") im(pin.screenName);
  else if (pin.kind === "ticket") openPlanByTitle(pin.title);
  else if (pin.kind === "link") toast("Opens in your browser");
  else if (pin.kind === "song") toast(`♫ <b>${esc(pin.title)}</b> plays in Music`);
}

function startEdit(win, el) {
  const text = $(".pin-text", el);
  if (el.dataset.kind !== "sticky" || !text || text.isContentEditable) return;
  const pin = pinOf(el.dataset.pin);
  select(win, el);
  $(".pin-x", el).hidden = true;
  text.dataset.was = pin.text;
  text.contentEditable = "plaintext-only";
  text.focus();
  getSelection().selectAllChildren(text);
}
async function endEdit(win, el, save) {
  const text = $(".pin-text", el);
  if (!text?.isContentEditable) return;
  const was = text.dataset.was;
  const value = text.textContent.trim();
  text.contentEditable = "false";
  text.removeAttribute("contenteditable");
  delete text.dataset.was;
  $(".pin-x", el).hidden = false;
  const paint = (t) => (text.textContent = t);
  if (!save || !value || value === was) return paint(was);
  paint(value);
  const done = await guard(win, editPin(state.id, el.dataset.pin, value));
  if (!done) paint(was);
  else if (pinOf(done.id)) pinOf(done.id).text = done.text;
  el.focus({ preventScroll: true });
}

async function tint(win, name) {
  const el = pinEl(state.sel);
  const pin = pinOf(state.sel);
  if (!el || !pin) return;
  const was = pin.tint;
  el.classList.remove(...TINTS.map((t) => `t-${t}`));
  el.classList.add(`t-${name}`);
  pin.tint = name;
  paintSelection(win);
  const done = await guard(win, setPinTint(state.id, pin.id, name));
  if (!done) {
    pin.tint = was;
    el.classList.remove(`t-${name}`);
    if (was) el.classList.add(`t-${was}`);
    paintSelection(win);
  }
}

/** Puts something on the board at a free spot and lets it drop in. */
async function pinSomething(win, fields) {
  state.menu = null;
  const added = await guard(win, addPin(state.id, fields));
  if (!added) return;
  state.board.pins.push(added);
  $(".bd-empty", win).insertAdjacentHTML("beforebegin", pinHtml(added, true, state.sel));
  emptyCheck(win);
  applyFilter(win);
  refreshList(win);
  paintBar(win);
  const el = pinEl(added.id);
  el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  state.sel = null;
  select(win, el);
  return added;
}

async function newNote(win) {
  const added = await pinSomething(win, { kind: "sticky", text: "New note. Double-click to write." });
  if (added) setTimeout(() => startEdit(win, pinEl(added.id)), 60);
}

async function openKind(win, kind) {
  if (kind === "sticky") return newNote(win);
  try {
    if (kind === "photo") state.menu = { step: "photo", items: (await listLibrary("all")).photos.slice(0, 12) };
    else if (kind === "person") state.menu = { step: "person", items: await listFriends() };
    else if (kind === "ticket") state.menu = { step: "plan", items: await listPlans() };
    else if (kind === "song") state.menu = { step: "song", items: await getPlaylist() };
    else state.menu = { step: "link" };
    paintBar(win);
  } catch (error) {
    toast(esc(error.message || "Something went wrong."));
  }
}

async function tidy(win) {
  const cork = $(".cork", win);
  const pins = await guard(win, arrangePins(state.id));
  if (!pins) return;
  cork.classList.add("tidy");
  for (const p of pins) {
    Object.assign(pinOf(p.id) ?? {}, p);
    const el = pinEl(p.id);
    el?.style.setProperty("--px", `${p.x}px`);
    el?.style.setProperty("--py", `${p.y}px`);
    el?.style.setProperty("--r", `${p.r}deg`);
  }
  state.board.pins = pins;
  cork.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  placeBarLater(win);
  setTimeout(() => cork.classList.remove("tidy"), 700);
}
const placeBarLater = (win) => {
  for (const ms of [60, 250, 520]) setTimeout(() => placeBar(win), ms);
};

async function moveToBoard(win, el, to) {
  const from = state.id;
  const pin = pinOf(el.dataset.pin);
  if (!pin) return;
  const moved = await guard(win, movePinToBoard(from, pin.id, to));
  if (!moved) return;
  el.classList.add("leaving");
  setTimeout(() => el.remove(), 180);
  state.board.pins = state.board.pins.filter((p) => p.id !== pin.id);
  if (state.sel === pin.id) state.sel = null;
  paintSelection(win);
  emptyCheck(win);
  paintBar(win);
  refreshList(win);
  toast(`Moved to <b>${esc(moved.toName)}</b>. <b>Undo</b>`, {
    ms: 5000,
    onClick: async () => {
      await guard(win, movePinToBoard(to, pin.id, from));
      showBoard(win, state.id);
    }
  });
}

// ---------- names ----------
function renameStart(win) {
  const h = $(".bd-name", win);
  if (!h || h.tagName === "INPUT") return;
  const input = document.createElement("input");
  input.className = "field bd-name-in";
  input.value = state.board.name;
  input.maxLength = 40;
  input.setAttribute("aria-label", "Board name");
  h.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async (save) => {
    if (done) return;
    done = true;
    const name = input.value.trim();
    if (save && name && name !== state.board.name) {
      const made = await guard(win, renameBoard(state.id, name));
      if (made) {
        state.board.name = made.name;
        $(".ttl", win).textContent = `Boards · ${made.name}`;
        refreshList(win);
      }
    }
    paintBar(win);
  };
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") (e.preventDefault(), e.stopPropagation(), finish(true));
    else if (e.key === "Escape") (e.preventDefault(), e.stopPropagation(), finish(false));
  });
  input.addEventListener("blur", () => finish(true));
}

async function createFromForm(win, form) {
  const name = $("input", form).value.trim();
  state.naming = false;
  if (!name) return paintList(win);
  const made = await guard(win, createBoard({ name, emoji: EMOJI[Math.floor(Math.random() * EMOJI.length)] }));
  if (!made) return paintList(win);
  await showBoard(win, made.id);
  state.menu = { step: "kinds" };
  paintBar(win);
}

async function inviteMenu(win) {
  if (state.menu?.step === "invite") return ((state.menu = null), paintBar(win));
  const friends = await listFriends();
  state.menu = { step: "invite", items: friends.filter((f) => !state.board.members.includes(f.screenName)) };
  paintBar(win);
}
async function invite(win, name) {
  state.menu = null;
  const board = await guard(win, inviteToBoard(state.id, name));
  if (!board) return;
  state.board.members = board.members;
  toast(`<b>${esc(name)}</b> can add pins to <b>${esc(board.name)}</b> now`);
  paintBar(win);
  refreshList(win);
}

// ---------- window ----------
export const boards = {
  mount(win) {
    home_pos.set(win, { x: 18, y: 16, w: 930, h: 640 });
    win.addEventListener("pointerdown", (e) => drag(win, e));
    win.addEventListener("dblclick", (e) => {
      if (e.target.closest(".bd-name")) return renameStart(win);
      const el = e.target.closest(".cork .pin");
      if (el) startEdit(win, el);
    });
    win.addEventListener("focusout", (e) => {
      const text = e.target.closest?.(".pin-text");
      if (text?.isContentEditable) endEdit(win, text.closest(".pin"), true);
    });
    win.addEventListener("keydown", (e) => {
      const text = e.target.closest?.(".pin-text");
      if (e.key === "Escape" && text?.isContentEditable) endEdit(win, text.closest(".pin"), false);
    });
    $(".bd", win).innerHTML =
      `<nav class="bd-list" aria-label="My boards"></nav><div class="bd-main"><div class="bd-bar"></div><div class="cork"></div></div>`;
  },
  open(win) {
    showBoard(win, state.id);
    state.offs.push(
      on("boards.pin", ({ boardId, pin }) => {
        if (boardId === state.id) {
          state.board.pins.push(pin);
          $(".bd-empty", win)?.insertAdjacentHTML("beforebegin", pinHtml(pin, true, state.sel));
          applyFilter(win);
          emptyCheck(win);
          paintBar(win);
        } else state.fresh.add(boardId);
        refreshList(win);
      })
    );
  },
  close() {
    for (const off of state.offs.splice(0)) off();
    state.menu = null;
    state.naming = false;
  },
  click(event, win) {
    const t = event.target;
    if (t.closest("a.x")) return false;
    if (state.dragged?.contains(t)) return true;
    // popovers close on any click outside them
    if (state.menu && !t.closest(".bd-host")) {
      state.menu = null;
      paintBar(win);
    }
    const act = t.closest("[data-act]")?.dataset.act;
    const kindAdd = t.closest("[data-kind-add]");
    if (kindAdd) return (openKind(win, kindAdd.dataset.kindAdd), true);
    if (act === "add") {
      state.menu = state.menu ? null : { step: "kinds" };
      paintBar(win);
      return true;
    }
    if (act === "menuback") return ((state.menu = { step: "kinds" }), paintBar(win), true);
    if (act === "invite") return (inviteMenu(win), true);
    if (act === "tidy") return (tidy(win), true);
    if (act === "newboard") {
      state.naming = !state.naming;
      paintList(win);
      return true;
    }
    const inv = t.closest("[data-invite]");
    if (inv) return (invite(win, inv.dataset.invite), true);
    const photo = t.closest("[data-photo]");
    if (photo && t.closest(".bd-menu")) {
      const p = state.menu.items.find((x) => x.id === photo.dataset.photo);
      pinSomething(win, { kind: "photo", bg: p.art, caption: p.caption || "", by: p.by === "june.bug" ? null : p.by });
      return true;
    }
    const friend = t.closest("[data-friend]");
    if (friend) {
      const f = state.menu.items.find((x) => x.screenName === friend.dataset.friend);
      pinSomething(win, { kind: "person", screenName: f.screenName, note: "friend · wowo page" });
      return true;
    }
    const plan = t.closest("[data-plan]");
    if (plan) {
      const p = state.menu.items.find((x) => x.id === plan.dataset.plan);
      pinSomething(win, { kind: "ticket", dow: p.dow, day: p.day, title: p.title, detail: p.time });
      return true;
    }
    const song = t.closest("[data-song]");
    if (song) {
      const s = state.menu.items.find((x) => x.id === song.dataset.song);
      pinSomething(win, { kind: "song", title: s.title, artist: s.artist });
      return true;
    }
    const filter = t.closest("[data-filter]");
    if (filter) {
      state.filter = filter.dataset.filter;
      paintBar(win);
      applyFilter(win);
      return true;
    }
    const sw = t.closest("[data-tint]");
    if (sw) return (tint(win, sw.dataset.tint), true);
    if (t.closest(".pin-bar")) {
      const el = pinEl(state.sel);
      if (act === "remove" && el) remove(win, el);
      else if (act === "edit" && el) startEdit(win, el);
      else if (act === "open" && el) activate(win, el);
      return true;
    }
    const x = t.closest(".pin-x");
    if (x) return (remove(win, x.closest(".pin")), true);
    const row = t.closest(".bd-list [data-board]");
    if (row) {
      state.naming = false;
      return (showBoard(win, row.dataset.board), true);
    }
    const el = t.closest(".cork .pin");
    if (el && !editing(el)) {
      select(win, el);
      if (el.dataset.kind !== "sticky") activate(win, el);
      return true;
    }
    if (t.closest(".cork") && !t.closest(".bd-empty .btn")) select(win, null);
    return true;
  },
  submit(event, win) {
    const form = event.target.closest("[data-form]");
    if (form?.dataset.form === "board") createFromForm(win, form);
    else if (form?.dataset.form === "link") {
      const title = $("input[name=title]", form).value.trim();
      if (title) pinSomething(win, { kind: "link", title, note: "a link from outside wowo" });
    }
    return true;
  },
  key(event, win) {
    const t = event.target;
    const el = t.closest?.(".pin");
    if (editing(el ?? t)) {
      if (event.key === "Enter" && !event.shiftKey) return (event.preventDefault(), endEdit(win, el, true), true);
      return false;
    }
    if (t.matches?.("input")) {
      if (event.key === "Escape" && state.naming) return ((state.naming = false), paintList(win), true);
      return false;
    }
    if (event.key === "Escape") {
      if (state.menu) return ((state.menu = null), paintBar(win), true);
      if (state.sel) return (select(win, null), true);
    }
    if (event.key === "Enter" && t.matches("[role=button]")) return (t.click(), true);
    if (el && (event.key === "Delete" || event.key === "Backspace")) return (remove(win, el), true);
    if (el && event.key === "F2") return (startEdit(win, el), true);
    if (el && event.key.startsWith("Arrow")) {
      nudgePin(win, el, event);
      return (event.preventDefault(), true);
    }
    return false;
  }
};

/** Opens Boards on a board, with one pin dropping in. Used by Pin it. */
export async function openBoard(id, freshPin) {
  const win = winBy("Boards");
  open(win);
  await showBoard(win, id, freshPin);
}
