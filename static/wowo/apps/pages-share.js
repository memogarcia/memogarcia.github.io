// Pages in links. There is no server storage for pages: a shared page is the
// page itself, packed into the link (#page=…). Signing the guestbook of such a
// page makes a reply link (#sign=…) for its owner to open.
import { desk, esc, open, toast, winBy } from "../desk.js";
import { ME } from "../api/people.js";
import { emit } from "../api/mock.js";
import { pack, unpack, normalize, linkBase, store, IMAGE_OK } from "./pages-model.js";
import { showShared } from "./pages.js";

const HASH = /^#(page|sign)=([\w-]+)$/;

// Read the link before anything else can touch it, then clean the address bar.
let stash = HASH.test(location.hash) ? location.hash : "";
if (stash) history.replaceState(null, "", location.pathname + location.search);

/** `doc` plus a copy of the live parts (photos, music, rings, guestbook) for a link. */
export function withSnap(doc, ctx = {}) {
  return normalize({
    ...doc,
    snap: {
      music: ctx.music ?? "",
      photos: (ctx.photos ?? []).slice(0, 6).map((p) => ({
        // My own photos stay here: the link gets their caption, never the file name.
        title: p.local ? p.caption || "Photo" : p.title,
        tone: p.tone,
        ...(IMAGE_OK.test(p.thumbUrl ?? "") ? { thumbUrl: p.thumbUrl } : {})
      })),
      rings: (ctx.rings ?? []).map((r) => ({ name: r.name, count: r.count, roomId: r.roomId })),
      guestbook: (ctx.guestbook ?? []).filter((e) => !e.pending).slice(0, 20).map((e) => ({ from: e.from, color: e.color, text: e.text, at: e.at })),
      at: new Date().toISOString()
    }
  });
}

/** The link to a published page: https://memo.mx/wowo/#page=<deflate-raw, base64url>. */
export async function shareLink(doc, ctx) {
  return `${linkBase()}#page=${await pack(withSnap(doc, ctx))}`;
}

/** A link that adds `entry` to `to`'s guestbook when they open it. */
export async function replyLink(to, entry) {
  return `${linkBase()}#sign=${await pack({ to, from: entry.from, color: entry.color, text: entry.text, at: entry.at })}`;
}

// ---------- entries I signed on pages from links (kept on this computer) ----------
const SIGNED = "wowo.signed.v1";
export function signedFor(name) {
  try {
    const all = JSON.parse(localStorage.getItem(SIGNED) || "{}");
    return Array.isArray(all[name]) ? all[name].map((e) => ({ ...e, pending: true })) : [];
  } catch {
    return [];
  }
}
export function keepSigned(name, entry) {
  try {
    const all = JSON.parse(localStorage.getItem(SIGNED) || "{}");
    all[name] = [entry, ...(Array.isArray(all[name]) ? all[name] : [])].slice(0, 30);
    localStorage.setItem(SIGNED, JSON.stringify(all));
  } catch {
    /* the entry still went into the link */
  }
}

// ---------- opening links ----------
function receiveSign(v) {
  const text = typeof v?.text === "string" ? v.text.trim().slice(0, 300) : "";
  if (!text) throw new Error("empty");
  const from = typeof v.from === "string" && v.from.trim() ? v.from.trim().slice(0, 40) : "someone";
  const at = typeof v.at === "string" && !Number.isNaN(Date.parse(v.at)) ? new Date(v.at).toISOString() : new Date().toISOString();
  const entry = { id: `gl_${Date.parse(at).toString(36)}_${from}`, from, color: /^c-[a-z]+$/.test(v.color) ? v.color : "c-blue", text, at };
  const added = store.addEntry(entry);
  if (added) emit("pages.guestbook", { screenName: ME.screenName, entry });
  const other = typeof v.to === "string" && v.to !== ME.screenName ? ` · IT WAS FOR ${esc(v.to.slice(0, 40).toUpperCase())}` : "";
  toast(`<b>${esc(from)} signed your guestbook</b><small>${added ? "ADDED TO YOUR GUESTBOOK" : "ALREADY IN YOUR GUESTBOOK"}${other} · CLICK TO SEE IT</small>`, {
    onClick: () => open(winBy("My page editor")),
    ms: 9000
  });
}

async function handle(hash) {
  const [, kind, data] = hash.match(HASH) ?? [];
  if (!kind) return;
  try {
    const value = await unpack(data);
    if (kind === "page") showShared(normalize(value));
    else receiveSign(value);
  } catch {
    toast("That link is broken or cut short. Ask for it again.");
  }
}

/** Runs `fn` once the desktop is showing (after sign on). */
function whenDesk(fn) {
  if (!desk.hidden) return void setTimeout(fn, 300);
  const watch = new MutationObserver(() => {
    if (desk.hidden) return;
    watch.disconnect();
    setTimeout(fn, 300);
  });
  watch.observe(desk, { attributes: true, attributeFilter: ["hidden"] });
}

if (stash) {
  const hash = stash;
  stash = "";
  whenDesk(() => handle(hash));
}
addEventListener("hashchange", () => {
  const hash = location.hash;
  if (!HASH.test(hash)) return;
  history.replaceState(null, "", location.pathname + location.search);
  whenDesk(() => handle(hash));
});
