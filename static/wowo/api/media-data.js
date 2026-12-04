// What the photos api remembers: photos, who has seen and liked them, and the
// shared albums. media.js (rolls, uploads) and media-albums.js (albums,
// library) both read this, so neither imports the other.
// Photos are drawn, not files: `art` is a CSS background (see media-art.js).
import { ME } from "./mock.js";
import { person } from "./people.js";
import { ART, art } from "./media-art.js";

export { ART };

/** How long a simulated upload takes, in ms. Tests set this to 0. */
export const upload = { ms: 1800 };

/**
 * @typedef {{ id: string, roll: string|null, by: string, takenAt: string, caption: string, art: string }} Photo
 * `roll` is the friend a photo was sent to (a roll is June and one friend). Album
 * photos have no roll: an album belongs to everyone in it.
 * @typedef {Photo & { liked: boolean, isNew: boolean, prevId: string|null, nextId: string|null,
 *   albumIds: string[], position?: number, total?: number }} PhotoView
 */
const minutes = (min) => new Date(Date.now() - min * 60000).toISOString();
const DAY = 24 * 60;

export const photos = []; // oldest first
export const seen = new Set();
export const liked = new Set();

function seed(roll, by, id, scene, caption, minutesAgo) {
  photos.push({ id, roll, by, takenAt: minutes(minutesAgo), caption, art: art(scene) });
}
// Rolls: June and one friend.
seed("noorlights", "noorlights", "p_noor_1", 0, "golden hour on the roof", 3 * DAY);
seed("noorlights", "noorlights", "p_noor_2", 1, "night walk, ISO 3200", 26 * 60);
seed("noorlights", "noorlights", "p_noor_3", 2, "the plant shelf, finally", 5 * 60);
seed("noorlights", "noorlights", "p_noor_4", 3, "beach test roll", 95);
seed("noorlights", ME.screenName, "p_noor_5", 4, "the skate park at dusk", 20);
seed("kai_skates", "kai_skates", "p_kai_1", 5, "new deck, same old me", 4 * DAY);
seed("kai_skates", "kai_skates", "p_kai_2", 6, "riverside rail", 2 * 60);
seed("kai_skates", ME.screenName, "p_kai_3", 7, "kickflip attempt number 40", 60);
seed("grandpa_jo", "grandpa_jo", "p_jo_1", 3, "The lake. Caught nothing.", 9 * DAY);
seed("grandpa_jo", "grandpa_jo", "p_jo_2", 2, "My tomatoes", 7 * DAY);
seed("mochi.exe", "mochi.exe", "p_mochi_1", 5, "dumpling test #3", 3 * DAY);
seed("mochi.exe", ME.screenName, "p_mochi_2", 0, "the sunset from the bus", DAY);

// Album photos (no roll). Each album lists its own, and may include roll photos too.
const album = (rollless) => rollless.forEach((row) => seed(null, ...row));
album([
  // Climbing trip, nine days ago, plus two new ones today
  ["june.bug", "a_climb_1", 8, "the wall!!", 9 * DAY + 600],
  ["kai_skates", "a_climb_2", 20, "tents before it got windy", 9 * DAY + 590],
  ["noorlights", "a_climb_3", 16, "chalk bag!!", 9 * DAY + 560],
  ["june.bug", "a_climb_4", 18, "lunch on the ledge", 9 * DAY + 500],
  ["kai_skates", "a_climb_5", 19, "i fell. it's fine", 9 * DAY + 430],
  ["noorlights", "a_climb_6", 0, "golden light from the top", 9 * DAY + 380],
  ["june.bug", "a_climb_7", 21, "bus home, everybody asleep", 9 * DAY + 200],
  ["kai_skates", "a_climb_8", 22, "next time: the blue route", 120],
  ["noorlights", "a_climb_9", 20, "film scan from the crag", 40],
  // Summer 2026
  ["Mom", "a_sum_1", 15, "the first tomatoes", 40 * DAY],
  ["june.bug", "a_sum_2", 16, "the lake with grandpa", 33 * DAY],
  ["mochi.exe", "a_sum_3", 10, "beach day, 7 of us", 28 * DAY],
  ["june.bug", "a_sum_4", 3, "sand in everything", 28 * DAY - 90],
  ["Mom", "a_sum_5", 23, "wire and swallows", 21 * DAY],
  ["june.bug", "a_sum_6", 7, "last light, pier", 15 * DAY],
  // Skate park days
  ["kai_skates", "a_skate_1", 12, "the new bowl is open", 14 * DAY],
  ["ana_banana", "a_skate_2", 23, "after practice, we walked here", 11 * DAY],
  ["june.bug", "a_skate_3", 5, "kai, mid air", 11 * DAY - 50],
  ["kai_skates", "a_skate_4", 9, "night session", 6 * DAY],
  ["june.bug", "a_skate_5", 17, "stars over the half pipe", 6 * DAY - 120],
  // Mom's birthday
  ["Mom", "a_mom_1", 13, "cake attempt #1 (it fell)", 2 * DAY],
  ["grandpa_jo", "a_mom_2", 15, "flowers from my garden", 2 * DAY - 30],
  ["june.bug", "a_mom_3", 13, "cake attempt #2", 2 * DAY - 90],
  ["june.bug", "a_mom_4", 21, "the drive to grandpa's", 2 * DAY - 200],
  // Dumpling club
  ["mochi.exe", "a_dump_1", 14, "folding practice", 5 * DAY],
  ["june.bug", "a_dump_2", 14, "mine look like hats", 5 * DAY - 40],
  ["mochi.exe", "a_dump_3", 19, "steam on the window", 5 * DAY - 70],
  // Film rolls
  ["noorlights", "a_film_1", 9, "scan 03: the old tram", 12 * DAY],
  ["june.bug", "a_film_2", 18, "the first roll, finally developed", 8 * DAY],
  ["noorlights", "a_film_3", 17, "night walk, push 2 stops", 2 * DAY - 400]
]);
for (const p of photos) seen.add(p.id);
// Not seen yet: three from noorlights's roll, kai's riverside rail, two new in Climbing trip.
for (const id of ["p_noor_2", "p_noor_3", "p_noor_4", "p_kai_2", "a_climb_8", "a_climb_9"]) seen.delete(id);
for (const id of ["p_noor_1", "a_climb_6", "a_mom_1", "a_skate_3", "a_dump_2"]) liked.add(id);

/**
 * @typedef {{ id: string, name: string, emoji: string, owner: string, members: string[], photoIds: string[] }} AlbumRecord
 */
/** @type {AlbumRecord[]} */
export const albums = [
  {
    id: "al_climb",
    name: "Climbing trip",
    emoji: "🧗",
    owner: ME.screenName,
    members: [ME.screenName, "kai_skates", "noorlights"],
    photoIds: ["a_climb_1", "a_climb_2", "a_climb_3", "a_climb_4", "a_climb_5", "a_climb_6", "a_climb_7", "a_climb_8", "a_climb_9"]
  },
  {
    id: "al_summer",
    name: "Summer 2026",
    emoji: "🌅",
    owner: ME.screenName,
    members: [ME.screenName, "mochi.exe", "Mom"],
    photoIds: ["a_sum_1", "a_sum_2", "a_sum_3", "a_sum_4", "a_sum_5", "a_sum_6", "p_jo_2", "p_mochi_2"]
  },
  {
    id: "al_skate",
    name: "Skate park days",
    emoji: "🛹",
    owner: "kai_skates",
    members: [ME.screenName, "kai_skates", "ana_banana"],
    photoIds: ["a_skate_1", "a_skate_2", "a_skate_3", "a_skate_4", "a_skate_5", "p_kai_2", "p_kai_3"]
  },
  {
    id: "al_mom",
    name: "Mom's birthday",
    emoji: "🎂",
    owner: "Mom",
    members: ["Mom", ME.screenName, "grandpa_jo"],
    photoIds: ["a_mom_1", "a_mom_2", "a_mom_3", "a_mom_4"]
  },
  {
    id: "al_film",
    name: "Film rolls",
    emoji: "🎞️",
    owner: "noorlights",
    members: [ME.screenName, "noorlights"],
    photoIds: ["a_film_1", "a_film_2", "a_film_3", "p_noor_1", "p_noor_2"]
  },
  {
    id: "al_dumpling",
    name: "Dumpling club",
    emoji: "🥟",
    owner: ME.screenName,
    members: [ME.screenName, "mochi.exe"],
    photoIds: ["a_dump_1", "a_dump_2", "a_dump_3", "p_mochi_1"]
  }
];

export const byId = (id) => photos.find((p) => p.id === id);
export const albumById = (id) => albums.find((a) => a.id === id);
export const inRoll = (name) => (name ? photos.filter((p) => p.roll === name) : []);
export const isNew = (p) => p.by !== ME.screenName && !seen.has(p.id);
/** An album's photos, oldest first. */
export const albumPhotos = (a) =>
  a.photoIds.map(byId).filter(Boolean).sort((x, y) => x.takenAt.localeCompare(y.takenAt));

/** A photo as the api returns it. With `albumId`, previous and next follow that album. */
export function view(p, albumId) {
  const home = albumId ? albumById(albumId) : null;
  const list = home ? albumPhotos(home) : p.roll ? inRoll(p.roll) : [p];
  const i = list.findIndex((x) => x.id === p.id);
  return {
    ...p,
    liked: liked.has(p.id),
    isNew: isNew(p),
    prevId: list[i - 1]?.id ?? null,
    nextId: list[i + 1]?.id ?? null,
    albumIds: albums.filter((a) => a.photoIds.includes(p.id)).map((a) => a.id),
    ...(home && i >= 0 ? { position: i + 1, total: list.length } : {})
  };
}

/** One line for the album list: who is in it, what it looks like, what is new. */
export function albumSummary(a) {
  const list = albumPhotos(a);
  const newest = list.at(-1)?.takenAt ?? "";
  return {
    id: a.id,
    name: a.name,
    emoji: a.emoji,
    owner: a.owner,
    mine: a.owner === ME.screenName,
    members: a.members.map(person),
    count: list.length,
    newCount: list.filter(isNew).length,
    // Three covers: the newest photos, newest on top.
    cover: list.slice(-3).reverse().map((p) => p.art),
    updatedAt: newest
  };
}
