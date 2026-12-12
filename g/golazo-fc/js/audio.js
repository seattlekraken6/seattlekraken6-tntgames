/* Golazo FC — synthesized stadium audio (WebAudio, no files) */
(function (GF) {
  const A = { ready: false, volume: 0.8, muted: false };
  let ctx, master, crowdGain, crowdFilter, roarGain, roarFilter, chantGain, noiseBuf;
  let excitement = 0, chantTimer = 12, chantOn = 0;

  A.init = function () {
    if (A.ready) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = A.volume; master.connect(ctx.destination);
    // noise buffer
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) { // pinkish noise
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
    }
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    crowdFilter = ctx.createBiquadFilter(); crowdFilter.type = 'bandpass'; crowdFilter.frequency.value = 700; crowdFilter.Q.value = 0.6;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.25;
    src.connect(crowdFilter); crowdFilter.connect(crowdGain); crowdGain.connect(master); src.start();
    const src2 = ctx.createBufferSource(); src2.buffer = noiseBuf; src2.loop = true; src2.playbackRate.value = 0.8;
    roarFilter = ctx.createBiquadFilter(); roarFilter.type = 'bandpass'; roarFilter.frequency.value = 900; roarFilter.Q.value = 0.5;
    roarGain = ctx.createGain(); roarGain.gain.value = 0;
    src2.connect(roarFilter); roarFilter.connect(roarGain); roarGain.connect(master); src2.start();
    chantGain = ctx.createGain(); chantGain.gain.value = 0; chantGain.connect(master);
    // chant: detuned sawtooth "voices" through lowpass, amplitude-modulated into a rhythm
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(chantGain);
    [220, 221.5, 277, 278.6, 330, 331.8].forEach((f) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0.05; o.connect(g); g.connect(lp); o.start();
      A['_chantOsc' + f] = o;
    });
    A.ready = true;
  };
  A.setVolume = function (v) { A.volume = v; if (master) master.gain.value = A.muted ? 0 : v; };
  A.mute = function (m) { A.muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : A.volume, ctx.currentTime, 0.05); };
  A.suspend = function () { if (ctx && ctx.state === 'running') ctx.suspend(); };
  A.resume = function () { if (ctx && ctx.state === 'suspended' && !A.muted) ctx.resume(); };

  function env(g, t0, peak, a, dcy) {
    g.gain.cancelScheduledValues(t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dcy);
  }
  A.kick = function (power = 0.5) {
    if (!A.ready || A.quiet) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    const g = ctx.createGain(); env(g, t, 0.35 + power * 0.5, 0.004, 0.14);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2);
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; const nf = ctx.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 1500;
    const ng = ctx.createGain(); env(ng, t, 0.15 + power * 0.25, 0.002, 0.05);
    n.connect(nf); nf.connect(ng); ng.connect(master); n.start(t, Math.random() * 2); n.stop(t + 0.08);
  };
  A.whistle = function (pattern = 'short') {
    if (!A.ready || A.quiet) return;
    const seq = pattern === 'long' ? [[0, 0.9]] : pattern === 'end' ? [[0, 0.35], [0.45, 0.35], [0.9, 1.1]] : pattern === 'double' ? [[0, 0.2], [0.28, 0.45]] : [[0, 0.3]];
    seq.forEach(([st, du]) => {
      const t = ctx.currentTime + st;
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = 2900;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 38; const lg = ctx.createGain(); lg.gain.value = 120; lfo.connect(lg); lg.connect(o.frequency);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2900; f.Q.value = 3;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.setValueAtTime(0.22, t + du - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + du);
      o.connect(f); f.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + du + 0.05); lfo.stop(t + du + 0.05);
    });
  };
  A.post = function () {
    if (!A.ready || A.quiet) return;
    const t = ctx.currentTime;
    [880, 1320, 2210].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = ctx.createGain(); env(g, t, 0.18 / (i + 1), 0.002, 0.7);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.8);
    });
  };
  A.net = function () {
    if (!A.ready || A.quiet) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200;
    const g = ctx.createGain(); env(g, t, 0.4, 0.01, 0.35);
    n.connect(f); f.connect(g); g.connect(master); n.start(t, 0.5); n.stop(t + 0.4);
  };
  A.roar = function (amount = 1, dur = 4) {
    if (!A.ready || A.quiet) return;
    const t = ctx.currentTime;
    roarGain.gain.cancelScheduledValues(t);
    roarGain.gain.setValueAtTime(Math.max(0.0001, roarGain.gain.value), t);
    roarGain.gain.linearRampToValueAtTime(0.9 * amount, t + 0.25);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    roarFilter.frequency.setValueAtTime(1300, t);
    roarFilter.frequency.exponentialRampToValueAtTime(700, t + dur);
  };
  A.ooh = function () {
    if (!A.ready || A.quiet) return;
    const t = ctx.currentTime;
    roarGain.gain.cancelScheduledValues(t);
    roarGain.gain.setValueAtTime(Math.max(0.0001, roarGain.gain.value), t);
    roarGain.gain.linearRampToValueAtTime(0.55, t + 0.2);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    roarFilter.frequency.setValueAtTime(800, t);
    roarFilter.frequency.exponentialRampToValueAtTime(380, t + 1.6);
  };
  A.boo = function () {
    if (!A.ready || A.quiet) return;
    const t = ctx.currentTime;
    roarGain.gain.cancelScheduledValues(t);
    roarGain.gain.setValueAtTime(Math.max(0.0001, roarGain.gain.value), t);
    roarGain.gain.linearRampToValueAtTime(0.35, t + 0.3);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    roarFilter.frequency.setValueAtTime(320, t);
  };
  // called every frame with 0..1 excitement
  A.update = function (dt, ex, active) {
    if (!A.ready) return;
    excitement += (ex - excitement) * Math.min(1, dt * 1.5);
    const t = ctx.currentTime;
    crowdGain.gain.setTargetAtTime(active ? 0.2 + excitement * 0.35 : 0.12, t, 0.3);
    crowdFilter.frequency.setTargetAtTime(600 + excitement * 600, t, 0.3);
    // periodic chant with clap rhythm
    if (active) {
      chantTimer -= dt;
      if (chantTimer <= 0) { chantOn = 6; chantTimer = 25 + Math.random() * 20; }
    }
    if (chantOn > 0) {
      chantOn -= dt;
      const beat = (6 - chantOn) * 2.2;
      const pulse = Math.pow(Math.max(0, Math.sin(beat * Math.PI)), 6);
      chantGain.gain.setTargetAtTime(0.06 + pulse * 0.1, t, 0.03);
      if (Math.floor(beat) !== A._lastBeat) { A._lastBeat = Math.floor(beat); clap(); }
    } else chantGain.gain.setTargetAtTime(0, t, 0.4);
  };
  function clap() {
    if (A.quiet) return;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.8;
    const g = ctx.createGain(); env(g, t, 0.16, 0.003, 0.09);
    n.connect(f); f.connect(g); g.connect(master); n.start(t, Math.random() * 2); n.stop(t + 0.12);
  }
  A.click = function () {
    if (!A.ready) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 660;
    const g = ctx.createGain(); env(g, t, 0.08, 0.002, 0.06);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.08);
  };
  GF.A = A;
})(window.GF);
