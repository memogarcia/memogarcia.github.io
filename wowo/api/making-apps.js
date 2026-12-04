// Pin it and the App maker: the client for the making part of the wowo server.
// Plans and Boards live in making.js.
//
// Owner: the making app.
import { ME, reply, fail, emit, newId } from "./mock.js";
import { later } from "./making.js";

// ---------- Pin it ----------
/**
 * What the Pin it window is about to pin, and where it usually goes.
 * @typedef {{ kind: string, title: string, subtitle: string, bg: string|null, board: string|null, note: string, fields: object }} PinDraft
 */
const DRAFTS = {
  photo: {
    kind: "photo",
    title: "Photo from leo_draws",
    subtitle: "film photo ring room",
    bg: "linear-gradient(160deg,#ffcf8a,#ff7d6b 60%,#6b3fa0)",
    board: "b_film",
    note: "try this light!",
    fields: {
      kind: "photo",
      bg: "linear-gradient(160deg,#ffcf8a,#ff7d6b 60%,#6b3fa0)",
      by: "leo_draws"
    }
  },
  sticky: {
    kind: "sticky",
    title: "A sticky note",
    subtitle: "Write it below",
    bg: "#ffe86e",
    board: null,
    note: "",
    fields: { kind: "sticky" }
  }
};

/**
 * The thing being pinned. With no kind: the photo June found in a room.
 * @endpoint GET /api/pin-drafts?kind=photo|sticky → PinDraft
 */
export function getPinDraft(kind = "photo") {
  return reply(DRAFTS[kind] ?? DRAFTS.photo);
}

// ---------- App maker ----------
const COLORS = {
  peach: "#ffe3d0",
  sky: "#cfe3ff",
  mint: "#d6f3d0",
  lemon: "#fff0bf",
  lilac: "#e6dcff"
};
const TYPES = {
  button: () => ({ label: "Button", message: "Hello!" }),
  text: () => ({ text: "Some text" }),
  textbox: () => ({ placeholder: "Type here" }),
  vote: () => ({
    question: "What should we pick?",
    room: "friends tonight",
    options: []
  }),
  picture: () => ({ emoji: "🖼️", color: "sky" }),
  dice: () => ({ label: "Roll", sides: 6, value: null }),
  timer: () => ({ label: "Timer", seconds: 30 }),
  list: () => ({ title: "List", items: ["first thing", "second thing"] })
};
const NAMES = {
  button: "BUTTON",
  text: "TEXT",
  textbox: "TEXT BOX",
  vote: "VOTE",
  picture: "PICTURE",
  dice: "DICE",
  timer: "TIMER",
  list: "LIST"
};
const option = (label, color, votes) => ({
  id: newId("opt"),
  label,
  color,
  votes
});

const APPS = {
  "movie-night-poll": {
    id: "movie-night-poll",
    title: "Movie night poll",
    emoji: "🍿",
    by: "kai_skates",
    version: "1.2",
    status: "draft",
    share: "friends",
    parts: [
      {
        id: "part_vote",
        type: "vote",
        question: "What do we watch friday?",
        room: "friends tonight",
        options: [
          option("space movie 🚀", "peach", 4),
          option("the scary one 👻", "peach", 2),
          option("cartoon marathon", "peach", 1)
        ],
        mine: null
      }
    ],
    history: []
  }
};
const watched = new Set();

const find = (id) => APPS[id];
const missing = (id) => fail(404, "not_found", `There is no app ${id}.`);

function totals(part) {
  const total = part.options.reduce((n, o) => n + o.votes, 0);
  return {
    total,
    options: part.options.map((o) => ({
      ...o,
      percent: total ? Math.round((o.votes / total) * 100) : 0
    }))
  };
}
function view(app) {
  const parts = app.parts.map((p) =>
    p.type === "vote" ? { ...p, ...totals(p) } : p
  );
  const types = new Set(app.parts.map((p) => p.type));
  const permissions = [
    { ok: true, text: "the room it is opened in" },
    { ok: true, text: "screen names of voters" },
    ...(types.has("textbox")
      ? [{ ok: true, text: "what people type in the text box" }]
      : []),
    { ok: false, text: "messages, friend list, photos" }
  ];
  const { history, ...rest } = app;
  return structuredClone({
    ...rest,
    parts,
    permissions,
    palette: COLORS,
    canUndo: history.length > 0,
    url: `wowo.social/apps/${app.id}`
  });
}
const snapshot = (app) => {
  app.history.push(structuredClone(app.parts));
  if (app.history.length > 30) app.history.shift();
};

/** The "when clicked" cards and the properties for a part or a vote option. */
function describe(part, opt) {
  if (opt) {
    return {
      title: "VOTE OPTION",
      props: [
        { key: "label", label: "Label", kind: "text", value: opt.label },
        { key: "color", label: "Bar color", kind: "color", value: opt.color }
      ],
      when: [
        { role: "ev", text: "when {this option} is clicked" },
        { role: "do", text: "add 1 vote to {this option}" },
        { role: "do2", text: `show results to {everyone in the room}` }
      ]
    };
  }
  const t = (key, label, kind = "text") => ({
    key,
    label,
    kind,
    value: part[key]
  });
  const R = {
    vote: [
      [t("question", "Question")],
      [
        ["ev", "when {someone} picks an option"],
        ["do", "add 1 vote to {that option}"],
        ["do2", "show results to {everyone in the room}"]
      ]
    ],
    button: [
      [t("label", "Label"), t("message", "Message")],
      [
        ["ev", "when {this button} is clicked"],
        ["do", "show {the message} to {you}"]
      ]
    ],
    text: [
      [t("text", "Text")],
      [
        ["ev", "when {the app} opens"],
        ["do", "show {this text}"]
      ]
    ],
    textbox: [
      [t("placeholder", "Hint")],
      [
        ["ev", "when {someone} types"],
        ["do", "keep {what they type} in the app"]
      ]
    ],
    picture: [
      [t("emoji", "Picture"), t("color", "Color", "color")],
      [
        ["ev", "when {the app} opens"],
        ["do", "show {this picture}"]
      ]
    ],
    dice: [
      [t("label", "Label"), t("sides", "Sides", "number")],
      [
        ["ev", "when {this dice} is clicked"],
        ["do", `roll a number from 1 to ${part.sides}`],
        ["do2", "show {the number}"]
      ]
    ],
    timer: [
      [t("label", "Label"), t("seconds", "Seconds", "number")],
      [
        ["ev", "when {Start} is clicked"],
        ["do", `count down from ${part.seconds} seconds`],
        ["do2", "ring when {it reaches 0}"]
      ]
    ],
    list: [
      [t("title", "Title")],
      [
        ["ev", "when {someone} adds an item"],
        ["do", "add {the item} to {this list}"]
      ]
    ]
  }[part.type];
  return {
    title: NAMES[part.type],
    props: R[0],
    when: R[1].map(([role, text]) => ({ role, text }))
  };
}

function simulateVotes(app) {
  later(15000, () => {
    const vote = app.parts.find((p) => p.type === "vote");
    const pick =
      vote?.options.find((o) => o.label.includes("scary")) ?? vote?.options[0];
    if (!pick) return;
    pick.votes += 1;
    emit("apps.vote", { appId: app.id, partId: vote.id, by: "noorlights" });
  });
}

/**
 * An app with its parts, permissions and sharing.
 * @endpoint GET /api/apps/{id} → App | 404 not_found
 */
export function getApp(id) {
  const app = find(id);
  if (!app) return missing(id);
  if (!watched.has(id)) {
    watched.add(id);
    simulateVotes(app);
  }
  return reply(view(app));
}

/**
 * What the editor shows for the selected part or vote option.
 * @endpoint GET /api/apps/{id}/parts/{partId}?option={optionId} → { title, props, when } | 404 not_found
 */
export function getPartInfo(id, partId, optionId) {
  const part = find(id)?.parts.find((p) => p.id === partId);
  if (!part) return fail(404, "not_found", "That part is gone.");
  const opt = optionId ? part.options?.find((o) => o.id === optionId) : null;
  return reply(describe(part, opt));
}

/**
 * Adds a part to the end of the app. Returns the app and the new part's id.
 * @endpoint POST /api/apps/{id}/parts { type } → { app: App, partId } | 400 bad_type
 */
export function addPart(id, type) {
  const app = find(id);
  if (!app) return missing(id);
  if (!TYPES[type]) return fail(400, "bad_type", "That part does not exist.");
  snapshot(app);
  const part = { id: newId("part"), type, ...TYPES[type]() };
  if (type === "vote") {
    part.options = [
      option("option one", "peach", 0),
      option("option two", "peach", 0)
    ];
    part.mine = null;
  }
  app.parts.push(part);
  return reply({ app: view(app), partId: part.id });
}

/**
 * Changes properties of a part, or of one vote option.
 * @endpoint PATCH /api/apps/{id}/parts/{partId} { optionId?, props: {key: value} } → App | 404 not_found
 */
export function updatePart(id, partId, { optionId, props = {} } = {}) {
  const app = find(id);
  const part = app?.parts.find((p) => p.id === partId);
  if (!part) return fail(404, "not_found", "That part is gone.");
  const target = optionId ? part.options.find((o) => o.id === optionId) : part;
  if (!target) return fail(404, "not_found", "That option is gone.");
  snapshot(app);
  for (const [key, value] of Object.entries(props)) {
    if (key === "color" && !COLORS[value]) continue;
    if (key === "sides" || key === "seconds")
      target[key] = Math.min(
        99999,
        Math.max(key === "sides" ? 2 : 1, Number(value) || 1)
      );
    else if (key in target && key !== "id") target[key] = String(value);
  }
  return reply(view(app));
}

/**
 * Takes a part out of the app.
 * @endpoint DELETE /api/apps/{id}/parts/{partId} → App | 404 not_found
 */
export function removePart(id, partId) {
  const app = find(id);
  if (!app?.parts.some((p) => p.id === partId))
    return fail(404, "not_found", "That part is gone.");
  snapshot(app);
  app.parts = app.parts.filter((p) => p.id !== partId);
  return reply(view(app));
}

/**
 * Undoes the last change to the app's design.
 * @endpoint POST /api/apps/{id}/undo → App | 404 not_found | 409 nothing_to_undo
 */
export function undoApp(id) {
  const app = find(id);
  if (!app) return missing(id);
  if (!app.history.length)
    return fail(409, "nothing_to_undo", "Nothing to undo.");
  app.parts = app.history.pop();
  return reply(view(app));
}

/**
 * June votes. Voting again moves her vote. Counts and percents come back.
 * @endpoint POST /api/apps/{id}/parts/{partId}/votes { optionId } → App | 404 not_found
 */
export function castVote(id, partId, optionId) {
  const part = find(id)?.parts.find(
    (p) => p.id === partId && p.type === "vote"
  );
  const pick = part?.options.find((o) => o.id === optionId);
  if (!pick) return fail(404, "not_found", "That option is gone.");
  if (part.mine !== pick.id) {
    const before = part.options.find((o) => o.id === part.mine);
    if (before) before.votes -= 1;
    pick.votes += 1;
    part.mine = pick.id;
  }
  return reply(view(find(id)));
}

/**
 * Adds a vote option.
 * @endpoint POST /api/apps/{id}/parts/{partId}/options { label } → App | 404 not_found | 400 invalid
 */
export function addOption(id, partId, label) {
  const app = find(id);
  const part = app?.parts.find((p) => p.id === partId && p.type === "vote");
  if (!part) return fail(404, "not_found", "That part is gone.");
  const text = String(label ?? "").trim();
  if (!text) return fail(400, "invalid", "Write the option first.");
  if (part.options.some((o) => o.label.toLowerCase() === text.toLowerCase()))
    return fail(409, "duplicate", "That option is already there.");
  snapshot(app);
  part.options.push(option(text, "peach", 0));
  return reply(view(app));
}

/**
 * Rolls a dice part.
 * @endpoint POST /api/apps/{id}/parts/{partId}/roll → { value: number } | 404 not_found
 */
export function rollDice(id, partId) {
  const part = find(id)?.parts.find(
    (p) => p.id === partId && p.type === "dice"
  );
  if (!part) return fail(404, "not_found", "That dice is gone.");
  part.value = 1 + Math.floor(Math.random() * part.sides);
  return reply({ value: part.value });
}

/**
 * Adds an item to a list part.
 * @endpoint POST /api/apps/{id}/parts/{partId}/items { text } → App | 404 not_found | 400 invalid
 */
export function addListItem(id, partId, text) {
  const part = find(id)?.parts.find(
    (p) => p.id === partId && p.type === "list"
  );
  if (!part) return fail(404, "not_found", "That list is gone.");
  const item = String(text ?? "").trim();
  if (!item) return fail(400, "invalid", "Write the item first.");
  part.items.push(item);
  return reply(view(find(id)));
}

/**
 * Who can open the app: "me", "friends" or "shelf".
 * @endpoint PUT /api/apps/{id}/share { audience } → App | 404 not_found | 400 bad_audience
 */
export function setShare(id, audience) {
  const app = find(id);
  if (!app) return missing(id);
  if (!["me", "friends", "shelf"].includes(audience))
    return fail(400, "bad_audience", "Pick who can open it.");
  app.share = audience;
  return reply(view(app));
}

/**
 * Publishes the app to the chosen people.
 * @endpoint POST /api/apps/{id}/share → { url, audience, version, status, message } | 404 not_found
 */
export function shareApp(id) {
  const app = find(id);
  if (!app) return missing(id);
  if (app.status === "draft") {
    app.status = "shared";
    app.version = app.version.replace(/\d+$/, (n) => String(Number(n) + 1));
  }
  const who = {
    me: "Only you can open it.",
    friends: "Your friends can add it to rooms.",
    shelf: "It goes on the App shelf after a safety check."
  }[app.share];
  return reply({
    url: `wowo.social/apps/${app.id}`,
    audience: app.share,
    version: app.version,
    status: app.status,
    by: ME.screenName,
    message: who
  });
}
