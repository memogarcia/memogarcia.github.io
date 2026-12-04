// Albums and the library: shared albums June keeps with friends, and the
// "All photos / Favorites / New" views across every roll and album.
// Owner: the media app. Photos live in media-data.js; rolls and uploads in media.js.
import { ME, reply, fail, emit, newId, now, latency } from "./mock.js";
import { FRIENDS, PEOPLE } from "./people.js";
import { ART } from "./media-art.js";
import { upload, photos, albums, seen, liked, byId, albumById, albumPhotos, albumSummary, isNew, view } from "./media-data.js";

const MAX_NAME = 40;
const missing = () => fail(404, "not_found", "That album is gone.");
const gone = () => fail(404, "not_found", "That photo is gone.");
const newestFirst = (list) => [...list].sort((a, b) => b.takenAt.localeCompare(a.takenAt));
const shown = () => photos.filter((p) => p.takenAt);

/**
 * How many photos each library view holds. The sidebar shows these.
 * @endpoint GET /api/library → { all: number, favorites: number, newCount: number, albums: number }
 */
export function getLibrary() {
  const all = shown();
  return reply({
    all: all.length,
    favorites: all.filter((p) => liked.has(p.id)).length,
    newCount: all.filter(isNew).length,
    albums: albums.length
  });
}

const TITLES = { all: "All photos", favorites: "Favorites", new: "New" };
/**
 * Photos across every roll and album, newest first. `filter` is "all", "favorites" or "new".
 * @endpoint GET /api/library/photos?filter=all|favorites|new → { filter, title, count, photos: PhotoView[] } | 400 invalid
 */
export function listLibrary(filter = "all") {
  if (!(filter in TITLES)) return fail(400, "invalid", `There is no view called ${filter}.`);
  const pick = { all: () => true, favorites: (p) => liked.has(p.id), new: isNew }[filter];
  const list = newestFirst(shown().filter(pick));
  return reply({ filter, title: TITLES[filter], count: list.length, photos: list.map((p) => view(p)) });
}

/**
 * June's albums, the ones with something new first, then by newest photo.
 * @endpoint GET /api/albums → AlbumSummary[]  (id, name, emoji, owner, mine, members: Person[], count, newCount, cover: art[3], updatedAt)
 */
export function listAlbums() {
  const list = albums.map(albumSummary);
  list.sort((a, b) => Number(b.newCount > 0) - Number(a.newCount > 0) || b.updatedAt.localeCompare(a.updatedAt));
  return reply(list);
}

const detail = (a) => ({
  ...albumSummary(a),
  photos: newestFirst(albumPhotos(a)).map((p) => ({
    ...view(p, a.id),
    canRemove: a.owner === ME.screenName || p.by === ME.screenName
  }))
});

/**
 * One album with its photos, newest first. Photos carry `position` and `total` in the album.
 * @endpoint GET /api/albums/{id} → AlbumSummary & { photos: (PhotoView & { canRemove: boolean })[] } | 404 not_found
 */
export function getAlbum(id) {
  const a = albumById(id);
  return a ? reply(detail(a)) : missing();
}

/**
 * Makes an album, with the friends June picks and the photos she has chosen so far.
 * @endpoint POST /api/albums { name, emoji?, members?: string[], photoIds?: string[] } → AlbumSummary | 400 invalid | 404 not_found
 */
export function createAlbum({ name, emoji = "📷", members = [], photoIds = [] } = {}) {
  const text = String(name ?? "").trim();
  if (!text) return fail(400, "invalid", "Give your album a name.");
  if (text.length > MAX_NAME) return fail(400, "invalid", `Keep the name under ${MAX_NAME} letters.`);
  const stranger = members.find((m) => !FRIENDS.includes(m));
  if (stranger) return fail(404, "not_found", `${stranger} is not your friend.`);
  const lost = photoIds.find((id) => !byId(id));
  if (lost) return gone();
  const a = {
    id: newId("al"),
    name: text,
    emoji,
    owner: ME.screenName,
    members: [ME.screenName, ...new Set(members)],
    photoIds: [...new Set(photoIds)]
  };
  albums.push(a);
  emit("albums.changed", { id: a.id });
  return reply(albumSummary(a));
}

/**
 * Puts photos in an album. Photos already in it are skipped.
 * @endpoint POST /api/albums/{id}/photos { photoIds } → AlbumSummary & { photos } | 404 not_found
 */
export function addToAlbum(id, photoIds = []) {
  const a = albumById(id);
  if (!a) return missing();
  if (photoIds.some((p) => !byId(p))) return gone();
  for (const p of photoIds) if (!a.photoIds.includes(p)) a.photoIds.push(p);
  emit("albums.changed", { id });
  return reply(detail(a));
}

/**
 * Takes a photo out of an album (it stays in its roll and in All photos). The
 * album's owner can remove any photo; everyone else only their own.
 * @endpoint DELETE /api/albums/{id}/photos/{photoId} → { id, photoId, count } | 403 forbidden | 404 not_found
 */
export function removeFromAlbum(id, photoId) {
  const a = albumById(id);
  if (!a) return missing();
  const at = a.photoIds.indexOf(photoId);
  if (at < 0) return gone();
  const p = byId(photoId);
  if (a.owner !== ME.screenName && p?.by !== ME.screenName)
    return fail(403, "forbidden", `Only ${p?.by} or ${a.owner} can take that out.`);
  a.photoIds.splice(at, 1);
  emit("albums.changed", { id });
  return reply({ id, photoId, count: a.photoIds.length });
}

let shots = 0;
/**
 * Adds a photo from June's phone to an album. Emits "photos.progress" { roll: albumId, percent }
 * while it uploads, like a roll upload does.
 * @endpoint POST /api/albums/{id}/uploads → PhotoView | 404 not_found
 */
export async function uploadToAlbum(id) {
  const a = albumById(id);
  if (!a) return missing();
  const step = upload.ms / 4;
  for (let i = 1; i <= 3; i++) {
    if (step > 0) await new Promise((r) => setTimeout(r, step));
    emit("photos.progress", { roll: id, percent: i * 25 });
  }
  if (step > 0) await new Promise((r) => setTimeout(r, step));
  const photo = { id: newId("p"), roll: null, by: ME.screenName, takenAt: now(), caption: "from my phone", art: ART[(shots++ * 5 + 8) % ART.length] };
  photos.push(photo);
  a.photoIds.push(photo.id);
  seen.add(photo.id);
  emit("albums.changed", { id });
  return reply(view(photo, id));
}

const SOON = [
  ["next one's on me", 20],
  ["found this on my phone", 12],
  ["we should go back", 15]
];
let soon = 0;
/**
 * Adds a friend to an album. A friend who is here may add a photo a few seconds
 * later ("albums.photo" { albumId, photo }), the way friends will on the server.
 * @endpoint POST /api/albums/{id}/members { screenName } → AlbumSummary | 404 not_found | 409 already_member
 */
export function inviteToAlbum(id, screenName) {
  const a = albumById(id);
  if (!a) return missing();
  if (!FRIENDS.includes(screenName)) return fail(404, "not_found", `${screenName} is not your friend.`);
  if (a.members.includes(screenName)) return fail(409, "already_member", `${screenName} is already in ${a.name}.`);
  a.members.push(screenName);
  emit("albums.changed", { id });
  if (PEOPLE[screenName].status === "here" && latency.max > 0) {
    const [caption, scene] = SOON[soon++ % SOON.length];
    setTimeout(() => {
      const photo = { id: newId("p"), roll: null, by: screenName, takenAt: now(), caption, art: ART[scene] };
      photos.push(photo);
      a.photoIds.push(photo.id);
      emit("albums.photo", { albumId: id, photo: view(photo, id) });
      emit("albums.changed", { id });
    }, 5000);
  }
  return reply(albumSummary(a));
}
