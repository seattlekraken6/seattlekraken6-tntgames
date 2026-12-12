/* Golazo FC — tntgames.fun site integration: analytics events, iframe behaviour, storage */
(function (GF) {
  const T = { id: 'golazo-fc' };
  const embedded = (() => { try { return window.parent && window.parent !== window; } catch (e) { return true; } })();
  T.embedded = embedded;

  // Analytics: window.parent.postMessage({ game: "golazo-fc", event: "match_start", ... })
  T.event = function (event, data) {
    if (!embedded) return;
    try { window.parent.postMessage(Object.assign({ game: T.id, event, ts: Date.now() }, data || {}), '*'); } catch (e) {}
  };

  // time-played heartbeat (every 30 s of active, visible play)
  let active = 0;
  T.tick = function (dt, playing) {
    if (!playing || document.hidden) return;
    active += dt;
    if (active >= 30) { T.event('heartbeat', { seconds: Math.round(active) }); active = 0; }
  };

  // Storage — all keys prefixed so saves never collide with other games on the site
  const PREFIX = 'golazo-fc-';
  T.load = function (key, fallback) {
    try { const v = localStorage.getItem(PREFIX + key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  };
  T.save = function (key, value) { try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) {} };
  T.remove = function (key) { try { localStorage.removeItem(PREFIX + key); } catch (e) {} };

  // Focus handling: clicking the game grabs keyboard focus (important inside an iframe)
  T.setupFocus = function (canvas) {
    const grab = () => { try { window.focus(); canvas.focus({ preventScroll: true }); } catch (e) {} };
    document.addEventListener('pointerdown', (e) => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag !== 'SELECT' && tag !== 'INPUT') grab();
    }, true);
    // stop the parent page from scrolling with arrows / space / wheel over the game
    window.addEventListener('wheel', (e) => { if (!e.target.closest || !e.target.closest('.screen')) e.preventDefault(); }, { passive: false });
    window.addEventListener('touchmove', (e) => { if (!e.target.closest || !e.target.closest('.screen')) e.preventDefault(); }, { passive: false });
  };

  // Pause + mute when the tab is hidden or the iframe loses focus; resume on return
  T.setupVisibility = function (onHide, onShow) {
    let hidden = false;
    const hide = () => { if (hidden) return; hidden = true; onHide(); };
    const show = () => { if (!hidden) return; hidden = false; onShow(); };
    document.addEventListener('visibilitychange', () => (document.hidden ? hide() : show()));
    window.addEventListener('blur', () => { if (embedded) hide(); });
    window.addEventListener('focus', show);
    window.addEventListener('pagehide', hide);
  };

  T.fullscreen = function () {
    const d = document, el = d.documentElement;
    const fsEl = d.fullscreenElement || d.webkitFullscreenElement;
    try {
      if (fsEl) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' });
    } catch (e) {}
  };
  T.fullscreenAvailable = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  GF.TNT = T;
})(window.GF);
