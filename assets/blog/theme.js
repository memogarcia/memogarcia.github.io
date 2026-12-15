// The page is a sky. Dark is the default; the reader's choice is kept in pref-theme.
let theme = 'dark';
try {
  if (localStorage.getItem('pref-theme') === 'light') theme = 'light';
} catch { /* Night remains available when storage is blocked. */ }
document.documentElement.dataset.theme = theme;

document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const toggle = document.querySelector('.theme-control');
  if (!toggle) return;
  const sky = document.querySelector('.sky');
  const orb = document.querySelector('.orb');
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (x) => x * x * (3 - 2 * x);

  /* Colour is mixed in OKLab so the dusk hues stay clean between stops. */
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  const lab = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  };
  const css = ([L, a, b]) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    return `rgb(${rgb.map((c) => Math.round(255 * clamp(gam(c)))).join(' ')})`;
  };
  const at = (stops, t) => {
    let k = 0;
    while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, a] = stops[k];
    const [t1, b] = stops[k + 1];
    const f = clamp((t - t0) / (t1 - t0));
    return a.map((v, i) => v + (b[i] - v) * f);
  };
  const N = 512;
  const labs = (stops) => stops.map(([t, c]) => [t, typeof c === 'string' ? lab(c) : c]);
  const ramp = (stops) => {
    const table = labs(stops);
    return Array.from({ length: N + 1 }, (_, i) => css(at(table, i / N)));
  };
  const pick = (table, t) => table[Math.round(clamp(t) * N)];

  /* t = 0 is noon, t = 1 is midnight. The ends match --sky-top and --sky-low in style.css. */
  const VANISH = 0.57;
  const skyStops = labs([
    [0.00, '#e8eef5'], [0.06, '#f4f1ea'], [0.20, '#fbe6bf'], [0.34, '#f9c78a'],
    [0.47, '#f2996b'], [0.58, '#d96c6f'], [0.68, '#a4507f'], [0.78, '#643f82'],
    [0.87, '#2f2e63'], [0.94, '#151b3b'], [1.00, '#090d1c'],
  ]);
  const SKY = ramp(skyStops);
  /* Each line darkens, sinks into the sky, then comes back lit. */
  const INK = ramp([
    [0.00, '#141926'], [0.08, '#141926'], [0.30, '#3a2212'], [0.47, '#5c1f18'],
    [VANISH, at(skyStops, VANISH)],
    [0.67, '#ffd89b'], [0.79, '#ffcba6'], [0.90, '#e8ddd9'], [0.94, '#dde2ee'], [1.00, '#dde2ee'],
  ]);
  const SUN = ramp([[0, '#ee9e00'], [0.45, '#f0701f'], [0.7, '#e98a5b'], [1, '#e6d5a3']]);
  const ORB = ramp([[0, '#ee9e00'], [0.62, '#f25c1e'], [1, '#f25c1e']]);

  /* The zenith runs ahead of the horizon: night comes down the page, day comes up it. */
  const SPREAD = 0.6;
  const EDGE = 0.06;
  const SET = 0.62;
  const tau = (y, p) => {
    const h = clamp(y);
    return EDGE * h + (1 - 2 * EDGE * h) * smooth(clamp(p * (1 + SPREAD) - SPREAD * h));
  };

  /* Roughly where the sun stood, from the date and the clock, for a mid-northern latitude. */
  const RAD = Math.PI / 180;
  const LAT = 36 * RAD;
  const SUNLIGHT = ramp([[0, '#f0561d'], [1, '#ee9e00']]);
  const TWILIGHT = ramp([[0, '#d0587a'], [1, '#8a5fa8']]);
  function sunAt(stamp) {
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(stamp || '');
    if (!m) return null;
    const [y, mo, d, h, mi] = m.slice(1).map(Number);
    if (!h && !mi) return null; // Midnight exactly is a post dated without a time.
    const day = (Date.UTC(y, mo - 1, d) - Date.UTC(y, 0, 0)) / 864e5;
    const tilt = -23.44 * RAD * Math.cos((2 * Math.PI * (day + 10)) / 365);
    const turn = 15 * RAD * (h + mi / 60 - 12);
    const height = Math.asin(Math.sin(LAT) * Math.sin(tilt) + Math.cos(LAT) * Math.cos(tilt) * Math.cos(turn)) / RAD;
    const kind = height > 0 ? 'sun' : height > -8 ? 'dusk' : 'moon';
    const mark = kind === 'sun' ? pick(SUNLIGHT, height / 32) : kind === 'dusk' ? pick(TWILIGHT, -height / 8) : '';
    return { turn, kind, mark, rise: Math.acos(-Math.tan(LAT) * Math.tan(tilt)), clock: `${m[4]}:${m[5]}` };
  }
  for (const dot of document.querySelectorAll('time + .hour')) {
    const sun = sunAt(dot.previousElementSibling.getAttribute('datetime'));
    if (!sun) continue;
    dot.classList.add(sun.kind);
    dot.style.setProperty('--mark', sun.mark);
    dot.title = sun.clock;
  }
  /* The dial is one day: noon at the top, midnight at the bottom, cut by that day's horizon. */
  for (const lit of document.querySelectorAll('.lit')) {
    const sun = sunAt(lit.dataset.at);
    if (!sun) continue;
    const r = 17;
    const c = 22;
    const on = (a) => `${(c + r * Math.sin(a)).toFixed(2)} ${(c - r * Math.cos(a)).toFixed(2)}`;
    const long = sun.rise > Math.PI / 2 ? 1 : 0;
    const [bx, by] = on(sun.turn).split(' ');
    const body = sun.kind === 'moon'
      ? `<path class="body" transform="translate(${bx} ${by}) rotate(-25)" d="M0-3.4A3.4 3.4 0 0 0 0 3.4A4.4 4.4 0 0 1 0-3.4Z"/>`
      : `<circle class="body" cx="${bx}" cy="${by}" r="3.2" style="--mark:${sun.mark}"/>`;
    lit.innerHTML = `<span class="dial" aria-hidden="true"><svg viewBox="0 0 44 44">` +
      `<path class="dark" d="M${on(sun.rise)}A${r} ${r} 0 ${1 - long} 1 ${on(-sun.rise)}"/>` +
      `<path class="day" d="M${on(-sun.rise)}A${r} ${r} 0 ${long} 1 ${on(sun.rise)}"/>` +
      `<path class="horizon" d="M0 ${(c - r * Math.cos(sun.rise)).toFixed(2)}H44"/>${body}</svg></span>${sun.clock}`;
    lit.hidden = false;
  }

  /* Cut the visible text into its rendered lines, without changing the layout. */
  let lines = [];
  let parents = new Set();
  function split() {
    const vh = innerHeight;
    const range = document.createRange();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const jobs = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!/\S/.test(node.data)) continue;
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (!box.width || box.bottom < -0.5 * vh || box.top > 1.5 * vh) continue;
      const upright = getComputedStyle(node.parentElement).writingMode.startsWith('vertical');
      const segs = [];
      const words = upright ? /\S/g : /\S+/g;
      for (let w = words.exec(node.data); w; w = words.exec(node.data)) {
        range.setStart(node, w.index);
        range.setEnd(node, w.index + w[0].length);
        const r = range.getBoundingClientRect();
        const last = segs[segs.length - 1];
        if (!upright && last && Math.abs(r.top - last.rect.top) < 4) continue;
        segs.push({ from: segs.length ? w.index : 0, rect: r });
      }
      jobs.push({ node, segs });
    }
    for (const { node, segs } of jobs) {
      const piece = document.createDocumentFragment();
      segs.forEach((seg, i) => {
        const el = document.createElement('span');
        el.className = 'ln';
        el.textContent = node.data.slice(seg.from, segs[i + 1] ? segs[i + 1].from : undefined);
        piece.append(el);
        lines.push({ el, top: seg.rect.top + seg.rect.height / 2 + scrollY, ink: '', lit: false });
      });
      parents.add(node.parentNode);
      node.replaceWith(piece);
    }
  }
  function join() {
    for (const { el } of lines) el.replaceWith(el.textContent);
    for (const parent of parents) parent.normalize();
    lines = [];
    parents = new Set();
  }

  function paint(p) {
    const vh = innerHeight;
    const dot = toggle.getBoundingClientRect();
    const fall = clamp(p / SET);
    const x = dot.left + dot.width / 2;
    const y0 = dot.top + dot.height / 2;
    const y = y0 + (vh + 44 - y0) * fall;
    const glow = 0.5 * (p < SET ? smooth(p / SET) : 1 - smooth((p - SET) / (1 - SET)));
    const stops = [];
    for (let i = 0; i <= 10; i++) stops.push(`${pick(SKY, tau(i / 10, p))} ${i * 10}%`);
    sky.style.background =
      `radial-gradient(circle at ${x}px ${y}px, rgb(255 201 128 / ${glow.toFixed(3)}), transparent ${Math.round(0.62 * Math.max(vh, innerWidth))}px), ` +
      `linear-gradient(${stops.join(',')})`;
    orb.style.visibility = p < SET + 0.04 ? 'visible' : 'hidden';
    orb.style.transform = `translate(${x}px, ${y}px) scale(${1 + 0.9 * fall})`;
    orb.style.setProperty('--orb', pick(ORB, p));
    root.style.setProperty('--ink', pick(INK, tau(0.5, p)));
    root.style.setProperty('--sun', pick(SUN, p));
    root.style.setProperty('--sun-o', 0);
    root.style.setProperty('--moon-o', clamp((p - 0.78) / 0.22));
    root.style.colorScheme = p > VANISH ? 'dark' : 'light';
    for (const line of lines) {
      const t = tau((line.top - scrollY) / vh, p);
      const ink = pick(INK, t);
      if (ink !== line.ink) line.el.style.color = line.ink = ink;
      if (t > VANISH !== line.lit) line.el.classList.toggle('lit-line', (line.lit = t > VANISH));
    }
  }

  const DURATION = 2600;
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
  let u = theme === 'dark' ? 1 : 0;
  let goal = u;
  let frameId = 0;
  let then = 0;

  function rest() {
    frameId = 0;
    join();
    for (const name of ['--ink', '--sun', '--sun-o', '--moon-o', 'color-scheme']) root.style?.removeProperty(name);
    if (sky) sky.style.background = '';
    if (orb) orb.style.visibility = 'hidden';
    theme = u ? 'dark' : 'light';
    root.dataset.theme = theme;
    toggle.title = u ? 'Switch to day' : 'Switch to night';
    toggle.setAttribute('aria-label', toggle.title);
  }
  function tick(now) {
    const step = Math.min(64, now - then) / DURATION;
    then = now;
    u = goal > u ? Math.min(goal, u + step) : Math.max(goal, u - step);
    if (u === goal) return rest();
    paint(ease(u));
    frameId = requestAnimationFrame(tick);
  }
  function turn(night) {
    goal = night ? 1 : 0;
    if (!sky || !orb || matchMedia('(prefers-reduced-motion: reduce)').matches) { u = goal; return rest(); }
    if (frameId || u === goal) return;
    split();
    then = performance.now();
    frameId = requestAnimationFrame(tick);
  }

  rest();
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const night = !goal;
    try {
      localStorage.setItem('pref-theme', night ? 'dark' : 'light');
    } catch { /* Keep the choice for this page when storage is blocked. */ }
    turn(night);
  });
});
