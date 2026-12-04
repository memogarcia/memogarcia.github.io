// Pin it and the App maker: the client for the making part of the wowo server.
// Plans and Boards live in making.js.
//
// Owner: the making app.
import { reply, fail, newId, now } from "./mock.js";
import { cleanApp, starterApp, blankApp } from "./making-app-parts.js";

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
// Apps are kept in this browser (localStorage) until the wowo server stores
// them. Shared apps travel inside their link, never through a server.

const KEY = "wowo.apps.v1";
let memory = null;

function load() {
  if (memory) return memory;
  let saved = null;
  try {
    saved = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null");
  } catch {
    saved = null;
  }
  const apps = {};
  for (const raw of Array.isArray(saved?.apps) ? saved.apps : []) {
    const app = cleanApp(raw);
    apps[app.id] = app;
  }
  if (!Object.keys(apps).length) {
    const app = { ...starterApp(), updated: now() };
    apps[app.id] = app;
  }
  memory = { apps, last: typeof saved?.last === "string" ? saved.last : "" };
  return memory;
}
function persist() {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify({ apps: Object.values(memory.apps), last: memory.last }));
    return true;
  } catch {
    return false;
  }
}
const lost = () => fail(404, "not_found", "That app is gone.");
const freshId = (name) => {
  const slug =
    String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24) || "app";
  return newId(slug).replace("_", "-");
};
function store(app) {
  const clean = cleanApp({ ...app, updated: now() });
  load().apps[clean.id] = clean;
  memory.last = clean.id;
  return persist() ? reply(clean) : fail(507, "full", "This browser is out of room to save apps.");
}
const by = (a) => ({ id: a.id, name: a.name, emoji: a.emoji, parts: a.parts.length, updated: a.updated });

/**
 * Your apps, newest first.
 * @endpoint GET /api/apps → { apps: [{ id, name, emoji, parts, updated }], last }
 */
export function listApps() {
  const { apps, last } = load();
  const list = Object.values(apps)
    .sort((a, b) => String(b.updated).localeCompare(String(a.updated)))
    .map(by);
  return reply({ apps: list, last: apps[last] ? last : list[0]?.id ?? "" });
}

/**
 * One app, with its parts and rules.
 * @endpoint GET /api/apps/{id} → App | 404 not_found
 */
export function getApp(id) {
  const app = load().apps[id];
  if (!app) return lost(id);
  memory.last = id;
  persist();
  return reply(app);
}

/**
 * Saves the whole app (the editor autosaves after every change).
 * @endpoint PUT /api/apps/{id} App → App | 404 not_found | 507 full
 */
export function saveApp(app) {
  if (!load().apps[app?.id]) return lost(app?.id);
  return store(app);
}

/**
 * Makes a new app: blank, or from the movie night poll template.
 * @endpoint POST /api/apps { template: "blank"|"poll" } → App
 */
export function createApp(template = "blank") {
  const base = template === "poll" ? starterApp() : blankApp();
  return store({ ...base, id: freshId(base.name) });
}

/**
 * Brings in someone else's app (from a share link) as your own copy.
 * @endpoint POST /api/apps/import App → App | 400 invalid
 */
export function importApp(raw) {
  const app = cleanApp(raw);
  if (!app.parts.length) return fail(400, "invalid", "That shared app is empty.");
  return store({ ...app, id: freshId(app.name), name: app.name });
}

/**
 * Copies an app.
 * @endpoint POST /api/apps/{id}/copy → App | 404 not_found
 */
export function duplicateApp(id) {
  const app = load().apps[id];
  if (!app) return lost(id);
  const name = `${app.name} copy`.slice(0, 40);
  return store({ ...structuredClone(app), id: freshId(name), name });
}

/**
 * Renames an app.
 * @endpoint PATCH /api/apps/{id} { name } → App | 404 not_found | 400 invalid
 */
export function renameApp(id, name) {
  const app = load().apps[id];
  if (!app) return lost(id);
  const text = String(name ?? "").trim();
  if (!text) return fail(400, "invalid", "Give the app a name.");
  return store({ ...app, name: text });
}

/**
 * Deletes an app for good.
 * @endpoint DELETE /api/apps/{id} → { ok: true } | 404 not_found
 */
export function deleteApp(id) {
  const { apps } = load();
  if (!apps[id]) return lost(id);
  delete apps[id];
  if (memory.last === id) memory.last = "";
  persist();
  return reply({ ok: true });
}
