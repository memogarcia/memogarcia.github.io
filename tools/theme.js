const themes = ['light', 'dark', 'device'];
let theme = 'device';
try {
  const saved = localStorage.getItem('pref-theme');
  if (themes.includes(saved)) theme = saved;
} catch { /* Device appearance remains available when storage is blocked. */ }
document.documentElement.dataset.theme = theme;
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/tools/sky.css">');

const SKY_MS = 900;
const deviceDark = matchMedia('(prefers-color-scheme: dark)');
const isDark = (name) => name === 'dark' || (name === 'device' && deviceDark.matches);

// The new appearance sweeps in like dusk or dawn; the icons set and rise on an arc.
function changeSky(from, to, change) {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
  const flips = isDark(from) !== isDark(to);
  root.dataset.sky = flips ? (isDark(from) ? 'dawn' : 'dusk') : 'still';
  const done = () => { delete root.dataset.sky; };
  if (!flips || !document.startViewTransition) {
    change();
    setTimeout(done, SKY_MS);
    return;
  }
  document.startViewTransition(change).finished.then(done, done);
}

document.addEventListener('DOMContentLoaded', () => {
  const button = document.querySelector('.theme-control');
  if (!button) return;
  const next = () => themes[(themes.indexOf(theme) + 1) % themes.length];
  const render = () => {
    document.documentElement.dataset.theme = theme;
    button.title = `Theme: ${theme}. Switch to ${next()}.`;
    button.setAttribute('aria-label', button.title);
  };
  render();
  button.hidden = false;
  button.addEventListener('click', () => {
    const from = theme;
    theme = next();
    changeSky(from, theme, render);
    try {
      localStorage.setItem('pref-theme', theme);
    } catch { /* Keep the choice for this page when storage is blocked. */ }
  });
});
