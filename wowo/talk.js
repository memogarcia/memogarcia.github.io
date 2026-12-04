// Sign on and off, presence, away status and the screensaver.
import {
  $,
  $$,
  desk,
  login,
  saver,
  toasts,
  chime,
  DOOR_OPEN,
  DOOR_SHUT,
  winBy,
  allWins,
  isOpen,
  open,
  focus,
  close,
  closeMenu,
  toast,
  esc,
  setSounds
} from "./desk.js";
import { on } from "./api/mock.js";
import {
  ME,
  PEOPLE,
  getSession,
  signOn as apiSignOn,
  signOff as apiSignOff,
  setStatus as apiSetStatus,
  getMissed,
  saveAwayMessage,
  onSignedOut,
  minutesLeft,
  scheduleReset,
  termsVersion,
  getPerson
} from "./api/people.js";
import { im, imWindow, listenForIm, setStrip } from "./im-windows.js";

export {
  addMessages, BUZZ_TEXT, format, im, imName, IM_TEMPLATE, imWindow, lineHtml, loadIm, sendBuzz,
  sendIm, shake, stripHtml, textHtml
} from "./im-windows.js";

// A shared link (wowo.social/i/name → memo.mx/wowo/?im=name): after signing on,
// open an IM with the friend who shared it.
const NAME_OK = /^[A-Za-z0-9][A-Za-z0-9._]{1,18}[A-Za-z0-9]$/;
let invitedBy = new URLSearchParams(location.search).get("im");
if (invitedBy && !NAME_OK.test(invitedBy)) invitedBy = null;
if (invitedBy) {
  const line = document.querySelector("#login .tagline");
  if (line) line.innerHTML = `<b>${esc(invitedBy)}</b> invited you. Pick a name and sign on to say hi.`;
}
async function greetInviter() {
  const name = invitedBy;
  if (!name) return;
  invitedBy = null;
  history.replaceState(null, "", location.pathname + location.hash);
  if (name.toLowerCase() === ME.screenName.toLowerCase()) return;
  try {
    const p = await getPerson(name);
    if (p.status === "off") toast(`<b>${esc(p.screenName)}</b> signed off for now<small>THEY'RE ON YOUR FRIEND LIST FOR THE REST OF THE HOUR</small>`);
    else im(p.screenName);
  } catch {
    toast(`<b>${esc(name)}</b> isn't on wowo this hour<small>SEND THEM YOUR LINK FROM ADD FRIEND</small>`, { ms: 7000 });
  }
}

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
// Agreeing to the terms: asked the first time, and again when they change.
const TERMS_KEY = "wowo.terms";
const agreedTo = () => {
  try {
    return localStorage.getItem(TERMS_KEY);
  } catch {
    return null;
  }
};
function rememberAgreed() {
  try {
    if (termsVersion()) localStorage.setItem(TERMS_KEY, termsVersion());
  } catch {}
}
function tickIfAgreed() {
  const box = $("input[name=terms]", login);
  if (box && !box.checked && termsVersion() && agreedTo() === termsVersion()) box.checked = true;
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
/** Fills the sign on box with the last name used and shows who is here. */
async function showWaited() {
  const el = $(".waited", login);
  const field = $("input[name=screen]", login);
  try {
    const { screenName, world } = await getSession();
    if (field && !field.value) field.value = screenName;
    tickIfAgreed();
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

// ---------- push events while signed on ----------
let unsubscribe = [];
function listen() {
  stopListening();
  unsubscribe = [
    ...listenForIm(),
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
// ---------- the hour: a countdown in the taskbar ----------
// Everyone signs off at the top of the hour. The tray shows the minutes and
// seconds left; it turns orange in the last 5 minutes and red in the last one.
// Signing on again in the new hour starts it over.
const hourLeft = $(".tray .hourleft", desk);
let hourTimer = 0;
function startCountdown(resetsAt) {
  clearInterval(hourTimer);
  const end = Date.parse(resetsAt);
  if (!hourLeft || !Number.isFinite(end)) return;
  const at = new Date(end).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  $(".hl-at", hourLeft).textContent = `wowo starts fresh at ${at}.`;
  const tick = () => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    const m = Math.floor(left / 60);
    const s = String(left % 60).padStart(2, "0");
    $(":scope > b", hourLeft).textContent = `${m}:${s}`;
    hourLeft.setAttribute("aria-label", `${m} minutes ${left % 60} seconds left this hour`);
    hourLeft.classList.toggle("soon", left <= 300);
    hourLeft.classList.toggle("last", left <= 60);
    if (!left) clearInterval(hourTimer);
  };
  tick();
  hourLeft.hidden = false;
  hourTimer = setInterval(tick, 1000);
}
function stopCountdown() {
  clearInterval(hourTimer);
  if (hourLeft) hourLeft.hidden = true;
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
  stopCountdown();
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
      ? "A new hour started. We're testing wowo, so it resets every 60 minutes. Pick a name and sign on."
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
  const agree = $("input[name=terms]", login);
  if (agree && !agree.checked) {
    busy = false;
    loginNote("Tick the box to agree to the terms first.");
    return agree.focus();
  }
  try {
    setSounds(Boolean(sounds));
    await apiSignOn({ screenName, asAway: Boolean(asAway), sounds: Boolean(sounds) });
  } catch (error) {
    busy = false;
    loginNote(error.message);
    if (error.code === "terms") {
      if (agree) agree.checked = false;
      return agree?.focus();
    }
    return $("input[name=screen]", login)?.select();
  }
  rememberAgreed();
  loginNote("");
  paintIdentity();
  getSession()
    .then(({ world }) => {
      startCountdown(world.resetsAt);
      return scheduleReset(
        world.resetsAt,
        (m) => toast(`<b>wowo starts fresh in ${m} minutes</b><small>WE'RE TESTING WOWO: IT RESETS EVERY 60 MINUTES</small>`, { ms: 9000 }),
        () => !desk.hidden && toLogin("A new hour started. We're testing wowo, so it resets every 60 minutes. Pick a name and sign on.")
      );
    })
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
  greetInviter();
}
export { isOpen };
