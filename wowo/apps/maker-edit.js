// What the App maker draws while you build: the parts palette, the parts on
// the canvas, the properties of the selected part and the rules editor.
// Only HTML strings here; making-maker.js wires them up.
import { esc } from "../desk.js";
import { TYPES, EVENTS, ACTIONS, COLORS } from "../api/making-app-parts.js";
import { partHtml } from "./maker-run.js";

/** A short name for a part, for menus: "🔘 Click me". */
export function partName(p) {
  const words = p.text ?? p.label ?? p.question ?? p.title ?? p.alt ?? "";
  const short = String(words).replace(/\s+/g, " ").trim();
  return `${TYPES[p.type].icon} ${short.length > 18 ? `${short.slice(0, 17)}…` : short || TYPES[p.type].name}`;
}

export function paletteHtml() {
  return `<h3>PARTS · DRAG OR CLICK</h3>${Object.entries(TYPES)
    .map(
      ([k, t]) =>
        `<div role="button" tabindex="0" draggable="true" data-add="${k}" title="Add a ${t.name.toLowerCase()}"><i>${t.icon}</i>${t.name}</div>`
    )
    .join("")}<p class="mk-tip">Tip: drag parts up and down on the app to move them.</p>`;
}

export function canvasHtml(app, selId) {
  if (!app.parts.length) return '<p class="mk-hint mk-empty">Your app is empty.<br>Drag a part here, or click one on the left.</p>';
  return app.parts
    .map(
      (p) =>
        `<div class="mk-slot${p.id === selId ? " on" : ""}" data-part="${esc(p.id)}" draggable="true" tabindex="0" role="button" aria-label="${esc(partName(p))}, ${TYPES[p.type].name}" aria-pressed="${p.id === selId}"><div class="mk-in" inert>${partHtml(p)}</div><span class="mk-grip" aria-hidden="true">⠿</span></div>`
    )
    .join("");
}

// ---------- properties ----------
function swatches(key, value, label) {
  const none = key === "bg" ? [["", "none"]] : [];
  return `<div class="mk-sw" role="group" aria-label="${esc(label)}">${[...none, ...Object.entries(COLORS)]
    .map(
      ([name, hex]) =>
        `<button type="button" data-f="${key}" data-v="${name}" title="${name || "no color"}" aria-label="${name || "no color"}" aria-pressed="${value === name}"${hex !== "none" ? ` style="background:${hex}"` : ""}></button>`
    )
    .join("")}</div>`;
}

function field(p, [key, label, kind]) {
  const v = p[key];
  if (kind === "color") return `<div class="prop col">${esc(label)}${swatches(key, v, label)}</div>`;
  if (kind === "check")
    return `<label class="prop"><span>${esc(label)}</span><input type="checkbox" data-f="${key}"${v ? " checked" : ""}></label>`;
  if (kind === "long")
    return `<label class="prop col">${esc(label)}<textarea class="field" data-f="${key}" rows="3" maxlength="300">${esc(v)}</textarea></label>`;
  if (kind === "items")
    return `<label class="prop col">${esc(label)}<textarea class="field" data-f="${key}" rows="4">${esc(v.join("\n"))}</textarea></label>`;
  if (kind === "options")
    return `<div class="prop col">${esc(label)}${v
      .map(
        (o) =>
          `<div class="mk-row"><input class="field" data-opt-label="${esc(o.id)}" value="${esc(o.label)}" aria-label="Choice" maxlength="60"><button type="button" class="btn" data-act="opt-del" data-id="${esc(o.id)}" aria-label="Remove ${esc(o.label)}">✕</button></div>`
      )
      .join("")}<button type="button" class="btn" data-act="opt-add">+ Add a choice</button></div>`;
  const num = kind === "number";
  return `<label class="prop"><span>${esc(label)}</span><input class="field" data-f="${key}" value="${esc(String(v))}"${num ? ' type="number" inputmode="numeric"' : ' maxlength="300"'}></label>`;
}

export function propsHtml(app, sel) {
  const p = app.parts.find((x) => x.id === sel);
  const top = p
    ? `<section class="mk-sel"><h3>SELECTED · ${TYPES[p.type].name.toUpperCase()}</h3>${TYPES[p.type].fields.map((f) => field(p, f)).join("")}
      <div class="mk-row mk-tools-row">
        <button type="button" class="btn" data-act="up" aria-label="Move up">↑</button>
        <button type="button" class="btn" data-act="down" aria-label="Move down">↓</button>
        <button type="button" class="btn" data-act="copy">Copy</button>
        <button type="button" class="btn stop" data-act="remove">Remove</button>
      </div></section>`
    : `<section class="mk-sel"><h3>THIS APP</h3>
      <label class="prop"><span>Name</span><input class="field" data-app="name" value="${esc(app.name)}" maxlength="40"></label>
      <label class="prop"><span>Emoji</span><input class="field" data-app="emoji" value="${esc(app.emoji)}" maxlength="8"></label>
      <p class="mk-tip">Click a part on the app to change it. Press ▶ Try it to use your app.</p></section>`;
  return `${top}<section class="mk-rules">${rulesHtml(app, sel)}</section>`;
}

// ---------- rules ----------
const opt = (value, label, on) => `<option value="${esc(value)}"${on ? " selected" : ""}>${esc(label)}</option>`;

function ruleHtml(app, r) {
  const src = app.parts.find((p) => p.id === r.when.part);
  const def = ACTIONS[r.do.action];
  const targets = app.parts.filter((p) => def.target.includes(p.type));
  const value = !def.value
    ? ""
    : def.value === "color"
      ? `<select class="field" data-r="value" aria-label="Color">${Object.keys(COLORS)
          .map((c) => opt(c, c, r.do.value === c))
          .join("")}</select>`
      : `<input class="field" data-r="value" value="${esc(r.do.value)}" placeholder="${esc(def.value)}" aria-label="Words" maxlength="120">`;
  return `<div class="mk-rule" data-rule="${esc(r.id)}">
    <span class="lg ev">when <select class="field" data-r="part" aria-label="Which part">${app.parts
      .map((p) => opt(p.id, partName(p), p.id === r.when.part))
      .join("")}</select><select class="field" data-r="event" aria-label="What happens">${(src ? TYPES[src.type].events : [])
      .map((e) => opt(e, EVENTS[e], e === r.when.event))
      .join("")}</select></span>
    <span class="lg do">do <select class="field" data-r="action" aria-label="What to do">${Object.entries(ACTIONS)
      .map(([k, a]) => opt(k, a.name, k === r.do.action))
      .join("")}</select>${
      def.target.length
        ? targets.length
          ? `<select class="field" data-r="target" aria-label="On which part">${(r.do.target ? [] : [["", "pick a part"]])
              .map(([v, l]) => opt(v, l, true))
              .join("")}${targets.map((p) => opt(p.id, partName(p), p.id === r.do.target)).join("")}</select>`
          : `<em>add a ${def.target.map((t) => TYPES[t].name.toLowerCase()).join(" or ")} first</em>`
        : ""
    }${value}</span>
    <button type="button" class="btn mk-x" data-act="rule-del" aria-label="Remove this rule">✕</button>
  </div>`;
}

function rulesHtml(app, sel) {
  const mine = sel ? app.rules.filter((r) => r.when.part === sel || r.do.target === sel) : app.rules;
  const head = sel ? "RULES FOR THIS PART" : "RULES";
  const list = mine.length
    ? mine.map((r) => ruleHtml(app, r)).join("")
    : `<p class="mk-tip">${app.parts.length ? "No rules yet. Rules make parts do things to each other." : "Add a part first."}</p>`;
  return `<h3>${head}</h3>${list}${app.parts.length ? `<button type="button" class="btn mk-add-rule" data-act="rule-add">+ Add a rule</button>` : ""}<p class="mk-tip">Use <b>{value}</b> in words to mean what was typed, voted or rolled.</p>`;
}
