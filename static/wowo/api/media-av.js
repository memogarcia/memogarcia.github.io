// Music: now playing and listening together, as the future server will
// know it. The Music window itself (apps/media-music.js, a local Winamp) plays
// files in the browser and does not call these yet.
import { reply, fail } from "./mock.js";
import { PEOPLE, person } from "./people.js";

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
