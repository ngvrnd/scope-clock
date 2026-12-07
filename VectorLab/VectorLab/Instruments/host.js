// Each instrument owns its simulation. The native tab controller controls when it can draw.
const VectorHost = (() => {
  const initial = new URLSearchParams(location.hash.slice(1) || window.vectorSavedSettings || '');
  let active = window.vectorInitiallyActive !== false;
  let frame, frameID, settings, lastSaved, saveTimer;

  function schedule() {
    if (active && !document.hidden && frame && frameID === undefined) {
      frameID = requestAnimationFrame(now => {
        frameID = undefined;
        frame(now);
        schedule();
      });
    }
  }

  function save() {
    clearTimeout(saveTimer);
    if (!settings) return;
    const value = settings().toString();
    if (value !== lastSaved) {
      lastSaved = value;
      window.webkit?.messageHandlers.instrument.postMessage({ action: 'save', value });
    }
  }

  function setActive(value) {
    active = value;
    if (!active || document.hidden) {
      cancelAnimationFrame(frameID);
      frameID = undefined;
      save();
    } else schedule();
  }

  document.addEventListener('visibilitychange', () => setActive(active));
  function connect(getSettings, draw) {
    settings = getSettings;
    frame = draw;
    for (const event of ['change', 'click', 'pointerup', 'keyup']) {
      document.addEventListener(event, () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(save, 300);
      });
    }
    document.getElementById('share').onclick = () => {
      const value = settings().toString();
      const bridge = window.webkit?.messageHandlers.instrument;
      if (bridge) bridge.postMessage({ action: 'share', value });
      else {
        const url = 'https://ngvrnd.github.io/' + document.body.dataset.source + '/#' + value;
        if (navigator.share) navigator.share({ url }).catch(() => {});
        else window.prompt('Share this setup', url);
      }
    };
    schedule();
  }
  return { initial, setActive, connect };
})();
