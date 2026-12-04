// Window chrome and the small built-in apps.
//
// - Every window gets three title bar buttons: minimize, maximize, close.
//   The close button is the window's own `.bar a.x` link, restyled, so apps
//   that read its words ("LEAVE ROOM", "CANCEL") keep working.
// - Cut and Typewriter (memo.mx/tools) open inside a window, with a link to
//   the full page.
// - "Stay on wowo" asks for permanent access: it sends the screen name and
//   email to the wowo waiting list at wowo.social/join.
import { $, $$, desk, menu, home_pos, focus, minimize, open, close, winBy, allWins, esc } from "./desk.js";
import { toggleMax } from "./resize.js";
import { ME } from "./api/mock.js";

// ---------- title bar buttons ----------
const CLOSE_WORDS = "CLOSE";

/** Gives a window its minimize, maximize and close buttons, once. */
export function addControls(win) {
  const bar = $(":scope > .bar", win);
  if (!bar || $(":scope > .wc", bar)) return;
  let x = $(":scope > a.x", bar);
  if (!x) {
    x = document.createElement("a");
    x.className = "x";
    x.href = "#here";
    x.textContent = CLOSE_WORDS;
  }
  x.title = x.textContent.trim() === CLOSE_WORDS ? "Close" : cap(x.textContent.trim());
  const wc = document.createElement("span");
  wc.className = "wc";
  wc.innerHTML =
    `<button type="button" class="wc-min" title="Minimize" aria-label="Minimize"></button>` +
    `<button type="button" class="wc-max" title="Maximize" aria-label="Maximize"></button>`;
  wc.append(x);
  bar.append(wc);
}
const cap = (s) => s.charAt(0) + s.slice(1).toLowerCase();

// The buttons act before any app sees the click.
desk.addEventListener(
  "click",
  (event) => {
    const b = event.target.closest(".bar .wc-min, .bar .wc-max");
    if (!b) return;
    event.stopPropagation();
    event.preventDefault();
    const win = b.closest("#desk > .win");
    if (!win) return;
    if (b.classList.contains("wc-min")) minimize(win);
    else {
      toggleMax(win);
      b.title = win.classList.contains("max") ? "Restore" : "Maximize";
    }
  },
  true,
);

// Apps rebuild their windows; put the buttons back when a bar is replaced.
new MutationObserver(() => {
  for (const win of allWins()) if (!win.hidden) addControls(win);
}).observe(desk, { childList: true, subtree: true });

// A click inside a frame never reaches the desk: raise its window anyway.
addEventListener("blur", () => {
  setTimeout(() => {
    const f = document.activeElement;
    const win = f?.tagName === "IFRAME" && f.closest("#desk > .win");
    if (win && win.classList.contains("dim")) focus(win);
  });
});

// ---------- windows made here ----------
function makeWin({ label, color, icon, title, w, h, x, y, body, cls = "" }) {
  const win = document.createElement("section");
  win.className = `win ${cls} ${color}`.trim();
  win.setAttribute("aria-label", label);
  win.style.cssText = `--x:${x}px;--y:${y}px;--w:${w}px;--h:${h}px;--z:2`;
  win.innerHTML = `<div class="bar"><span class="bi ${color}">${icon}</span><span class="ttl">${esc(title)}</span><a class="x" href="#here">CLOSE</a></div>${body}`;
  win.hidden = true;
  desk.insertBefore(win, menu);
  return win;
}

// Cut and Typewriter: the real tools, framed. The frame loads on first open.
const TOOLS = [
  { label: "Cut", icon: "✂️", color: "c-pink", path: "/tools/cut/", url: "https://memo.mx/tools/cut", w: 980, h: 600, x: 60, y: 30 },
  { label: "Typewriter", icon: "⌨️", color: "c-sun", path: "/tools/typewriter/", url: "https://memo.mx/tools/typewriter/", w: 820, h: 580, x: 140, y: 50 },
];
for (const t of TOOLS) {
  const win = makeWin({
    label: t.label,
    color: t.color,
    icon: t.icon,
    title: t.label,
    w: t.w,
    h: t.h,
    x: t.x,
    y: t.y,
    cls: "tool wide",
    body:
      `<div class="addr"><span class="url">${esc(t.url.replace(/^https:\/\//, ""))}</span>` +
      `<a class="btn" href="${t.url}" target="_blank" rel="noopener">Open full page ↗</a></div>` +
      `<div class="tool-frame"><iframe title="${esc(t.label)}" data-src="${t.path}" allow="autoplay; fullscreen; clipboard-write"></iframe></div>`,
  });
  win.addEventListener("os:open", () => {
    const f = $("iframe", win);
    if (!f.getAttribute("src")) f.src = f.dataset.src;
  });
}

// ---------- Why wowo: a short letter about what wowo is for ----------
makeWin({
  label: "Why wowo",
  color: "c-sun",
  icon: "💌",
  title: "Why wowo",
  w: 460,
  h: 560,
  x: 260,
  y: 40,
  cls: "why-win",
  body: `<div class="why-text">
    <h2>Why wowo</h2>
    <p>wowo is for being with your friends when you want to be, and not the rest of the time.</p>
    <p>You sign on, and your friends see you're here. You sign off, and you're gone. Nobody counts your followers. Nothing ranks you. No feed refills itself while you're away.</p>
    <h3>Remember when the internet was a place you went?</h3>
    <p>The computer lived in one room. You sat down after school, after dinner, after everyone else was done with the phone line. The modem screeched for half a minute, and then you were in.</p>
    <p>The buddy list filled up one door creak at a time. You knew who was on before anyone typed a word. Someone's away message said they were at practice, back at 7. Someone else had a line from a song they couldn't stop playing. You read them all, like checking the lit windows on your street.</p>
    <p>You talked for hours about nothing. You made a page with a background that hurt to look at, and your friends signed the guestbook. Then someone needed the phone, or it got late, and you signed off. The door closed. That was it until tomorrow.</p>
    <p>Nothing followed you to bed. Your friends were still there the next day.</p>
    <h3>So wowo is about presence</h3>
    <p>You see who is here right now, and they see you. Away means away. Signed off means signed off, and your messages wait until you're back.</p>
    <p>It's a small world on purpose.</p>
    <h3>Why it resets every hour</h3>
    <p>We're testing wowo. While we do, it resets every 60 minutes, on the hour: everyone signs off, the friend list empties, and the next hour starts fresh. The countdown in the bottom right shows how long is left. To keep your screen name for when wowo opens for good, use Stay on wowo.</p>
    <p class="why-sign">Sign on when you want company. Sign off when you don't. Your friends will wait.</p>
  </div>`,
});

// ---------- Stay on wowo: ask for permanent access ----------
const JOIN_URL = "https://wowo.social/join";
const access = makeWin({
  label: "Stay on wowo",
  color: "c-lime",
  icon: "🔑",
  title: "Stay on wowo",
  w: 380,
  h: 0,
  x: 400,
  y: 70,
  body: `
    <form class="acc" method="post" action="${JOIN_URL}" target="_blank" rel="noopener">
      <p class="acc-lead">The preview forgets everyone at the top of the hour. Keep your screen name for good when wowo opens.</p>
      <label><span class="lbl">Screen name to keep</span><input class="field" name="screen_name" maxlength="20" required autocomplete="nickname" autocapitalize="none" spellcheck="false"></label>
      <label><span class="lbl">Email</span><input class="field" type="email" name="email" maxlength="200" required autocomplete="email" placeholder="you@example.com"></label>
      <input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="acc-hp">
      <p class="acc-small">One email when your name is ready. Nothing else. <a href="https://wowo.social/privacy" target="_blank" rel="noopener">Privacy</a></p>
      <p class="acc-done" role="status" hidden></p>
      <div class="foot"><a class="btn" href="#here">Not now</a><button class="btn go" type="submit">Keep my name</button></div>
    </form>`,
});
access.style.removeProperty("--h");
access.addEventListener("os:open", () => {
  const name = $("input[name=screen_name]", access);
  if (!name.value) name.value = ME.screenName;
  $(".acc-done", access).hidden = true;
});
// os.js prevents every submit on the desk; this one must reach wowo.social.
access.addEventListener("submit", (event) => {
  event.stopPropagation();
  const form = event.target;
  if (!form.checkValidity()) return;
  const done = $(".acc-done", form);
  done.textContent = "Sent. A new tab shows your place on the list.";
  done.hidden = false;
}, true);
// "Not now" closes the window. The desk handler sees `#here` on a non-x link
// and would open the friend list; close here instead.
access.addEventListener("click", (event) => {
  const a = event.target.closest(".foot a.btn");
  if (!a) return;
  event.preventDefault();
  event.stopPropagation();
  close(access);
});

// ---------- desktop icons and menu rows ----------
const LAUNCH = {
  "#cut": "Cut",
  "#typewriter": "Typewriter",
  "#video": "Winamp Video",
  "#why": "Why wowo",
  "#stay": "Stay on wowo",
};
desk.addEventListener(
  "click",
  (event) => {
    const a = event.target.closest(`.icons a, .menu a`);
    const label = a && LAUNCH[a.getAttribute("href")];
    if (!label) return;
    event.preventDefault();
    event.stopPropagation();
    menu.hidden = true;
    $(".taskbar .home", desk)?.classList.remove("open");
    open(winBy(label));
  },
  true,
);

export { access };
