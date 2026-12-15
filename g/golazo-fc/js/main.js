/* Golazo FC — boot, game loop, match lifecycle */
(function (GF) {
  const { R, S, E, IN, A, HUD, UI, M, TNT, m4 } = GF;
  const Game = {};
  GF.Game = Game;
  let canvas, match = null, last = 0, menuT = 0, paused = false, autoPaused = false, menuDemo = null;
  const $ = (id) => document.getElementById(id);

  function setLoad(p, text) { $('ldFill').style.width = Math.round(p * 100) + '%'; if (text) $('ldText').textContent = text; }
  const wait = () => new Promise((r) => setTimeout(r, 16));

  async function boot() {
    canvas = $('gl');
    try {
      setLoad(0.1, 'Starting renderer…'); await wait();
      R.init(canvas);
      setLoad(0.3, 'Building stadium…'); await wait();
      S.init();
      setLoad(0.6, 'Loading squads…'); await wait();
      GF.D.teams.forEach((t) => GF.D.squad(t));
      setLoad(0.85, 'Warming up…'); await wait();
      HUD.init($('hud2d'));
      IN.setupTouch($('touch'));
      TNT.setupFocus(canvas);
      TNT.setupVisibility(onHide, onShow);
      A.setVolume(UI.settings.volume);
      const startAudio = () => { A.init(); A.setVolume(UI.settings.volume); };
      window.addEventListener('pointerdown', startAudio);
      window.addEventListener('keydown', startAudio);
      if (!TNT.fullscreenAvailable()) $('btnFull').classList.add('hidden');
      $('btnFull').onclick = () => TNT.fullscreen();
      $('btnPause').onclick = () => { if (match) pause(); };
      IN.onKey = onKey;
      const B = window.TNTBridge;
      if (B) {
        B.on('pause', () => { A.mute(true); if (match && !paused && isLive()) { autoPaused = true; match.paused = true; } });
        B.on('resume', () => { A.mute(false); if (match && autoPaused) { autoPaused = false; if (!paused) match.paused = false; } last = performance.now(); });
        B.on('adstart', () => A.mute(true));
        B.on('adend', () => A.mute(false));
      }
      buildMenuDemo();
      setLoad(1, 'Ready!');
      await wait();
      $('loading').style.opacity = 0;
      setTimeout(() => $('loading').classList.add('hidden'), 400);
      UI.hub();
      TNT.event('game_loaded');
      requestAnimationFrame(loop);
    } catch (e) {
      console.error(e);
      setLoad(1, 'Sorry — your browser could not start 3D graphics (WebGL). Try Chrome, Edge or Safari.');
    }
  }

  function onHide() {
    A.mute(true); A.suspend();
    if (match && !paused && isLive()) { autoPaused = true; match.paused = true; }
  }
  function onShow() {
    A.resume(); A.mute(false);
    if (match && autoPaused) { autoPaused = false; if (!paused) match.paused = false; }
    last = performance.now();
  }
  function isLive() { return match && ['play', 'setpiece', 'goal', 'replay', 'intro'].includes(match.state); }

  function onKey(code) {
    if (!match) return;
    if ((code === 'Escape' || code === 'KeyP') && isLive()) { paused ? resume() : pause(); }
    if (code === 'KeyC' && match && !paused) {
      const order = ['broadcast', 'tele', 'pro'];
      match.cam.mode = order[(order.indexOf(match.cam.mode) + 1) % 3];
      E.toast(match, 'Camera: ' + { broadcast: 'Broadcast', tele: 'Tele-broadcast', pro: 'Pro' }[match.cam.mode], 'info', 1.2);
    }
  }
  function pause() {
    if (!match || paused) return;
    paused = true; match.paused = true; IN.clear();
    UI.pause(match, resume, quit);
  }
  function resume() { paused = false; if (match) match.paused = false; UI.clear(); IN.clear(); canvas.focus(); }
  function quit() {
    paused = false;
    const ctx = match && match.cfg.context;
    const qo = curOpts;
    endMatch();
    curOpts = qo;
    const back = curOpts && curOpts.quitTo;
    if (back) back(); else if (ctx === 'tournament') GF.Tour.hubScreen(); else if (ctx === 'worldcup') GF.WC.hubScreen(); else if (ctx === 'skill') UI.skill(); else UI.hub();
  }

  // ---------------- match lifecycle ----------------
  let curOpts = null;
  Game.startMatch = function (opts) {
    const st = UI.settings;
    const cfg = {
      home: opts.home, away: opts.away, difficulty: opts.difficulty != null ? opts.difficulty : st.difficulty, halfLen: st.halfLen, camera: st.camera,
      knockout: !!opts.knockout, mode: opts.mode || 'match', replays: st.replays, autoSwitch: st.autoSwitch, context: opts.context,
      onEnd: (res) => onMatchEnd(res, opts),
    };
    UI.clear();
    match = E.create(cfg);
    curOpts = opts;
    match.cam.mode = st.camera;
    paused = false; autoPaused = false;
    HUD.show(match);
    $('touch').classList.toggle('hidden', !IN.isTouchDevice());
    IN.clear();
    canvas.focus();
    TNT.event('match_start', { mode: cfg.mode === 'match' ? opts.context : cfg.mode, home: opts.home.team.id, away: opts.away.team.id, difficulty: GF.E.DIFF[st.difficulty].name });
    Game.match = match;
  };
  function endMatch() {
    match = null; Game.match = null;
    HUD.hide();
    $('touch').classList.add('hidden');
  }
  function onMatchEnd(res, opts) {
    const m = match;
    TNT.event('match_end', { mode: m.cfg.mode === 'match' ? opts.context : m.cfg.mode, score: res.score, pens: res.pens, winner: res.winner, minutes: Math.round(m.time / 60) });
    if (opts.onResult) opts.onResult(res);
    setTimeout(() => {
      if (match !== m) return;
      const buttons = [];
      if (opts.continueTo) buttons.push({ label: 'Continue ›', fn: () => { endMatch(); GF.ADS.adBreak('after_match', () => opts.continueTo()); } });
      else if (opts.context === 'tournament') buttons.push({ label: 'Continue ›', fn: () => { endMatch(); GF.ADS.adBreak('after_match', () => GF.Tour.hubScreen()); } });
      else if (opts.context === 'worldcup') buttons.push({ label: 'Continue ›', fn: () => { endMatch(); GF.ADS.adBreak('after_match', () => GF.WC.hubScreen()); } });
      else if (opts.context === 'skill') {
        buttons.push({ label: 'Try again', fn: () => { endMatch(); Game.startMatch(opts); } });
        buttons.push({ label: 'Skill games', fn: () => { endMatch(); UI.skill(); } });
      } else {
        buttons.push({ label: 'Rematch', fn: () => { endMatch(); GF.ADS.adBreak('rematch', () => Game.startMatch(opts)); } });
        buttons.push({ label: 'Change teams', fn: () => { endMatch(); UI.kickoff(); } });
        buttons.push({ label: 'Main menu', fn: () => { endMatch(); UI.hub(); } });
      }
      UI.summary(m, res, buttons);
    }, res.fkc ? 1200 : 2600);
  }
  Game.menuMode = function () { if (match) endMatch(); };

  // ---------------- menu background demo (CPU vs CPU) ----------------
  function buildMenuDemo() {
    const D = GF.D;
    const top = D.clubs().filter((t) => D.teamRatings(t).ovr >= 78);
    const pick = () => top[Math.floor(Math.random() * top.length)];
    const h = pick(); let a = pick(); if (a === h) a = top[(top.indexOf(h) + 1) % top.length];
    menuDemo = E.create({
      home: { team: h, kit: 'home', lineup: UI.defaultLineup(h), human: false },
      away: { team: a, kit: UI.resolveKits(h, a, 'home', 'home'), lineup: UI.defaultLineup(a), human: false },
      difficulty: 2, halfLen: 6, camera: 'broadcast', mode: 'match', replays: false, demo: true,
    });
    menuDemo.state = 'setpiece'; menuDemo.stateT = 0;
  }

  // ---------------- render ----------------
  function render(m, dt) {
    R.resize(canvas);
    const c = m.cam;
    R.setCamera(c.x, c.y, c.z, c.tx, c.ty, c.tz, c.fov);
    const rv = m.state === 'replay' ? m.replayView : null;
    const markers = [];
    if (!rv && m.state !== 'halftime' && m.state !== 'fulltime' && m.state !== 'break') {
      m.teams.forEach((t) => {
        if (!t.human || !t.ctrl || t.ctrl.off) return;
        const p = t.ctrl;
        markers.push({ x: p.x, z: p.z, rot: p.face, color: [0.78, 1, 0.18, 0.95], size: 1.5 });
      });
      const b = m.ball;
      if (b.pass && b.pass.to && m.teams[b.pass.team].human) markers.push({ x: b.pass.to.x, z: b.pass.to.z, color: [0.1, 0.9, 0.7, 0.5], size: 1.2 });
      if (m.state === 'setpiece' && m.sp && m.sp.type === 'corner' && m.teams[m.sp.team].human) markers.push({ x: m.sp.aim.x, z: m.sp.aim.z, color: [0.78, 1, 0.18, 0.8], size: 3, tex: 'glow' });
    }
    const kits = m.teams.map((t) => t.kit);
    S.drawWorld({
      players: rv ? rv.players : m.players,
      ball: rv ? rv.ball : m.ball,
      kits, markers, crowdBounce: m.crowdBounce,
    });
  }

  let fpsAcc = 0, fpsN = 0, lowN = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = (now - last) / 1000; last = now;
    if (!(dt > 0)) dt = 1 / 60;
    dt = Math.min(dt, 0.1);
    IN.update(dt);
    A.quiet = !match;
    if (match) {
      // pause button on gamepad
      if (IN.lastDevice === 'gamepad' && IN.pressed('pause') && isLive()) { if (paused) resume(); else pause(); }
      if (IN.lastDevice === 'gamepad' && IN.pressed('camera') && !paused) onKey('KeyC');
      if (!paused && !match.paused) {
        E.update(match, dt);
        // halftime / break / full time overlays
        if ((match.state === 'halftime' || match.state === 'break') && !match._htShown) {
          match._htShown = true;
          const label = match.state === 'halftime' ? 'Half Time' : match.nextIsPens ? 'Still level — penalties!' : match.nextIsET ? 'Full Time — extra time to come' : 'End of first period of extra time';
          setTimeout(() => {
            if (!match) return;
            UI.halftime(match, label, () => {
              UI.clear();
              GF.ADS.adBreak('halftime', () => { if (match) { match._htShown = false; E.continueMatch(match); canvas.focus(); } });
            });
          }, 1500);
        }
      }
      render(match, dt);
      HUD.update(match);
      HUD.draw(match);
      A.update(dt, match.crowdLevel || 0, isLive());
      TNT.tick(dt, isLive() && !paused);
    } else {
      // menu: CPU vs CPU in the background with a slow cinematic camera
      menuT += dt;
      if (menuDemo) {
        if (menuDemo.state === 'fulltime' || menuDemo.state === 'halftime' || menuDemo.time > 600) buildMenuDemo();
        if (menuDemo.state === 'intro') { menuDemo.state = 'setpiece'; }
        E.update(menuDemo, dt);
        const b = menuDemo.ball, c = menuDemo.cam;
        const a = menuT * 0.05;
        const w = { x: b.x * 0.6 + Math.sin(a) * 30, y: 14, z: 38 + Math.cos(a) * 8, tx: b.x * 0.8, ty: 0, tz: b.z * 0.6, fov: 42 };
        const k = 1 - Math.exp(-dt * 1.2);
        c.x += (w.x - c.x) * k; c.y += (w.y - c.y) * k; c.z += (w.z - c.z) * k; c.tx += (w.tx - c.tx) * k; c.ty += (w.ty - c.ty) * k; c.tz += (w.tz - c.tz) * k; c.fov += (w.fov - c.fov) * k;
        render(menuDemo, dt);
        A.update(dt, 0.2, false);
      }
      HUD.draw(null);
    }
    // adaptive quality: drop the heavier effects if the device can't keep up
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 3) { window.__fps = fpsN / fpsAcc; if (match && window.__fps < 38 && !S.low) { lowN++; if (lowN >= 2) { S.low = true; R.dprCap = 1; } } else lowN = 0; fpsAcc = 0; fpsN = 0; }
  }
  Game.getMatch = () => match;
  Game.render = render;
  window.addEventListener('load', boot);
})(window.GF);
