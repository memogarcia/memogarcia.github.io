// The photo viewer for Photos: one window that walks through a list of photos
// with Back / Next (arrow keys), zoom (Fit, −, +, double-click for 100%, drag to
// pan), a slideshow, the caption and a download of the original.
//
//   showPhotos(items, index = 0, { play = false })
//     items: { id, local: true }                       a photo of the user's (photos-store.js)
//          | { id, art, caption?, by?, takenAt? }      a drawn photo from the mock api (art = CSS background)
import { $, desk, open, close, toast, esc, home_pos } from "../desk.js";
import { register } from "./registry.js";
import * as store from "./photos-store.js";
import { useCss } from "./photos-import.js";

useCss("/wowo/apps/photos-viewer.css");

export const VIEWER = "Photo viewer";
const SLIDE_MS = 3600;
const ZOOMS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
const lb = { win: null, list: [], i: 0, zoom: 0, playing: false, timer: 0, token: 0, capTimer: 0, capId: "" };

const when = (t) =>
  t
    ? new Date(t).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
const size = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
const current = () => lb.list[lb.i];
const meta = (item) => (item?.local ? store.get(item.id) : item);

function build() {
  if (lb.win?.isConnected) return lb.win;
  const v = document.createElement("section");
  v.className = "win c-teal pv";
  v.tabIndex = -1;
  v.hidden = true;
  v.setAttribute("aria-label", VIEWER);
  v.innerHTML = `<div class="bar"><span class="bi c-teal">🖼️</span><span class="ttl">Photo viewer</span><a class="x" href="#here">CLOSE</a></div>
    <div class="pv-stage"><div class="pv-pan"><img class="pv-img" alt="" draggable="false"><div class="pv-art" role="img"></div></div>
      <button type="button" class="pv-arrow pv-prev" data-act="prev" aria-label="Previous photo">‹</button>
      <button type="button" class="pv-arrow pv-next" data-act="next" aria-label="Next photo">›</button>
      <div class="pv-note" aria-live="polite"><b></b><span></span></div>
      <button type="button" class="btn pv-stop" data-act="play">■ Stop slideshow</button>
    </div>
    <div class="pv-info"><input class="field pv-cap" name="caption" maxlength="140" placeholder="Add a caption…" aria-label="Caption" autocomplete="off"><span class="pv-meta"></span></div>
    <div class="pv-foot">
      <button type="button" class="btn" data-act="prev">‹ Back</button>
      <span class="pv-zoom"><button type="button" class="btn" data-act="out" aria-label="Zoom out">−</button><button type="button" class="btn" data-act="fit" title="Fit to window (0)">Fit</button><button type="button" class="btn" data-act="in" aria-label="Zoom in">+</button></span>
      <button type="button" class="btn" data-act="play">▶ Slideshow</button>
      <button type="button" class="btn" data-act="download">⤓ Download</button>
      <button type="button" class="btn" data-act="next">Next ›</button>
    </div>`;
  desk.insertBefore(v, $(".menu", desk));
  home_pos.set(v, { x: 320, y: 22, w: 740, h: 580 });
  wirePan(v);
  lb.win = v;
  return v;
}

// ---------- paint ----------
function paintMeta() {
  const v = lb.win;
  const item = current();
  const p = meta(item);
  if (!p) return;
  const n = lb.list.length;
  $(".ttl", v).textContent = `${p.caption || p.name || "Photo"}${n > 1 ? ` · ${lb.i + 1} of ${n}` : ""}`;
  const cap = $(".pv-cap", v);
  cap.hidden = !item.local;
  if (item.local && document.activeElement !== cap) cap.value = p.caption ?? "";
  const bits = item.local
    ? [when(p.takenAt) + (p.dated === "file" ? " (file date)" : ""), p.w && `${p.w}×${p.h}`, p.size && size(p.size)]
    : [p.caption, p.by && (p.by === "june.bug" ? "You" : p.by), when(p.takenAt && Date.parse(p.takenAt))];
  $(".pv-meta", v).textContent = bits.filter(Boolean).join(" · ");
  $(".pv-note b", v).textContent = p.caption || (item.local ? p.name : "");
  $(".pv-note span", v).textContent = `${when(item.local ? p.takenAt : Date.parse(p.takenAt))} · ${lb.i + 1} of ${n}`;
  for (const b of v.querySelectorAll("[data-act=prev], [data-act=next]")) b.disabled = n < 2;
  $("[data-act=download]", v).disabled = !item.local;
  for (const b of v.querySelectorAll(".pv-zoom .btn")) b.disabled = !item.local;
}

function paint() {
  const v = lb.win;
  const item = current();
  const p = meta(item);
  if (!p) return;
  const token = ++lb.token;
  const img = $(".pv-img", v);
  v.classList.toggle("pv-isart", !item.local);
  if (item.local) {
    img.alt = p.caption || p.name;
    img.src = p.thumbUrl; // shows at once, sharpens when the original is read
    store.originalUrl(p.id).then(
      (url) => token === lb.token && url && (img.src = url),
      () => {}
    );
    $(".pv-art", v).style.background = "";
  } else {
    img.removeAttribute("src");
    img.alt = "";
    const art = $(".pv-art", v);
    art.style.background = p.art;
    art.setAttribute("aria-label", p.caption || "Photo");
  }
  const stage = $(".pv-stage", v);
  stage.classList.remove("pv-in");
  void stage.offsetWidth;
  stage.classList.add("pv-in");
  paintMeta();
  applyZoom();
  const next = lb.list[(lb.i + 1) % lb.list.length];
  if (next?.local && next !== item) store.originalUrl(next.id).catch(() => {});
}

// ---------- zoom ----------
function fitScale() {
  const p = meta(current());
  const stage = $(".pv-stage", lb.win);
  if (!p?.w) return 1;
  return Math.min(1, stage.clientWidth / p.w, stage.clientHeight / p.h);
}
function applyZoom(focus) {
  const v = lb.win;
  const p = meta(current());
  const img = $(".pv-img", v);
  const stage = $(".pv-stage", v);
  const fit = !lb.zoom || !current()?.local || !p?.w;
  const before = focus && { x: (stage.scrollLeft + focus.x) / (stage.scrollWidth || 1), y: (stage.scrollTop + focus.y) / (stage.scrollHeight || 1) };
  v.classList.toggle("pv-zoomed", !fit);
  img.style.width = fit ? "" : `${Math.round(p.w * lb.zoom)}px`;
  img.style.height = fit ? "" : `${Math.round(p.h * lb.zoom)}px`;
  $("[data-act=fit]", v).textContent = fit ? "Fit" : `${Math.round(lb.zoom * 100)}%`;
  if (fit) return;
  const at = before ?? { x: 0.5, y: 0.5 };
  const f = focus ?? { x: stage.clientWidth / 2, y: stage.clientHeight / 2 };
  stage.scrollLeft = at.x * stage.scrollWidth - f.x;
  stage.scrollTop = at.y * stage.scrollHeight - f.y;
}
function zoomBy(dir, focus) {
  if (!current()?.local) return;
  const base = fitScale();
  const now = lb.zoom || base;
  const next = dir > 0 ? ZOOMS.find((z) => z > now + 0.001) : [...ZOOMS].reverse().find((z) => z < now - 0.001);
  if (dir > 0 && !next) return;
  lb.zoom = dir < 0 && (!next || next <= base) ? 0 : next;
  applyZoom(focus);
}
function zoomTo(z, focus) {
  if (!current()?.local) return;
  lb.zoom = z;
  applyZoom(focus);
}

function wirePan(v) {
  const stage = $(".pv-stage", v);
  stage.addEventListener("pointerdown", (e) => {
    if (!v.classList.contains("pv-zoomed") || e.button !== 0 || e.target.closest("button")) return;
    e.preventDefault();
    const from = { x: e.clientX, y: e.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    stage.classList.add("pv-grab");
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointer */
    }
    const onMove = (m) => {
      stage.scrollLeft = from.left - (m.clientX - from.x);
      stage.scrollTop = from.top - (m.clientY - from.y);
    };
    const onUp = () => {
      stage.classList.remove("pv-grab");
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerup", onUp);
      stage.removeEventListener("pointercancel", onUp);
    };
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
  });
  stage.addEventListener("dblclick", (e) => {
    if (e.target.closest("button") || lb.playing) return;
    const r = stage.getBoundingClientRect();
    const focus = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (lb.zoom) zoomTo(0);
    else zoomTo(1, focus);
  });
  stage.addEventListener(
    "wheel",
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || !current()?.local) return;
      e.preventDefault();
      const r = stage.getBoundingClientRect();
      zoomBy(e.deltaY < 0 ? 1 : -1, { x: e.clientX - r.left, y: e.clientY - r.top });
    },
    { passive: false }
  );
}

// ---------- moving and playing ----------
function step(by) {
  if (lb.list.length < 2) return;
  saveCaption();
  lb.i = (lb.i + by + lb.list.length) % lb.list.length;
  lb.zoom = 0;
  paint();
  schedule();
}
function schedule() {
  clearTimeout(lb.timer);
  if (lb.playing && lb.list.length > 1) lb.timer = setTimeout(() => step(1), SLIDE_MS);
}
function play(on) {
  const v = lb.win;
  lb.playing = on && lb.list.length > 0;
  v.classList.toggle("pv-playing", lb.playing);
  const b = $(".pv-foot [data-act=play]", v);
  b.textContent = lb.playing ? "❚❚ Pause" : "▶ Slideshow";
  if (lb.playing) {
    lb.zoom = 0;
    applyZoom();
    $(".pv-stop", v).focus({ preventScroll: true });
  }
  schedule();
}

async function download() {
  const item = current();
  if (!item?.local) return;
  const p = store.get(item.id);
  const url = p && (await store.originalUrl(p.id));
  if (!url) return toast("The original of that photo is gone.");
  const a = document.createElement("a");
  a.href = url;
  a.download = p.name || "photo.jpg";
  document.body.append(a);
  a.click();
  a.remove();
}

// ---------- caption ----------
function saveCaption() {
  clearTimeout(lb.capTimer);
  const cap = lb.win && $(".pv-cap", lb.win);
  if (!cap || !lb.capId) return;
  const id = lb.capId;
  lb.capId = "";
  const p = store.get(id);
  if (p && p.caption !== cap.value.trim()) store.setCaption(id, cap.value);
}

// ---------- hooks ----------
function click(event) {
  const act = event.target.closest("[data-act]")?.dataset.act;
  if (act === "prev") step(-1);
  else if (act === "next") step(1);
  else if (act === "play") play(!lb.playing);
  else if (act === "in") zoomBy(1);
  else if (act === "out") zoomBy(-1);
  else if (act === "fit") zoomTo(lb.zoom ? 0 : 1);
  else if (act === "download") download();
  else if (lb.playing && event.target.closest(".pv-stage")) play(false);
  else return false;
  return true;
}

function key(event) {
  const typing = event.target.closest("input");
  if (typing) {
    if (event.key !== "Enter" && event.key !== "Escape") return false;
    saveCaption();
    lb.win.focus({ preventScroll: true });
    event.preventDefault();
    return true;
  }
  if (event.target.closest("button") && (event.key === " " || event.key === "Enter")) return false;
  const k = event.key;
  if (k === "ArrowLeft") step(-1);
  else if (k === "ArrowRight") step(1);
  else if (k === " ") play(!lb.playing);
  else if (k === "+" || k === "=") zoomBy(1);
  else if (k === "-" || k === "_") zoomBy(-1);
  else if (k === "0") zoomTo(0);
  else if (k === "1") zoomTo(1);
  else if (k === "Home") (lb.i = 1), step(-1);
  else if (k === "End") (lb.i = lb.list.length - 2), step(1);
  else if (k === "Escape") {
    if (lb.playing) play(false);
    else if (lb.zoom) zoomTo(0);
    else close(lb.win);
  } else return false;
  event.preventDefault();
  return true;
}

function input(event) {
  if (!event.target.matches(".pv-cap")) return;
  const item = current();
  if (!item?.local) return;
  lb.capId = item.id;
  clearTimeout(lb.capTimer);
  lb.capTimer = setTimeout(saveCaption, 600);
}

register({
  name: "photo-lightbox",
  owns: (label) => label === VIEWER,
  click,
  key,
  input,
  close() {
    saveCaption();
    play(false);
    lb.zoom = 0;
  }
});

// Photos deleted elsewhere leave the viewer; captions edited elsewhere show here.
store.onChange(() => {
  const v = lb.win;
  if (!v || v.hidden || !lb.list.length) return;
  const was = current();
  const left = lb.list.filter((item) => !item.local || store.get(item.id));
  if (left.length === lb.list.length) return paintMeta();
  if (!left.length) {
    lb.list = [];
    return close(v);
  }
  const at = left.indexOf(was);
  lb.list = left;
  lb.i = at >= 0 ? at : Math.min(lb.i, left.length - 1);
  if (at >= 0) paintMeta();
  else paint();
});

/** Opens the viewer on `items[index]`. See the top of this file for the item shapes. */
export function showPhotos(items, index = 0, { play: autoplay = false } = {}) {
  const list = (items ?? []).filter((item) => item && (item.art || (item.local && store.get(item.id))));
  if (!list.length) return toast(esc("There are no photos to show."));
  const v = build();
  saveCaption();
  lb.list = list;
  lb.i = Math.max(0, Math.min(index, list.length - 1));
  lb.zoom = 0;
  open(v);
  v.focus({ preventScroll: true });
  paint();
  play(autoplay);
}
