// What an App maker app is made of: the kinds of parts, the rules that wire
// them together, and the checks every app passes before it is stored or run.
// Apps are plain data. Nothing here (or in the runtime) evaluates code.
//
// No DOM: this file runs in Node too.

/** Colors a part can use. Kept small so a shared app can only pick from these. */
export const COLORS = {
  white: "#ffffff",
  peach: "#ffe3d0",
  lemon: "#fff0bf",
  mint: "#d6f3d0",
  sky: "#cfe3ff",
  lilac: "#e6dcff",
  pink: "#ffd6e1",
  orange: "#ff9f43",
  red: "#e8505b",
  green: "#3fae5a",
  blue: "#3b7be8",
  purple: "#8757fb",
  ink: "#1b1b22"
};
const HEX = /^#[0-9a-f]{6}$/i;

/**
 * Each kind of part: its palette icon and name, what it starts as, the
 * properties the editor shows, and the events a rule can listen for.
 * Field kinds: text, long, number, color, check, options (vote), items (list).
 */
export const TYPES = {
  button: {
    icon: "🔘",
    name: "Button",
    make: () => ({ text: "Click me", bg: "blue", fg: "white" }),
    fields: [
      ["text", "Words", "text"],
      ["bg", "Color", "color"],
      ["fg", "Words color", "color"]
    ],
    events: ["click"]
  },
  text: {
    icon: "🔤",
    name: "Text",
    make: () => ({ text: "Hello! Change me.", big: false, fg: "ink", bg: "" }),
    fields: [
      ["text", "Words", "long"],
      ["big", "Big letters", "check"],
      ["fg", "Words color", "color"],
      ["bg", "Background", "color"]
    ],
    events: ["click"]
  },
  textbox: {
    icon: "⌨️",
    name: "Text box",
    make: () => ({ label: "Your name", placeholder: "Type here" }),
    fields: [
      ["label", "Label", "text"],
      ["placeholder", "Hint", "text"]
    ],
    events: ["change"]
  },
  vote: {
    icon: "📊",
    name: "Vote",
    make: () => ({
      question: "What should we pick?",
      options: [
        { id: "o1", label: "this one", votes: 0 },
        { id: "o2", label: "that one", votes: 0 }
      ],
      bar: "peach"
    }),
    fields: [
      ["question", "Question", "text"],
      ["options", "Choices", "options"],
      ["bar", "Bar color", "color"]
    ],
    events: ["change"]
  },
  picture: {
    icon: "🖼️",
    name: "Picture",
    make: () => ({ url: "", alt: "a picture", emoji: "🌈", bg: "sky" }),
    fields: [
      ["url", "Picture link (https://…)", "text"],
      ["emoji", "Or an emoji", "text"],
      ["alt", "Describe it", "text"],
      ["bg", "Background", "color"]
    ],
    events: ["click"]
  },
  dice: {
    icon: "🎲",
    name: "Dice",
    make: () => ({ label: "Roll", sides: 6, bg: "white" }),
    fields: [
      ["label", "Words", "text"],
      ["sides", "Sides", "number"],
      ["bg", "Color", "color"]
    ],
    events: ["click", "change"]
  },
  timer: {
    icon: "⏱️",
    name: "Timer",
    make: () => ({ label: "Timer", seconds: 30 }),
    fields: [
      ["label", "Label", "text"],
      ["seconds", "Seconds", "number"]
    ],
    events: ["end", "click"]
  },
  list: {
    icon: "📋",
    name: "List",
    make: () => ({ title: "To do", items: ["first thing", "second thing"], checks: true }),
    fields: [
      ["title", "Title", "text"],
      ["items", "Items (one per line)", "items"],
      ["checks", "Tick boxes", "check"]
    ],
    events: ["change"]
  },
  counter: {
    icon: "🔢",
    name: "Counter",
    make: () => ({ label: "Score", start: 0, bg: "lemon" }),
    fields: [
      ["label", "Label", "text"],
      ["start", "Starts at", "number"],
      ["bg", "Color", "color"]
    ],
    events: ["click", "change"]
  }
};

/** What a rule can listen for, in kid words. */
export const EVENTS = {
  click: "is clicked",
  change: "changes",
  end: "reaches 0"
};

/**
 * What a rule can do. `target` names the part types it can act on (empty:
 * no target). `value` is the hint for the words box (none: no words box).
 */
export const ACTIONS = {
  add: { name: "add 1 to", target: ["counter"] },
  sub: { name: "take 1 from", target: ["counter"] },
  settext: { name: "set the words of", target: ["text", "button", "counter", "textbox"], value: "new words" },
  message: { name: "show a message", target: [], value: "Hooray!" },
  roll: { name: "roll", target: ["dice"] },
  start: { name: "start", target: ["timer"] },
  stop: { name: "stop", target: ["timer"] },
  additem: { name: "add to list", target: ["list"], value: "{value}" },
  beep: { name: "play a beep", target: [] },
  color: { name: "change the color of", target: ["button", "text", "picture", "dice", "counter"], value: "color" }
};

export const LIMITS = { parts: 40, rules: 60, options: 20, items: 100, text: 300, name: 40 };

// ---------- checks ----------
const str = (v, max = LIMITS.text) => String(v ?? "").slice(0, max);
const int = (v, lo, hi, d) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const color = (v, d) => (v === "" ? "" : COLORS[v] ? v : d);
const ID = /^[\w-]{1,40}$/;
const id = (v, prefix, i) => (typeof v === "string" && ID.test(v) ? v : `${prefix}${i}`);

/** A picture link is used only if it is a plain web address. */
export function safeUrl(url) {
  try {
    const u = new URL(String(url));
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

function cleanPart(raw, i) {
  const type = TYPES[raw?.type] ? raw.type : null;
  if (!type) return null;
  const base = TYPES[type].make();
  const p = { id: id(raw.id, "p", i), type };
  for (const [key, , kind] of TYPES[type].fields) {
    const v = raw[key] ?? base[key];
    if (kind === "color") p[key] = color(v, base[key]);
    else if (kind === "check") p[key] = Boolean(v);
    else if (kind === "number")
      p[key] = key === "sides" ? int(v, 2, 1000, 6) : key === "seconds" ? int(v, 1, 3600, 30) : int(v, -9999, 9999, 0);
    else if (kind === "options") {
      const list = Array.isArray(v) ? v.slice(0, LIMITS.options) : base[key];
      const seen = new Set();
      p[key] = list
        .map((o, j) => ({ id: id(o?.id, "o", j), label: str(o?.label, 60), votes: int(o?.votes, 0, 9999, 0) }))
        .filter((o) => !seen.has(o.id) && seen.add(o.id));
    } else if (kind === "items")
      p[key] = (Array.isArray(v) ? v : base[key]).slice(0, LIMITS.items).map((s) => str(s, 120));
    else p[key] = str(v);
  }
  if (type === "picture") p.url = safeUrl(p.url);
  return p;
}

function cleanRule(raw, i, parts) {
  const has = (pid) => parts.some((p) => p.id === pid);
  const when = raw?.when ?? {};
  const act = raw?.do ?? {};
  const src = parts.find((p) => p.id === when.part);
  if (!src || !TYPES[src.type].events.includes(when.event)) return null;
  const action = ACTIONS[act.action] ? act.action : null;
  if (!action) return null;
  const def = ACTIONS[action];
  const target = def.target.length ? (has(act.target) ? String(act.target) : "") : "";
  return {
    id: id(raw.id, "r", i),
    when: { part: src.id, event: when.event },
    do: { action, target, value: def.value ? str(act.value, 120) : "" }
  };
}

/**
 * Returns a clean copy of any app-shaped value: unknown parts, colors, links
 * and rules are dropped and every string is cut to size. Used on load, save,
 * and on every shared app before it is opened.
 */
export function cleanApp(raw) {
  const parts = [];
  const seen = new Set();
  for (const [i, p] of (Array.isArray(raw?.parts) ? raw.parts : []).slice(0, LIMITS.parts).entries()) {
    const clean = cleanPart(p, i);
    if (!clean) continue;
    while (seen.has(clean.id)) clean.id += "x";
    seen.add(clean.id);
    parts.push(clean);
  }
  const rules = (Array.isArray(raw?.rules) ? raw.rules : [])
    .slice(0, LIMITS.rules)
    .map((r, i) => cleanRule(r, i, parts))
    .filter(Boolean);
  return {
    id: id(raw?.id, "app", 0),
    name: str(raw?.name, LIMITS.name).trim() || "My app",
    emoji: str(raw?.emoji, 8) || "✨",
    parts,
    rules,
    updated: str(raw?.updated, 40)
  };
}

/** A fresh part of a type, with an id not used in `parts`. */
export function newPart(type, parts = []) {
  let n = parts.length + 1;
  while (parts.some((p) => p.id === `p${n}`)) n += 1;
  return { id: `p${n}`, type, ...TYPES[type].make() };
}

/** The starter template: the movie night poll. */
export function starterApp() {
  return cleanApp({
    id: "movie-night-poll",
    name: "Movie night poll",
    emoji: "🍿",
    parts: [
      { id: "p1", type: "text", text: "Friday is movie night! Pick one 👇", big: true, fg: "ink", bg: "" },
      {
        id: "p2",
        type: "vote",
        question: "What do we watch friday?",
        bar: "peach",
        options: [
          { id: "o1", label: "space movie 🚀", votes: 4 },
          { id: "o2", label: "the scary one 👻", votes: 2 },
          { id: "o3", label: "cartoon marathon", votes: 1 }
        ]
      },
      { id: "p3", type: "counter", label: "Snacks ready", start: 0, bg: "lemon" },
      { id: "p4", type: "button", text: "🍿 I brought snacks", bg: "orange", fg: "white" }
    ],
    rules: [
      { id: "r1", when: { part: "p4", event: "click" }, do: { action: "add", target: "p3" } },
      { id: "r2", when: { part: "p2", event: "change" }, do: { action: "message", value: "Thanks for voting for {value}!" } }
    ]
  });
}

/** An empty app with one friendly text part. */
export function blankApp() {
  return cleanApp({
    name: "My new app",
    emoji: "✨",
    parts: [{ id: "p1", type: "text", text: "Drag parts in from the left!", big: true }]
  });
}

export const hex = (name) => COLORS[name] ?? "";
export const isHex = (v) => HEX.test(v);
