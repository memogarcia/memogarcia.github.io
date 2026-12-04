// The editor's left panel: Blocks, Look and CSS tabs.
import { esc } from "../desk.js";
import { KINDS, ADD_ORDER, BLOCK_TYPES, BACKGROUNDS, TILE, FONTS, FONT_NAME, ACCENTS, TRAILS, TUNES } from "./pages-model.js";

const FONT_STYLE = {
  round: "font-family:var(--fun)",
  web: "font-family:Georgia,'Times New Roman',serif",
  pixel: "font-family:var(--px);font-size:9px",
  hand: "font-family:'Comic Sans MS','Chalkboard SE',cursive",
  type: "font-family:'Courier New',Courier,monospace"
};

export const SNIPPETS = {
  "Blink my name": ".pg-name { animation: wowo-blink 1s steps(1) infinite; }",
  "Rainbow headings": "h3 { animation: wowo-rainbow 3s linear infinite; }",
  "Dotted boxes": ".pg-blk { border: 2px dotted var(--accent); background: #fffef0; }",
  "Tilted photos": ".pg-ph:nth-child(odd) { transform: rotate(-4deg); }\n.pg-ph:nth-child(even) { transform: rotate(3deg); }",
  "Wobbly avatar": ".pg-head .bi { animation: wowo-wobble 1.2s ease-in-out infinite; }"
};

const opts = (map, on) => Object.entries(map).map(([k, n]) => `<option value="${k}"${k === on ? " selected" : ""}>${esc(n)}</option>`).join("");

function blocksPane(S) {
  const rows = S.doc.blocks
    .map((b, i) => {
      const k = KINDS[b.type];
      const note = b.hidden ? "Hidden" : k.from ?? "";
      return `<div class="blk${b.id === S.sel ? " sel" : ""}${b.hidden ? " hid" : ""}" data-id="${esc(b.id)}" tabindex="0" role="listitem" aria-label="${esc(b.title || BLOCK_TYPES[b.type])}${b.hidden ? ", hidden" : ""}. Alt and arrow keys move it.">
<span class="grip" aria-hidden="true">⋮⋮</span><span class="blk-ic" aria-hidden="true">${k.icon}</span><span class="blk-nm">${esc(b.title || BLOCK_TYPES[b.type])}</span>${note ? `<span class="eye">${note}</span>` : ""}
<span class="blk-acts"><button type="button" data-row="up" aria-label="Move up"${i ? "" : " disabled"}>↑</button><button type="button" data-row="down" aria-label="Move down"${i < S.doc.blocks.length - 1 ? "" : " disabled"}>↓</button><button type="button" data-row="hide" aria-label="${b.hidden ? "Show" : "Hide"}" >${b.hidden ? "Show" : "Hide"}</button><button type="button" data-row="remove" aria-label="Remove" title="Remove">✕</button></span></div>`;
    })
    .join("");
  const has = new Set(S.doc.blocks.map((b) => b.type));
  const add = ADD_ORDER.map((t) => {
    const off = !KINDS[t].many && has.has(t);
    return `<button type="button" data-add="${t}"${off ? ` disabled title="Already on your page"` : ""}><span aria-hidden="true">${KINDS[t].icon}</span>${esc(BLOCK_TYPES[t])}</button>`;
  }).join("");
  return `<h3>ON YOUR PAGE · DRAG TO MOVE</h3><div class="blist" role="list">${rows || `<p class="ed-empty">No blocks yet.</p>`}</div>
<h3>ADD A BLOCK</h3><div class="addgrid">${add}</div>
<p class="ed-tip">Click any text on the page to change it.</p>`;
}

function lookPane(S) {
  const L = S.doc.look;
  const tiles = BACKGROUNDS.map(
    (b) => `<button type="button" class="tile${L.bg === b ? " on" : ""}" data-bg="${b}" aria-label="Background: ${b}" aria-pressed="${L.bg === b}" style="background:${TILE[b]}"></button>`
  ).join("");
  const fonts = FONTS.map(
    (f) => `<button type="button" data-font="${f}" class="${L.font === f ? "on" : ""}" aria-pressed="${L.font === f}" style="${FONT_STYLE[f]}">${FONT_NAME[f]}</button>`
  ).join("");
  const accents = ACCENTS.map(
    (c) => `<button type="button" class="sw${L.accent === c ? " on" : ""}" data-accent="${c}" aria-label="Accent ${c}" style="background:${c}"></button>`
  ).join("");
  return `<h3>BACKGROUND</h3><div class="tiles">${tiles}</div>
<label class="lk-row"><span>Plain color</span><input type="color" data-look="color" value="${esc(L.color)}"${L.bg === "color" ? ` class="on"` : ""}></label>
<label class="lk-row lk-img"><span>Image</span><input type="url" class="field" data-look="image" placeholder="https://…/tile.gif" value="${esc(L.image)}" spellcheck="false" autocomplete="off"></label>
<label class="lk-row"><input type="checkbox" data-look="tile"${L.tile ? " checked" : ""}><span>Repeat the image</span></label>
<small class="lk-err" role="alert" hidden>Use an https:// link to an image.</small>
<h3>FONT</h3><div class="fonts">${fonts}</div>
<h3>ACCENT</h3><div class="swatches">${accents}<label class="sw-pick" title="Pick any color"><input type="color" data-look="accent" value="${esc(L.accent)}" aria-label="Accent color"></label></div>
<h3>EXTRAS</h3>
<label class="lk-row"><span>Cursor trail</span><select data-look="trail">${opts(TRAILS, L.trail)}</select></label>
<label class="lk-row"><span>Page music</span><select data-look="music">${opts(TUNES, L.music)}</select></label>
<small class="ed-tip">Visitors press play. Browsers do not start sound on their own.</small>`;
}

function cssPane(S) {
  const snips = Object.keys(SNIPPETS).map((n) => `<button type="button" data-snip="${esc(n)}">+ ${esc(n)}</button>`).join("");
  return `<h3>CSS · FOR TINKERERS</h3>
<textarea class="css-edit" spellcheck="false" aria-label="Page CSS" aria-describedby="css-status" placeholder=".pg-name { color: hotpink; }"></textarea>
<div class="css-status" id="css-status" role="status"></div>
<h3>TRY ONE</h3><div class="addgrid snips">${snips}</div>
<small class="css-note">It only reaches your page. Hooks: <code>.pg</code> <code>.pg-head</code> <code>.pg-name</code> <code>.pg-blk</code> <code>.pg-about</code> <code>.pg-photos</code> <code>h3</code> <code>a</code>, and <code>var(--accent)</code>. Animations: <code>wowo-blink</code> <code>wowo-rainbow</code> <code>wowo-wobble</code> <code>wowo-spin</code>. Left out: @import, scripts, http:// images, position: fixed.</small>`;
}

export function sideHtml(S) {
  const tabs = [
    ["blocks", "Blocks"],
    ["look", "Look"],
    ["css", "CSS"]
  ]
    .map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${S.tab === k}" class="${S.tab === k ? "on" : ""}">${n}</button>`)
    .join("");
  const pane = S.tab === "look" ? lookPane(S) : S.tab === "css" ? cssPane(S) : blocksPane(S);
  return `<div class="ed-tabs" role="tablist">${tabs}</div><div class="ed-pane" role="tabpanel" data-pane="${S.tab}">${pane}</div>`;
}

/** Text for the CSS status line. */
export function cssStatus(dropped) {
  return dropped.length ? `Left out: ${dropped.slice(0, 4).join(", ")}${dropped.length > 4 ? "…" : ""}` : "Applied to your page.";
}
