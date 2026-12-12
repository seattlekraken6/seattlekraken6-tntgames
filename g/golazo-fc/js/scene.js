/* Golazo FC — stadium, players and ball drawing + cameras */
(function (GF) {
  const { R, m4, M } = GF;
  const S = {};
  GF.S = S;
  const PL = 52.5, PW = 34; // half length / half width
  S.PL = PL; S.PW = PW;
  let meshes = {}, tex = {};
  const stack = [];
  for (let i = 0; i < 24; i++) stack.push(m4.create());
  let sp = 0;
  const tmp = m4.create();
  function push() { return stack[sp++]; }
  function pop(n = 1) { sp -= n; }
  // child = parent * trs(...)
  function child(parent, tx, ty, tz, ry, rx, rz, sx = 1, sy = 1, sz = 1) {
    const o = push();
    m4.trs(tmp, tx, ty, tz, ry, rx, rz, sx, sy, sz);
    m4.mul(o, parent, tmp);
    return o;
  }

  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  S.hexToRgb = hexToRgb;

  // ---------- textures ----------
  function pitchTexture() {
    return R.makeCanvas(2048, 2048, (c, W, H) => {
      const sx = W / 120, sz = H / 82;
      c.fillStyle = '#2f7d32';
      c.fillRect(0, 0, W, H);
      // mowing stripes
      for (let i = 0; i < 24; i++) {
        c.fillStyle = i % 2 ? '#3a8f3c' : '#327f34';
        c.fillRect((i * 5.25 - 3) * sx, 0, 5.25 * sx + 1, H);
      }
      // circular mow pattern hint near center (subtle)
      // grass noise
      const img = c.getImageData(0, 0, W, H), d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (Math.random() - 0.5) * 14;
        d[i] += n; d[i + 1] += n * 1.2; d[i + 2] += n * 0.6;
      }
      c.putImageData(img, 0, 0);
      c.save();
      c.scale(sx, sz);
      c.translate(60, 41);
      c.strokeStyle = 'rgba(245,245,240,0.95)';
      c.lineWidth = 0.13;
      c.strokeRect(-PL, -PW, PL * 2, PW * 2);
      c.beginPath(); c.moveTo(0, -PW); c.lineTo(0, PW); c.stroke();
      c.beginPath(); c.arc(0, 0, 9.15, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(245,245,240,0.95)';
      c.beginPath(); c.arc(0, 0, 0.22, 0, Math.PI * 2); c.fill();
      [-1, 1].forEach((s) => {
        const gx = s * PL;
        c.strokeRect(s > 0 ? gx - 16.5 : gx, -20.16, 16.5, 40.32);
        c.strokeRect(s > 0 ? gx - 5.5 : gx, -9.16, 5.5, 18.32);
        c.beginPath(); c.arc(gx - s * 11, 0, 0.2, 0, Math.PI * 2); c.fill();
        const a = Math.acos(5.5 / 9.15);
        c.beginPath();
        if (s > 0) c.arc(gx - 11, 0, 9.15, Math.PI - a, Math.PI + a);
        else c.arc(gx + 11, 0, 9.15, -a, a);
        c.stroke();
        [-1, 1].forEach((t) => {
          c.beginPath(); c.arc(gx, t * PW, 1, 0, Math.PI * 2); c.stroke();
        });
      });
      c.restore();
    });
  }
  function crowdTexture() {
    return R.makeCanvas(1024, 512, (c, W, H) => {
      c.fillStyle = '#1a1d26';
      c.fillRect(0, 0, W, H);
      const cols = ['#c62828', '#1565c0', '#f9a825', '#ffffff', '#2e7d32', '#6a1b9a', '#212121', '#ef6c00', '#90caf9', '#d32f2f'];
      const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
      for (let row = 0; row < 32; row++) {
        const y = row * 16 + 4;
        c.fillStyle = row % 2 ? '#262a36' : '#20232d';
        c.fillRect(0, y + 8, W, 6);
        for (let x = 2; x < W; x += 9 + Math.random() * 3) {
          if (Math.random() < 0.08) continue;
          c.fillStyle = cols[(Math.random() * cols.length) | 0];
          c.fillRect(x, y + 5, 7, 8);
          c.fillStyle = skins[(Math.random() * skins.length) | 0];
          c.beginPath(); c.arc(x + 3.5, y + 3, 2.6, 0, Math.PI * 2); c.fill();
        }
      }
    });
  }
  function adTexture() {
    return R.makeCanvas(1024, 64, (c, W, H) => {
      const segs = [
        ['#111', '#ffcc00', 'TNTGAMES.FUN'],
        ['#0d47a1', '#fff', 'GOLAZO FC'],
        ['#b71c1c', '#fff', 'PLAY FREE AT TNTGAMES.FUN'],
        ['#1b5e20', '#fff', 'GOLAZO FC'],
      ];
      const w = W / segs.length;
      segs.forEach(([bg, fg, t], i) => {
        c.fillStyle = bg; c.fillRect(i * w, 0, w, H);
        c.fillStyle = fg; c.font = 'bold 34px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(t, i * w + w / 2, H / 2 + 2, w - 16);
      });
    });
  }
  function netTexture() {
    return R.makeCanvas(128, 128, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.lineWidth = 2;
      for (let i = 0; i <= W; i += 16) {
        c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke();
        c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke();
      }
    });
  }
  function radialTexture(inner, outer) {
    return R.makeCanvas(128, 128, (c, W) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, inner); g.addColorStop(1, outer);
      c.fillStyle = g; c.fillRect(0, 0, W, W);
    });
  }
  function ringTexture() {
    return R.makeCanvas(128, 128, (c) => {
      c.clearRect(0, 0, 128, 128);
      c.strokeStyle = '#fff'; c.lineWidth = 10;
      c.beginPath(); c.arc(64, 64, 50, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(64, 2); c.lineTo(52, 20); c.lineTo(76, 20); c.closePath(); c.fill();
    });
  }
  function ballTexture() {
    return R.makeCanvas(256, 128, (c, W, H) => {
      c.fillStyle = '#f5f5f5'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#1b1b1b';
      const pts = [[32, 30], [96, 70], [160, 30], [224, 70], [64, 100], [192, 100], [128, 110], [0, 75], [256, 75]];
      pts.forEach(([x, y]) => {
        c.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          c.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
        }
        c.fill();
      });
      c.fillStyle = '#e53935'; c.fillRect(0, 60, W, 5);
    });
  }
  function numberAtlas() {
    return R.makeCanvas(512, 512, (c) => {
      c.clearRect(0, 0, 512, 512);
      c.font = 'bold 40px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let n = 0; n < 100; n++) {
        const x = (n % 10) * 51.2 + 25.6, y = Math.floor(n / 10) * 51.2 + 27;
        c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.strokeText(String(n), x, y);
        c.fillStyle = '#fff'; c.fillText(String(n), x, y);
      }
    });
  }
  function shirtTexture(kit) {
    return R.makeCanvas(64, 64, (c) => {
      c.fillStyle = kit.shirt; c.fillRect(0, 0, 64, 64);
      c.fillStyle = kit.trim || kit.shorts;
      const p = kit.pattern || 'plain';
      if (p === 'stripes') for (let x = 0; x < 64; x += 16) c.fillRect(x + 8, 0, 8, 64);
      else if (p === 'hoops') for (let y = 0; y < 64; y += 16) c.fillRect(0, y + 8, 64, 8);
      else if (p === 'sash') { c.beginPath(); c.moveTo(0, 0); c.lineTo(18, 0); c.lineTo(64, 46); c.lineTo(64, 64); c.lineTo(46, 64); c.lineTo(0, 18); c.fill(); }
      else if (p === 'halves') c.fillRect(32, 0, 32, 64);
      else if (p === 'band') c.fillRect(0, 22, 64, 18);
      else if (p === 'pinstripe') for (let x = 0; x < 64; x += 10) c.fillRect(x, 0, 2, 64);
      else if (p === 'checks') for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x += 8) if (((x + y) / 8) % 2) c.fillRect(x, y, 8, 8);
      // collar / shoulders
      c.fillStyle = kit.trim || kit.shorts; c.fillRect(0, 0, 64, 4);
    });
  }

  S.init = function () {
    meshes.box = R.boxMesh();
    meshes.sphere = R.sphereMesh(16, 12);
    meshes.lowSphere = R.sphereMesh(10, 7);
    meshes.cyl = R.cylMesh(12, true);
    meshes.plane = R.planeMesh();
    meshes.quad = R.quadMesh();
    tex.pitch = R.texture(pitchTexture(), true);
    tex.crowd = R.texture(crowdTexture(), true, true);
    tex.ad = R.texture(adTexture(), true, true);
    tex.net = R.texture(netTexture(), true, true);
    tex.shadow = R.texture(radialTexture('rgba(0,0,0,0.55)', 'rgba(0,0,0,0)'), true);
    tex.glow = R.texture(radialTexture('rgba(255,255,240,1)', 'rgba(255,255,220,0)'), true);
    tex.ring = R.texture(ringTexture(), true);
    tex.ball = R.texture(ballTexture(), true);
    tex.nums = R.texture(numberAtlas(), true);
    S.shirtTex = new Map();
  };
  S.kitTexture = function (kit) {
    const key = JSON.stringify(kit);
    if (!S.shirtTex.has(key)) S.shirtTex.set(key, R.texture(shirtTexture(kit), true));
    return S.shirtTex.get(key);
  };

  const I = m4.create();
  function M4(tx, ty, tz, ry, rx, rz, sx, sy, sz) { return m4.trs(m4.create(), tx, ty, tz, ry, rx, rz, sx, sy, sz); }

  // static stadium matrices built once
  let staticList = null;
  function buildStatic() {
    const L = [];
    const add = (mesh, mat, color, t, opts) => L.push({ mesh, mat, color, t, opts });
    // outer ground
    add(meshes.plane, M4(0, -0.02, 0, 0, 0, 0, 260, 1, 200), [0.13, 0.32, 0.15], null);
    add(meshes.plane, M4(0, 0, 0, 0, 0, 0, 120, 1, 82), [1, 1, 1], tex.pitch);
    // running track ring color
    // stands (sloped quads with crowd)
    const lean = -0.62;
    const stand = (x, z, ry, w, uvw) => {
      add(meshes.quad, M4(x, 1.2, z, ry, lean, 0, w, 36, 1), [1, 1, 1], tex.crowd, { uvs: [uvw, 5], crowd: true });
      // upper wall / roof
      const back = 36 * Math.sin(-lean);
      const top = 1.2 + 36 * Math.cos(lean);
      const bx = x + Math.sin(ry) * -back, bz = z + Math.cos(ry) * -back;
      add(meshes.box, M4(bx, top / 2, bz, ry, 0, 0, w + 4, top + 2, 2), [0.12, 0.13, 0.17], null);
      const rx2 = x + Math.sin(ry) * -(back - 9), rz2 = z + Math.cos(ry) * -(back - 9);
      add(meshes.box, M4(rx2, top + 4, rz2, ry, 0.12, 0, w + 4, 0.8, 22), [0.18, 0.19, 0.23], null);
      // front wall under first row
      add(meshes.box, M4(x, 0.6, z, ry, 0, 0, w, 1.2, 0.6), [0.2, 0.22, 0.28], null);
    };
    stand(0, -46, 0, 150, 7);
    stand(0, 46, Math.PI, 150, 7);
    stand(-66, 0, Math.PI / 2, 98, 5);
    stand(66, 0, -Math.PI / 2, 98, 5);
    // corner fill blocks
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
      add(meshes.box, M4(a * 82, 14, b * 62, Math.atan2(a, b), 0, 0, 30, 28, 30), [0.1, 0.11, 0.15], null);
    });
    // ad boards
    const adH = 0.9;
    add(meshes.box, M4(0, adH / 2, -38.5, 0, 0, 0, 100, adH, 0.15), [1, 1, 1], tex.ad, { uvs: [5, 1] });
    add(meshes.box, M4(0, adH / 2, 38.5, 0, 0, 0, 100, adH, 0.15), [1, 1, 1], tex.ad, { uvs: [5, 1] });
    [-1, 1].forEach((s) => {
      add(meshes.box, M4(s * 58, adH / 2, -18, Math.PI / 2, 0, 0, 30, adH, 0.15), [1, 1, 1], tex.ad, { uvs: [1.5, 1] });
      add(meshes.box, M4(s * 58, adH / 2, 18, Math.PI / 2, 0, 0, 30, adH, 0.15), [1, 1, 1], tex.ad, { uvs: [1.5, 1] });
    });
    // floodlights
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
      const x = a * 78, z = b * 58;
      add(meshes.cyl, M4(x, 0, z, 0, 0, 0, 0.8, 46, 0.8), [0.35, 0.36, 0.4], null);
      add(meshes.box, M4(x, 47, z, Math.atan2(-x, -z), 0.4, 0, 9, 4, 1), [0.9, 0.92, 0.85], null, { unlit: 1 });
    });
    // goals
    [-1, 1].forEach((s) => {
      const gx = s * PL;
      const white = [0.97, 0.97, 0.97];
      add(meshes.cyl, M4(gx, 0, -3.66, 0, 0, 0, 0.06, 2.44, 0.06), white, null);
      add(meshes.cyl, M4(gx, 0, 3.66, 0, 0, 0, 0.06, 2.44, 0.06), white, null);
      add(meshes.box, M4(gx, 2.44, 0, 0, 0, 0, 0.12, 0.12, 7.44), white, null);
      // back frame
      const bx = gx + s * 2.0;
      add(meshes.cyl, M4(bx, 0, -3.66, 0, 0, 0, 0.03, 1.6, 0.03), [0.8, 0.8, 0.8], null);
      add(meshes.cyl, M4(bx, 0, 3.66, 0, 0, 0, 0.03, 1.6, 0.03), [0.8, 0.8, 0.8], null);
      // corner flags
      [-1, 1].forEach((t) => {
        add(meshes.cyl, M4(gx, 0, t * PW, 0, 0, 0, 0.025, 1.5, 0.025), [0.95, 0.95, 0.95], null);
        add(meshes.box, M4(gx, 1.35, t * PW + 0.18, 0, 0, 0, 0.02, 0.28, 0.36), [1, 0.85, 0.1], null);
      });
    });
    staticList = L;
  }
  function drawNets() {
    R.cull(false);
    R.blend(true, false);
    [-1, 1].forEach((s) => {
      const gx = s * PL;
      // back (sloped)
      R.draw(meshes.quad, M4(gx + s * 2.0, 0, 0, Math.PI / 2, 0, 0, 7.32, 1.6, 1), [1, 1, 1, 0.9], tex.net, { uvs: [7, 2] });
      // top slanted from crossbar (2.44) to back (1.6)
      const d = Math.hypot(2, 0.84), ang = Math.atan2(0.84, 2);
      const top = m4.trs(m4.create(), gx + s * 1.0, 2.02, 0, 0, 0, -s * ang, d, 1, 7.32);
      R.draw(meshes.plane, top, [1, 1, 1, 0.9], tex.net, { uvs: [2, 7] });
      // sides
      [-1, 1].forEach((t) => {
        const side = m4.trs(m4.create(), gx + s * 1.0, 0, t * 3.66, 0, 0, 0, 2.0, 2.44, 1);
        R.draw(meshes.quad, side, [1, 1, 1, 0.9], tex.net, { uvs: [2, 2.5] });
      });
    });
    R.blend(false);
    R.cull(true);
  }

  // ---------- players ----------
  const skinCols = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0673a'].map(hexToRgb);
  const hairCols = ['#1b1b1b', '#3b2414', '#6b4423', '#c9a15b', '#2a1a10', '#111111', '#8a5a2b'].map(hexToRgb);
  S.skinCols = skinCols; S.hairCols = hairCols;

  function drawPlayer(p, kit, kitTex, alpha) {
    sp = 0;
    const a = p.anim;
    const spd = Math.min(1, p.speed / 8.5);
    const ph = p.phase;
    let yOff = Math.abs(Math.sin(ph)) * 0.05 * spd;
    let tiltX = 0.12 * spd, tiltZ = 0, extraYaw = 0;
    let legL = -Math.sin(ph) * 0.95 * spd, legR = Math.sin(ph) * 0.95 * spd;
    let kneeL = Math.max(0, Math.sin(ph + 1.2)) * 1.1 * spd + 0.05, kneeR = Math.max(0, -Math.sin(ph + 1.2)) * 1.1 * spd + 0.05;
    let armL = Math.sin(ph) * 0.8 * spd, armR = -Math.sin(ph) * 0.8 * spd;
    let armLz = 0.12, armRz = -0.12, elbow = 0.3 + 0.9 * spd;
    if (p.jockey) { tiltX = -0.05; kneeL = kneeR = 0.45; legL -= 0.25; legR -= 0.25; yOff -= 0.08; armLz = 0.45; armRz = -0.45; }
    if (a) {
      const t = M.clamp(a.t / a.dur, 0, 1);
      switch (a.type) {
        case 'kick': {
          const k = t < 0.35 ? M.lerp(0, 0.9, t / 0.35) : M.lerp(0.9, -1.4, Math.min(1, (t - 0.35) / 0.4));
          legR = k; kneeR = t < 0.35 ? 0.9 * (t / 0.35) : 0.9 * (1 - Math.min(1, (t - 0.35) / 0.4));
          legL = 0.1; kneeL = 0.15; armLz = 0.7; armRz = -0.5; tiltX = t > 0.35 ? -0.15 : 0.1;
          break;
        }
        case 'slide': {
          yOff = -0.62; tiltX = -1.05; legL = -1.15; legR = -1.45; kneeL = 0.5; kneeR = 0.05; armL = 0.6; armR = 0.6; armLz = 0.6; armRz = -0.6;
          break;
        }
        case 'tackle': {
          legR = -0.9 * Math.sin(t * Math.PI); kneeR = 0.1; tiltX = 0.2; armLz = 0.5; armRz = -0.5;
          break;
        }
        case 'dive': {
          const e = Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5);
          tiltZ = (a.side || 1) * 1.35 * e;
          yOff = Math.sin(Math.min(1, t * 1.3) * Math.PI) * (a.h || 0.5);
          armL = -2.6; armR = -2.6; armLz = 0.2; armRz = -0.2; legL = 0.1; legR = -0.2; kneeL = 0.3; kneeR = 0.4;
          if (t > 0.7) yOff = Math.max(yOff, 0);
          break;
        }
        case 'jump': case 'header': {
          yOff = Math.sin(t * Math.PI) * (a.h || 0.45); armL = -0.6; armR = -0.6; armLz = 0.6; armRz = -0.6; kneeL = kneeR = 0.5; tiltX = a.type === 'header' ? 0.3 - 0.6 * t : 0;
          break;
        }
        case 'fall': {
          const e = Math.min(1, t * 4), g = t > 0.75 ? (t - 0.75) / 0.25 : 0;
          tiltX = M.lerp(-1.45 * e, 0, g); yOff = M.lerp(-0.75 * e, 0, g); legL = -0.3; legR = -0.6; armLz = 1.0; armRz = -1.0;
          break;
        }
        case 'throw': {
          armL = -2.8 + t * 1.6; armR = armL; armLz = 0.25; armRz = -0.25; elbow = 1.2 * (1 - t); tiltX = -0.15 + 0.35 * t;
          break;
        }
        case 'hold': { armL = -1.2; armR = -1.2; elbow = 1.2; armLz = 0.25; armRz = -0.25; break; }
        case 'celebrate': {
          const st = a.style || 0;
          if (st === 0) { // knee slide
            yOff = -0.45; tiltX = -0.4; legL = 0.2; legR = 0.2; kneeL = 2.2; kneeR = 2.2; armL = -2.8; armR = -2.8; armLz = 0.5; armRz = -0.5;
          } else if (st === 1) { // airplane
            armLz = 1.5; armRz = -1.5; armL = 0; armR = 0; elbow = 0; tiltZ = Math.sin(a.t * 3) * 0.35;
          } else if (st === 2) { // jump fist pump
            yOff = Math.abs(Math.sin(a.t * 5)) * 0.5; armR = -3.0; armL = 0.2; armRz = -0.2; elbow = 0.2;
          } else if (st === 3) { // flip
            const f = Math.min(1, a.t / 0.9);
            yOff = Math.sin(f * Math.PI) * 1.4; tiltX = -f * Math.PI * 2; kneeL = kneeR = 1.4; armL = armR = -1.5;
          } else { // arms up
            armL = -2.9; armR = -2.9; armLz = 0.3; armRz = -0.3; elbow = 0;
          }
          break;
        }
        case 'skill': {
          extraYaw = (a.spin || 0) * Math.sin(t * Math.PI);
          legR = -0.6 * Math.sin(t * Math.PI * 2); kneeR = 0.6; armLz = 0.6; armRz = -0.6;
          break;
        }
      }
    }
    const scale = p.height || 1;
    const root = child(I, p.x, Math.max(0, (p.y || 0)) + yOff * scale, p.z, p.face + extraYaw, 0, 0, scale, scale, scale);
    // for big body tilts rotate around hips
    const hips = child(root, 0, 0.92, 0, 0, tiltX, tiltZ);
    const skin = p.skin, hair = p.hair;
    const shirt = kit.shirtRgb, shorts = kit.shortsRgb, socks = kit.socksRgb;
    const al = alpha == null ? 1 : alpha;
    const c4 = (c) => (al < 1 ? [c[0], c[1], c[2], al] : c);
    // torso
    const torso = child(hips, 0, 0.36, 0, 0, 0, 0, 0.42, 0.5, 0.24);
    R.draw(meshes.box, torso, c4([1, 1, 1]), kitTex);
    pop();
    // shirt number on back
    const num = p.num | 0;
    const nb = child(hips, 0, 0.27, -0.125, Math.PI, 0, 0, 0.26, 0.26, 1);
    R.blend(true, false);
    R.draw(meshes.quad, nb, kit.numRgb, tex.nums, { uv: [(num % 10) * 0.1, 1 - (Math.floor(num / 10) + 1) * 0.1], uvs: [0.1, 0.1] });
    R.blend(false);
    pop();
    // shorts
    const sh = child(hips, 0, 0.02, 0, 0, 0, 0, 0.38, 0.22, 0.25);
    R.draw(meshes.box, sh, c4(shorts), null);
    pop();
    // head
    const head = child(hips, 0, 0.78, 0.01, 0, 0, 0, 0.125, 0.14, 0.13);
    R.draw(meshes.lowSphere, head, c4(skin), null);
    pop();
    const hr = child(hips, 0, 0.83, -0.015, 0, 0, 0, 0.13, 0.11, 0.135);
    R.draw(meshes.lowSphere, hr, c4(hair), null);
    pop();
    const neck = child(hips, 0, 0.64, 0, 0, 0, 0, 0.1, 0.08, 0.1);
    R.draw(meshes.box, neck, c4(skin), null);
    pop();
    // legs
    const leg = (side, ang, knee) => {
      const hip = child(hips, side * 0.1, -0.04, 0, 0, ang, 0);
      const th = child(hip, 0, -0.21, 0, 0, 0, 0, 0.15, 0.42, 0.16);
      R.draw(meshes.box, th, c4(skin), null); pop();
      const kn = child(hip, 0, -0.42, 0, 0, knee, 0);
      const sk = child(kn, 0, -0.2, 0, 0, 0, 0, 0.13, 0.4, 0.14);
      R.draw(meshes.box, sk, c4(socks), null); pop();
      const boot = child(kn, 0, -0.43, 0.04, 0, 0, 0, 0.12, 0.08, 0.26);
      R.draw(meshes.box, boot, c4(kit.bootRgb || [0.1, 0.1, 0.1]), null); pop();
      pop(2);
    };
    // side +1 = left (local +x is left for a body facing +z)
    leg(1, legL, kneeL);
    leg(-1, legR, kneeR);
    const arm = (side, ang, az) => {
      const sh = child(hips, side * 0.27, 0.56, 0, 0, ang, side > 0 ? az : az);
      const ua = child(sh, 0, -0.15, 0, 0, 0, 0, 0.11, 0.3, 0.11);
      R.draw(meshes.box, ua, c4(shirt), null); pop();
      const el = child(sh, 0, -0.3, 0, 0, -elbow, 0);
      const fa = child(el, 0, -0.14, 0, 0, 0, 0, 0.09, 0.28, 0.09);
      R.draw(meshes.box, fa, c4(p.gloves ? kit.gloveRgb : skin), null); pop();
      pop(2);
    };
    arm(1, armL, armLz);
    arm(-1, armR, armRz);
    pop(2);
  }

  S.drawShadow = function (x, z, size, alpha = 1) {
    const mt = m4.trs(m4.create(), x, 0.03, z, 0, 0, 0, size, 1, size);
    R.draw(meshes.plane, mt, [1, 1, 1, alpha], tex.shadow);
  };

  // ---------- world draw ----------
  S.drawWorld = function (W) {
    if (!staticList) buildStatic();
    R.beginFrame();
    R.clear(0.04, 0.06, 0.11);
    // sky glow
    for (const o of staticList) {
      let opts = o.opts;
      if (opts && opts.crowd) opts = { uvs: opts.uvs, uv: [0, W.crowdBounce || 0] };
      R.draw(o.mesh, o.mat, o.color, o.t, opts);
    }
    // shadows
    R.blend(true, false);
    for (const p of W.players) if (!p.off) S.drawShadow(p.x, p.z, 1.3, p.ghost ? 0.4 : 1);
    if (W.ball) S.drawShadow(W.ball.x, W.ball.z, 0.45 + Math.min(1.5, W.ball.y * 0.12), Math.max(0.25, 1 - W.ball.y * 0.06));
    // markers
    if (W.markers) for (const mk of W.markers) {
      const mt = m4.trs(m4.create(), mk.x, 0.04, mk.z, mk.rot || 0, 0, 0, mk.size || 1.6, 1, mk.size || 1.6);
      R.draw(meshes.plane, mt, mk.color, mk.tex === 'glow' ? tex.glow : tex.ring);
    }
    R.blend(false);
    // players
    for (const p of W.players) {
      if (p.off) continue;
      const kit = W.kits[p.team][p.gk ? 'gk' : 'out'];
      drawPlayer(p, kit, kit.tex, p.ghost ? 0.5 : 1);
    }
    // ball
    if (W.ball) {
      const b = W.ball;
      const mt = m4.trs(m4.create(), b.x, b.y, b.z, 0, b.rollX || 0, b.rollZ || 0, 0.11, 0.11, 0.11);
      R.draw(meshes.sphere, mt, [1, 1, 1], tex.ball);
    }
    if (W.extra) W.extra(R, meshes, tex);
    drawNets();
    // floodlight glow sprites (billboards toward camera)
    R.blend(true, false);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
      const x = a * 78, z = b * 58;
      const yaw = Math.atan2(R.cam.x - x, R.cam.z - z);
      R.draw(meshes.quad, m4.trs(m4.create(), x, 41, z, yaw, 0, 0, 14, 12, 1), [1, 1, 0.95, 0.55], tex.glow, { unlit: 1 });
    });
    R.blend(false);
  };

  S.meshes = meshes;
  S.tex = tex;
  S.prepareKit = function (kit, isGK) {
    const k = Object.assign({}, kit);
    k.shirtRgb = hexToRgb(k.shirt); k.shortsRgb = hexToRgb(k.shorts); k.socksRgb = hexToRgb(k.socks);
    const lum = k.shirtRgb[0] * 0.3 + k.shirtRgb[1] * 0.59 + k.shirtRgb[2] * 0.11;
    k.numRgb = lum > 0.62 ? [0.1, 0.1, 0.12] : [1, 1, 1];
    k.bootRgb = isGK ? [0.95, 0.4, 0.1] : hexToRgb(['#111111', '#f5f5f5', '#ff5722', '#00bcd4', '#ffeb3b'][Math.floor(Math.random() * 5)]);
    k.gloveRgb = [0.95, 0.95, 0.3];
    k.tex = S.kitTexture({ shirt: k.shirt, shorts: k.shorts, trim: k.trim, pattern: k.pattern });
    return k;
  };
})(window.GF);
