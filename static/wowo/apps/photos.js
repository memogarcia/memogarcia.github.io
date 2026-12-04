// The Photos window: a library with shared albums. Sidebar on the left (library,
// albums, friends' rolls), the photos on the right grouped by day, an album
// picker, and a slideshow. The photo viewer lives in photo-viewer.js.
import { $, $$, desk, login, winBy, open, toast, esc, home_pos } from "../desk.js";
import { on } from "../api/mock.js";
import * as api from "../api/media.js";
import { listFriends } from "../api/people.js";
import { dayLabel, EMOJI, mainHtml, plural, sideHtml } from "./photos-view.js";
import { viewPhoto } from "./photo-viewer.js";

export const PHOTOS = "Shared photos";
const SLIDE_MS = 3400;

const state = {
  view: { kind: "albums" }, // albums | library (filter) | album (id) | roll (id)
  summary: null,
  albums: [],
  rolls: [],
  data: null, // what the main area shows: { title, photos, ... }
  error: "",
  token: 0,
  uploading: 0,
  form: null, // the New album form: { name, emoji, members, photoIds }
  pick: null, // choosing photos: { albumId, albumName, list, chosen, intro }
  show: null, // the slideshow: { list, i, playing, timer }
  menu: false, // the invite menu
  subs: [],
  feed: false
};
const win = () => winBy(PHOTOS);
const say = (error) => error?.message || "Something went wrong. Try again.";
const same = (a, b) => a.kind === b.kind && (a.id ?? a.filter) === (b.id ?? b.filter);

const current = () => (state.view.kind === "album" ? state.albums.find((a) => a.id === state.view.id) : null);

// ---------- paint ----------
function titleFor() {
  const { view, data } = state;
  if (view.kind === "albums") return "Photos · Albums";
  if (view.kind === "library") return `Photos · ${{ all: "All photos", favorites: "Favorites", new: "New" }[view.filter]}`;
  if (view.kind === "album") return `Photos · ${data?.name ?? current()?.name ?? "Album"}`;
  return `Photos · roll with ${data?.with.screenName ?? view.id}`;
}
function paintSide() {
  const w = win();
  if (w) $(".ph-side", w).innerHTML = sideHtml(state);
}
function paintMain({ keepScroll = false } = {}) {
  const w = win();
  if (!w) return;
  const box = $(".ph-main", w);
  const keep = keepScroll ? $(".ph-scroll", box)?.scrollTop : 0;
  box.innerHTML = mainHtml(state);
  const scroll = $(".ph-scroll", box);
  if (scroll && keep) scroll.scrollTop = keep;
  box.classList.toggle("swap", false);
  void box.offsetWidth;
  if (!keepScroll) box.classList.add("swap");
  $(".ttl", w).textContent = titleFor();
  if (state.form) $("input[name=name]", box)?.focus({ preventScroll: true });
}
function paint(opts) {
  paintSide();
  paintMain(opts);
}

function shell(w) {
  if ($(".ph-layout", w)) return;
  $(".ph-body", w).innerHTML = `<div class="ph-layout"><nav class="ph-side" aria-label="Photo library"></nav><div class="ph-main"></div><div class="ph-show" hidden></div></div>`;
}

// ---------- loading ----------
async function load({ keepScroll = false, quiet = false } = {}) {
  const token = ++state.token;
  const { view } = state;
  state.error = "";
  if (!quiet) state.data = null;
  try {
    const [summary, albums, rolls, friends, data] = await Promise.all([
      api.getLibrary(),
      api.listAlbums(),
      api.listRolls(),
      state.friends ?? listFriends(),
      view.kind === "library"
        ? api.listLibrary(view.filter)
        : view.kind === "album"
          ? api.getAlbum(view.id)
          : view.kind === "roll"
            ? api.getRoll(view.id)
            : { kind: "albums" }
    ]);
    if (token !== state.token) return;
    Object.assign(state, { summary, albums, rolls, friends, data });
  } catch (error) {
    if (token !== state.token) return;
    state.error = say(error);
    if (error.status === 404 && view.kind !== "albums") state.view = { kind: "albums" };
  }
  paint({ keepScroll });
}

function go(next) {
  stopShow();
  Object.assign(state, { menu: false, form: null, pick: null, uploading: state.uploading });
  if (same(state.view, next) && state.data) return load({ keepScroll: true, quiet: true });
  state.view = next;
  paintSide();
  load();
}

const parse = (key) => {
  if (key === "albums") return { kind: "albums" };
  const [kind, id] = key.split(/:(.*)/s);
  return kind === "lib" ? { kind: "library", filter: id } : { kind, id };
};

// ---------- albums ----------
function newAlbum(photoIds = []) {
  const w = win();
  open(w);
  stopShow();
  Object.assign(state, { menu: false, pick: null, form: { name: "", emoji: EMOJI[0], members: new Set(), photoIds } });
  paintMain();
}

async function createFromForm() {
  const w = win();
  const f = state.form;
  const input = $("input[name=name]", w);
  f.name = input.value;
  const problem = $(".ph-form .ph-err", w);
  try {
    const made = await api.createAlbum({ name: f.name, emoji: f.emoji, members: [...f.members], photoIds: f.photoIds });
    state.form = null;
    state.view = { kind: "album", id: made.id };
    const [list] = await Promise.all([api.getLibrary(), Promise.resolve()]);
    state.summary = list;
    if (f.photoIds.length) {
      toast(`<b>${esc(made.name)}</b> is ready. ${f.members.size ? "Your friends can add photos now." : ""}`);
      await load();
    } else {
      await load();
      await startPick({ intro: true });
    }
  } catch (error) {
    problem.textContent = say(error);
    problem.hidden = false;
    input.focus();
  }
}

async function startPick({ intro = false } = {}) {
  const a = state.view.kind === "album" ? state.data : null;
  if (!a) return;
  try {
    const lib = await api.listLibrary("all");
    const mine = new Set(a.photos.map((p) => p.id));
    state.pick = { albumId: a.id, albumName: a.name, list: lib.photos.filter((p) => !mine.has(p.id)), chosen: new Set(), intro };
    paintMain();
  } catch (error) {
    toast(esc(say(error)));
  }
}

async function finishPick() {
  const { pick } = state;
  if (!pick.chosen.size) return;
  try {
    await api.addToAlbum(pick.albumId, [...pick.chosen]);
    state.pick = null;
    toast(`Added ${plural(pick.chosen.size, "photo")} to <b>${esc(pick.albumName)}</b>`);
    await load({ quiet: true });
  } catch (error) {
    toast(esc(say(error)));
  }
}

async function invite(name) {
  const a = state.data;
  state.menu = false;
  try {
    await api.inviteToAlbum(a.id, name);
    toast(`<b>${esc(name)}</b> can add photos to <b>${esc(a.name)}</b> now`);
    await load({ quiet: true, keepScroll: true });
  } catch (error) {
    toast(esc(say(error)));
    paintMain({ keepScroll: true });
  }
}

// ---------- upload ----------
async function upload() {
  const { view } = state;
  if (state.uploading || !state.data || !["roll", "album"].includes(view.kind)) return;
  state.uploading = 1;
  paintMain({ keepScroll: true });
  try {
    if (view.kind === "roll") await api.uploadPhoto(view.id);
    else await api.uploadToAlbum(view.id);
    state.uploading = 0;
    toast(view.kind === "roll" ? `Added to your roll with <b>${esc(view.id)}</b>` : `Added to <b>${esc(state.data.name)}</b>`);
    await load({ quiet: true });
  } catch (error) {
    state.uploading = 0;
    toast(esc(say(error)));
    paintMain({ keepScroll: true });
  }
}

// ---------- slideshow ----------
function showList() {
  const { data } = state;
  if (!data?.photos) return [];
  // Told in order: oldest first.
  return [...data.photos].sort((a, b) => a.takenAt.localeCompare(b.takenAt));
}
function stopShow() {
  if (!state.show) return;
  clearTimeout(state.show.timer);
  state.show = null;
  const w = win();
  const layer = w && $(".ph-show", w);
  if (layer) {
    layer.hidden = true;
    layer.innerHTML = "";
  }
}
function startShow() {
  const list = showList();
  if (!list.length) return;
  state.show = { list, i: -1, playing: true, timer: 0, flip: false };
  const layer = $(".ph-show", win());
  layer.hidden = false;
  layer.innerHTML = `<div class="ph-stage" aria-live="polite"></div><div class="ph-shade"></div><div class="ph-shownote"><b class="ph-scap"></b><span class="ph-swho"></span></div><div class="ph-showbar"><button type="button" class="btn" data-act="sprev" aria-label="Previous photo">‹</button><button type="button" class="btn" data-act="splay" aria-label="Pause">❚❚</button><button type="button" class="btn" data-act="snext" aria-label="Next photo">›</button><span class="ph-sdots"></span><button type="button" class="btn" data-act="sclose">Close</button></div>`;
  $("[data-act=sclose]", layer).focus({ preventScroll: true });
  step(1);
}
function step(by) {
  const s = state.show;
  if (!s) return;
  clearTimeout(s.timer);
  s.i = (s.i + by + s.list.length) % s.list.length;
  const p = s.list[s.i];
  const layer = $(".ph-show", win());
  const stage = $(".ph-stage", layer);
  for (const old of $$(".ph-slide", stage)) {
    old.classList.add("out");
    setTimeout(() => old.remove(), 800);
  }
  s.flip = !s.flip;
  stage.insertAdjacentHTML("beforeend", `<div class="ph-slide${s.flip ? " flip" : ""}" style="background:${esc(p.art)}" role="img" aria-label="${esc(p.caption || "Photo")}"></div>`);
  $(".ph-scap", layer).textContent = p.caption;
  $(".ph-swho", layer).textContent = `${p.by === "june.bug" ? "You" : p.by} · ${dayLabel(p.takenAt)} · ${s.i + 1} of ${s.list.length}`;
  $(".ph-sdots", layer).innerHTML = s.list.map((_, k) => `<i${k === s.i ? ` class="on"` : ""}></i>`).join("");
  if (s.playing) s.timer = setTimeout(() => step(1), SLIDE_MS);
}
function togglePlay() {
  const s = state.show;
  if (!s) return;
  s.playing = !s.playing;
  const b = $("[data-act=splay]", win());
  b.textContent = s.playing ? "❚❚" : "▶";
  b.setAttribute("aria-label", s.playing ? "Pause" : "Play");
  clearTimeout(s.timer);
  if (s.playing) s.timer = setTimeout(() => step(1), 900);
}

// ---------- events ----------
function openPhoto(id) {
  const { view } = state;
  viewPhoto({ id }, view.kind === "album" ? { album: view.id } : {});
}

export function click(event) {
  const t = event.target;
  if (t.closest("a.x")) return false;
  if (state.show) {
    const act = t.closest("[data-act]")?.dataset.act;
    if (act === "sclose") stopShow();
    else if (act === "sprev") step(-1);
    else if (act === "snext") step(1);
    else if (act === "splay") togglePlay();
    else if (t.closest(".ph-stage, .ph-shade")) togglePlay();
    return true;
  }
  if (state.menu && !t.closest(".ph-pophost")) {
    state.menu = false;
    paintMain({ keepScroll: true });
  }
  const invited = t.closest("[data-invite]");
  if (invited) return (void invite(invited.dataset.invite), true);
  const link = t.closest("[data-nav]");
  if (link) return (go(parse(link.dataset.nav)), true);
  const emoji = t.closest("[data-emoji]");
  if (emoji && state.form) {
    state.form.name = $("input[name=name]", win()).value;
    state.form.emoji = emoji.dataset.emoji;
    paintMain();
    return true;
  }
  const who = t.closest("[data-member]");
  if (who && state.form) {
    const set = state.form.members;
    state.form.name = $("input[name=name]", win()).value;
    set.has(who.dataset.member) ? set.delete(who.dataset.member) : set.add(who.dataset.member);
    paintMain();
    return true;
  }
  const tileEl = t.closest(".ph-tile");
  if (tileEl) {
    const id = tileEl.dataset.id;
    if (state.pick) {
      const { chosen } = state.pick;
      chosen.has(id) ? chosen.delete(id) : chosen.add(id);
      paintMain({ keepScroll: true });
      $(`.ph-tile[data-id="${CSS.escape(id)}"]`, win())?.focus({ preventScroll: true });
    } else openPhoto(id);
    return true;
  }
  const act = t.closest("[data-act]")?.dataset.act;
  if (act === "newalbum") newAlbum();
  else if (act === "cancelform") (state.form = null), paintMain();
  else if (act === "slideshow") startShow();
  else if (act === "addphotos") startPick();
  else if (act === "cancelpick") (state.pick = null), paintMain({ keepScroll: true });
  else if (act === "donepick") finishPick();
  else if (act === "invite") (state.menu = !state.menu), paintMain({ keepScroll: true });
  else if (act === "upload") upload();
  else if (act === "reload") load();
  else return true;
  return true;
}

export function submit(event) {
  if (event.target.closest("[data-form=album]")) createFromForm();
  return true;
}

export function key(event) {
  const s = state.show;
  if (s) {
    if (event.key === "Escape") stopShow();
    else if (event.key === "ArrowRight") step(1);
    else if (event.key === "ArrowLeft") step(-1);
    else if (event.key === " " && !event.target.closest("button")) togglePlay();
    else return false;
    event.preventDefault();
    return true;
  }
  if (event.key === "Escape") {
    if (state.menu) return ((state.menu = false), paintMain({ keepScroll: true }), true);
    if (state.pick) return ((state.pick = null), paintMain({ keepScroll: true }), true);
    if (state.form) return ((state.form = null), paintMain(), true);
  }
  return false;
}

export function input(event) {
  if (state.form && event.target.name === "name") state.form.name = event.target.value;
}

// ---------- lifecycle ----------
export function mount(w) {
  // A wide library window, not the mock's small strip.
  home_pos.set(w, { x: 140, y: 30, w: 840, h: 590 });
  shell(w);
}

export function opened(w) {
  shell(w);
  listen();
  state.token++;
  state.error = "";
  paintSide();
  load();
}

export function closed() {
  for (const off of state.subs.splice(0)) off();
  stopShow();
  state.token++;
  state.menu = false;
  state.form = null;
  state.pick = null;
}

function listen() {
  const w = () => win() && !win().hidden;
  const refresh = () => w() && !state.pick && !state.form && load({ quiet: true, keepScroll: true });
  state.subs.push(
    on("photos.progress", (e) => {
      const here = state.view.kind !== "albums" && state.view.kind !== "library" && state.view.id === e.roll;
      if (state.uploading && here) {
        state.uploading = e.percent;
        paintMain({ keepScroll: true });
      }
    }),
    on("photos.liked", (e) => {
      if (!login.hidden) return;
      toast(`<b>${esc(e.by)}</b> liked your photo`, { onClick: () => viewPhoto({ id: e.photoId }) });
    }),
    on("albums.changed", refresh),
    on("albums.photo", ({ albumId, photo }) => {
      if (!login.hidden) return;
      const a = state.albums.find((x) => x.id === albumId);
      toast(`<b>${esc(photo.by)}</b> added a photo to <b>${esc(a?.name ?? "an album")}</b>`, {
        onClick: () => (go({ kind: "album", id: albumId }), open(win()))
      });
    })
  );
  desk.addEventListener("photos:new-album", newAlbumEvent);
  desk.addEventListener("photos:seen", seenEvent);
  desk.addEventListener("photos:liked", refresh);
  state.subs.push(
    () => desk.removeEventListener("photos:new-album", newAlbumEvent),
    () => desk.removeEventListener("photos:seen", seenEvent),
    () => desk.removeEventListener("photos:liked", refresh)
  );
  if (!state.feed) {
    state.feed = true;
    api.watchPhotoFeed();
    // Kept after close on purpose: a new photo shows a toast when the window is shut.
    on("photos.added", async (photo) => {
      if (login.hidden === false) return;
      if (w()) await load({ quiet: true, keepScroll: true });
      toast(`<b>${esc(photo.by)}</b> added a photo to your roll`, {
        onClick: () => (open(win()), go({ kind: "roll", id: photo.roll }))
      });
    });
  }
}
const newAlbumEvent = (e) => newAlbum(e.detail?.photoIds ?? []);
const seenEvent = () => win() && !win().hidden && !state.pick && !state.form && load({ quiet: true, keepScroll: true });

/** Opens Photos on a roll (used by chat: "send photos"). */
export function showRoll(id) {
  const w = win();
  open(w);
  go({ kind: "roll", id });
}
