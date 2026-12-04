// Page extras from the Look tab: a cursor trail and a little synth tune.
// No audio files: the tune is made with WebAudio when a visitor presses play.

const GLYPHS = { sparkles: ["✦", "✧", "⋆"], hearts: ["♥", "♡"], stars: ["★", "☆"] };
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Lets `area` draw a trail when its data-trail says so. Call once per area. */
export function trail(area) {
  let last = 0;
  area.addEventListener("pointermove", (e) => {
    const kind = area.dataset.trail;
    if (!GLYPHS[kind] || calm() || e.pointerType === "touch") return;
    const t = performance.now();
    if (t - last < 40) return;
    last = t;
    if (area.querySelectorAll(".pg-spark").length > 24) return;
    const r = area.getBoundingClientRect();
    const s = document.createElement("span");
    s.className = `pg-spark t-${kind}`;
    s.setAttribute("aria-hidden", "true");
    const set = GLYPHS[kind];
    s.textContent = set[Math.floor(Math.random() * set.length)];
    s.style.left = `${e.clientX - r.left + area.scrollLeft}px`;
    s.style.top = `${e.clientY - r.top + area.scrollTop}px`;
    s.style.setProperty("--dx", `${Math.round(Math.random() * 24 - 12)}px`);
    area.append(s);
    s.addEventListener("animationend", () => s.remove(), { once: true });
    setTimeout(() => s.remove(), 1200);
  });
}

// ---------- page music ----------
// Each tune: tempo (seconds per beat), wave, and [midi note | 0 for rest, beats].
const TUNE = {
  lullaby: {
    beat: 0.42,
    wave: "sine",
    notes: [[72, 1], [76, 1], [79, 2], [77, 1], [76, 1], [74, 2], [72, 1], [74, 1], [76, 1], [72, 1], [71, 2], [0, 2]]
  },
  arcade: {
    beat: 0.14,
    wave: "square",
    notes: [[76, 1], [76, 1], [0, 1], [76, 1], [0, 1], [72, 1], [76, 2], [79, 2], [0, 2], [67, 2], [0, 2], [72, 2], [67, 2], [64, 2], [69, 2], [71, 2], [70, 1], [69, 2], [0, 2]]
  },
  rain: {
    beat: 0.3,
    wave: "triangle",
    notes: [[69, 1], [72, 1], [76, 1], [72, 1], [67, 1], [71, 1], [74, 1], [71, 1], [65, 1], [69, 1], [72, 1], [69, 1], [64, 2], [0, 2]]
  }
};
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
let player = null;

/** Stops the page music, if any is playing. */
export function stopMusic() {
  if (!player) return;
  clearTimeout(player.timer);
  try {
    player.gain.gain.setTargetAtTime(0.0001, player.ctx.currentTime, 0.05);
    const ctx = player.ctx;
    setTimeout(() => ctx.close().catch(() => {}), 300);
  } catch {
    /* already closed */
  }
  player.button?.setAttribute("aria-pressed", "false");
  if (player.button) player.button.textContent = player.button.textContent.replace("■", "▶");
  player = null;
}

/** Plays or stops `name` from a page's play button. */
export function toggleMusic(button, name) {
  const same = player?.button === button;
  stopMusic();
  if (same || !TUNE[name]) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const gain = ctx.createGain();
    gain.gain.value = 0.08;
    gain.connect(ctx.destination);
    player = { ctx, gain, button, timer: 0 };
    button.setAttribute("aria-pressed", "true");
    button.textContent = button.textContent.replace("▶", "■");
    const tune = TUNE[name];
    const loop = () => {
      if (!player || player.ctx !== ctx) return;
      let t = ctx.currentTime + 0.05;
      for (const [note, beats] of tune.notes) {
        const len = beats * tune.beat;
        if (note) {
          const osc = ctx.createOscillator();
          const env = ctx.createGain();
          osc.type = tune.wave;
          osc.frequency.value = hz(note);
          env.gain.setValueAtTime(0.0001, t);
          env.gain.exponentialRampToValueAtTime(1, t + 0.02);
          env.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.95);
          osc.connect(env).connect(gain);
          osc.start(t);
          osc.stop(t + len);
        }
        t += len;
      }
      player.timer = setTimeout(loop, (t - ctx.currentTime - 0.1) * 1000);
    };
    loop();
  } catch {
    stopMusic();
  }
}

/** Stops the music when its button leaves the page (redraw or window closed). */
export function musicGone() {
  if (player && !player.button?.isConnected) stopMusic();
}
