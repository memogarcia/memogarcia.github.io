// Resizing and maximizing windows. Every top-level window gets eight grips
// (edges and corners). Dragging one changes the window's size and position;
// double-clicking a title bar maximizes it, and again restores it.
import { desk, phone, TASKBAR, home_pos, focus } from "./desk.js";

const MIN_W = 240;
const MIN_H = 160;
const DIRS = ["n", "e", "s", "w", "ne", "se", "sw", "nw"];

/** Adds the grips to a window once. */
export function addGrips(win) {
  if (win.querySelector(":scope > .rz")) return;
  for (const dir of DIRS) {
    const grip = document.createElement("i");
    grip.className = `rz rz-${dir}`;
    grip.dataset.dir = dir;
    grip.setAttribute("aria-hidden", "true");
    win.append(grip);
  }
}

function area() {
  return { W: desk.clientWidth, H: desk.clientHeight - TASKBAR };
}

/** Saves the window's current box as its home, in the 1160×680 design space. */
function remember(win, x, y, w, h) {
  const { W, H } = area();
  home_pos.set(win, { x: (x / W) * 1160, y: (y / H) * 680, w, h });
}

function setBox(win, x, y, w, h) {
  win.style.setProperty("--x", `${Math.round(x)}px`);
  win.style.setProperty("--y", `${Math.round(y)}px`);
  win.style.setProperty("--w", `${Math.round(w)}px`);
  win.style.setProperty("--h", `${Math.round(h)}px`);
}

desk.addEventListener("pointerdown", (event) => {
  const grip = event.target.closest(".rz");
  if (!grip || phone.matches || event.button !== 0) return;
  const win = grip.parentElement;
  if (win.classList.contains("max")) return;
  event.preventDefault();
  event.stopPropagation();
  focus(win);
  const dir = grip.dataset.dir;
  const { W, H } = area();
  const start = { x: win.offsetLeft, y: win.offsetTop, w: win.offsetWidth, h: win.offsetHeight };
  const from = { x: event.clientX, y: event.clientY };
  let box = { ...start };
  let frame = 0;
  try {
    grip.setPointerCapture(event.pointerId);
  } catch {
    /* synthetic pointer */
  }
  desk.classList.add("resizing", `resizing-${dir}`);
  win.classList.add("sizing");

  const onMove = (e) => {
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    let { x, y, w, h } = start;
    if (dir.includes("e")) w = Math.min(Math.max(start.w + dx, MIN_W), W - start.x - 4);
    if (dir.includes("s")) h = Math.min(Math.max(start.h + dy, MIN_H), H - start.y - 4);
    if (dir.includes("w")) {
      x = Math.min(Math.max(start.x + dx, 4), start.x + start.w - MIN_W);
      w = start.w + (start.x - x);
    }
    if (dir.includes("n")) {
      y = Math.min(Math.max(start.y + dy, 4), start.y + start.h - MIN_H);
      h = start.h + (start.y - y);
    }
    box = { x, y, w, h };
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        setBox(win, box.x, box.y, box.w, box.h);
      });
    }
  };
  const onUp = () => {
    cancelAnimationFrame(frame);
    setBox(win, box.x, box.y, box.w, box.h);
    remember(win, box.x, box.y, box.w, box.h);
    desk.classList.remove("resizing", `resizing-${dir}`);
    win.classList.remove("sizing");
    grip.removeEventListener("pointermove", onMove);
    grip.removeEventListener("pointerup", onUp);
    grip.removeEventListener("pointercancel", onUp);
    win.dispatchEvent(new CustomEvent("os:resize", { bubbles: true }));
  };
  grip.addEventListener("pointermove", onMove);
  grip.addEventListener("pointerup", onUp);
  grip.addEventListener("pointercancel", onUp);
});

/** Maximizes a window to the whole desk, or restores it. */
export function toggleMax(win) {
  if (phone.matches) return;
  if (win.classList.contains("max")) {
    const before = JSON.parse(win.dataset.restore || "null");
    win.classList.remove("max");
    if (before) {
      setBox(win, before.x, before.y, before.w, before.h);
      if (!before.fixedH) win.style.removeProperty("--h");
    }
  } else {
    const fixedH = win.style.getPropertyValue("--h") !== "";
    win.dataset.restore = JSON.stringify({
      x: win.offsetLeft,
      y: win.offsetTop,
      w: win.offsetWidth,
      h: win.offsetHeight,
      fixedH,
    });
    const { W, H } = area();
    win.classList.add("max");
    setBox(win, 0, 0, W, H);
  }
  focus(win);
  win.dispatchEvent(new CustomEvent("os:resize", { bubbles: true }));
}

/** Keeps a maximized window filling the desk when the browser resizes. */
export function refit(win) {
  if (!win.classList.contains("max")) return false;
  const { W, H } = area();
  setBox(win, 0, 0, W, H);
  return true;
}
