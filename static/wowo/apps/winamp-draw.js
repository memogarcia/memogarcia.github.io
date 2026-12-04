// Winamp pixel drawing: the 5x6 display font, the big time digits, the
// spectrum analyzer / oscilloscope and the EQ curve. Everything is drawn
// on small canvases at 1:1 and scaled with `image-rendering: pixelated`.

// 4x5 glyphs, one 4-bit row each (MSB = left pixel). Cells are 5x6.
const GLYPHS = {
  A: "6,9,f,9,9", B: "e,9,e,9,e", C: "7,8,8,8,7", D: "e,9,9,9,e", E: "f,8,e,8,f",
  F: "f,8,e,8,8", G: "7,8,b,9,7", H: "9,9,f,9,9", I: "e,4,4,4,e", J: "3,1,1,9,6",
  K: "9,a,c,a,9", L: "8,8,8,8,f", M: "9,f,f,9,9", N: "9,d,b,9,9", O: "6,9,9,9,6",
  P: "e,9,e,8,8", Q: "6,9,9,a,5", R: "e,9,e,a,9", S: "7,8,6,1,e", T: "e,4,4,4,4",
  U: "9,9,9,9,6", V: "9,9,9,6,6", W: "9,9,f,f,9", X: "9,9,6,9,9", Y: "9,9,7,1,6",
  Z: "f,1,6,8,f",
  0: "6,b,d,9,6", 1: "4,c,4,4,e", 2: "e,1,6,8,f", 3: "e,1,6,1,e", 4: "9,9,f,1,1",
  5: "f,8,e,1,e", 6: "6,8,e,9,6", 7: "f,1,2,4,4", 8: "6,9,6,9,6", 9: "6,9,7,1,6",
  "-": "0,0,6,0,0", ".": "0,0,0,0,4", ":": "0,4,0,4,0", "(": "2,4,4,4,2", ")": "4,2,2,2,4",
  "[": "6,4,4,4,6", "]": "6,2,2,2,6", "'": "4,4,0,0,0", ",": "0,0,0,4,8", "!": "4,4,4,0,4",
  "?": "e,1,6,0,4", "/": "1,1,2,4,8", "&": "4,a,5,a,5", "+": "0,4,e,4,0", _: "0,0,0,0,f",
  "%": "9,1,6,8,9", "#": "5,f,5,f,5", "*": "0,a,4,a,0", "=": "0,f,0,f,0", '"': "a,a,0,0,0",
  "@": "6,9,b,8,7", "<": "1,2,4,2,1", ">": "8,4,2,4,8", "~": "0,5,a,0,0", $: "7,a,6,5,e"
};
const ROWS = Object.fromEntries(
  Object.entries(GLYPHS).map(([ch, rows]) => [ch, rows.split(",").map((h) => parseInt(h, 16))])
);

/** Uppercases and strips accents, the way Winamp's skin font would show it. */
export function plain(text) {
  return String(text)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase();
}

/** Width in pixels of `text` in the display font. */
export const textWidth = (text) => plain(text).length * 5;

/** Draws `text` in the 5x6 font at (x, y). */
export function drawText(ctx, text, x, y, color) {
  ctx.fillStyle = color;
  for (const ch of plain(text)) {
    const rows = ROWS[ch];
    if (rows) {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 4; c++) if (rows[r] & (8 >> c)) ctx.fillRect(x + c, y + r, 1, 1);
      }
    }
    x += 5;
  }
}

/** Renders a whole line once, for the scrolling song title. */
export function textStrip(text, color) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(5, textWidth(text));
  canvas.height = 6;
  drawText(canvas.getContext("2d"), text, 0, 0, color);
  return canvas;
}

/** Fills every `canvas[data-label]` under root with its label. */
export function paintLabels(root) {
  for (const canvas of root.querySelectorAll("canvas[data-label]")) {
    const text = canvas.dataset.label;
    canvas.width = textWidth(text);
    canvas.height = 6;
    drawText(canvas.getContext("2d"), text, 0, 0, canvas.dataset.color || "#bfc3cf");
  }
}

// ---------- big time digits (9x13, seven segments) ----------
const SEG = {
  a: [2, 0, 5, 2], b: [7, 1, 2, 5], c: [7, 7, 2, 5], d: [2, 11, 5, 2],
  e: [0, 7, 2, 5], f: [0, 1, 2, 5], g: [2, 5, 5, 2]
};
const DIGIT = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];
let digitFill;

function digit(ctx, n, x) {
  for (const s of DIGIT[n]) {
    const [sx, sy, w, h] = SEG[s];
    ctx.fillRect(x + sx, sy, w, h);
  }
}

/**
 * The time display: an optional minus, mm:ss. `blank` clears it (stopped, or
 * the "off" half of the paused blink).
 */
export function drawTime(canvas, seconds, { minus = false, blank = false } = {}) {
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (blank) return;
  if (!digitFill) {
    digitFill = ctx.createLinearGradient(0, 0, 0, 13);
    digitFill.addColorStop(0, "#5cf75c");
    digitFill.addColorStop(1, "#00b400");
  }
  ctx.fillStyle = digitFill;
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.min(99, Math.floor(s / 60));
  const sec = s % 60;
  if (minus) ctx.fillRect(2, 6, 5, 2);
  digit(ctx, Math.floor(m / 10), 12);
  digit(ctx, m % 10, 24);
  ctx.fillRect(37, 3, 2, 2);
  ctx.fillRect(37, 8, 2, 2);
  digit(ctx, Math.floor(sec / 10), 42);
  digit(ctx, sec % 10, 54);
}

// ---------- visualization ----------
// viscolor.txt of the base skin: 0 background, 1 grid dots, 2..17 the
// analyzer from top (red) to bottom (green), 18..22 oscilloscope, 23 peaks.
const VIS = [
  "#000000", "#182129", "#ef3110", "#ce2910", "#d65a00", "#d66600", "#d67300", "#c67b08",
  "#dea518", "#d6b521", "#bdde29", "#94de21", "#29ce10", "#32be10", "#39b510", "#319c08",
  "#299400", "#188408", "#ffffff", "#d6d6de", "#b5bdbd", "#a0aaaf", "#949ca5", "#969696"
];
export const VIS_MODES = ["spectrum", "scope", "off"];
const BARS = 19;
const bars = new Float32Array(BARS);
const peaks = new Float32Array(BARS);
const fall = new Float32Array(BARS);

function grid(ctx, w, h) {
  ctx.fillStyle = VIS[0];
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = VIS[1];
  for (let y = 1; y < h; y += 2) for (let x = 1; x < w; x += 2) ctx.fillRect(x, y, 1, 1);
}

/** Lets the bars and peaks fall back to zero (after stop). */
export function resetVis() {
  bars.fill(0);
  peaks.fill(0);
  fall.fill(0);
}

/** True while bars or peaks are still falling. */
export const visMoving = () => bars.some((b) => b > 0.05) || peaks.some((p) => p > 0.05);

/**
 * One frame of the visualization. `freq` is byte frequency data (or null when
 * silent), `wave` byte time-domain data, `nyquist` half the sample rate.
 */
export function drawVis(canvas, mode, { freq = null, wave = null, nyquist = 22050 } = {}) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  grid(ctx, w, h);
  if (mode === "off") return;
  if (mode === "scope") {
    if (!wave) return;
    let prev = null;
    for (let x = 0; x < 75; x++) {
      const v = wave[Math.floor((x / 75) * wave.length)] / 255;
      const y = Math.max(0, Math.min(h - 1, Math.round(v * (h - 1))));
      const amp = Math.abs(y - h / 2);
      ctx.fillStyle = VIS[18 + Math.min(4, Math.floor(amp / 2))];
      const from = prev === null ? y : prev;
      const top = Math.min(from, y);
      ctx.fillRect(x, top, 1, Math.abs(from - y) + 1);
      prev = y;
    }
    return;
  }
  // Spectrum: 19 bars, 3 px wide, log-spaced from 40 Hz to 16 kHz.
  const bins = freq ? freq.length : 0;
  for (let i = 0; i < BARS; i++) {
    let level = 0;
    if (bins) {
      const lo = 40 * Math.pow(400, i / BARS);
      const hi = 40 * Math.pow(400, (i + 1) / BARS);
      const a = Math.min(bins - 1, Math.floor((lo / nyquist) * bins));
      const b = Math.min(bins, Math.max(a + 1, Math.ceil((hi / nyquist) * bins)));
      let max = 0;
      for (let k = a; k < b; k++) if (freq[k] > max) max = freq[k];
      level = Math.pow(max / 255, 1.4) * h * 1.1;
    }
    bars[i] = Math.min(h, Math.max(level, bars[i] - 0.9));
    if (bars[i] >= peaks[i]) {
      peaks[i] = bars[i];
      fall[i] = 0;
    } else {
      fall[i] += 0.012;
      peaks[i] = Math.max(0, peaks[i] - fall[i]);
    }
    const x = i * 4;
    const top = h - Math.round(bars[i]);
    for (let y = top; y < h; y++) {
      ctx.fillStyle = VIS[2 + y];
      ctx.fillRect(x, y, 3, 1);
    }
    const py = h - Math.round(peaks[i]) - 1;
    if (peaks[i] > 0.5 && py >= 0) {
      ctx.fillStyle = VIS[23];
      ctx.fillRect(x, py, 3, 1);
    }
  }
}

// ---------- EQ curve ----------
/** The little graph on the equalizer: preamp line and a curve through the bands. */
export function drawEqGraph(canvas, preamp, bands) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  const y = (db) => Math.round(((12 - db) / 24) * (h - 1));
  ctx.fillStyle = "#3d4a52";
  ctx.fillRect(0, y(preamp), w, 1);
  const xs = bands.map((_, i) => 2 + (i * (w - 5)) / (bands.length - 1));
  let prev = null;
  for (let x = 0; x < w; x++) {
    let i = 0;
    while (i < xs.length - 2 && x > xs[i + 1]) i++;
    const t = Math.max(0, Math.min(1, (x - xs[i]) / (xs[i + 1] - xs[i])));
    const s = t * t * (3 - 2 * t);
    const yy = y(bands[i] + (bands[i + 1] - bands[i]) * s);
    const from = prev === null ? yy : prev;
    const top = Math.min(from, yy);
    // Line color follows height: red at +12, yellow at 0, green at -12.
    const k = 1 - yy / (h - 1);
    ctx.fillStyle = `hsl(${Math.round(120 - k * 120)} 90% 50%)`;
    ctx.fillRect(x, top, 1, Math.abs(from - yy) + 1);
    prev = yy;
  }
}
