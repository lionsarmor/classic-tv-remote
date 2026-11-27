'use strict';
(() => {
  const root = document.documentElement;
  const button = document.getElementById('fullscreen');
  const face = document.getElementById('face');
  const skin = document.getElementById('skin');
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const nativeElement = () => document.fullscreenElement || document.webkitFullscreenElement;

  function showHandset(active) {
    root.classList.toggle('handset', active);
    face.className = 'skin-' + skin.selectedIndex;
    button.textContent = active ? 'Exit' : 'Fullscreen';
    button.setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen');
    button.setAttribute('aria-pressed', String(active));
  }

  async function leave() {
    showHandset(false);
    if (nativeElement()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) await exit.call(document);
    }
  }

  button.addEventListener('click', async () => {
    if (root.classList.contains('handset')) {
      await leave();
      return;
    }
    showHandset(true);
    window.scrollTo(0, 0);
    const enter = root.requestFullscreen || root.webkitRequestFullscreen;
    if (!standalone && enter) {
      try {
        await enter.call(root);
      } catch {
        // Keep the edge-to-edge layout when browser chrome is controlled by the OS.
      }
    }
  });
  for (const event of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(event, () => showHandset(Boolean(nativeElement())));
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && root.classList.contains('handset')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      leave();
    }
  }, true);
  showHandset(standalone);
})();
