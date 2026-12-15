/* Golazo FC — unified input: keyboard, gamepad, touch */
(function (GF) {
  const IN = {};
  const keys = new Set();
  const BTN = ['pass', 'shoot', 'through', 'lob', 'sprint', 'switch', 'finesse', 'chip', 'skill', 'pause', 'camera', 'confirm', 'back', 'm1', 'm2', 'm3', 'm4', 'm5', 'mentUp', 'mentDown'];
  const state = {}, prev = {}, holdT = {};
  BTN.forEach((b) => { state[b] = false; prev[b] = false; holdT[b] = 0; });
  IN.axis = { x: 0, y: 0 };
  IN.raw = { x: 0, y: 0 };
  IN.skillDir = null;
  IN.lastDevice = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  IN.touchActive = false;

  const KEYMAP = {
    KeyJ: 'pass', Space: 'pass', KeyK: 'shoot', KeyI: 'through', KeyL: 'lob',
    ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyQ: 'switch', KeyE: 'finesse', KeyR: 'chip', KeyF: 'skill',
    Escape: 'pause', KeyP: 'pause', KeyC: 'camera', Enter: 'confirm', Backspace: 'back',
    Digit1: 'm1', Digit2: 'm2', Digit3: 'm3', Digit4: 'm4', Digit5: 'm5', Numpad1: 'm1', Numpad2: 'm2', Numpad3: 'm3', Numpad4: 'm4', Numpad5: 'm5',
  };
  const BLOCK = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown', 'Home', 'End', 'Tab', 'Backspace']);
  IN.enabled = true;

  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (BLOCK.has(e.code)) e.preventDefault();
    keys.add(e.code);
    IN.lastDevice = 'keyboard';
    if (IN.onKey) IN.onKey(e.code);
  }, { passive: false });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  // ---------- touch ----------
  const touch = { stick: null, sx: 0, sy: 0, x: 0, y: 0, buttons: {} };
  IN.setupTouch = function (root) {
    const stickEl = root.querySelector('#tStick'), knob = root.querySelector('#tKnob');
    const zone = root.querySelector('#tStickZone');
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touch.stick = e.pointerId; touch.sx = e.clientX; touch.sy = e.clientY; touch.x = 0; touch.y = 0;
      stickEl.style.left = e.clientX - 60 + 'px'; stickEl.style.top = e.clientY - 60 + 'px'; stickEl.style.opacity = 1;
      zone.setPointerCapture(e.pointerId);
      IN.lastDevice = 'touch';
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== touch.stick) return;
      let dx = e.clientX - touch.sx, dy = e.clientY - touch.sy;
      const l = Math.hypot(dx, dy), m = 50;
      if (l > m) { dx = (dx / l) * m; dy = (dy / l) * m; }
      touch.x = dx / m; touch.y = -dy / m;
      knob.style.transform = `translate(${dx}px,${dy}px)`;
    });
    const end = (e) => {
      if (e.pointerId !== touch.stick) return;
      touch.stick = null; touch.x = touch.y = 0; knob.style.transform = ''; stickEl.style.opacity = 0.45;
    };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    root.querySelectorAll('[data-btn]').forEach((el) => {
      const b = el.dataset.btn;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); touch.buttons[b] = true; el.classList.add('on'); el.setPointerCapture(e.pointerId); IN.lastDevice = 'touch'; });
      const up = () => { touch.buttons[b] = false; el.classList.remove('on'); };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    });
  };

  // ---------- gamepad ----------
  let padPrevRS = { x: 0, y: 0 };
  function readPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected && p.buttons.length >= 12) return p;
    return null;
  }
  const dz = (v) => (Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82);

  IN.update = function (dt) {
    BTN.forEach((b) => { prev[b] = state[b]; state[b] = false; });
    let ax = 0, ay = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ax -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ax += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) ay += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) ay -= 1;
    for (const k in KEYMAP) if (keys.has(k)) state[KEYMAP[k]] = true;
    IN.skillDir = null;
    const pad = readPad();
    if (pad) {
      const lx = dz(pad.axes[0] || 0), ly = dz(pad.axes[1] || 0);
      if (lx || ly) { ax = lx; ay = -ly; IN.lastDevice = 'gamepad'; }
      if (pad.buttons[14] && pad.buttons[14].pressed) ax = -1;
      if (pad.buttons[15] && pad.buttons[15].pressed) ax = 1;
      if (pad.buttons[12] && pad.buttons[12].pressed) ay = 1;
      if (pad.buttons[13] && pad.buttons[13].pressed) ay = -1;
      const pb = (i) => pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.5);
      const map = { 0: 'pass', 1: 'shoot', 2: 'lob', 3: 'through', 4: 'switch', 5: 'finesse', 6: 'chip', 7: 'sprint', 9: 'pause', 8: 'camera', 10: 'mentDown', 11: 'mentUp' };
      for (const i in map) if (pb(+i)) { state[map[i]] = true; IN.lastDevice = 'gamepad'; }
      if (pb(0)) state.confirm = true;
      if (pb(1)) state.back = state.back || false;
      const rx = dz(pad.axes[2] || 0), ry = dz(pad.axes[3] || 0);
      const mag = Math.hypot(rx, ry), pm = Math.hypot(padPrevRS.x, padPrevRS.y);
      if (mag > 0.75 && pm < 0.5) { IN.skillDir = { x: rx, y: -ry }; state.skill = true; }
      padPrevRS = { x: rx, y: ry };
    }
    if (touch.stick !== null) { ax = touch.x; ay = touch.y; }
    for (const b in touch.buttons) if (touch.buttons[b]) state[b] = true;
    const l = Math.hypot(ax, ay);
    if (l > 1) { ax /= l; ay /= l; }
    IN.axis.x = ax; IN.axis.y = ay;
    BTN.forEach((b) => { holdT[b] = state[b] ? (prev[b] ? holdT[b] + dt : 0) : holdT[b]; });
  };
  IN.down = (b) => state[b];
  IN.pressed = (b) => state[b] && !prev[b];
  IN.released = (b) => !state[b] && prev[b];
  IN.hold = (b) => holdT[b];
  IN.clear = () => { keys.clear(); for (const b in touch.buttons) touch.buttons[b] = false; };
  IN.isTouchDevice = () => ('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.matchMedia('(pointer: coarse)').matches;
  GF.IN = IN;
})(window.GF);
