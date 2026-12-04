// Seed data for the people api: accounts, friends, talk and timing.
/**
 * Every account the preview knows. `status` is "here", "away" or "off";
 * `away` is the away message when status is "away".
 * @typedef {{ screenName: string, emoji: string, color: string, status: "here"|"away"|"off", away: string|null }} Person
 */
export const PEOPLE = {
  "june.bug": {
    screenName: "june.bug",
    emoji: "🐞",
    color: "c-blue",
    status: "here",
    away: null
  },
  kai_skates: {
    screenName: "kai_skates",
    emoji: "🛹",
    color: "c-orange",
    status: "here",
    away: null
  },
  noorlights: {
    screenName: "noorlights",
    emoji: "🌙",
    color: "c-grape",
    status: "here",
    away: null
  },
  grandpa_jo: {
    screenName: "grandpa_jo",
    emoji: "🎣",
    color: "c-teal",
    status: "here",
    away: null
  },
  "mochi.exe": {
    screenName: "mochi.exe",
    emoji: "🥟",
    color: "c-pink",
    status: "away",
    away: "making dumplings. brb :)"
  },
  ana_banana: {
    screenName: "ana_banana",
    emoji: "⚽",
    color: "c-lime",
    status: "away",
    away: "practice!! back at 7"
  },
  leo_draws: {
    screenName: "leo_draws",
    emoji: "✏️",
    color: "c-graph",
    status: "away",
    away: "drawing. phone's in the other room"
  },
  Mom: {
    screenName: "Mom",
    emoji: "🌻",
    color: "c-sage",
    status: "away",
    away: "in the garden. call if it's urgent"
  },
  priyaaa: {
    screenName: "priyaaa",
    emoji: "🎧",
    color: "c-sun",
    status: "off",
    away: "call tmrw? i have news"
  },
  tomas_at_sea: {
    screenName: "tomas_at_sea",
    emoji: "⛵",
    color: "c-teal",
    status: "off",
    away: "sailing til sunday ⛵"
  },
  pinecone: {
    screenName: "pinecone",
    emoji: "🌲",
    color: "c-sage",
    status: "off",
    away: null
  },
  "berry.tv": {
    screenName: "berry.tv",
    emoji: "📺",
    color: "c-pink",
    status: "off",
    away: null
  },
  sol_y_luna: {
    screenName: "sol_y_luna",
    emoji: "☀️",
    color: "c-sun",
    status: "off",
    away: null
  },
  dadjokes99: {
    screenName: "dadjokes99",
    emoji: "🧔",
    color: "c-graph",
    status: "off",
    away: null
  },
  "rin.rin": {
    screenName: "rin.rin",
    emoji: "🔔",
    color: "c-grape",
    status: "off",
    away: null
  },
  oscar_otter: {
    screenName: "oscar_otter",
    emoji: "🦦",
    color: "c-orange",
    status: "off",
    away: null
  },
  "lil.moss": {
    screenName: "lil.moss",
    emoji: "🌿",
    color: "c-lime",
    status: "off",
    away: null
  },
  // Not friends yet: found through Find people and rings.
  "mika.moth": {
    screenName: "mika.moth",
    emoji: "🦋",
    color: "c-teal",
    status: "here",
    away: null
  },
  filmfan_jo: {
    screenName: "filmfan_jo",
    emoji: "🎞️",
    color: "c-sun",
    status: "away",
    away: "in the darkroom"
  },
  "cora.codes": {
    screenName: "cora.codes",
    emoji: "🖥️",
    color: "c-graph",
    status: "here",
    away: null
  },
  tidepool: {
    screenName: "tidepool",
    emoji: "🐚",
    color: "c-teal",
    status: "away",
    away: "at the beach. back tmrw"
  },
  "bao.and.beans": {
    screenName: "bao.and.beans",
    emoji: "🍜",
    color: "c-orange",
    status: "here",
    away: null
  },
  wren_on_wheels: {
    screenName: "wren_on_wheels",
    emoji: "🚲",
    color: "c-lime",
    status: "here",
    away: null
  },
  alder: {
    screenName: "alder",
    emoji: "🍂",
    color: "c-sun",
    status: "off",
    away: null
  },
  "nova.keys": {
    screenName: "nova.keys",
    emoji: "🎹",
    color: "c-grape",
    status: "here",
    away: null
  },
  page_turner: {
    screenName: "page_turner",
    emoji: "📖",
    color: "c-pink",
    status: "away",
    away: "chapter 12. brb"
  },
  boulder_bea: {
    screenName: "boulder_bea",
    emoji: "🪨",
    color: "c-sage",
    status: "here",
    away: null
  },
  "yuki.night": {
    screenName: "yuki.night",
    emoji: "🦉",
    color: "c-grape",
    status: "off",
    away: null
  },
  marnie_makes: {
    screenName: "marnie_makes",
    emoji: "🧶",
    color: "c-pink",
    status: "here",
    away: null
  },
  "pixel.pete": {
    screenName: "pixel.pete",
    emoji: "🕹️",
    color: "c-blue",
    status: "away",
    away: "boss fight, 10 min"
  },
  "lena.lenses": {
    screenName: "lena.lenses",
    emoji: "🔭",
    color: "c-teal",
    status: "here",
    away: null
  }
};

/**
 * What each friend's page says right now: a mood, and the song they are playing in
 * their own music app (never streamed here).
 */
export const MOODS = {
  kai_skates: { mood: "stoked 🛹", playing: "dial tone summer · The Modems" },
  noorlights: { mood: "cozy ☕", playing: "slow bus home · Lake Moth" },
  grandpa_jo: { mood: "learning wowo 🎣" },
  "mochi.exe": { mood: "hungry 🥟" },
  ana_banana: { mood: "pumped ⚽" },
  leo_draws: { mood: "sketching ✏️" },
  Mom: { mood: "gardening 🌻" },
  priyaaa: { mood: "up late 🎧" },
  tomas_at_sea: { mood: "sailing ⛵" },
  pinecone: { mood: "out walking 🌲" },
  "berry.tv": { mood: "party mode 📺" },
  sol_y_luna: { mood: "chasing sunsets ☀️" },
  dadjokes99: { mood: "pun-ishing 🧔" },
  "rin.rin": { mood: "ringing 🔔" },
  oscar_otter: { mood: "chilling 🦦" },
  "lil.moss": { mood: "mossing 🌿" }
};

/** June's friend list, in the order the server keeps it. */
export const FRIENDS = [
  "kai_skates",
  "noorlights",
  "grandpa_jo",
  "mochi.exe",
  "ana_banana",
  "leo_draws",
  "Mom",
  "priyaaa",
  "tomas_at_sea",
  "pinecone",
  "berry.tv",
  "sol_y_luna",
  "dadjokes99",
  "rin.rin",
  "oscar_otter",
  "lil.moss"
];

/** Delays in milliseconds. Tests make them tiny. */
export const timing = {
  typingAfter: [450, 800],
  reply: [1100, 2000],
  presence: [20000, 60000],
  kaiFinishes: 2600,
  noorSignsOn: 2200,
  arrivals: [2500, 6500],
  signOnReply: [2500, 4000]
};

export const SEED = Object.fromEntries(
  Object.entries(PEOPLE).map(([k, p]) => [
    k,
    { status: p.status, away: p.away }
  ])
);
export const TALK = {
  kai_skates: [
    "ok saturday it is 🛹",
    "bring the good wheels",
    "lol yes",
    "noor says hi"
  ],
  noorlights: [
    "omg yes",
    "come to the photo room later?",
    "i'll sign your guestbook back :)",
    "golden hour soon 📷"
  ],
  grandpa_jo: [
    "Hello dear. How is school.",
    "I am learning wowo. Is this right.",
    "Love, Grandpa"
  ],
  Mom: [
    "Hi sweetheart! Did you eat?",
    "Love you. Call me later.",
    "Wear a jacket!"
  ],
  priyaaa: [
    "finally!! ok call me",
    "i got into the program 🎧",
    "tell nobody yet"
  ],
  "mika.moth": ["hi!! new here", "have you seen the photo room?"]
};
export const ANY = ["hehe", "brb, then let's talk", ":)"];
export const AWAYS = [
  "brb :)",
  "lunch 🍜",
  "out for a walk",
  "studying. really.",
  "watching a film 🎞️"
];
export const SAVED = [
  "brb :)",
  "at work, talk later",
  "sleeping 💤",
  "no phone today",
  "climbing 🧗 back around 9"
];
export const ARRIVALS = [
  { kind: "im", from: "kai_skates", text: "how was climbing??" },
  { kind: "page", from: "noorlights", text: "signed your guestbook" }
];
