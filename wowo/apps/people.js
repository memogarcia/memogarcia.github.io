// Friend list, IMs, away messages, While you were away and Sign off.
// Data comes from api/people.js; talk.js holds IM windows, sign on and the screensaver.
import { IM } from "./people-im.js";
import { register } from "./registry.js";
import { $, $$, desk, winBy, open, close, toast, esc, home_pos } from "../desk.js";
import { on } from "../api/mock.js";
import { showPage } from "./pages.js";
import { showRoll } from "./photos.js";
import { startCall } from "./media-video.js";
import {
  ME,
  person,
  listFriends,
  getMe,
  getAwayMessages,
  getMissed,
  clearMissed
} from "../api/people.js";
import {
  im,
  imName,
  setStatus,
  goAway,
  comeBack,
  signOff,
  syncPerson
} from "../talk.js";

const GROUPS = [
  ["Here", "here"],
  ["Away", "away"],
  ["Signed off", "off"]
];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const clock = (iso) =>
  new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit"
  });
const lbl = (el) => el.textContent.trim();

let friends = [];
let selected = "";
const shut = new Set(["off"]);
let listeners = [];
let frame = 0;

// ---------- friend list ----------
let query = "";
const flash = new Set();
const sayOf = (p) =>
  p.status === "away"
    ? p.away || "away"
    : p.status === "off" && p.waits
      ? "your message waits"
      : "";
const subOf = (p) =>
  p.status === "here" ? (p.playing ? `♪ ${p.playing}` : (p.mood ?? "")) : "";
const QA = [
  ["im", "💬", "Message"],
  ["photos", "📷", "Photos"],
  ["video", "📹", "Video chat"],
  ["page", "🙂", "Page"]
];
function rowHtml(p) {
  const sel = p.screenName === selected;
  const note =
    p.status === "away" ? ` <svg class="px"><use href="#px-note"/></svg>` : "";
  const say = sayOf(p);
  const sub = say ? "" : subOf(p);
  const quick = QA.filter(([k]) => k !== "video" || p.status === "here")
    .map(
      ([k, icon, name]) =>
        `<button type="button" class="qa" data-qa="${k}" aria-label="${name}: ${esc(p.screenName)}" title="${name}">${icon}</button>`
    )
    .join("");
  return (
    `<div class="row${p.status === "here" ? " on" : ""}${sel ? ` sel ${p.color}` : ""}${flash.has(p.screenName) ? " flash" : ""}" tabindex="0" data-name="${esc(p.screenName)}" data-status="${p.status}" aria-label="${esc(p.screenName)}, ${p.status === "off" ? "signed off" : p.status}">` +
    `<span class="av"><span class="bi m ${p.color}">${esc(p.emoji)}</span><i class="pres ${p.status}" aria-hidden="true"></i></span>` +
    `<div class="txt"><span class="who">${esc(p.screenName)}${note}</span>` +
    (say ? `<span class="say">${esc(say)}</span>` : "") +
    (sub ? `<span class="sub">${esc(sub)}</span>` : "") +
    `</div>${quick ? `<span class="qas">${quick}</span>` : ""}</div>`
  );
}
function paintList(win) {
  const groups = $(".groups", win);
  const keep = groups.scrollTop;
  const q = query.trim().toLowerCase();
  if (q) {
    const hits = friends.filter((p) =>
      [p.screenName, p.away].join(" ").toLowerCase().includes(q)
    );
    groups.innerHTML = hits.length
      ? `<div class="gh static">Matches <span class="c">${hits.length}</span></div>${hits.map(rowHtml).join("")}`
      : `<div class="fl-none"><b>Nobody here is called “${esc(query.trim())}”</b><p>Try the first letters of a screen name, or find someone new.</p><a class="btn go" href="#find" data-find>Find people</a></div>`;
    groups.scrollTop = 0;
    return;
  }
  groups.innerHTML = GROUPS.map(([title, status]) => {
    const list = friends.filter((p) => p.status === status);
    const closed = shut.has(status);
    const hint =
      status === "off" && friends.some((p) => p.status === "off" && p.waits)
        ? `<span class="hint">messages wait</span>`
        : "";
    return (
      `<div class="gh" data-group="${status}" role="button" tabindex="0" aria-expanded="${!closed}"><span class="tri${closed ? " shut" : ""}"></span>${title} <span class="c">${list.length}</span>${hint}</div>` +
      (closed ? "" : list.map(rowHtml).join(""))
    );
  }).join("");
  groups.scrollTop = keep;
  if (flash.size) setTimeout(() => flash.clear(), 2600);
}
async function refreshList(win) {
  try {
    friends = await listFriends();
    for (const p of friends) syncPerson(p.screenName);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => paintList(win));
  } catch (error) {
    $(".groups", win).innerHTML =
      `<p class="sys" style="padding:12px">Could not load your friends. ${esc(error.message)}</p>`;
  }
}
async function paintMe(win) {
  try {
    const me = await getMe();
    $(".me .nm", win).textContent = me.screenName;
    const face = $(".me .bi", win);
    if (face) {
      face.textContent = me.emoji;
      face.className = `bi m ${me.color}`;
    }
    setStatus(me.status === "away" ? "away" : "here");
  } catch {
    /* keep what is drawn */
  }
}
function listMounted(win) {
  // A little taller and wider than the mock, so rows can breathe.
  home_pos.set(win, { x: 834, y: 14, w: 304, h: 648 });
  if (!$(".fl-search", win))
    $(".me", win).insertAdjacentHTML(
      "afterend",
      `<div class="fl-search"><span aria-hidden="true">🔎</span><input class="field" name="find" placeholder="Find a friend" aria-label="Find a friend" autocomplete="off"></div>`
    );
}
function listOpened(win) {
  listClosed();
  const pill = $(".pill", win);
  pill.setAttribute("role", "button");
  pill.setAttribute("aria-haspopup", "menu");
  pill.tabIndex = 0;
  const foot = $(".bfoot", win);
  if (foot && !$("[data-add]", foot))
    foot.insertAdjacentHTML(
      "beforeend",
      `<a class="btn" href="#find" data-add aria-label="Add friend">+ Add</a>`
    );
  query = "";
  const field = $(".fl-search input", win);
  if (field) field.value = "";
  paintMe(win);
  refreshList(win);
  listeners = [
    on("presence.changed", ({ screenName, status }) => {
      if (screenName === ME.screenName) return paintMe(win);
      if (status === "here") flash.add(screenName);
      refreshList(win);
    }),
    on("friends.changed", ({ added }) => {
      if (added) flash.add(added);
      refreshList(win);
    }),
    on("im.message", () => refreshList(win))
  ];
}
function listClosed() {
  for (const off of listeners) off();
  listeners = [];
  closeStatusMenu();
}

let menuOff = null;
function closeStatusMenu() {
  $$(".status-menu", desk).forEach((m) => m.remove());
  menuOff?.();
  menuOff = null;
}
function toggleStatusMenu(pill, win) {
  if ($(".status-menu", win)) return closeStatusMenu();
  const away = pill.dataset.status === "away";
  const menu = document.createElement("div");
  menu.className = "status-menu";
  menu.setAttribute("role", "menu");
  menu.innerHTML =
    `<button type="button" role="menuitem" data-status="here"${away ? "" : ` aria-current="true"`}><span class="dot"></span>Here</button>` +
    `<button type="button" role="menuitem" data-status="away"${away ? ` aria-current="true"` : ""}><svg class="px"><use href="#px-note"/></svg>Away</button>`;
  $(".me", win).append(menu);
  $("button", menu).focus({ preventScroll: true });
  const outside = (e) =>
    !e.target.closest(".status-menu, .pill") && closeStatusMenu();
  document.addEventListener("pointerdown", outside, true);
  menuOff = () => document.removeEventListener("pointerdown", outside, true);
}
function listClick(event, win) {
  const t = event.target;
  const menuItem = t.closest(".status-menu button");
  if (menuItem) {
    closeStatusMenu();
    if (menuItem.dataset.status === "away") open(winBy("Away message window"));
    else if ($(".pill", win).dataset.status === "away") comeBack(false);
    return true;
  }
  if (t.closest(".pill")) {
    toggleStatusMenu(t.closest(".pill"), win);
    return true;
  }
  const qa = t.closest("[data-qa]");
  if (qa) {
    const name = qa.closest(".row").dataset.name;
    selected = name;
    const action = qa.dataset.qa;
    if (action === "im") im(name);
    else if (action === "photos") showRoll(name);
    else if (action === "video") startCall(name);
    else showPage(name);
    paintList(win);
    return true;
  }
  if (t.closest("[data-find]")) {
    open(winBy("wowo directory"));
    return true;
  }
  const row = t.closest(".groups .row");
  if (row) {
    selected = row.dataset.name;
    paintList(win);
    im(selected);
    return true;
  }
  const gh = t.closest(".gh[data-group]");
  if (gh) {
    const status = gh.dataset.group;
    shut.has(status) ? shut.delete(status) : shut.add(status);
    paintList(win);
    return true;
  }
  const a = t.closest("a[href^='#']");
  if (!a) return false;
  const label = lbl(a);
  if (label === "SIGN OFF") open(winBy("Sign off window"));
  else if (label === "IM") selected ? im(selected) : toast("Pick someone in your list first.");
  else if (label === "Away message") open(winBy("Away message window"));
  else if (label === "My page") open(winBy("My page editor"));
  else if (a.hasAttribute("data-add")) open(winBy("Add friend"));
  else return false;
  return true;
}
function listKey(event, win) {
  if (event.key === "Escape" && event.target.matches(".fl-search input")) {
    query = "";
    event.target.value = "";
    paintList(win);
    return true;
  }
  if (event.key === "Enter" && event.target.matches(".fl-search input")) {
    const first = $(".groups .row", win);
    if (first) first.click();
    return true;
  }
  if (event.key === "Enter" && event.target.matches(".row")) {
    event.target.click();
    return true;
  }
  if (
    (event.key === "Enter" || event.key === " ") &&
    event.target.matches(".gh, .pill")
  ) {
    event.preventDefault();
    event.target.click();
    return true;
  }
  return false;
}
function listInput(event, win) {
  if (!event.target.matches(".fl-search input")) return;
  query = event.target.value;
  paintList(win);
}

// ---------- away message ----------
function setAwayText(win, text, chips = $$(".chip", win)) {
  const note = $(".notefield", win);
  if (note.textContent !== text) note.textContent = text;
  $(".preview .say", win).textContent = text;
  for (const chip of chips)
    chip.classList.toggle("on", lbl(chip) === text.trim());
}
async function awayOpened(win) {
  try {
    const [me, saved] = await Promise.all([getMe(), getAwayMessages()]);
    $(".chips", win).innerHTML = saved
      .map(
        (s) => `<span class="chip" role="button" tabindex="0">${esc(s)}</span>`
      )
      .join("");
    $(".check .box", win).textContent = me.autoReply ? "✓" : "";
    setAwayText(win, me.away || saved[saved.length - 1] || "");
    const note = $(".notefield", win);
    if (!matchMedia("(max-width: 759px)").matches) {
      note.focus({ preventScroll: true });
      getSelection().selectAllChildren(note);
      getSelection().collapseToEnd();
    }
  } catch (error) {
    toast(`Could not open Away message. ${esc(error.message)}`);
  }
}
function awayClick(event, win) {
  const t = event.target;
  const chip = t.closest(".chip");
  if (chip) return (setAwayText(win, lbl(chip)), true);
  const check = t.closest(".check");
  if (check) {
    const box = $(".box", check);
    box.textContent = box.textContent === "✓" ? "" : "✓";
    return true;
  }
  const a = t.closest("a.btn");
  if (!a) return false;
  if (lbl(a) === "Go away") goAway();
  else close(win);
  return true;
}
function noteKey(event, win, enter) {
  if (event.key === "Enter" && event.target.matches(".notefield")) {
    event.preventDefault();
    enter();
    return true;
  }
  return false;
}

// ---------- while you were away ----------
async function missedOpened(win) {
  $(".wb", win).replaceChildren();
  try {
    const items = await getMissed();
    const body = items.length
      ? items
          .map((m) => {
            const p = person(m.from);
            return `<div class="wbrow" role="button" tabindex="0" data-kind="${m.kind}" data-from="${esc(m.from)}"><span class="bi m ${p.color}">${esc(p.emoji)}</span><div class="txt"><span class="n ${p.color}">${esc(m.from)}</span><span class="say">${esc(m.text)}</span></div><span class="tm">${clock(m.at)}</span></div>`;
          })
          .join("")
      : "";
    $(".wb", win).innerHTML =
      `<p class="lead">${items.length ? `${plural(items.length, "message", "messages")} waited for you.` : "Nothing waited for you."}</p>${body}` +
      `<div class="wbend"><span>${items.length ? "That's everything." : "All quiet."}</span><a class="btn go" href="#here">Done</a></div>`;
  } catch (error) {
    $(".wb", win).innerHTML =
      `<p class="lead">Could not load your messages. ${esc(error.message)}</p><div class="wbend"><span></span><a class="btn go" href="#here">Done</a></div>`;
  }
}
async function done(win) {
  close(win);
  try {
    await clearMissed();
  } catch {
    /* it stays in the list */
  }
}
function missedClick(event, win) {
  const row = event.target.closest(".wbrow");
  if (row) {
    if (row.dataset.kind === "page" && row.dataset.from === "noorlights")
      open(winBy("noorlights page"));
    else if (row.dataset.kind === "page")
      toast(`<b>${esc(row.dataset.from)}</b> signed your guestbook.`);
    else im(row.dataset.from);
    return true;
  }
  if (event.target.closest("a.btn")) return (done(win), true);
  return false;
}

// ---------- sign off ----------
async function signOffOpened(win) {
  try {
    const me = await getMe();
    $(".notefield", win).textContent = me.signOffMessage;
  } catch {
    /* keep the drawn message */
  }
}
function signOffClick(event, win) {
  const a = event.target.closest("a.btn");
  if (!a) return false;
  if (lbl(a) === "Stay") close(win);
  else signOff();
  return true;
}

// ---------- registry ----------
// os.js swallows Escape before it asks the apps, so listen here.
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || desk.hidden) return;
  const win = event.target.closest?.("#desk > .win") ?? null;
  const z = (w) => Number(w.style.getPropertyValue("--z") || 0);
  const topmost =
    win ||
    $$("#desk > .win", desk)
      .filter((w) => !w.hidden && !w.classList.contains("min"))
      .sort((x, y) => z(y) - z(x))[0];
  const label = topmost?.getAttribute("aria-label") ?? "";
  if (label === "Friend list" && $(".status-menu", topmost)) {
    closeStatusMenu();
    $(".pill", topmost).focus();
  } else if (label.startsWith("IM with ") && event.target.matches("input"))
    event.target.blur();
  else if (label === "Away message window" || label === "Sign off window")
    close(topmost);
  else if (label === "While you were away") done(topmost);
});

const labelOf = (win) => win.getAttribute("aria-label");
const byLabel = {
  "Friend list": {
    mounted: listMounted,
    opened: listOpened,
    closed: listClosed,
    click: listClick,
    key: listKey,
    input: listInput
  },
  "Away message window": {
    opened: awayOpened,
    click: awayClick,
    key: (e, w) =>
      noteKey(e, w, goAway) ||
      (e.key === " " &&
        e.target.matches(".chip") &&
        (e.preventDefault(), e.target.click(), true)),
    input: (e, w) =>
      e.target.matches(".notefield") && setAwayText(w, e.target.textContent)
  },
  "While you were away": {
    opened: missedOpened,
    click: missedClick,
    key: (e) =>
      e.key === "Enter" &&
      e.target.matches(".wbrow") &&
      (e.target.click(), true)
  },
  "Sign off window": {
    opened: signOffOpened,
    click: signOffClick,
    key: (e, w) => noteKey(e, w, () => {})
  }
};
const spec = (win) =>
  labelOf(win).startsWith("IM with ") ? IM : byLabel[labelOf(win)];
const call =
  (hook) =>
  (...args) => {
    const win = args[args.length - 1];
    return Boolean(spec(win)?.[hook]?.(...args));
  };

register({
  name: "people",
  owns: (label) => label in byLabel || label.startsWith("IM with "),
  mount: (win) => spec(win)?.mounted?.(win),
  open: (win) => spec(win)?.opened?.(win),
  close: (win) => spec(win)?.closed?.(win),
  click: call("click"),
  submit: call("submit"),
  key: call("key"),
  input: call("input")
});

export { imName };
