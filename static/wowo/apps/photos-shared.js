// The shared side of Photos (mock api): friends' rolls, shared albums, the New
// album form, picking photos for a shared album, invites and "From phone".
// photos.js owns the window and the state; it calls `bindShared` once.
import { $, desk, login, open, toast, esc } from "../desk.js";
import { on } from "../api/mock.js";
import * as api from "../api/media.js";
import { listFriends } from "../api/people.js";
import { EMOJI, plural } from "./photos-view.js";
import { viewPhoto } from "./photo-viewer.js";
import { showPhotos } from "./photos-lightbox.js";

/** @type {{ state: any, win: () => HTMLElement, paint: Function, paintMain: Function, paintSide: Function, go: Function }} */
let ui;
export const bindShared = (hooks) => (ui = hooks);
const say = (error) => error?.message || "Something went wrong. Try again.";
const isShared = () => ui.state.view.kind !== "mine";

// ---------- loading ----------
/** Loads the sidebar lists, and the shared view's photos when one is showing. */
export async function load({ keepScroll = false, quiet = false } = {}) {
  const { state } = ui;
  const token = ++state.token;
  const { view } = state;
  const shared = isShared();
  state.error = "";
  if (!quiet && shared) state.data = null;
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
            : null
    ]);
    if (token !== state.token) return;
    Object.assign(state, { summary, albums, rolls, friends });
    if (shared) state.data = data;
  } catch (error) {
    if (token !== state.token) return;
    if (shared && error.status === 404) {
      toast(esc(say(error)));
      return ui.go({ kind: "mine", album: null });
    }
    if (shared) state.error = say(error);
  }
  if (shared || state.form || state.pick) ui.paint({ keepScroll });
  else ui.paintSide();
}

// ---------- the New album form ----------
/** Opens the New shared album form, with photos (mock ids) to put in first. */
export function newAlbum(photoIds = []) {
  const { state } = ui;
  open(ui.win());
  Object.assign(state, { invite: false, pick: null, form: { name: "", emoji: EMOJI[0], members: new Set(), photoIds } });
  ui.paintMain();
}

async function createFromForm() {
  const { state } = ui;
  const w = ui.win();
  const f = state.form;
  const input = $("input[name=name]", w);
  f.name = input.value;
  const problem = $(".ph-form .ph-err", w);
  try {
    const made = await api.createAlbum({ name: f.name, emoji: f.emoji, members: [...f.members], photoIds: f.photoIds });
    state.form = null;
    state.view = { kind: "album", id: made.id };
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

// ---------- picking photos for a shared album ----------
async function startPick({ intro = false } = {}) {
  const { state } = ui;
  const a = state.view.kind === "album" ? state.data : null;
  if (!a) return;
  try {
    const lib = await api.listLibrary("all");
    const mine = new Set(a.photos.map((p) => p.id));
    state.pick = { albumId: a.id, albumName: a.name, list: lib.photos.filter((p) => !mine.has(p.id)), chosen: new Set(), intro };
    ui.paintMain();
  } catch (error) {
    toast(esc(say(error)));
  }
}

async function finishPick() {
  const { state } = ui;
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
  const { state } = ui;
  const a = state.data;
  state.invite = false;
  try {
    await api.inviteToAlbum(a.id, name);
    toast(`<b>${esc(name)}</b> can add photos to <b>${esc(a.name)}</b> now`);
    await load({ quiet: true, keepScroll: true });
  } catch (error) {
    toast(esc(say(error)));
    ui.paintMain({ keepScroll: true });
  }
}

// ---------- "From phone" (a drawn photo, mock upload) ----------
async function upload() {
  const { state } = ui;
  const { view } = state;
  if (state.uploading || !state.data || !["roll", "album"].includes(view.kind)) return;
  state.uploading = 1;
  ui.paintMain({ keepScroll: true });
  try {
    if (view.kind === "roll") await api.uploadPhoto(view.id);
    else await api.uploadToAlbum(view.id);
    state.uploading = 0;
    toast(view.kind === "roll" ? `Added to your roll with <b>${esc(view.id)}</b>` : `Added to <b>${esc(state.data.name)}</b>`);
    await load({ quiet: true });
  } catch (error) {
    state.uploading = 0;
    toast(esc(say(error)));
    ui.paintMain({ keepScroll: true });
  }
}

function slideshow() {
  const photos = ui.state.data?.photos ?? [];
  // Told in order: oldest first.
  const list = [...photos].sort((a, b) => (a.takenAt || "").localeCompare(b.takenAt || ""));
  showPhotos(list.map((p) => ({ id: p.id, art: p.art, caption: p.caption, by: p.by, takenAt: p.takenAt })), 0, { play: true });
}

// ---------- events ----------
export function click(event) {
  const { state } = ui;
  const t = event.target;
  if (state.invite && !t.closest(".ph-pophost")) {
    state.invite = false;
    ui.paintMain({ keepScroll: true });
  }
  const invited = t.closest("[data-invite]");
  if (invited) return (void invite(invited.dataset.invite), true);
  const emoji = t.closest("[data-emoji]");
  if (emoji && state.form) {
    state.form.name = $("input[name=name]", ui.win()).value;
    state.form.emoji = emoji.dataset.emoji;
    ui.paintMain();
    return true;
  }
  const who = t.closest("[data-member]");
  if (who && state.form) {
    const set = state.form.members;
    state.form.name = $("input[name=name]", ui.win()).value;
    set.has(who.dataset.member) ? set.delete(who.dataset.member) : set.add(who.dataset.member);
    ui.paintMain();
    return true;
  }
  const tileEl = t.closest(".ph-tile");
  if (tileEl) {
    const id = tileEl.dataset.id;
    if (state.pick) {
      const { chosen } = state.pick;
      chosen.has(id) ? chosen.delete(id) : chosen.add(id);
      ui.paintMain({ keepScroll: true });
      $(`.ph-tile[data-id="${CSS.escape(id)}"]`, ui.win())?.focus({ preventScroll: true });
    } else viewPhoto({ id }, state.view.kind === "album" ? { album: state.view.id } : {});
    return true;
  }
  const act = t.closest("[data-act]")?.dataset.act;
  if (act === "newalbum") newAlbum();
  else if (act === "cancelform") (state.form = null), ui.paint();
  else if (act === "slideshow") slideshow();
  else if (act === "addphotos") startPick();
  else if (act === "cancelpick") (state.pick = null), ui.paintMain({ keepScroll: true });
  else if (act === "donepick") finishPick();
  else if (act === "invite") (state.invite = !state.invite), ui.paintMain({ keepScroll: true });
  else if (act === "upload") upload();
  else if (act === "reload") load();
  return true;
}

export function submit(event) {
  if (event.target.closest("[data-form=album]")) createFromForm();
  return true;
}

export function key(event) {
  const { state } = ui;
  if (event.key !== "Escape") return false;
  if (state.invite) return ((state.invite = false), ui.paintMain({ keepScroll: true }), true);
  if (state.pick) return ((state.pick = null), ui.paintMain({ keepScroll: true }), true);
  if (state.form) return ((state.form = null), ui.paint(), true);
  return false;
}

export function input(event) {
  const { state } = ui;
  if (state.form && event.target.name === "name") state.form.name = event.target.value;
}

// ---------- push events ----------
let feed = false;
const subs = [];
export function listen() {
  const { state } = ui;
  const showing = () => ui.win() && !ui.win().hidden;
  const refresh = () => showing() && !state.pick && !state.form && load({ quiet: true, keepScroll: true });
  subs.push(
    on("photos.progress", (e) => {
      const here = isShared() && state.view.id === e.roll;
      if (state.uploading && here) {
        state.uploading = e.percent;
        ui.paintMain({ keepScroll: true });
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
        onClick: () => (open(ui.win()), ui.go({ kind: "album", id: albumId }))
      });
    })
  );
  const newAlbumEvent = (e) => newAlbum(e.detail?.photoIds ?? []);
  desk.addEventListener("photos:new-album", newAlbumEvent);
  desk.addEventListener("photos:seen", refresh);
  desk.addEventListener("photos:liked", refresh);
  subs.push(
    () => desk.removeEventListener("photos:new-album", newAlbumEvent),
    () => desk.removeEventListener("photos:seen", refresh),
    () => desk.removeEventListener("photos:liked", refresh)
  );
  if (!feed) {
    feed = true;
    api.watchPhotoFeed();
    // Kept after close on purpose: a new photo shows a toast when the window is shut.
    on("photos.added", async (photo) => {
      if (login.hidden === false) return;
      if (showing()) await load({ quiet: true, keepScroll: true });
      toast(`<b>${esc(photo.by)}</b> added a photo to your roll`, {
        onClick: () => (open(ui.win()), ui.go({ kind: "roll", id: photo.roll }))
      });
    });
  }
}

export function closed() {
  for (const off of subs.splice(0)) off();
  Object.assign(ui.state, { invite: false, form: null, pick: null });
  ui.state.token++;
}
