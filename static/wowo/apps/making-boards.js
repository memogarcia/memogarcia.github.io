// The Boards window: cork boards that live only in this browser. A list of
// boards (new, rename, delete, Export, Import), a toolbar (Tidy up, Share,
// Add), pins you drag, edit, recolor and raise, and the "Open shared board"
// prompt for boards that arrive inside a link.
import { $, $$, esc, toast, open, winBy, home_pos } from "../desk.js";
import * as api from "../api/making-boards.js";
import { kept } from "../api/making-board-store.js";
import { guard } from "./making-util.js";
import { boardPins, editing } from "./making-board-pins.js";
import { boardActs } from "./making-board-acts.js";
import { barHtml, corkHtml, listHtml, noBoardHtml, promptHtml } from "./making-board-view.js";
import { takePending, watchShared } from "./making-board-share.js";

const state = {
  id: null,
  board: null,
  boards: [],
  token: 0,
  dragged: null,
  sel: null, // the selected pin's id
  filter: "all",
  menu: null, // { step: "kinds"|"photo"|"image"|"link"|"person"|"plan"|"song"|"edit"|"share", … }
  naming: false,
  prompt: null // a board that arrived in a link or a file: { by, at, board, match } | { error }
};
const EMOJI = ["📌", "🗺️", "🎁", "🌿", "🎬", "📚", "🏕️", "🎨", "🍰", "✈️"];

// ---------- paint ----------
function paintBar(win) {
  if (!state.board) return;
  const wasOpen = Boolean($(".bd-menu", win));
  $(".bd-bar", win).innerHTML = barHtml(state.board, state);
  if ($(".bd-menu input:not([readonly])", win)) $(".bd-menu input", win).focus();
  else if (!wasOpen && state.menu) $(".bd-menu button", win)?.focus({ preventScroll: true });
}
const paintList = (win) => {
  $(".bd-list", win).innerHTML = listHtml(state, kept);
  if (state.naming) $(".bd-new input", win)?.focus();
};
function applyFilter(win) {
  const f = state.filter;
  for (const el of $$(".cork .pin", win)) el.classList.toggle("faded", f !== "all" && el.dataset.kind !== f);
}
const emptyCheck = (win) => {
  const empty = $(".bd-empty", win);
  if (empty) empty.hidden = Boolean($(".cork .pin", win));
};
async function refreshList(win) {
  const boards = await guard(win, api.listBoards());
  if (boards) {
    state.boards = boards;
    paintList(win);
  }
}

/** Shows a board (or the last one you looked at). `freshPin` gets a drop-in animation. */
export async function showBoard(win, id, freshPin) {
  const token = ++state.token;
  const boards = await guard(win, api.listBoards());
  if (!boards || token !== state.token) return;
  state.boards = boards;
  const want = boards.find((b) => b.id === id) ?? boards.find((b) => b.recent) ?? boards[0];
  if (!want) {
    Object.assign(state, { id: null, board: null, sel: null, menu: null });
    $(".ttl", win).textContent = "Boards";
    paintList(win);
    $(".bd-bar", win).innerHTML = "";
    $(".cork", win).innerHTML = noBoardHtml();
    return;
  }
  const board = await guard(win, api.getBoard(want.id));
  if (!board || token !== state.token) return;
  if (state.id !== board.id) Object.assign(state, { sel: null, filter: "all", menu: null });
  state.id = board.id;
  state.board = board;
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

// ---------- sticky notes, written right on the board ----------
function startEdit(win, el) {
  const text = $(".pin-text", el);
  if (el?.dataset.kind !== "sticky" || !text || text.isContentEditable) return;
  const pin = pinOf(el.dataset.pin);
  select(win, el);
  $(".pin-x", el).hidden = true;
  text.dataset.was = pin.text;
  try {
    text.contentEditable = "plaintext-only";
  } catch {
    text.contentEditable = "true";
  }
  text.focus();
  getSelection().selectAllChildren(text);
}
async function endEdit(win, el, save) {
  const text = $(".pin-text", el);
  if (!text?.isContentEditable) return;
  const was = text.dataset.was;
  const value = text.textContent.trim();
  text.removeAttribute("contenteditable");
  delete text.dataset.was;
  $(".pin-x", el).hidden = false;
  const paint = (t) => (text.textContent = t);
  if (!save || !value || value === was) return paint(was);
  paint(value);
  const done = await guard(win, api.editPin(state.id, el.dataset.pin, value));
  if (!done) paint(was);
  else if (pinOf(done.id)) Object.assign(pinOf(done.id), done);
  el.focus({ preventScroll: true });
}

// ---------- the pieces ----------
const pins = boardPins(state, (win, el, to) => acts.moveToBoard(win, el, to));
const { drag, nudgePin, paintSelection, pinEl, pinOf, placeBar, select } = pins;
const acts = boardActs({
  state, paintBar, refreshList, showBoard, applyFilter, emptyCheck, startEdit, prompt: showPrompt, ...pins
});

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
      const made = await guard(win, api.renameBoard(state.id, name));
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
  const made = await guard(win, api.createBoard({ name, emoji: EMOJI[Math.floor(Math.random() * EMOJI.length)] }));
  if (!made) return paintList(win);
  await showBoard(win, made.id);
  state.menu = { step: "kinds" };
  paintBar(win);
}

// ---------- boards that arrive in a link ----------
function paintPrompt(win) {
  $(".bd-import", win)?.remove();
  if (state.prompt) {
    $(".bd-main", win).insertAdjacentHTML("beforeend", promptHtml(state.prompt));
    $(".bd-import .btn.go, .bd-import .btn", win)?.focus();
  }
}
/** Shows the "Open shared board" prompt for a cleaned share ({ by, at, board }). */
async function showPrompt(win, share) {
  state.prompt = share.error ? share : { ...share, match: await api.findCopy(share.board) };
  paintPrompt(win);
}
async function checkPending(win) {
  const data = takePending();
  if (data) showPrompt(win, await acts.readLink(data));
}
async function answerPrompt(win, act) {
  const pr = state.prompt;
  state.prompt = null;
  paintPrompt(win);
  if (act === "imp-cancel" || !pr?.board) return;
  const mode = act === "imp-merge" ? "merge" : "copy";
  const done = await guard(win, api.importBoard(pr.board, { mode, into: pr.match?.id, by: pr.by, at: pr.at }));
  if (!done) return;
  await showBoard(win, done.board.id);
  if (mode === "copy") toast(`Saved a copy of <b>${esc(done.board.name)}</b> from ${esc(pr.by)}`);
  else toast(`Merged: ${done.added} new, ${done.changed} changed, ${done.removed} removed`);
}
watchShared((win) => checkPending(win));

// ---------- window ----------
export const boards = {
  mount(win) {
    home_pos.set(win, { x: 18, y: 16, w: 930, h: 640 });
    win.addEventListener("pointerdown", (e) => drag(win, e));
    win.addEventListener("dblclick", (e) => {
      if (e.target.closest(".bd-name")) return renameStart(win);
      const el = e.target.closest(".cork .pin");
      if (el) acts.edit(win, el);
    });
    win.addEventListener("focusout", (e) => {
      const text = e.target.closest?.(".pin-text");
      if (text?.isContentEditable) endEdit(win, text.closest(".pin"), true);
    });
    $(".bd", win).innerHTML =
      `<nav class="bd-list" aria-label="My boards"></nav><div class="bd-main"><div class="bd-bar"></div><div class="cork"></div></div>`;
  },
  async open(win) {
    await showBoard(win, state.id);
    checkPending(win);
  },
  close() {
    state.menu = null;
    state.naming = false;
  },
  click(event, win) {
    const t = event.target;
    if (t.closest("a.x")) return false;
    if (state.dragged?.contains(t)) return true;
    const act = t.closest("[data-act]")?.dataset.act;
    if (act?.startsWith("imp-")) return (answerPrompt(win, act), true);
    if (act === "export") return (acts.exportAll(win), true);
    if (act === "import") return (acts.importFile(win), true);
    if (act === "newboard") return ((state.naming = !state.naming), paintList(win), true);
    const row = t.closest(".bd-list [data-board]");
    if (row) return ((state.naming = false), showBoard(win, row.dataset.board), true);
    if (!state.board) return true;
    // popovers close on any click outside them
    if (state.menu && !t.closest(".bd-host")) {
      state.menu = null;
      paintBar(win);
    }
    const kindAdd = t.closest("[data-kind-add]");
    if (kindAdd) return (acts.openKind(win, kindAdd.dataset.kindAdd), true);
    if (act === "add") return ((state.menu = state.menu ? null : { step: "kinds" }), paintBar(win), true);
    if (act === "menuback") return ((state.menu = { step: "kinds" }), paintBar(win), true);
    if (act === "photofile") return (acts.photoFile(win), true);
    if (act === "share") return (acts.share(win), true);
    if (act === "copylink") return (acts.copyLink(win), true);
    if (act === "tidy") return (acts.tidy(win), true);
    if (act === "rename") return (renameStart(win), true);
    if (act === "delboard") return (acts.deleteBoard(win), true);
    if (t.closest(".bd-menu") && acts.pick(win, t)) return true;
    const filter = t.closest("[data-filter]");
    if (filter) {
      state.filter = filter.dataset.filter;
      paintBar(win);
      applyFilter(win);
      return true;
    }
    const sw = t.closest("[data-tint], [data-color]");
    if (sw) return (acts.recolor(win, sw.dataset.tint ? "tint" : "color", sw.dataset.tint ?? sw.dataset.color), true);
    if (t.closest(".pin-bar")) {
      const el = pinEl(state.sel);
      if (act === "remove" && el) acts.remove(win, el);
      else if (act === "edit" && el) acts.edit(win, el);
      else if (act === "open" && el) acts.activate(win, el);
      return true;
    }
    const x = t.closest(".pin-x");
    if (x) return (acts.remove(win, x.closest(".pin")), true);
    const el = t.closest(".cork .pin");
    if (el && !editing(el)) return (select(win, el), true);
    if (t.closest(".cork") && !t.closest(".bd-empty .btn")) select(win, null);
    if (t.closest(".bd-empty [data-act=add]")) ((state.menu = { step: "kinds" }), paintBar(win));
    return true;
  },
  submit(event, win) {
    const form = event.target.closest("[data-form]");
    if (form?.dataset.form === "board") createFromForm(win, form);
    else if (form) acts.submitForm(win, form);
    return true;
  },
  key(event, win) {
    const t = event.target;
    const el = t.closest?.(".cork .pin");
    if (editing(el ?? t)) {
      if (event.key === "Enter" && !event.shiftKey) return (event.preventDefault(), endEdit(win, el, true), true);
      if (event.key === "Escape") return (event.preventDefault(), endEdit(win, el, false), true);
      return false;
    }
    if (t.matches?.("input")) {
      if (event.key !== "Escape") return false;
      if (state.naming) return ((state.naming = false), paintList(win), true);
    }
    if (event.key === "Escape") {
      if (state.prompt) return (answerPrompt(win, "imp-cancel"), true);
      if (state.menu) return ((state.menu = null), paintBar(win), true);
      if (state.sel) return (select(win, null), true);
    }
    if (event.key === "Enter" && t.matches("[role=button]")) return (t.click(), true);
    if (!el) return false;
    if (event.key === "Enter") return (el.dataset.kind === "sticky" ? acts.edit(win, el) : acts.activate(win, el), true);
    if (event.key === "Delete" || event.key === "Backspace") return (acts.remove(win, el), true);
    if (event.key === "F2") return (acts.edit(win, el), true);
    if (event.key.startsWith("Arrow")) return (nudgePin(win, el, event), event.preventDefault(), true);
    return false;
  }
};

/** Opens Boards on a board, with one pin dropping in. Used by Pin it. */
export async function openBoard(id, freshPin) {
  const win = winBy("Boards");
  open(win);
  await showBoard(win, id, freshPin);
}
