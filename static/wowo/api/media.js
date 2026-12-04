// Shared photos: rolls between June and each friend. Music and Video chat live
// in media-av.js and are re-exported here.
// Owner: the media app. Photos are drawn, not files: `art` is a CSS background.
import { ME, reply, fail, emit, newId, now, latency } from "./mock.js";
import { FRIENDS, PEOPLE, person } from "./people.js";
import { ART, upload, photos, seen, liked, byId, inRoll, isNew, view, albumById } from "./media-data.js";

export * from "./media-av.js";
export * from "./media-albums.js";
export { ART, upload };
export { ME, reply, fail, emit, newId, now };

/**
 * @typedef {import("./media-data.js").Photo} Photo
 * @typedef {import("./media-data.js").PhotoView} PhotoView
 */

function summary(name) {
  const list = inRoll(name);
  return { id: name, with: person(name), count: list.length, newCount: list.filter(isNew).length };
}

/**
 * June's rolls, the one with noorlights first, then by most recent photo.
 * @endpoint GET /api/rolls → { id: string, with: Person, count: number, newCount: number }[]
 */
export function listRolls() {
  const names = FRIENDS.filter((n) => inRoll(n).length);
  const last = (n) => inRoll(n).at(-1).takenAt;
  names.sort((a, b) => (a === "noorlights" ? -1 : b === "noorlights" ? 1 : last(b).localeCompare(last(a))));
  return reply(names.map(summary));
}

/**
 * One roll with its photos (newest last, as shown in the strip).
 * @endpoint GET /api/rolls/{friend} → { id, with: Person, count, newCount, photos: PhotoView[] } | 404 not_found
 */
export function getRoll(friend) {
  if (!PEOPLE[friend] || !FRIENDS.includes(friend)) return fail(404, "not_found", `No roll with ${friend}.`);
  return reply({ ...summary(friend), photos: inRoll(friend).map(view) });
}

/**
 * One photo with its neighbors in the roll, or in an album when `album` is given
 * (then `position` and `total` say where it is in the album).
 * @endpoint GET /api/photos/{id}?album={albumId} → PhotoView | 404 not_found
 */
export function getPhoto(id, { album } = {}) {
  const p = byId(id);
  return p ? reply(view(p, album && albumById(album) ? album : undefined)) : fail(404, "not_found", "That photo is gone.");
}

/**
 * Marks a photo seen. Returns how many are still new in its roll.
 * @endpoint POST /api/photos/{id}/seen → { id, newCount } | 404 not_found
 */
export function markSeen(id) {
  const p = photos.find((x) => x.id === id);
  if (!p) return fail(404, "not_found", "That photo is gone.");
  seen.add(id);
  return reply({ id, roll: p.roll, newCount: inRoll(p.roll).filter(isNew).length });
}

/**
 * Likes or unlikes a photo. There is no count; only June's own state.
 * @endpoint PUT /api/photos/{id}/like { liked } → { id, liked } | 404 not_found
 */
export function setLiked(id, value) {
  if (!photos.some((x) => x.id === id)) return fail(404, "not_found", "That photo is gone.");
  if (value) liked.add(id);
  else liked.delete(id);
  return reply({ id, liked: liked.has(id) });
}

/**
 * Sends a photo to a friend as an IM. The IM itself is the people app's.
 * @endpoint POST /api/photos/{id}/send { to } → { id, to } | 404 not_found
 */
export function sendPhoto(id, to) {
  if (!photos.some((x) => x.id === id)) return fail(404, "not_found", "That photo is gone.");
  if (!FRIENDS.includes(to)) return fail(404, "not_found", `${to} is not your friend.`);
  return reply({ id, to });
}

/**
 * Finds the photo drawn with this `art`, or adds it as a loose photo with no
 * roll. Pages that show a picture without an id (a polaroid) use this to open it.
 * `key` is the caller's own id for it, `by` and `caption` come from the page showing it.
 * @endpoint POST /api/photos/lookup { art, key?, by?, caption? } → PhotoView
 */
export function adoptPhoto(art, { key, by = "", caption = "" } = {}) {
  let p = photos.find((x) => (key ? x.ext === key : x.art === art && !x.ext));
  if (!p) {
    p = { id: newId("p"), roll: null, by, takenAt: "", caption, art, ext: key };
    photos.push(p);
    seen.add(p.id);
  }
  const { ext, ...rest } = view(p);
  void ext;
  return reply(rest);
}

let n = 0;
/**
 * Adds a photo from June's phone to a roll. Emits "photos.progress" {roll, percent}
 * while it uploads, then maybe "photos.liked" {roll, photoId, by} later.
 * @endpoint POST /api/rolls/{friend}/photos → Photo | 404 not_found
 */
export async function uploadPhoto(friend) {
  if (!FRIENDS.includes(friend)) return fail(404, "not_found", `No roll with ${friend}.`);
  const step = upload.ms / 4;
  for (let i = 1; i <= 3; i++) {
    if (step > 0) await new Promise((r) => setTimeout(r, step));
    emit("photos.progress", { roll: friend, percent: i * 25 });
  }
  if (step > 0) await new Promise((r) => setTimeout(r, step));
  const photo = {
    id: newId("p"),
    roll: friend,
    by: ME.screenName,
    takenAt: now(),
    caption: "from my phone",
    art: ART[(n++ * 3 + 1) % ART.length]
  };
  photos.push(photo);
  seen.add(photo.id);
  if (PEOPLE[friend].status === "here")
    emit(
      "photos.liked",
      { roll: friend, photoId: photo.id, by: friend },
      latency.max > 0 ? 2500 + Math.random() * 2000 : 0
    );
  return reply(photo);
}

const FEED = [
  ["pic from the roof again", 5],
  ["tiny dog, big opinions", 2],
  ["lunch, obviously", 6]
];
let feedTimer = 0;
let feedCount = 0;
/**
 * Starts the "noorlights adds a photo now and then" simulation (at most three).
 * Emits "photos.added" with a Photo. Returns a stop function. This is the server's job.
 * @endpoint WS photos.added → Photo
 */
export function watchPhotoFeed(firstMs = 40000, everyMs = 70000) {
  clearTimeout(feedTimer); // calling again restarts the timing (tests use this)
  feedTimer = 0;
  if (feedCount >= FEED.length) return () => {};
  const next = (ms) => {
    feedTimer = setTimeout(() => {
      feedTimer = 0;
      if (feedCount >= FEED.length) return;
      if (PEOPLE.noorlights.status !== "here") return next(everyMs);
      const [caption, art] = FEED[feedCount++];
      const photo = { id: newId("p"), roll: "noorlights", by: "noorlights", takenAt: now(), caption, art: ART[art] };
      photos.push(photo);
      emit("photos.added", photo);
      if (feedCount < FEED.length) next(everyMs);
    }, ms);
  };
  next(firstMs);
  return () => {
    clearTimeout(feedTimer);
    feedTimer = 0;
  };
}
