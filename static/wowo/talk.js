// IM windows, sign on and off, away and the screensaver. The data and the
// other people live in api/people.js; this file renders it.
import {
  wire,
  $,
  $$,
  desk,
  login,
  saver,
  menu,
  phone,
  toasts,
  chime,
  DOOR_OPEN,
  DOOR_SHUT,
  BLIP,
  winBy,
  home_pos,
  allWins,
  isOpen,
  open,
  focus,
  close,
  closeMenu,
  toast,
  esc,
  renderTasks,
  setSounds
} from "./desk.js";
import { on } from "./api/mock.js";
import {
  ME,
  PEOPLE,
  person,
  getConversation,
  sendMessage,
  getSession,
  signOn as apiSignOn,
  signOff as apiSignOff,
  setStatus as apiSetStatus,
  getMissed,
  saveAwayMessage,
  typingTo,
  onSignedOut,
  minutesLeft,
  scheduleReset
} from "./api/people.js";

// ---------- people (kept for apps that look names up) ----------
export const people = {};
export function syncPerson(screenName) {
  const p = PEOPLE[screenName];
  if (!p) return;
  people[screenName] = {
    name: screenName,
    emoji: p.emoji,
    color: p.color,
    here: p.status === "here",
    away: p.away || ""
  };
}
export function readPeople() {
  for (const name of Object.keys(PEOPLE)) syncPerson(name);
  showWaited();
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** Fills the sign on box with the last name used and shows who is here. */
async function showWaited() {
  const el = $(".waited", login);
  const field = $("input[name=screen]", login);
  try {
    const { screenName, world } = await getSession();
    if (field && !field.value) field.value = screenName;
    if (!el) return;
    el.style.display = "";
    el.lastChild.textContent = `${plural(world.online, "person", "people")} here now · fresh start in ${plural(minutesLeft(world.resetsAt), "minute", "minutes")}`;
  } catch {
    if (el) el.style.display = "none";
  }
}
function loginNote(text) {
  const note = $(".so .so-note", login);
  if (!note) return;
  note.textContent = text;
  note.hidden = !text;
}

// ---------- IM windows ----------
export const IM_TEMPLATE = winBy("IM with kai_skates");
IM_TEMPLATE.dataset.imMain = "kai_skates";
const shown = new WeakMap(); // window -> ids of messages already in its log

export function imName(win) {
  return win.dataset.im || win.dataset.imMain || "kai_skates";
}
export function imWindow(name) {
  return name === "kai_skates"
    ? IM_TEMPLATE
    : $(`.win[data-im="${CSS.escape(name)}"]`, desk);
}
function makeIm(name) {
  const p = person(name);
  const win = IM_TEMPLATE.cloneNode(true);
  win.dataset.im = name;
  delete win.dataset.imMain;
  win.setAttribute("aria-label", `IM with ${name}`);
  win.className = `win ${p.color}`;
  win.hidden = true;
  const bi = $(".bar .bi", win);
  bi.className = `bi ${p.color}`;
  bi.textContent = p.emoji;
  $(".bar .ttl", win).textContent = name;
  $(".log", win).replaceChildren();
  setStrip(win, p);
  for (const t of $$(".tools > span.on", win)) t.classList.remove("on");
  $("input[name=say]", win).value = "";
  const offset = $$(".win[data-im]", desk).length * 28;
  desk.insertBefore(win, menu);
  home_pos.set(win, { x: 300 + offset, y: 110 + offset, w: 450, h: 350 });
  return win;
}
export function im(name) {
  let win = imWindow(name);
  if (!win) win = makeIm(name);
  open(win);
}
/** Opens an IM so it shows on the taskbar without taking focus. */
function imInBackground(name) {
  const win = imWindow(name) || makeIm(name);
  if (win.hidden) {
    open(win, { focus: false });
    win.classList.add("min");
    renderTasks();
  }
  return win;
}

const MARK = { b: "b", i: "i", u: "u" };
export function textHtml(text, fmt = {}) {
  let html = esc(text);
  for (const key of Object.keys(MARK))
    if (fmt?.[key]) html = `<${MARK[key]}>${html}</${MARK[key]}>`;
  if (fmt?.a) html = `<span style="color:#c4271c">${html}</span>`;
  return html;
}
export function lineHtml(m) {
  if (m.kind === "sys" || !m.from)
    return `<p class="sys" data-id="${esc(m.id)}">${esc(m.text)}</p>`;
  const p = m.from === ME.screenName ? ME : person(m.from);
  const who = `<span class="n ${p.color}">${esc(m.from)}:</span> ${textHtml(m.text, m.format)}`;
  return m.kind === "auto"
    ? `<p class="auto" data-id="${esc(m.id)}"><span class="tag">AUTO-REPLY</span>${who}</p>`
    : `<p data-id="${esc(m.id)}">${who}</p>`;
}
export function stripHtml(p) {
  if (p.status === "here") return ["strip", `<span class="dot"></span>here`];
  if (p.status === "away")
    return [
      "strip note",
      `<svg class="px"><use href="#px-note"/></svg>away: ${esc(p.away || "")}`
    ];
  return ["strip", `<span class="dot off"></span>signed off`];
}
function setStrip(win, p) {
  const strip = $(".strip", win);
  const [cls, html] = stripHtml(p);
  strip.className = cls;
  strip.innerHTML = html;
}
function typingEl(log) {
  let el = $(".typing", log);
  if (!el) {
    el = document.createElement("p");
    el.className = "typing";
    el.hidden = true;
    log.append(el);
  }
  return el;
}
function setTyping(win, on) {
  const log = $(".log", win);
  const el = typingEl(log);
  el.textContent = `${imName(win)} is typing…`;
  el.hidden = !on;
  log.scrollTop = log.scrollHeight;
}
/** Adds messages to the end of a log, once each, and keeps the newest in view. */
export function addMessages(win, messages) {
  const ids = shown.get(win);
  if (!ids) return;
  const log = $(".log", win);
  const typing = typingEl(log);
  const html = messages
    .filter((m) => !ids.has(m.id))
    .map((m) => (ids.add(m.id), lineHtml(m)))
    .join("");
  if (html) typing.insertAdjacentHTML("beforebegin", html);
  log.scrollTop = log.scrollHeight;
}
/** Loads the conversation from the api into an IM window. */
export async function loadIm(win) {
  const name = imName(win);
  shown.delete(win);
  try {
    const conv = await getConversation(name);
    if (!win.isConnected) return;
    const log = $(".log", win);
    log.replaceChildren();
    shown.set(win, new Set());
    addMessages(win, conv.messages);
    setStrip(win, conv.person);
    setTyping(win, conv.typing);
  } catch (error) {
    $(".log", win).innerHTML =
      `<p class="sys">Could not open this chat. ${esc(error.message)}</p>`;
  }
}
/** The formatting buttons that are on in this window. */
export function format(win) {
  const on = (text) =>
    $$(".tools > span.on", win).some((s) => s.textContent.trim() === text);
  return { b: on("B"), i: on("I"), u: on("U"), a: on("A") };
}
export async function sendIm(win, text, fmt) {
  const name = imName(win);
  const log = $(".log", win);
  const draft = {
    id: `draft_${Date.now()}`,
    from: ME.screenName,
    text,
    format: fmt,
    kind: "msg"
  };
  addMessages(win, [draft]);
  try {
    const { message, followups } = await sendMessage(name, {
      text,
      format: fmt
    });
    const line = $(`[data-id="${draft.id}"]`, log);
    if (line) line.dataset.id = message.id;
    const ids = shown.get(win);
    ids?.delete(draft.id);
    ids?.add(message.id);
    addMessages(win, followups);
  } catch (error) {
    $(`[data-id="${draft.id}"]`, log)?.remove();
    addMessages(win, [
      {
        id: `err_${Date.now()}`,
        kind: "sys",
        text:
          error.status === 409
            ? "You are signed off."
            : `Not sent. ${error.message}`
      }
    ]);
  }
}

// ---------- push events while signed on ----------
let unsubscribe = [];
function listen() {
  stopListening();
  unsubscribe = [
    on("im.message", ({ name, message }) => {
      if (desk.hidden) return;
      const win = imWindow(name);
      const mine = message.from === ME.screenName;
      const calm = !saver.hidden;
      if (win && !win.hidden) addMessages(win, [message]);
      const seen = win && !win.hidden && !win.classList.contains("min");
      if (seen) {
        if (!mine && !calm) chime(BLIP);
        return;
      }
      imInBackground(name);
      if (!mine && !calm) {
        chime(BLIP);
        toast(
          `<b>${esc(name)}</b> sent you a message<small>CLICK TO READ</small>`,
          { onClick: () => im(name) }
        );
      }
    }),
    on("im.typing", ({ name, typing }) => {
      const win = imWindow(name);
      if (win && !win.hidden && shown.has(win)) setTyping(win, typing);
    }),
    on("presence.changed", ({ screenName, status, away, was }) => {
      syncPerson(screenName);
      if (screenName === ME.screenName) return;
      const win = imWindow(screenName);
      if (win && !win.hidden) setStrip(win, { status, away });
      if (status === "here" && was === "off" && saver.hidden) {
        chime(DOOR_OPEN);
        toast(
          `<b>${esc(screenName)}</b> signed on<small>♪ DOOR OPENS · CLICK TO CHAT</small>`,
          { door: "open", onClick: () => im(screenName) }
        );
      }
    }),
    on("me.missed", ({ count }) => showMail(count))
  ];
}
function stopListening() {
  for (const off of unsubscribe) off();
  unsubscribe = [];
}

// ---------- status, away, back ----------
export function setStatus(status) {
  const away = status === "away" || status === true;
  for (const pill of $$(".pill", desk)) {
    pill.dataset.status = away ? "away" : "here";
    pill.innerHTML = away
      ? `<svg class="px"><use href="#px-note"/></svg>Away<span class="down"></span>`
      : `<span class="dot"></span>Here<span class="down"></span>`;
  }
}
function showMail(count) {
  const mail = $(".saver-mail", saver);
  mail.hidden = count === 0;
  mail.textContent = `✉ ${plural(count, "MESSAGE", "MESSAGES")} WAITING`;
}
let awaySince = 0;
let busy = false;
/** Saves the message, sets status to away and rests the desktop. */
export async function goAway() {
  const win = winBy("Away message window");
  const text = ($(".notefield", win)?.textContent || "").trim();
  const reply =
    !$(".check .box", win) || $(".check .box", win).textContent === "✓";
  if (!text) return toast("Write what you are up to first.");
  try {
    await saveAwayMessage(text);
    await apiSetStatus("away", { message: text, autoReply: reply });
  } catch (error) {
    return toast(esc(error.message));
  }
  $(".saver-say", saver).textContent = text;
  showMail(0);
  close(win);
  setStatus("away");
  closeMenu();
  saver.hidden = false;
  awaySince = Date.now();
}
/** Back from away: shows what you missed. `fromSaver` is false when you pick Here in the list. */
export async function comeBack(fromSaver = true) {
  if (busy || (fromSaver && (saver.hidden || Date.now() - awaySince < 700)))
    return;
  busy = true;
  try {
    await apiSetStatus("here");
    saver.hidden = true;
    setStatus("here");
    chime(DOOR_OPEN);
    if ((await getMissed()).length) open(winBy("While you were away"));
  } catch (error) {
    toast(esc(error.message));
  } finally {
    busy = false;
  }
}

// ---------- sign off and on ----------
export async function signOff() {
  const text = (
    $(".notefield", winBy("Sign off window"))?.textContent || ""
  ).trim();
  try {
    await apiSignOff({ awayMessage: text });
  } catch (error) {
    return toast(esc(error.message));
  }
  toLogin();
}
/** Puts the signed-on person's name and face where the desktop shows "you". */
function paintIdentity() {
  const face = (el) => {
    if (!el) return;
    el.textContent = ME.emoji;
    el.className = el.className.replace(/\bc-[a-z]+\b/, ME.color);
  };
  face($(".icons a[href='#my-page'] .bi", desk));
  face($(".bi", saver));
  const who = $(":scope > div > b", saver);
  if (who) who.textContent = ME.screenName;
  const menuWho = $(".menu .who", desk);
  if (menuWho) {
    face($(".bi", menuWho));
    menuWho.lastChild.textContent = ME.screenName;
  }
  face($(".menu a[href='#my-page'] .bi", desk));
  const me = $(".win .me", desk);
  if (me) {
    face($(".bi", me));
    const name = $(".nm", me);
    if (name) name.textContent = ME.screenName;
  }
}
/** Puts the desktop away and shows the sign on screen. */
function toLogin(note = "") {
  stopListening();
  chime(DOOR_SHUT);
  for (const w of allWins()) {
    if (w.dataset.im || w.dataset.temp) w.remove();
    else w.hidden = true;
  }
  toasts.replaceChildren();
  closeMenu();
  saver.hidden = true;
  desk.hidden = true;
  login.hidden = false;
  loginNote(note);
  readPeople();
  setTimeout(() => $("input[name=screen]", login)?.focus(), 50);
}
onSignedOut((reason) => {
  if (desk.hidden) return readPeople();
  toLogin(
    reason === "reset"
      ? "A new hour started. Everyone starts fresh: pick a name and sign on."
      : "You were signed off. Sign on again."
  );
});
export async function signOn() {
  if (busy) return;
  busy = true;
  const [sounds, asAway] = $$(".check .box", login).map(
    (b) => b.textContent === "✓"
  );
  const screenName = ($("input[name=screen]", login)?.value || "").trim();
  if (!screenName) {
    busy = false;
    loginNote("Pick a screen name first.");
    return $("input[name=screen]", login)?.focus();
  }
  try {
    setSounds(Boolean(sounds));
    await apiSignOn({ screenName, asAway: Boolean(asAway), sounds: Boolean(sounds) });
  } catch (error) {
    busy = false;
    loginNote(error.message);
    return $("input[name=screen]", login)?.select();
  }
  loginNote("");
  paintIdentity();
  getSession()
    .then(({ world }) =>
      scheduleReset(
        world.resetsAt,
        (m) => toast(`<b>wowo starts fresh in ${m} minutes</b><small>EVERYONE SIGNS OFF AT THE TOP OF THE HOUR</small>`, { ms: 9000 }),
        () => !desk.hidden && toLogin("A new hour started. Everyone starts fresh: pick a name and sign on.")
      )
    )
    .catch(() => {});
  busy = false;
  readPeople();
  listen();
  login.hidden = true;
  desk.hidden = false;
  setStatus(asAway ? "away" : "here");
  chime(DOOR_OPEN);
  open(winBy("Friend list"), { focus: false });
  focus(winBy("Friend list"));
  toast(`<b>You're on as ${esc(ME.screenName)}</b><small>SAY HI IN THE LOBBY · CLICK TO JOIN</small>`, {
    onClick: () => $(`.icons a[href="#room"]`, desk)?.click(),
    ms: 8000
  });
}
export { isOpen };

// Tell the other person you are typing.
desk.addEventListener("input", (event) => {
  if (!event.target.matches?.("input[name=say]")) return;
  const win = event.target.closest(".win[data-im], .win[data-im-main]");
  if (win) typingTo(imName(win));
});
