// The live parts of my own page: photos, music, rings and the guestbook.
// Photos come from the Photos app when it has some, music from the Music app.
import { getMyPage } from "../api/pages.js";
import * as photosApp from "./photos.js";
import * as musicApp from "./media-music.js";
import * as mediaApi from "../api/media.js";
import { viewPhoto } from "./media.js";
import { store } from "./pages-model.js";

const quote = (t) => (t?.title ? `"${t.title}" · ${t.artist || "unknown"}` : "");

async function myMusic(fallback) {
  try {
    const now = musicApp.nowPlaying?.();
    if (now?.title) return quote(now);
  } catch {
    /* ask the API instead */
  }
  try {
    const now = await mediaApi.getNowPlaying?.();
    if (now) return now.track && now.showOnPage !== false ? quote(now.track) : "";
  } catch {
    /* keep what the page API said */
  }
  return fallback;
}

/** Photos, music, rings and guestbook as the editor shows them. */
export async function myContext() {
  const api = await getMyPage();
  let photos = api.photos ?? [];
  try {
    const mine = await photosApp.listMyPhotos?.();
    if (Array.isArray(mine) && mine.length)
      photos = mine.map((p, i) => ({ id: p.id, title: p.caption || p.name || "Photo", caption: p.caption || "", thumbUrl: p.thumbUrl, tone: i % 4, local: true }));
  } catch {
    /* the mock photos stay */
  }
  const music = await myMusic(quote(api.nowPlaying));
  const guestbook = [...store.get().guestbook, ...(api.guestbook ?? [])].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { api, photos, music, guestbook, rings: api.rings ?? [], status: api.status };
}

/** Calls `fn` when my photos change. Returns an unsubscribe. */
export function watchMyPhotos(fn) {
  try {
    return photosApp.onMyPhotosChanged?.(fn) ?? (() => {});
  } catch {
    return () => {};
  }
}

/** Opens a photo from a page: mine in Photos, anyone else's in the viewer. */
export function openPhoto(p) {
  if (!p) return;
  if (p.local && photosApp.openMyPhoto) return photosApp.openMyPhoto(p.id);
  viewPhoto(p);
}
