// Find people: neighborhoods, rings and pages, and the lookup by exact name.
// Owner: the rooms app. Chat rooms live in ./rooms.js.
import { ME, reply, fail } from "./mock.js";
import { PEOPLE, FRIENDS, person } from "./people.js";
import { ART } from "./media-art.js";
import { listRooms } from "./rooms.js";

const HOODS = [
  ["film", "📷", "Film & photos", "412", 9],
  ["skate", "🛹", "Skate & bikes", "388", 7],
  ["climbing", "🧗", "Climbing", "156", 4],
  ["plants", "🌱", "Plants", "903", 12],
  ["drawing", "✏️", "Drawing", "1.2k", 10],
  ["music", "🎹", "Making music", "540", 6],
  ["games", "🎮", "Games", "2.1k", 14],
  ["cooking", "🍳", "Cooking", "677", 8],
  ["books", "📚", "Books", "815", 9],
  ["night", "🌙", "Night owls", "301", 3],
  ["near", "🏙️", "Near you", "64", 2]
].map(([id, emoji, name, pages, rings]) => ({ id, emoji, name, pages, rings }));

// name: [line, rings, interests, hoods, open to new friends]
const PAGES = {
  "mika.moth": [
    "first roll ever. moths, lamps, night buses",
    ["film photo ring"],
    ["night owls"],
    ["film", "night"],
    false
  ],
  filmfan_jo: [
    "develops at home. ask me about chemicals",
    ["darkroom ring"],
    [],
    ["film"],
    true
  ],
  pinecone: [
    "forests on expired film · sundays only",
    ["photo walk ring"],
    ["plants"],
    ["film", "plants"],
    false
  ],
  "berry.tv": [
    "disposable cameras at every party",
    ["disposable camera ring"],
    [],
    ["film"],
    true
  ],
  noorlights: [
    "golden hour, always. host of the film photo ring",
    ["film photo ring"],
    ["film photos"],
    [],
    false
  ],
  kai_skates: [
    "skate park every saturday",
    ["skate park ring"],
    ["skating"],
    ["skate"],
    false
  ],
  leo_draws: [
    "pencils, ink and orange",
    ["sketchbook ring"],
    ["drawing"],
    ["drawing"],
    true
  ],
  "mochi.exe": [
    "dumplings, ramen, repeat",
    ["dumpling ring"],
    ["cooking"],
    ["cooking"],
    true
  ],
  oscar_otter: [
    "routes, knots and snacks",
    ["climbing ring"],
    ["climbing"],
    ["climbing"],
    true
  ],
  "lil.moss": [
    "ferns, moss and a tiny balcony",
    ["windowsill ring"],
    ["plants"],
    ["plants", "near"],
    true
  ],
  Mom: [
    "the garden is my favorite room",
    ["windowsill ring"],
    ["plants"],
    ["plants"],
    false
  ],
  priyaaa: [
    "bedroom beats, new track every week",
    ["beat swap ring"],
    ["music"],
    ["music"],
    true
  ],
  "rin.rin": [
    "synths and small bells",
    ["beat swap ring"],
    ["music"],
    ["music"],
    false
  ],
  sol_y_luna: [
    "sunsets and long walks",
    [],
    ["night owls"],
    ["night", "near"],
    false
  ],
  dadjokes99: ["a joke a day, sorry", [], ["games"], ["games"], true],
  grandpa_jo: ["fishing and learning wowo", [], ["fishing"], ["near"], false],
  ana_banana: [
    "football, always football",
    [],
    ["games"],
    ["games", "near"],
    true
  ],
  tomas_at_sea: ["sailing til sunday", [], ["boats"], ["near"], false],
  "cora.codes": [
    "tiny games in tiny windows. i take requests",
    [],
    ["games", "coding"],
    ["games"],
    true
  ],
  tidepool: [
    "tide charts, sea glass and a very patient dog",
    [],
    ["beach"],
    ["near", "plants"],
    true
  ],
  "bao.and.beans": [
    "soup season, all year. bring a bowl",
    ["dumpling ring"],
    ["cooking"],
    ["cooking"],
    true
  ],
  wren_on_wheels: [
    "free bike tune-ups at the park, saturdays",
    ["skate park ring"],
    ["bikes"],
    ["skate", "near"],
    true
  ],
  alder: [
    "tree rings, pencil sketches and quiet",
    ["sketchbook ring"],
    ["drawing", "plants"],
    ["drawing", "plants"],
    false
  ],
  "nova.keys": [
    "chiptune on a keyboard from 1994",
    ["beat swap ring"],
    ["music"],
    ["music", "games"],
    true
  ],
  page_turner: [
    "one book a week, loud opinions, spoiler-free",
    [],
    ["books"],
    ["books", "night"],
    true
  ],
  boulder_bea: [
    "gym on tuesdays, outside on weekends",
    ["climbing ring"],
    ["climbing"],
    ["climbing"],
    true
  ],
  "yuki.night": [
    "up at 3 am. ask me about owls",
    [],
    ["night owls"],
    ["night", "books"],
    false
  ],
  marnie_makes: [
    "knit, glue, repeat. swaps welcome",
    ["sketchbook ring"],
    ["crafts"],
    ["drawing"],
    true
  ],
  "pixel.pete": [
    "boss fights and bad puns",
    [],
    ["games"],
    ["games", "music"],
    true
  ],
  "lena.lenses": [
    "film cameras, thrifted and repaired",
    ["darkroom ring", "film photo ring"],
    ["film photos"],
    ["film", "near"],
    true
  ]
};
const RINGS = [
  ["film photo ring", "film", 41, "film_photo_ring"],
  ["darkroom ring", "film", 18],
  ["disposable camera ring", "film", 63],
  ["photo walk ring", "film", 29],
  ["skate park ring", "skate", 31, "skate_ring"],
  ["climbing ring", "climbing", 22, "climbing_ring"],
  ["windowsill ring", "plants", 54],
  ["sketchbook ring", "drawing", 17],
  ["beat swap ring", "music", 25],
  ["dumpling ring", "cooking", 12]
];

// Friends who know someone you do not know yet (the "through your friends" lane).
const KNOWS = {
  "mika.moth": ["noorlights", "leo_draws"],
  filmfan_jo: ["noorlights"],
  "lena.lenses": ["noorlights", "leo_draws"],
  boulder_bea: ["oscar_otter", "kai_skates"],
  "nova.keys": ["priyaaa", "rin.rin"],
  "bao.and.beans": ["mochi.exe"],
  wren_on_wheels: ["kai_skates"],
  "cora.codes": ["ana_banana", "leo_draws"],
  "pixel.pete": ["ana_banana", "dadjokes99"],
  marnie_makes: ["Mom"],
  page_turner: ["Mom", "grandpa_jo"],
  tidepool: ["sol_y_luna"],
  alder: ["leo_draws"],
  "yuki.night": ["noorlights", "sol_y_luna"],
  oscar_otter: ["kai_skates", "ana_banana"],
  "lil.moss": ["Mom", "grandpa_jo"],
  sol_y_luna: ["priyaaa", "tomas_at_sea"],
  dadjokes99: ["grandpa_jo"],
  "rin.rin": ["priyaaa"]
};
// What each neighborhood looks like, as scenes from media-art.js. A page's
// first neighborhood picks its three little pictures.
const THEME = {
  film: [9, 17, 1, 19],
  skate: [12, 23, 5, 0],
  climbing: [8, 20, 22, 16],
  plants: [15, 2, 11, 7],
  drawing: [3, 18, 6, 0],
  music: [17, 21, 4, 19],
  games: [5, 9, 21, 12],
  cooking: [14, 13, 18, 10],
  books: [19, 16, 17, 6],
  night: [1, 17, 9, 4],
  near: [0, 7, 10, 23]
};
const spin = (text) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const shotsOf = (name, hoods) => {
  const set = THEME[hoods[0]] ?? THEME.near;
  const at = spin(name);
  return [0, 1, 2].map((i) => ART[set[(at + i) % set.length]]);
};

const card = (name) => {
  const [line, rings, interests, hoods, open] = PAGES[name];
  const p = person(name);
  return {
    ...p,
    line,
    rings,
    interests,
    open,
    isFriend: FRIENDS.includes(name),
    tags: [...rings, ...interests].slice(0, 2),
    hoods,
    // Friends of yours who know them: names, never a count of anything.
    mutuals: (KNOWS[name] ?? []).filter((n) => FRIENDS.includes(n)).map(person),
    shots: shotsOf(name, hoods)
  };
};
const shuffle = (list) => list.sort(() => Math.random() - 0.5);
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * The neighborhoods on the left of the directory.
 * @endpoint GET /api/directory/neighborhoods → { id, emoji, name, pages, rings, slug }[]
 */
export const listNeighborhoods = () =>
  reply(HOODS.map((h) => ({ ...h, slug: slug(h.name) })));

/**
 * Rings in a neighborhood (or all). A ring with an open chat room is live.
 * @endpoint GET /api/rings?hood={id} → { id, name, hood, pages, live, here, roomId }[]
 */
export async function listRings(hood) {
  const open = new Map(
    (await listRooms()).filter((r) => r.open).map((r) => [r.id, r])
  );
  return reply(
    RINGS.filter(([, h]) => !hood || h === hood).map(
      ([name, h, pages, roomId]) => ({
        id: slug(name),
        name,
        hood: h,
        pages,
        roomId: roomId ?? null,
        live: open.has(roomId),
        here: open.get(roomId)?.people ?? 0
      })
    )
  );
}

/**
 * Pages in the directory, in random order. A search ignores the neighborhood
 * and looks at screen names, lines, interests, rings and neighborhood names.
 * `open` keeps pages open to new friends, `here` people who are here now,
 * `inRing` pages that belong to a ring.
 * @endpoint GET /api/directory?q={text}&hood={id}&ring={ringId}&open=1&here=1&inRing=1 → Card[]
 */
export function searchPeople(query = "", { hood = null, ring = null, open = false, here = false, inRing = false } = {}) {
  const q = String(query).trim().toLowerCase();
  const wanted = ring ? RINGS.find(([name]) => slug(name) === ring)?.[0] : null;
  const hit = Object.keys(PAGES).filter((name) => {
    if (name === ME.screenName || !PEOPLE[name]) return false;
    const [line, rings, interests, hoods, welcome] = PAGES[name];
    if (wanted && !rings.includes(wanted)) return false;
    if (open && !welcome) return false;
    if (here && PEOPLE[name].status !== "here") return false;
    if (inRing && !rings.length) return false;
    if (!q) return !hood || hoods.includes(hood);
    const hay = [
      name,
      line,
      ...rings,
      ...interests,
      ...hoods.map((id) => HOODS.find((h) => h.id === id)?.name)
    ];
    return hay.join(" ").toLowerCase().includes(q);
  });
  const exact = hit.filter((n) => n.toLowerCase() === q);
  return reply(
    [...exact, ...shuffle(hit.filter((n) => !exact.includes(n)))].map(card)
  );
}

/**
 * People your friends know, in no particular order. `mutuals` says who.
 * @endpoint GET /api/directory/suggestions → Card[]  (each with at least one mutual)
 */
export function listSuggestions() {
  const names = Object.keys(KNOWS).filter((n) => PEOPLE[n] && !FRIENDS.includes(n) && PAGES[n]);
  return reply(shuffle(names).map(card).filter((c) => c.mutuals.length).slice(0, 6));
}

/**
 * Someone at random, for "Random page".
 * @endpoint GET /api/directory/random → Card
 */
export async function randomPerson() {
  const names = Object.keys(PAGES).filter(
    (n) => PEOPLE[n] && n !== ME.screenName
  );
  return reply(card(names[Math.floor(Math.random() * names.length)]));
}

/**
 * Where someone hangs out, for the Add friend window. No delay.
 * @endpoint GET /api/people/{screenName} → includes `where`
 */
export function whereIs(screenName) {
  const p = PAGES[screenName];
  if (!p) return "";
  return p[1].length
    ? `in ${p[1][0]}${screenName === "mika.moth" ? " with noorlights" : ""}`
    : p[0];
}

export { fail };
