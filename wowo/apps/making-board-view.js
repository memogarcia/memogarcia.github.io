import { esc } from "../desk.js";
import { TINTS } from "../api/making-boards.js";
import { person } from "../api/people.js";
import { bubble } from "./making-util.js";

const KINDS = [
  ["sticky", "📝", "Note", "Write it right on the board"],
  ["photo", "📷", "Photo", "From your albums"],
  ["person", "🙂", "Friend", "Pin a friend's page"],
  ["ticket", "📅", "Plan", "A day with a time"],
  ["link", "🔗", "Link", "Something from outside wowo"],
  ["song", "🎵", "Song", "From your playlist"]
];
const FILTERS = [
  ["photo", "Photos"],
  ["sticky", "Notes"],
  ["person", "Friends"],
  ["ticket", "Plans"],
  ["link", "Links"],
  ["song", "Songs"]
];

const by = (p) => (p.by ? `<div class="src">PINNED BY ${esc(p.by.toUpperCase())}</div>` : "");
const BODY = {
  photo: (p) => `<div class="img" style="background:${esc(p.bg)}"></div><span>${esc(p.caption || "")}</span>`,
  sticky: (p) => `<span class="pin-text">${esc(p.text)}</span>${p.by ? `<span class="pin-by">${esc(p.by)}</span>` : ""}`,
  person: (p) =>
    `<div class="top">${bubble(person(p.screenName), "m")}<div><b>${esc(p.screenName)}</b><small>${esc(p.note)}</small></div></div>${by(p)}`,
  ticket: (p) =>
    `<span class="cal"><b>${esc(p.dow)}</b><span>${p.day}</span></span><b>${esc(p.title)}</b><br><small>${esc(p.detail)}</small>`,
  link: (p) =>
    `<div class="top"><span class="bi m c-graph">🔗</span><div><b>${esc(p.title)}</b><small>${esc(p.note)}</small></div></div>${by(p)}`,
  song: (p) =>
    `♫ <b>${esc(p.title)}</b> · ${esc(p.artist)}<div class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>`
};
const CLASS = { photo: "polaroid", sticky: "sticky", person: "card", ticket: "ticket", link: "card", song: "song" };
const OPEN = { photo: "Open photo", ticket: "Open plan", link: "Open link", song: "Play song" };

/** One pin's HTML. Photos are figures, like the mock. */
export function pinHtml(p, fresh = false, selectedId = null) {
  const tag = p.kind === "photo" ? "figure" : "div";
  const style = `--px:${p.x}px;--py:${p.y}px;--pw:${p.w}px;--r:${p.r}deg;--pinc:${esc(p.color)}${p.kind === "photo" ? ";margin:0" : ""}`;
  const label = p.kind === "person" ? `Open chat with ${p.screenName}` : OPEN[p.kind];
  const clickable = p.kind !== "sticky";
  const tint = p.kind === "sticky" && p.tint ? ` t-${esc(p.tint)}` : "";
  return `<${tag} class="pin ${CLASS[p.kind]}${tint}${fresh ? " drop" : ""}${selectedId === p.id ? " sel" : ""}" data-pin="${esc(p.id)}" data-kind="${p.kind}" style="${style}" tabindex="0"${clickable ? ` role="button" aria-label="${esc(label)}"` : ` aria-label="Note: ${esc(p.text)}"`}>${BODY[p.kind](p)}<button type="button" class="pin-x" aria-label="Remove pin" title="Remove pin">×</button></${tag}>`;
}

// ---------- pieces ----------
const li = (b, state) => {
  const others = b.members.filter((m) => m !== "june.bug" && m !== b.owner);
  const sub = b.members.length > 1 ? `with ${esc(others.concat(b.owner !== "june.bug" ? [b.owner] : []).join(", "))}` : "";
  return `<li class="${b.id === state.id ? "on c-sun" : ""}" data-board="${esc(b.id)}" role="button" tabindex="0"><span class="bd-ico">${esc(b.emoji)}</span><span class="bd-nm">${esc(b.name)}</span>${state.fresh.has(b.id) ? `<i class="bd-dot" title="A friend pinned something"></i>` : ""}<small>${b.count}</small></li>${sub && b.section === "mine" ? `<li class="with"><span class="who">${sub}</span></li>` : ""}`;
};
export const listHtml = (state) => {
  const mine = state.boards.filter((b) => b.section === "mine");
  const shared = state.boards.filter((b) => b.section === "shared");
  const form = state.naming
    ? `<li class="bd-new"><form data-form="board" aria-label="New board"><input class="field" name="board" maxlength="40" placeholder="Name your board" aria-label="New board name" autocomplete="off"></form></li>`
    : "";
  return `<h3>MY BOARDS <button type="button" class="bd-plus" data-act="newboard" aria-label="New board" title="New board">＋</button></h3><ul>${form}${mine.map((b) => li(b, state)).join("")}</ul>${shared.length ? `<h3 style="margin-top:14px">SHARED WITH ME</h3><ul>${shared.map((b) => li(b, state)).join("")}</ul>` : ""}`;
};

const faces = (board) => board.members.slice(0, 4).map((m) => bubble(person(m))).join("");
const kindCount = (pins) => {
  const n = {};
  for (const p of pins) n[p.kind] = (n[p.kind] ?? 0) + 1;
  return n;
};

function menuHtml(m) {
  if (!m) return "";
  const head = (title) => `<div class="bd-mh"><button type="button" class="ph-link" data-act="menuback">‹ Back</button><b>${esc(title)}</b></div>`;
  if (m.step === "kinds")
    return `<div class="bd-menu" role="menu" aria-label="Add to board">${KINDS.map(([k, icon, name, sub]) => `<button type="button" role="menuitem" class="bd-kind" data-kind-add="${k}"><span>${icon}</span><b>${name}</b><small>${sub}</small></button>`).join("")}</div>`;
  if (m.step === "invite")
    return `<div class="bd-menu narrow" role="menu" aria-label="Invite a friend"><div class="bd-mh"><b>Who can add pins?</b></div>${
      m.items.length
        ? m.items.map((f) => `<button type="button" role="menuitem" class="bd-row" data-invite="${esc(f.screenName)}">${bubble(f)}<span>${esc(f.screenName)}</span></button>`).join("")
        : `<p class="bd-none">Everyone you know is already here.</p>`
    }</div>`;
  if (m.step === "photo")
    return `<div class="bd-menu wide">${head("Pin a photo")}<div class="bd-photos">${m.items.map((p) => `<button type="button" class="bd-pick" data-photo="${esc(p.id)}" aria-label="${esc(p.caption || "Photo")}" style="background:${esc(p.art)}"></button>`).join("")}</div></div>`;
  if (m.step === "person")
    return `<div class="bd-menu narrow">${head("Pin a friend")}${m.items.map((f) => `<button type="button" class="bd-row" data-friend="${esc(f.screenName)}">${bubble(f)}<span>${esc(f.screenName)}</span></button>`).join("")}</div>`;
  if (m.step === "plan")
    return `<div class="bd-menu narrow">${head("Pin a plan")}${m.items.length ? m.items.map((p) => `<button type="button" class="bd-row" data-plan="${esc(p.id)}"><span class="bi">${esc(p.emoji)}</span><span>${esc(p.title)}<small>${esc(p.dow)} ${p.day} · ${esc(p.time)}</small></span></button>`).join("") : `<p class="bd-none">No plans yet.</p>`}</div>`;
  if (m.step === "song")
    return `<div class="bd-menu narrow">${head("Pin a song")}${m.items.map((t) => `<button type="button" class="bd-row" data-song="${esc(t.id)}"><span class="bi">🎵</span><span>${esc(t.title)}<small>${esc(t.artist)}</small></span></button>`).join("")}</div>`;
  if (m.step === "link")
    return `<form class="bd-menu narrow" data-form="link">${head("Pin a link")}<input class="field" name="title" maxlength="60" placeholder="What is it? (a trail map, a recipe…)" aria-label="Link title" autocomplete="off"><button type="submit" class="btn go">Pin link</button></form>`;
  return "";
}

export function barHtml(board, { filter, menu }) {
  const counts = kindCount(board.pins);
  const present = FILTERS.filter(([k]) => counts[k]);
  const chips = present.length > 1
    ? `<div class="bd-filters" role="group" aria-label="Show"><button type="button" class="ph-tab${filter === "all" ? " on" : ""}" data-filter="all" aria-pressed="${filter === "all"}">All ${board.pins.length}</button>${present.map(([k, label]) => `<button type="button" class="ph-tab${filter === k ? " on" : ""}" data-filter="${k}" aria-pressed="${filter === k}">${label} ${counts[k]}</button>`).join("")}</div>`
    : "";
  const others = board.members.filter((m) => m !== "june.bug");
  return `<div class="bd-row1"><div class="bd-id"><span class="bd-emoji">${esc(board.emoji)}</span><div><h2 class="bd-name" tabindex="0" title="Double-click to rename">${esc(board.name)}</h2><p class="bd-sub"><span class="bd-faces">${faces(board)}</span>${others.length ? `with ${esc(others.slice(0, 3).join(", "))}${others.length > 3 ? ` +${others.length - 3}` : ""}` : "Only you"} · ${board.pins.length} ${board.pins.length === 1 ? "pin" : "pins"}</p></div></div>
    <div class="bd-acts"><button type="button" class="btn" data-act="tidy"${board.pins.length < 2 ? " disabled" : ""}>Tidy up</button><span class="bd-host"><button type="button" class="btn" data-act="invite" aria-haspopup="menu">Invite</button>${menu?.step === "invite" ? menuHtml(menu) : ""}</span><span class="bd-host"><button type="button" class="btn go" data-act="add" aria-haspopup="menu">＋ Add</button>${menu && menu.step !== "invite" ? menuHtml(menu) : ""}</span></div></div>${chips}`;
}

export const corkHtml = (board, selectedId) =>
  `${board.pins.map((p) => pinHtml(p, false, selectedId)).join("")}<div class="bd-empty"${board.pins.length ? " hidden" : ""}><span aria-hidden="true">📌</span><b>Nothing pinned yet</b><p>Add a note, a photo, a friend or a plan. Pins stay where you drop them.</p><button type="button" class="btn go" data-act="add">＋ Add a pin</button></div>`;

export function selectionHtml(p) {
  const sticky = p.kind === "sticky";
  return `${sticky ? TINTS.map((t) => `<button type="button" class="sw t-${t}${(p.tint ?? "yellow") === t ? " on" : ""}" data-tint="${t}" aria-label="${t[0].toUpperCase() + t.slice(1)} note" aria-pressed="${(p.tint ?? "yellow") === t}"></button>`).join("") + `<button type="button" class="pb" data-act="edit">✎ Edit</button>` : `<button type="button" class="pb" data-act="open">↗ ${{ photo: "Open", person: "Chat", ticket: "Open", link: "Open", song: "Play" }[p.kind]}</button>`}<button type="button" class="pb danger" data-act="remove">🗑 Remove</button>`;
}
