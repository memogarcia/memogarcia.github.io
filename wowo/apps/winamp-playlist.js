// The Music app's playlist editor: the in-memory list, selection, the
// ADD / REM / SEL / MISC / LIST OPTS actions and the custom scroll bar.
// Tracks live only in memory; their blob: URLs die with the page.
import { esc } from "../desk.js";

/**
 * @typedef {{ id: number, title: string, artist: string, url: string,
 *   duration: number|null, kbps: number|null, khz: number|null, mono: boolean,
 *   file?: File, seed?: boolean, sel?: boolean }} Track
 */
export const pl = { /** @type {Track[]} */ tracks: [], /** @type {Track|null} */ current: null, anchor: -1, nextId: 1 };

export const curIndex = () => pl.tracks.indexOf(pl.current);
export const display = (t) => (t.artist ? `${t.artist} - ${t.title}` : t.title);

/** 187 → "3:07". */
export function fmt(sec) {
  if (sec == null || !Number.isFinite(sec)) return "";
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Adds tracks to the end of the list (or replaces it). Returns the new ones. */
export function addTracks(list, { replace = false } = {}) {
  if (replace) {
    for (const t of pl.tracks) release(t, true);
    pl.tracks = [];
    pl.anchor = -1;
  }
  const added = list.map((t) => ({ ...t, id: pl.nextId++, sel: false }));
  pl.tracks.push(...added);
  return added;
}

/** Frees a track's blob URL once nothing plays it. */
export function release(track, removing = false) {
  if (!track || track === pl.current) return;
  if (removing || !pl.tracks.includes(track)) URL.revokeObjectURL(track.url);
}

/** Running time: selected / total, with "+" when some lengths are unknown. */
export function totals() {
  let sel = 0;
  let all = 0;
  let unknown = false;
  for (const t of pl.tracks) {
    if (t.duration == null) unknown = true;
    all += t.duration || 0;
    if (t.sel) sel += t.duration || 0;
  }
  return `${fmt(sel)}/${fmt(all)}${unknown ? "+" : ""}`;
}

export function renderList(win) {
  const list = win.querySelector(".wa-list");
  if (!pl.tracks.length) {
    list.innerHTML = `<li class="wa-empty">Drop music here<br>or click <b>ADD</b> to pick files.<br><br>Files stay on this computer.</li>`;
  } else {
    list.innerHTML = pl.tracks
      .map(
        (t, i) =>
          `<li role="option" data-i="${i}" aria-selected="${t.sel ? "true" : "false"}" class="${t.sel ? "sel" : ""}${t === pl.current ? " cur" : ""}"><span class="t">${i + 1}. ${esc(display(t))}</span><span class="d">${fmt(t.duration)}</span></li>`
      )
      .join("");
  }
  syncScroll(win);
}

/** Click, Ctrl/Cmd-click and Shift-click selection, like Winamp. */
export function selectClick(i, event) {
  const t = pl.tracks[i];
  if (!t) return;
  if (event.shiftKey && pl.anchor >= 0) {
    const [a, b] = [Math.min(pl.anchor, i), Math.max(pl.anchor, i)];
    pl.tracks.forEach((x, k) => (x.sel = k >= a && k <= b));
    return;
  }
  if (event.ctrlKey || event.metaKey) t.sel = !t.sel;
  else pl.tracks.forEach((x) => (x.sel = x === t));
  pl.anchor = i;
}

/** Moves the selection with the arrow keys. */
export function moveSel(step) {
  if (!pl.tracks.length) return -1;
  const from = pl.anchor >= 0 ? pl.anchor : curIndex();
  const i = Math.max(0, Math.min(pl.tracks.length - 1, from + step));
  pl.tracks.forEach((x, k) => (x.sel = k === i));
  pl.anchor = i;
  return i;
}

export const firstSelected = () => pl.tracks.findIndex((t) => t.sel);

/** Runs a playlist menu action. Returns true when the list changed. */
export function listAction(act) {
  const T = pl.tracks;
  if (act === "rem-sel") remove((t) => t.sel);
  else if (act === "crop") remove((t) => !t.sel);
  else if (act === "rem-all" || act === "new-list") remove(() => true);
  else if (act === "sel-all") T.forEach((t) => (t.sel = true));
  else if (act === "sel-none") T.forEach((t) => (t.sel = false));
  else if (act === "sel-inv") T.forEach((t) => (t.sel = !t.sel));
  else if (act === "sort") T.sort((a, b) => display(a).localeCompare(display(b), undefined, { numeric: true, sensitivity: "base" }));
  else if (act === "randomize") {
    for (let i = T.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [T[i], T[j]] = [T[j], T[i]];
    }
  } else return false;
  pl.anchor = -1;
  return true;
}

function remove(test) {
  const gone = pl.tracks.filter(test);
  pl.tracks = pl.tracks.filter((t) => !gone.includes(t));
  for (const t of gone) release(t, true);
}

// ---------- scroll bar ----------
export function syncScroll(win) {
  const list = win.querySelector(".wa-list");
  const bar = win.querySelector(".wa-scroll");
  const room = list.scrollHeight - list.clientHeight;
  bar.classList.toggle("off", room <= 0);
  if (room <= 0) return;
  const track = bar.clientHeight - 18;
  bar.querySelector(".wa-sthumb").style.setProperty("--y", `${Math.round((list.scrollTop / room) * track)}px`);
}

/** Wires the scroll bar: the list's own scroll, and dragging the thumb. */
export function bindScroll(win) {
  const list = win.querySelector(".wa-list");
  const bar = win.querySelector(".wa-scroll");
  list.addEventListener("scroll", () => syncScroll(win), { passive: true });
  bar.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const thumb = bar.querySelector(".wa-sthumb");
    const box = bar.getBoundingClientRect();
    const scale = box.height / bar.clientHeight || 1;
    const onThumb = event.target === thumb;
    const grab = onThumb ? event.clientY - thumb.getBoundingClientRect().top : 9 * scale;
    const to = (e) => {
      const track = bar.clientHeight - 18;
      const y = (e.clientY - box.top - grab) / scale;
      list.scrollTop = Math.max(0, Math.min(1, y / track)) * (list.scrollHeight - list.clientHeight);
    };
    to(event);
    bar.setPointerCapture?.(event.pointerId);
    const up = () => {
      bar.removeEventListener("pointermove", to);
      bar.removeEventListener("pointerup", up);
      bar.removeEventListener("pointercancel", up);
    };
    bar.addEventListener("pointermove", to);
    bar.addEventListener("pointerup", up);
    bar.addEventListener("pointercancel", up);
  });
}

/** Scrolls row `i` into view. */
export function reveal(win, i) {
  win.querySelector(`.wa-list li[data-i="${i}"]`)?.scrollIntoView({ block: "nearest" });
}
