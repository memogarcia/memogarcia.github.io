// Music (now playing, listening together) and Video chat.
// Music reads from the person's own music app and never streams audio.
import { ME, reply, fail, newId, now } from "./mock.js";
import { PEOPLE, FRIENDS, person } from "./people.js";

/** @typedef {{ id: string, title: string, artist: string, length: number, by: string }} Track */
const TRACKS = [
  { id: "t_slow_bus", title: "slow bus home", artist: "Lake Moth", length: 187, by: "june.bug" },
  { id: "t_dial_tone", title: "dial tone summer", artist: "The Modems", length: 203, by: "kai_skates" }
];
const player = { trackId: "t_slow_bus", position: 134, playing: true, showOnPage: true, with: "kai_skates" };

const track = (id) => TRACKS.find((t) => t.id === id);
function nowPlaying() {
  const withWho = player.with && PEOPLE[player.with]?.status === "here" ? person(player.with) : null;
  return {
    track: track(player.trackId),
    position: player.position,
    playing: player.playing,
    showOnPage: player.showOnPage,
    with: withWho
  };
}

/**
 * What June is playing in her own music app, and who hears it with her.
 * @endpoint GET /api/music/now → { track: Track, position, playing, showOnPage, with: Person|null }
 */
export const getNowPlaying = () => reply(nowPlaying());

/**
 * The shared playlist: June's songs and the friend's she listens with.
 * @endpoint GET /api/music/playlist → Track[]
 */
export const getPlaylist = () => reply(TRACKS);

/**
 * Plays a track from the start.
 * @endpoint POST /api/music/play { trackId } → nowPlaying | 404 not_found
 */
export function playTrack(trackId) {
  if (!track(trackId)) return fail(404, "not_found", "That song is not in the playlist.");
  Object.assign(player, { trackId, position: 0, playing: true });
  return reply(nowPlaying());
}

/**
 * Pauses or resumes. `position` is where the player stopped, in seconds.
 * @endpoint PUT /api/music/playback { playing, position } → nowPlaying
 */
export function setPlayback(playing, position = player.position) {
  Object.assign(player, { playing: Boolean(playing), position: Math.max(0, Math.floor(position)) });
  return reply(nowPlaying());
}

/**
 * Goes to the next (or previous) track, wrapping around the playlist.
 * @endpoint POST /api/music/skip { direction: 1 | -1 } → nowPlaying
 */
export function skipTrack(direction = 1) {
  const i = TRACKS.findIndex((t) => t.id === player.trackId);
  const to = TRACKS[(i + direction + TRACKS.length) % TRACKS.length];
  Object.assign(player, { trackId: to.id, position: 0, playing: true });
  return reply(nowPlaying());
}

/**
 * Shows or hides the song on June's page.
 * @endpoint PUT /api/music/show-on-page { show } → { showOnPage }
 */
export function setShowOnPage(show) {
  player.showOnPage = Boolean(show);
  return reply({ showOnPage: player.showOnPage });
}

// ---------- Video chat ----------
/** How long a call rings, in ms. Tests set this to 0. */
export const ring = { ms: 1800 };
const calls = new Map();

/**
 * Places a call. Friends who are here answer after it rings; away and signed
 * off friends do not, and the reply says why.
 * @endpoint POST /api/calls { to } → { id, with: Person, answered: true } | { id, with, answered: false, reason: "away"|"off", away: string|null } | 404 not_found
 */
export async function placeCall(to) {
  const who = PEOPLE[to];
  if (!who || to === ME.screenName || !FRIENDS.includes(to))
    return fail(404, "not_found", `${to} is not on your friend list.`);
  if (ring.ms > 0) await new Promise((r) => setTimeout(r, ring.ms));
  const id = newId("call");
  if (who.status !== "here")
    return reply({ id, with: person(to), answered: false, reason: who.status, away: who.away });
  calls.set(id, { id, to, startedAt: Date.now(), muted: false, camera: true, sharing: false });
  return reply({ id, with: person(to), answered: true, startedAt: now() });
}

/**
 * Changes the state of a live call (mute, camera, share screen).
 * @endpoint PATCH /api/calls/{id} { muted?, camera?, sharing? } → { id, muted, camera, sharing } | 404 not_found
 */
export function updateCall(id, patch) {
  const call = calls.get(id);
  if (!call) return fail(404, "not_found", "That call has ended.");
  for (const key of ["muted", "camera", "sharing"]) if (key in patch) call[key] = Boolean(patch[key]);
  const { muted, camera, sharing } = call;
  return reply({ id, muted, camera, sharing });
}

/**
 * Ends a call.
 * @endpoint DELETE /api/calls/{id} → { id, with: string, seconds: number } | 404 not_found
 */
export function hangUp(id) {
  const call = calls.get(id);
  if (!call) return fail(404, "not_found", "That call has ended.");
  calls.delete(id);
  return reply({ id, with: call.to, seconds: Math.max(0, Math.round((Date.now() - call.startedAt) / 1000)) });
}
