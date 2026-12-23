// Run: node scripts/tools.test.cjs
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { runInNewContext } = require('node:vm');

const ROOT = path.join(__dirname, '..');
const BREATHING_JS = ['static/tools/breathing/patterns.js', 'static/tools/breathing/breathing.js'];

function read(rel) {
  return readFileSync(path.join(ROOT, rel), 'utf8');
}

// 1. CSS & HTML structural checks
{
  const sharedCss = read('static/tools/shared.css');
  const blogCss = read('assets/blog/style.css');
  assert.match(blogCss, /^body\s*\{[^}]*max-width:\s*calc\(38rem \+ var\(--rail\) \+ 2 \* var\(--pad\)\);/m);
  const directory = read('static/tools/index.html');
  assert.match(directory, /href="\/blog\/style.css"/);
  assert.match(directory, /src="\/blog\/theme.js"/);
  assert.match(directory, /href="\/search\/"/);
  assert.doesNotMatch(directory, /href="\/archives\/"/);
  for (const tool of ['pomodoro', 'breathing', 'meditation', 'fasting', 'zenkaku-hankaku', 'typewriter', 'cut']) {
    assert.ok(directory.includes(`href="/tools/${tool}/"`), tool);
  }
  assert.match(sharedCss, /^body\s*\{[^}]*max-width:\s*880px;/m, 'tools body should be capped at 880px');
  assert.match(sharedCss, /\.site-header\s*\{[^}]*min-height:\s*112px;/, 'tools site-header minimum height should be 112px');
  assert.match(sharedCss, /@media\s*\(max-width:\s*600px\)/, 'tools shared.css mobile breakpoint should match 600px');

  const fastingCss = read('static/tools/fasting/fasting.css');
  assert.match(fastingCss, /\.stage\s*\{[^}]*overflow:\s*clip;/, 'fasting stage must not be scrollable from script or focus');
  assert.doesNotMatch(fastingCss, /shared\.css/);

  const breathingHtml = read('static/tools/breathing/index.html');
  assert.doesNotMatch(breathingHtml, /shared\.css/, 'breathing has its own stylesheet');
  assert.equal((breathingHtml.match(/role="radio" data-pattern="/g) || []).length, 9, 'one pen per pattern');
  assert.match(breathingHtml, /<canvas id="chart"/);

  const fastingHtml = read('static/tools/fasting/index.html');
  assert.doesNotMatch(fastingHtml, /shared\.css/, 'fasting has its own stylesheet');
  const timer = read('static/tools/fasting/fasting.js');
  assert.doesNotMatch(fastingHtml + timer, /insulin|autophagy|ketosis|glycogen|metabolic/i);
  assert.match(fastingHtml, /Reading the glass/);
}

// 2. Unit helper checks from tool modules
{
  const breathing = require(path.join(ROOT, 'static/tools/breathing/patterns.js'));
  assert.equal(breathing.getCycleDurationMs('box'), 16_000);
  assert.equal(breathing.getCycleDurationMs('478'), 19_000);
  assert.equal(breathing.getCycleDurationMs('sigh'), 9_000);
  // The pen's height is lung volume: empty, full after the inhale, halfway down the exhale.
  assert.equal(breathing.getVolumeAt('box', 0), 0);
  assert.equal(breathing.getVolumeAt('box', 4), 1);
  assert.equal(breathing.getVolumeAt('box', 6), 1);
  assert.ok(Math.abs(breathing.getVolumeAt('box', 10) - 0.5) < 1e-9);
  assert.equal(breathing.getPhaseAtElapsed('478', 5_000).phase.kind, 'hold');
  assert.equal(breathing.getPhaseAtElapsed('478', 19_500).cycleIndex, 1);
  assert.equal(breathing.formatMMSS(61_000), '01:01');
  assert.equal(breathing.getCycleDurationMs('nadi'), 20_000);
  assert.equal(breathing.getCycleDurationMs('bhramari'), 12_000);
  assert.equal(breathing.getCycleDurationMs('kapalabhati'), 60_000);
  assert.equal(breathing.getCycleDurationMs('dirga'), 12_000);
  // The pen never jumps: every phase starts at the volume the last one ended on.
  for (const p of Object.values(breathing.PATTERNS)) {
    p.phases.forEach((ph, i) => {
      assert.equal(ph.scaleFrom, p.phases[(i || p.phases.length) - 1].scaleTo, `${p.id} phase ${i}`);
    });
  }
  // A Wim Hof round: 90 s of breaths, the hold, then 3 in, 15 held, 3 out.
  assert.equal(breathing.wimHofSession({ rounds: 2, holdSec: 90 }).cycleSec, 2 * (90 + 90 + 21));
  assert.equal(breathing.wimHofSession({ rounds: 2, holdSec: 90, held: [40] }).cycleSec, 2 * (90 + 90 + 21) - 50);

  const fasting = require(path.join(ROOT, 'static/tools/fasting/fasting.js'));
  assert.equal(fasting.formatGoalLabel(16 * 60), '16h');
  assert.equal(fasting.formatGoalLabel(16 * 60 + 30), '16h 30m');
  assert.equal(fasting.clampGoalMinutes(0, 10), 60);
  const prog = fasting.computeFastProgress(1_000_000, 16 * 60, 1_000_000 + 8 * 3_600_000);
  assert.equal(prog.pct, 50);
  assert.equal(prog.currentHour, 8);
  // Full at the start, half at half time, empty at and past the goal.
  assert.equal(fasting.waterLevel(0, 16 * 3_600_000), 1);
  assert.equal(fasting.waterLevel(8 * 3_600_000, 16 * 3_600_000), 0.5);
  assert.equal(fasting.waterLevel(20 * 3_600_000, 16 * 3_600_000), 0);
  assert.ok(fasting.hourToY(0, 16) < fasting.hourToY(16, 16), 'hour 0 is the top of the glass');
  assert.equal(fasting.quarterAt(11, 16), 2);
  assert.equal(fasting.quarterAt(12, 16), 3);
  assert.equal(fasting.quarterAt(24, 16), 4);
  // A three day glass labels every 12 hours on a tick every 3.
  assert.deepEqual(fasting.markPlan(72), { tick: 3, label: 12 });

  const meditation = require(path.join(ROOT, 'static/tools/meditation/meditation.js'));
  assert.equal(meditation.formatMinutes(65), '1 h 5 min');
  assert.equal(meditation.clampMinutes(500), 120);
  assert.equal(meditation.stickFraction(120), 1);
  assert.ok(meditation.stickFraction(5) < meditation.stickFraction(45));
  assert.deepEqual(
    meditation.bellEvents({ durationMin: 10, intervalMode: '5', endBells: 3 }, 0, 600_000).map((e) => [e.id, e.atMs, e.count]),
    [['int:300000', 300_000, 1], ['close', 600_000, 3]],
  );
  // Open sits have no closing bell. They ring when each 30 minute stick burns out.
  assert.deepEqual(
    meditation.bellEvents({ durationMin: 0, intervalMode: '10', endBells: 3 }, 1_200_000, 2_400_000).map((e) => e.id),
    ['stick:1800000', 'int:2400000'],
  );
  assert.deepEqual(meditation.bellEvents({ durationMin: 10, intervalMode: 'half', endBells: 1 }, 300_000, 480_000), []);
  // A sit logged yesterday and one today make a two day streak.
  assert.equal(meditation.computeStreakDays([{ day: '2026-11-16' }, { day: '2026-11-17' }], new Date(2026, 10, 17, 9)), 2);

  const converter = require(path.join(ROOT, 'static/tools/zenkaku-hankaku/converter.js'));
  assert.equal(converter.convertWidth('ＡＢＣ　１２３', converter.PRESETS.allHalf), 'ABC 123');
}

// 3. Minimal HTML-backed DOM mock for end-to-end persistence & reload checks
function parseAttrs(tagStr) {
  const attrs = {};
  const dataset = {};
  const re = /([a-zA-Z0-9_-]+)(?:="([^"]*)")?/g;
  let m;
  let first = true;
  while ((m = re.exec(tagStr))) {
    if (first) {
      first = false;
      continue;
    }
    const [, k, v = ''] = m;
    attrs[k] = v;
    if (k.startsWith('data-')) {
      const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      dataset[camel] = v;
    }
  }
  return { attrs, dataset };
}

function makeElement(tagName, attrs = {}, dataset = {}) {
  const listeners = new Map();
  const classes = new Set((attrs.class || '').split(/\s+/).filter(Boolean));
  const children = [];
  const el = {
    tagName: tagName.toUpperCase(),
    id: attrs.id || '',
    attrs: { ...attrs },
    dataset: { ...dataset },
    style: { setProperty(k, v) { this[k] = v; } },
    value: attrs.value ?? '',
    checked: 'checked' in attrs,
    open: 'open' in attrs,
    hidden: 'hidden' in attrs,
    disabled: 'disabled' in attrs,
    tabIndex: 0,
    textContent: '',
    innerHTML: '',
    href: attrs.href || '',
    title: attrs.title || '',
    scrollTop: 0,
    children,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (x, force) => {
        if (force === undefined ? !classes.has(x) : Boolean(force)) {
          classes.add(x);
          return true;
        }
        classes.delete(x);
        return false;
      },
      contains: (x) => classes.has(x),
    },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'open') this.open = true;
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
    },
    getAttribute(k) {
      return k in this.attrs ? this.attrs[k] : null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const arr = listeners.get(type);
      if (arr) {
        const idx = arr.indexOf(fn);
        if (idx !== -1) arr.splice(idx, 1);
      }
    },
    dispatchEvent(evt) {
      const e = typeof evt === 'string' ? { type: evt, target: this, preventDefault() {} } : { target: this, preventDefault() {}, ...evt };
      for (const fn of [...(listeners.get(e.type) || [])]) fn(e);
    },
    click() {
      this.dispatchEvent({ type: 'click', target: this, preventDefault() {} });
    },
    focus() {},
    blur() {},
    showModal() { this.open = true; },
    close() { this.open = false; },
    append(...nodes) { children.push(...nodes); },
    appendChild(node) { children.push(node); return node; },
    replaceChildren(...nodes) { children.length = 0; children.push(...nodes); },
    querySelector(sel) {
      return queryFrom(children, sel)[0] || null;
    },
    querySelectorAll(sel) {
      return queryFrom(children, sel);
    },
    getBoundingClientRect() {
      return { top: 0, bottom: 200 };
    },
    closest() {
      return null;
    },
    animate() {
      return { onfinish: null, cancel() {}, finish() {} };
    },
    // A canvas that draws nothing.
    getContext() {
      return new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => { t[k] = v; return true; } });
    },
  };
  // Script reaches for a parent or a child the parser did not keep.
  el.parentElement = el;
  const findOne = el.querySelector;
  el.querySelector = (sel) => findOne.call(el, sel) || (/^[a-z]+$/.test(sel) ? makeElement(sel) : null);
  Object.defineProperty(el, 'className', {
    get: () => [...classes].join(' '),
    set: (val) => {
      classes.clear();
      String(val).split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
    },
  });
  return el;
}

function matchSelector(el, sel) {
  const s = sel.trim();
  if (s === '.advanced-rules') return el.classList.contains('advanced-rules');
  if (s === '.preset-btn') return el.classList.contains('preset-btn');
  if (s === '.seg[data-rule]') return el.classList.contains('seg') && 'rule' in el.dataset;
  if (s === '.phase-tabs [role="tab"]') return el.attrs.role === 'tab';
  if (s === '.pattern-tabs [role="tab"]') return el.attrs.role === 'tab';
  if (s === '#patterns [data-pattern]') return el.attrs.role === 'radio' && 'pattern' in el.dataset;
  if (s === '.dur-chip[data-dur]') return el.classList.contains('dur-chip') && 'dur' in el.dataset;
  if (s === '.preset-chip[data-preset]') return el.classList.contains('preset-chip') && 'preset' in el.dataset;
  if (s === '.preset-chip[data-min]') return el.classList.contains('preset-chip') && 'min' in el.dataset;
  if (s === '.filter-chip[data-filter]') return el.classList.contains('filter-chip') && 'filter' in el.dataset;
  if (s === '.hourly-item') return el.classList.contains('hourly-item');
  if (s === '.phase-pill-fill') return el.classList.contains('phase-pill-fill');
  if (s === 'button') return el.tagName === 'BUTTON';
  if (s.startsWith('.')) return el.classList.contains(s.slice(1));
  if (s.startsWith('#')) return el.id === s.slice(1);
  return el.tagName.toLowerCase() === s.toLowerCase();
}

function queryFrom(list, sel) {
  const out = [];
  for (const el of list) {
    if (!el || typeof el !== 'object' || !el.classList) continue;
    if (matchSelector(el, sel)) out.push(el);
    if (el.children?.length) out.push(...queryFrom(el.children, sel));
  }
  return out;
}

function mountTool({ htmlPath, jsPath, storageMap = new Map(), nowMs = 1_760_000_000_000 }) {
  const html = read(htmlPath);
  const allEls = [];
  const byId = new Map();

  const tagRe = /<(div|section|details|summary|button|input|select|option|p|span|h1|h2|ul|ol|li|svg|circle|g|dialog|form|textarea|link|main|header|footer|canvas)\b([^>]*)>/gi;
  let m;
  let curSeg = null;
  while ((m = tagRe.exec(html))) {
    const [, rawTag, rawAttr] = m;
    const tag = rawTag.toLowerCase();
    const { attrs, dataset } = parseAttrs(`${tag} ${rawAttr}`);
    const el = makeElement(tag, attrs, dataset);
    allEls.push(el);
    if (el.id) byId.set(el.id, el);
    if (tag === 'div' && el.classList.contains('seg')) {
      curSeg = el;
    } else if (tag === 'button' && curSeg) {
      curSeg.appendChild(el);
    } else if (tag === 'select') {
      curSeg = el;
    }
  }
  // Connect <option> default values for quick <select>s
  for (const el of allEls) {
    if (el.tagName === 'SELECT' && !el.value) {
      if (el.id === 'quick-prep') el.value = '5';
      if (el.id === 'quick-interval') el.value = 'off';
    }
  }

  const docListeners = new Map();
  const winListeners = new Map();
  const document = {
    title: '',
    hidden: false,
    body: makeElement('body'),
    documentElement: { dataset: {}, style: { setProperty(k, v) { this[k] = v; } } },
    getElementById: (id) => byId.get(id) || makeElement('div', { id }),
    querySelector: (sel) => queryFrom(allEls, sel)[0] || null,
    querySelectorAll: (sel) => queryFrom(allEls, sel),
    createElement: (tag) => makeElement(tag),
    createElementNS: (_, tag) => makeElement(tag),
    createDocumentFragment: () => makeElement('fragment'),
    createTextNode: (t) => ({ textContent: String(t) }),
    addEventListener: (t, fn) => {
      if (!docListeners.has(t)) docListeners.set(t, []);
      docListeners.get(t).push(fn);
    },
    removeEventListener: (t, fn) => {
      const a = docListeners.get(t);
      if (a && a.includes(fn)) a.splice(a.indexOf(fn), 1);
    },
    dispatchEvent: (e) => {
      const type = typeof e === 'string' ? e : e.type;
      for (const fn of [...(docListeners.get(type) || [])]) fn(typeof e === 'string' ? { type, target: document, key: '' } : e);
    },
  };

  let clock = nowMs;
  class FakeDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [clock]));
    }
    static now() { return clock; }
  }

  const localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => { storageMap.set(k, String(v)); },
    removeItem: (k) => { storageMap.delete(k); },
  };

  const window = {
    location: { protocol: 'http:' },
    localStorage,
    confirm: () => true,
    matchMedia: () => ({ matches: false }),
    addEventListener: (t, fn) => {
      if (!winListeners.has(t)) winListeners.set(t, []);
      winListeners.get(t).push(fn);
    },
    dispatchEvent: (e) => {
      const type = typeof e === 'string' ? e : e.type;
      for (const fn of [...(winListeners.get(type) || [])]) fn({ type });
    },
  };
  Object.assign(window, { window });

  let nextId = 1;
  // Frames wait until a test draws one.
  const frames = [];
  const ctx = {
    window,
    globalThis: window,
    document,
    localStorage,
    Date: FakeDate,
    navigator: {},
    AudioContext: class {
      constructor() {
        this.state = 'running';
        this.currentTime = 0;
        this.destination = {};
      }
      createGain() {
        return { gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {} };
      }
      createOscillator() {
        return { frequency: { setValueAtTime() {}, value: 440 }, type: 'sine', connect() {}, start() {}, stop() {} };
      }
      createBiquadFilter() { return { type: 'lowpass', frequency: { value: 1000 }, Q: { value: 1 }, connect() {} }; }
      createBuffer(_, len) { return { getChannelData: () => new Float32Array(len) }; }
      createBufferSource() { return { buffer: null, loop: false, connect() {}, start() {}, stop() {} }; }
      resume() {}
    },
    requestAnimationFrame: (fn) => { frames.push(fn); return nextId++; },
    cancelAnimationFrame: () => {},
    setInterval: () => nextId++,
    clearInterval: () => {},
    setTimeout: () => nextId++,
    clearTimeout: () => {},
    Math, Number, String, Boolean, Array, Object, Set, Map, JSON, RegExp, Error, URL, encodeURIComponent, TextEncoder, Buffer,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    performance: { now: () => clock },
    MutationObserver: class { observe() {} },
    Path2D: class { moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} closePath() {} rect() {} arc() {} },
  };

  runInNewContext([jsPath].flat().map(read).join('\n'), ctx);

  return {
    el: (id) => byId.get(id),
    queryAll: (sel) => queryFrom(allEls, sel),
    query: (sel) => queryFrom(allEls, sel)[0],
    document,
    window,
    storageMap,
    advanceClock: (ms) => { clock += ms; },
    frame: () => frames.splice(0).forEach((fn) => fn(clock)),
  };
}

// 4. Breathing persistence across reload (pattern, custom length, mute, a lead-in that ran out while closed)
{
  const storage = new Map();
  const app = mountTool({ htmlPath: 'static/tools/breathing/index.html', jsPath: BREATHING_JS, storageMap: storage, nowMs: 1_760_000_000_000 });
  assert.equal(app.document.body.dataset.state, 'idle');
  assert.equal(app.el('length-btn').textContent, '2 min');
  app.queryAll('#patterns [data-pattern]').find((b) => b.dataset.pattern === '478').click();
  assert.equal(app.document.body.dataset.pattern, '478');
  app.el('opt-custom').value = '7';
  app.el('opt-custom-set').click();
  assert.equal(app.el('length-btn').textContent, '7 min');
  app.el('sound-btn').click();
  assert.equal(app.el('sound-btn').textContent, 'Sound off');
  app.el('toggle-btn').click(); // start: a 3 second lead-in first
  assert.equal(app.document.body.dataset.state, 'prep');
  app.frame();
  assert.equal(app.el('word').textContent, 'Settle in');

  // Reopened 4s later: the lead-in ended a second ago, so it is one second into the first inhale.
  const reloaded = mountTool({ htmlPath: 'static/tools/breathing/index.html', jsPath: BREATHING_JS, storageMap: storage, nowMs: 1_760_000_004_000 });
  assert.equal(reloaded.document.body.dataset.pattern, '478');
  assert.equal(reloaded.document.body.dataset.state, 'running');
  assert.equal(reloaded.el('length-btn').textContent, '7 min');
  assert.equal(reloaded.el('sound-btn').textContent, 'Sound off');
  reloaded.frame();
  assert.equal(reloaded.el('word').textContent, 'Inhale');
  assert.equal(reloaded.el('count').textContent, '3');
  assert.equal(reloaded.el('sub').textContent, 'cycle 1 · 6:59 left');

  // Unmuting brings back the cue that was on before.
  reloaded.el('sound-btn').click();
  assert.equal(reloaded.el('sound-btn').textContent, 'Sound on');
  assert.equal(JSON.parse(storage.get('memo-tools-breathing-v1')).settings.cue, 'tones');
}

// 4b. Wim Hof counts rounds, and space ends the empty hold early
{
  const storage = new Map();
  const start = 1_760_000_000_000;
  const mount = (nowMs) => mountTool({ htmlPath: 'static/tools/breathing/index.html', jsPath: BREATHING_JS, storageMap: storage, nowMs });
  const space = (app) => app.document.dispatchEvent({ type: 'keydown', key: ' ', code: 'Space', target: app.document.body, preventDefault() {} });
  const app = mount(start);
  app.document.dispatchEvent({ type: 'keydown', key: '5', code: 'Digit5', target: app.document.body, preventDefault() {} });
  assert.equal(app.document.body.dataset.pattern, 'wimhof');
  assert.equal(app.el('length-btn').textContent, '3 rounds');
  assert.equal(app.el('pref-length').hidden, true);
  assert.equal(app.el('pref-rounds').hidden, false);
  assert.match(app.el('hint').textContent, /Never in water/);

  space(app);
  app.advanceClock(3_000);
  app.frame();
  app.advanceClock(4_000);
  app.frame();
  assert.equal(app.el('word').textContent, 'Inhale');
  assert.equal(app.el('count').textContent, '2', 'quick breaths are counted, not timed');
  assert.equal(app.el('breathe-btn').hidden, true);

  app.advanceClock(86_000 + 20_000); // 20 s into the hold
  app.frame();
  assert.equal(app.el('word').textContent, 'Hold');
  assert.equal(app.el('count').textContent, '40');
  assert.equal(app.el('breathe-btn').hidden, false);
  space(app);
  app.frame();
  assert.equal(app.document.body.dataset.state, 'running', 'space ends the hold and does not pause');
  assert.equal(app.el('word').textContent, 'Breathe in');
  assert.equal(app.el('breathe-btn').hidden, true);

  // The shorter hold survives a reload, and the session ends after its third round.
  const total = 90 + 20 + 21 + 2 * (90 + 60 + 21);
  const reloaded = mount(start + 3_000 + 111_000);
  reloaded.frame();
  assert.equal(reloaded.el('word').textContent, 'Breathe in');
  assert.equal(reloaded.el('sub').textContent, `round 1 of 3 · ${Math.floor((total - 111) / 60)}:${String((total - 111) % 60).padStart(2, '0')} left`);
  const done = mount(start + 3_000 + total * 1000);
  assert.equal(done.document.body.dataset.state, 'complete');
  done.frame();
  assert.match(done.el('sub').textContent, /^3 rounds · /);

  // Any other pattern goes back to minutes.
  done.queryAll('#patterns [data-pattern]').find((b) => b.dataset.pattern === 'nadi').click();
  assert.equal(done.el('length-btn').textContent, '2 min');
  assert.equal(done.el('pref-rounds').hidden, true);
}

// 5. Fasting persistence across reload (custom goal, backdated start, active fast, pinned hour, log)
{
  const storage = new Map();
  const app = mountTool({ htmlPath: 'static/tools/fasting/index.html', jsPath: 'static/tools/fasting/fasting.js', storageMap: storage, nowMs: 1_760_000_000_000 });
  assert.equal(app.document.body.dataset.state, 'idle');
  assert.equal(app.el('toggle-btn').textContent, 'Pour');

  app.el('goal-btn').click();
  assert.equal(app.el('panel-goal').hidden, false);
  app.el('custom-btn').click();
  assert.equal(app.el('custom-row').hidden, false);
  app.el('custom-hours').value = '19';
  app.el('custom-minutes').value = '30';
  app.el('custom-apply').click();
  assert.equal(app.el('custom-row').hidden, true, 'Set should close the custom goal row');
  assert.equal(app.el('goal-btn').textContent, 'Goal 19h 30m');
  assert.equal(app.el('card-hour').textContent, '19h 30m');
  assert.equal(app.el('card-when').textContent, 'at the goal');

  app.el('earlier-1h').click();
  assert.equal(app.el('start-now').hidden, false);
  assert.equal(app.el('start-btn').textContent, 'Started 1h ago');

  app.el('toggle-btn').click(); // pour: the fast starts an hour ago
  assert.equal(app.document.body.dataset.state, 'running');
  assert.equal(app.el('card-hour').textContent, 'Hour 1', 'the card follows the hour you are in');
  assert.equal(app.el('card-when').textContent, 'now');
  app.el('card-next').click();
  assert.equal(app.el('card-hour').textContent, 'Hour 2');
  assert.equal(app.el('card-now').hidden, false);

  const reloaded = mountTool({ htmlPath: 'static/tools/fasting/index.html', jsPath: 'static/tools/fasting/fasting.js', storageMap: storage, nowMs: 1_760_000_060_000 });
  assert.equal(reloaded.document.body.dataset.state, 'running');
  assert.equal(reloaded.el('goal-btn').textContent, 'Goal 19h 30m');
  assert.equal(reloaded.el('card-hour').textContent, 'Hour 2');
  assert.equal(reloaded.el('card-text').textContent, '17h 30m before the goal.');
  assert.equal(reloaded.el('time').textContent, '01:01:00');
  reloaded.el('time').click();
  assert.equal(reloaded.el('time').textContent, '18:29:00', 'remaining of a 19h 30m goal');

  // Ending asks twice, then logs.
  reloaded.el('toggle-btn').click();
  assert.equal(reloaded.el('toggle-btn').textContent, 'End now?');
  reloaded.el('toggle-btn').click();
  assert.equal(reloaded.document.body.dataset.state, 'idle');
  const store = JSON.parse(storage.get('memo-tools-fasting-v1'));
  assert.equal(store.history.length, 1);
  assert.equal(store.history[0].elapsedMs, 3_660_000);
  assert.equal(store.history[0].goalMinutes, 19 * 60 + 30);
  assert.equal(reloaded.el('stats').textContent, '1 fast · longest 1h 1m · average 1h 1m · 0 reached the goal');
}

// 6. Meditation persistence across reload (stick length, incense, paused sit, logged sit and its note)
{
  const storage = new Map();
  const start = new Date(2026, 10, 17, 23, 50, 0).getTime();
  const app = mountTool({ htmlPath: 'static/tools/meditation/index.html', jsPath: 'static/tools/meditation/meditation.js', storageMap: storage, nowMs: start });
  app.el('len').value = '18';
  app.el('len').dispatchEvent('input');
  app.queryAll('.pick-incense').find((b) => b.dataset.incense === 'hinoki').click();
  app.el('toggle-btn').click(); // light an 18 minute stick
  assert.equal(app.document.body.dataset.state, 'running');
  assert.equal(app.el('incense-btn').hidden, true, 'the stick cannot be swapped while it burns');
  app.advanceClock(12_000);
  app.el('toggle-btn').click(); // pause after 12s

  const paused = mountTool({ htmlPath: 'static/tools/meditation/index.html', jsPath: 'static/tools/meditation/meditation.js', storageMap: storage, nowMs: start + 20_000 });
  assert.equal(paused.document.body.dataset.state, 'paused');
  assert.equal(paused.document.body.dataset.incense, 'hinoki');
  assert.equal(paused.el('status').textContent, 'Paused · 18 min left');
  paused.el('toggle-btn').click(); // resume

  // Reopened after midnight, long after the stick burned out: logged for the day it ended.
  const done = mountTool({ htmlPath: 'static/tools/meditation/index.html', jsPath: 'static/tools/meditation/meditation.js', storageMap: storage, nowMs: start + 60 * 60_000 });
  assert.equal(done.document.body.dataset.state, 'complete');
  assert.equal(done.el('status').textContent, 'Sat 18 min');
  done.el('note-input').value = 'Breath counting';
  done.el('note-input').dispatchEvent('input');
  const stored = JSON.parse(storage.get('memo-tools-meditation-v1'));
  assert.equal(stored.sessions.length, 1);
  assert.equal(stored.sessions[0].day, '2026-11-18');
  assert.equal(stored.sessions[0].time, '00:08');
  assert.equal(stored.sessions[0].note, 'Breath counting');
}

// 7. Pomodoro persistence across midnight reload
{
  const storage = new Map();
  const preMidnight = new Date(2026, 10, 14, 23, 55, 0).getTime();
  const postMidnight = new Date(2026, 10, 15, 0, 5, 0).getTime();
  const app = mountTool({ htmlPath: 'static/tools/pomodoro/index.html', jsPath: 'static/tools/pomodoro/pomodoro.js', storageMap: storage, nowMs: preMidnight });
  app.el('intention').value = 'Ship tools fixes';
  app.el('intention').dispatchEvent('input');
  app.el('start-btn').click(); // start 25m focus

  const reloaded = mountTool({ htmlPath: 'static/tools/pomodoro/index.html', jsPath: 'static/tools/pomodoro/pomodoro.js', storageMap: storage, nowMs: postMidnight });
  assert.equal(reloaded.document.body.dataset.state, 'running', 'active pomodoro timer must survive reload across midnight');
  assert.equal(reloaded.el('time').textContent, '15:00');
  assert.equal(reloaded.el('status').textContent, 'until 00:20');
  assert.equal(reloaded.el('intention').value, 'Ship tools fixes');
}

// 7b. A pomodoro that ran out while the page was closed is still logged, with its real times
{
  const storage = new Map();
  const started = new Date(2026, 10, 14, 10, 0, 0).getTime();
  const app = mountTool({ htmlPath: 'static/tools/pomodoro/index.html', jsPath: 'static/tools/pomodoro/pomodoro.js', storageMap: storage, nowMs: started });
  app.el('intention').value = 'Write the post';
  app.el('intention').dispatchEvent('input');
  app.el('start-btn').click();

  const later = mountTool({ htmlPath: 'static/tools/pomodoro/index.html', jsPath: 'static/tools/pomodoro/pomodoro.js', storageMap: storage, nowMs: started + 40 * 60_000 });
  assert.equal(later.document.body.dataset.state, 'complete');
  assert.equal(later.el('phase').textContent, 'done. short break next');
  assert.equal(later.el('log-btn').textContent, '1 session · 25m');
  const stored = JSON.parse(storage.get('memo-tools-pomodoro-v1'));
  assert.equal(stored.sessions.length, 1);
  assert.equal(stored.sessions[0].start, '10:00');
  assert.equal(stored.sessions[0].end, '10:25');
  assert.equal(stored.sessions[0].note, 'Write the post');
  assert.equal(stored.cycleCount, 1);
}

// 8. Zenkaku-Hankaku converter persistence (input text, rules, inspect mode, advanced open)
{
  const storage = new Map();
  const app = mountTool({ htmlPath: 'static/tools/zenkaku-hankaku/index.html', jsPath: 'static/tools/zenkaku-hankaku/converter.js', storageMap: storage });
  app.el('input-text').value = 'Ｈｅｌｌｏ　１２３';
  app.el('input-text').dispatchEvent('input');
  app.el('inspect-btn').click();
  const adv = app.query('.advanced-rules');
  adv.open = true;
  adv.dispatchEvent('toggle');

  const reloaded = mountTool({ htmlPath: 'static/tools/zenkaku-hankaku/index.html', jsPath: 'static/tools/zenkaku-hankaku/converter.js', storageMap: storage });
  assert.equal(reloaded.el('input-text').value, 'Ｈｅｌｌｏ　１２３');
  assert.equal(reloaded.el('output-text').value, 'Hello 123');
  assert.equal(reloaded.el('inspect-btn').getAttribute('aria-pressed'), 'true');
  assert.equal(reloaded.query('.advanced-rules').open, true);
}

console.log('Tools layout specs, math helpers, and localStorage persistence checks passed across all 5 tools.');
