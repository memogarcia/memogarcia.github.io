// The App maker runtime: draws an app's parts and makes them work. Rules are
// data ("when <part> <event> → <action>") read by `fire` below; nothing is
// ever evaluated as code.
import { esc, chime } from "../desk.js";
import { hex, safeUrl, ACTIONS } from "../api/making-app-parts.js";

const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const BEEP = [[660, 0.12], [990, 0.18]];
const RING = [[880, 0.12], [660, 0.12], [880, 0.12], [1175, 0.24]];
const MAX_DEPTH = 8;

/** Inline style for a background (and words) color by name. */
const paint = (bg, fg) => {
  const s = [bg && hex(bg) ? `background:${hex(bg)}` : "", fg && hex(fg) ? `color:${hex(fg)}` : ""].filter(Boolean);
  return s.length ? ` style="${s.join(";")}"` : "";
};

/** The live values of one part while the app runs. */
function startState(p) {
  const s = { bg: p.bg ?? "" };
  if (p.type === "button" || p.type === "text") s.text = p.text;
  if (p.type === "counter") Object.assign(s, { n: p.start, label: p.label });
  if (p.type === "textbox") s.value = "";
  if (p.type === "vote") s.votes = Object.fromEntries(p.options.map((o) => [o.id, o.votes]));
  if (p.type === "dice") s.value = null;
  if (p.type === "timer") Object.assign(s, { left: p.seconds, tick: 0 });
  if (p.type === "list") Object.assign(s, { items: [...p.items], done: new Set() });
  return s;
}

function voteHtml(p, s) {
  const counts = p.options.map((o) => s.votes[o.id] ?? 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const rows = p.options
    .map((o, i) => {
      const pc = total ? Math.round((counts[i] / total) * 100) : 0;
      return `<div class="opt${s.mine === o.id ? " mine" : ""}" data-opt="${esc(o.id)}" role="button" tabindex="0" aria-label="${esc(o.label)}, ${counts[i]} votes" style="--v:${pc}%;--s:${pc / 100}"><i style="background:${hex(p.bar) || "#ffe3d0"}"></i><span>${esc(o.label)}</span><span>${counts[i]}</span></div>`;
    })
    .join("");
  return `<div class="q">${esc(p.question)}</div>${rows || '<p class="mk-hint">Add choices on the right.</p>'}<span class="who-voted">${total} vote${total === 1 ? "" : "s"}</span>`;
}

const BODY = {
  button: (p, s) => `<button type="button" class="btn mk-btn" data-ev="click"${paint(s.bg, p.fg)}>${esc(s.text)}</button>`,
  text: (p, s) => `<p class="mk-text${p.big ? " big" : ""}" data-ev="click"${paint(s.bg, p.fg)}>${esc(s.text)}</p>`,
  textbox: (p, s) =>
    `<label class="mk-tb"><span>${esc(p.label)}</span><input class="field" data-in placeholder="${esc(p.placeholder)}" value="${esc(s.value)}"></label>`,
  vote: voteHtml,
  picture: (p, s) => {
    const url = safeUrl(p.url);
    return url
      ? `<img class="mk-img" data-ev="click" src="${esc(url)}" alt="${esc(p.alt)}" referrerpolicy="no-referrer" loading="lazy"${paint(s.bg)}>`
      : `<div class="am-pic" data-ev="click" role="img" aria-label="${esc(p.alt)}"${paint(s.bg)}>${esc(p.emoji || "🖼️")}</div>`;
  },
  dice: (p, s) =>
    `<button type="button" class="btn mk-dice" data-do="roll"${paint(s.bg)}><span class="mk-face">${s.value ?? "?"}</span>${esc(p.label)}</button>`,
  timer: (p, s) =>
    `<b class="mk-tl">${esc(p.label)}</b><span class="t" role="timer">⏱️ ${mmss(s.left)}</span><button type="button" class="btn" data-do="timer">${s.tick ? "Pause" : "Start"}</button><button type="button" class="btn" data-do="reset" aria-label="Start over">↺</button>`,
  list: (p, s) =>
    `<b>${esc(p.title)}</b><ul class="mk-list">${s.items
      .map((t, i) =>
        p.checks
          ? `<li><label><input type="checkbox" data-tick="${i}"${s.done.has(i) ? " checked" : ""}> <span>${esc(t)}</span></label></li>`
          : `<li>${esc(t)}</li>`
      )
      .join("")}</ul><input class="field" placeholder="+ Add an item" aria-label="Add an item to ${esc(p.title)}" data-add-item>`,
  counter: (p, s) =>
    `<div class="mk-count"${paint(s.bg)}><span>${esc(s.label)}</span><b data-ev="click">${s.n}</b><button type="button" class="btn" data-do="dec" aria-label="Take 1">−</button><button type="button" class="btn" data-do="inc" aria-label="Add 1">＋</button></div>`
};

/** One part's HTML. With no state, the part as it starts (the editor's preview). */
export function partHtml(p, s = startState(p)) {
  return `<div class="part mk-p ${p.type}" data-run="${esc(p.id)}">${BODY[p.type](p, s)}</div>`;
}

/**
 * Runs `app` inside `stage` until `stop()` is called. Clicks, typing and
 * timers all work; rules fire; a rule's message pops up inside `stage`.
 */
export function run(app, stage) {
  const parts = new Map(app.parts.map((p) => [p.id, p]));
  const live = new Map(app.parts.map((p) => [p.id, startState(p)]));
  const ctl = new AbortController();
  const el = (id) => stage.querySelector(`[data-run="${CSS.escape(id)}"]`);
  const redraw = (id) => {
    const node = el(id);
    if (!node) return;
    const typing = node.contains(document.activeElement) && document.activeElement.matches("[data-add-item]");
    node.outerHTML = partHtml(parts.get(id), live.get(id));
    if (typing) el(id)?.querySelector("[data-add-item]")?.focus();
  };

  function say(text) {
    const pop = document.createElement("div");
    pop.className = "mk-pop";
    pop.setAttribute("role", "status");
    pop.textContent = text;
    stage.querySelectorAll(".mk-pop").forEach((old) => old.remove());
    stage.append(pop);
    setTimeout(() => pop.remove(), 2600);
  }

  /** Runs every rule listening for `event` on part `id`. */
  function fire(id, event, value, depth = 0) {
    if (depth > MAX_DEPTH || ctl.signal.aborted) return;
    for (const rule of app.rules) {
      if (rule.when.part !== id || rule.when.event !== event) continue;
      act(rule.do, String(value ?? ""), depth + 1);
    }
  }

  function act({ action, target, value }, ctx, depth) {
    const words = value.replace(/\{value\}/g, ctx);
    const p = parts.get(target);
    const s = live.get(target);
    if (ACTIONS[action]?.target.length && (!p || !ACTIONS[action].target.includes(p.type))) return;
    switch (action) {
      case "add":
      case "sub":
        return count(target, action === "add" ? 1 : -1, depth);
      case "settext":
        if (p.type === "counter") {
          if (words.trim() !== "" && Number.isFinite(Number(words))) s.n = Math.round(Number(words));
          else s.label = words;
        } else if (p.type === "textbox") {
          s.value = words;
          const input = el(target)?.querySelector("input");
          if (input) input.value = words;
          return;
        } else s.text = words;
        return redraw(target);
      case "message":
        return say(words || "👋");
      case "roll":
        return roll(target, depth);
      case "start":
        return s.tick || toggleTimer(target);
      case "stop":
        return s.tick && toggleTimer(target);
      case "additem":
        if (!words.trim() || s.items.length >= 200) return;
        s.items.push(words.trim().slice(0, 120));
        return redraw(target);
      case "beep":
        return chime(BEEP);
      case "color":
        if (!hex(value)) return;
        s.bg = value;
        return redraw(target);
    }
  }

  function count(id, by, depth) {
    const s = live.get(id);
    s.n += by;
    redraw(id);
    fire(id, "change", s.n, depth);
  }
  function roll(id, depth) {
    const s = live.get(id);
    s.value = 1 + Math.floor(Math.random() * parts.get(id).sides);
    redraw(id);
    el(id)?.querySelector(".btn")?.classList.add("rolled");
    fire(id, "change", s.value, depth);
  }
  function toggleTimer(id) {
    const p = parts.get(id);
    const s = live.get(id);
    if (s.tick) {
      clearInterval(s.tick);
      s.tick = 0;
    } else {
      if (s.left <= 0) s.left = p.seconds;
      s.tick = setInterval(() => {
        s.left -= 1;
        const t = el(id)?.querySelector(".t");
        if (t) t.textContent = `⏱️ ${mmss(s.left)}`;
        if (s.left > 0) return;
        clearInterval(s.tick);
        s.tick = 0;
        redraw(id);
        chime(RING);
        fire(id, "end", p.label);
      }, 1000);
    }
    redraw(id);
  }
  function vote(id, optId) {
    const p = parts.get(id);
    const s = live.get(id);
    const opt = p.options.find((o) => o.id === optId);
    if (!opt) return;
    s.votes[optId] = (s.votes[optId] ?? 0) + 1;
    s.mine = optId;
    redraw(id);
    fire(id, "change", opt.label);
  }

  stage.innerHTML = app.parts.length
    ? app.parts.map((p) => partHtml(p, live.get(p.id))).join("")
    : '<p class="mk-hint">This app has no parts yet.</p>';

  const opts = { signal: ctl.signal };
  stage.addEventListener(
    "click",
    (e) => {
      const node = e.target.closest("[data-run]");
      if (!node) return;
      const id = node.dataset.run;
      const p = parts.get(id);
      const opt = e.target.closest("[data-opt]");
      if (opt) return vote(id, opt.dataset.opt);
      const doing = e.target.closest("[data-do]")?.dataset.do;
      if (doing === "roll") {
        fire(id, "click", p.label);
        return roll(id, 0);
      }
      if (doing === "inc" || doing === "dec") return count(id, doing === "inc" ? 1 : -1, 0);
      if (doing === "timer") {
        fire(id, "click", p.label);
        return toggleTimer(id);
      }
      if (doing === "reset") {
        const s = live.get(id);
        clearInterval(s.tick);
        Object.assign(s, { tick: 0, left: p.seconds });
        return redraw(id);
      }
      if (e.target.closest("[data-ev=click]")) fire(id, "click", live.get(id).text ?? live.get(id).n ?? p.alt);
    },
    opts
  );
  stage.addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Enter") return;
      const node = e.target.closest("[data-run]");
      if (!node) return;
      if (e.target.matches("[data-opt]")) {
        e.preventDefault();
        return vote(node.dataset.run, e.target.dataset.opt);
      }
      if (e.target.matches("[data-add-item]")) {
        e.preventDefault();
        const text = e.target.value.trim();
        const s = live.get(node.dataset.run);
        if (!text || s.items.length >= 200) return;
        s.items.push(text.slice(0, 120));
        redraw(node.dataset.run);
        fire(node.dataset.run, "change", text);
      }
      if (e.target.matches("[data-in]")) e.target.blur();
    },
    opts
  );
  stage.addEventListener(
    "change",
    (e) => {
      const node = e.target.closest("[data-run]");
      if (!node) return;
      const id = node.dataset.run;
      const s = live.get(id);
      if (e.target.matches("[data-in]")) {
        s.value = e.target.value;
        return fire(id, "change", s.value);
      }
      if (e.target.matches("[data-tick]")) {
        const i = Number(e.target.dataset.tick);
        if (e.target.checked) s.done.add(i);
        else s.done.delete(i);
        fire(id, "change", s.items[i]);
      }
    },
    opts
  );
  stage.addEventListener("animationend", (e) => e.target.classList?.remove("rolled"), opts);

  return {
    stop() {
      ctl.abort();
      for (const s of live.values()) clearInterval(s.tick);
    }
  };
}
