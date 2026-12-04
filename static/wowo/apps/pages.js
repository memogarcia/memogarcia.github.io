// Personal pages (visiting anyone's page, guestbooks); the My page editor is in pages-editor.js.
import { register } from "./registry.js";
import { $, esc, open, winBy } from "../desk.js";
import { im } from "../talk.js";
import { ME } from "../api/people.js";
import { getPage, signGuestbook } from "../api/pages.js";
import { on } from "../api/mock.js";
import { openRoom } from "./rooms.js";
import { viewPhoto } from "./media.js";
import {
  E,
  EDITOR,
  TILE,
  rule,
  loadEditor,
  pushEntry,
  editorClick,
  editorKey,
  editorInput,
  mountEditor
} from "./pages-editor.js";

const VIEWER = "noorlights page";

// ---------- page viewer ----------
export const dayOf = (iso) =>
  new Date(iso)
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toUpperCase();

export const song = (n) => (n ? `♫ "${esc(n.title)}" · ${esc(n.artist)}` : "");

export function entryHtml(e) {
  return `<li class="${e.pending ? "pending" : ""}"><span class="when">${dayOf(e.at)}</span><span class="n ${esc(e.color)}">${esc(e.from)}</span> ${esc(e.text)}</li>`;
}
export function ringBar(r, cls = "") {
  const link = (dir, name, label) =>
    name
      ? `<a href="#ring" data-ring="${dir}" data-name="${esc(name)}" title="${esc(name)}">${label}</a>`
      : `<span>${label}</span>`;
  return `<div class="ring ${cls}">${link("prev", r.prev, "◂ PREV")}<a href="#ring" data-ring="room" data-room="${esc(r.roomId)}"><b>${esc(r.name.toUpperCase())}</b> · ${r.count} PAGES${r.order === "random" ? " · RANDOM" : ""}</a>${link("next", r.next, "NEXT ▸")}</div>`;
}
export function roll(photos, n) {
  return photos.length
    ? `<div class="roll" aria-label="${photos.length} photos">${photos
        .slice(0, n)
        .map(
          (p, i) =>
            `<span role="button" tabindex="0" data-photo="${i}" data-tone="${p.tone}" title="${esc(p.title)}" aria-label="${esc(p.title)}"></span>`
        )
        .join("")}</div>`
    : `<div class="empty">No photos yet.</div>`;
}

const V = { who: "", page: null, token: 0, offs: [] };
const WIN_MAP = {
  ".mp-name": ".hp-name",
  ".mp-meta": ".hp-meta",
  ".mp-blk": ".hp-box",
  ".mp-head": ".hp-head",
  ".mp": ".hp"
};

function articleHtml(p) {
  const vis = p.blocks.filter((b) => !b.hidden);
  const has = (t) => vis.some((b) => b.type === t);
  const status =
    p.status === "here"
      ? `<span><span class="dot"></span>here</span>`
      : p.status === "away"
        ? `<span><svg class="px"><use href="#px-note"/></svg>away${p.away ? `: ${esc(p.away)}` : ""}</span>`
        : `<span>signed off</span>`;
  const left = vis
    .filter((b) => !["guestbook", "nowplaying", "rings"].includes(b.type))
    .map((b) => {
      const head = `<h3>${b.type === "photos" ? "LATEST ROLL" : esc(b.title.toUpperCase())}</h3>`;
      return (
        head +
        (b.type === "photos"
          ? roll(p.photos, 4)
          : `<p class="pre">${esc(b.body ?? "")}</p>`)
      );
    })
    .join("");
  const gb = has("guestbook")
    ? `<div class="hp-box"><h3 id="gb-head">GUESTBOOK · ${p.guestbook.length}</h3><ul class="gb">${p.guestbook.map(entryHtml).join("")}</ul>${p.guestbook.length ? "" : `<div class="empty">No entries yet. Be the first.</div>`}<div class="gb-sign"><input class="field" placeholder="Write in the guestbook" aria-label="Guestbook entry" maxlength="300" autocomplete="off"><button type="button" class="btn grape">Sign</button></div><div class="gb-err" role="alert" hidden></div></div>`
    : "";
  return `<article class="hp f-${esc(p.look?.font ?? "round")}"><div class="hp-head"><span class="bi xl ${esc(p.color)}">${esc(p.emoji)}</span><div><div class="hp-name">${esc(p.screenName)}</div><div class="hp-meta">${status}<span>mood: ${esc(p.mood)}</span>${has("nowplaying") && p.nowPlaying ? `<span>${song(p.nowPlaying)}</span>` : ""}</div></div></div>
  <div class="hp-cols${gb ? "" : " one"}"><div class="hp-box">${left}</div>${gb}</div>${has("rings") ? p.rings.map((r) => ringBar(r)).join("") : ""}</article>`;
}
function paint(win, p) {
  const prev = V.page;
  V.page = p;
  const bi = $(".bar .bi", win);
  bi.className = `bi ${p.color}`;
  bi.textContent = p.emoji;
  win.className = win.className.replace(/\bc-\w+/, p.color);
  $(".ttl", win).textContent = `${p.screenName} · page`;
  $(".addr .url", win).innerHTML = `wowo.social/<b>${esc(p.screenName)}</b>`;
  const imBtn = $(".addr .btn", win);
  imBtn.textContent = `IM ${p.screenName}`;
  imBtn.hidden = p.screenName === ME.screenName;
  const vp = $(".vp", win);
  const keep =
    prev?.screenName === p.screenName
      ? ($(".gb-sign input[maxlength]", vp)?.value ?? "")
      : "";
  vp.style.background = p.look ? TILE[p.look.background] : "";
  vp.innerHTML = `<style data-pg></style>` + articleHtml(p);
  if (p.look)
    $("style", vp).textContent = rule(VIEWER, p.look.css, ".hp", WIN_MAP);
  const input = $(".gb-sign input", vp);
  if (input && keep) input.value = keep;
}
async function load(win, name) {
  V.who = name;
  const token = ++V.token;
  try {
    const p = await getPage(name);
    if (token === V.token) paint(win, p);
  } catch (error) {
    if (token !== V.token) return;
    V.page = null;
    $(".ttl", win).textContent = `${name} · page`;
    $(".addr .url", win).innerHTML = `wowo.social/<b>${esc(name)}</b>`;
    $(".addr .btn", win).hidden = true;
    $(".vp", win).innerHTML =
      `<div class="pg-msg" role="alert">${error.status === 404 ? "There is no page here. Check the name and try again." : "This page did not open. Try again in a moment."}</div>`;
  }
}
async function sign(win) {
  const input = $(".gb-sign input", win);
  const text = input?.value.trim();
  if (!text || !V.page) return;
  const who = V.who;
  const err = $(".gb-err", win);
  const temp = {
    id: `tmp_${Date.now()}`,
    from: ME.screenName,
    color: ME.color,
    text,
    at: new Date().toISOString(),
    pending: true
  };
  input.value = "";
  err.hidden = true;
  V.page.guestbook.unshift(temp);
  renderGb(win);
  try {
    const entry = await signGuestbook(who, text);
    if (V.who !== who) return;
    V.page.guestbook = V.page.guestbook.map((e) => (e === temp ? entry : e));
  } catch (error) {
    if (V.who !== who) return;
    V.page.guestbook = V.page.guestbook.filter((e) => e !== temp);
    input.value = text;
    err.textContent = error.message || "That did not sign. Try again.";
    err.hidden = false;
  }
  renderGb(win);
}
function renderGb(win) {
  const list = $(".gb", win);
  if (!list || !V.page) return;
  list.innerHTML = V.page.guestbook.map(entryHtml).join("");
  $("#gb-head", win).textContent = `GUESTBOOK · ${V.page.guestbook.length}`;
  $(".hp-box .empty", win)?.remove();
}

/** Opens a person's page. Other apps call this ("Visit page", friend info). */
export function showPage(screenName) {
  const win = winBy(VIEWER);
  if (!win) return;
  V.who = screenName;
  load(win, screenName);
  open(win);
}

function viewerClick(event, win) {
  const t = event.target;
  if (t.closest(".addr .btn")) return (im(V.who), true);
  const ph = t.closest("[data-photo]");
  if (ph && V.page)
    return (viewPhoto(V.page.photos[Number(ph.dataset.photo)]), true);
  if (t.closest(".gb-sign .btn")) return (sign(win), true);
  const ring = t.closest("[data-ring]");
  if (ring) {
    if (ring.dataset.ring === "room") openRoom(ring.dataset.room);
    else showPage(ring.dataset.name);
    return true;
  }
  return false;
}

register({
  name: "pages",
  owns: (label) => label === VIEWER || label === EDITOR,
  mount(win) {
    if (win.getAttribute("aria-label") === EDITOR) mountEditor(win);
  },
  open(win) {
    const viewer = win.getAttribute("aria-label") === VIEWER;
    const stop = (viewer ? V : E).offs;
    stop.push(
      on("pages.guestbook", ({ entry }) =>
        viewer
          ? V.who === ME.screenName && load(win, V.who)
          : pushEntry(win, entry)
      )
    );
    if (viewer) {
      stop.push(
        on("pages.published", () => V.who === ME.screenName && load(win, V.who))
      );
      if (!V.who) load(win, "noorlights");
    } else loadEditor(win);
  },
  close(win) {
    const o = win.getAttribute("aria-label") === VIEWER ? V : E;
    for (const off of o.offs.splice(0)) off();
  },
  click(event, win) {
    return win.getAttribute("aria-label") === VIEWER
      ? viewerClick(event, win)
      : editorClick(event, win);
  },
  key(event, win) {
    if (win.getAttribute("aria-label") === VIEWER) {
      const t = event.target;
      if (
        event.key === "Enter" &&
        t.closest(".gb-sign input") &&
        !event.isComposing
      )
        return (sign(win), event.preventDefault(), true);
      if (event.key === "Enter" && t.matches("[data-photo]"))
        return (t.click(), true);
      return false;
    }
    return editorKey(event, win);
  },
  input(event, win) {
    if (win.getAttribute("aria-label") === EDITOR) editorInput(event, win);
  }
});
