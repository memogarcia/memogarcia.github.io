// The App maker window: build a tiny app out of parts, try it, share it.
import { $, $$, esc, toast, chime, BLIP } from "../desk.js";
import { on } from "../api/mock.js";
import {
  getApp,
  getPartInfo,
  addPart,
  updatePart,
  removePart,
  undoApp,
  castVote,
  addOption,
  rollDice,
  addListItem,
  setShare,
  shareApp
} from "../api/making-apps.js";
import { guard, debounce } from "./making-util.js";

const ID = "movie-night-poll";
const TOOLS = [
  ["button", "🔘", "Button"],
  ["text", "🔤", "Text"],
  ["textbox", "⌨️", "Text box"],
  ["vote", "📊", "Vote"],
  ["picture", "🖼️", "Picture"],
  ["dice", "🎲", "Dice"],
  ["timer", "⏱️", "Timer"],
  ["list", "📋", "List"]
];
const AUDIENCE = [
  ["me", "Only me", ""],
  ["friends", "My friends", "they can add it to rooms"],
  ["shelf", "App shelf", "everyone, after a safety check"]
];
const state = {
  app: null,
  sel: null,
  run: false,
  pending: 0,
  offs: [],
  timers: new Map(),
  seq: 0,
  applied: 0,
  props: 0
};

const part = (id) => state.app.parts.find((p) => p.id === id);
const hex = (name) => state.app.palette[name] ?? "#ffe3d0";
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const bar = (o) => `style="--v:${o.percent}%;--s:${o.percent / 100}"`;

// ---------- parts ----------
function voteHtml(p) {
  const opts = p.options
    .map(
      (o) =>
        `<div class="opt${state.sel?.partId === p.id && state.sel.optionId === o.id ? " sel" : ""}${p.mine === o.id ? " mine" : ""}" data-opt="${esc(o.id)}" role="button" tabindex="0" title="${o.percent}%" aria-label="${esc(o.label)}, ${o.votes} votes, ${o.percent}%" ${bar(o)}><i style="background:${hex(o.color)}"></i><span>${esc(o.label)}</span><span>${o.votes}</span></div>`
    )
    .join("");
  return `<div class="q">${esc(p.question)}</div>${opts}<input class="field" placeholder="+ Add an option" aria-label="Add an option" data-add-option><span class="who-voted">${p.total} vote${p.total === 1 ? "" : "s"} · in the room "${esc(p.room)}"</span>`;
}
function timerText(p) {
  const t = state.timers.get(p.id);
  return `⏱️ ${mmss(t ? t.left : p.seconds)}`;
}
const BODY = {
  vote: voteHtml,
  button: (p) =>
    `<button type="button" class="btn" data-fire>${esc(p.label)}</button>`,
  text: (p) => `<p>${esc(p.text)}</p>`,
  textbox: (p) =>
    `<input class="field" placeholder="${esc(p.placeholder)}" aria-label="${esc(p.placeholder)}">`,
  picture: (p) =>
    `<div class="am-pic" style="background:${hex(p.color)}">${esc(p.emoji)}</div>`,
  dice: (p) =>
    `<button type="button" class="btn" data-fire>🎲 ${p.value ?? esc(p.label)}</button>`,
  timer: (p) =>
    `<span class="t">${timerText(p)}</span><button type="button" class="btn" data-fire>${state.timers.get(p.id)?.id ? "Pause" : "Start"}</button>`,
  list: (p) =>
    `<b>${esc(p.title)}</b><ul>${p.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul><input class="field" placeholder="+ Add an item" aria-label="Add an item" data-add-item>`
};
const partHtml = (p) =>
  `<div class="part ${p.type}${state.sel?.partId === p.id && !state.sel.optionId ? " am-sel" : ""}" data-part="${esc(p.id)}">${BODY[p.type](p)}</div>`;

function paintPart(p) {
  const old = $(`.poll [data-part="${CSS.escape(p.id)}"]`);
  if (old) old.outerHTML = partHtml(p);
}

/** Updates a vote in place so the bars glide instead of jumping. */
function updateVote(win, p) {
  const el = $(`[data-part="${CSS.escape(p.id)}"]`, win);
  const same =
    el &&
    $$("[data-opt]", el)
      .map((o) => o.dataset.opt)
      .join() === p.options.map((o) => o.id).join();
  if (!same) return paintPart(p);
  for (const o of p.options) {
    const row = $(`[data-opt="${CSS.escape(o.id)}"]`, el);
    row.style.setProperty("--v", `${o.percent}%`);
    row.style.setProperty("--s", String(o.percent / 100));
    row.classList.toggle("mine", p.mine === o.id);
    row.title = `${o.percent}%`;
    row.lastElementChild.textContent = String(o.votes);
  }
  $(".who-voted", el).textContent =
    `${p.total} vote${p.total === 1 ? "" : "s"} · in the room "${p.room}"`;
}

// ---------- chrome ----------
function paintBar(win) {
  const a = state.app;
  $(".ttl", win).textContent =
    `App maker · ${a.title.toLowerCase()} · by ${a.by}`;
  $(".ed-bar", win).innerHTML =
    `<button type="button" class="btn ed-only" data-act="undo"${a.canUndo ? "" : " disabled"}>Undo</button>
    <span class="url">wowo.social/apps/<b>${esc(a.id)}</b> · version ${esc(a.version)} · ${esc(a.status)}</span>
    <span class="saved ed-only" role="status">Saved</span>
    <button type="button" class="btn" data-act="run">${state.run ? "■ Stop" : "▶ Try it"}</button>
    <button type="button" class="btn go ed-only" data-act="share">Share</button>`;
}
function saving(win, promise) {
  const label = () => $(".saved", win);
  state.pending += 1;
  if (label()) label().textContent = "Saving…";
  return promise.finally(() => {
    state.pending -= 1;
    if (!state.pending && label()) label().textContent = "Saved";
  });
}
function setApp(win, app) {
  state.app = app;
  const undo = $("[data-act=undo]", win);
  if (undo) undo.disabled = !app.canUndo;
}

async function paintProps(win) {
  const a = state.app;
  const sel =
    state.sel && part(state.sel.partId)
      ? state.sel
      : (state.sel = {
          partId: a.parts[0]?.id,
          optionId: a.parts[0]?.options?.[0]?.id
        });
  const token = ++state.props;
  const info = sel.partId
    ? await guard(win, getPartInfo(a.id, sel.partId, sel.optionId))
    : null;
  if (token !== state.props) return;
  const field = (p) =>
    p.kind === "color"
      ? `<select class="field" data-prop="${p.key}" aria-label="${esc(p.label)}" style="background:${hex(p.value)}">${Object.keys(
          a.palette
        )
          .map(
            (c) => `<option${c === p.value ? " selected" : ""}>${c}</option>`
          )
          .join("")}</select>`
      : `<input class="field" data-prop="${p.key}" aria-label="${esc(p.label)}" value="${esc(String(p.value))}"${p.kind === "number" ? ' type="number" min="1"' : ""}>`;
  const radios = AUDIENCE.map(
    ([k, name, note]) =>
      `<span class="radio" role="radio" aria-checked="${a.share === k}" tabindex="0" data-share="${k}" style="margin:0 8px 4px"><span class="o${a.share === k ? " on" : ""}"></span><span>${name}${note ? `<small>${note}</small>` : ""}</span></span>`
  ).join("");
  $(".am-props", win).innerHTML = `
    <section class="sel-props">${info ? `<h3>SELECTED · ${info.title}</h3>${info.props.map((p) => `<div class="prop">${esc(p.label)}${field(p)}</div>`).join("")}${sel.optionId ? "" : `<div class="prop"><span></span><button type="button" class="btn" data-act="remove">Remove part</button></div>`}` : `<h3>NOTHING SELECTED</h3><div class="prop">Click a part to change it.</div>`}</section>
    <section class="when-sec">${whenHtml(info)}</section>
    <section><h3>THIS APP CAN SEE</h3><div class="perm">${a.permissions.map((p) => `<p class="${p.ok ? "yes" : "no"}">${p.ok ? "✓" : "✗"} ${esc(p.text)}</p>`).join("")}</div></section>
    <section><h3>SHARE</h3>${radios}</section>`;
}
const whenHtml = (info) =>
  `<h3>WHEN CLICKED</h3><div class="when">${(info?.when ?? []).map((w) => `<span class="lg ${w.role}">${esc(w.text).replace(/\{(.+?)\}/g, "<em>$1</em>")}</span>`).join("")}</div>`;

function paintAll(win) {
  paintBar(win);
  $(".am-tools", win).innerHTML =
    `<h3>PARTS · DRAG IN</h3>${TOOLS.map(([k, i, n]) => `<div role="button" tabindex="0" draggable="true" data-add="${k}"><i>${i}</i>${n}</div>`).join("")}`;
  $(".poll", win).innerHTML = state.app.parts.map(partHtml).join("");
  $(".am-canvas .bar .ttl", win).textContent = state.app.title;
  $(".am-canvas .bar .bi", win).textContent = state.app.emoji;
  win.classList.toggle("am-run", state.run);
  return paintProps(win);
}

async function load(win) {
  const app = await guard(win, getApp(ID));
  if (!app) return;
  state.app = app;
  state.sel = {
    partId: app.parts[0]?.id,
    optionId: app.parts[0]?.options?.[0]?.id
  };
  await paintAll(win);
}

// ---------- actions ----------
function select(win, partId, optionId) {
  const same = state.sel?.partId === partId && state.sel.optionId === optionId;
  state.sel = { partId, optionId };
  for (const el of $$(".poll .am-sel, .poll .opt.sel", win))
    el.classList.remove("am-sel", "sel");
  const el = $(`[data-part="${CSS.escape(partId)}"]`, win);
  if (optionId)
    $(`[data-opt="${CSS.escape(optionId)}"]`, el)?.classList.add("sel");
  else el.classList.add("am-sel");
  if (!same) paintProps(win);
}

/** Applies a vote result unless a newer answer already arrived (replies can cross). */
async function fresh(win, call) {
  const mine = ++state.seq;
  const app = await guard(win, call);
  if (!app || mine < state.applied) return;
  state.applied = mine;
  setApp(win, app);
  for (const p of app.parts.filter((x) => x.type === "vote"))
    updateVote(win, p);
}
const vote = (win, partId, optionId) =>
  fresh(win, castVote(state.app.id, partId, optionId));

async function add(win, type) {
  const mine = ++state.seq;
  const done = await guard(win, saving(win, addPart(state.app.id, type)));
  if (!done) return;
  // Replies can cross when parts are added quickly: keep every added part.
  const p = done.app.parts.find((x) => x.id === done.partId);
  if (mine > state.applied) {
    state.applied = mine;
    setApp(win, done.app);
  }
  if (!part(p.id)) state.app.parts.push(p);
  $(".poll", win).insertAdjacentHTML("beforeend", partHtml(p));
  state.sel = { partId: p.id };
  for (const el of $$(".poll .am-sel, .poll .opt.sel", win))
    el.classList.remove("am-sel", "sel");
  const el = $(`[data-part="${CSS.escape(p.id)}"]`, win);
  el.classList.add("am-sel");
  el.scrollIntoView({ block: "nearest" });
  await paintProps(win);
}

// Edits to one target are merged and sent together; a different target flushes the first.
let pending = null;
const sendProps = debounce(async (win) => {
  const { partId, optionId, props } = pending;
  pending = null;
  const app = await guard(
    win,
    saving(win, updatePart(state.app.id, partId, { optionId, props }))
  );
  if (!app) return;
  setApp(win, app);
  const info = await guard(win, getPartInfo(app.id, partId, optionId));
  const sec = $(".when-sec", win);
  if (info && sec && state.sel?.partId === partId)
    sec.innerHTML = whenHtml(info);
}, 250);
function saveProp(win, partId, optionId, props) {
  if (pending && (pending.partId !== partId || pending.optionId !== optionId)) {
    sendProps.flush();
    const old = pending;
    pending = null;
    guard(
      win,
      saving(
        win,
        updatePart(state.app.id, old.partId, {
          optionId: old.optionId,
          props: old.props
        })
      )
    );
  }
  pending = { partId, optionId, props: { ...pending?.props, ...props } };
  sendProps(win);
}

function editProp(win, input) {
  const { partId, optionId } = state.sel;
  const p = part(partId);
  const key = input.dataset.prop;
  const target = optionId ? p.options.find((o) => o.id === optionId) : p;
  const value =
    input.type === "number"
      ? Math.max(1, Number(input.value) || 1)
      : input.value;
  target[key] = value;
  if (key === "color") input.style.background = hex(value);
  if (p.type === "timer" && key === "seconds") state.timers.delete(partId);
  if (p.type === "dice") p.value = null;
  paintPart(p);
  if (p.type === "vote") updateVote(win, p);
  saveProp(win, partId, optionId, { [key]: value });
}

async function fire(win, partEl) {
  const p = part(partEl.dataset.part);
  if (p.type === "button") toast(esc(p.message));
  if (p.type === "dice") {
    const r = await guard(win, rollDice(state.app.id, p.id));
    if (!r) return;
    p.value = r.value;
    paintPart(p);
    const el = $(`[data-part="${CSS.escape(p.id)}"] .btn`, win);
    el.classList.add("rolled");
    setTimeout(() => el.classList.remove("rolled"), 200);
  }
  if (p.type === "timer") toggleTimer(win, p);
}
function toggleTimer(win, p) {
  const t = state.timers.get(p.id) ?? { left: p.seconds, id: 0 };
  if (t.id) {
    clearInterval(t.id);
    t.id = 0;
  } else {
    if (t.left <= 0) t.left = p.seconds;
    t.id = setInterval(() => {
      t.left -= 1;
      const el = $(`[data-part="${CSS.escape(p.id)}"]`, win);
      if (el) $(".t", el).textContent = `⏱️ ${mmss(t.left)}`;
      if (t.left <= 0) {
        clearInterval(t.id);
        t.id = 0;
        state.timers.delete(p.id);
        paintPart(p);
        toast("⏱️ <b>Time's up!</b>");
        chime(BLIP);
      }
    }, 1000);
  }
  state.timers.set(p.id, t);
  paintPart(p);
}

async function addToList(win, input, kind) {
  const el = input.closest("[data-part]");
  const text = input.value.trim();
  if (!text) return;
  const call =
    kind === "option"
      ? addOption(state.app.id, el.dataset.part, text)
      : addListItem(state.app.id, el.dataset.part, text);
  const app = await guard(win, saving(win, call));
  if (!app) return;
  setApp(win, app);
  paintPart(part(el.dataset.part));
  $(`[data-part="${CSS.escape(el.dataset.part)}"] input.field`, win).focus();
}

async function change(win, call) {
  const app = await guard(win, saving(win, call));
  if (!app) return;
  setApp(win, app);
  await paintAll(win);
}

function stopTimers() {
  for (const t of state.timers.values()) clearInterval(t.id);
  state.timers.clear();
}

export const maker = {
  mount(win) {
    win.addEventListener("dragstart", (e) => {
      const tool = e.target.closest?.("[data-add]");
      if (tool)
        e.dataTransfer?.setData("text/plain", `part:${tool.dataset.add}`);
    });
    win.addEventListener(
      "dragover",
      (e) => e.target.closest?.(".am-canvas") && e.preventDefault()
    );
    win.addEventListener("drop", (e) => {
      const data = e.dataTransfer?.getData("text/plain") ?? "";
      if (!e.target.closest?.(".am-canvas") || !data.startsWith("part:"))
        return;
      e.preventDefault();
      add(win, data.slice(5));
    });
  },
  open(win) {
    state.run = false;
    load(win);
    state.offs.push(on("apps.vote", () => fresh(win, getApp(ID))));
  },
  close(win) {
    stopTimers();
    state.run = false;
    win.classList.remove("am-run");
    for (const off of state.offs.splice(0)) off();
  },
  click(event, win) {
    const t = event.target;
    if (t.closest("a.x")) return false;
    const act = t.closest("[data-act]")?.dataset.act;
    if (act === "undo") return (change(win, undoApp(state.app.id)), true);
    if (act === "run") {
      state.run = !state.run;
      paintBar(win);
      win.classList.toggle("am-run", state.run);
      return true;
    }
    if (act === "share") {
      guard(win, shareApp(state.app.id)).then((r) => {
        if (!r) return;
        state.app.status = r.status;
        state.app.version = r.version;
        paintBar(win);
        toast(`Shared <b>${esc(r.url)}</b><br>${esc(r.message)}`);
      });
      return true;
    }
    if (act === "remove")
      return (change(win, removePart(state.app.id, state.sel.partId)), true);
    const tool = t.closest("[data-add]");
    if (tool) return (add(win, tool.dataset.add), true);
    const radio = t.closest("[data-share]");
    if (radio) {
      guard(win, setShare(state.app.id, radio.dataset.share)).then(
        (app) => app && (setApp(win, app), paintProps(win))
      );
      return true;
    }
    const partEl = t.closest(".poll [data-part]");
    if (!partEl)
      return Boolean(t.closest("select, input, label, button, .am-props"));
    const opt = t.closest("[data-opt]");
    if (opt) {
      if (!state.run) select(win, partEl.dataset.part, opt.dataset.opt);
      vote(win, partEl.dataset.part, opt.dataset.opt);
      return true;
    }
    if (!state.run) select(win, partEl.dataset.part);
    if (t.closest("[data-fire]")) fire(win, partEl);
    return true;
  },
  key(event, win) {
    const t = event.target;
    if (event.key === "Enter") {
      if (t.matches("[data-add-option]"))
        return (event.preventDefault(), addToList(win, t, "option"), true);
      if (t.matches("[data-add-item]"))
        return (event.preventDefault(), addToList(win, t, "item"), true);
      if (t.matches("[role=button], [role=radio], [data-opt]"))
        return (t.click(), true);
    }
    return false;
  },
  input(event, win) {
    if (event.target.matches("[data-prop]") && state.sel)
      editProp(win, event.target);
  }
};
