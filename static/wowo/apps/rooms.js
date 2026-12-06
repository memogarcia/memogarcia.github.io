// Chat rooms and the Rooms list. Find people and Add friend: ./rooms-directory.js
import { register } from "./registry.js";
import {
  $,
  $$,
  desk,
  menu,
  winBy,
  open,
  close,
  isOpen,
  toast,
  esc,
  chime,
  wire,
  home_pos,
  DOOR_OPEN,
  DOOR_SHUT,
  BLIP,
  renderTasks
} from "../desk.js";
import { im } from "../talk.js";
import { showPage } from "./pages.js";
import { ME, person, listFriends } from "../api/people.js";
import { on } from "../api/mock.js";
import * as api from "../api/rooms.js";
import "./rooms-directory.js";

const ROOM = "Chat room: film photo ring";
const DEFAULT_ROOM = "lobby";
let cur = null; // { room, members, typing:Set }
let want = null;
let token = 0;
let offs = [];
let listOff = () => {};

const roomWin = () => winBy(ROOM);
const listWin = () => winBy("Rooms");
const label = (el) => el.textContent.trim();
const message = (e) => (e?.message ? e.message : "Something went wrong.");

/** Opens a chat room by id and joins it. Other apps call this (ring links, invites). */
export function openRoom(roomId) {
  const win = roomWin();
  if (!win) return;
  if (isOpen(win)) {
    open(win);
    return cur?.room.id === roomId ? undefined : enter(roomId);
  }
  want = roomId;
  open(win);
}

// ---------- the log ----------
const nameHtml = (name) =>
  `<span class="n ${person(name).color}">${esc(name)}:</span>`;
function lineHtml(m) {
  if (m.kind === "say") {
    let t = esc(m.text);
    if (m.fmt?.b) t = `<b>${t}</b>`;
    if (m.fmt?.i) t = `<i>${t}</i>`;
    if (m.fmt?.u) t = `<u>${t}</u>`;
    return `<p>${nameHtml(m.from)} ${t}</p>`;
  }
  if (m.kind === "door") {
    const verb = m.dir === "in" ? "came in" : "left";
    const away = m.dir === "out" && m.away ? ` · ${esc(m.away)}` : "";
    return `<p class="sys"><svg class="px"><use href="#px-door-${m.dir === "in" ? "open" : "shut"}"/></svg><b>${esc(m.who)}</b> ${verb}${away}</p>`;
  }
  if (m.kind === "photo") {
    const n = m.photos.length;
    const spans = m.photos
      .map(
        (p) =>
          `<span data-id="${esc(p.id)}" data-css="${esc(p.css)}" style="background:${esc(p.css)}"></span>`
      )
      .join("");
    const who = m.from === ME.screenName ? "You" : esc(m.from);
    return `<div class="shared"><div class="ph-strip">${spans}</div><small>${who} shared ${n} photo${n === 1 ? "" : "s"}</small></div>`;
  }
  return `<p class="sys">${esc(m.text)}</p>`;
}
const typingEl = (win) => $(".log .typing", win);
function addLine(win, html) {
  const log = $(".log", win);
  const t = typingEl(win);
  t.insertAdjacentHTML("beforebegin", html);
  log.scrollTop = log.scrollHeight;
}
function showTyping(win) {
  const names = cur ? [...cur.typing] : [];
  const t = typingEl(win);
  t.hidden = !names.length;
  t.textContent =
    names.length === 1
      ? `${names[0]} is typing…`
      : names.length
        ? `${names.slice(0, 2).join(" and ")} are typing…`
        : "";
}

// ---------- members ----------
function renderMembers(win) {
  const rows = (list) =>
    list
      .map((m) => {
        const away = m.state === "away";
        const note = away ? `<svg class="px"><use href="#px-note"/></svg>` : "";
        const say = away ? m.away : m.note;
        return `<div class="row${m.friend || m.me ? " on" : ""}${away ? " awayish" : ""}" data-who="${esc(m.screenName)}" tabindex="0"><span class="bi ${m.color}">${m.emoji}</span><div class="txt"><span class="who">${esc(m.screenName)} ${note}</span>${say ? `<span class="say">${esc(say)}</span>` : ""}</div>${m.host ? `<span class="host">HOST</span>` : ""}</div>`;
      })
      .join("");
  const here = cur.members.filter((m) => m.state === "here");
  const away = cur.members.filter((m) => m.state === "away");
  const gh = (name, n) =>
    `<div class="gh"><span class="tri"></span>${name} <span class="c">${n}</span></div>`;
  $(".members .groups", win).innerHTML =
    gh("Here", here.length) +
    rows(here) +
    (away.length ? gh("Away", away.length) + rows(away) : "");
}
function renderHead(win) {
  const r = cur.room;
  win.className = win.className.replace(/c-\w+/, r.color);
  $(".bar .bi", win).className = `bi ${r.color}`;
  $(".bar .bi", win).textContent = r.emoji;
  $(".bar .ttl", win).textContent = `${r.name} · chat room`;
  renderTasks();
  const host = r.host ? person(r.host) : null;
  $(".strip", win).innerHTML =
    `Topic: ${esc(r.topic)}` +
    (host ? ` · host <b class="n ${host.color}">${esc(r.host)}</b>` : " · open to everyone this hour");
}

// ---------- entering and leaving ----------
async function enter(id) {
  const mine = ++token;
  const win = roomWin();
  if (cur) await api.leaveRoom(cur.room.id).catch(() => {});
  cur = null;
  closePop(win);
  $(".log", win).innerHTML = `<p class="typing" hidden></p>`;
  try {
    const { room, history } = await api.joinRoom(id);
    if (mine !== token) return;
    cur = { room, members: room.members, typing: new Set() };
    renderHead(win);
    renderMembers(win);
    $(".log", win).innerHTML =
      history.map(lineHtml).join("") + `<p class="typing" hidden></p>`;
    $(".log", win).scrollTop = 1e9;
    chime(DOOR_OPEN);
    refreshList();
    if (!matchMedia("(max-width: 759px)").matches)
      $("input[name=say]", win).focus({ preventScroll: true });
  } catch (e) {
    if (mine !== token) return;
    addLine(win, `<p class="sys">${esc(message(e))}</p>`);
    refreshList();
  }
}
function leave() {
  token++;
  const id = cur?.room.id;
  cur = null;
  if (id) api.leaveRoom(id).then(refreshList, () => {});
}

// ---------- sending ----------
const format = (win) =>
  Object.fromEntries(
    ["B", "I", "U"].map((k) => [
      k.toLowerCase(),
      $$(".tools > span.on", win).some((s) => label(s) === k)
    ])
  );
async function send(win) {
  const input = $("input[name=say]", win);
  const text = input.value.trim();
  if (!text || !cur) return;
  input.value = "";
  const fmt = format(win);
  const line = { kind: "say", from: ME.screenName, text, fmt };
  addLine(win, lineHtml(line));
  const mark = $(".log", win).querySelector(".typing").previousElementSibling;
  try {
    await api.sendMessage(cur.room.id, { text, fmt });
  } catch (e) {
    mark?.remove();
    input.value = text;
    addLine(win, `<p class="sys">${esc(message(e))}</p>`);
  }
}

// ---------- the small panel above the tools ----------
const closePop = (win) => $(".rm-pop", win)?.remove();
async function openPop(win, kind) {
  const was = $(".rm-pop", win)?.dataset.pop;
  closePop(win);
  if (was === kind || !cur) return;
  const pop = document.createElement("div");
  pop.className = "rm-pop";
  pop.dataset.pop = kind;
  const head = (t) => `<b>${t}</b>`;
  if (kind === "report") {
    pop.innerHTML = `${head("Report this room?")}<span>A person on the wowo team will look.</span><div class="rm-acts"><span class="btn go" data-act="report">Report</span><span class="btn" data-act="cancel">Cancel</span></div>`;
  } else if (kind === "invite") {
    const inRoom = new Set(cur.members.map((m) => m.screenName));
    const friends = (await listFriends()).filter(
      (p) => p.status === "here" && !inRoom.has(p.screenName)
    );
    const chips = friends
      .map(
        (p) =>
          `<span class="btn" data-pick="${esc(p.screenName)}">${p.emoji} ${esc(p.screenName)}</span>`
      )
      .join("");
    pop.innerHTML = `${head("Invite friends who are here")}${chips ? `<div class="rm-pick">${chips}</div>` : "<span>Nobody else is here to invite.</span>"}<div class="rm-acts">${chips ? `<span class="btn go" data-act="invite">Invite</span>` : ""}<span class="btn" data-act="cancel">Cancel</span></div>`;
  } else {
    const photos = await api.listRoomPhotos();
    pop.innerHTML = `${head("Share a photo")}<div class="rm-photos">${photos.map((p) => `<span data-share="${esc(p.id)}" style="background:${esc(p.css)}" role="button" aria-label="Share this photo"></span>`).join("")}</div><div class="rm-acts"><label class="btn go">Upload from this computer…<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden></label><span class="btn" data-act="cancel">Cancel</span></div><small class="rm-note">Up to 1 MB. Uploaded pictures are gone when the hour ends.</small>`;
    $("input[type=file]", pop).addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) uploadAndShare(win, file);
    });
  }
  $(".tools", win).before(pop);
}
async function uploadAndShare(win, file) {
  closePop(win);
  if (!cur) return;
  const roomId = cur.room.id;
  addLine(win, `<p class="sys rm-uploading">Uploading your picture…</p>`);
  try {
    const photo = await api.uploadPhoto(file);
    const m = await api.shareRoomPhotos(roomId, [photo.id]);
    if (roomId === cur?.room.id) addLine(win, lineHtml(m));
  } catch (e) {
    addLine(win, `<p class="sys">${esc(message(e))}</p>`);
  } finally {
    $(".rm-uploading", win)?.remove();
  }
}
/** Takes pictures out of the room log, and shared lines left empty. */
function dropPhotos(ids) {
  const win = roomWin();
  if (!win) return;
  for (const id of ids)
    for (const span of $$(`.ph-strip span[data-id="${CSS.escape(id)}"]`, win)) {
      const shared = span.closest(".shared");
      span.remove();
      if (shared && !$(".ph-strip span", shared)) shared.remove();
    }
}
async function popAct(win, el) {
  const pop = el.closest(".rm-pop");
  const act = el.dataset.act;
  try {
    if (el.dataset.pick) {
      el.classList.toggle("on");
      return;
    }
    if (el.dataset.share) {
      closePop(win);
      const m = await api.shareRoomPhotos(cur.room.id, [el.dataset.share]);
      addLine(win, lineHtml(m));
    } else if (act === "invite") {
      const names = $$("[data-pick].on", pop).map((s) => s.dataset.pick);
      if (!names.length) return toast("Pick someone to invite.");
      closePop(win);
      addLine(
        win,
        lineHtml((await api.inviteToRoom(cur.room.id, names)).message)
      );
    } else if (act === "report") {
      closePop(win);
      addLine(win, lineHtml((await api.reportRoom(cur.room.id)).message));
    } else closePop(win);
  } catch (e) {
    addLine(win, `<p class="sys">${esc(message(e))}</p>`);
  }
}

function viewPhoto(css, id = "") {
  const win = document.createElement("section");
  win.className = "win c-teal viewer";
  win.dataset.temp = "1";
  win.setAttribute("aria-label", "Room photo");
  const uploaded = id.startsWith("up_");
  win.innerHTML = `<div class="bar"><span class="bi c-teal">📷</span><span class="ttl">Photo</span><a class="x" href="#here">CLOSE</a></div><div class="photo" style="background:${esc(css)}"></div>${uploaded ? `<div class="rm-acts viewer-acts"><span class="btn" data-report-photo>Report this picture</span></div>` : ""}`;
  if (uploaded)
    $("[data-report-photo]", win).addEventListener("click", async () => {
      try {
        const { message: m } = await api.reportPhoto(id);
        dropPhotos([id]);
        close(win);
        toast(esc(m.text));
      } catch (e) {
        toast(esc(message(e)));
      }
    });
  win.hidden = true;
  desk.insertBefore(win, menu);
  const n = $$(".viewer", desk).length * 24;
  home_pos.set(win, { x: 380 + n, y: 80 + n, w: 420, h: 360 });
  open(win);
}

// ---------- the room window ----------
function roomClick(event, win) {
  const t = event.target;
  const x = t.closest("a.x");
  if (x) {
    if (label(x) === "LEAVE ROOM") chime(DOOR_SHUT);
    close(win);
    return true;
  }
  const pop = t.closest(
    ".rm-pop [data-act], .rm-pop [data-pick], .rm-pop [data-share]"
  );
  if (pop) return void popAct(win, pop) || true;
  const photo = t.closest(".shared .ph-strip span");
  if (photo) return void viewPhoto(photo.dataset.css, photo.dataset.id) || true;
  const row = t.closest(".members .row[data-who]");
  if (row) {
    const m = cur?.members.find((p) => p.screenName === row.dataset.who);
    if (!m || m.me) showPage(ME.screenName);
    else if (m.friend) im(m.screenName);
    else showPage(m.screenName);
    return true;
  }
  const foot = t.closest(".mfoot .btn");
  if (foot)
    return (
      void openPop(win, label(foot) === "Invite" ? "invite" : "report") || true
    );
  const tool = t.closest(".tools > span:not(.sep)");
  if (tool) {
    const k = label(tool);
    if ("BIU".includes(k) && k.length === 1) tool.classList.toggle("on");
    else if (k === "🙂") {
      const input = $("input[name=say]", win);
      input.value += "🙂";
      input.focus();
    } else openPop(win, "photo");
    return true;
  }
  if (t.closest(".compose .btn:not(.go)"))
    return void openPop(win, "photo") || true;
  return !t.closest(".gh");
}

// ---------- the Rooms list ----------
async function refreshList() {
  const win = listWin();
  if (!win || win.hidden) return;
  try {
    const list = (await api.listRooms()).filter((r) => r.open);
    const rows = list
      .map(
        (r) =>
          `<div class="row ${r.color}${r.joined ? " sel" : ""}" data-room="${r.id}" tabindex="0"><span class="ri">${r.emoji}</span><div class="txt"><span class="who"><b>${esc(r.name)}</b></span><span class="say">${esc(r.sub)}</span></div><span class="cnt"><span class="dot"></span>${r.people}</span></div>`
      )
      .join("");
    $(".groups", win).innerHTML =
      `<div class="gh"><span class="tri"></span>Open now <span class="c">${list.length}</span></div>${rows}<p class="note">Anyone can start a room. Every room closes when the hour ends.</p>`;
  } catch (e) {
    $(".groups", win).innerHTML = `<p class="note">${esc(message(e))}</p>`;
  }
}
function newRoomForm(win, show) {
  $(".rm-new", win)?.remove();
  if (!show) return;
  const form = document.createElement("div");
  form.className = "rm-new";
  form.innerHTML = `<input class="field" name="room" placeholder="Room name" maxlength="30" autocomplete="off" aria-label="Room name"><span class="btn go" data-act="create">Create</span><span class="btn" data-act="cancel">Cancel</span><p class="note" hidden></p>`;
  $(".foot", win).before(form);
  $("input", form).focus();
}
async function createRoom(win) {
  const input = $(".rm-new input", win);
  const err = $(".rm-new .note", win);
  try {
    const room = await api.createRoom(input.value);
    newRoomForm(win, false);
    openRoom(room.id);
  } catch (e) {
    err.textContent = message(e);
    err.hidden = false;
  }
}
function listClick(event, win) {
  const t = event.target;
  const row = t.closest(".row[data-room]");
  if (row) return void openRoom(row.dataset.room) || true;
  const act = t.closest(".rm-new [data-act]");
  if (act)
    return (
      void (act.dataset.act === "create"
        ? createRoom(win)
        : newRoomForm(win, false)) || true
    );
  if (t.closest(".foot .btn"))
    return void newRoomForm(win, !$(".rm-new", win)) || true;
  return !t.closest(".gh, a.x");
}

register({
  name: "rooms",
  owns: (l) => l.startsWith("Chat room") || l === "Rooms",
  mount(win) {
    wire(win);
    if (win === roomWin())
      $(".log", win).innerHTML = `<p class="typing" hidden></p>`;
  },
  open(win) {
    if (win === listWin()) {
      listOff();
      listOff = on("rooms.changed", refreshList);
      return refreshList();
    }
    const win2 = roomWin();
    for (const off of offs) off();
    if (cur) leave();
    offs = [];
    offs.push(
      on("room.message", ({ roomId, message: m }) => {
        if (roomId !== cur?.room.id) return;
        if (m.kind === "say") cur.typing.delete(m.from);
        addLine(win2, lineHtml(m));
        showTyping(win2);
        if (m.kind === "door") chime(m.dir === "in" ? DOOR_OPEN : DOOR_SHUT);
        else if (m.kind === "say" && !isOpen(win2))
          toast(`<b>${esc(m.from)}</b> in ${esc(cur.room.name)}`);
      }),
      on("room.members", ({ roomId, members }) => {
        if (roomId !== cur?.room.id) return;
        cur.members = members;
        renderMembers(win2);
      }),
      on("photos.hidden", ({ ids }) => dropPhotos(ids ?? [])),
      on("room.typing", ({ roomId, who, typing }) => {
        if (roomId !== cur?.room.id) return;
        cur.typing[typing ? "add" : "delete"](who);
        showTyping(win2);
      })
    );
    const onKey = (e) =>
      e.key === "Escape" && $(".rm-pop", win2) && closePop(win2);
    document.addEventListener("keydown", onKey);
    offs.push(() => document.removeEventListener("keydown", onKey));
    const id = want ?? DEFAULT_ROOM;
    want = null;
    enter(id);
  },
  input(event, win) {
    if (win === roomWin() && cur && event.target.matches("input[name=say]"))
      api.typingIn(cur.room.id);
  },
  close(win) {
    if (win === listWin()) {
      newRoomForm(win, false);
      listOff();
      listOff = () => {};
      return;
    }
    for (const off of offs) off();
    offs = [];
    leave();
  },
  click: (event, win) =>
    win === listWin() ? listClick(event, win) : roomClick(event, win),
  submit(event, win) {
    if (win === roomWin()) return void send(win) || true;
    return false;
  },
  key(event, win) {
    const t = event.target;
    if (event.key === "Escape") {
      if (win === roomWin() && $(".rm-pop", win))
        return void closePop(win) || true;
      if (win === listWin() && $(".rm-new", win))
        return void newRoomForm(win, false) || true;
      return false;
    }
    if (event.key === "Enter" && win === listWin()) {
      if (t.closest(".rm-new")) return void createRoom(win) || true;
      const row = t.closest(".row[data-room]");
      if (row) return void openRoom(row.dataset.room) || true;
    }
    if (event.key === "Enter" && win === roomWin()) {
      const row = t.closest(".members .row[data-who]");
      if (row) return void row.click() || true;
    }
    return false;
  }
});
