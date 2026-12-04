// The App maker window: a no-code builder. Parts on the left, the app in the
// middle, properties and rules on the right. ▶ Try it runs the app for real.
// Apps autosave in this browser; Share makes a link that carries the app.
import { $, $$ } from "../desk.js";
import { getApp, saveApp, listApps, createApp } from "../api/making-apps.js";
import { TYPES, ACTIONS, LIMITS, COLORS, newPart } from "../api/making-app-parts.js";
import { paletteHtml, canvasHtml, propsHtml } from "./maker-edit.js";
import { run } from "./maker-run.js";
import { showApps, showShare, closeSheet, sheetClick, offerShared } from "./maker-library.js";
import { guard, say } from "./making-util.js";
import { wireDrag } from "./maker-drag.js";

// Styles live next to this module; index.html stays untouched.
{
  const href = new URL("./making-maker.css", import.meta.url).href;
  if (!document.querySelector(`link[href="${href}"]`)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.append(link);
  }
}

const S = {
  win: null,
  app: null,
  sel: null,
  hist: [],
  lastKey: "",
  lastAt: 0,
  runner: null,
  saving: 0,
  dirty: false,
  loading: 0
};
const part = (id) => S.app.parts.find((p) => p.id === id);

// ---------- markup ----------
function build(win) {
  for (const el of [...win.children]) if (!el.matches(".bar, .rz")) el.remove();
  win.querySelector(".bar").insertAdjacentHTML(
    "afterend",
    `<div class="ed-bar mk-top">
      <button type="button" class="btn ed-only" data-act="apps">📂 My apps</button>
      <button type="button" class="btn ed-only" data-act="undo" disabled>↶ Undo</button>
      <span class="url mk-url"><span class="mk-em" aria-hidden="true"></span><b class="mk-title"></b></span>
      <span class="saved ed-only" role="status">Saved</span>
      <button type="button" class="btn" data-act="run">▶ Try it</button>
      <button type="button" class="btn go ed-only" data-act="share">Share</button>
    </div>
    <div class="mk-banner" hidden></div>
    <div class="am mk">
      <aside class="am-tools">${paletteHtml()}</aside>
      <div class="am-canvas">
        <section class="win c-orange mk-app" aria-label="App preview">
          <div class="bar"><span class="bi c-orange"></span><span class="ttl"></span></div>
          <div class="poll mk-stage"></div>
        </section>
      </div>
      <aside class="am-props"></aside>
      <div class="mk-sheet" hidden></div>
    </div>`
  );
}

// ---------- painting ----------
function paintTop() {
  const w = S.win;
  $(".ttl", w).textContent = `App maker · ${S.app.name}`;
  $(".mk-title", w).textContent = S.app.name;
  $(".mk-url .mk-em", w).textContent = S.app.emoji;
  $(".mk-app .bar .bi", w).textContent = S.app.emoji;
  $(".mk-app .bar .ttl", w).textContent = S.app.name;
  $("[data-act=undo]", w).disabled = !S.hist.length;
  $("[data-act=run]", w).textContent = S.runner ? "■ Stop" : "▶ Try it";
}
function paintCanvas() {
  if (S.runner) return;
  $(".mk-stage", S.win).innerHTML = canvasHtml(S.app, S.sel);
}
function paintProps() {
  $(".am-props", S.win).innerHTML = propsHtml(S.app, S.sel);
}
function paintRules() {
  const box = $(".mk-rules", S.win);
  if (!box || box.contains(document.activeElement)) return;
  const tmp = document.createElement("div");
  tmp.innerHTML = propsHtml(S.app, S.sel);
  box.replaceWith($(".mk-rules", tmp));
}
function paintSlot(id) {
  const slot = $(`.mk-stage [data-part="${CSS.escape(id)}"]`, S.win);
  if (!slot) return paintCanvas();
  const tmp = document.createElement("div");
  tmp.innerHTML = canvasHtml({ ...S.app, parts: [part(id)] }, S.sel);
  slot.replaceWith(tmp.firstElementChild);
}
function paintAll() {
  paintTop();
  paintCanvas();
  paintProps();
}

// ---------- history and saving ----------
/** Call before changing the app. Edits to the same field within a moment share one undo step. */
function remember(key = "") {
  const t = Date.now();
  if (key && key === S.lastKey && t - S.lastAt < 1500) {
    S.lastAt = t;
    return;
  }
  S.hist.push(JSON.stringify(S.app));
  if (S.hist.length > 80) S.hist.shift();
  S.lastKey = key;
  S.lastAt = t;
}
let saveTimer = 0;
function changed() {
  S.dirty = true;
  $("[data-act=undo]", S.win).disabled = !S.hist.length;
  $(".saved", S.win).textContent = "Saving…";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 500);
}
async function flush() {
  clearTimeout(saveTimer);
  if (!S.dirty || !S.app) return;
  S.dirty = false;
  S.saving += 1;
  const ok = await guard(S.win, saveApp(S.app));
  S.saving -= 1;
  const label = $(".saved", S.win);
  if (label && !S.saving && !S.dirty) label.textContent = ok ? "Saved" : "Not saved";
}
function undo() {
  const last = S.hist.pop();
  if (!last) return;
  S.app = JSON.parse(last);
  S.lastKey = "";
  if (S.sel && !part(S.sel)) S.sel = null;
  paintAll();
  changed();
}

async function openApp(id) {
  const mine = ++S.loading;
  await flush();
  stopRun();
  const app = await guard(S.win, getApp(id));
  if (!app || mine !== S.loading) return;
  Object.assign(S, { app, sel: null, hist: [], lastKey: "" });
  closeSheet(S.win);
  paintAll();
  $(".saved", S.win).textContent = "Saved";
}
async function openLast() {
  const list = await guard(S.win, listApps());
  if (!list) return;
  if (list.last) return openApp(list.last);
  const app = await guard(S.win, createApp("poll"));
  if (app) return openApp(app.id);
}

// ---------- editing ----------
function select(id) {
  S.sel = id && part(id) ? id : null;
  for (const slot of $$(".mk-stage .mk-slot", S.win)) {
    const on = slot.dataset.part === S.sel;
    slot.classList.toggle("on", on);
    slot.setAttribute("aria-pressed", String(on));
  }
  paintProps();
}
function addPart(type, at) {
  if (!TYPES[type]) return;
  if (S.app.parts.length >= LIMITS.parts) return say(S.win, `An app can have up to ${LIMITS.parts} parts.`);
  remember();
  const p = newPart(type, S.app.parts);
  const index = at ?? (S.sel ? S.app.parts.findIndex((x) => x.id === S.sel) + 1 : S.app.parts.length);
  S.app.parts.splice(index, 0, p);
  S.sel = p.id;
  paintCanvas();
  paintProps();
  changed();
  $(`.mk-stage [data-part="${p.id}"]`, S.win)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
function movePart(id, to) {
  const from = S.app.parts.findIndex((p) => p.id === id);
  if (from < 0) return;
  const index = Math.max(0, Math.min(S.app.parts.length - 1, to > from ? to - 1 : to));
  if (index === from) return;
  remember();
  const [p] = S.app.parts.splice(from, 1);
  S.app.parts.splice(index, 0, p);
  paintCanvas();
  changed();
}
function removePart(id) {
  if (!part(id)) return;
  remember();
  const i = S.app.parts.findIndex((p) => p.id === id);
  S.app.parts.splice(i, 1);
  S.app.rules = S.app.rules.filter((r) => r.when.part !== id);
  for (const r of S.app.rules) if (r.do.target === id) r.do.target = "";
  S.sel = S.app.parts[Math.min(i, S.app.parts.length - 1)]?.id ?? null;
  paintCanvas();
  paintProps();
  changed();
  $(".mk-stage .mk-slot.on", S.win)?.focus({ preventScroll: true });
}
function copyPart(id) {
  const p = part(id);
  if (!p || S.app.parts.length >= LIMITS.parts) return;
  remember();
  const copy = { ...structuredClone(p), id: newPart(p.type, S.app.parts).id };
  S.app.parts.splice(S.app.parts.indexOf(p) + 1, 0, copy);
  S.sel = copy.id;
  paintCanvas();
  paintProps();
  changed();
}

/** A property field changed. */
function editField(input) {
  const p = part(S.sel);
  if (!p) return;
  const key = input.dataset.f;
  const kind = TYPES[p.type].fields.find((f) => f[0] === key)?.[2];
  if (!kind) return;
  const n = Math.round(Number(input.value));
  if (kind === "number" && (!Number.isFinite(n) || input.value.trim() === "")) return;
  remember(`${p.id}.${key}`);
  if (kind === "check") p[key] = input.checked;
  else if (kind === "items") p[key] = input.value.split("\n").slice(0, LIMITS.items).map((s) => s.slice(0, 120));
  else if (kind === "number")
    p[key] = key === "sides" ? Math.min(1000, Math.max(2, n)) : key === "seconds" ? Math.min(3600, Math.max(1, n)) : Math.min(9999, Math.max(-9999, n));
  else p[key] = input.value.slice(0, 300);
  paintSlot(p.id);
  paintRules();
  changed();
}
function setColor(btn) {
  const p = part(S.sel);
  const key = btn.dataset.f;
  if (!p || !(btn.dataset.v === "" ? key === "bg" : COLORS[btn.dataset.v])) return;
  remember();
  p[key] = btn.dataset.v;
  for (const b of $$("button", btn.parentElement)) b.setAttribute("aria-pressed", String(b === btn));
  paintSlot(p.id);
  changed();
}
function editOption(input) {
  const p = part(S.sel);
  const o = p?.options?.find((x) => x.id === input.dataset.optLabel);
  if (!o) return;
  remember(`${p.id}.${o.id}`);
  o.label = input.value.slice(0, 60);
  paintSlot(p.id);
  changed();
}
function optionAct(act, id) {
  const p = part(S.sel);
  if (!p?.options) return;
  if (act === "opt-add" && p.options.length >= LIMITS.options) return;
  remember();
  if (act === "opt-add") {
    let n = p.options.length + 1;
    while (p.options.some((o) => o.id === `o${n}`)) n += 1;
    p.options.push({ id: `o${n}`, label: `choice ${n}`, votes: 0 });
  } else p.options = p.options.filter((o) => o.id !== id);
  paintSlot(p.id);
  paintProps();
  changed();
  if (act === "opt-add") $$(".am-props [data-opt-label]", S.win).at(-1)?.select();
}
function editApp(input) {
  const key = input.dataset.app;
  remember(`app.${key}`);
  S.app[key] = input.value.slice(0, key === "name" ? 40 : 8);
  paintTop();
  changed();
}

// ---------- rules ----------
function addRule() {
  if (!S.app.parts.length || S.app.rules.length >= LIMITS.rules) return;
  remember();
  const src = part(S.sel) ?? S.app.parts[0];
  const counter = S.app.parts.find((p) => p.type === "counter");
  let n = S.app.rules.length + 1;
  while (S.app.rules.some((r) => r.id === `r${n}`)) n += 1;
  S.app.rules.push({
    id: `r${n}`,
    when: { part: src.id, event: TYPES[src.type].events[0] },
    do: counter ? { action: "add", target: counter.id, value: "" } : { action: "message", target: "", value: "Hooray!" }
  });
  paintProps();
  changed();
}
function editRule(input) {
  const r = S.app.rules.find((x) => x.id === input.closest("[data-rule]")?.dataset.rule);
  if (!r) return;
  const k = input.dataset.r;
  remember(`${r.id}.${k}`);
  const v = input.value;
  if (k === "part") {
    const src = part(v);
    if (!src) return;
    r.when.part = v;
    if (!TYPES[src.type].events.includes(r.when.event)) r.when.event = TYPES[src.type].events[0];
  } else if (k === "event") r.when.event = v;
  else if (k === "action" && ACTIONS[v]) {
    const def = ACTIONS[v];
    r.do = {
      action: v,
      target: S.app.parts.find((p) => def.target.includes(p.type))?.id ?? "",
      value: def.value === "color" ? "pink" : (def.value ?? "")
    };
  } else if (k === "target") r.do.target = v;
  else if (k === "value") r.do.value = v.slice(0, 120);
  if (k !== "value") {
    const box = $(".mk-rules", S.win);
    const tmp = document.createElement("div");
    tmp.innerHTML = propsHtml(S.app, S.sel);
    box.replaceWith($(".mk-rules", tmp));
    $(`.mk-rules [data-rule="${r.id}"] [data-r="${k}"]`, S.win)?.focus({ preventScroll: true });
  }
  changed();
}
function removeRule(id) {
  remember();
  S.app.rules = S.app.rules.filter((r) => r.id !== id);
  paintProps();
  changed();
}

// ---------- try it ----------
function startRun() {
  if (S.runner) return;
  closeSheet(S.win);
  S.win.classList.add("am-run");
  S.runner = run(S.app, $(".mk-stage", S.win));
  paintTop();
}
function stopRun() {
  if (!S.runner) return;
  S.runner.stop();
  S.runner = null;
  S.win.classList.remove("am-run");
  paintTop();
  paintCanvas();
}

const typing = (t) => t.matches?.("input, textarea, select, [contenteditable]");

export const maker = {
  mount(win) {
    S.win = win;
    build(win);
    wireDrag(win, {
      busy: () => Boolean(S.runner),
      add: (type, at) => addPart(type, at),
      move: (id, at) => movePart(id, at)
    });
    offerShared(win, { openApp });
  },
  open() {
    if (!S.app) return openLast();
    paintAll();
  },
  close() {
    stopRun();
    closeSheet(S.win);
    flush();
  },
  click(event, win) {
    const t = event.target;
    if (t.closest("a.x")) return false;
    if (t.closest(".mk-banner")) return true;
    if (t.closest(".mk-sheet")) {
      sheetClick(event, win, {
        currentId: () => S.app?.id,
        app: () => S.app,
        openApp,
        flush,
        renamed: (name) => ((S.app.name = name), paintAll()),
        forget: async () => {
          S.app = null;
          await openLast();
        }
      });
      return true;
    }
    if (!S.app) return true;
    const btn = t.closest("[data-act]");
    const act = btn?.dataset.act;
    if (act === "run") return (S.runner ? stopRun() : startRun()), true;
    if (S.runner) return true;
    if (act === "apps") return (flush().then(() => showApps(win, S.app.id)), true);
    if (act === "share") return (flush(), showShare(win, S.app)), true;
    if (act === "undo") return undo(), true;
    if (act === "up" || act === "down") {
      const i = S.app.parts.findIndex((p) => p.id === S.sel);
      if (i >= 0) movePart(S.sel, act === "up" ? i - 1 : i + 2);
      return true;
    }
    if (act === "copy") return copyPart(S.sel), true;
    if (act === "remove") return removePart(S.sel), true;
    if (act === "opt-add" || act === "opt-del") return optionAct(act, btn.dataset.id), true;
    if (act === "rule-add") return addRule(), true;
    if (act === "rule-del") return removeRule(btn.closest("[data-rule]").dataset.rule), true;
    const tool = t.closest("[data-add]");
    if (tool) return addPart(tool.dataset.add), true;
    const swatch = t.closest(".mk-sw [data-f]");
    if (swatch) return setColor(swatch), true;
    const slot = t.closest(".mk-slot");
    if (slot) return select(slot.dataset.part), true;
    if (t.closest(".am-canvas") && !t.closest(".mk-app")) return select(null), true;
    return Boolean(t.closest("button, input, select, textarea, label, .am-props"));
  },
  key(event, win) {
    const t = event.target;
    const k = event.key;
    if (k === "Escape" && !$(".mk-sheet", win).hidden) return closeSheet(win), true;
    if (k === "Escape" && S.runner) return stopRun(), true;
    if (!S.app || S.runner) return false;
    if ((event.metaKey || event.ctrlKey) && k.toLowerCase() === "z" && !event.shiftKey && !typing(t)) {
      event.preventDefault();
      return undo(), true;
    }
    if (t.closest(".mk-sheet")) {
      if (k === "Enter" && t.matches("[data-rename]")) {
        event.preventDefault();
        $("[data-sheet=rename-ok]", t.closest("li")).click();
        return true;
      }
      return false;
    }
    if ((k === "Enter" || k === " ") && t.matches("[data-add], .mk-slot")) {
      event.preventDefault();
      t.click();
      return true;
    }
    if ((k === "Delete" || k === "Backspace") && S.sel && !typing(t) && t.closest(".am-canvas, .am-props, .am-tools, .mk-top") !== null) {
      event.preventDefault();
      removePart(S.sel);
      return true;
    }
    if (t.matches(".mk-slot") && (k === "ArrowUp" || k === "ArrowDown") && event.altKey) {
      event.preventDefault();
      const i = S.app.parts.findIndex((p) => p.id === t.dataset.part);
      movePart(t.dataset.part, k === "ArrowUp" ? i - 1 : i + 2);
      $(`.mk-slot[data-part="${CSS.escape(t.dataset.part)}"]`, win)?.focus();
      return true;
    }
    return false;
  },
  input(event) {
    const t = event.target;
    if (!S.app || S.runner || t.closest(".mk-sheet")) return;
    if (t.matches("[data-f]")) return editField(t);
    if (t.matches("[data-opt-label]")) return editOption(t);
    if (t.matches("[data-app]")) return editApp(t);
    if (t.matches("[data-r]")) return editRule(t);
  }
};

// Keep work safe if the tab closes mid-edit.
addEventListener("pagehide", () => flush());
