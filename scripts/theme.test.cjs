// Run: node scripts/theme.test.cjs
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const source = readFileSync(`${__dirname}/../assets/blog/theme.js`, 'utf8');

// Without a sky layer the script switches at once, which is also its reduced-motion path.
function mount(saved, blocked = false) {
  let ready, click;
  const button = {
    hidden: true,
    setAttribute(name, value) { this[name] = value; },
    addEventListener: (_, fn) => { click = fn; },
  };
  const document = {
    documentElement: { dataset: {} },
    addEventListener: (_, fn) => { ready = fn; },
    querySelector: (selector) => (selector === '.theme-control' ? button : null),
    querySelectorAll: () => [],
  };
  const storage = new Map([['pref-theme', saved]]);
  const localStorage = {
    getItem(key) { if (blocked) throw new Error('Blocked'); return storage.get(key); },
    setItem(key, value) { if (blocked) throw new Error('Blocked'); storage.set(key, value); },
  };
  const matchMedia = () => ({ matches: false });
  runInNewContext(source, { document, localStorage, matchMedia });
  ready();
  return { document, button, storage, click: () => click() };
}

const other = { light: 'dark', dark: 'light' };
const label = { light: 'Switch to night', dark: 'Switch to day' };

// Night is the default; only a saved choice of day changes it.
for (const saved of [null, 'invalid', 'device', 'light', 'dark']) {
  const app = mount(saved);
  let expected = saved === 'light' ? 'light' : 'dark';
  assert.equal(app.document.documentElement.dataset.theme, expected);
  assert.equal(app.button.hidden, false);
  for (let step = 0; step < 3; step++) {
    assert.equal(app.button['aria-label'], label[expected]);
    assert.equal(app.button.title, label[expected]);
    app.click();
    expected = other[expected];
    assert.equal(app.document.documentElement.dataset.theme, expected);
    assert.equal(app.storage.get('pref-theme'), expected);
    assert.equal(mount(expected).document.documentElement.dataset.theme, expected);
  }
}

const blocked = mount('light', true);
assert.equal(blocked.document.documentElement.dataset.theme, 'dark');
blocked.click();
assert.equal(blocked.document.documentElement.dataset.theme, 'light');

console.log('Night default, theme toggle, accessible labels, persistence, and blocked storage checks passed.');
