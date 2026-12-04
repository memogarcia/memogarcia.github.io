// Two short chiptunes, synthesized in the browser with OfflineAudioContext and
// wrapped as WAV blobs, so the Music app has something to play before you
// drop your own files. No audio files are downloaded.

const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

// A tiny seeded random, so every visit renders the same songs.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pulse(ctx, duty) {
  const n = 32;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
  return ctx.createPeriodicWave(real, imag);
}

function noiseBuffer(ctx) {
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buf.getChannelData(0);
  const r = rng(7);
  for (let i = 0; i < data.length; i++) data[i] = r() * 2 - 1;
  return buf;
}

function voice(ctx, out, { wave, type, freq, t, len, vol, pan = 0, vibrato = 0 }) {
  const osc = ctx.createOscillator();
  if (wave) osc.setPeriodicWave(wave);
  else osc.type = type;
  osc.frequency.value = freq;
  if (vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(freq * vibrato, t + Math.min(0.3, len));
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + len + 0.05);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.setTargetAtTime(vol * 0.6, t + 0.02, len * 0.4);
  g.gain.setTargetAtTime(0, t + len * 0.9, 0.02);
  let node = osc.connect(g);
  if (pan && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    node = node.connect(p);
  }
  node.connect(out);
  osc.start(t);
  osc.stop(t + len + 0.12);
}

function drum(ctx, out, noise, kind, t, vol) {
  if (kind === "kick") {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.25);
    return;
  }
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = kind === "hat" ? "highpass" : "bandpass";
  f.frequency.value = kind === "hat" ? 7000 : 1800;
  const g = ctx.createGain();
  const len = kind === "hat" ? 0.04 : 0.14;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  src.connect(f).connect(g).connect(out);
  src.start(t, ((t * 7.919) % 1) * 0.5);
  src.stop(t + len + 0.02);
}

const MAJOR = [0, 4, 7];
const MINOR = [0, 3, 7];

/** Renders one song from its recipe. */
async function render(song) {
  const { rate, channels, bpm, bars, chords, seed } = song;
  const beat = 60 / bpm;
  const seconds = bars * 4 * beat + 1.2;
  const ctx = new OfflineAudioContext(channels, Math.ceil(seconds * rate), rate);
  const out = ctx.createGain();
  out.gain.value = 0.8;
  out.connect(ctx.destination);
  const r = rng(seed);
  const lead = pulse(ctx, song.duty);
  const thin = pulse(ctx, 0.125);
  const noise = noiseBuffer(ctx);
  let motif = null;
  for (let bar = 0; bar < bars; bar++) {
    const [root, quality] = chords[bar % chords.length];
    const tones = quality === "m" ? MINOR : MAJOR;
    const t0 = bar * 4 * beat;
    // Bass: root and fifth in eighths (or halves for the slow one).
    const step = song.slow ? 2 : 0.5;
    for (let b = 0; b < 4; b += step) {
      const note = root - 24 + (Math.round(b / step) % 2 && !song.slow ? 7 : 0);
      voice(ctx, out, { type: "triangle", freq: midi(note), t: t0 + b * beat, len: step * beat * 0.95, vol: 0.32 });
    }
    // Arpeggio: chord tones in sixteenths, an octave up.
    for (let s = 0; s < 16; s++) {
      const note = root + 12 + tones[s % 3] + (s % 6 >= 3 ? 12 : 0);
      voice(ctx, out, { wave: thin, freq: midi(note), t: t0 + s * beat * 0.25, len: beat * 0.2, vol: song.arpVol, pan: s % 2 ? 0.35 : -0.35 });
    }
    // Melody: a motif built from chord tones, varied every other bar.
    if (bar % 2 === 0 || !motif) {
      motif = [];
      for (let s = 0; s < 8; s++) {
        if (r() < song.rest) motif.push(null);
        else motif.push(tones[Math.floor(r() * 3)] + (r() < 0.3 ? 12 : 0) + (r() < 0.2 ? 2 : 0));
      }
    }
    if (bar >= song.leadFrom) {
      let held = 0;
      for (let s = 0; s < 8; s += 1 + held) {
        held = song.slow && r() < 0.5 ? 1 : 0;
        const n = motif[s];
        if (n === null) continue;
        voice(ctx, out, {
          wave: lead,
          freq: midi(root + 12 + n),
          t: t0 + s * beat * 0.5,
          len: beat * 0.5 * (1 + held) * 0.92,
          vol: song.leadVol,
          vibrato: song.slow ? 0.006 : 0.003
        });
      }
    }
    // Drums.
    for (let b = 0; b < 4; b++) {
      const t = t0 + b * beat;
      if (song.kick && (b === 0 || b === 2)) drum(ctx, out, noise, "kick", t, 0.55);
      if (song.snare && (b === 1 || b === 3)) drum(ctx, out, noise, "snare", t, 0.22);
      drum(ctx, out, noise, "hat", t + beat * 0.5, song.slow ? 0.05 : 0.08);
    }
  }
  const buffer = await ctx.startRendering();
  return { buffer, seconds };
}

/** 16-bit PCM WAV from an AudioBuffer. */
function wav(buffer) {
  const ch = buffer.numberOfChannels;
  const len = buffer.length;
  const data = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const str = (o, s) => [...s].forEach((c, i) => data.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  data.setUint32(4, 36 + len * ch * 2, true);
  str(8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, ch, true);
  data.setUint32(24, buffer.sampleRate, true);
  data.setUint32(28, buffer.sampleRate * ch * 2, true);
  data.setUint16(32, ch * 2, true);
  data.setUint16(34, 16, true);
  str(36, "data");
  data.setUint32(40, len * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, c) => buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, chans[c][i]));
      data.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([data], { type: "audio/wav" });
}

const SONGS = [
  {
    artist: "The Modems", title: "dial tone summer", rate: 44100, channels: 2, bpm: 132, bars: 16, seed: 11,
    chords: [[60, ""], [57, "m"], [53, ""], [55, ""]], duty: 0.25, leadVol: 0.16, arpVol: 0.05,
    rest: 0.2, leadFrom: 2, kick: true, snare: true
  },
  {
    artist: "Lake Moth", title: "slow bus home", rate: 22050, channels: 1, bpm: 84, bars: 12, seed: 5,
    chords: [[57, "m"], [53, ""], [60, ""], [55, ""]], duty: 0.5, leadVol: 0.13, arpVol: 0.04,
    rest: 0.35, leadFrom: 1, kick: true, snare: false, slow: true
  }
];

/** The seed playlist: tracks with blob URLs. Empty if the browser cannot render. */
export async function seedTracks() {
  if (typeof OfflineAudioContext === "undefined") return [];
  const out = [];
  for (const song of SONGS) {
    try {
      const { buffer } = await render(song);
      const blob = wav(buffer);
      out.push({
        title: song.title,
        artist: song.artist,
        url: URL.createObjectURL(blob),
        duration: buffer.duration,
        kbps: Math.round((song.rate * song.channels * 16) / 1000),
        khz: Math.round(song.rate / 1000),
        mono: song.channels === 1,
        seed: true
      });
    } catch (error) {
      console.warn("wowo music: could not synthesize", song.title, error);
    }
  }
  return out;
}
