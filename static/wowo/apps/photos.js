// The Photos window: the user's own photo album, plus what friends share.
//
// Top of the sidebar: "My photos" — real photos from the user's device, kept
// in this browser (photos-store.js, IndexedDB; nothing is uploaded), with
// albums, selection, captions, a viewer and a slideshow (photos-lightbox.js).
// Below: "Shared with me" — friends' rolls and shared albums from the mock api
// (photos-shared.js, drawn by photos-view.js).
//
// For other apps:
//   listMyPhotos()        → Promise<{ id, name, caption, takenAt, thumbUrl }[]>, newest taken first.
//                           thumbUrl is an object URL that stays valid until the photo is deleted.
//   openMyPhoto(id)       → opens one of them in the photo viewer.
//   onMyPhotosChanged(fn) → calls fn() after any add, delete, caption or album change; returns an unsubscribe.
//   showRoll(friend)      → opens Photos on the roll shared with a friend (chat uses this).
//   PHOTOS                → the window's aria-label.
import { $, $$, winBy, open, toast, esc, home_pos, phone } from "../desk.js";
import * as store from "./photos-store.js";
import { isImage, useCss } from "./photos-import.js";
import { showPhotos } from "./photos-lightbox.js";
import { wireDrop } from "./photos-drop.js";
import { mainHtml, plural, sharedSideHtml } from "./photos-view.js";
import { albumOf, gridHtml, mineSideHtml, topHtml } from "./photos-mine-view.js";
import * as shared from "./photos-shared.js";

export const PHOTOS = "Shared photos";

useCss("/wowo/apps/photos.css");

const state = {
  view: { kind: "mine", album: null }, // mine (album: id | null) | library (filter) | album (id) | roll (id)
  // my photos
  mine: { photos: [], albums: [] },
  list: [], // the photos the grid shows, in order
  sel: new Set(),
  anchor: null,
  sort: "new",
  ask: null, // a prompt under the toolbar: { kind, ids?, value?, error? }
  menu: false, // the album menu
  busy: null, // { done, total } while adding photos
  persist: true,
  // shared with me (mock api)
  summary: null,
  albums: [],
  rolls: [],
  friends: null,
  data: null,
  error: "",
  token: 0,
  uploading: 0,
  form: null,
  pick: null,
  invite: false
};
const win = () => winBy(PHOTOS);
const mineView = () => state.view.kind === "mine" && !state.form && !state.pick;
const say = (error) => error?.message || "Something went wrong. Try again.";

// ---------- my photos: data ----------
function refreshMine() {
  state.mine = { photos: store.photos(), albums: store.albums() };
  state.persist = store.persistent();
  const { album } = state.view;
  if (state.view.kind === "mine" && album && !state.mine.albums.some((a) => a.id === album)) state.view = { kind: "mine", album: null };
  const shown = state.view.album ? state.mine.photos.filter((p) => p.albums.includes(state.view.album)) : state.mine.photos;
  state.list = state.sort === "old" ? [...shown].reverse() : shown;
  const here = new Set(state.list.map((p) => p.id));
  for (const id of state.sel) if (!here.has(id)) state.sel.delete(id);
}

// ---------- paint ----------
function titleFor() {
  const { view, data } = state;
  if (view.kind === "mine") return `Photos · ${albumOf(state)?.name ?? "All photos"}`;
  if (view.kind === "library") return `Photos · ${{ all: "Shared photos", favorites: "Favorites", new: "New from friends" }[view.filter]}`;
  if (view.kind === "album") return `Photos · ${data?.name ?? "Shared album"}`;
  return `Photos · roll with ${data?.with.screenName ?? view.id}`;
}
function paintSide() {
  const w = win();
  if (w) $(".ph-side", w).innerHTML = mineSideHtml(state) + sharedSideHtml(state);
}
function paintMain({ keepScroll = false } = {}) {
  const w = win();
  if (!w) return;
  const box = $(".ph-main", w);
  const keep = keepScroll ? $(".ph-scroll", box)?.scrollTop : 0;
  box.innerHTML = mineView()
    ? `<div class="pm-top">${topHtml(state)}</div><div class="ph-scroll pm-scroll" aria-label="Photos">${gridHtml(state)}</div>`
    : mainHtml(state);
  const scroll = $(".ph-scroll", box);
  if (scroll && keep) scroll.scrollTop = keep;
  box.classList.remove("swap");
  void box.offsetWidth;
  if (!keepScroll) box.classList.add("swap");
  $(".ttl", w).textContent = titleFor();
  if (state.form) $("input[name=name]", box)?.focus({ preventScroll: true });
  if (state.ask) $("input[name=v]", box)?.focus({ preventScroll: true });
}
function paint(opts) {
  paintSide();
  paintMain(opts);
}
/** Repaints only the toolbar (and tile marks): selection changes keep the grid. */
function paintTop() {
  const w = win();
  const top = w && $(".pm-top", w);
  if (!top || !mineView()) return paintMain({ keepScroll: true });
  top.innerHTML = topHtml(state);
  for (const t of $$(".pm-tile", w)) {
    const on = state.sel.has(t.dataset.id);
    t.classList.toggle("on", on);
    t.setAttribute("aria-pressed", String(on));
  }
  if (state.ask) $("input[name=v]", top)?.focus({ preventScroll: true });
}

// Store changes arrive in bursts while adding; repaint at most every 250 ms.
let pending = 0;
function storeChanged() {
  if (pending) return;
  pending = setTimeout(() => {
    pending = 0;
    refreshMine();
    if (!win() || win().hidden) return;
    paintSide();
    if (mineView()) paintMain({ keepScroll: true });
  }, 250);
}

function shell(w) {
  if ($(".ph-layout", w)) return;
  $(".ph-body", w).innerHTML = `<div class="ph-layout"><nav class="ph-side" aria-label="Photo library"></nav><div class="ph-main"></div></div><div class="pm-dropnote" aria-hidden="true"><b>📥 Drop photos to add them</b></div><input type="file" class="pm-file" accept="image/*" multiple hidden>`;
  $(".pm-file", w).addEventListener("change", (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (files.length) addFiles(files, mineView() ? state.view.album : null);
  });
}

// ---------- navigation ----------
function go(next) {
  Object.assign(state, { menu: false, ask: null, form: null, pick: null, invite: false });
  if (next.kind !== state.view.kind || next.album !== state.view.album) state.sel.clear();
  state.view = next;
  if (next.kind === "mine") {
    state.token++; // a shared load still on its way must not repaint
    refreshMine();
    paint();
    shared.load({ quiet: true });
  } else {
    paintSide();
    shared.load();
  }
}
const parse = (key) => {
  if (key === "mine") return { kind: "mine", album: null };
  const [kind, id] = key.split(/:(.*)/s);
  if (kind === "mine") return { kind: "mine", album: id };
  return kind === "lib" ? { kind: "library", filter: id } : { kind, id };
};

// ---------- my photos: actions ----------
async function addFiles(files, album = null) {
  const list = files.filter(isImage);
  if (!list.length) return toast("Those aren't photos. Try JPEG, PNG, GIF or WebP files.");
  if (state.view.kind !== "mine") go({ kind: "mine", album });
  state.busy = { done: 0, total: list.length };
  paintTop();
  try {
    const out = await store.addFiles(list, {
      album,
      onProgress: (done, total) => {
        state.busy = { done, total };
        const bar = $(".pm-busy", win());
        if (bar) bar.outerHTML = `<div class="pm-busy" role="status"><span>Adding photos… ${done} of ${total}</span><i><b style="transform:scaleX(${done / total})"></b></i></div>`;
      }
    });
    state.busy = null;
    refreshMine();
    state.sel = new Set([...out.added, ...out.again].filter((id) => state.list.some((p) => p.id === id)));
    paint({ keepScroll: true });
    const name = album ? state.mine.albums.find((a) => a.id === album)?.name : "";
    const bits = [];
    if (out.added.length) bits.push(`Added <b>${plural(out.added.length, "photo")}</b>${name ? ` to <b>${esc(name)}</b>` : ""}`);
    if (out.again.length) bits.push(`${plural(out.again.length, "photo")} ${out.again.length === 1 ? "was" : "were"} already here`);
    if (out.failed.length) bits.push(`couldn't read ${esc(out.failed.slice(0, 2).join(", "))}${out.failed.length > 2 ? ` +${out.failed.length - 2}` : ""}`);
    if (bits.length) toast(bits.join(" · "));
    if (!store.persistent() && out.added.length) toast("This browser has no room to keep them: they stay until you close this tab.");
  } catch (error) {
    state.busy = null;
    paintTop();
    toast(esc(say(error)));
  }
}

const selected = () => state.list.filter((p) => state.sel.has(p.id)).map((p) => p.id);
const items = () => state.list.map((p) => ({ id: p.id, local: true }));
function openAt(id, opts) {
  const i = state.list.findIndex((p) => p.id === id);
  if (i >= 0) showPhotos(items(), i, opts);
}

function select(id, event) {
  const { sel } = state;
  if (event.shiftKey && state.anchor) {
    const ids = state.list.map((p) => p.id);
    const [a, b] = [ids.indexOf(state.anchor), ids.indexOf(id)].sort((x, y) => x - y);
    if (a >= 0) {
      if (!(event.metaKey || event.ctrlKey)) sel.clear();
      for (const x of ids.slice(a, b + 1)) sel.add(x);
      return paintTop();
    }
  }
  if (event.metaKey || event.ctrlKey || (phone.matches && sel.size > 0 && !sel.has(id))) {
    sel.has(id) ? sel.delete(id) : sel.add(id);
  } else if (phone.matches && sel.size === 1 && sel.has(id)) {
    return openAt(id);
  } else {
    sel.clear();
    sel.add(id);
  }
  state.anchor = id;
  state.menu = false;
  paintTop();
}

function ask(kind, extra = {}) {
  state.menu = false;
  state.ask = { kind, ...extra };
  paintTop();
}

async function runAsk() {
  const a = state.ask;
  if (!a) return;
  const value = ($("input[name=v]", win())?.value ?? "").trim();
  try {
    if (a.kind === "newalbum") {
      const made = await store.createAlbum(value, a.ids ?? []);
      state.ask = null;
      toast(`Made the album <b>${esc(made.name)}</b>${a.ids?.length ? ` with ${plural(a.ids.length, "photo")}` : ""}`);
      return go({ kind: "mine", album: made.id });
    }
    if (a.kind === "rename") await store.renameAlbum(state.view.album, value);
    else if (a.kind === "caption") await store.setCaption(a.ids[0], value);
    else if (a.kind === "delete") {
      await store.removePhotos(a.ids);
      toast(`Deleted ${plural(a.ids.length, "photo")}`);
    } else if (a.kind === "delalbum") {
      const name = albumOf(state)?.name ?? "";
      await store.deleteAlbum(state.view.album);
      toast(`Deleted the album <b>${esc(name)}</b>. Its photos are still in All photos.`);
      state.ask = null;
      return go({ kind: "mine", album: null });
    }
    state.ask = null;
    refreshMine();
    paint({ keepScroll: true });
  } catch (error) {
    a.value = value;
    a.error = say(error);
    paintTop();
  }
}

async function fileInto(to, ids, move = false) {
  const album = state.mine.albums.find((a) => a.id === to);
  if (!album || !ids.length) return;
  state.menu = false;
  const n = move ? await store.moveToAlbum(state.view.album, to, ids) : await store.addToAlbum(to, ids);
  toast(
    move
      ? `Moved ${plural(ids.length, "photo")} to <b>${esc(album.name)}</b>`
      : n
        ? `Added ${plural(n, "photo")} to <b>${esc(album.name)}</b>`
        : `Already in <b>${esc(album.name)}</b>`
  );
}

async function download(ids) {
  const list = ids.slice(0, 20);
  for (const id of list) {
    const p = store.get(id);
    const url = p && (await store.originalUrl(id));
    if (!url) continue;
    const a = document.createElement("a");
    a.href = url;
    a.download = p.name || "photo.jpg";
    document.body.append(a);
    a.click();
    a.remove();
    await new Promise((r) => setTimeout(r, 250));
  }
  if (ids.length > list.length) toast(`Saved the first ${list.length}. Select fewer to save the rest.`);
}

function mineAct(act, el) {
  const ids = selected();
  if (act === "m-add") $(".pm-file", win()).click();
  else if (act === "m-newalbum") {
    if (state.view.kind !== "mine") go({ kind: "mine", album: null });
    ask("newalbum", { ids: el.dataset.with === "sel" ? ids : [] });
  } else if (act === "m-slideshow") showPhotos(items(), 0, { play: true });
  else if (act === "m-sort") {
    state.sort = state.sort === "new" ? "old" : "new";
    refreshMine();
    paintMain();
  } else if (act === "m-rename") ask("rename", { value: albumOf(state)?.name ?? "" });
  else if (act === "m-delalbum") ask("delalbum");
  else if (act === "m-menu") (state.menu = !state.menu), paintTop();
  else if (act === "m-to") fileInto(el.dataset.to, ids, Boolean(el.dataset.move));
  else if (act === "m-unalbum") {
    const name = albumOf(state)?.name ?? "the album";
    store.removeFromAlbum(state.view.album, ids).then(() => toast(`Took ${plural(ids.length, "photo")} out of <b>${esc(name)}</b>`));
  } else if (act === "m-caption") ask("caption", { ids, value: store.get(ids[0])?.caption ?? "" });
  else if (act === "m-open") openAt(ids[0], {});
  else if (act === "m-download") download(ids);
  else if (act === "m-delete") ask("delete", { ids });
  else if (act === "m-clear") state.sel.clear(), (state.menu = false), paintTop();
  else if (act === "m-cancel") (state.ask = null), paintTop();
  else return false;
  return true;
}

// ---------- events ----------
export function click(event) {
  const t = event.target;
  if (t.closest("a.x")) return false;
  if (state.menu && !t.closest(".pm-pophost")) {
    state.menu = false;
    paintTop();
  }
  const link = t.closest("[data-nav]");
  if (link) return (go(parse(link.dataset.nav)), true);
  const actEl = t.closest("[data-act]");
  if (actEl?.dataset.act.startsWith("m-")) return (mineAct(actEl.dataset.act, actEl), true);
  if (!mineView()) return shared.click(event);
  const tileEl = t.closest(".pm-tile");
  if (tileEl) return (select(tileEl.dataset.id, event), true);
  if (t.closest(".pm-scroll") && !t.closest("button") && state.sel.size) {
    state.sel.clear();
    paintTop();
  }
  return true;
}

export function submit(event) {
  if (event.target.closest("[data-form=ask]")) return (runAsk(), true);
  return shared.submit(event);
}

function moveFocus(tile, by) {
  const tiles = $$(".pm-tile", win());
  const i = tiles.indexOf(tile);
  const grid = tile.parentElement;
  const cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(" ").length);
  const next = tiles[i + (Math.abs(by) === 2 ? Math.sign(by) * cols : by)];
  next?.focus();
  next?.scrollIntoView({ block: "nearest" });
}

export function key(event) {
  if (!mineView()) return shared.key(event);
  const k = event.key ?? "";
  const typing = event.target.closest("input, textarea, [contenteditable]");
  if (k === "Escape") {
    if (state.menu) state.menu = false;
    else if (state.ask) state.ask = null;
    else if (state.sel.size) state.sel.clear();
    else return false;
    paintTop();
  } else if (typing) return false;
  else if ((k === "Delete" || k === "Backspace") && state.sel.size) ask("delete", { ids: selected() });
  else if (k.toLowerCase() === "a" && (event.metaKey || event.ctrlKey)) {
    state.sel = new Set(state.list.map((p) => p.id));
    paintTop();
  } else if (k === "Enter" && event.target.closest(".pm-tile")) openAt(event.target.closest(".pm-tile").dataset.id);
  else if (k === " " && event.target.closest(".pm-tile")) select(event.target.closest(".pm-tile").dataset.id, event);
  else if (k.startsWith("Arrow") && event.target.closest(".pm-tile")) {
    moveFocus(event.target.closest(".pm-tile"), { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[k]);
  } else return false;
  event.preventDefault();
  return true;
}

export function input(event) {
  if (state.ask && event.target.name === "v") state.ask.value = event.target.value;
  else shared.input(event);
}

// ---------- lifecycle ----------
shared.bindShared({ state, win, paint, paintMain, paintSide, go });
store.onChange(storeChanged);

export function mount(w) {
  home_pos.set(w, { x: 150, y: 34, w: 760, h: 520 });
  shell(w);
  wireDrop(w, {
    // Onto a sidebar album: that album. Onto All photos: no album. Anywhere else: the album showing.
    files: (files, target) => addFiles(files, target === "all" ? null : target || (mineView() ? state.view.album : null)),
    photos: (ids, target) => fileInto(target, ids),
    dragIds: (id) => (state.sel.has(id) ? selected() : [id])
  });
  w.addEventListener("dblclick", (e) => {
    const tile = e.target.closest(".pm-tile");
    if (tile && mineView()) openAt(tile.dataset.id);
  });
}

let booted = false;
export async function opened(w) {
  shell(w);
  shared.listen();
  state.error = "";
  if (booted) paint();
  else paintSide(); // no "No photos yet" flash while the saved ones load
  await store.ready();
  booted = true;
  refreshMine();
  paint();
  shared.load({ quiet: true });
}

export function closed() {
  shared.closed();
  Object.assign(state, { menu: false, ask: null });
  state.sel.clear();
}

/** Opens Photos on a friend's roll (used by chat: "send photos"). */
export function showRoll(id) {
  open(win());
  go({ kind: "roll", id });
}

/** The user's own photos, newest taken first: { id, name, caption, takenAt, thumbUrl }. */
export async function listMyPhotos() {
  await store.ready();
  return store.photos().map(({ id, name, caption, takenAt, thumbUrl }) => ({ id, name, caption, takenAt, thumbUrl }));
}

/** Opens one of the user's photos in the viewer, with the rest of All photos around it. */
export async function openMyPhoto(id) {
  await store.ready();
  const all = store.photos();
  const i = all.findIndex((p) => p.id === id);
  if (i < 0) return toast("That photo is gone.");
  showPhotos(all.map((p) => ({ id: p.id, local: true })), i);
}

export const onMyPhotosChanged = (fn) => store.onChange(fn);
