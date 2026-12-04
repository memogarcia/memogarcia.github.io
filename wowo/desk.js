// The wowo preview desktop: windows, taskbar, menu, toasts, sound, clock.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const desk = $("#desk");
export const login = $("#login");
export const saver = $("#saver");
export const tasks = $(".tasks", desk);
export const toasts = $(".os-toasts", desk);
export const menu = $(".menu", desk);
export const home = $(".taskbar .home", desk);
export const phone = matchMedia("(max-width: 759px)");
export const TASKBAR = 40;

// ---------- sound: tiny synth chimes, no audio files ----------
let sounds = true;
export const soundsOn = () => sounds;
export function setSounds(on) {
  sounds = on;
}
export let audio;
export function chime(notes) {
  if (!sounds) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    let t = audio.currentTime + 0.01;
    for (const [freq, len] of notes) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + len + 0.02);
      t += len * 0.7;
    }
  } catch {
    /* no audio, no problem */
  }
}
export const DOOR_OPEN = [[523, 0.16], [784, 0.26]];
export const DOOR_SHUT = [[784, 0.16], [440, 0.3]];
export const BLIP = [[880, 0.09], [1175, 0.12]];
/** A buzz: a low, rattly wobble. */
export const BUZZ = [[196, 0.07], [247, 0.07], [196, 0.07], [247, 0.07], [196, 0.07], [247, 0.1]];

// ---------- windows ----------
export function winBy(label) {
  return $(`.win[aria-label="${label}"]`, desk);
}
export const APPS = {
  "#here": "Friend list",
  "#page": "noorlights page",
  "#find": "wowo directory",
  "#my-page": "My page editor",
  "#photos": "Shared photos",
  "#music": "Music",
  "#plans": "Plans",
  "#boards": "Boards",
  "#app-maker": "App maker",
  "#away": "Away message window",
  "#sign-off": "Sign off window",
  "#room": "Chat room: film photo ring",
};
export const MENU_LABELS = { "Music": "#music", "Plans": "#plans", "Photos": "#photos" };
export let top = 10;
export const home_pos = new WeakMap();

export function allWins() {
  return $$(":scope > .win", desk);
}
export function isOpen(win) {
  return win && !win.hidden && !win.classList.contains("min");
}
export function focused() {
  return allWins().find((w) => isOpen(w) && !w.classList.contains("dim"));
}

export function place(win) {
  const W = desk.clientWidth;
  const H = desk.clientHeight - TASKBAR;
  const style = win.getAttribute("style") || "";
  const num = (name, fallback) => {
    const m = style.match(new RegExp(`--${name}:\\s*(-?\\d+)px`));
    return m ? Number(m[1]) : fallback;
  };
  if (!home_pos.has(win)) home_pos.set(win, { x: num("x", 200), y: num("y", 60), w: num("w", 360), h: num("h", 0) });
  const p = home_pos.get(win);
  const w = Math.min(p.w, W - 16);
  win.style.setProperty("--w", `${w}px`);
  if (p.h) win.style.setProperty("--h", `${Math.min(p.h, H - 16)}px`);
  const h = win.offsetHeight || p.h || 300;
  const x = Math.round((p.x / 1160) * W);
  const y = Math.round((p.y / 680) * H);
  move(win, x, y, w, h);
}
export function move(win, x, y, w = win.offsetWidth, h = win.offsetHeight) {
  const W = desk.clientWidth;
  const H = desk.clientHeight - TASKBAR;
  x = Math.max(4, Math.min(x, W - w - 4));
  y = Math.max(4, Math.min(y, H - Math.min(h, H - 8) - 4));
  win.style.setProperty("--x", `${x}px`);
  win.style.setProperty("--y", `${y}px`);
}

export function open(win, { focus: doFocus = true } = {}) {
  if (!win) return;
  // A window opening quietly (an incoming IM) leaves your menu alone.
  if (doFocus) closeMenu();
  const wasHidden = win.hidden;
  win.hidden = false;
  win.classList.remove("min");
  win.classList.remove("closing", "minimizing");
  if (wasHidden) {
    place(win);
    win.classList.remove("opening");
    void win.offsetWidth;
    win.classList.add("opening");
    win.dispatchEvent(new CustomEvent("os:open", { bubbles: true }));
  }
  if (doFocus) focus(win);
  else renderTasks();
}
// Plays a short exit animation, then runs `done`. Never waits more than 200 ms.
function leave(win, cls, done) {
  if (win.classList.contains(cls)) return;
  win.classList.remove("opening");
  win.classList.add(cls);
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    // Opened again before the exit finished: stay open.
    if (!win.classList.contains(cls)) return;
    win.classList.remove(cls);
    done();
  };
  win.addEventListener("animationend", finish, { once: true });
  setTimeout(finish, 200);
}
export function focus(win) {
  for (const w of allWins()) w.classList.toggle("dim", w !== win);
  win.style.setProperty("--z", String(++top));
  renderTasks();
  const field = $("input.field, [contenteditable]", win);
  if (field && !phone.matches && win.contains(document.activeElement) === false && field.closest(".compose")) {
    field.focus({ preventScroll: true });
  }
}
export function close(win) {
  if (!win || win.hidden) return;
  win.dispatchEvent(new CustomEvent("os:close", { bubbles: true }));
  const finish = () => {
    win.hidden = true;
    win.classList.remove("min");
    if (win.dataset.im || win.dataset.temp) win.remove();
    focusTopmost();
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
  else leave(win, "closing", finish);
}
export function minimize(win) {
  leave(win, "minimizing", () => {
    win.classList.add("min");
    focusTopmost();
  });
}
export function focusTopmost() {
  const shown = allWins().filter(isOpen);
  shown.sort((a, b) => Number(b.style.getPropertyValue("--z") || 0) - Number(a.style.getPropertyValue("--z") || 0));
  if (shown[0]) focus(shown[0]);
  else renderTasks();
}
export function title(win) {
  return ($(".ttl", win) || {}).textContent || win.getAttribute("aria-label");
}
let lastTasks = "";
export function renderTasks() {
  const current = focused();
  const shown = allWins().filter((w) => !w.hidden);
  const key = shown.map((w) => `${title(w)}|${w === current && isOpen(w)}`).join("/");
  if (key === lastTasks) return;
  lastTasks = key;
  tasks.replaceChildren(
    ...shown.map((w) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "item" + (w === current && isOpen(w) ? " on" : "");
        b.textContent = title(w);
        b.addEventListener("click", () => {
          if (w === current && isOpen(w)) minimize(w);
          else open(w);
        });
        return b;
      }),
  );
}

// Apps retitle their windows after they render; keep the taskbar in step.
let retitle = 0;
new MutationObserver((records) => {
  if (retitle || !records.some((r) => (r.target.parentElement ?? r.target).closest?.(".bar .ttl"))) return;
  retitle = requestAnimationFrame(() => {
    retitle = 0;
    renderTasks();
  });
}).observe(desk, { subtree: true, childList: true, characterData: true });

// ---------- start menu ----------
export function closeMenu() {
  menu.hidden = true;
  home.classList.remove("open");
  home.setAttribute("aria-expanded", "false");
}
export function toggleMenu() {
  const show = menu.hidden;
  closeMenu();
  if (show) {
    menu.hidden = false;
    home.classList.add("open");
    home.setAttribute("aria-expanded", "true");
    menu.style.zIndex = String(++top + 1000);
  }
}

// ---------- toasts ----------
export function toast(html, { door, onClick, ms = 4200 } = {}) {
  const t = document.createElement("div");
  t.className = "os-toast";
  t.innerHTML = (door ? `<svg class="px"><use href="#px-door-${door}"/></svg>` : "") + `<div>${html}</div>`;
  t.addEventListener("click", () => {
    t.remove();
    if (onClick) onClick();
  });
  toasts.append(t);
  setTimeout(() => t.remove(), ms);
}
export const esc = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- clock ----------
export const clock = $(".clock", desk);
export function tick() {
  clock.textContent = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
tick();
setInterval(tick, 15000);

// Parts the mock draws as text become real inputs.
export function wire(root) {
  // Fields that were drawn as text become real inputs.
  for (const span of $$("span.field", root)) {
    const input = document.createElement("input");
    input.className = span.className;
    if (span.getAttribute("style")) input.setAttribute("style", span.getAttribute("style"));
    const text = span.textContent.trim();
    if (span.classList.contains("ph")) input.placeholder = text;
    else input.value = text;
    input.setAttribute("aria-label", text || "Text");
    span.replaceWith(input);
  }
  for (const note of $$(".notefield", root)) {
    note.setAttribute("contenteditable", "plaintext-only");
    note.setAttribute("role", "textbox");
    $(".caret", note)?.remove();
  }
  for (const form of $$("form.compose", root)) {
    form.removeAttribute("action");
    for (const h of $$("input[type=hidden]", form)) h.remove();
  }
}
