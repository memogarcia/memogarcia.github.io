// HTML for the Boards window: the board list, the toolbar and its popovers,
// pins, the pin bar and the "Open shared board" prompt.
import { esc } from "../desk.js";
import { ME } from "../api/mock.js";
import { TINTS, PIN_COLORS } from "../api/making-boards.js";
import { person } from "../api/people.js";
import { bubble } from "./making-util.js";

export const NOTE = "Boards stay on this computer. Share sends the whole board inside the link.";

const KINDS = [
  ["sticky", "📝", "Note", "Write it right on the board"],
  ["photo", "📷", "Photo", "From your computer or albums"],
  ["image", "🖼️", "Image link", "A picture already on the web"],
  ["link", "🔗", "Link", "Any web address"],
  ["person", "🙂", "Friend", "Pin a friend's page"],
  ["ticket", "📅", "Plan", "A day with a time"],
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
/** The fields the Edit popover shows, per kind. */
export const EDIT = {
  photo: [["caption", "Caption"], ["src", "Image address (https://…)"]],
  link: [["title", "Title"], ["url", "Address (https://…)"], ["note", "Note"]],
  person: [["note", "Note"]],
  ticket: [["title", "What"], ["detail", "When and where"]],
  song: [["title", "Song"], ["artist", "Artist"]]
};

const mine = (by) => !by || by === ME.screenName;
const by = (p) => (mine(p.by) ? "" : `<div class="src">PINNED BY ${esc(p.by.toUpperCase())}</div>`);
const host = (url) => {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return "";
  }
};
const picture = (p) => (p.src ? `center/cover no-repeat url(${p.src}),#ddd` : p.bg);
const BODY = {
  photo: (p) => `<div class="img" style="background:${esc(picture(p))}"></div><span>${esc(p.caption || "")}</span>`,
  sticky: (p) => `<span class="pin-text">${esc(p.text)}</span>${mine(p.by) ? "" : `<span class="pin-by">${esc(p.by)}</span>`}`,
  person: (p) =>
    `<div class="top">${bubble(person(p.screenName), "m")}<div><b>${esc(p.screenName)}</b><small>${esc(p.note)}</small></div></div>${by(p)}`,
  ticket: (p) =>
    `<span class="cal"><b>${esc(p.dow)}</b><span>${p.day}</span></span><b>${esc(p.title)}</b><br><small>${esc(p.detail)}</small>`,
  link: (p) =>
    `<div class="top"><span class="bi m c-graph">🔗</span><div><b>${esc(p.title)}</b><small>${esc(p.note || host(p.url) || "a link")}</small></div></div>${by(p)}`,
  song: (p) =>
    `♫ <b>${esc(p.title)}</b> · ${esc(p.artist)}<div class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>`
};
const CLASS = { photo: "polaroid", sticky: "sticky", person: "card", ticket: "ticket", link: "card", song: "song" };
const OPEN = { photo: "Photo", ticket: "Plan", link: "Link", song: "Song" };

/** One pin's HTML. Photos are figures, like the mock. */
export function pinHtml(p, fresh = false, selectedId = null) {
  const tag = p.kind === "photo" ? "figure" : "div";
  const style = `--px:${p.x}px;--py:${p.y}px;--pw:${p.w}px;--r:${p.r}deg;--pinc:${esc(p.color)}${p.kind === "photo" ? ";margin:0" : ""}`;
  const label = p.kind === "sticky" ? `Note: ${p.text}` : p.kind === "person" ? `Friend: ${p.screenName}` : `${OPEN[p.kind]}: ${p.title || p.caption || ""}`;
  const tint = p.kind === "sticky" && p.tint ? ` t-${esc(p.tint)}` : "";
  return `<${tag} class="pin ${CLASS[p.kind]}${tint}${fresh ? " drop" : ""}${selectedId === p.id ? " sel" : ""}" data-pin="${esc(p.id)}" data-kind="${p.kind}" style="${style}" tabindex="0" aria-label="${esc(label)}">${BODY[p.kind](p)}<button type="button" class="pin-x" aria-label="Remove pin" title="Remove pin">×</button></${tag}>`;
}

// ---------- the board list ----------
const li = (b, state) =>
  `<li class="${b.id === state.id ? "on c-sun" : ""}" data-board="${esc(b.id)}" role="button" tabindex="0"><span class="bd-ico">${esc(b.emoji)}</span><span class="bd-nm">${esc(b.name)}</span><small>${b.count}</small></li>${
    b.from ? `<li class="with"><span class="who"><span class="bd-badge">from link</span> ${esc(b.from.by)}</span></li>` : ""
  }`;
export const listHtml = (state, kept) => {
  const own = state.boards.filter((b) => b.section === "mine");
  const linked = state.boards.filter((b) => b.section === "link");
  const form = state.naming
    ? `<li class="bd-new"><form data-form="board" aria-label="New board"><input class="field" name="board" maxlength="40" placeholder="Name your board" aria-label="New board name" autocomplete="off"></form></li>`
    : "";
  const warn = kept === "memory" ? `<b>This browser is not saving them</b>, so export before you leave.` : "";
  return `<h3>MY BOARDS <button type="button" class="bd-plus" data-act="newboard" aria-label="New board" title="New board">＋</button></h3><ul>${form}${own.map((b) => li(b, state)).join("")}</ul>${
    linked.length ? `<h3 style="margin-top:14px">FROM LINKS</h3><ul>${linked.map((b) => li(b, state)).join("")}</ul>` : ""
  }<div class="bd-foot"><p class="bd-note">${esc(NOTE)} ${warn}</p><div class="bd-io"><button type="button" class="btn" data-act="export" title="Save every board to a .json file">Export</button><button type="button" class="btn" data-act="import" title="Bring boards back from a .json file">Import</button></div></div>`;
};

// ---------- the toolbar ----------
const kindCount = (pins) => {
  const n = {};
  for (const p of pins) n[p.kind] = (n[p.kind] ?? 0) + 1;
  return n;
};
const field = (name, label, value = "", type = "text") =>
  `<input class="field" name="${name}" type="${type}" placeholder="${esc(label)}" aria-label="${esc(label)}" value="${esc(String(value ?? ""))}" autocomplete="off" maxlength="${name === "url" || name === "src" ? 2000 : 120}">`;
const head = (title, back = true) =>
  `<div class="bd-mh">${back ? `<button type="button" class="ph-link" data-act="menuback">‹ Back</button>` : ""}<b>${esc(title)}</b></div>`;

function menuHtml(m, board) {
  if (!m) return "";
  if (m.step === "kinds")
    return `<div class="bd-menu" role="menu" aria-label="Add to board">${KINDS.map(([k, icon, name, sub]) => `<button type="button" role="menuitem" class="bd-kind" data-kind-add="${k}"><span>${icon}</span><b>${name}</b><small>${sub}</small></button>`).join("")}</div>`;
  if (m.step === "photo")
    return `<div class="bd-menu wide">${head("Pin a photo")}<button type="button" class="btn go bd-file" data-act="photofile">Choose from this computer…</button><small class="bd-hint">It is shrunk and kept on this computer. Share links carry only a tiny copy.</small>${
      m.items.length ? `<div class="bd-photos">${m.items.map((p) => `<button type="button" class="bd-pick" data-photo="${esc(p.id)}" aria-label="${esc(p.caption || "Photo")}" style="background:${esc(p.art)}"></button>`).join("")}</div>` : ""
    }</div>`;
  if (m.step === "image")
    return `<form class="bd-menu narrow" data-form="image">${head("Pin an image link")}${field("src", "Image address (https://…)", "", "url")}${field("caption", "Caption (optional)")}<button type="submit" class="btn go">Pin image</button></form>`;
  if (m.step === "link")
    return `<form class="bd-menu narrow" data-form="link">${head("Pin a link")}${field("url", "Address (https://…)", "", "url")}${field("title", "What is it? (a trail map, a recipe…)")}<button type="submit" class="btn go">Pin link</button></form>`;
  if (m.step === "person")
    return `<div class="bd-menu narrow">${head("Pin a friend")}${m.items.length ? m.items.map((f) => `<button type="button" class="bd-row" data-friend="${esc(f.screenName)}">${bubble(f)}<span>${esc(f.screenName)}</span></button>`).join("") : `<p class="bd-none">No one is here right now.</p>`}</div>`;
  if (m.step === "plan")
    return `<div class="bd-menu narrow">${head("Pin a plan")}${m.items.length ? m.items.map((p) => `<button type="button" class="bd-row" data-plan="${esc(p.id)}"><span class="bi">${esc(p.emoji)}</span><span>${esc(p.title)}<small>${esc(p.dow)} ${p.day} · ${esc(p.time)}</small></span></button>`).join("") : `<p class="bd-none">No plans yet.</p>`}</div>`;
  if (m.step === "song")
    return `<div class="bd-menu narrow">${head("Pin a song")}${m.items.length ? m.items.map((t) => `<button type="button" class="bd-row" data-song="${esc(t.id)}"><span class="bi">🎵</span><span>${esc(t.title)}<small>${esc(t.artist)}</small></span></button>`).join("") : `<p class="bd-none">Your playlist is empty.</p>`}</div>`;
  if (m.step === "edit") {
    const p = board.pins.find((x) => x.id === m.id);
    if (!p) return "";
    const rows = EDIT[p.kind].filter(([k]) => !(k === "src" && p.src?.startsWith("data:")));
    return `<form class="bd-menu narrow" data-form="edit">${head("Edit pin", false)}${rows.map(([k, label]) => field(k, label, p[k])).join("")}<button type="submit" class="btn go">Save</button></form>`;
  }
  if (m.step === "share") {
    if (!m.url) return `<div class="bd-menu narrow">${head("Share", false)}<p class="bd-none">Packing the board into a link…</p></div>`;
    return `<div class="bd-menu narrow bd-share">${head("Share this board", false)}<input class="field" readonly value="${esc(m.url)}" aria-label="Board link"><button type="button" class="btn go" data-act="copylink">Copy link</button><small class="bd-hint">The whole board is inside this link (${esc(m.size)}). Nothing goes to our server. Anyone with the link can open a copy, change it, and send you their link back to merge.</small>${m.notes.map((n) => `<small class="bd-warn">${esc(n)}</small>`).join("")}</div>`;
  }
  return "";
}

export function barHtml(board, { filter, menu }) {
  const counts = kindCount(board.pins);
  const present = FILTERS.filter(([k]) => counts[k]);
  const chips = present.length > 1
    ? `<div class="bd-filters" role="group" aria-label="Show"><button type="button" class="ph-tab${filter === "all" ? " on" : ""}" data-filter="all" aria-pressed="${filter === "all"}">All ${board.pins.length}</button>${present.map(([k, label]) => `<button type="button" class="ph-tab${filter === k ? " on" : ""}" data-filter="${k}" aria-pressed="${filter === k}">${label} ${counts[k]}</button>`).join("")}</div>`
    : "";
  const where = board.from ? `<span class="bd-badge">from link</span> shared by ${esc(board.from.by)}` : "On this computer";
  const n = `${board.pins.length} ${board.pins.length === 1 ? "pin" : "pins"}`;
  const pop = (step) => (menu && (step === "share" ? menu.step === "share" : menu.step !== "share") ? menuHtml(menu, board) : "");
  return `<div class="bd-row1"><div class="bd-id"><span class="bd-emoji">${esc(board.emoji)}</span><div><h2 class="bd-name" tabindex="0" title="Double-click to rename">${esc(board.name)}</h2><p class="bd-sub">${where} · ${n} · <button type="button" class="ph-link" data-act="rename">Rename</button> · <button type="button" class="ph-link" data-act="delboard">Delete board</button></p></div></div>
    <div class="bd-acts"><button type="button" class="btn" data-act="tidy"${board.pins.length < 2 ? " disabled" : ""}>Tidy up</button><span class="bd-host"><button type="button" class="btn" data-act="share" aria-haspopup="dialog">Share</button>${pop("share")}</span><span class="bd-host"><button type="button" class="btn go" data-act="add" aria-haspopup="menu">＋ Add</button>${pop("add")}</span></div></div>${chips}`;
}

export const corkHtml = (board, selectedId) =>
  `${board.pins.map((p) => pinHtml(p, false, selectedId)).join("")}<div class="bd-empty"${board.pins.length ? " hidden" : ""}><span aria-hidden="true">📌</span><b>Nothing pinned yet</b><p>Add a note, a link, a photo or a picture from the web. Pins stay where you drop them.</p><button type="button" class="btn go" data-act="add">＋ Add a pin</button></div>`;

export const noBoardHtml = () =>
  `<div class="bd-empty"><span aria-hidden="true">📌</span><b>No boards yet</b><p>${esc(NOTE)}</p><button type="button" class="btn go" data-act="newboard">＋ New board</button></div>`;

const colorName = (hex) => Object.keys(PIN_COLORS).find((k) => PIN_COLORS[k] === hex);
export function selectionHtml(p) {
  const sw = p.kind === "sticky"
    ? TINTS.map((t) => `<button type="button" class="sw t-${t}${(p.tint ?? "yellow") === t ? " on" : ""}" data-tint="${t}" aria-label="${t[0].toUpperCase() + t.slice(1)} note" aria-pressed="${(p.tint ?? "yellow") === t}"></button>`).join("")
    : Object.entries(PIN_COLORS).map(([k, hex]) => `<button type="button" class="sw${colorName(p.color) === k ? " on" : ""}" style="--note:${hex}" data-color="${k}" aria-label="${k[0].toUpperCase() + k.slice(1)} pin" aria-pressed="${colorName(p.color) === k}"></button>`).join("");
  const opens = { photo: "Open", person: "Chat", ticket: "Open", link: "Open", song: "Play" }[p.kind];
  return `${sw}<button type="button" class="pb" data-act="edit">✎ Edit</button>${opens ? `<button type="button" class="pb" data-act="open">↗ ${opens}</button>` : ""}<button type="button" class="pb danger" data-act="remove">🗑 Remove</button>`;
}

// ---------- the "Open shared board" prompt ----------
export function promptHtml(pr) {
  if (pr.error) return `<div class="bd-import" role="alertdialog" aria-label="Shared board"><b>That board link did not open</b><p>${esc(pr.error)}</p><div class="bd-io"><button type="button" class="btn" data-act="imp-cancel">OK</button></div></div>`;
  const b = pr.board;
  const kinds = kindCount(b.pins);
  const what = Object.entries(kinds).map(([k, n]) => `${n} ${(FILTERS.find(([x]) => x === k)?.[1] ?? k).toLowerCase()}`).join(", ") || "no pins yet";
  return `<div class="bd-import" role="alertdialog" aria-label="Open shared board"><span class="bd-emoji">${esc(b.emoji)}</span><b>Open shared board?</b><p><b>${esc(pr.by)}</b> sent you <b>${esc(b.name)}</b>: ${esc(what)}.</p><p class="bd-hint">It came inside the link. Opening saves a copy on this computer; you can change it and share your own link back.${
    pr.match ? ` You already have <b>${esc(pr.match.name)}</b>: merge keeps both sets of pins, and the newest change to each pin wins.` : ""
  }</p><div class="bd-io">${pr.match ? `<button type="button" class="btn go" data-act="imp-merge">Merge into my copy</button><button type="button" class="btn" data-act="imp-copy">Keep as a new copy</button>` : `<button type="button" class="btn go" data-act="imp-copy">Open a copy</button>`}<button type="button" class="btn" data-act="imp-cancel">Not now</button></div></div>`;
}
