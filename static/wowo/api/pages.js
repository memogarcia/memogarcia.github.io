// Personal pages: each person's page, guestbooks, rings, and June's page editor.
// Owner: the pages app.
import { ME, reply, fail, emit, newId, now } from "./mock.js";
import { PEOPLE, person } from "./people.js";

export { ME, reply, fail, emit, newId, now };

/**
 * @typedef {{ id: string, type: string, title: string, body?: string, hidden: boolean }} Block
 * @typedef {{ blocks: Block[], background: string, font: string, css: string }} Look
 * @typedef {{ id: string, owner: string, title: string, tone: number }} Photo
 * @typedef {{ id: string, from: string, color: string, text: string, at: string }} GuestbookEntry
 * @typedef {{ id: string, name: string, count: number, order: string, roomId: string, prev: string|null, next: string|null }} PageRing
 */

export const BLOCK_TYPES = {
  about: "About me",
  photos: "Photos",
  nowplaying: "Now playing",
  guestbook: "Guestbook",
  rings: "My rings",
  links: "Links",
  plans: "Plans",
  quote: "Quote",
  video: "Video",
  favorites: "Favorite things"
};
export const BACKGROUNDS = ["sky", "night", "checks", "sunset", "meadow"];
export const FONTS = ["round", "web", "pixel", "hand"];

/** What a new block says until its owner writes something. */
export const BLOCK_DEFAULTS = {
  links: "my climbing gym\nbest dumpling recipe\nlake moth radio",
  plans: "Sat 15 · skate sesh 🛹\n2:00 PM · Riverside skate park",
  quote: "“The best view comes after the hardest climb.”",
  video: "Video chat me any time I'm here. 📹",
  favorites: "bus window seats\nlate sunsets\nladybugs\nhot chocolate"
};

// ---------- seed data ----------
const RINGS = {
  "film-photo": {
    id: "film-photo",
    name: "Film photo ring",
    count: 41,
    order: "random",
    roomId: "film-photo-ring",
    members: [
      "filmfan_jo",
      "noorlights",
      "mika.moth",
      "leo_draws",
      "oscar_otter"
    ]
  },
  climbing: {
    id: "climbing",
    name: "Climbing ring",
    count: 23,
    order: "random",
    roomId: "climbing-ring",
    members: [
      "ana_banana",
      "june.bug",
      "kai_skates",
      "pinecone",
      "tomas_at_sea"
    ]
  },
  skate: {
    id: "skate",
    name: "Skate ring",
    count: 18,
    order: "random",
    roomId: "skate-ring",
    members: ["kai_skates", "berry.tv", "oscar_otter"]
  }
};

const PAGES = {
  noorlights: {
    mood: "cozy ☕",
    nowPlaying: { title: "slow bus home", artist: "Lake Moth" },
    about: "film photos, night walks, too many plants. ask me about moths.",
    photos: [
      "Night walk",
      "Moth on the window",
      "Plant shelf",
      "Corner shop at dusk"
    ],
    rings: ["film-photo"]
  },
  kai_skates: {
    mood: "stoked 🛹",
    nowPlaying: { title: "dial tone summer", artist: "The Modems" },
    about: "skating every saturday. bring the good wheels.",
    photos: ["New wheels", "Riverside park", "Sunday session"],
    rings: ["skate", "climbing"]
  },
  "mochi.exe": {
    mood: "hungry 🥟",
    about: "dumplings, drawings, a very loud cat.",
    photos: ["Dumpling fold", "Cat on keyboard"],
    rings: []
  },
  filmfan_jo: {
    mood: "dreamy 🎞️",
    about: "35mm only. ask me about the darkroom.",
    photos: ["Contact sheet", "Red door", "Rain at the station", "Last roll"],
    rings: ["film-photo"]
  },
  "mika.moth": {
    mood: "curious 🦋",
    about: "moths, mushrooms and long walks at night.",
    photos: ["Porch light", "Mushroom ring"],
    rings: ["film-photo"]
  },
  "june.bug": {
    mood: "excited 🧗",
    nowPlaying: { title: "slow bus home", artist: "Lake Moth" },
    photos: ["Top of the wall", "Chalk hands", "Gym at night"],
    rings: ["climbing"]
  }
};

const day = (d) => `2026-11-0${d}T12:00:00.000Z`;
const GUESTBOOKS = {
  noorlights: [
    {
      id: "gb_n3",
      from: "mochi.exe",
      text: "the night walk photos!!! 😭",
      at: day(9)
    },
    { id: "gb_n2", from: "kai_skates", text: "skate sat??", at: day(8) },
    {
      id: "gb_n1",
      from: "grandpa_jo",
      text: "Lovely page Noor. Call your grandmother. Love, Grandpa",
      at: day(7)
    }
  ],
  "june.bug": []
};

const replied = new Set();
const REPLIES = {
  noorlights: "thank you!! see you thursday :)",
  kai_skates: "ha. skate sat??",
  grandpa_jo: "Lovely page, June. Love, Grandpa",
  "mika.moth": "hi june! come see the moths sometime"
};

const block = (type, body) => ({
  id: type,
  type,
  title: BLOCK_TYPES[type],
  ...(body === undefined ? {} : { body }),
  hidden: false
});

let published = {
  blocks: [
    block(
      "about",
      "climber, bad skater, good friend. collecting ladybugs since 4th grade"
    ),
    block("photos"),
    block("nowplaying"),
    block("guestbook"),
    block("rings")
  ],
  background: "sky",
  font: "round",
  css: ".mp-name { color: #c4271c; }"
};
let draft = null;

// ---------- helpers ----------
const photosOf = (name) =>
  (PAGES[name]?.photos ?? []).map((title, i) => ({
    id: `ph_${name}_${i}`,
    owner: name,
    title,
    tone: i % 4
  }));
const guestbookOf = (name) => GUESTBOOKS[name] ?? (GUESTBOOKS[name] = []);
const withColor = (e) => ({ ...e, color: person(e.from).color });

function neighbors(ring, name) {
  const i = ring.members.indexOf(name);
  const n = ring.members.length;
  if (i < 0 || n < 2) return { prev: null, next: null };
  return {
    prev: ring.members[(i - 1 + n) % n],
    next: ring.members[(i + 1) % n]
  };
}
const ringsOf = (name) =>
  (PAGES[name]?.rings ?? []).map((id) => {
    const r = RINGS[id];
    return {
      id,
      name: r.name,
      count: r.count,
      order: r.order,
      roomId: r.roomId,
      ...neighbors(r, name)
    };
  });

function defaultBlocks(name) {
  const src = PAGES[name];
  const list = [
    block("about", src?.about ?? `Hi, I'm ${name}. This page is new.`),
    block("photos")
  ];
  if (src?.nowPlaying) list.push(block("nowplaying"));
  list.push(block("guestbook"));
  if (src?.rings?.length) list.push(block("rings"));
  return list;
}

/**
 * Keeps only plain style rules: no at-rules (so no @import), no url(),
 * no scripts, no escapes, nothing fixed to the screen. Returns clean CSS.
 */
export function safeCss(css) {
  let text = String(css ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
  text = text
    .replace(/@[^{;]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "")
    .replace(/@[^;{]*;/g, "");
  const out = [];
  for (const [, selector, body] of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = selector.trim();
    if (!sel || !/^[\w\s.#:>+~*,\-[\]="'()^$|]+$/.test(sel)) continue;
    const decls = body
      .split(";")
      .map((d) => d.trim())
      .filter((d) => {
        const at = d.indexOf(":");
        if (at < 1) return false;
        const prop = d.slice(0, at).trim().toLowerCase();
        const value = d.slice(at + 1).toLowerCase();
        if (
          !/^[a-z-]+$/.test(prop) ||
          prop === "behavior" ||
          prop === "-moz-binding"
        )
          return false;
        if (
          /url\(|expression|javascript:|@import|\\|<|image-set|src\(/.test(
            value
          )
        )
          return false;
        if (prop === "position" && /fixed|sticky/.test(value)) return false;
        return true;
      });
    if (decls.length) out.push(`${sel} { ${decls.join("; ")}; }`);
  }
  return out.join("\n");
}

const myProfile = () => ({
  screenName: ME.screenName,
  emoji: ME.emoji,
  color: ME.color,
  status: PEOPLE[ME.screenName]?.status ?? "here",
  mood: PAGES["june.bug"].mood,
  nowPlaying: PAGES["june.bug"].nowPlaying,
  photos: photosOf("june.bug"),
  guestbook: guestbookOf("june.bug").map(withColor),
  rings: ringsOf("june.bug")
});

// ---------- visiting pages ----------
/**
 * Anyone's page. People without a written page get a simple default one.
 * @endpoint GET /api/pages/{screenName} → { screenName, emoji, color, status, away, mood, nowPlaying, about, photos: Photo[], guestbook: GuestbookEntry[], rings: PageRing[], blocks: Block[], look: { background, font, css } } | 404 not_found
 */
export function getPage(screenName) {
  if (!PEOPLE[screenName])
    return fail(404, "not_found", `Nobody is called ${screenName}.`);
  const p = person(screenName);
  const src = PAGES[screenName] ?? {};
  const mine = screenName === ME.screenName;
  const blocks = mine ? published.blocks : defaultBlocks(screenName);
  return reply({
    screenName,
    emoji: p.emoji,
    color: p.color,
    status: p.status,
    away: p.away,
    mood: src.mood ?? "easygoing 🙂",
    nowPlaying: src.nowPlaying ?? null,
    about: blocks.find((b) => b.type === "about")?.body ?? "",
    photos: photosOf(screenName),
    guestbook: guestbookOf(screenName).map(withColor),
    rings: ringsOf(screenName),
    blocks,
    look: mine
      ? {
          background: published.background,
          font: published.font,
          css: published.css
        }
      : null
  });
}

/**
 * Signs a guestbook as June. Friends who are here sign June's back a bit later
 * (push event "pages.guestbook").
 * @endpoint POST /api/pages/{screenName}/guestbook { text } → GuestbookEntry | 400 empty | 404 not_found
 */
export function signGuestbook(screenName, text) {
  if (!PEOPLE[screenName])
    return fail(404, "not_found", `Nobody is called ${screenName}.`);
  const clean = String(text ?? "").trim();
  if (!clean) return fail(400, "empty", "Write something first.");
  if (clean.length > 300)
    return fail(400, "too_long", "Keep it under 300 characters.");
  const entry = {
    id: newId("gb"),
    from: ME.screenName,
    text: clean,
    at: now()
  };
  guestbookOf(screenName).unshift(entry);
  const back = REPLIES[screenName];
  if (
    back &&
    screenName !== ME.screenName &&
    PEOPLE[screenName].status === "here" &&
    !replied.has(screenName)
  ) {
    replied.add(screenName);
    setTimeout(() => {
      const answer = {
        id: newId("gb"),
        from: screenName,
        text: back,
        at: now()
      };
      guestbookOf(ME.screenName).unshift(answer);
      emit("pages.guestbook", {
        screenName: ME.screenName,
        entry: withColor(answer)
      });
    }, 9000).unref?.();
  }
  return reply(withColor(entry));
}

/**
 * A ring and its members; `around` adds that page's previous and next page.
 * @endpoint GET /api/rings/{ringId}?around={screenName} → { id, name, count, roomId, members: string[], prev, next } | 404 not_found
 */
export function getRing(ringId, around) {
  const ring = RINGS[ringId];
  if (!ring) return fail(404, "not_found", "That ring does not exist.");
  const { members, ...rest } = ring;
  return reply({ ...rest, members, ...neighbors(ring, around) });
}

// ---------- my page editor ----------
/**
 * June's page as she is editing it (the draft, or what is published), with the
 * live things blocks show: photos, guestbook, rings, mood, now playing.
 * @endpoint GET /api/me/page → { profile, blocks, background, font, css, hasDraft }
 */
export function getMyPage() {
  const page = draft ?? published;
  return reply({
    ...myProfile(),
    blocks: page.blocks,
    background: page.background,
    font: page.font,
    css: page.css,
    hasDraft: draft !== null
  });
}

/**
 * Saves the draft. Nothing is public until publish().
 * @endpoint PUT /api/me/page/draft { blocks, background, font, css } → { savedAt } | 400 bad_draft
 */
export function saveDraft(next) {
  const ok =
    next &&
    Array.isArray(next.blocks) &&
    next.blocks.length > 0 &&
    next.blocks.length <= 30 &&
    next.blocks.every(
      (b) =>
        b &&
        typeof b.id === "string" &&
        BLOCK_TYPES[b.type] &&
        (b.body === undefined || String(b.body).length <= 2000)
    ) &&
    BACKGROUNDS.includes(next.background) &&
    FONTS.includes(next.font) &&
    String(next.css ?? "").length <= 4000;
  if (!ok) return fail(400, "bad_draft", "That page could not be saved.");
  draft = structuredClone({
    blocks: next.blocks.map((b) => ({
      id: b.id,
      type: b.type,
      title: BLOCK_TYPES[b.type],
      ...(b.body === undefined ? {} : { body: String(b.body) }),
      hidden: Boolean(b.hidden)
    })),
    background: next.background,
    font: next.font,
    css: String(next.css ?? "")
  });
  return reply({ savedAt: now() });
}

/**
 * Makes the draft public (CSS is cleaned first).
 * @endpoint POST /api/me/page/publish → { address, publishedAt }
 */
export function publish() {
  if (draft) published = { ...draft, css: safeCss(draft.css) };
  draft = null;
  emit("pages.published", { screenName: ME.screenName });
  return reply({ address: `wowo.social/${ME.screenName}`, publishedAt: now() });
}
