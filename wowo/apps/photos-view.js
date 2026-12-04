import { esc } from "../desk.js";

export const EMOJI = ["📷", "🌅", "🧗", "🛹", "🎂", "🥟", "🌲", "🎞️", "🏖️", "🎧"];

// ---------- words ----------
export const dayLabel = (iso) => {
  const d = new Date(iso);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return d.toLocaleDateString("en-US", { weekday: "long" });
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
};
const ago = (iso) => {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 2) return "just now";
  if (min < 60) return `${min} minutes ago`;
  if (min < 60 * 36) return `${Math.round(min / 60)} hours ago`;
  return `${Math.round(min / 1440)} days ago`;
};
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const names = (members) => {
  const others = members.filter((m) => m.screenName !== "june.bug").map((m) => m.screenName);
  return others.length > 2 ? `${others.slice(0, 2).join(", ")} +${others.length - 2}` : others.join(", ") || "only you";
};
const face = (p, extra = "") => `<span class="bi ${extra} ${p.color}" title="${esc(p.screenName)}">${esc(p.emoji)}</span>`;

// ---------- pieces ----------
const nav = (key, icon, label, count, on = false, dot = false) =>
  `<button type="button" class="ph-nav${on ? " on" : ""}" data-nav="${esc(key)}"${on ? ` aria-current="page"` : ""}><span class="ph-ico">${icon}</span><span class="ph-lbl">${esc(label)}</span>${dot ? `<i class="ph-dot" title="New photos"></i>` : ""}${count == null ? "" : `<small>${count}</small>`}</button>`;

export function sideHtml(state) {
  const { view, summary, albums, rolls } = state;
  const lib = (filter, icon, label, count, dot) =>
    nav(`lib:${filter}`, icon, label, count, view.kind === "library" && view.filter === filter, dot);
  return `
    <h3>LIBRARY</h3>
    ${lib("all", "🖼️", "All photos", summary?.all)}
    ${nav("albums", "📚", "Albums", summary?.albums, view.kind === "albums")}
    ${lib("favorites", "❤️", "Favorites", summary?.favorites)}
    ${lib("new", "✨", "New", summary?.newCount, false)}
    <h3>ALBUMS <button type="button" class="ph-plus" data-act="newalbum" aria-label="New album" title="New album">＋</button></h3>
    ${albums.map((a) => nav(`album:${a.id}`, a.emoji, a.name, a.count, view.kind === "album" && view.id === a.id, a.newCount > 0)).join("")}
    <h3>FRIENDS' ROLLS</h3>
    ${rolls.map((r) => nav(`roll:${r.id}`, r.with.emoji, r.id, r.count, view.kind === "roll" && view.id === r.id, r.newCount > 0)).join("")}`;
}

const tile = (p, { album, pick } = {}) => {
  const on = pick?.chosen.has(p.id);
  const label = `${p.caption || "Photo"}${p.isNew ? ", new" : ""}`;
  return `<button type="button" class="ph-tile${p.isNew ? " new" : ""}${on ? " picked" : ""}" data-id="${esc(p.id)}"${album ? ` data-album="${esc(album)}"` : ""} aria-label="${esc(label)}"${pick ? ` aria-pressed="${Boolean(on)}"` : ""}><span class="ph-art" style="background:${esc(p.art)}"></span>${p.caption ? `<span class="ph-cap">${esc(p.caption)}</span>` : ""}${p.liked && !pick ? `<i class="ph-heart" aria-hidden="true">♥</i>` : ""}${p.isNew && !pick ? `<i class="ph-newdot" aria-hidden="true"></i>` : ""}${pick ? `<i class="ph-check" aria-hidden="true">${on ? "✓" : ""}</i>` : ""}</button>`;
};

/** Photos grouped by day, newest day first. */
function grid(list, opts) {
  if (!list.length) return "";
  const groups = [];
  for (const p of list) {
    const label = dayLabel(p.takenAt);
    const last = groups.at(-1);
    if (last?.label === label) last.photos.push(p);
    else groups.push({ label, photos: [p] });
  }
  return groups
    .map(
      (g) =>
        `<section class="ph-day"><h4>${esc(g.label)}<small>${plural(g.photos.length, "photo")}</small></h4><div class="ph-grid">${g.photos.map((p) => tile(p, opts)).join("")}</div></section>`
    )
    .join("");
}

const stack = (cover) =>
  `<span class="ph-stack" aria-hidden="true">${[...cover].reverse().map((art, i, all) => `<i class="n${all.length - 1 - i}" style="background:${esc(art)}"></i>`).join("")}</span>`;

function albumCard(a) {
  return `<button type="button" class="ph-album" data-nav="album:${esc(a.id)}">${stack(a.cover)}<b>${a.emoji} ${esc(a.name)}</b><small>with ${esc(names(a.members))}</small><small>${plural(a.count, "photo")} · ${esc(ago(a.updatedAt))}</small>${a.newCount ? `<span class="ph-badge">${a.newCount} new</span>` : ""}</button>`;
}

const head = (title, sub, actions = "") =>
  `<header class="ph-head"><div class="ph-title"><h2>${title}</h2><p>${sub}</p></div><div class="ph-acts">${actions}</div></header>`;
const btn = (act, text, cls = "", off = false) => `<button type="button" class="btn ${cls}" data-act="${act}"${off ? " disabled" : ""}>${text}</button>`;

function uploadNote(state) {
  return state.uploading
    ? `<span class="ph-up" role="status">Uploading… ${state.uploading}%<b style="transform:scaleX(${state.uploading / 100})"></b></span>`
    : "";
}

function empty(title, text) {
  return `<div class="ph-empty"><span aria-hidden="true">🖼️</span><b>${esc(title)}</b><p>${esc(text)}</p></div>`;
}

function formHtml(state) {
  const f = state.form;
  const friends = state.friends ?? [];
  return `<form class="ph-form" data-form="album" aria-label="New album">
    <h2>New album</h2>
    <label class="ph-lab" for="ph-name">Name</label>
    <input class="field" id="ph-name" name="name" maxlength="40" placeholder="Climbing trip, Grandpa's garden…" value="${esc(f.name)}" autocomplete="off">
    <span class="ph-lab">Icon</span>
    <div class="ph-emoji" role="radiogroup" aria-label="Icon">${EMOJI.map((e) => `<button type="button" role="radio" aria-checked="${e === f.emoji}" class="${e === f.emoji ? "on" : ""}" data-emoji="${e}">${e}</button>`).join("")}</div>
    <span class="ph-lab">Share with <small>friends who can add photos</small></span>
    <div class="ph-who">${friends.map((p) => `<button type="button" class="ph-tab${f.members.has(p.screenName) ? " on" : ""}" data-member="${esc(p.screenName)}" aria-pressed="${f.members.has(p.screenName)}">${f.members.has(p.screenName) ? "✓ " : ""}${esc(p.emoji)} ${esc(p.screenName)}</button>`).join("")}</div>
    ${f.photoIds.length ? `<p class="ph-note">${plural(f.photoIds.length, "photo")} will go in first.</p>` : ""}
    <div class="ph-formfoot"><button type="button" class="btn" data-act="cancelform">Cancel</button><button type="submit" class="btn go">Create album</button></div>
    <p class="ph-err" role="alert" hidden></p>
  </form>`;
}

function pickHtml(state) {
  const { pick } = state;
  const n = pick.chosen.size;
  return `${head(
    esc(pick.intro ? `Pick photos for ${pick.albumName}` : `Add photos to ${pick.albumName}`),
    pick.list.length ? "Tap photos to choose them. Nothing is copied: albums share the same photo." : "Every photo you can see is already in this album.",
    `${btn("cancelpick", pick.intro ? "Skip" : "Cancel")}${btn("donepick", n ? `Add ${plural(n, "photo")}` : "Add photos", "go", !n)}`
  )}<div class="ph-scroll">${grid(pick.list, { pick })}${pick.list.length ? "" : empty("Nothing left to add", "Photos from your rolls and other albums show up here.")}</div>`;
}

export function mainHtml(state) {
  const { view, data, error } = state;
  if (state.pick) return pickHtml(state);
  if (state.form) return `<div class="ph-scroll ph-center">${formHtml(state)}</div>`;
  if (error)
    return `<div class="ph-scroll ph-center"><p class="ph-err">${esc(error)} <button type="button" class="ph-link" data-act="reload">Try again</button></p></div>`;
  if (!data) return `<div class="ph-scroll"><div class="ph-skel" aria-label="Loading"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>`;
  if (view.kind === "albums") {
    return `${head("Albums", `${plural(state.albums.length, "album")}, shared with the friends in them`, btn("newalbum", "＋ New album", "go"))}
      <div class="ph-scroll"><div class="ph-albums">${state.albums.map(albumCard).join("")}<button type="button" class="ph-album ph-addcard" data-act="newalbum"><span class="ph-addico">＋</span><b>New album</b><small>Pick friends, then photos</small></button></div></div>`;
  }
  if (view.kind === "library") {
    const text = { all: "Everything from your rolls and albums, newest first.", favorites: "Photos you liked. Only you see this.", new: "Photos your friends added since you last looked." }[view.filter];
    const none = { all: ["No photos yet", "Photos your friends share show up here."], favorites: ["No favorites yet", "Open a photo and tap Like."], new: ["You are all caught up", "New photos from friends will appear here."] }[view.filter];
    return `${head(esc(data.title), `${plural(data.count, "photo")} · ${text}`, data.photos.length ? btn("slideshow", "▶ Slideshow") : "")}
      <div class="ph-scroll">${grid(data.photos) || empty(...none)}</div>`;
  }
  if (view.kind === "album") {
    const a = data;
    const faces = a.members.map((m) => face(m, "s")).join("");
    const invitable = (state.friends ?? []).filter((f) => !a.members.some((m) => m.screenName === f.screenName));
    return `${head(
      `<span class="ph-big">${a.emoji}</span> ${esc(a.name)}`,
      `<span class="ph-faces">${faces}</span><span>with ${esc(names(a.members))} · ${plural(a.count, "photo")}</span>${a.newCount ? `<b class="ph-newpill">${a.newCount} new</b>` : ""}`,
      `${uploadNote(state)}${btn("slideshow", "▶ Slideshow")}${btn("addphotos", "＋ Add photos")}<span class="ph-pophost">${btn("invite", "Invite")}${
        state.menu
          ? `<div class="ph-pop" role="menu" aria-label="Invite a friend">${invitable.length ? invitable.map((f) => `<button type="button" role="menuitem" data-invite="${esc(f.screenName)}">${esc(f.emoji)} ${esc(f.screenName)}</button>`).join("") : `<span>Everyone you know is already in.</span>`}</div>`
          : ""
      }</span>${btn("upload", "From phone", "", Boolean(state.uploading))}`
    )}
    <div class="ph-scroll">${grid(a.photos, { album: a.id }) || empty("An empty album", "Use Add photos or From phone to start it.")}</div>`;
  }
  // a friend's roll
  const r = data;
  return `${head(`${esc(r.with.emoji)} Roll with ${esc(r.with.screenName)}`, `<span>${plural(r.count, "photo")} · just the two of you</span>${r.newCount ? `<b class="ph-newpill">${r.newCount} new</b>` : ""}`, `${uploadNote(state)}${r.photos.length ? btn("slideshow", "▶ Slideshow") : ""}${btn("upload", "From phone", "", Boolean(state.uploading))}`)}
    <div class="ph-scroll">${grid([...r.photos].reverse(), { album: null }) || empty(`No photos with ${r.with.screenName} yet`, "Add one from your phone.")}</div>`;
}
