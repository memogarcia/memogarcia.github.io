// The wowo desktop shell: routes events to the app that owns each window
// (static/apps/), and handles what belongs to the desktop itself: the menu,
// generic window links, dragging, the taskbar and the sign on screen.
import { wire, $, desk, login, saver, menu, home, phone, TASKBAR, winBy, APPS, MENU_LABELS, home_pos, allWins, place, move, open, focus, close, closeMenu, toggleMenu, soundsOn, setSounds } from "./desk.js";
import { readPeople, goAway, comeBack, signOff, signOn } from "./talk.js";
import { dispatch, mountAll } from "./apps/index.js";
import { addGrips, toggleMax, refit } from "./resize.js";
import { addControls } from "./chrome.js";

// Links no app handled: close buttons, and links that open another app.
function linkAction(a, hash) {
  const label = a.textContent.trim();
  const win = a.closest("#desk > .win");
  if (a.classList.contains("x")) {
    if (label === "SIGN OFF") return open(winBy("Sign off window"));
    return close(win);
  }
  // Menu rows start with an icon; match on the words.
  const words = label.replace(/^[^\p{L}]+/u, "");
  if (a.closest(".menu") && MENU_LABELS[words]) hash = MENU_LABELS[words];
  if (hash === "#apps") return toggleMenu();
  if (hash === "#saver") return goAway();
  if (hash === "#sign-on") return signOff();
  if (hash === "#room") {
    open(winBy("Rooms"), { focus: false });
    return open(winBy(APPS["#room"]));
  }
  if (APPS[hash]) return open(winBy(APPS[hash]));
}

// ---------- events ----------
desk.addEventListener("click", (event) => {
  const target = event.target;
  if (!target.closest(".menu, .home")) closeMenu();
  // A registered app owns everything inside its windows.
  const owner = target.closest("#desk > .win");
  if (owner && dispatch("click", owner, event)) {
    if (target.closest("a[href^='#']")) event.preventDefault();
    return;
  }
  const a = target.closest("a[href^='#']");
  if (a) {
    event.preventDefault();
    linkAction(a, a.getAttribute("href"));
  }
});

desk.addEventListener("submit", (event) => {
  event.preventDefault();
  dispatch("submit", event.target.closest("#desk > .win"), event);
});

desk.addEventListener("keydown", (event) => {
  if (dispatch("key", event.target.closest("#desk > .win"), event)) return;
  if (event.key === "Escape") closeMenu();
});

desk.addEventListener("pointerdown", (event) => {
  const win = event.target.closest("#desk > .win");
  if (win?.classList.contains("dim")) focus(win);
  const bar = event.target.closest(".win > .bar");
  if (!bar || phone.matches || event.button !== 0 || event.target.closest("a, button, input")) return;
  if (win.classList.contains("max")) return;
  // Drag on the compositor: move with a transform, commit the spot on release.
  const startX = win.offsetLeft;
  const startY = win.offsetTop;
  const dx = event.clientX - startX;
  const dy = event.clientY - startY;
  const maxX = desk.clientWidth - win.offsetWidth - 4;
  const maxY = desk.clientHeight - TASKBAR - Math.min(win.offsetHeight, desk.clientHeight - TASKBAR - 8) - 4;
  let x = startX;
  let y = startY;
  let frame = 0;
  try {
    bar.setPointerCapture(event.pointerId);
  } catch {
    /* synthetic or stale pointer */
  }
  desk.classList.add("dragging");
  win.classList.add("moving");
  const onMove = (e) => {
    x = Math.max(4, Math.min(e.clientX - dx, maxX));
    y = Math.max(4, Math.min(e.clientY - dy, maxY));
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        win.style.transform = `translate3d(${x - startX}px, ${y - startY}px, 0)`;
      });
    }
  };
  const onUp = () => {
    cancelAnimationFrame(frame);
    desk.classList.remove("dragging");
    win.classList.remove("moving");
    win.style.transform = "";
    move(win, x, y);
    bar.removeEventListener("pointermove", onMove);
    bar.removeEventListener("pointerup", onUp);
    bar.removeEventListener("pointercancel", onUp);
    home_pos.set(win, {
      ...home_pos.get(win),
      x: (x / desk.clientWidth) * 1160,
      y: (y / (desk.clientHeight - TASKBAR)) * 680,
    });
  };
  bar.addEventListener("pointermove", onMove);
  bar.addEventListener("pointerup", onUp);
  bar.addEventListener("pointercancel", onUp);
});

// Double-click a title bar to send it back where it started.
// Double-click a title bar to maximize the window, and again to restore it.
desk.addEventListener("dblclick", (event) => {
  const bar = event.target.closest("#desk > .win > .bar");
  if (bar && !event.target.closest("a, button, input")) toggleMax(bar.parentElement);
});

home.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleMenu();
});
$(".snd", desk).addEventListener("click", (event) => {
  setSounds(!soundsOn());
  event.currentTarget.setAttribute("aria-pressed", String(soundsOn()));
});

login.addEventListener("click", (event) => {
  const a = event.target.closest("a[href^='#']");
  if (a) {
    event.preventDefault();
    setSounds($(".check .box", login)?.textContent === "✓");
    $(".snd", desk).setAttribute("aria-pressed", String(soundsOn()));
    return signOn();
  }
  const check = event.target.closest(".check");
  if (check) {
    const box = $(".box", check);
    box.textContent = box.textContent === "✓" ? "" : "✓";
  }
});

login.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.matches("input[name=screen]")) {
    event.preventDefault();
    setSounds($(".check .box", login)?.textContent === "✓");
    signOn();
  }
});

for (const type of ["pointerdown", "keydown"]) saver.addEventListener(type, comeBack);
document.addEventListener("keydown", () => {
  if (!saver.hidden) comeBack();
});

addEventListener("resize", () => {
  for (const w of allWins()) if (!w.hidden && !refit(w)) place(w);
});

desk.addEventListener("input", (event) => dispatch("input", event.target.closest("#desk > .win"), event));
desk.addEventListener("os:open", (event) => {
  addGrips(event.target);
  addControls(event.target);
  refit(event.target);
  dispatch("open", event.target);
  addControls(event.target);
});
desk.addEventListener("os:close", (event) => dispatch("close", event.target));

// ---------- start ----------
wire(desk);
readPeople();
mountAll(allWins());
for (const w of allWins()) w.hidden = true;
menu.hidden = true;
$(".sw", login)?.setAttribute("title", "The preview has one screen name: june.bug");
login.hidden = false;
$(".btn.go", login)?.focus();
