// IM windows and their message logs.
import {
  $, $$, desk, menu, saver, chime, BLIP, BUZZ, winBy, home_pos, open, toast, esc, renderTasks
} from "./desk.js";
import { on } from "./api/mock.js";
import { ME, person, getConversation, sendMessage, typingTo } from "./api/people.js";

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
// ---------- buzz: shake their window ----------
// A buzz travels as an ordinary IM with this exact text, so it works with the
// server as it is and shows in the history. The other side's window comes to
// the front, shakes and makes a low wobble. One buzz per window every 10 s.
export const BUZZ_TEXT = "🫨 BUZZ!";
const isBuzz = (m) => m?.kind === "msg" && m.text === BUZZ_TEXT;
const lastBuzz = new WeakMap();
const BUZZ_GAP = 10_000;
/** Shakes an IM window (or flashes it, with reduced motion). */
export function shake(win) {
  win.classList.remove("buzzing");
  void win.offsetWidth; // restart the animation
  win.classList.add("buzzing");
  setTimeout(() => win.classList.remove("buzzing"), 700);
}
export function sendBuzz(win) {
  const wait = (lastBuzz.get(win) ?? 0) + BUZZ_GAP - Date.now();
  if (wait > 0) {
    addMessages(win, [
      { id: `wait_${Date.now()}`, kind: "sys", text: `Easy. You can buzz again in ${Math.ceil(wait / 1000)} s.` }
    ]);
    return;
  }
  lastBuzz.set(win, Date.now());
  shake(win);
  chime(BUZZ);
  sendIm(win, BUZZ_TEXT, {});
}

export function lineHtml(m) {
  if (isBuzz(m)) {
    const who = m.from === ME.screenName ? "You sent a buzz!" : `${m.from} sent you a buzz!`;
    return `<p class="buzz-line" data-id="${esc(m.id)}">🫨 ${esc(who)}</p>`;
  }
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
export function setStrip(win, p) {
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

export function listenForIm() {
  return [
    on("im.message", ({ name, message }) => {
      if (desk.hidden) return;
      const win = imWindow(name);
      const mine = message.from === ME.screenName;
      const calm = !saver.hidden;
      if (isBuzz(message) && !mine && !calm) {
        // A buzz pulls the window to the front, like it used to.
        im(name);
        const w = imWindow(name);
        if (w) {
          addMessages(w, [message]);
          shake(w);
        }
        chime(BUZZ);
        return;
      }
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
    })
  ];
}

// Tell the other person you are typing.
desk.addEventListener("input", (event) => {
  if (!event.target.matches?.("input[name=say]")) return;
  const win = event.target.closest(".win[data-im], .win[data-im-main]");
  if (win) typingTo(imName(win));
});
