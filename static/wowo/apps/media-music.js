// The Music window: a working Winamp 2.x. Main window, equalizer and playlist
// editor in one desktop window. Real playback through an <audio> element and
// Web Audio (winamp-audio.js); the analyser drives the spectrum and ten
// biquad filters drive the EQ. Local files only: nothing leaves the browser.
import { $, $$, toast, esc, home_pos, place } from "../desk.js";
import * as audio from "./winamp-audio.js";
import { markup } from "./winamp-ui.js";
import { openVideo } from "./winamp-video.js";
import { paintLabels, drawTime, drawVis, drawText, textStrip, textWidth, visMoving, VIS_MODES } from "./winamp-draw.js";
import { pl, curIndex, display, fmt, addTracks, release, totals, renderList, firstSelected, listAction, bindScroll } from "./winamp-playlist.js";
import { isAudio, fileTrack, probe } from "./winamp-files.js";
import { seedTracks } from "./winamp-synth.js";
import { bindControls, paintSliders, sliderKey, listKey, listClick, hidePops, togglePop, applyPreset, fileInfo } from "./winamp-controls.js";

const KEY = "wowo.music";
const GREEN = "#00e000";
const BAR = 14;
const MAIN = 102;
const EQ = 116;
const PL_MIN = 116;

export const s = {
  win: null,
  status: "stop", // play | pause | stop
  shuffle: false,
  repeat: false,
  eqShown: true,
  plShown: true,
  plH: 232,
  x2: false,
  top: false,
  auto: false,
  remaining: false,
  vis: 0,
  history: [],
  msg: "",
  msgUntil: 0,
  drag: null, // { seek: seconds } while dragging the seek bar
  marquee: { text: null, strip: null, off: 0, at: 0, scroll: false },
  loop: { raf: 0, timer: 0 },
  keys: {},
  seeded: false,
  fileMode: "append"
};

/** What is playing in the Music app, for other apps. Null when stopped. */
export function nowPlaying() {
  const t = pl.current;
  return t && s.status !== "stop" ? { title: t.title, artist: t.artist, playing: s.status === "play" } : null;
}

// ---------- settings ----------
function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
let saveTimer = 0;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const a = audio.settings();
    const keep = ["shuffle", "repeat", "eqShown", "plShown", "plH", "x2", "auto", "remaining", "vis"];
    const out = { volume: a.volume, balance: a.balance, eqOn: a.eqOn, preamp: a.preamp, bands: a.bands };
    for (const k of keep) out[k] = s[k];
    try {
      localStorage.setItem(KEY, JSON.stringify(out));
    } catch {
      /* private mode */
    }
  }, 300);
}
function restore() {
  const v = loadSettings();
  for (const k of ["shuffle", "repeat", "eqShown", "plShown", "x2", "auto", "remaining"]) if (typeof v[k] === "boolean") s[k] = v[k];
  if (Number.isFinite(v.plH)) s.plH = Math.max(PL_MIN, v.plH);
  if (Number.isInteger(v.vis)) s.vis = v.vis % VIS_MODES.length;
  if (Number.isFinite(v.volume)) audio.setVolume(v.volume);
  if (Number.isFinite(v.balance)) audio.setBalance(v.balance);
  if (typeof v.eqOn === "boolean") audio.setEqOn(v.eqOn);
  if (Number.isFinite(v.preamp)) audio.setPreamp(v.preamp);
  if (Array.isArray(v.bands)) v.bands.forEach((db, i) => Number.isFinite(db) && audio.setBand(i, db));
}

// ---------- painting ----------
/** Shows a short message in the song title display (volume, seek, ...). */
export function flash(text, ms = 1000) {
  s.msg = text;
  s.msgUntil = performance.now() + ms;
  startLoop();
}

function marqueeText() {
  const t = pl.current;
  if (!t) return "WINAMP 2.95";
  const i = curIndex();
  const len = t.duration ?? (t === pl.current ? audio.duration() : 0);
  return `${i >= 0 ? `${i + 1}. ` : ""}${display(t)}${len ? ` (${fmt(len)})` : ""}`;
}

function paintMarquee(now) {
  const canvas = $(".wa-song", s.win);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (s.drag?.msg || now < s.msgUntil) return drawText(ctx, s.drag?.msg || s.msg, 0, 0, GREEN);
  const m = s.marquee;
  const text = marqueeText();
  if (text !== m.text) {
    m.text = text;
    m.scroll = textWidth(text) > canvas.width;
    m.strip = textStrip(m.scroll ? `${text}  ***  ` : text, GREEN);
    m.off = 0;
    m.at = now;
  }
  if (m.scroll && now - m.at > 220) {
    m.at = now;
    m.off = (m.off + 5) % m.strip.width;
  }
  ctx.drawImage(m.strip, -m.off, 0);
  if (m.scroll) ctx.drawImage(m.strip, m.strip.width - m.off, 0);
}

let lastTime = "";
let lastPl = "";
function paintFrame(now) {
  const win = s.win;
  const playing = s.status === "play";
  drawVis($(".wa-vis", win), VIS_MODES[s.vis], (playing && audio.analysis()) || {});
  const dur = audio.duration();
  const t = s.drag?.seek ?? audio.time();
  const shown = s.remaining && dur ? dur - t : t;
  const blank = s.status === "stop" || (s.status === "pause" && Math.floor(now / 500) % 2 === 1);
  const key = `${blank}|${Math.floor(shown)}|${s.remaining}`;
  if (key !== lastTime) {
    lastTime = key;
    drawTime($(".wa-time", win), shown, { minus: s.remaining, blank });
  }
  const f = dur ? Math.min(1, t / dur) : 0;
  $(".wa-seek .wa-thumb", win).style.setProperty("--x", `${Math.round(f * (248 - 29))}px`);
  paintMarquee(now);
  const mini = s.status === "stop" ? "" : `${s.remaining ? "-" : ""}${fmt(shown)}`;
  const run = totals();
  if (`${mini}|${run}` !== lastPl) {
    lastPl = `${mini}|${run}`;
    const c = $(".wa-mini", win);
    const cx = c.getContext("2d");
    cx.clearRect(0, 0, c.width, c.height);
    drawText(cx, mini, c.width - textWidth(mini), 0, GREEN);
    const tc = $(".wa-total", win);
    const tx = tc.getContext("2d");
    tx.clearRect(0, 0, tc.width, tc.height);
    drawText(tx, run, tc.width - textWidth(run), 0, GREEN);
  }
}

function frame() {
  s.loop.raf = 0;
  s.loop.timer = 0;
  const win = s.win;
  if (!win || win.hidden) return;
  const now = performance.now();
  if (!win.classList.contains("min")) paintFrame(now);
  if (s.status === "play" || visMoving() || s.drag) s.loop.raf = requestAnimationFrame(frame);
  else s.loop.timer = setTimeout(frame, 100);
}
export function startLoop() {
  if (s.loop.raf || s.loop.timer || !s.win || s.win.hidden) return;
  frame();
}
function stopLoop() {
  cancelAnimationFrame(s.loop.raf);
  clearTimeout(s.loop.timer);
  s.loop.raf = 0;
  s.loop.timer = 0;
}

/** Track details: kbps, kHz, mono/stereo, status light, title. */
export function paintInfo() {
  const win = s.win;
  const t = pl.current;
  const live = Boolean(t) && s.status !== "stop";
  const put = (sel, text) => {
    const c = $(sel, win);
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    if (text) drawText(ctx, text, c.width - textWidth(text), 0, GREEN);
  };
  put(".wa-kbps", live && t.kbps ? String(t.kbps).slice(0, 3) : "");
  put(".wa-khz", live ? String(t.khz ?? 44).slice(0, 2) : "");
  win.classList.toggle("is-mono", live && t.mono);
  win.classList.toggle("is-stereo", live && !t.mono);
  win.classList.toggle("has-track", live);
  $(".wa-status", win).dataset.s = s.status;
  const i = curIndex();
  const name = t ? `${i >= 0 ? `${i + 1}. ` : ""}${display(t)} - Winamp` : "Winamp";
  const title = name + (t && s.status === "pause" ? " [Paused]" : t && s.status === "stop" ? " [Stopped]" : "");
  const ttl = $(".bar .ttl", win);
  if (ttl.textContent !== title) ttl.textContent = title;
  for (const [act, on] of [["shuffle", s.shuffle], ["repeat", s.repeat], ["eq", s.eqShown], ["pl", s.plShown], ["top", s.top], ["double", s.x2]]) {
    for (const b of $$(`.wa-main [data-act="${act}"]`, win)) b.setAttribute("aria-pressed", String(on));
  }
  lastTime = "";
  startLoop();
}

/** Sizes the window to the panels that are showing (and double size). */
export function layout() {
  const win = s.win;
  const k = s.x2 ? 2 : 1;
  win.classList.toggle("wa-x2", s.x2);
  win.classList.toggle("wa-top", s.top);
  $(".wa-eq", win).hidden = !s.eqShown;
  $(".wa-pl", win).hidden = !s.plShown;
  if (win.classList.contains("max")) return;
  const w = 275 * k + 2;
  const h = 2 + BAR + (MAIN + (s.eqShown ? EQ : 0) + (s.plShown ? s.plH : 0)) * k;
  win.style.setProperty("--w", `${w}px`);
  win.style.setProperty("--h", `${h}px`);
  const p = home_pos.get(win);
  if (p) home_pos.set(win, { ...p, w, h });
  // Only once the desk shows: place() measures it.
  if (!win.hidden && win.offsetWidth) place(win);
}

function togglePanel(which) {
  const k = s.x2 ? 2 : 1;
  const plEl = $(".wa-pl", s.win);
  if (which === "pl" && s.plShown && plEl.offsetHeight) s.plH = Math.max(PL_MIN, Math.round(plEl.offsetHeight / k));
  if (which === "eq") s.eqShown = !s.eqShown;
  else s.plShown = !s.plShown;
  layout();
  paintInfo();
  save();
}

// ---------- playback ----------
function setCurrent(t) {
  const old = pl.current;
  pl.current = t;
  if (old && old !== t) release(old);
  renderList(s.win);
  paintInfo();
}

async function start() {
  s.status = "play";
  paintInfo();
  try {
    await audio.play();
  } catch (error) {
    if (error?.name === "AbortError") return;
    s.status = error?.name === "NotAllowedError" ? "pause" : "stop";
    if (error?.name !== "NotAllowedError") toast(`Winamp could not play <b>${esc(pl.current ? display(pl.current) : "that")}</b>.`);
  }
  paintInfo();
}

export function playIndex(i) {
  const t = pl.tracks[i];
  if (!t) return;
  if (pl.current && pl.current !== t) s.history.push(pl.current);
  setCurrent(t);
  audio.load(t.url);
  start();
}

export function play() {
  if (s.status === "pause") return void start();
  if (s.status === "play") return audio.seek(0);
  if (!pl.tracks.length) return openFiles("replace");
  const at = curIndex();
  const sel = firstSelected();
  playIndex(at >= 0 ? at : sel >= 0 ? sel : 0);
}
export function pause() {
  if (s.status === "play") {
    audio.pause();
    s.status = "pause";
    paintInfo();
  } else if (s.status === "pause") start();
}
export function stop() {
  audio.stop();
  s.status = "stop";
  paintInfo();
}
function go(i) {
  if (s.status === "stop") return setCurrent(pl.tracks[i]);
  playIndex(i);
}
export function next(auto = false) {
  const n = pl.tracks.length;
  if (!n) return;
  let i = curIndex() + 1;
  if (s.shuffle && n > 1) {
    do i = Math.floor(Math.random() * n);
    while (i === curIndex());
  } else if (i >= n) {
    if (auto && !s.repeat) return stop();
    i = 0;
  }
  go(i);
}
export function prev() {
  const n = pl.tracks.length;
  if (!n) return;
  if (s.shuffle) {
    while (s.history.length) {
      const t = s.history.pop();
      if (pl.tracks.includes(t) && t !== pl.current) return go(pl.tracks.indexOf(t));
    }
  }
  const at = curIndex();
  go(at <= 0 ? n - 1 : at - 1);
}

// ---------- files ----------
export function openFiles(mode = "append", dir = false) {
  s.fileMode = mode;
  const input = $(dir ? ".wa-dir" : ".wa-file", s.win);
  input.value = "";
  input.click();
}

export async function addFiles(files, mode = "append") {
  const ok = files.filter(isAudio);
  if (!ok.length) {
    if (files.length) toast("Winamp only plays audio files: mp3, ogg, wav, flac, m4a...");
    return;
  }
  ok.sort((a, b) => (a.webkitRelativePath || "").localeCompare(b.webkitRelativePath || "", undefined, { numeric: true }));
  const replace = mode === "replace";
  const wasEmpty = !pl.tracks.length;
  if (replace) stop();
  const added = addTracks(ok.map(fileTrack), { replace });
  renderList(s.win);
  if (replace || (wasEmpty && s.status === "stop")) playIndex(pl.tracks.indexOf(added[0]));
  for (const t of added) {
    await probe(t);
    if (!pl.tracks.includes(t) && t !== pl.current) continue;
    renderList(s.win);
    if (t === pl.current) paintInfo();
  }
}

async function seed() {
  if (s.seeded) return;
  s.seeded = true;
  const list = await seedTracks();
  if (pl.tracks.length) {
    for (const t of list) URL.revokeObjectURL(t.url);
    return;
  }
  const added = addTracks(list);
  if (added.length && !pl.current) pl.current = added[0];
  renderList(s.win);
  paintInfo();
}

// ---------- actions ----------
const ACTIONS = {
  prev,
  play,
  pause,
  stop,
  next: () => next(false),
  eject: () => openFiles("replace"),
  "add-file": () => openFiles("append"),
  "add-dir": () => openFiles("append", true),
  "add-url": () => openVideo(),
  video: () => openVideo(),
  info: fileInfo,
  about: () => toast("<b>Winamp 2.95</b>, wowo edition. It really whips the llama's ass."),
  shuffle: () => ((s.shuffle = !s.shuffle), paintInfo(), save()),
  repeat: () => ((s.repeat = !s.repeat), paintInfo(), save()),
  eq: () => togglePanel("eq"),
  pl: () => togglePanel("pl"),
  top: () => ((s.top = !s.top), layout(), paintInfo()),
  double: () => ((s.x2 = !s.x2), layout(), paintInfo(), save()),
  time: () => ((s.remaining = !s.remaining), (lastTime = ""), (lastPl = ""), save()),
  vis: () => ((s.vis = (s.vis + 1) % VIS_MODES.length), flash(`VIS: ${VIS_MODES[s.vis]}`), save()),
  "eq-on": () => (audio.setEqOn(!audio.settings().eqOn), paintSliders(s.win), save()),
  "eq-auto": () => ((s.auto = !s.auto), paintSliders(s.win), save()),
  presets: () => {
    const menu = $(".wa-presets", s.win);
    menu.hidden = !menu.hidden;
    $(".wa-eqpre", s.win).setAttribute("aria-expanded", String(!menu.hidden));
    if (!menu.hidden) $("button", menu)?.focus({ preventScroll: true });
  }
};
export function run(act) {
  if (ACTIONS[act]) return ACTIONS[act]();
  if (listAction(act)) {
    renderList(s.win);
    paintInfo();
  }
}

// ---------- the app ----------
export const music = {
  mount(win) {
    s.win = win;
    win.classList.remove("jb");
    win.classList.add("wa-win");
    for (const el of [...win.children]) if (!el.classList.contains("bar")) el.remove();
    win.insertAdjacentHTML("beforeend", markup());
    paintLabels(win);
    restore();
    bindScroll(win);
    bindControls(win);
    for (const sel of [".wa-file", ".wa-dir"]) {
      const input = $(sel, win);
      input.addEventListener("change", () => addFiles([...input.files], s.fileMode));
    }
    const m = audio.media;
    m.addEventListener("ended", () => next(true));
    m.addEventListener("loadedmetadata", () => {
      const t = pl.current;
      if (t && t.duration == null && audio.duration()) {
        t.duration = audio.duration();
        renderList(win);
      }
      paintInfo();
    });
    m.addEventListener("error", () => {
      if (!m.getAttribute("src") || s.status === "stop") return;
      s.status = "stop";
      paintInfo();
      toast(`Winamp could not play <b>${esc(pl.current ? display(pl.current) : "that file")}</b>.`);
    });
    renderList(win);
    paintSliders(win);
    layout();
    paintInfo();
  },
  open(win) {
    layout();
    paintInfo();
    seed();
    startLoop();
    $(".wa", win).focus({ preventScroll: true });
  },
  close(win) {
    // Closing Winamp quits it; minimizing keeps the music going.
    stop();
    hidePops(win);
    stopLoop();
  },
  click(event, win) {
    const t = event.target;
    const menuBtn = t.closest("[data-menu]");
    if (!t.closest(".wa-pop, .wa-presets, [data-act=presets]") && !menuBtn) hidePops(win);
    if (menuBtn) return (togglePop(win, menuBtn), true);
    const preset = t.closest("[data-preset]");
    if (preset) return (applyPreset(preset.dataset.preset), hidePops(win), true);
    if (listClick(event, win)) return true;
    const act = t.closest(".wa [data-act]")?.dataset.act;
    if (!act) return Boolean(t.closest(".wa"));
    if (t.closest(".wa-pop")) hidePops(win);
    if (act === "presets") hidePops(win, "presets");
    run(act);
    return true;
  },
  key(event, win) {
    if (event.target.closest("input") || event.altKey) return false;
    if (event.key === "Escape") return (hidePops(win), true);
    const handled = sliderKey(event, win) || listKey(event, win) || playerKey(event);
    if (handled) event.preventDefault();
    return handled;
  }
};

function playerKey(event) {
  const k = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (k !== "d") return false;
    run("double");
    return true;
  }
  const map = { z: "prev", x: "play", c: "pause", v: "stop", b: "next", l: "eject", s: "shuffle", r: "repeat" };
  if (map[k]) return (run(map[k]), true);
  if (k === "arrowleft" || k === "arrowright") {
    audio.seek(audio.time() + (k === "arrowleft" ? -5 : 5));
    lastTime = "";
    return true;
  }
  if (k === "arrowup" || k === "arrowdown") {
    const v = audio.settings().volume + (k === "arrowup" ? 0.02 : -0.02);
    audio.setVolume(v);
    paintSliders(s.win);
    flash(`VOLUME: ${Math.round(audio.settings().volume * 100)}%`);
    save();
    return true;
  }
  return false;
}
