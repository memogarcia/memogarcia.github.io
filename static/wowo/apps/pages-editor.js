// The My page editor and the parts it shares with the page viewer.
import { $, $$, esc, toast } from "../desk.js";
import { ME } from "../api/people.js";
import {
  saveDraft,
  getMyPage,
  publish,
  safeCss,
  BLOCK_TYPES,
  BLOCK_DEFAULTS,
  BACKGROUNDS,
  FONTS
} from "../api/pages.js";
import { showPage, dayOf, song, entryHtml, ringBar, roll } from "./pages.js";

export const EDITOR = "My page editor";
export const TILE = {
  sky: "#bfe0ff radial-gradient(circle,#fff 0 2px,transparent 2.5px) 0 0/10px 10px",
  night:
    "#24164a radial-gradient(circle,#f3d6ff 0 1px,transparent 1.5px) 0 0/8px 8px",
  checks: "repeating-conic-gradient(#ffd6e1 0 25%,#fff 0 50%) 0 0/10px 10px",
  sunset: "linear-gradient(#ffb275,#f08355)",
  meadow:
    "#daf3c9 repeating-linear-gradient(45deg,#b9e4a0 0 3px,transparent 3px 8px)"
};
const FONT_NAME = { round: "Round", web: "Web", pixel: "PIXEL", hand: "Hand" };
const FONT_STYLE = {
  round: "font-family:var(--fun)",
  web: "font-family:var(--doc)",
  pixel: "font-family:var(--px);font-size:9px",
  hand: "font-family:'Comic Sans MS','Chalkboard SE'"
};
const TEXT = new Set([
  "about",
  "links",
  "plans",
  "quote",
  "video",
  "favorites"
]);
const SOURCE = { photos: "from Photos", nowplaying: "from Music" };
const NOTE = {
  photos: "Photos come from the Photos app.",
  nowplaying: "Now playing comes from the Music app.",
  guestbook: "Friends write in your guestbook.",
  rings: "Rings come from the rooms you joined."
};
export const rule = (win, css, root, map) =>
  scopeCss(
    safeCss(css),
    `.win[aria-label="${win}"] `,
    `.win[aria-label="${win}"] ${root}`,
    map
  );

/** Prefixes every selector so the CSS only reaches one window. `map` renames classes. */
export function scopeCss(css, scope, root, map = {}) {
  return css.replace(/([^{}]+)\{([^{}]*)\}/g, (_, sels, body) => {
    const list = sels.split(",").map((s) => {
      let t = s.trim();
      for (const [from, to] of Object.entries(map))
        t = t.replace(
          new RegExp(`${from.replace(".", "\\.")}(?![\\w-])`, "g"),
          to
        );
      if (t === "*") return `${root}, ${root} *`;
      return /^(html|body|:root)$/.test(t) ? root : `${scope}${t}`;
    });
    return `${list.join(", ")} {${body}}`;
  });
}

// ---------- editor ----------
export const E = {
  p: null,
  tab: "blocks",
  sel: null,
  hist: [],
  typing: 0,
  timer: 0,
  run: 0,
  visiting: false,
  offs: [],
  loaded: false
};
const snap = () =>
  JSON.stringify({
    blocks: E.p.blocks,
    background: E.p.background,
    font: E.p.font,
    css: E.p.css
  });
const draftOf = () => JSON.parse(snap());
const blockOf = (id) => E.p.blocks.find((b) => b.id === id);
const setSaved = (win, text) => ($(".ed-bar .saved", win).textContent = text);
const setUrl = (win) =>
  ($(".ed-bar .url", win).innerHTML =
    `wowo.social/<b>${esc(ME.screenName)}</b> · ${E.p.hasDraft ? "draft" : "published"}`);

export async function loadEditor(win) {
  try {
    const p = await getMyPage();
    E.p = p;
    E.sel = p.blocks[0]?.id ?? null;
    E.hist = [];
    E.loaded = true;
    setUrl(win);
    setSaved(win, E.p.hasDraft ? "Draft saved" : "No changes");
    renderAll(win);
  } catch {
    $(".ed-view", win).innerHTML =
      `<div class="pg-msg" role="alert">Your page did not open. Close this window and try again.</div>`;
  }
}
function renderAll(win) {
  renderSide(win);
  renderView(win);
}
function renderSide(win) {
  const side = $(".ed-side", win);
  const tabs = [
    ["blocks", "Blocks"],
    ["look", "Look"],
    ["css", "CSS"]
  ]
    .map(
      ([k, n]) =>
        `<span role="tab" tabindex="0" data-tab="${k}" aria-selected="${E.tab === k}" class="${E.tab === k ? "on" : ""}">${n}</span>`
    )
    .join("");
  const rows = E.p.blocks
    .map(
      (b) =>
        `<div class="blk${b.id === E.sel ? " sel" : ""}${b.hidden ? " hid" : ""}" data-id="${esc(b.id)}" tabindex="0" role="button"><span class="grip">⋮⋮</span>${esc(b.title)}${b.hidden || SOURCE[b.type] ? `<span class="eye">${b.hidden ? "Hidden" : SOURCE[b.type]}</span>` : ""}</div>`
    )
    .join("");
  const add = ["links", "plans", "quote", "video", "favorites"]
    .map(
      (t) =>
        `<span role="button" tabindex="0" data-add="${t}">+ ${BLOCK_TYPES[t]}</span>`
    )
    .join("");
  const tiles = BACKGROUNDS.map(
    (b) =>
      `<i role="button" tabindex="0" data-bg="${b}" aria-label="Background ${b}" class="${E.p.background === b ? "on" : ""}" style="background:${TILE[b]}"></i>`
  ).join("");
  const fonts = FONTS.map(
    (f) =>
      `<span role="button" tabindex="0" data-font="${f}" class="${E.p.font === f ? "on" : ""}" style="${FONT_STYLE[f]}">${FONT_NAME[f]}</span>`
  ).join("");
  side.innerHTML = `<div class="ed-tabs" role="tablist">${tabs}</div>
  <div data-pane="blocks"${E.tab === "blocks" ? "" : " hidden"}><h3>ON YOUR PAGE · DRAG TO MOVE</h3><div class="blist">${rows}</div><h3>ADD A BLOCK</h3><div class="addblk">${add}</div></div>
  <div data-pane="look"${E.tab === "look" ? "" : " hidden"}><h3>BACKGROUND</h3><div class="tiles">${tiles}</div><h3>FONT</h3><div class="fonts">${fonts}</div></div>
  <div data-pane="css"${E.tab === "css" ? "" : " hidden"}><h3>CSS · FOR TINKERERS</h3><textarea class="css-edit" spellcheck="false" aria-label="Page CSS" placeholder=".mp-name { color: #c4271c; }"></textarea><small class="css-note">Styles only. No scripts. It shows on your page preview.</small></div>`;
  $(".css-edit", side).value = E.p.css;
}
function blockHtml(b) {
  const p = E.p;
  let body = "";
  if (TEXT.has(b.type))
    body = `<p class="pre" contenteditable="plaintext-only" data-edit>${esc(b.body ?? "")}</p>`;
  else if (b.type === "photos")
    body = p.photos.length
      ? roll(p.photos, 3)
      : `<div class="empty">No photos yet.</div>`;
  else if (b.type === "nowplaying")
    body = `<p>${p.nowPlaying ? song(p.nowPlaying) : "Nothing playing."}</p>`;
  else if (b.type === "guestbook")
    body = p.guestbook.length
      ? `<ul class="gb">${p.guestbook.slice(0, 3).map(entryHtml).join("")}</ul>`
      : `<div class="empty">No entries yet.<br><b>Share your link</b> and friends can sign it.</div>`;
  else if (b.type === "rings")
    return `<div class="mp-blk ringblk${b.id === E.sel ? " sel" : ""}${b.hidden ? " hid" : ""}" data-id="${esc(b.id)}">${p.rings.length ? p.rings.map((r) => ringBar({ ...r, prev: null, next: null }, "dark")).join("") : `<div class="empty">Join a ring to show it here.</div>`}</div>`;
  const head = b.type === "about" ? "ABOUT ME" : esc(b.title.toUpperCase());
  return `<div class="mp-blk${b.id === E.sel ? " sel" : ""}${b.hidden ? " hid" : ""}" data-id="${esc(b.id)}"><h3>${head}</h3>${body}</div>`;
}
function renderView(win) {
  const p = E.p;
  const parts = [];
  for (let i = 0; i < p.blocks.length; i++) {
    const a = p.blocks[i];
    const b = p.blocks[i + 1];
    if (
      b &&
      ["photos", "guestbook"].includes(a.type) &&
      ["photos", "guestbook"].includes(b.type) &&
      a.type !== b.type
    ) {
      parts.push(`<div class="mp-cols">${blockHtml(a)}${blockHtml(b)}</div>`);
      i++;
    } else parts.push(blockHtml(a));
  }
  const status =
    p.status === "here"
      ? `<span><span class="dot"></span>here</span>`
      : `<span>away</span>`;
  $(".ed-view", win).innerHTML =
    `<style data-pg></style><article class="mp f-${p.font}"><div class="mp-head"><span class="bi xl ${esc(p.color)}">${esc(p.emoji)}</span><div><div class="mp-name">${esc(p.screenName)}</div><div class="mp-meta">${status}<span>mood: ${esc(p.mood)}</span></div></div></div>${parts.join("")}</article>`;
  applyLook(win);
  placeTools(win);
}
function applyLook(win) {
  const view = $(".ed-view", win);
  view.style.background = E.p.background === "sky" ? "" : TILE[E.p.background];
  const mp = $(".mp", view);
  if (mp) mp.className = `mp f-${E.p.font}`;
  const style = $("style[data-pg]", view);
  if (style) style.textContent = rule(EDITOR, E.p.css, ".mp");
}
function placeTools(win) {
  for (const t of $$(".blk-tools", win)) t.remove();
  const b = blockOf(E.sel);
  const el = b && $(`.mp-blk[data-id="${CSS.escape(b.id)}"]`, win);
  if (el)
    el.insertAdjacentHTML(
      "afterbegin",
      `<span class="blk-tools"><span role="button" tabindex="0" data-tool="edit">Edit</span><span role="button" tabindex="0" data-tool="up">↑</span><span role="button" tabindex="0" data-tool="down">↓</span><span role="button" tabindex="0" data-tool="hide">${b.hidden ? "Show" : "Hide"}</span></span>`
    );
}
function select(win, id) {
  E.sel = id;
  for (const r of $$(".blk", win))
    r.classList.toggle("sel", r.dataset.id === id);
  for (const r of $$(".mp-blk", win))
    r.classList.toggle("sel", r.dataset.id === id);
  placeTools(win);
}
function queueSave(win) {
  setSaved(win, "Saving…");
  const run = ++E.run;
  clearTimeout(E.timer);
  E.timer = setTimeout(() => flush(win, run), 400);
}
async function flush(win, run = ++E.run) {
  clearTimeout(E.timer);
  try {
    await saveDraft(draftOf());
    if (run !== E.run) return;
    E.p.hasDraft = true;
    setUrl(win);
    setSaved(win, "Draft saved");
  } catch {
    if (run === E.run) setSaved(win, "Could not save. Try again.");
  }
}
function change(win, fn) {
  E.hist.push(snap());
  if (E.hist.length > 50) E.hist.shift();
  clearTimeout(E.typing);
  E.typing = 0;
  fn();
  renderAll(win);
  queueSave(win);
}
function undo(win) {
  const last = E.hist.pop();
  if (!last) return toast("Nothing to undo yet.");
  Object.assign(E.p, JSON.parse(last));
  if (!blockOf(E.sel)) E.sel = E.p.blocks[0]?.id ?? null;
  renderAll(win);
  queueSave(win);
}
function move(win, id, to) {
  const from = E.p.blocks.findIndex((b) => b.id === id);
  if (from < 0 || to < 0 || to >= E.p.blocks.length || to === from) return;
  change(win, () => E.p.blocks.splice(to, 0, ...E.p.blocks.splice(from, 1)));
}
export function pushEntry(win, entry) {
  if (!E.p) return;
  E.p.guestbook.unshift(entry);
  if (
    !win.contains(document.activeElement) ||
    !document.activeElement.isContentEditable
  ) {
    renderView(win);
  }
}
function editBlock(win, id) {
  const b = blockOf(id);
  const p = b && $(`.mp-blk[data-id="${CSS.escape(id)}"] [data-edit]`, win);
  if (!p) return toast(NOTE[b?.type] ?? "This block has nothing to edit.");
  p.focus();
  const range = document.createRange();
  range.selectNodeContents(p);
  range.collapse(false);
  getSelection().removeAllRanges();
  getSelection().addRange(range);
}
export function editorClick(event, win) {
  if (E.dragged) return ((E.dragged = false), true);
  const t = event.target;
  if (!E.loaded) return false;
  const tab = t.closest("[data-tab]");
  if (tab) return ((E.tab = tab.dataset.tab), renderSide(win), true);
  const add = t.closest("[data-add]");
  if (add) {
    const type = add.dataset.add;
    change(win, () => {
      const id = `blk_${Date.now().toString(36)}${E.p.blocks.length}`;
      E.p.blocks.push({
        id,
        type,
        title: BLOCK_TYPES[type],
        body: BLOCK_DEFAULTS[type],
        hidden: false
      });
      E.sel = id;
    });
    $(`.mp-blk[data-id="${CSS.escape(E.sel)}"]`, win)?.scrollIntoView({
      block: "nearest",
      behavior: "smooth"
    });
    return true;
  }
  const bg = t.closest("[data-bg]");
  if (bg)
    return (
      E.p.background !== bg.dataset.bg &&
        change(win, () => (E.p.background = bg.dataset.bg)),
      true
    );
  const font = t.closest("[data-font]");
  if (font)
    return (
      E.p.font !== font.dataset.font &&
        change(win, () => (E.p.font = font.dataset.font)),
      true
    );
  const tool = t.closest("[data-tool]");
  if (tool) {
    const id = E.sel;
    const i = E.p.blocks.findIndex((b) => b.id === id);
    const kind = tool.dataset.tool;
    if (kind === "edit") editBlock(win, id);
    if (kind === "up") move(win, id, i - 1);
    if (kind === "down") move(win, id, i + 1);
    if (kind === "hide")
      change(win, () => (blockOf(id).hidden = !blockOf(id).hidden));
    return true;
  }
  const row = t.closest("[data-id]");
  if (row && !E.visiting) return (select(win, row.dataset.id), true);
  const btn = t.closest(".ed-bar .btn");
  if (!btn) return false;
  const name = btn.textContent.trim();
  if (name === "Undo") return (undo(win), true);
  if (name === "See it as a visitor" || name === "Back to editing") {
    E.visiting = win.classList.toggle("visiting");
    btn.textContent = E.visiting ? "Back to editing" : "See it as a visitor";
    return true;
  }
  if (name === "Publish") return (publishNow(win), true);
  return false;
}
async function publishNow(win) {
  try {
    await flush(win);
    const out = await publish();
    E.p.hasDraft = false;
    setUrl(win);
    setSaved(win, "Published");
    toast(
      `Your page is live at <b>${esc(out.address)}</b><small>CLICK TO VIEW IT</small>`,
      { onClick: () => showPage(ME.screenName), ms: 7000 }
    );
  } catch (error) {
    toast(esc(error.message || "Your page did not publish. Try again."));
  }
}
export function editorKey(event, win) {
  const t = event.target;
  if (
    (event.metaKey || event.ctrlKey) &&
    !event.shiftKey &&
    event.key.toLowerCase() === "z" &&
    E.loaded
  ) {
    event.preventDefault();
    undo(win);
    return true;
  }
  if (event.key === "Escape" && t.isContentEditable) return (t.blur(), true);
  if (
    (event.key === "Enter" || event.key === " ") &&
    t.matches("[role=button],[role=tab]")
  )
    return (event.preventDefault(), t.click(), true);
  return false;
}
export function editorInput(event, win) {
  const t = event.target;
  if (!E.loaded) return;
  const edit = t.closest("[data-edit]");
  const css = t.closest(".css-edit");
  if (!edit && !css) return;
  if (!E.typing) {
    E.hist.push(snap());
    if (E.hist.length > 50) E.hist.shift();
  }
  clearTimeout(E.typing);
  E.typing = setTimeout(() => (E.typing = 0), 900);
  if (edit) {
    const b = blockOf(edit.closest("[data-id]").dataset.id);
    if (b) b.body = edit.textContent;
  } else {
    E.p.css = css.value.slice(0, 4000);
    applyLook(win);
  }
  queueSave(win);
}

// Drag a block row to reorder: pointer events, transform while dragging, commit on drop.
export function mountEditor(win) {
  const side = $(".ed-side", win);
  side.addEventListener("pointerdown", (down) => {
    const row = down.target.closest(".blk");
    if (
      !row ||
      !E.loaded ||
      down.button !== 0 ||
      (down.pointerType !== "mouse" && !down.target.closest(".grip"))
    )
      return;
    const rows = $$(".blist .blk", side);
    const from = rows.indexOf(row);
    const rects = rows.map((r) => r.getBoundingClientRect());
    const step = rects[from].height + 4;
    let to = from;
    let moved = false;
    const onMove = (e) => {
      const dy = e.clientY - down.clientY;
      if (!moved && Math.abs(dy) < 5) return;
      if (!moved) {
        moved = true;
        row.setPointerCapture?.(down.pointerId);
        row.classList.add("drag");
        for (const r of rows) r.style.transition = "transform .12s";
        row.style.transition = "none";
      }
      const lo = rects[0].top - rects[from].top;
      const hi = rects[rows.length - 1].top - rects[from].top;
      const y = Math.max(lo, Math.min(hi, dy));
      row.style.transform = `translateY(${y}px)`;
      to = Math.max(0, Math.min(rows.length - 1, from + Math.round(y / step)));
      rows.forEach((r, i) => {
        if (r !== row)
          r.style.transform =
            from < to && i > from && i <= to
              ? `translateY(${-step}px)`
              : from > to && i < from && i >= to
                ? `translateY(${step}px)`
                : "";
      });
    };
    const onUp = () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      if (!moved) return;
      E.dragged = true;
      setTimeout(() => (E.dragged = false), 0);
      for (const r of rows) r.style.cssText = "";
      row.classList.remove("drag");
      if (to !== from) move(win, row.dataset.id, to);
      select(win, row.dataset.id);
      $(`.blk[data-id="${CSS.escape(row.dataset.id)}"]`, side)?.focus({
        preventScroll: true
      });
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
  });
}
