((globalScope) => {
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // scaleFrom / scaleTo are lung volume, 0 (empty) to 1 (full). `mark` is what
  // gets printed under the chart at the start of the phase.
  const inhale = (seconds, scaleFrom = 0, scaleTo = 1, more) =>
    ({ kind: 'inhale', label: 'Inhale', mark: 'in', seconds, scaleFrom, scaleTo, ...more });
  const exhale = (seconds, scaleFrom = 1, scaleTo = 0, more) =>
    ({ kind: 'exhale', label: 'Exhale', mark: 'out', seconds, scaleFrom, scaleTo, ...more });
  const hold = (seconds, more) =>
    ({ kind: 'hold', label: 'Hold', mark: 'hold', seconds, scaleFrom: 1, scaleTo: 1, ...more });
  const holdEmpty = (seconds, more) =>
    ({ kind: 'hold-empty', label: 'Hold', mark: 'hold', seconds, scaleFrom: 0, scaleTo: 0, ...more });

  const PATTERNS = {
    box: {
      name: 'Box Breathing',
      shortName: 'Box',
      ratio: '4-4-4-4',
      phases: [inhale(4), hold(4), exhale(4), holdEmpty(4)],
    },
    478: {
      name: '4-7-8 Breathing',
      shortName: '4-7-8',
      ratio: '4-7-8',
      phases: [inhale(4), hold(7), exhale(8)],
    },
    coherent: {
      name: 'Coherent Breathing',
      shortName: 'Coherent',
      ratio: '5-5',
      phases: [inhale(5), exhale(5)],
    },
    sigh: {
      name: 'Physiological Sigh',
      shortName: 'Sigh',
      ratio: '2+1-6',
      phases: [
        inhale(2, 0, 0.72),
        { kind: 'inhale-top', label: 'Top up', mark: '+', seconds: 1, scaleFrom: 0.72, scaleTo: 1 },
        exhale(6),
      ],
    },
    // Counted in rounds, not minutes. The phases are printed by wimHofSession.
    wimhof: {
      name: 'Wim Hof Method',
      shortName: 'Wim Hof',
      unit: 'round',
      minPps: 24,
      settle: 'lie down or sit back',
      caution: 'Sit or lie down. Never in water or while driving.',
    },
    nadi: {
      name: 'Nadi Shodhana',
      shortName: 'Nadi Shodhana',
      ratio: 'alternate nostril, 4-6',
      settle: 'right hand to your nose',
      phases: [
        inhale(4, 0, 1, { label: 'In left', mark: 'in L' }),
        exhale(6, 1, 0, { label: 'Out right', mark: 'out R' }),
        inhale(4, 0, 1, { label: 'In right', mark: 'in R' }),
        exhale(6, 1, 0, { label: 'Out left', mark: 'out L' }),
      ],
    },
    bhramari: {
      name: 'Bhramari',
      shortName: 'Bhramari',
      ratio: 'humming, 4-8',
      settle: 'lips closed, jaw loose',
      phases: [inhale(4), exhale(8, 1, 0, { label: 'Hum', mark: 'hum' })],
    },
    kapalabhati: {
      name: 'Kapalabhati',
      shortName: 'Kapalabhati',
      ratio: '30 pumps a round',
      unit: 'round',
      minPps: 40,
      settle: 'sit tall, belly loose',
      caution: 'Stop if you feel dizzy. Never in water or while driving.',
      phases: [...pumps(30), inhale(4, 0.2), hold(10), exhale(6), inhale(4, 0, 0.8), exhale(6, 0.8)],
    },
    dirga: {
      name: 'Dirga',
      shortName: 'Dirga',
      ratio: 'three parts, 2+2+2-6',
      settle: 'one hand on your belly',
      phases: [
        inhale(2, 0, 0.34, { label: 'Belly', mark: 'belly' }),
        inhale(2, 0.34, 0.67, { label: 'Ribs', mark: 'ribs' }),
        inhale(2, 0.67, 1, { label: 'Chest', mark: 'chest' }),
        exhale(6),
      ],
    },
  };

  const WIM_HOF = { rounds: 3, holdSec: 60, breaths: 30 };

  // The belly snaps in to push air out, and the inhale happens by itself.
  // `rep` numbers a quick breath. It replaces the seconds in the readout.
  function pumps(count) {
    const out = [];
    for (let rep = 1; rep <= count; rep++) {
      out.push(
        inhale(0.625, rep === 1 ? 0 : 0.2, 0.55, { label: 'Pump', mark: String(rep), rep, silent: true, say: rep === 1 ? `${count} pumps` : '' }),
        exhale(0.375, 0.55, 0.2, { label: 'Pump', mark: '', rep, say: '' })
      );
    }
    return out;
  }

  function sum(phases) {
    return phases.reduce((total, ph) => total + ph.seconds, 0);
  }

  function holdLabel(sec) {
    return sec % 60 === 0 ? `${sec / 60} min` : sec < 60 ? `${sec} s` : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }

  // A whole Wim Hof session as one strip. `held` has the real length, in
  // seconds, of each empty hold that was ended early, by round.
  function wimHofSession({ rounds = WIM_HOF.rounds, holdSec = WIM_HOF.holdSec, held = [] } = {}) {
    const n = WIM_HOF.breaths;
    const phases = [];
    for (let round = 0; round < rounds; round++) {
      for (let rep = 1; rep <= n; rep++) {
        phases.push(
          inhale(1.5, rep === 1 ? 0 : 0.2, 1, { mark: String(rep), rep, round, say: rep === 1 ? `Round ${round + 1}. ${n} deep breaths` : '' }),
          exhale(1.5, 1, rep === n ? 0 : 0.2, { label: 'Let go', mark: '', rep, round, say: '' })
        );
      }
      phases.push(
        holdEmpty(held[round] ?? holdSec, { round, retention: true, say: 'Hold with empty lungs. Breathe in when you need to.' }),
        inhale(3, 0, 1, { label: 'Breathe in', round }),
        hold(15, { round }),
        exhale(3, 1, 0, { label: 'Let go', round })
      );
    }
    const cycleSec = sum(phases);
    return {
      ...PATTERNS.wimhof,
      ratio: `${n} breaths, ${holdLabel(holdSec)} hold`,
      phases,
      rounds,
      cycleSec,
      unitSec: cycleSec / rounds,
    };
  }

  Object.assign(PATTERNS.wimhof, wimHofSession());

  // A full round is too fine to read at button size, so these two get a sketch.
  const breath = [inhale(1, 0.1, 0.8), exhale(1, 0.8, 0.1)];
  PATTERNS.wimhof.icon = [...breath, ...breath, ...breath, holdEmpty(5), inhale(1), hold(2), exhale(1)];
  const pump = [inhale(0.7, 0.1, 0.45), exhale(0.5, 0.45, 0.1)];
  PATTERNS.kapalabhati.icon = [...pump, ...pump, ...pump, ...pump, ...pump, inhale(2, 0.1), hold(2), exhale(2)];

  Object.entries(PATTERNS).forEach(([id, p]) => {
    p.id = id;
    p.unit ??= 'cycle';
    p.cycleSec = sum(p.phases);
    p.unitSec ??= p.cycleSec;
  });

  // Every helper takes a pattern or its id.
  function resolve(pattern) {
    return typeof pattern === 'object' ? pattern : PATTERNS[pattern] || PATTERNS.box;
  }

  function getCycleDurationMs(pattern) {
    return resolve(pattern).cycleSec * 1000;
  }

  function easeInOutSine(t) {
    return -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;
  }

  function getPhaseAtElapsed(patternOrId, elapsedMs) {
    const pattern = resolve(patternOrId);
    const cycleMs = pattern.cycleSec * 1000;
    const safeElapsed = Math.max(0, elapsedMs);
    const cycleIndex = Math.floor(safeElapsed / cycleMs);
    let withinCycle = safeElapsed % cycleMs;

    for (let i = 0; i < pattern.phases.length; i++) {
      const phase = pattern.phases[i];
      const durMs = phase.seconds * 1000;
      if (withinCycle < durMs || i === pattern.phases.length - 1) {
        const phaseElapsedMs = Math.min(durMs, withinCycle);
        return {
          cycleIndex: phase.round ?? cycleIndex,
          phaseIndex: i,
          phase,
          phaseDurationMs: durMs,
          phaseElapsedMs,
          phaseRemainingMs: Math.max(0, durMs - phaseElapsedMs),
          rawProgress: durMs > 0 ? phaseElapsedMs / durMs : 1,
        };
      }
      withinCycle -= durMs;
    }
    return null;
  }

  // Lung volume, 0 to 1, at a point on the chart. Before zero the paper is
  // still running in and the pen rests on the baseline.
  function getVolumeAt(patternOrId, sec) {
    if (!(sec > 0)) return 0;
    const pattern = resolve(patternOrId);
    let u = sec % pattern.cycleSec;
    for (const ph of pattern.phases) {
      if (u < ph.seconds) {
        if (ph.scaleFrom === ph.scaleTo) return ph.scaleFrom;
        return ph.scaleFrom + (ph.scaleTo - ph.scaleFrom) * easeInOutSine(u / ph.seconds);
      }
      u -= ph.seconds;
    }
    return pattern.phases[pattern.phases.length - 1].scaleTo;
  }

  // Calls fn(phase, start, end, cycleIndex, phaseIndex, first) for every phase
  // that overlaps [t0, t1], in seconds. `first` opens a cycle or a round.
  function eachPhase(pattern, t0, t1, fn) {
    if (!(t1 > 0) || !(t1 > t0)) return;
    for (let c = Math.max(0, Math.floor(t0 / pattern.cycleSec)); ; c++) {
      let s = c * pattern.cycleSec;
      if (s >= t1) return;
      for (let i = 0; i < pattern.phases.length; i++) {
        const ph = pattern.phases[i];
        const e = s + ph.seconds;
        const first = i === 0 || ph.round !== pattern.phases[i - 1].round;
        if (e > t0 && s < t1) fn(ph, s, e, ph.round ?? c, i, first);
        s = e;
      }
    }
  }

  function formatMMSS(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  const api = {
    PATTERNS,
    WIM_HOF,
    clamp,
    wimHofSession,
    getCycleDurationMs,
    easeInOutSine,
    getPhaseAtElapsed,
    getVolumeAt,
    eachPhase,
    formatMMSS,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalScope.breathingPatterns = api;
})(typeof window !== 'undefined' ? window : globalThis);
