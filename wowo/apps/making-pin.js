// The Pin it window: choose a board and pin something.
import { $, esc, toast, open, close, winBy } from "../desk.js";
import { listBoards, createBoard, addPin } from "../api/making-boards.js";
import { getPinDraft } from "../api/making-apps.js";
import { guard, say } from "./making-util.js";
import { openBoard } from "./making-boards.js";

const state = {
  draft: null,
  boards: [],
  pick: null,
  want: { kind: "photo", board: null }
};
const NEW = "__new";

async function render(win) {
  const { kind, board } = state.want;
  state.want = { kind: "photo", board: null };
  const [draft, boards] = await Promise.all([
    guard(win, getPinDraft(kind)),
    guard(win, listBoards())
  ]);
  if (!draft || !boards) return;
  state.draft = draft;
  state.boards = boards;
  const has = (id) => boards.some((b) => b.id === id);
  state.pick = [board, draft.board, boards[0]?.id].find(has) ?? NEW;
  paint(win);
}

function paint(win) {
  const { draft, boards, pick } = state;
  const preview = draft.bg?.startsWith("#")
    ? `background:${esc(draft.bg)}`
    : `background:${esc(draft.bg ?? "#eee")}`;
  const radio = (id, label, on) =>
    `<span class="radio" role="radio" aria-checked="${on}" tabindex="0" data-board="${esc(id)}"><span class="o${on ? " on" : ""}"></span><span>${esc(label)}</span></span>`;
  $(".ab", win).innerHTML = `
    <div class="preview-row"><span class="img" style="${preview}"></span><div><b class="pv-title">${esc(draft.title)}</b><small class="pv-sub">${esc(draft.subtitle)}</small></div></div>
    <div role="radiogroup" aria-label="Board"><span class="lbl">Board</span>
      ${boards
        .map((b) => radio(b.id, b.name, b.id === pick))
        .join("")}
      ${radio(NEW, "New board…", pick === NEW)}
      ${pick === NEW ? `<input class="field" name="board" placeholder="Name your board" maxlength="40" aria-label="New board name" style="margin:6px 0 0 23px;width:calc(100% - 23px)">` : ""}
    </div>
    <div><span class="lbl">Note</span><input class="field" name="note" placeholder="${draft.kind === "sticky" ? "Write your note" : "Add a note (optional)"}" value="${esc(draft.note)}" maxlength="140"></div>
    <small class="bd-hint">Boards stay on this computer.</small>`;
  $(".foot", win).innerHTML =
    `<button type="button" class="btn go" data-act="pin">Pin</button>`;
  if (pick === NEW) $("input[name=board]", win).focus();
  else if (draft.kind === "sticky") $("input[name=note]", win).focus();
}

async function pin(win) {
  const { draft } = state;
  const note = $("input[name=note]", win).value.trim();
  if (draft.kind === "sticky" && !note)
    return say(win, "Write something on the note first.");
  let boardId = state.pick;
  if (boardId === NEW) {
    const name = $("input[name=board]", win).value.trim();
    if (!name) return say(win, "Name your new board first.");
    const made = await guard(win, createBoard({ name }));
    if (!made) return;
    boardId = made.id;
  }
  const fields =
    draft.kind === "sticky"
      ? { ...draft.fields, text: note }
      : { ...draft.fields, caption: note || draft.title };
  const added = await guard(win, addPin(boardId, fields));
  if (!added) return;
  const name =
    state.boards.find((b) => b.id === boardId)?.name ??
    $("input[name=board]", win)?.value ??
    "your board";
  close(win);
  await openBoard(boardId, added.id);
  toast(`Pinned to <b>${esc(name)}</b>`);
}

/** Opens Pin it. Other apps call this to pin what they show. */
export function openPinIt(kind = "photo", board = null) {
  const win = winBy("Pin it");
  state.want = { kind, board };
  if (win.hidden) open(win);
  else {
    open(win);
    render(win);
  }
}

export const pinIt = {
  open(win) {
    render(win);
  },
  click(event, win) {
    const t = event.target;
    if (t.closest("a.x")) return false;
    const radio = t.closest("[role=radio]");
    if (radio)
      return (
        (state.pick = radio.dataset.board),
        say(win, ""),
        paint(win),
        true
      );
    if (t.closest("[data-act=pin]")) return (pin(win), true);
    return true;
  },
  key(event, win) {
    if (event.key === "Enter" && event.target.matches("[role=radio]"))
      return (event.target.click(), true);
    if (event.key === "Enter" && event.target.matches("input.field"))
      return (event.preventDefault(), pin(win), true);
    return false;
  },
  input(event, win) {
    if (event.target.name === "note" && state.draft?.kind === "sticky") {
      $(".pv-sub", win).textContent =
        event.target.value || state.draft.subtitle;
    }
    say(win, "");
  }
};
