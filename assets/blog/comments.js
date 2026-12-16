(() => {
  const discussion = document.querySelector('#discussion');
  if (!discussion) return;
  const container = discussion.querySelector('.giscus');
  const fallback = discussion.querySelector('.discussion-fallback');
  let loaded = false;

  function load() {
    if (!discussion.open || loaded) return;
    loaded = true;
    const script = document.createElement('script');
    script.src = 'https://giscus.app/client.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    Object.assign(script.dataset, container.dataset);

    const updateTheme = () => {
      const mode = document.documentElement.dataset.theme;
      const path = mode === 'light' ? container.dataset.themeLight
        : mode === 'dark' ? container.dataset.themeDark : container.dataset.themeDevice;
      // The external iframe cannot reliably load styles from a loopback origin.
      const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
      const theme = local ? (mode === 'light' || mode === 'dark' ? mode : 'preferred_color_scheme')
        : new URL(path, window.location.href).href;
      script.dataset.theme = theme;
      container.querySelector('iframe.giscus-frame')?.contentWindow?.postMessage(
        { giscus: { setConfig: { theme } } },
        'https://giscus.app',
      );
    };

    updateTheme();
    // A blocked iframe can still fire load. Wait for the widget to report its size.
    window.addEventListener('message', function ready(event) {
      if (event.origin !== 'https://giscus.app' || !event.data?.giscus?.resizeHeight) return;
      const frame = container.querySelector('iframe.giscus-frame');
      if (!frame || event.source !== frame.contentWindow) return;
      window.removeEventListener('message', ready);
      container.inert = false;
      fallback.hidden = true;
      updateTheme();
    });
    new MutationObserver(updateTheme).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    container.append(script);
  }

  discussion.addEventListener('toggle', load);
  function openFromLink() {
    const url = new URL(window.location.href);
    if (url.hash === '#discussion' || url.hash === '#giscus-comments' || url.searchParams.has('giscus')) {
      discussion.open = true;
      if (!url.hash) discussion.scrollIntoView();
    }
  }
  window.addEventListener('hashchange', openFromLink);
  openFromLink();
  load();
})();
