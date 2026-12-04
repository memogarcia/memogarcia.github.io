// The page document: what a page is made of, how it is cleaned, stored on this
// computer, and packed into a link. Shared by the editor and the page viewer.
import { BLOCK_TYPES, BLOCK_DEFAULTS, BACKGROUNDS, FONTS } from "../api/pages.js";

export { BLOCK_TYPES, BLOCK_DEFAULTS, BACKGROUNDS, FONTS };

/** Block kinds: icon, whether one page can have more than one, what it reads from. */
export const KINDS = {
  about: { icon: "🙋", many: false, text: true },
  text: { icon: "📝", many: true, text: true, hint: "**bold** *italic* - list · links start with https://" },
  photos: { icon: "📷", many: false, from: "from Photos" },
  nowplaying: { icon: "🎵", many: false, text: true, from: "from Music", hint: "Leave it empty to show what Music is playing." },
  guestbook: { icon: "📖", many: false },
  links: { icon: "🔗", many: true, text: true, hint: "One per line: a name, then the https:// link." },
  quote: { icon: "💬", many: true, text: true },
  favorites: { icon: "⭐", many: true, text: true, hint: "One per line." },
  plans: { icon: "📅", many: true, text: true },
  rings: { icon: "💍", many: false, from: "from Rooms" },
  friends: { icon: "👯", many: false, text: true, hint: "One screen name per line. The first 8 show." },
  marquee: { icon: "✨", many: true, text: true },
  counter: { icon: "🔢", many: false, text: true, hint: "The number it starts from." }
};
export const ADD_ORDER = ["about", "text", "photos", "nowplaying", "guestbook", "links", "quote", "favorites", "plans", "friends", "marquee", "counter", "rings"];
export const MARQUEE_STYLES = ["scroll", "blink", "rainbow"];

export const TILE = {
  sky: "#bfe0ff radial-gradient(circle,#fff 0 2px,transparent 2.5px) 0 0/10px 10px",
  night: "#24164a radial-gradient(circle,#f3d6ff 0 1px,transparent 1.5px) 0 0/8px 8px",
  checks: "repeating-conic-gradient(#ffd6e1 0 25%,#fff 0 50%) 0 0/10px 10px",
  sunset: "linear-gradient(#ffb275,#f08355)",
  meadow: "#daf3c9 repeating-linear-gradient(45deg,#b9e4a0 0 3px,transparent 3px 8px)",
  grid: "linear-gradient(#9fd3ad 1px,transparent 1px) 0 0/12px 12px,linear-gradient(90deg,#9fd3ad 1px,transparent 1px) 0 0/12px 12px,#eaf7ee",
  candy: "repeating-linear-gradient(135deg,#ffd1ec 0 10px,#fff4fb 10px 20px)",
  space:
    "radial-gradient(circle,#fff 0 1px,transparent 1.5px) 0 0/23px 23px,radial-gradient(circle,#ffe58a 0 1px,transparent 1.5px) 7px 11px/31px 31px,#05040f"
};
export const FONT_NAME = { round: "Round", web: "Web", pixel: "PIXEL", hand: "Hand", type: "Typewriter" };
export const ACCENTS = ["#c4271c", "#5a2fbf", "#1c6fd1", "#138a5a", "#e0558f", "#e07b00", "#1b1b22"];
export const TRAILS = { off: "Off", sparkles: "✦ Sparkles", hearts: "♥ Hearts", stars: "★ Stars" };
export const TUNES = { off: "Off", lullaby: "Lullaby", arcade: "Arcade", rain: "Rainy day" };

const HEX = /^#[0-9a-f]{6}$/i;
export const IMAGE_OK = /^https:\/\/[^\s"'()\\<>]{4,500}$/;
const str = (v, max, fallback = "") => (typeof v === "string" ? v.slice(0, max) : fallback);
const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);

export const defaultLook = () => ({
  bg: "sky",
  color: "#bfe0ff",
  image: "",
  tile: true,
  font: "round",
  accent: "#c4271c",
  trail: "off",
  music: "off"
});

let seq = 0;
export const newId = () => `b${Date.now().toString(36)}${(seq++).toString(36)}`;

export function newBlock(type) {
  const title = type === "marquee" ? "" : type === "counter" ? "You are visitor" : BLOCK_TYPES[type];
  return { id: newId(), type, title, body: BLOCK_DEFAULTS[type] ?? "", hidden: false, ...(type === "marquee" ? { variant: "scroll" } : {}) };
}

/** Cleans a page from anywhere (a draft, a link, the API). Never trusts its input. */
export function normalize(raw) {
  const d = raw && typeof raw === "object" ? raw : {};
  const look = d.look && typeof d.look === "object" ? d.look : {};
  const ids = new Set();
  const blocks = (Array.isArray(d.blocks) ? d.blocks : [])
    .filter((b) => b && BLOCK_TYPES[b.type])
    .slice(0, 40)
    .map((b) => {
      let id = str(b.id, 40) || newId();
      if (ids.has(id)) id = newId();
      ids.add(id);
      return {
        id,
        type: b.type,
        title: str(b.title, 40, BLOCK_TYPES[b.type]),
        body: str(b.body, 2000, BLOCK_DEFAULTS[b.type] ?? ""),
        hidden: Boolean(b.hidden),
        ...(b.half ? { half: true } : {}),
        ...(b.type === "marquee" ? { variant: pick(b.variant, MARQUEE_STYLES, "scroll") } : {})
      };
    });
  const bg = look.bg ?? d.background;
  const out = {
    v: 1,
    name: str(d.name, 40, "someone"),
    emoji: str(d.emoji, 8, "🙂"),
    color: /^c-[a-z]+$/.test(d.color) ? d.color : "c-blue",
    mood: str(d.mood, 40, ""),
    blocks,
    look: {
      bg: pick(bg, [...BACKGROUNDS, "color", "image"], "sky"),
      color: HEX.test(look.color) ? look.color : "#bfe0ff",
      image: IMAGE_OK.test(look.image ?? "") ? look.image : "",
      tile: look.tile !== false,
      font: pick(look.font ?? d.font, FONTS, "round"),
      accent: HEX.test(look.accent) ? look.accent : "#c4271c",
      trail: pick(look.trail, Object.keys(TRAILS), "off"),
      music: pick(look.music, Object.keys(TUNES), "off")
    },
    css: str(d.css, 8000, "")
  };
  if (out.look.bg === "image" && !out.look.image) out.look.bg = "sky";
  if (d.snap) out.snap = normalizeSnap(d.snap);
  return out;
}

/** What a shared link carries besides the page: a copy of the live parts. */
function normalizeSnap(s) {
  const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
  return {
    music: str(s.music, 120),
    photos: list(s.photos, 12).map((p, i) => ({
      id: `shared_${i}`,
      title: str(p?.title, 80, "Photo"),
      tone: Number.isInteger(p?.tone) ? Math.abs(p.tone) % 4 : i % 4,
      ...(IMAGE_OK.test(p?.thumbUrl ?? "") ? { thumbUrl: p.thumbUrl } : {})
    })),
    rings: list(s.rings, 6).map((r) => ({ name: str(r?.name, 60, "A ring"), count: Number(r?.count) || 0, roomId: str(r?.roomId, 60) })),
    guestbook: list(s.guestbook, 20).map((e, i) => ({
      id: `sg_${i}`,
      from: str(e?.from, 40, "someone"),
      color: /^c-[a-z]+$/.test(e?.color) ? e.color : "c-blue",
      text: str(e?.text, 300),
      at: str(e?.at, 30, new Date().toISOString())
    })),
    at: str(s.at, 30)
  };
}

/** Converts a page from the API (anyone's page) into a page document. */
export function fromApi(p) {
  return normalize({
    name: p.screenName,
    emoji: p.emoji,
    color: p.color,
    mood: p.mood,
    blocks: (p.blocks ?? []).map((b) => (b.type === "about" && b.body === undefined ? { ...b, body: p.about } : b)),
    look: { bg: p.look?.background, font: p.look?.font },
    css: p.look?.css ?? ""
  });
}

// ---------- on this computer ----------
const KEY = "wowo.mypage.v1";
let memory = {};
function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return memory;
  }
}
function write(data) {
  memory = data;
  localStorage.setItem(KEY, JSON.stringify(data));
}
export const store = {
  get: () => {
    const s = read();
    return {
      draft: s.draft ? normalize(s.draft) : null,
      published: s.published ? normalize(s.published) : null,
      guestbook: Array.isArray(s.guestbook) ? s.guestbook : [],
      savedAt: s.savedAt ?? null
    };
  },
  /** Throws when the browser refuses (full, or private mode). */
  saveDraft(doc) {
    const s = read();
    write({ ...s, draft: doc, savedAt: new Date().toISOString() });
  },
  publish(doc) {
    const s = read();
    write({ ...s, draft: doc, published: doc, savedAt: new Date().toISOString() });
  },
  addEntry(entry) {
    const s = read();
    const list = Array.isArray(s.guestbook) ? s.guestbook : [];
    if (list.some((e) => e.at === entry.at && e.from === entry.from)) return false;
    write({ ...s, guestbook: [entry, ...list].slice(0, 200) });
    return true;
  },
  /** Counts a visit to `key` on this computer and returns the count. */
  visit(key) {
    try {
      const all = JSON.parse(localStorage.getItem("wowo.visits") || "{}");
      all[key] = (all[key] ?? 0) + 1;
      localStorage.setItem("wowo.visits", JSON.stringify(all));
      return all[key];
    } catch {
      return 1;
    }
  }
};

// ---------- links ----------
const b64url = (bytes) => {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64url = (text) => {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

/** JSON → deflate-raw → base64url. */
export async function pack(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return b64url(new Uint8Array(await new Response(stream).arrayBuffer()));
}

/** base64url → inflate → JSON. Stops at 256 KB so a hostile link cannot eat memory. */
export async function unpack(text) {
  if (!/^[\w-]{4,60000}$/.test(text)) throw new Error("bad link");
  const stream = new Blob([unb64url(text)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 262144) {
      reader.cancel();
      throw new Error("too big");
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) all.set(p, (at += p.length) - p.length);
  return JSON.parse(new TextDecoder().decode(all));
}

/** Where links point: this site when testing locally, memo.mx otherwise. */
export function linkBase() {
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.hostname.endsWith(".localhost");
  return local ? `${location.origin}/wowo/` : "https://memo.mx/wowo/";
}
