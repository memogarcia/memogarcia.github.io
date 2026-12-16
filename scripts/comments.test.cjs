// Run: node scripts/comments.test.cjs
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const source = readFileSync(`${__dirname}/../assets/blog/comments.js`, 'utf8');

function mount(mode, present = true, origin = 'https://memo.mx', suffix = '') {
  let script, onChange, onMessage, frame, onToggle, onHash;
  const location = new URL(`${origin}/posts/focus/${suffix}`);
  const fallback = { hidden: false };
  const messages = [];
  const documentElement = { dataset: { theme: mode } };
  const container = {
    inert: true,
    dataset: {
      repo: 'owner/blog', mapping: 'pathname', strict: '1', loading: 'lazy',
      themeLight: '/blog/giscus-light-theme.hash.css',
      themeDark: '/blog/giscus-dark-theme.hash.css',
      themeDevice: '/blog/giscus-device-theme.hash.css',
    },
    querySelector: () => frame,
    append(value) {
      assert.equal(script, undefined, 'Opening discussion twice must reuse the original embed');
      script = value;
    },
  };
  const discussion = {
    open: false,
    scrolled: false,
    scrollIntoView() { this.scrolled = true; },
    querySelector: (key) => key === '.giscus' ? container : fallback,
    addEventListener(event, callback) {
      assert.equal(event, 'toggle');
      onToggle = callback;
    },
  };
  runInNewContext(source, {
    URL,
    window: {
      location,
      addEventListener(event, callback) {
        if (event === 'message') onMessage = callback;
        else if (event === 'hashchange') onHash = callback;
        else assert.fail(event);
      },
      removeEventListener(event, callback) {
        assert.equal(event, 'message');
        assert.equal(callback, onMessage);
        onMessage = undefined;
      },
    },
    document: {
      documentElement,
      querySelector: (key) => present && key === '#discussion' ? discussion : null,
      createElement: () => ({ dataset: {} }),
    },
    MutationObserver: class {
      constructor(callback) { onChange = callback; }
      observe(target, options) {
        assert.equal(target, documentElement);
        assert.equal(options.attributes, true);
        assert.equal(options.attributeFilter.join(','), 'data-theme');
      }
    },
  });
  return {
    get script() { return script; },
    discussion,
    fallback,
    toggle() { discussion.open = !discussion.open; onToggle(); },
    followLink() { location.hash = '#discussion'; onHash(); onToggle(); },
    messages,
    setTheme(value) { documentElement.dataset.theme = value; onChange?.(); },
    loadFrame() {
      frame = { contentWindow: { postMessage(message, origin) {
        messages.push(JSON.parse(JSON.stringify({ message, origin })));
      } } };
      const ready = {
        origin: 'https://giscus.app', source: frame.contentWindow,
        data: { giscus: { resizeHeight: 280 } },
      };
      onMessage({ ...ready, origin: 'https://example.org' });
      onMessage({ ...ready, source: {} });
      onMessage({ ...ready, data: null });
      assert.equal(fallback.hidden, false);
      assert.equal(container.inert, true);
      onMessage(ready);
      assert.equal(container.inert, false);
      assert.equal(onMessage, undefined);
    },
  };
}

// Pages without comments must not load a third-party script or register observers.
assert.equal(mount('light', false).script, undefined);
const idle = mount('dark');
assert.equal(idle.script, undefined);
idle.setTheme('light');
idle.followLink();
assert.match(idle.script.dataset.theme, /giscus-light-theme/);
idle.toggle();
idle.toggle();
for (const link of ['#discussion', '#giscus-comments', '?giscus=example']) {
  const linked = mount('dark', true, 'https://memo.mx', link);
  assert.ok(linked.script);
  assert.equal(linked.discussion.scrolled, link.startsWith('?giscus'));
}

for (const mode of ['light', 'dark', 'device', undefined]) {
  const app = mount(mode);
  assert.equal(app.script, undefined);
  app.toggle();
  const themeURL = value => `https://memo.mx/blog/giscus-${value}-theme.hash.css`;
  const expected = themeURL(['light', 'dark'].includes(mode) ? mode : 'device');
  assert.equal(app.script.src, 'https://giscus.app/client.js');
  assert.equal(app.script.dataset.theme, expected);
  assert.equal(app.script.dataset.loading, 'lazy');
  assert.equal(app.script.crossOrigin, 'anonymous');
  assert.equal(app.script.async, true);

  // Change appearance before the iframe exists, then load it later.
  app.setTheme('dark');
  assert.equal(app.script.dataset.theme, themeURL('dark'));
  assert.equal(app.messages.length, 0);
  assert.equal(app.fallback.hidden, false);
  app.loadFrame();
  assert.equal(app.fallback.hidden, true);
  assert.deepEqual(app.messages.pop(), {
    message: { giscus: { setConfig: { theme: themeURL('dark') } } },
    origin: 'https://giscus.app',
  });

  // The loaded frame follows manual themes and can return to device appearance.
  for (const next of ['light', 'dark', 'device']) {
    app.setTheme(next);
    assert.deepEqual(app.messages.pop(), {
      message: { giscus: { setConfig: { theme: themeURL(next) } } },
      origin: 'https://giscus.app',
    });
  }
}
// Local previews remain styled when browsers block iframe requests to loopback.
for (const origin of ['http://localhost:4174', 'http://127.0.0.1:4174', 'http://[::1]:4174']) {
  for (const mode of ['light', 'dark', 'device']) {
    const app = mount(mode, true, origin);
    app.toggle();
    const expected = mode === 'device' ? 'preferred_color_scheme' : mode;
    assert.equal(app.script.dataset.theme, expected);
    app.loadFrame();
    assert.equal(app.messages.pop().message.giscus.setConfig.theme, expected);
  }
}
console.log('Comments loading, custom themes, delayed iframe loading, theme changes, local previews, and message-origin checks passed.');
