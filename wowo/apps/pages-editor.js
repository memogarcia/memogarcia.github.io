// The My page editor: blocks, inline editing on the page, Look and CSS tabs,
// undo and redo, a draft kept on this computer, preview and publish.
import { $, $$, esc, toast } from "../desk.js";
import { ME } from "../api/people.js";
import { emit } from "../api/mock.js";
import { openRoom } from "./rooms.js";
import { showPage, showShared } from "./pages.js";
import { normalize, newBlock, store, IMAGE_OK, MARQUEE_STYLES, KINDS, BLOCK_TYPES } from "./pages-model.js";
import { paintPage, restyle } from "./pages-render.js";
import { sideHtml, cssStatus, SNIPPETS } from "./pages-side.js";
import { mountDrag } from "./pages-drag.js";
import { trail, toggleMusic, musicGone, stopMusic } from "./pages-fx.js";
import { shareLink } from "./pages-share.js";
import { myContext, openPhoto, watchMyPhotos } from "./pages-context.js";
export { myContext };

export const EDITOR = "My page editor";
const LIMIT = { body: 2000, title: 40, mood: 40 };

export const E = {
  doc: null,
  ctx: null,
  tab: "blocks",
  sel: null,
  hist: [],
  redo: [],
  typing: 0,
  timer: 0,
  preview: false,
  loaded: false,
  token: 0,
  offs: [],
  hooks: null
};
const S = E;
const snap = () => JSON.stringify(S.doc);
const blockOf = (id) => S.doc.blocks.find((b) => b.id === id);
const indexOf = (id) => S.doc.blocks.findIndex((b) => b.id === id);
const bare = (d) => d && JSON.stringify({ ...normalize(d), snap: undefined, name: undefined, emoji: undefined, color: undefined });

// ---------- drawing ----------
const setSaved = (win, text) => ($(".ed-bar .saved", win).textContent = text);
function setUrl(win) {
  const pub = store.get().published;
  const state = !pub ? "not published yet" : bare(pub) === bare(S.doc) ? "published" : "changes not published";
  $(".ed-bar .url", win).innerHTML = `memo.mx/wowo · <b>${esc(ME.screenName)}</b> · ${state}`;
  $(".ed-bar [data-act=copy]", win).hidden = !pub;
}
function setHistory(win) {
  $(".ed-bar [data-act=undo]", win).disabled = !S.hist.length;
  $(".ed-bar [data-act=redo]", win).disabled = !S.redo.length;
}
function renderSide(win) {
  const side = $(".ed-side", win);
  const keep = side.scrollTop;
  side.innerHTML = sideHtml(S);
  side.scrollTop = keep;
  const css = $(".css-edit", side);
  if (css) {
    css.value = S.doc.css;
    $(".css-status", side).textContent = cssStatus(restyle($(".ed-view", win), S.doc, EDITOR));
  }
}
function renderView(win) {
  const view = $(".ed-view", win);
  const ctx = { ...S.ctx, mode: S.preview ? "view" : "edit", source: "mine", sel: S.sel };
  paintPage(view, S.doc, ctx, EDITOR);
  musicGone();
}
function renderAll(win) {
  renderSide(win);
  renderView(win);
  setUrl(win);
  setHistory(win);
}

export function mountEditor(win) {
  for (const el of [...win.children]) if (!el.classList.contains("bar") && !el.classList.contains("grip")) el.remove();
  win.insertAdjacentHTML(
    "beforeend",
    `<div class="ed-bar">
<button type="button" class="btn" data-act="undo" title="Undo (⌘Z)" disabled>↶ Undo</button>
<button type="button" class="btn" data-act="redo" title="Redo (⇧⌘Z)" disabled>↷ Redo</button>
<span class="url">memo.mx/wowo</span>
<span class="saved" role="status" aria-live="polite"></span>
<button type="button" class="btn" data-act="preview" aria-pressed="false">See it as a visitor</button>
<button type="button" class="btn" data-act="copy" hidden>Copy my page link</button>
<button type="button" class="btn go" data-act="publish">Publish</button>
</div>
<div class="ed-link" hidden><input class="field" readonly aria-label="Link to my page"><button type="button" class="btn" data-act="copy">Copy</button><button type="button" class="btn" data-act="open-link">Open it</button><small></small></div>
<div class="ed"><aside class="ed-side" aria-label="Page tools"></aside><div class="ed-view" aria-label="Your page"><div class="pg-msg">Opening your page…</div></div></div>`
  );
  S.hooks = {
    ready: () => S.loaded && !S.preview,
    move: (id, to) => move(win, id, to),
    select: (id) => select(win, id)
  };
  mountDrag(win, S.hooks);
  trail($(".ed-view", win));
}

export async function loadEditor(win) {
  const token = ++S.token;
  S.preview = false;
  win.classList.remove("visiting");
  const pv = $(".ed-bar [data-act=preview]", win);
  pv.textContent = "See it as a visitor";
  pv.setAttribute("aria-pressed", "false");
  $(".ed-link", win).hidden = true;
  const bi = $(".bar .bi", win);
  if (bi) {
    bi.className = `bi ${ME.color}`;
    bi.textContent = ME.emoji;
  }
  try {
    const ctx = await myContext();
    if (token !== S.token) return;
    const saved = store.get();
    const api = ctx.api;
    const base =
      saved.draft ??
      saved.published ??
      normalize({
        mood: api.mood,
        blocks: api.blocks,
        look: { bg: api.background, font: api.font },
        css: api.css
      });
    S.doc = normalize({ ...base, name: ME.screenName, emoji: ME.emoji, color: ME.color });
    S.ctx = { photos: ctx.photos, music: ctx.music, guestbook: ctx.guestbook, rings: ctx.rings, status: ctx.status, visits: 0 };
    S.sel = S.doc.blocks[0]?.id ?? null;
    S.hist = [];
    S.redo = [];
    S.loaded = true;
    S.offs.push(
      watchMyPhotos(async () => {
        const fresh = await myContext().catch(() => null);
        if (!fresh || !S.ctx || token !== S.token) return;
        S.ctx.photos = fresh.photos;
        if (!win.contains(document.activeElement) || !document.activeElement.isContentEditable) renderView(win);
      })
    );
    setSaved(win, saved.draft ? "Draft saved" : "");
    renderAll(win);
  } catch {
    if (token !== S.token) return;
    $(".ed-view", win).innerHTML = `<div class="pg-msg" role="alert">Your page did not open. Close this window and try again.</div>`;
  }
}

function select(win, id) {
  S.sel = id;
  for (const r of $$(".blist .blk, .pg-grid > .pg-blk", win)) r.classList.toggle("sel", r.dataset.id === id);
}

// ---------- changes, undo, redo, saving ----------
function record(win) {
  S.hist.push(snap());
  if (S.hist.length > 100) S.hist.shift();
  S.redo = [];
  setHistory(win);
}
function endTyping() {
  clearTimeout(S.typing);
  S.typing = 0;
}
/** Starts an undo step for typing; keystrokes within a second share one step. */
function typing(win) {
  if (!S.typing) record(win);
  clearTimeout(S.typing);
  S.typing = setTimeout(() => (S.typing = 0), 900);
}
function change(win, fn) {
  endTyping();
  record(win);
  fn();
  renderAll(win);
  queueSave(win);
}
function step(win, from, to, empty) {
  endTyping();
  const last = from.pop();
  if (!last) return toast(empty);
  to.push(snap());
  S.doc = normalize(JSON.parse(last));
  if (!blockOf(S.sel)) S.sel = S.doc.blocks[0]?.id ?? null;
  renderAll(win);
  queueSave(win);
}
const undo = (win) => step(win, S.hist, S.redo, "Nothing to undo.");
const redo = (win) => step(win, S.redo, S.hist, "Nothing to redo.");

function queueSave(win) {
  setSaved(win, "Saving…");
  clearTimeout(S.timer);
  S.timer = setTimeout(() => saveNow(win), 500);
}
function saveNow(win) {
  clearTimeout(S.timer);
  S.timer = 0;
  try {
    store.saveDraft(S.doc);
    const at = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    setSaved(win, "Draft saved");
    $(".ed-bar .saved", win).title = `Saved on this computer at ${at}`;
    setUrl(win);
    return true;
  } catch {
    setSaved(win, "Could not save. This browser is not keeping data.");
    return false;
  }
}

function move(win, id, to) {
  const from = indexOf(id);
  if (from < 0 || to < 0 || to >= S.doc.blocks.length || to === from) return;
  change(win, () => S.doc.blocks.splice(to, 0, ...S.doc.blocks.splice(from, 1)));
}
function remove(win, id) {
  const b = blockOf(id);
  if (!b) return;
  const i = indexOf(id);
  change(win, () => {
    S.doc.blocks.splice(i, 1);
    S.sel = S.doc.blocks[Math.min(i, S.doc.blocks.length - 1)]?.id ?? null;
  });
  toast(`Removed ${esc(b.title || "a block")}.<small>CLICK TO UNDO</small>`, { onClick: () => undo(win) });
}
function add(win, type) {
  const b = newBlock(type);
  const at = S.sel ? indexOf(S.sel) + 1 : S.doc.blocks.length;
  change(win, () => {
    S.doc.blocks.splice(at || S.doc.blocks.length, 0, b);
    S.sel = b.id;
  });
  const el = $(`.pg-blk[data-id="${CSS.escape(b.id)}"]`, win);
  el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  if (KINDS[type].text) focusEnd($("[data-edit=body]", el));
}
function blockTool(win, id, tool) {
  const b = blockOf(id);
  if (!b) return;
  const i = indexOf(id);
  if (tool === "up") return move(win, id, i - 1);
  if (tool === "down") return move(win, id, i + 1);
  if (tool === "remove") return remove(win, id);
  change(win, () => {
    if (tool === "hide") b.hidden = !b.hidden;
    if (tool === "half") b.half = !b.half;
    if (tool === "style") b.variant = MARQUEE_STYLES[(MARQUEE_STYLES.indexOf(b.variant) + 1) % MARQUEE_STYLES.length];
    if (tool === "music") b.body = S.ctx.music || b.body;
  });
  if (tool === "music" && !S.ctx.music) toast("Music is not playing anything right now.");
}
function focusEnd(el) {
  if (!el) return;
  el.focus({ preventScroll: true });
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  getSelection().removeAllRanges();
  getSelection().addRange(range);
}

// ---------- publish and share ----------
function setLook(win, key, value) {
  S.doc.look[key] = value;
  restyle($(".ed-view", win), S.doc, EDITOR);
  queueSave(win);
}
async function publishNow(win) {
  endTyping();
  if (!saveNow(win)) return toast("Your page did not publish: this browser is not keeping data.");
  try {
    store.publish(S.doc);
  } catch {
    return toast("Your page did not publish: this browser is not keeping data.");
  }
  setSaved(win, "Published");
  setUrl(win);
  emit("pages.published", { screenName: ME.screenName });
  toast(`<b>Published on this computer</b><small>COPY YOUR LINK TO SHARE IT · CLICK TO COPY</small>`, { onClick: () => copyLink(win), ms: 8000 });
}
async function copyLink(win) {
  const pub = store.get().published;
  if (!pub) return toast("Publish first, then copy your link.");
  const row = $(".ed-link", win);
  try {
    const link = await shareLink(normalize({ ...pub, name: ME.screenName, emoji: ME.emoji, color: ME.color }), S.ctx);
    const input = $("input", row);
    input.value = link;
    row.hidden = false;
    const kb = Math.round(link.length / 102.4) / 10;
    $("small", row).textContent = `The whole page is inside this link (${kb} KB). No server keeps it. Your own photos stay on this computer: the link shows their captions only.${link.length > 8000 ? " Some chats cut links this long." : ""}`;
    let copied = false;
    try {
      await navigator.clipboard.writeText(link);
      copied = true;
    } catch {
      input.focus();
      input.select();
    }
    toast(copied ? "Link copied. Paste it anywhere." : "Select the link and copy it (⌘C).");
  } catch {
    toast("That link did not build. This browser may be too old.");
  }
}

// ---------- events ----------
export function editorClick(event, win) {
  if (S.hooks?.dragged) return true;
  const t = event.target;
  const act = t.closest("[data-act]")?.dataset.act;
  if (!S.loaded) return Boolean(act);
  if (act === "undo") return (undo(win), true);
  if (act === "redo") return (redo(win), true);
  if (act === "preview") {
    endTyping();
    S.preview = !S.preview;
    win.classList.toggle("visiting", S.preview);
    const b = $(".ed-bar [data-act=preview]", win);
    b.textContent = S.preview ? "Back to editing" : "See it as a visitor";
    b.setAttribute("aria-pressed", String(S.preview));
    stopMusic();
    renderView(win);
    return true;
  }
  if (act === "publish") return (publishNow(win), true);
  if (act === "copy") return (copyLink(win), true);
  if (act === "open-link") {
    const pub = store.get().published;
    if (pub) showShared(normalize({ ...pub, name: ME.screenName, emoji: ME.emoji, color: ME.color }), S.ctx);
    return true;
  }
  if (act === "music") return (toggleMusic(t.closest("[data-act]"), S.doc.look.music), true);
  const tab = t.closest("[data-tab]");
  if (tab) return ((S.tab = tab.dataset.tab), renderSide(win), $(`[data-tab="${S.tab}"]`, win)?.focus(), true);
  const addBtn = t.closest("[data-add]");
  if (addBtn) return (add(win, addBtn.dataset.add), true);
  const rowAct = t.closest("[data-row]");
  if (rowAct) return (blockTool(win, rowAct.closest(".blk").dataset.id, rowAct.dataset.row), true);
  const tool = t.closest("[data-tool]");
  if (tool) return (blockTool(win, tool.closest(".pg-blk").dataset.id, tool.dataset.tool), true);
  const bg = t.closest("[data-bg]");
  if (bg) return (S.doc.look.bg !== bg.dataset.bg && change(win, () => (S.doc.look.bg = bg.dataset.bg)), true);
  const font = t.closest("[data-font]");
  if (font) return (S.doc.look.font !== font.dataset.font && change(win, () => (S.doc.look.font = font.dataset.font)), true);
  const accent = t.closest("[data-accent]");
  if (accent) return (change(win, () => (S.doc.look.accent = accent.dataset.accent)), true);
  const snip = t.closest("[data-snip]");
  if (snip) {
    const css = SNIPPETS[snip.dataset.snip];
    if (css && !S.doc.css.includes(css)) change(win, () => (S.doc.css = `${S.doc.css.trimEnd()}\n${css}\n`.trimStart()));
    return true;
  }
  // Visitor things work in the preview only.
  if (S.preview) {
    const ph = t.closest("[data-photo]");
    if (ph) return (openPhoto(S.ctx.photos[Number(ph.dataset.photo)]), true);
    const visit = t.closest("[data-visit]");
    if (visit) return (showPage(visit.dataset.visit), true);
    const ring = t.closest("[data-ring=room]");
    if (ring) return (openRoom(ring.dataset.room), true);
    return Boolean(t.closest(".ed-view a[href^='#']"));
  }
  const row = t.closest(".blist .blk");
  if (row) {
    select(win, row.dataset.id);
    $(`.pg-blk[data-id="${CSS.escape(row.dataset.id)}"]`, win)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return true;
  }
  const blk = t.closest(".ed-view .pg-blk");
  if (blk) {
    if (blk.dataset.id !== S.sel) select(win, blk.dataset.id);
    return true;
  }
  return Boolean(t.closest(".ed-view a[href^='#']"));
}

export function editorKey(event, win) {
  const t = event.target;
  const mod = event.metaKey || event.ctrlKey;
  const key = event.key.toLowerCase();
  if (mod && S.loaded && !t.matches("input.field")) {
    if (key === "z" && !event.shiftKey) return (event.preventDefault(), undo(win), true);
    if ((key === "z" && event.shiftKey) || key === "y") return (event.preventDefault(), redo(win), true);
  }
  if (t.isContentEditable) {
    if (event.key === "Escape") return (t.blur(), true);
    if (event.key === "Enter" && t.dataset.edit !== "body") return (event.preventDefault(), t.blur(), true);
    return false;
  }
  if (event.key === "Tab" && t.matches(".css-edit") && !event.shiftKey) {
    event.preventDefault();
    t.setRangeText("  ", t.selectionStart, t.selectionEnd, "end");
    editorInput({ target: t }, win);
    return true;
  }
  const row = t.closest?.(".blist .blk");
  if (row && t === row) {
    const id = row.dataset.id;
    if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();
      move(win, id, indexOf(id) + (event.key === "ArrowUp" ? -1 : 1));
      $(`.blist .blk[data-id="${CSS.escape(id)}"]`, win)?.focus();
      return true;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      (event.key === "ArrowUp" ? row.previousElementSibling : row.nextElementSibling)?.focus();
      return true;
    }
    if (event.key === "Delete" || event.key === "Backspace") return (event.preventDefault(), remove(win, id), true);
    if (event.key === "Enter" || event.key === " ") return (event.preventDefault(), row.click(), true);
  }
  return false;
}

export function editorInput(event, win) {
  const t = event.target;
  if (!S.loaded) return;
  const edit = t.closest?.("[data-edit]");
  if (edit) {
    typing(win);
    const field = edit.dataset.edit;
    let text = edit.innerText.replace(/\n$/, "");
    if (field !== "body") text = text.replace(/\n/g, " ");
    if (text.length > LIMIT[field]) {
      text = text.slice(0, LIMIT[field]);
      edit.textContent = text;
      focusEnd(edit);
    }
    if (!text) edit.textContent = "";
    if (field === "mood") S.doc.mood = text;
    else {
      const b = blockOf(edit.closest(".pg-blk")?.dataset.id);
      if (!b) return;
      b[field] = text;
      if (field === "title") {
        const nm = $(`.blist .blk[data-id="${CSS.escape(b.id)}"] .blk-nm`, win);
        if (nm) nm.textContent = text || BLOCK_TYPES[b.type];
      }
    }
    return queueSave(win);
  }
  if (t.matches(".css-edit")) {
    typing(win);
    S.doc.css = t.value.slice(0, 8000);
    $(".css-status", win).textContent = cssStatus(restyle($(".ed-view", win), S.doc, EDITOR));
    return queueSave(win);
  }
  const look = t.dataset?.look;
  if (!look) return;
  if (look === "trail" || look === "music") return change(win, () => (S.doc.look[look] = t.value));
  if (look === "image") {
    const url = t.value.trim();
    const ok = !url || IMAGE_OK.test(url);
    $(".lk-err", win).hidden = ok;
    if (!ok) return;
    typing(win);
    if (url) S.doc.look.bg = "image";
    else if (S.doc.look.bg === "image") S.doc.look.bg = "sky";
    for (const tile of $$(".tiles .tile", win)) tile.classList.toggle("on", tile.dataset.bg === S.doc.look.bg);
    return setLook(win, "image", url);
  }
  typing(win);
  if (look === "color") {
    S.doc.look.bg = "color";
    for (const tile of $$(".tiles .tile", win)) tile.classList.remove("on");
    setLook(win, "color", t.value);
  } else if (look === "accent") {
    for (const sw of $$(".swatches .sw", win)) sw.classList.remove("on");
    setLook(win, "accent", t.value);
  } else if (look === "tile") setLook(win, "tile", t.checked);
}

/** Saves what is pending when the window closes. */
export function closeEditor(win) {
  ++S.token;
  endTyping();
  if (S.loaded && S.timer) saveNow(win);
  S.timer = 0;
}

/** A guestbook entry arrived while the editor is open. */
export function pushEntry(win, entry) {
  if (!S.ctx || S.ctx.guestbook.some((e) => e.id && e.id === entry.id)) return;
  S.ctx.guestbook.unshift(entry);
  if (!win.contains(document.activeElement) || !document.activeElement.isContentEditable) renderView(win);
}
