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
  text: "Rich text",
  photos: "Photos",
  nowplaying: "Now playing",
  guestbook: "Guestbook",
  links: "Links",
  quote: "Quote",
  favorites: "Favorite things",
  plans: "Plans",
  rings: "My rings",
  friends: "Top friends",
  marquee: "Marquee",
  counter: "Counter"
};
export const BACKGROUNDS = ["sky", "night", "checks", "sunset", "meadow", "grid", "candy", "space"];
export const FONTS = ["round", "web", "pixel", "hand", "type"];

/** What a new block says until its owner writes something. */
export const BLOCK_DEFAULTS = {
  about: "Write a little about yourself here.",
  text: "**Bold** with two stars, *italic* with one.\n- lists start with a dash\nLinks work too: https://memo.mx",
  links: "my climbing gym https://example.com\nbest dumpling recipe https://example.com",
  plans: "Sat 15 · skate sesh 🛹\n2:00 PM · Riverside skate park",
  quote: "“The best view comes after the hardest climb.”",
  favorites: "bus window seats\nlate sunsets\nladybugs\nhot chocolate",
  friends: "noorlights\nkai_skates\nmochi.exe\nfilmfan_jo",
  marquee: "★ welcome to my page ★ sign my guestbook ★",
  counter: "1024",
  nowplaying: ""
};

// ---------- seed data ----------
const RINGS = {
  "film-photo": {
    id: "film-photo",
    name: "Film photo ring",
    count: 41,
    order: "random",
    roomId: "film-photo-ring",
    members: ["filmfan_jo", "noorlights", "mika.moth", "leo_draws", "oscar_otter"]
  },
  climbing: {
    id: "climbing",
    name: "Climbing ring",
    count: 23,
    order: "random",
    roomId: "climbing-ring",
    members: ["ana_banana", "june.bug", "kai_skates", "pinecone", "tomas_at_sea"]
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
    photos: ["Night walk", "Moth on the window", "Plant shelf", "Corner shop at dusk"],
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

const URL_OK = /url\(\s*(['"]?)https:\/\/[^\s'"()\\]+\1\s*\)/gi;
const VALUE_BAD = /expression\s*\(|javascript:|vbscript:|@import|image-set|src\(|-moz-binding|[{}]/i;
const SELECTOR_OK = /^[\w\s.#:>+~*,\-[\]="'()^$|%]+$/;

function cleanDecls(body, dropped) {
  const out = [];
  for (const raw of body.split(";")) {
    const d = raw.trim();
    if (!d) continue;
    const at = d.indexOf(":");
    const prop = at > 0 ? d.slice(0, at).trim().toLowerCase() : "";
    const value = at > 0 ? d.slice(at + 1).trim() : "";
    if (!/^-?[a-z][a-z-]*$/.test(prop) || !value) {
      dropped.add(d.slice(0, 40));
      continue;
    }
    if (prop === "behavior" || prop === "-moz-binding") {
      dropped.add(prop);
      continue;
    }
    if (VALUE_BAD.test(value)) {
      dropped.add(`${prop}: ${value.slice(0, 30)}`);
      continue;
    }
    if (/url\(/i.test(value.replace(URL_OK, ""))) {
      dropped.add("url() that is not https");
      continue;
    }
    if (prop === "position" && /fixed|sticky/i.test(value)) {
      dropped.add(`position: ${value}`);
      continue;
    }
    out.push(`${prop}: ${value}`);
  }
  return out;
}

/** Index of the brace that closes the one at `open`, or -1. */
function closing(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

function cleanRules(text, nested, dropped) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    let prelude = text.slice(i, open);
    const cut = Math.max(prelude.lastIndexOf(";"), prelude.lastIndexOf("}"));
    if (cut >= 0) {
      const junk = prelude.slice(0, cut).trim();
      if (/@import/i.test(junk)) dropped.add("@import");
      prelude = prelude.slice(cut + 1);
    }
    prelude = prelude.trim();
    const close = closing(text, open);
    const inner = text.slice(open + 1, close < 0 ? text.length : close);
    i = close < 0 ? text.length : close + 1;
    if (prelude.startsWith("@")) {
      if (!nested && /^@media\s[\w\s(),:.\-]+$/i.test(prelude)) {
        const body = cleanRules(inner, true, dropped);
        if (body.length) out.push(`${prelude} {\n${body.join("\n")}\n}`);
      } else dropped.add(prelude.split(/\s/)[0]);
      continue;
    }
    if (inner.includes("{")) continue;
    if (!prelude || !SELECTOR_OK.test(prelude)) {
      if (prelude) dropped.add(`selector ${prelude.slice(0, 30)}`);
      continue;
    }
    const decls = cleanDecls(inner, dropped);
    if (decls.length) out.push(`${prelude} { ${decls.join("; ")}; }`);
  }
  return out;
}

/**
 * Cleans page CSS: plain style rules and @media only. Drops @import and other
 * at-rules, url() that is not https, expression(), behavior, -moz-binding,
 * javascript:, escapes, `<` (so no `</style`), and position fixed or sticky.
 * Returns the clean CSS and a list of what was left out.
 */
export function cssReport(css) {
  const dropped = new Set();
  const text = String(css ?? "")
    .slice(0, 8000)
    .replace(/\/\*[\s\S]*?(\*\/|$)/g, "")
    .replace(/<\/?\s*style/gi, () => (dropped.add("</style>"), ""))
    .replace(/[<\\]/g, "");
  const clean = cleanRules(text, false, dropped).join("\n");
  return { css: clean, dropped: [...dropped] };
}

/** The clean CSS alone (see cssReport). */
export const safeCss = (css) => cssReport(css).css;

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
 * @endpoint PUT /api/me/page/draft { blocks, background, font, css, look? } → { savedAt } | 400 bad_draft
 */
export function saveDraft(next) {
  const ok =
    next &&
    Array.isArray(next.blocks) &&
    next.blocks.length <= 40 &&
    next.blocks.every(
      (b) =>
        b &&
        typeof b.id === "string" &&
        BLOCK_TYPES[b.type] &&
        (b.body === undefined || String(b.body).length <= 2000)
    ) &&
    BACKGROUNDS.includes(next.background ?? "sky") &&
    FONTS.includes(next.font ?? "round") &&
    String(next.css ?? "").length <= 8000;
  if (!ok) return fail(400, "bad_draft", "That page could not be saved.");
  draft = structuredClone({
    blocks: next.blocks.map((b) => ({
      id: b.id,
      type: b.type,
      title: String(b.title ?? BLOCK_TYPES[b.type]).slice(0, 40),
      ...(b.body === undefined ? {} : { body: String(b.body) }),
      hidden: Boolean(b.hidden),
      ...(b.half ? { half: true } : {}),
      ...(b.variant ? { variant: String(b.variant) } : {})
    })),
    background: next.background ?? "sky",
    font: next.font ?? "round",
    css: String(next.css ?? ""),
    ...(next.look ? { look: next.look } : {})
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
