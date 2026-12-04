// Personal pages: visiting anyone's page, pages from links, guestbooks.
// The My page editor is in pages-editor.js; drawing a page is in pages-render.js.
import { register } from "./registry.js";
import { $, esc, open, winBy, toast } from "../desk.js";
import { im } from "../talk.js";
import { ME } from "../api/people.js";
import { getPage, signGuestbook } from "../api/pages.js";
import { on } from "../api/mock.js";
import { openRoom } from "./rooms.js";
import { E, EDITOR, loadEditor, pushEntry, editorClick, editorKey, editorInput, mountEditor, closeEditor } from "./pages-editor.js";
import { myContext, openPhoto } from "./pages-context.js";
import { normalize, fromApi, store } from "./pages-model.js";
import { paintPage, dayOf, entryHtml } from "./pages-render.js";
import { trail, toggleMusic, musicGone, stopMusic } from "./pages-fx.js";
import { replyLink, signedFor, keepSigned, withSnap } from "./pages-share.js";

export { dayOf, entryHtml };
export const song = (n) => (n ? `♫ "${esc(n.title)}" · ${esc(n.artist)}` : "");

const VIEWER = "noorlights page";
const V = { mode: "api", who: "", doc: null, ctx: null, token: 0, offs: [] };

function mountViewer(win) {
  const addr = $(".addr", win);
  if (addr)
    addr.innerHTML = `<span class="url"></span><button type="button" class="btn" data-act="im" hidden>IM</button><button type="button" class="btn go" data-act="own" hidden>Make my own</button>`;
  const vp = $(".vp", win);
  vp.replaceChildren();
  vp.setAttribute("aria-label", "Page");
  trail(vp);
}

function paint(win) {
  const { doc, ctx } = V;
  const bi = $(".bar .bi", win);
  bi.className = `bi ${doc.color}`;
  bi.textContent = doc.emoji;
  win.className = win.className.replace(/\bc-\w+/, doc.color);
  $(".ttl", win).textContent = `${doc.name} · page`;
  $(".addr .url", win).innerHTML =
    V.mode === "shared" ? `memo.mx/wowo · <b>${esc(doc.name)}</b> · from a link` : `wowo.social/<b>${esc(doc.name)}</b>`;
  const imBtn = $(".addr [data-act=im]", win);
  imBtn.textContent = `IM ${doc.name}`;
  imBtn.hidden = V.mode !== "api" || doc.name === ME.screenName;
  $(".addr [data-act=own]", win).hidden = V.mode !== "shared";
  const vp = $(".vp", win);
  const key = `${V.mode}:${doc.name}`;
  const keep = vp.dataset.page === key ? ($(".gb-sign input:not([disabled])", vp)?.value ?? "") : "";
  vp.dataset.page = key;
  paintPage(vp, doc, ctx, VIEWER);
  const input = $(".gb-sign input:not([disabled])", vp);
  if (input && keep) input.value = keep;
  musicGone();
}

function failed(win, name, error) {
  V.doc = null;
  $(".ttl", win).textContent = `${name} · page`;
  $(".addr .url", win).innerHTML = `wowo.social/<b>${esc(name)}</b>`;
  $(".addr [data-act=im]", win).hidden = true;
  $(".addr [data-act=own]", win).hidden = true;
  const vp = $(".vp", win);
  vp.style.background = "";
  vp.dataset.trail = "off";
  vp.innerHTML = `<div class="pg-msg" role="alert">${error?.status === 404 ? "There is no page here. Check the name and try again." : "This page did not open. Try again in a moment."}</div>`;
}

async function load(win, name) {
  V.mode = "api";
  V.who = name;
  const token = ++V.token;
  try {
    const pub = name === ME.screenName ? store.get().published : null;
    if (pub) {
      const mine = await myContext();
      if (token !== V.token) return;
      V.doc = normalize({ ...pub, name: ME.screenName, emoji: ME.emoji, color: ME.color });
      V.ctx = { mode: "view", source: "mine", photos: mine.photos, rings: mine.rings, guestbook: mine.guestbook, music: mine.music, status: mine.status, visits: store.visit(`me:${name}`) };
    } else {
      const p = await getPage(name);
      if (token !== V.token) return;
      V.doc = fromApi(p);
      V.ctx = {
        mode: "view",
        source: name === ME.screenName ? "mine" : "api",
        photos: p.photos,
        rings: p.rings,
        guestbook: p.guestbook,
        music: p.nowPlaying ? `"${p.nowPlaying.title}" · ${p.nowPlaying.artist}` : "",
        status: p.status,
        away: p.away,
        visits: store.visit(`api:${name}`)
      };
    }
    paint(win);
  } catch (error) {
    if (token === V.token) failed(win, name, error);
  }
}

/** Opens a person's page. Other apps call this ("Visit page", friend info). */
export function showPage(screenName) {
  const win = winBy(VIEWER);
  if (!win) return;
  load(win, screenName);
  open(win);
}

/** Opens a page from a link, read-only, with a "Make my own" button. `live` is the owner's own context. */
export function showShared(doc, live) {
  const win = winBy(VIEWER);
  if (!win) return;
  ++V.token;
  const page = live ? withSnap(doc, live) : doc;
  const snap = page.snap ?? { photos: [], rings: [], guestbook: [], music: "" };
  V.mode = "shared";
  V.who = page.name;
  V.doc = page;
  V.ctx = {
    mode: "view",
    source: "shared",
    photos: snap.photos,
    rings: snap.rings,
    guestbook: [...signedFor(page.name), ...snap.guestbook],
    music: snap.music,
    status: "link",
    visits: store.visit(`link:${page.name}`)
  };
  paint(win);
  open(win);
}

// ---------- guestbook ----------
async function sign(win) {
  const input = $(".gb-sign input:not([disabled])", win);
  const text = input?.value.trim();
  if (!text || !V.doc) return;
  const err = $(".gb-err", win);
  if (text.length > 300) {
    err.textContent = "Keep it under 300 characters.";
    err.hidden = false;
    return;
  }
  const entry = { from: ME.screenName, color: ME.color, text, at: new Date().toISOString() };
  input.value = "";
  if (V.mode === "shared") return signShared(win, entry);
  const who = V.who;
  const temp = { ...entry, id: `tmp_${Date.now()}`, pending: true };
  V.ctx.guestbook.unshift(temp);
  paint(win);
  try {
    const saved = await signGuestbook(who, text);
    if (V.who !== who || V.mode !== "api") return;
    V.ctx.guestbook = V.ctx.guestbook.map((e) => (e === temp ? saved : e));
    paint(win);
  } catch (error) {
    if (V.who !== who || V.mode !== "api") return;
    V.ctx.guestbook = V.ctx.guestbook.filter((e) => e !== temp);
    paint(win);
    const field = $(".gb-sign input:not([disabled])", win);
    if (field) field.value = text;
    const box = $(".gb-err", win);
    box.textContent = error.message || "That did not sign. Try again.";
    box.hidden = false;
  }
}

async function signShared(win, entry) {
  const to = V.doc.name;
  let link;
  try {
    link = await replyLink(to, entry);
  } catch {
    return toast("That reply link did not build. This browser may be too old.");
  }
  keepSigned(to, entry);
  V.ctx.guestbook.unshift({ ...entry, pending: true });
  paint(win);
  const box = $(".gb-reply", win);
  if (!box) return;
  box.innerHTML = `<input class="field" readonly aria-label="Reply link" value="${esc(link)}"><button type="button" class="btn" data-act="copy-reply">Copy</button><small class="pg-sub">Send this link to ${esc(to)}. When they open it, your entry lands in their guestbook. The faded entry above is your copy.</small>`;
  box.hidden = false;
  copy($("input", box));
}

async function copy(input) {
  try {
    await navigator.clipboard.writeText(input.value);
    toast("Reply link copied. Send it to them.");
  } catch {
    input.focus();
    input.select();
  }
}

function viewerClick(event, win) {
  const t = event.target;
  const act = t.closest("[data-act]");
  if (act) {
    const kind = act.dataset.act;
    if (kind === "im") im(V.who);
    else if (kind === "own") open(winBy(EDITOR));
    else if (kind === "sign") sign(win);
    else if (kind === "copy-reply") copy($(".gb-reply input", win));
    else if (kind === "music") toggleMusic(act, V.doc?.look.music);
    else return false;
    return true;
  }
  const ph = t.closest("[data-photo]");
  if (ph && V.ctx) return (openPhoto(V.ctx.photos[Number(ph.dataset.photo)]), true);
  const visit = t.closest("[data-visit]");
  if (visit) return (showPage(visit.dataset.visit), true);
  const ring = t.closest("[data-ring]");
  if (ring) {
    if (ring.dataset.ring === "room") openRoom(ring.dataset.room);
    else showPage(ring.dataset.name);
    return true;
  }
  return Boolean(t.closest(".vp a[href^='#']"));
}

register({
  name: "pages",
  owns: (label) => label === VIEWER || label === EDITOR,
  mount(win) {
    if (win.getAttribute("aria-label") === EDITOR) mountEditor(win);
    else mountViewer(win);
  },
  open(win) {
    const viewer = win.getAttribute("aria-label") === VIEWER;
    const stop = (viewer ? V : E).offs;
    stop.push(
      on("pages.guestbook", ({ entry }) => {
        if (!viewer) return pushEntry(win, entry);
        if (V.mode === "api" && V.who === ME.screenName) load(win, V.who);
      })
    );
    if (viewer) {
      stop.push(on("pages.published", () => V.mode === "api" && V.who === ME.screenName && load(win, V.who)));
      if (!V.who) load(win, "noorlights");
    } else loadEditor(win);
  },
  close(win) {
    const viewer = win.getAttribute("aria-label") === VIEWER;
    for (const off of (viewer ? V : E).offs.splice(0)) off();
    stopMusic();
    if (!viewer) closeEditor(win);
  },
  click(event, win) {
    return win.getAttribute("aria-label") === VIEWER ? viewerClick(event, win) : editorClick(event, win);
  },
  key(event, win) {
    if (win.getAttribute("aria-label") !== VIEWER) return editorKey(event, win);
    if (event.key === "Enter" && event.target.closest(".gb-sign input") && !event.isComposing) return (event.preventDefault(), sign(win), true);
    return false;
  },
  input(event, win) {
    if (win.getAttribute("aria-label") === EDITOR) editorInput(event, win);
  }
});
