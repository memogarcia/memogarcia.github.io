// Music app controls: the volume, balance, seek and EQ sliders (pointer and
// keyboard), playlist clicks and keys, double-click to play, and dropping
// files on the window.
import { $, $$, toast, esc } from "../desk.js";
import * as audio from "./winamp-audio.js";
import { BANDS } from "./winamp-audio.js";
import { drawEqGraph } from "./winamp-draw.js";
import { popMenu, PRESETS } from "./winamp-ui.js";
import { pl, display, fmt, selectClick, moveSel, firstSelected, listAction, renderList, reveal } from "./winamp-playlist.js";
import { s, flash, save, startLoop, playIndex, addFiles, paintInfo } from "./media-music.js";

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
// Green when low, red when high, like the skin's color-shifting bars.
const hue = (f) => `hsl(${Math.round(clamp(f) * 120)} 85% 42%)`;
const pad = (n) => String(Math.floor(n)).padStart(2, "0");
const mmss = (sec) => `${pad(sec / 60)}:${pad(sec % 60)}`;
const signed = (db) => `${db > 0 ? "+" : ""}${db.toFixed(1)}`;
const bandName = (i) => (BANDS[i] >= 1000 ? `${BANDS[i] / 1000}KHZ` : `${BANDS[i]}HZ`);

function balanceMsg(b) {
  if (!b) return "BALANCE: CENTER";
  return `BALANCE: ${Math.round(Math.abs(b) * 100)}% ${b < 0 ? "LEFT" : "RIGHT"}`;
}

/** Puts every slider thumb (and the EQ graph and lights) where the sound is. */
export function paintSliders(win) {
  const a = audio.settings();
  const vol = $(".wa-vol", win);
  const vx = Math.round(a.volume * (68 - 14));
  $(".wa-thumb", vol).style.setProperty("--x", `${vx}px`);
  vol.style.setProperty("--fill", `${vx + 7}px`);
  vol.style.setProperty("--c", hue(1 - a.volume));
  vol.setAttribute("aria-valuenow", String(Math.round(a.volume * 100)));
  const bal = $(".wa-bal", win);
  $(".wa-thumb", bal).style.setProperty("--x", `${Math.round(((a.balance + 1) / 2) * (38 - 14))}px`);
  bal.style.setProperty("--c", hue(1 - Math.abs(a.balance)));
  bal.setAttribute("aria-valuenow", String(Math.round(a.balance * 100)));
  for (const el of $$(".wa-eqs", win)) {
    const db = el.dataset.slider === "preamp" ? a.preamp : a.bands[Number(el.dataset.i)];
    const y = Math.round(((12 - db) / 24) * (63 - 11));
    $(".wa-thumb", el).style.setProperty("--y", `${y}px`);
    el.style.setProperty("--top", `${y + 5}px`);
    el.style.setProperty("--c", hue((12 - db) / 24));
    el.setAttribute("aria-valuenow", db.toFixed(1));
  }
  $(".wa-eqon", win).setAttribute("aria-pressed", String(a.eqOn));
  $(".wa-eqauto", win).setAttribute("aria-pressed", String(s.auto));
  drawEqGraph($(".wa-eqgraph", win), a.preamp, a.bands);
}

function setEq(el, db) {
  db = clamp(Math.round(db * 10) / 10, -12, 12);
  if (el.dataset.slider === "preamp") {
    audio.setPreamp(db);
    return `PREAMP: ${signed(db)} DB`;
  }
  const i = Number(el.dataset.i);
  audio.setBand(i, db);
  return `EQ: ${bandName(i)}: ${signed(db)} DB`;
}

function setFromPointer(el, event) {
  const kind = el.dataset.slider;
  const box = el.getBoundingClientRect();
  const k = box.width / el.offsetWidth || 1;
  if (kind === "band" || kind === "preamp") {
    const f = clamp(((event.clientY - box.top) / k - 5.5) / (63 - 11));
    let db = 12 - 24 * f;
    if (Math.abs(db) < 0.8) db = 0;
    s.drag = { msg: setEq(el, db) };
  } else {
    const thumb = kind === "seek" ? 29 : 14;
    const f = clamp(((event.clientX - box.left) / k - thumb / 2) / (el.offsetWidth - thumb));
    if (kind === "volume") {
      audio.setVolume(f);
      s.drag = { msg: `VOLUME: ${Math.round(f * 100)}%` };
    } else if (kind === "balance") {
      audio.setBalance(f * 2 - 1);
      s.drag = { msg: balanceMsg(audio.settings().balance) };
    } else {
      const d = audio.duration();
      s.drag = { seek: f * d, msg: `SEEK TO: ${mmss(f * d)}/${mmss(d)} (${Math.round(f * 100)}%)` };
    }
  }
  paintSliders(s.win);
  startLoop();
}

function startDrag(el, event) {
  const kind = el.dataset.slider;
  if (kind === "seek" && !(audio.duration() && s.status !== "stop")) return;
  event.preventDefault();
  el.focus({ preventScroll: true });
  el.classList.add("drag");
  const move = (e) => setFromPointer(el, e);
  const up = () => {
    el.classList.remove("drag");
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    const drag = s.drag;
    s.drag = null;
    if (drag?.seek != null) audio.seek(drag.seek);
    if (drag?.msg) flash(drag.msg, 700);
    save();
  };
  try {
    el.setPointerCapture(event.pointerId);
  } catch {
    /* synthetic pointer */
  }
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  move(event);
}

/** Arrow keys on a focused slider. */
export function sliderKey(event, win) {
  const el = event.target.closest("[data-slider]");
  const dir = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
  if (!el || !dir || event.ctrlKey || event.metaKey) return false;
  const a = audio.settings();
  const kind = el.dataset.slider;
  let msg;
  if (kind === "volume") {
    audio.setVolume(a.volume + dir * 0.02);
    msg = `VOLUME: ${Math.round(audio.settings().volume * 100)}%`;
  } else if (kind === "balance") {
    audio.setBalance(a.balance + dir * 0.05);
    msg = balanceMsg(audio.settings().balance);
  } else if (kind === "seek") {
    audio.seek(audio.time() + dir * 5);
    msg = "";
  } else {
    msg = setEq(el, (kind === "preamp" ? a.preamp : a.bands[Number(el.dataset.i)]) + dir);
  }
  paintSliders(win);
  if (msg) flash(msg);
  save();
  return true;
}

/** Repaints selection without rebuilding rows (keeps double-click working). */
function paintSel(win) {
  for (const li of $$(".wa-list li[data-i]", win)) {
    const on = Boolean(pl.tracks[Number(li.dataset.i)]?.sel);
    li.classList.toggle("sel", on);
    li.setAttribute("aria-selected", String(on));
  }
  startLoop();
}

/** A click on a playlist row selects it. */
export function listClick(event, win) {
  const row = event.target.closest(".wa-list li[data-i]");
  if (!row) return false;
  selectClick(Number(row.dataset.i), event);
  paintSel(win);
  return true;
}

/** Keys while the playlist has focus. */
export function listKey(event, win) {
  if (!event.target.closest(".wa-pl")) return false;
  const k = event.key;
  if ((event.ctrlKey || event.metaKey) && k.toLowerCase() === "a") {
    listAction("sel-all");
    paintSel(win);
    return true;
  }
  if (event.ctrlKey || event.metaKey) return false;
  if (k === "ArrowUp" || k === "ArrowDown") {
    const i = moveSel(k === "ArrowUp" ? -1 : 1);
    paintSel(win);
    reveal(win, i);
    return true;
  }
  if (k === "Enter") {
    const i = firstSelected();
    if (i >= 0) playIndex(i);
    return true;
  }
  if (k === "Delete" || k === "Backspace") {
    listAction("rem-sel");
    renderList(win);
    paintInfo();
    return true;
  }
  return false;
}

/** The "file info" toast for the current track. */
export function fileInfo() {
  const t = pl.current;
  if (!t) return toast("Nothing loaded. Click <b>ADD</b> or drop music on Winamp.");
  const len = t.duration ?? audio.duration();
  const bits = [len ? fmt(len) : "", t.kbps ? `${t.kbps} kbps` : "", `${t.khz ?? 44} kHz`, t.mono ? "mono" : "stereo"].filter(Boolean);
  const where = t.file ? `${esc(t.file.name)} · ${(t.file.size / 1048576).toFixed(1)} MB` : "made in your browser";
  toast(`<b>${esc(display(t))}</b><br>${bits.join(", ")}<br>${where}`);
}

// ---------- presets and the playlist's pop-up menus ----------
export function applyPreset(name) {
  PRESETS[name]?.forEach((db, i) => audio.setBand(i, db));
  audio.setPreamp(0);
  paintSliders(s.win);
  flash(`EQ: ${name}`);
  save();
}

export function hidePops(win, keep) {
  const pop = $(".wa-pop", win);
  if (keep !== "pop") pop.hidden = true;
  if (keep !== "presets") {
    $(".wa-presets", win).hidden = true;
    $(".wa-eqpre", win).setAttribute("aria-expanded", "false");
  }
  for (const b of $$("[data-menu]", win)) b.setAttribute("aria-expanded", String(keep === "pop" && b.dataset.menu === pop.dataset.menu && !pop.hidden));
}

export function togglePop(win, btn) {
  const pop = $(".wa-pop", win);
  const name = btn.dataset.menu;
  if (!pop.hidden && pop.dataset.menu === name) return hidePops(win);
  pop.innerHTML = popMenu(name);
  pop.dataset.menu = name;
  pop.hidden = false;
  const box = $(".wa-pl", win);
  const p = box.getBoundingClientRect();
  const b = btn.getBoundingClientRect();
  const k = p.width / box.offsetWidth || 1;
  pop.style.bottom = `${Math.round((p.bottom - b.bottom) / k)}px`;
  if (name === "list") {
    pop.style.left = "auto";
    pop.style.right = `${Math.round((p.right - b.right) / k)}px`;
  } else {
    pop.style.right = "auto";
    pop.style.left = `${Math.round((b.left - p.left) / k)}px`;
  }
  hidePops(win, "pop");
}

const hasFiles = (event) => [...(event.dataTransfer?.types || [])].includes("Files");

/** Pointer, double-click and drag-and-drop wiring. Once, at mount. */
export function bindControls(win) {
  win.addEventListener("pointerdown", (event) => {
    const el = event.target.closest(".wa [data-slider]");
    if (el && event.button === 0) startDrag(el, event);
  });
  win.addEventListener("dblclick", (event) => {
    const row = event.target.closest(".wa-list li[data-i]");
    if (row) playIndex(Number(row.dataset.i));
  });
  win.addEventListener("dragover", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    win.classList.add("dropping");
  });
  win.addEventListener("dragleave", (event) => {
    if (!win.contains(event.relatedTarget)) win.classList.remove("dropping");
  });
  win.addEventListener("drop", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    win.classList.remove("dropping");
    // On the main window, files replace the playlist and play (like Winamp);
    // on the equalizer or playlist they are added to the end.
    const mode = event.target.closest("[data-drop]")?.dataset.drop || "append";
    addFiles([...event.dataTransfer.files], mode);
  });
}
