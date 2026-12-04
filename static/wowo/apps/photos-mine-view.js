// HTML for the user's own photos in the Photos window: the sidebar's top half,
// the toolbar (with the selection bar, the album menu and the little prompts)
// and the thumbnail grid grouped by month.
import { esc } from "../desk.js";
import { plural } from "./photos-view.js";

const month = (t) => new Date(t).toLocaleDateString("en-US", { month: "long", year: "numeric" });
const day = (t) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const btn = (act, text, cls = "", extra = "") => `<button type="button" class="btn ${cls}" data-act="${act}"${extra}>${text}</button>`;

/** The album being shown, if any. */
export const albumOf = (state) => (state.view.album ? state.mine.albums.find((a) => a.id === state.view.album) : null);

const nav = (key, icon, label, count, on, drop = "") =>
  `<button type="button" class="ph-nav${on ? " on" : ""}" data-nav="${esc(key)}"${drop ? ` data-drop="${esc(drop)}"` : ""}${on ? ` aria-current="page"` : ""}><span class="ph-ico">${icon}</span><span class="ph-lbl">${esc(label)}</span><small>${count}</small></button>`;

/** The sidebar's top half: All photos and the user's albums. */
export function mineSideHtml(state) {
  const { view, mine } = state;
  const here = view.kind === "mine";
  return `
    <h3>MY PHOTOS</h3>
    ${nav("mine", "🖼️", "All photos", mine.photos.length, here && !view.album, "all")}
    <h3>MY ALBUMS <button type="button" class="ph-plus" data-act="m-newalbum" aria-label="New album" title="New album">＋</button></h3>
    ${mine.albums.map((a) => nav(`mine:${a.id}`, "📁", a.name, a.count, here && view.album === a.id, a.id)).join("") || `<p class="pm-none">No albums yet. Drag photos onto one to file them.</p>`}`;
}

function menuHtml(state) {
  const here = state.view.album;
  const others = state.mine.albums.filter((a) => a.id !== here);
  const row = (a, move) =>
    `<button type="button" role="menuitem" data-act="m-to" data-to="${esc(a.id)}"${move ? ` data-move="1"` : ""}>📁 ${esc(a.name)}</button>`;
  return `<div class="pm-pop" role="menu" aria-label="Albums">
    ${others.length ? `<span>${here ? "Copy to" : "Add to"}</span>${others.map((a) => row(a, false)).join("")}` : ""}
    ${here && others.length ? `<span>Move to</span>${others.map((a) => row(a, true)).join("")}` : ""}
    <button type="button" role="menuitem" class="pm-newrow" data-act="m-newalbum" data-with="sel">＋ New album with these…</button>
  </div>`;
}

function askHtml(state) {
  const { ask } = state;
  if (!ask) return "";
  const n = ask.ids?.length ?? 0;
  const field = (label, ph) =>
    `<label class="pm-asklab" for="pm-v">${label}</label><input class="field" id="pm-v" name="v" maxlength="${ask.kind === "caption" ? 140 : 40}" placeholder="${ph}" value="${esc(ask.value ?? "")}" autocomplete="off">`;
  const foot = (ok, cls = "go") => `${btn("m-cancel", "Cancel")}<button type="submit" class="btn ${cls}">${ok}</button>`;
  let body;
  if (ask.kind === "newalbum")
    body = `${field(n ? `New album for ${plural(n, "photo")}` : "New album", "Summer 2004, Grandma's garden…")}${foot("Create")}`;
  else if (ask.kind === "rename") body = `${field("Rename album", "Album name")}${foot("Rename")}`;
  else if (ask.kind === "caption") body = `${field("Caption", "What's happening here?")}${foot("Save")}`;
  else if (ask.kind === "delete")
    body = `<p class="pm-asktext">⚠️ Delete ${plural(n, "photo")} from this computer? They leave every album. This can't be undone.</p>${foot("Delete", "pm-danger")}`;
  else if (ask.kind === "delalbum")
    body = `<p class="pm-asktext">Delete the album <b>${esc(albumOf(state)?.name ?? "")}</b>? Its photos stay in All photos.</p>${foot("Delete album", "pm-danger")}`;
  return `<form class="pm-ask" data-form="ask" aria-label="${esc(ask.kind)}">${body}<p class="pm-err" role="alert"${ask.error ? "" : " hidden"}>${esc(ask.error ?? "")}</p></form>`;
}

function busyHtml(state) {
  const b = state.busy;
  if (!b) return "";
  return `<div class="pm-busy" role="status"><span>Adding photos… ${b.done} of ${b.total}</span><i><b style="transform:scaleX(${b.total ? b.done / b.total : 0})"></b></i></div>`;
}

/** Title, actions, the prompt and the progress bar. Repainted alone on selection changes. */
export function topHtml(state) {
  const album = albumOf(state);
  const list = state.list;
  const n = state.sel.size;
  let title;
  let sub;
  if (album) {
    title = `<span class="ph-big">📁</span> ${esc(album.name)}`;
    sub = `${plural(list.length, "photo")} · made ${esc(day(album.createdAt))}`;
  } else {
    title = `<span class="ph-big">🖼️</span> All photos`;
    sub = `${plural(list.length, "photo")} · kept in this browser, never uploaded${state.persist ? "" : ` · <b class="pm-warn">only until you close this tab</b>`}`;
  }
  let acts;
  if (n) {
    acts = `<span class="pm-count">${plural(n, "photo")} selected</span>
      <span class="pm-pophost">${btn("m-menu", "📁 Album ▾", "", ` aria-haspopup="menu" aria-expanded="${Boolean(state.menu)}"`)}${state.menu ? menuHtml(state) : ""}</span>
      ${album ? btn("m-unalbum", "Take out") : ""}
      ${n === 1 ? btn("m-caption", "✎ Caption") : ""}
      ${btn("m-open", "View")}
      ${btn("m-download", "⤓ Save")}
      ${btn("m-delete", "🗑 Delete", "pm-danger")}
      ${btn("m-clear", "Done", "", ` title="Clear the selection (Esc)"`)}`;
  } else {
    acts = `${list.length > 1 ? btn("m-slideshow", "▶ Slideshow") : ""}
      ${list.length > 1 ? btn("m-sort", state.sort === "new" ? "Newest first ↓" : "Oldest first ↑", "", ` title="Sort by date taken"`) : ""}
      ${album ? btn("m-rename", "Rename") + btn("m-delalbum", "Delete album") : ""}
      ${btn("m-add", "＋ Add photos", "go")}`;
  }
  return `<header class="ph-head pm-head${n ? " pm-selecting" : ""}"><div class="ph-title"><h2>${title}</h2><p>${sub}</p></div><div class="ph-acts">${acts}</div></header>${askHtml(state)}${busyHtml(state)}`;
}

// A div, not a <button>: Firefox will not drag buttons.
const tile = (p, on) =>
  `<div role="button" tabindex="0" class="pm-tile${on ? " on" : ""}" data-id="${esc(p.id)}" draggable="true" aria-pressed="${on}" title="${esc(`${p.name} · ${day(p.takenAt)}`)}"><span class="pm-frame"><img src="${esc(p.thumbUrl)}" alt="${esc(p.caption || p.name)}" loading="lazy" decoding="async" draggable="false"><i class="pm-tick" aria-hidden="true">✓</i></span><span class="pm-cap${p.caption ? "" : " none"}">${esc(p.caption || day(p.takenAt))}</span></div>`;

/** The grid, grouped by the month each photo was taken. */
export function gridHtml(state) {
  const { list, sel } = state;
  if (!list.length) {
    const album = albumOf(state);
    return `<div class="pm-empty"><div class="pm-dropart" aria-hidden="true">🖼️<i>📥</i></div>
      <b>${album ? "This album is empty" : "No photos yet"}</b>
      <p>${album ? "Drop photos here, or select some in All photos and use <b>📁 Album</b>." : "Drag photos from your computer into this window, or pick them."}</p>
      ${btn("m-add", "＋ Add photos", "go")}
      <small>Photos stay in this browser. Nothing is uploaded.</small></div>`;
  }
  const groups = [];
  for (const p of list) {
    const label = month(p.takenAt);
    const last = groups.at(-1);
    if (last?.label === label) last.photos.push(p);
    else groups.push({ label, photos: [p] });
  }
  return groups
    .map(
      (g) =>
        `<section class="ph-day pm-month"><h4>${esc(g.label)}<small>${plural(g.photos.length, "photo")}</small></h4><div class="pm-grid">${g.photos.map((p) => tile(p, sel.has(p.id))).join("")}</div></section>`
    )
    .join("");
}
