// Markup of the Music window: Winamp 2.x main window, equalizer and playlist
// editor, drawn with CSS (winamp.css, winamp-eq-pl.css) and small canvases.
import { BANDS } from "./winamp-audio.js";

const ICON = {
  prev: `<path d="M3 4h2v8H3zM5 8l5-4v8zM9 8l5-4v8z"/>`,
  play: `<path d="M6 3.5l7 4.5-7 4.5z"/>`,
  pause: `<path d="M5 4h2.5v8H5zM9.5 4H12v8H9.5z"/>`,
  stop: `<path d="M4.5 4.5h7v7h-7z"/>`,
  next: `<path d="M2 4l5 4-5 4zM6 4l5 4-5 4zM11 4h2v8h-2z"/>`,
  eject: `<path d="M8 3l5 5H3zM3 10h10v2H3z"/>`
};
const svg = (name) => `<svg viewBox="0 0 16 16" aria-hidden="true">${ICON[name]}</svg>`;

const TRANSPORT = [
  ["prev", "Previous track (Z)"],
  ["play", "Play (X)"],
  ["pause", "Pause (C)"],
  ["stop", "Stop (V)"],
  ["next", "Next track (B)"]
];

const BAND_LABELS = ["60", "170", "310", "600", "1K", "3K", "6K", "12K", "14K", "16K"];

/** Winamp's built-in presets, in dB from -12 to +12. */
export const PRESETS = {
  Classical: [0, 0, 0, 0, 0, 0, -7.2, -7.2, -7.2, -9.6],
  Club: [0, 0, 8, 5.6, 5.6, 5.6, 3.2, 0, 0, 0],
  Dance: [9.6, 7.2, 2.4, 0, 0, -5.6, -7.2, -7.2, 0, 0],
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  "Full Bass": [-8, 9.6, 9.6, 5.6, 1.6, -4, -8, -10.4, -11.2, -11.2],
  "Full Bass & Treble": [7.2, 5.6, 0, -7.2, -4.8, 1.6, 8, 11.2, 12, 12],
  "Full Treble": [-9.6, -9.6, -9.6, -4, 2.4, 11.2, 12, 12, 12, 12],
  "Laptop Speakers/Headphones": [4.8, 11.2, 5.6, -3.2, -2.4, 1.6, 4.8, 9.6, 12, 12],
  "Large Hall": [10.4, 10.4, 5.6, 5.6, 0, -4.8, -4.8, -4.8, 0, 0],
  Live: [-4.8, 0, 4, 5.6, 5.6, 5.6, 4, 2.4, 2.4, 2.4],
  Party: [7.2, 7.2, 0, 0, 0, 0, 0, 0, 7.2, 7.2],
  Pop: [-1.6, 4.8, 7.2, 8, 5.6, 0, -2.4, -2.4, -1.6, -1.6],
  Reggae: [0, 0, 0, -5.6, 0, 6.4, 6.4, 0, 0, 0],
  Rock: [8, 4.8, -5.6, -8, -3.2, 4, 8.8, 11.2, 11.2, 11.2],
  Ska: [-2.4, -4.8, -4, 0, 4, 5.6, 8.8, 9.6, 11.2, 9.6],
  Soft: [4.8, 1.6, 0, -2.4, 0, 4, 8, 9.6, 11.2, 12],
  "Soft Rock": [4, 4, 2.4, 0, -4, -5.6, -3.2, 0, 2.4, 8.8],
  Techno: [8, 5.6, 0, -5.6, -4.8, 0, 8, 9.6, 9.6, 8.8]
};

/** The playlist's pop-up button strips, bottom item first like Winamp. */
export const MENUS = {
  add: [["add-file", "FILE"], ["add-dir", "DIR"], ["add-url", "URL"]],
  rem: [["rem-sel", "SEL"], ["crop", "CROP"], ["rem-all", "ALL"]],
  sel: [["sel-all", "ALL"], ["sel-none", "NONE"], ["sel-inv", "INV"]],
  misc: [["sort", "SORT"], ["info", "INFO"], ["randomize", "RAND"]],
  list: [["new-list", "NEW"]]
};

const label = (text, cls = "", color = "") =>
  `<canvas class="${cls}" data-label="${text}"${color ? ` data-color="${color}"` : ""} aria-hidden="true"></canvas>`;

const slider = (kind, cls, name, extra = "") =>
  `<div class="wa-slider ${cls}" data-slider="${kind}" ${extra} role="slider" tabindex="0" aria-label="${name}"><i class="wa-thumb"></i></div>`;

function main() {
  return `<div class="wa-main" data-drop="replace">
  <div class="wa-clutter">
    <button type="button" data-act="about" title="About" aria-label="About">O</button>
    <button type="button" data-act="top" aria-pressed="false" title="Always on top" aria-label="Always on top">A</button>
    <button type="button" data-act="info" title="File info (I)" aria-label="File info">I</button>
    <button type="button" data-act="double" aria-pressed="false" title="Double size (Ctrl+D)" aria-label="Double size">D</button>
    <button type="button" data-act="vis" title="Visualization" aria-label="Visualization">V</button>
    <button type="button" data-act="video" title="YouTube video window" aria-label="Video window">Y</button>
  </div>
  <div class="wa-lcd wa-lcd-l" aria-hidden="true"></div>
  <i class="wa-status" data-s="stop" aria-hidden="true"></i>
  <canvas class="wa-time" width="63" height="13" data-act="time" title="Click to show time remaining"></canvas>
  <canvas class="wa-vis" width="76" height="16" data-act="vis" title="Click to change the visualization"></canvas>
  <div class="wa-lcd wa-songbox"><canvas class="wa-song" width="154" height="6" role="img" aria-label="Song title"></canvas></div>
  <div class="wa-lcd wa-kbpsbox"><canvas class="wa-kbps" width="15" height="6"></canvas></div>${label("KBPS", "wa-lbl wa-kbps-l")}
  <div class="wa-lcd wa-khzbox"><canvas class="wa-khz" width="10" height="6"></canvas></div>${label("KHZ", "wa-lbl wa-khz-l")}
  ${label("MONO", "wa-mono", "#00e000")}${label("STEREO", "wa-stereo", "#00e000")}
  ${slider("volume", "wa-vol", "Volume", `aria-valuemin="0" aria-valuemax="100"`)}
  ${slider("balance", "wa-bal", "Balance", `aria-valuemin="-100" aria-valuemax="100"`)}
  <button type="button" class="wa-tog wa-eqbtn" data-act="eq" aria-pressed="true" title="Toggle equalizer">EQ</button>
  <button type="button" class="wa-tog wa-plbtn" data-act="pl" aria-pressed="true" title="Toggle playlist editor">PL</button>
  <div class="wa-seek" data-slider="seek" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="100"><i class="wa-thumb"></i></div>
  <div class="wa-transport">${TRANSPORT.map(([a, t]) => `<button type="button" class="wa-tb wa-${a}" data-act="${a}" title="${t}" aria-label="${t}">${svg(a)}</button>`).join("")}</div>
  <button type="button" class="wa-tb wa-eject" data-act="eject" title="Open file(s) (L)" aria-label="Open files">${svg("eject")}</button>
  <button type="button" class="wa-tog wa-shuffle" data-act="shuffle" aria-pressed="false" title="Toggle shuffle (S)">SHUFFLE</button>
  <button type="button" class="wa-tog wa-repeat" data-act="repeat" aria-pressed="false" title="Toggle repeat (R)" aria-label="Repeat"><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M3 2h9v2H4v3h5V5l3 3-3 3V9H2V2z"/></svg></button>
  <button type="button" class="wa-logo" data-act="about" title="About" aria-label="About"><svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6"/><path d="M8 1.8L4.2 7.6h2.7L5.6 12.2l4.2-6.1H7.1z"/></svg></button>
</div>`;
}

function eq() {
  const bands = BANDS.map(
    (hz, i) => `<div class="wa-band" style="--i:${i}">${slider("band", "wa-eqs", `${BAND_LABELS[i]} Hz`, `data-i="${i}" aria-orientation="vertical" aria-valuemin="-12" aria-valuemax="12"`)}${label(BAND_LABELS[i], "wa-bandl")}</div>`
  );
  const presets = Object.keys(PRESETS)
    .map((name) => `<button type="button" role="menuitem" data-preset="${name}">${name}</button>`)
    .join("");
  return `<div class="wa-eq" data-drop="append">
  <div class="wa-sub"><span class="wa-sub-ttl" data-t="WINAMP EQUALIZER"></span><button type="button" class="wa-sub-x" data-act="eq" aria-label="Close equalizer"></button></div>
  <button type="button" class="wa-tog wa-eqon" data-act="eq-on" aria-pressed="true">ON</button>
  <button type="button" class="wa-tog wa-eqauto" data-act="eq-auto" aria-pressed="false">AUTO</button>
  <canvas class="wa-eqgraph" width="113" height="19" aria-hidden="true"></canvas>
  <button type="button" class="wa-eqpre" data-act="presets" aria-haspopup="menu" aria-expanded="false">PRESETS</button>
  <div class="wa-band wa-pre">${slider("preamp", "wa-eqs", "Preamp", `aria-orientation="vertical" aria-valuemin="-12" aria-valuemax="12"`)}${label("PREAMP", "wa-bandl")}</div>
  ${label("+12DB", "wa-db wa-db-t")}${label("+0DB", "wa-db wa-db-m")}${label("-12DB", "wa-db wa-db-b")}
  ${bands.join("")}
  <div class="wa-presets" role="menu" hidden><div class="wa-presets-h">LOAD PRESET</div>${presets}</div>
</div>`;
}

function playlist() {
  const menu = (name, text) =>
    `<button type="button" class="wa-plb" data-menu="${name}" aria-haspopup="menu">${text}</button>`;
  const mini = TRANSPORT.map(([a, t]) => `<button type="button" class="wa-mb" data-act="${a}" aria-label="${t}"></button>`).join("") +
    `<button type="button" class="wa-mb" data-act="eject" aria-label="Open files"></button>`;
  return `<div class="wa-pl" data-drop="append">
  <div class="wa-sub wa-pl-top"><span class="wa-sub-ttl" data-t="WINAMP PLAYLIST"></span><button type="button" class="wa-sub-x" data-act="pl" aria-label="Close playlist editor"></button></div>
  <div class="wa-pl-mid">
    <ol class="wa-list" role="listbox" aria-label="Playlist" aria-multiselectable="true" tabindex="0"></ol>
    <div class="wa-scroll" aria-hidden="true"><i class="wa-sthumb"></i></div>
  </div>
  <div class="wa-pl-foot">
    <div class="wa-plbs">${menu("add", "ADD")}${menu("rem", "REM")}${menu("sel", "SEL")}${menu("misc", "MISC")}</div>
    <div class="wa-plinfo">
      <canvas class="wa-total" width="80" height="6" aria-label="Running time"></canvas>
      <div class="wa-minis">${mini}</div>
      <canvas class="wa-mini" width="30" height="6" aria-hidden="true"></canvas>
    </div>
    ${menu("list", "LIST<br>OPTS")}
  </div>
  <div class="wa-pop" role="menu" hidden></div>
  <input type="file" class="wa-file" multiple accept="audio/*,.mp3,.ogg,.oga,.opus,.wav,.flac,.m4a,.aac,.webm" hidden>
  <input type="file" class="wa-dir" webkitdirectory multiple hidden>
</div>`;
}

/** The whole window body. */
export const markup = () => `<div class="wa" tabindex="-1">${main()}${eq()}${playlist()}<div class="wa-dropmsg" aria-hidden="true">DROP FILES TO PLAY</div></div>`;

/** The strip of buttons a playlist menu button pops up. */
export function popMenu(name) {
  return MENUS[name]
    .slice()
    .reverse()
    .map(([act, text]) => `<button type="button" role="menuitem" data-act="${act}">${text}</button>`)
    .join("");
}
