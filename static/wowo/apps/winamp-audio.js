// The Music app's sound: one <audio> element run through Web Audio.
//   source -> preamp -> 10 band filters -> balance -> analyser -> volume -> out
// The filters drop out of the chain when the EQ is off. Nothing leaves the
// browser: tracks are blob: URLs of local files or synthesized songs.

/** Winamp's ten EQ bands, in Hz. */
export const BANDS = [60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000];

const el = new Audio();
el.preload = "auto";

let ctx = null;
let nodes = null;
const state = { volume: 0.75, balance: 0, eqOn: true, preamp: 0, bands: BANDS.map(() => 0) };

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    ctx = new AC();
    const source = ctx.createMediaElementSource(el);
    const preamp = ctx.createGain();
    const filters = BANDS.map((hz, i) => {
      const f = ctx.createBiquadFilter();
      f.type = i === 0 ? "lowshelf" : i === BANDS.length - 1 ? "highshelf" : "peaking";
      f.frequency.value = hz;
      f.Q.value = 1.4;
      return f;
    });
    for (let i = 0; i < filters.length - 1; i++) filters[i].connect(filters[i + 1]);
    preamp.connect(filters[0]);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    filters[filters.length - 1].connect(pan);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.55;
    analyser.minDecibels = -88;
    analyser.maxDecibels = -22;
    const volume = ctx.createGain();
    pan.connect(analyser);
    analyser.connect(volume);
    volume.connect(ctx.destination);
    nodes = { source, preamp, filters, pan, analyser, volume };
    nodes.freq = new Uint8Array(analyser.frequencyBinCount);
    nodes.wave = new Uint8Array(analyser.fftSize);
    el.volume = 1;
    route();
    apply();
  } catch (error) {
    console.warn("wowo music: no Web Audio, playing plain", error);
    ctx = null;
    nodes = null;
  }
}

function route() {
  const { source, preamp, pan } = nodes;
  source.disconnect();
  source.connect(state.eqOn ? preamp : pan);
}

// dB of the preamp: Winamp's preamp also tames clipping from boosted bands.
const gain = (db) => Math.pow(10, db / 20);

function apply() {
  if (!nodes) {
    el.volume = state.volume;
    return;
  }
  const t = ctx.currentTime;
  nodes.volume.gain.setTargetAtTime(state.volume, t, 0.015);
  if (nodes.pan.pan) nodes.pan.pan.setTargetAtTime(state.balance, t, 0.015);
  nodes.preamp.gain.setTargetAtTime(gain(state.preamp), t, 0.015);
  nodes.filters.forEach((f, i) => f.gain.setTargetAtTime(state.bands[i], t, 0.015));
}

/** Creates the audio graph on first use. Call from a click or key press. */
export function wake() {
  if (!ctx) build();
  if (ctx?.state === "suspended") ctx.resume().catch(() => {});
}

export const media = el;

export function load(url) {
  el.src = url;
  el.load();
}
export function unload() {
  el.removeAttribute("src");
  el.load();
}
export function play() {
  wake();
  return el.play();
}
export const pause = () => el.pause();
export function stop() {
  el.pause();
  if (el.src && Number.isFinite(el.duration)) el.currentTime = 0;
}
export function seek(seconds) {
  if (!el.src || !Number.isFinite(el.duration)) return;
  el.currentTime = Math.max(0, Math.min(el.duration - 0.05, seconds));
}
export const time = () => el.currentTime || 0;
export const duration = () => (Number.isFinite(el.duration) ? el.duration : 0);
export const playing = () => Boolean(el.src) && !el.paused && !el.ended;

export const settings = () => ({ ...state, bands: [...state.bands] });

export function setVolume(v) {
  state.volume = Math.max(0, Math.min(1, v));
  apply();
}
export function setBalance(b) {
  state.balance = Math.abs(b) < 0.06 ? 0 : Math.max(-1, Math.min(1, b));
  apply();
}
export function setPreamp(db) {
  state.preamp = Math.max(-12, Math.min(12, db));
  apply();
}
export function setBand(i, db) {
  state.bands[i] = Math.max(-12, Math.min(12, db));
  apply();
}
export function setEqOn(on) {
  state.eqOn = Boolean(on);
  if (nodes) route();
}

/** Analyser data for the visualization, or null before the graph exists. */
export function analysis() {
  if (!nodes) return null;
  nodes.analyser.getByteFrequencyData(nodes.freq);
  nodes.analyser.getByteTimeDomainData(nodes.wave);
  return { freq: nodes.freq, wave: nodes.wave, nyquist: ctx.sampleRate / 2 };
}
