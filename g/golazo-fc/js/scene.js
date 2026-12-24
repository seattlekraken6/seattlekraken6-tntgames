/* Golazo FC — stadium, players and ball drawing */
(function (GF) {
  const { R, m4, M } = GF;
  const S = {};
  GF.S = S;
  const PL = 52.5, PW = 34; // half length / half width
  S.PL = PL; S.PW = PW;
  let meshes = {}, tex = {};
  const stack = [];
  for (let i = 0; i < 32; i++) stack.push(m4.create());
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
  const rnd = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; };

  // ---------- textures ----------
  function pitchTexture() {
    return R.makeCanvas(2048, 2048, (c, W, H) => {
      const sx = W / 120, sz = H / 82;
      const r = rnd(7);
      c.fillStyle = '#2b7330';
      c.fillRect(0, 0, W, H);
      // wide mowing stripes across the pitch and a faint cross-cut
      for (let i = 0; i < 22; i++) {
        c.fillStyle = i % 2 ? '#34853a' : '#2b7330';
        c.fillRect((i * (120 / 22)) * sx, 0, (120 / 22) * sx + 1, H);
      }
      for (let j = 0; j < 12; j++) {
        c.fillStyle = j % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.03)';
        c.fillRect(0, j * (82 / 12) * sz, W, (82 / 12) * sz + 1);
      }
      // worn goalmouths and centre
      const wear = (x, z, rx, rz, a) => {
        const g = c.createRadialGradient(x * sx, z * sz, 0, x * sx, z * sz, rx * sx);
        g.addColorStop(0, `rgba(120,110,60,${a})`); g.addColorStop(1, 'rgba(120,110,60,0)');
        c.save(); c.scale(1, rz / rx); c.fillStyle = g; c.beginPath(); c.arc(x * sx, z * sz * rx / rz, rx * sx, 0, Math.PI * 2); c.fill(); c.restore();
      };
      wear(60 - 50, 41, 6, 5, 0.18); wear(60 + 50, 41, 6, 5, 0.18); wear(60, 41, 9, 6, 0.06);
      // grass noise, fine and coarse
      const img = c.getImageData(0, 0, W, H), d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const n = (r() - 0.5) * 16;
        d[i] += n * 0.7; d[i + 1] += n * 1.1; d[i + 2] += n * 0.5;
      }
      c.putImageData(img, 0, 0);
      for (let i = 0; i < 9000; i++) {
        c.fillStyle = r() < 0.5 ? 'rgba(20,60,20,0.08)' : 'rgba(150,200,110,0.05)';
        c.fillRect(r() * W, r() * H, 2 + r() * 10, 1 + r() * 3);
      }
      c.save();
      c.scale(sx, sz);
      c.translate(60, 41);
      c.strokeStyle = 'rgba(250,250,245,0.96)';
      c.lineWidth = 0.12;
      c.strokeRect(-PL, -PW, PL * 2, PW * 2);
      c.beginPath(); c.moveTo(0, -PW); c.lineTo(0, PW); c.stroke();
      c.beginPath(); c.arc(0, 0, 9.15, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(250,250,245,0.96)';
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
          c.beginPath(); c.arc(gx, t * PW, 1, s > 0 ? (t > 0 ? Math.PI : Math.PI / 2) : (t > 0 ? -Math.PI / 2 : 0), s > 0 ? (t > 0 ? Math.PI * 1.5 : Math.PI) : (t > 0 ? 0 : Math.PI / 2)); c.stroke();
        });
      });
      c.restore();
    });
  }
  function surroundTexture() {
    return R.makeCanvas(256, 256, (c, W, H) => {
      c.fillStyle = '#25702a'; c.fillRect(0, 0, W, H);
      const r = rnd(3);
      for (let i = 0; i < 3000; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.03)'; c.fillRect(r() * W, r() * H, 2, 2); }
    });
  }
  // crowd in the home side's colours (60%), away colours (15%) and neutrals
  function crowdTexture(homeCols, awayCols, seed) {
    return R.makeCanvas(1024, 1024, (c, W, H) => {
      const r = rnd(seed || 11);
      c.fillStyle = '#14161d';
      c.fillRect(0, 0, W, H);
      const neutral = ['#1d2230', '#e8e8e8', '#30343f', '#5b6170', '#202020', '#3a4a6b'];
      const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0673a'];
      const rows = 40, rh = H / rows;
      for (let row = 0; row < rows; row++) {
        const y = row * rh;
        c.fillStyle = row % 2 ? '#1c1f28' : '#181a22';
        c.fillRect(0, y + rh * 0.62, W, rh * 0.38);
        let x = 1 + r() * 4;
        while (x < W) {
          const wpx = 10 + r() * 4;
          if (r() < 0.05) { x += wpx; continue; }
          const q = r();
          const pal = q < 0.6 ? homeCols : q < 0.75 ? awayCols : neutral;
          const col = pal[(r() * pal.length) | 0];
          c.fillStyle = col;
          c.fillRect(x, y + rh * 0.38, wpx - 2.5, rh * 0.5);
          // arms up for some fans
          if (r() < 0.12) { c.fillRect(x - 1, y + rh * 0.05, 2, rh * 0.38); c.fillRect(x + wpx - 4, y + rh * 0.05, 2, rh * 0.38); }
          c.fillStyle = skins[(r() * skins.length) | 0];
          c.beginPath(); c.arc(x + (wpx - 2.5) / 2, y + rh * 0.28, rh * 0.15, 0, Math.PI * 2); c.fill();
          if (r() < 0.07) { c.fillStyle = col; c.fillRect(x - 3, y + rh * 0.42, wpx + 3, 3); } // scarf
          x += wpx;
        }
      }
      // a couple of big flags / banners
      for (let i = 0; i < 6; i++) {
        const fx = r() * W, fy = r() * H * 0.8, fw = 60 + r() * 80, fh = 26 + r() * 20;
        const pal = r() < 0.75 ? homeCols : awayCols;
        c.fillStyle = pal[0]; c.fillRect(fx, fy, fw, fh);
        c.fillStyle = pal[1] || '#fff'; c.fillRect(fx, fy + fh * 0.38, fw, fh * 0.24);
      }
    });
  }
  function ledTexture() {
    return R.makeCanvas(2048, 64, (c, W, H) => {
      const segs = [
        ['#0a0a0a', '#ffcc00', 'TNTGAMES.FUN'],
        ['#0d47a1', '#ffffff', 'GOLAZO FC'],
        ['#c62828', '#ffffff', 'PLAY FREE ONLINE'],
        ['#111111', '#19e3b1', 'GLOBAL CUP 2026'],
        ['#1b5e20', '#ffffff', 'GOLAZO FC'],
        ['#ffcc00', '#111111', 'TNTGAMES.FUN'],
        ['#4a148c', '#ffffff', 'FAIR PLAY'],
        ['#0b2a4a', '#c8ff2e', 'GOLAZO FC'],
      ];
      const w = W / segs.length;
      segs.forEach(([bg, fg, t], i) => {
        const g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, bg); g.addColorStop(1, shade(bg, -0.35));
        c.fillStyle = g; c.fillRect(i * w, 0, w, H);
        c.fillStyle = fg; c.font = 'italic 900 40px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(t, i * w + w / 2, H / 2 + 2, w - 24);
      });
      // LED pixel grid
      c.fillStyle = 'rgba(0,0,0,0.22)';
      for (let x = 0; x < W; x += 4) c.fillRect(x, 0, 1, H);
      for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);
    });
  }
  function shade(hex, k) {
    const [r, g, b] = hexToRgb(hex).map((v) => Math.max(0, Math.min(1, v + k * (k < 0 ? v : 1 - v))));
    return `rgb(${(r * 255) | 0},${(g * 255) | 0},${(b * 255) | 0})`;
  }
  function concreteTexture() {
    return R.makeCanvas(128, 128, (c, W, H) => {
      c.fillStyle = '#2a2e38'; c.fillRect(0, 0, W, H);
      const r = rnd(5);
      for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.04})`; c.fillRect(r() * W, r() * H, 2, 2); }
      c.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < H; y += 32) c.fillRect(0, y, W, 2);
    });
  }
  function roofLightTexture() {
    return R.makeCanvas(256, 32, (c, W, H) => {
      c.fillStyle = '#1a1c22'; c.fillRect(0, 0, W, H);
      for (let x = 6; x < W; x += 16) {
        const g = c.createRadialGradient(x + 4, H / 2, 0, x + 4, H / 2, 9);
        g.addColorStop(0, 'rgba(255,255,245,1)'); g.addColorStop(0.5, 'rgba(255,250,225,0.8)'); g.addColorStop(1, 'rgba(255,250,225,0)');
        c.fillStyle = g; c.fillRect(x - 6, 0, 20, H);
      }
    });
  }
  function netTexture() {
    return R.makeCanvas(128, 128, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,255,255,0.9)';
      c.lineWidth = 1.6;
      // hexagonal-ish net
      for (let y = 0; y <= H; y += 12) {
        for (let x = 0; x <= W; x += 14) {
          const o = (y / 12) % 2 ? 7 : 0;
          c.beginPath(); c.moveTo(x + o, y); c.lineTo(x + o + 7, y + 6); c.lineTo(x + o + 14, y); c.stroke();
          c.beginPath(); c.moveTo(x + o + 7, y + 6); c.lineTo(x + o + 7, y + 12); c.stroke();
        }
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
      c.strokeStyle = '#fff'; c.lineWidth = 9;
      c.beginPath(); c.arc(64, 64, 48, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(64, 0); c.lineTo(50, 22); c.lineTo(78, 22); c.closePath(); c.fill();
    });
  }
  function ballTexture() {
    return R.makeCanvas(512, 256, (c, W, H) => {
      c.fillStyle = '#f7f7f7'; c.fillRect(0, 0, W, H);
      // modern panel ball: swooshes + accents
      const cols = ['#e53935', '#1e88e5', '#111111'];
      for (let i = 0; i < 6; i++) {
        const x = i * (W / 6) + 20;
        c.fillStyle = cols[i % 3];
        c.beginPath(); c.moveTo(x, 40); c.quadraticCurveTo(x + 60, 100, x + 20, 200); c.lineTo(x + 34, 200); c.quadraticCurveTo(x + 76, 100, x + 14, 40); c.fill();
        c.fillStyle = '#222';
        c.beginPath(); c.arc(x + 40, 128, 9, 0, Math.PI * 2); c.fill();
      }
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2;
      for (let x = 0; x < W; x += W / 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
    });
  }
  function shirtTexture(kit) {
    return R.makeCanvas(128, 128, (c) => {
      c.fillStyle = kit.shirt; c.fillRect(0, 0, 128, 128);
      c.fillStyle = kit.trim || kit.shorts;
      const p = kit.pattern || 'plain';
      // u wraps around the body (0 = front centre), v runs top (canvas y=0) to waist
      if (p === 'stripes') for (let x = 0; x < 128; x += 16) c.fillRect(x + 4, 0, 8, 128);
      else if (p === 'hoops') for (let y = 8; y < 120; y += 22) c.fillRect(0, y + 8, 128, 11);
      else if (p === 'sash') { c.beginPath(); c.moveTo(108, 0); c.lineTo(128, 0); c.lineTo(128, 10); c.lineTo(20, 128); c.lineTo(0, 128); c.lineTo(0, 118); c.fill(); }
      else if (p === 'halves') c.fillRect(64, 0, 64, 128);
      else if (p === 'band') c.fillRect(0, 34, 128, 26);
      else if (p === 'pinstripe') for (let x = 0; x < 128; x += 10) c.fillRect(x, 0, 2, 128);
      else if (p === 'checks') for (let y = 0; y < 128; y += 14) for (let x = 0; x < 128; x += 8) if (((x / 8) + (y / 14)) % 2 < 1) c.fillRect(x, y, 8, 14);
      // collar and side panels
      c.fillStyle = kit.trim || kit.shorts;
      c.fillRect(0, 0, 128, 6);
      c.fillRect(30, 6, 4, 70); c.fillRect(94, 6, 4, 70);
      // fabric shading
      const g = c.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
      // small crest + sponsor block on the chest (front = u near 0/1)
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.fillRect(5, 24, 6, 8);
      c.fillStyle = kit.trim || kit.shorts; c.globalAlpha = 0.8;
      c.fillRect(0, 44, 9, 10); c.fillRect(119, 44, 9, 10);
      c.globalAlpha = 1;
    });
  }
  // name + number for the back of the shirt
  const nameTexCache = new Map();
  function nameTexture(name, num, col, outline) {
    const key = name + '|' + num + '|' + col + '|' + outline;
    if (nameTexCache.has(key)) return nameTexCache.get(key);
    const cv = R.makeCanvas(256, 256, (c) => {
      c.clearRect(0, 0, 256, 256);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '800 34px "Barlow Condensed", Arial Narrow, Arial, sans-serif';
      c.lineWidth = 5; c.strokeStyle = outline;
      const nm = String(name || '').toUpperCase().slice(0, 14);
      c.strokeText(nm, 128, 30, 240); c.fillStyle = col; c.fillText(nm, 128, 30, 240);
      c.font = '800 168px "Barlow Condensed", Arial Narrow, Arial, sans-serif';
      c.lineWidth = 9; c.strokeText(String(num), 128, 150); c.fillText(String(num), 128, 150);
    });
    const t = R.texture(cv, true);
    nameTexCache.set(key, t);
    if (nameTexCache.size > 160) { const k0 = nameTexCache.keys().next().value; GF.R.gl.deleteTexture(nameTexCache.get(k0)); nameTexCache.delete(k0); }
    return t;
  }

  // ---------- body meshes (lathe profiles run bottom -> top) ----------
  const capE = (t, e) => Math.sin((Math.min(t, e) / e) * Math.PI / 2);
  function limbProfile(bot, top, bulge, bulgeAt) {
    return (t) => {
      let r = M.lerp(bot, top, t) + bulge * Math.exp(-Math.pow((t - bulgeAt) / 0.22, 2));
      r *= capE(t, 0.1) * capE(1 - t, 0.1);
      return [Math.max(0.001, r), t];
    };
  }
  function torsoProfile(t) {
    // waist -> chest -> shoulders -> neck
    const k = [[0, 0.78], [0.08, 0.86], [0.3, 0.84], [0.55, 0.95], [0.75, 1.0], [0.88, 0.92], [0.95, 0.6], [1, 0.3]];
    let r = k[k.length - 1][1];
    for (let i = 0; i < k.length - 1; i++) if (t <= k[i + 1][0]) { const u = (t - k[i][0]) / (k[i + 1][0] - k[i][0]); r = M.lerp(k[i][1], k[i + 1][1], u * u * (3 - 2 * u)); break; }
    return [r * capE(t, 0.04), t];
  }
  function shortsProfile(t) {
    const r = M.lerp(1.0, 0.92, t) * capE(1 - t, 0.12) * (0.94 + 0.06 * capE(t, 0.2));
    return [Math.max(0.001, r), t];
  }
  const hemi = (t) => [Math.max(0.001, Math.cos(t * Math.PI / 2)), Math.sin(t * Math.PI / 2)];
  const bootProfile = (t) => [Math.max(0.001, Math.sin(Math.max(0.02, t) * Math.PI) * (t < 0.5 ? 0.85 + 0.3 * t : 1)), t];

  S.init = function () {
    GF.Body.init();
    meshes.box = R.boxMesh();
    meshes.sphere = R.sphereMesh(20, 14);
    meshes.lowSphere = R.sphereMesh(12, 8);
    meshes.cyl = R.cylMesh(12, true);
    meshes.plane = R.planeMesh();
    meshes.quad = R.quadMesh();
    meshes.thigh = R.latheMesh(limbProfile(0.72, 1.0, 0.06, 0.65), 14, 10);
    meshes.shin = R.latheMesh(limbProfile(0.55, 0.8, 0.22, 0.68), 14, 10);
    meshes.uarm = R.latheMesh(limbProfile(0.8, 1.0, 0.08, 0.6), 12, 8);
    meshes.farm = R.latheMesh(limbProfile(0.7, 0.95, 0.06, 0.7), 12, 8);
    meshes.sleeve = R.latheMesh((t) => [M.lerp(1.08, 1.0, t) * capE(1 - t, 0.25), t], 12, 6);
    meshes.torso = R.latheMesh(torsoProfile, 20, 16);
    meshes.shorts = R.latheMesh(shortsProfile, 18, 8);
    meshes.hemi = R.latheMesh(hemi, 16, 8);
    meshes.boot = R.latheMesh(bootProfile, 12, 10);
    meshes.neck = R.latheMesh(limbProfile(1, 0.9, 0, 0.5), 10, 4);
    tex.pitch = R.texture(pitchTexture(), true);
    tex.surround = R.texture(surroundTexture(), true, true);
    tex.crowd = R.texture(crowdTexture(['#c62828', '#ffffff'], ['#1565c0', '#ffffff'], 11), true, true);
    tex.led = R.texture(ledTexture(), true, true);
    tex.concrete = R.texture(concreteTexture(), true, true);
    tex.roofLight = R.texture(roofLightTexture(), true, true);
    tex.net = R.texture(netTexture(), true, true);
    tex.shadow = R.texture(radialTexture('rgba(0,0,0,0.5)', 'rgba(0,0,0,0)'), true);
    tex.glow = R.texture(radialTexture('rgba(255,255,240,1)', 'rgba(255,255,220,0)'), true);
    tex.ring = R.texture(ringTexture(), true);
    tex.ball = R.texture(ballTexture(), true);
    S.shirtTex = new Map();
  };
  S.kitTexture = function (kit) {
    const key = JSON.stringify(kit);
    if (!S.shirtTex.has(key)) S.shirtTex.set(key, R.texture(shirtTexture(kit), true));
    return S.shirtTex.get(key);
  };
  let crowdKey = '';
  function setCrowd(kits) {
    const k = kits.map((x) => x.out.shirt + x.out.trim).join('|');
    if (k === crowdKey) return;
    crowdKey = k;
    const cols = (kt) => [kt.out.shirt, kt.out.trim || kt.out.shorts, kt.out.shirt];
    const old = tex.crowd;
    tex.crowd = R.texture(crowdTexture(cols(kits[0]), cols(kits[1]), k.length * 31 + 7), true, true);
    if (old) R.gl.deleteTexture(old);
  }

  const I = m4.create();
  function M4(tx, ty, tz, ry, rx, rz, sx, sy, sz) { return m4.trs(m4.create(), tx, ty, tz, ry, rx, rz, sx, sy, sz); }

  // ---------- static stadium ----------
  let staticList = null, ledList = null, roofLights = null;
  function buildStatic() {
    const L = [], LED = [], RL = [];
    const add = (mesh, mat, color, t, opts) => L.push({ mesh, mat, color, t, opts });
    add(meshes.plane, M4(0, -0.02, 0, 0, 0, 0, 132, 1, 92), [1, 1, 1], tex.surround, { uvs: [16, 12] });
    add(meshes.plane, M4(0, 0, 0, 0, 0, 0, 120, 1, 82), [1, 1, 1], tex.pitch, { pitch: 1 });
    // concrete apron around the grass
    add(meshes.plane, M4(0, -0.05, 0, 0, 0, 0, 300, 1, 240), [0.16, 0.17, 0.2], null);
    // a sloped tier of seats: from (front distance d0, height h0) to (d1, h1)
    const tier = (side, d0, h0, d1, h1, len, uvw, solid) => {
      // side: 0 far (z-), 1 near (z+), 2 left (x-), 3 right (x+)
      const ry = [0, Math.PI, Math.PI / 2, -Math.PI / 2][side];
      const dx = [0, 0, -1, 1][side], dz = [-1, 1, 0, 0][side];
      const depth = d1 - d0, rise = h1 - h0, slope = Math.hypot(depth, rise), lean = -Math.atan2(depth, rise);
      add(meshes.quad, M4(dx * d0, h0, dz * d0, ry, lean, 0, len, slope, 1), [1, 1, 1], tex.crowd, { uvs: [len / 36, slope / 30], crowd: true });
      if (solid) {
        // front wall of the tier and the back wall
        add(meshes.box, M4(dx * (d0 - 0.3), h0 / 2, dz * (d0 - 0.3), ry, 0, 0, len, h0 + 0.02, 0.6), [1, 1, 1], tex.concrete, { uvs: [len / 8, 1] });
        add(meshes.box, M4(dx * (d1 + 1), (h1 + 3) / 2, dz * (d1 + 1), ry, 0, 0, len + 2, h1 + 3, 2), [0.1, 0.11, 0.14], null);
      }
      return { ry, dx, dz };
    };
    const LEN = [150, 150, 96, 96];
    for (let side = 0; side < 4; side++) {
      const long = side < 2;
      const d0 = long ? 40.5 : 57.5, len = LEN[side];
      const near = side === 1;
      const t1 = tier(side, d0, 1.4, d0 + 16, 11.5, len, long ? 9 : 6, !near);
      // LED ribbon between tiers
      LED.push({ mat: M4(t1.dx * (d0 + 16.1), 11.7, t1.dz * (d0 + 16.1), t1.ry, 0.2, 0, len, 1.7, 1), uvs: [long ? 3 : 2, 1] });
      tier(side, d0 + 17, 13.4, d0 + 34, 30, len + 10, long ? 9 : 6, !near);
      if (!near) {
        // roof slab + front lights
        const rd = d0 + 10, rh = 36;
        add(meshes.box, M4(t1.dx * (rd + 14), rh, t1.dz * (rd + 14), t1.ry, 0, 0, len + 14, 1.4, 30), [0.11, 0.12, 0.15], null);
        add(meshes.box, M4(t1.dx * (rd - 0.6), rh - 1.2, t1.dz * (rd - 0.6), t1.ry, 0, 0, len + 14, 2.2, 1.2), [0.22, 0.23, 0.27], null);
        RL.push({ mat: M4(t1.dx * (rd - 1.25), rh - 2.2, t1.dz * (rd - 1.25), t1.ry, 0, 0, len + 12, 1.6, 1), uvs: [len / 6, 1] });
      }
    }
    // corner fills
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
      if (b > 0) return;
      add(meshes.box, M4(a * 84, 16, b * 66, Math.atan2(a, b), 0, 0, 34, 32, 34), [0.09, 0.1, 0.13], null);
    });
    // pitch-side ad boards (LED)
    const adH = 0.95;
    LED.push({ mat: M4(0, 0, -38.6, 0, 0, 0, 104, adH, 1), uvs: [5, 1] });
    LED.push({ mat: M4(0, 0, 38.6, Math.PI, 0, 0, 104, adH, 1), uvs: [5, 1] });
    [-1, 1].forEach((s) => {
      LED.push({ mat: M4(s * 56.5, 0, -18.5, -s * Math.PI / 2, 0, 0, 30, adH, 1), uvs: [1.5, 1] });
      LED.push({ mat: M4(s * 56.5, 0, 18.5, -s * Math.PI / 2, 0, 0, 30, adH, 1), uvs: [1.5, 1] });
      // board backs
      add(meshes.box, M4(s * 56.65, adH / 2, -18.5, Math.PI / 2, 0, 0, 30, adH, 0.25), [0.08, 0.08, 0.1], null);
      add(meshes.box, M4(s * 56.65, adH / 2, 18.5, Math.PI / 2, 0, 0, 30, adH, 0.25), [0.08, 0.08, 0.1], null);
    });
    add(meshes.box, M4(0, adH / 2, -38.75, 0, 0, 0, 104, adH, 0.25), [0.08, 0.08, 0.1], null);
    // dugouts on the far side, either side of halfway
    [-1, 1].forEach((s) => {
      add(meshes.box, M4(s * 9, 1.1, -39.6, 0, 0, 0, 8, 2.2, 2.2), [0.14, 0.15, 0.2], null, { glassy: 1 });
      add(meshes.box, M4(s * 9, 2.25, -39.2, 0, 0.18, 0, 8.4, 0.1, 3), [0.6, 0.75, 0.9], null);
    });
    // tunnel
    add(meshes.box, M4(0, 1.6, -40.2, 0, 0, 0, 5, 3.2, 1.6), [0.06, 0.06, 0.08], null);
    // floodlight masts at the corners (tall, behind the stands)
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
      const x = a * 86, z = b * 66;
      add(meshes.cyl, M4(x, 0, z, 0, 0, 0, 0.9, 52, 0.9), [0.3, 0.31, 0.35], null);
      add(meshes.box, M4(x, 53, z, Math.atan2(-x, -z), 0.45, 0, 11, 5, 1), [0.95, 0.96, 0.9], null, { unlit: 1 });
    });
    // goals
    [-1, 1].forEach((s) => {
      const gx = s * PL;
      const white = [0.98, 0.98, 0.98];
      add(meshes.cyl, M4(gx, 0, -3.66, 0, 0, 0, 0.06, 2.44, 0.06), white, null, { shiny: 1 });
      add(meshes.cyl, M4(gx, 0, 3.66, 0, 0, 0, 0.06, 2.44, 0.06), white, null, { shiny: 1 });
      add(meshes.cyl, M4(gx, 2.44, -3.72, 0, Math.PI / 2, 0, 0.06, 7.44, 0.06), white, null, { shiny: 1 });
      const bx = gx + s * 2.0;
      add(meshes.cyl, M4(bx, 0, -3.66, 0, 0, 0, 0.03, 1.6, 0.03), [0.8, 0.8, 0.8], null);
      add(meshes.cyl, M4(bx, 0, 3.66, 0, 0, 0, 0.03, 1.6, 0.03), [0.8, 0.8, 0.8], null);
      [-1, 1].forEach((t) => {
        add(meshes.cyl, M4(gx, 0, t * PW, 0, 0, 0, 0.025, 1.5, 0.025), [0.95, 0.95, 0.95], null);
        add(meshes.box, M4(gx, 1.33, t * PW + t * 0.2, 0, 0, 0, 0.02, 0.3, 0.4), [1, 0.82, 0.1], null);
      });
    });
    staticList = L; ledList = LED; roofLights = RL;
  }
  function drawNets() {
    R.cull(false);
    R.blend(true, false);
    [-1, 1].forEach((s) => {
      const gx = s * PL;
      R.draw(meshes.quad, M4(gx + s * 2.0, 0, 0, Math.PI / 2, 0, 0, 7.32, 1.6, 1), [1, 1, 1, 0.75], tex.net, { uvs: [9, 2.2], unlit: 0.4 });
      const d = Math.hypot(2, 0.84), ang = Math.atan2(0.84, 2);
      const top = m4.trs(m4.create(), gx + s * 1.0, 2.02, 0, 0, 0, -s * ang, d, 1, 7.32);
      R.draw(meshes.plane, top, [1, 1, 1, 0.75], tex.net, { uvs: [2.4, 9], unlit: 0.4 });
      [-1, 1].forEach((t) => {
        const side = m4.trs(m4.create(), gx + s * 1.0, 0, t * 3.66, 0, 0, 0, 2.0, 2.44, 1);
        R.draw(meshes.quad, side, [1, 1, 1, 0.75], tex.net, { uvs: [2.4, 3], unlit: 0.4 });
      });
    });
    R.blend(false);
    R.cull(true);
  }

  // ---------- players ----------
  const skinCols = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0673a'].map(hexToRgb);
  const hairCols = ['#1b1b1b', '#3b2414', '#6b4423', '#c9a15b', '#2a1a10', '#111111', '#8a5a2b'].map(hexToRgb);
  S.skinCols = skinCols; S.hairCols = hairCols;

  let shadowMode = false;
  const SHC = [0, 0, 0, 0.34];
  function dp(mesh, mat, color, t, opts) {
    if (shadowMode) R.draw(mesh, mat, SHC, null, { unlit: 1 });
    else R.draw(mesh, mat, color, t, opts);
  }
  // shadow projection onto the grass along the main light
  const shadowM = m4.create();
  function buildShadowMatrix() {
    const L = [0.42, 0.72, 0.32]; // a long, broadcast-style shadow
    m4.identity(shadowM);
    shadowM[4] = -L[0] / L[1]; shadowM[5] = 0; shadowM[6] = -L[2] / L[1];
    shadowM[13] = 0.02;
  }

  function drawPlayer(p, kit, kitTex, alpha, base) {
    sp = 0;
    const a = p.anim;
    const spd = Math.min(1, p.speed / 8.5);
    const ph = p.phase;
    let yOff = Math.abs(Math.sin(ph)) * 0.05 * spd;
    let tiltX = 0.14 * spd, tiltZ = 0, extraYaw = 0, headX = -0.06 * spd;
    let legL = -Math.sin(ph) * 0.95 * spd, legR = Math.sin(ph) * 0.95 * spd;
    let kneeL = Math.max(0, Math.sin(ph + 1.2)) * 1.15 * spd + 0.06, kneeR = Math.max(0, -Math.sin(ph + 1.2)) * 1.15 * spd + 0.06;
    let armL = Math.sin(ph) * 0.8 * spd, armR = -Math.sin(ph) * 0.8 * spd;
    let armLz = 0.1, armRz = -0.1, elbow = 0.25 + 1.0 * spd;
    if (spd < 0.05) { // idle breathing / weight shift
      const tt = (p.phase || 0) * 0.3 + p.x * 0.1;
      armLz = 0.14 + Math.sin(tt) * 0.02; armRz = -armLz; kneeL = 0.12; kneeR = 0.08; legL = 0.04; legR = -0.04;
    }
    if (p.jockey) { tiltX = -0.04; kneeL = kneeR = 0.5; legL -= 0.28; legR -= 0.28; yOff -= 0.09; armLz = 0.5; armRz = -0.5; elbow = 0.6; }
    if (a) {
      const t = M.clamp(a.t / a.dur, 0, 1);
      switch (a.type) {
        case 'kick': {
          const k = t < 0.35 ? M.lerp(0, 0.95, t / 0.35) : M.lerp(0.95, -1.45, Math.min(1, (t - 0.35) / 0.4));
          legR = k; kneeR = t < 0.35 ? 1.1 * (t / 0.35) : 1.1 * (1 - Math.min(1, (t - 0.35) / 0.4));
          legL = 0.12; kneeL = 0.2; armLz = 0.8; armRz = -0.55; armL = -0.3; tiltX = t > 0.35 ? -0.18 : 0.12; tiltZ = -0.08;
          break;
        }
        case 'slide': {
          yOff = -0.62; tiltX = -1.05; legL = -1.15; legR = -1.45; kneeL = 0.5; kneeR = 0.05; armL = 0.6; armR = 0.6; armLz = 0.6; armRz = -0.6;
          break;
        }
        case 'tackle': {
          legR = -0.95 * Math.sin(t * Math.PI); kneeR = 0.1; tiltX = 0.22; armLz = 0.5; armRz = -0.5;
          break;
        }
        case 'dive': {
          const e = Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5);
          tiltZ = (a.side || 1) * 1.35 * e;
          yOff = Math.sin(Math.min(1, t * 1.3) * Math.PI) * (a.h || 0.5);
          armL = -2.7; armR = -2.7; armLz = 0.2; armRz = -0.2; legL = 0.1; legR = -0.2; kneeL = 0.3; kneeR = 0.4; elbow = 0.1;
          if (t > 0.7) yOff = Math.max(yOff, 0);
          break;
        }
        case 'jump': case 'header': {
          yOff = Math.sin(t * Math.PI) * (a.h || 0.45); armL = -0.6; armR = -0.6; armLz = 0.6; armRz = -0.6; kneeL = kneeR = 0.6; tiltX = a.type === 'header' ? 0.3 - 0.6 * t : 0;
          headX = a.type === 'header' ? 0.4 - 0.8 * t : 0;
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
            yOff = -0.45; tiltX = -0.45; legL = 0.2; legR = 0.2; kneeL = 2.2; kneeR = 2.2; armL = -2.8; armR = -2.8; armLz = 0.55; armRz = -0.55; headX = -0.5;
          } else if (st === 1) { // airplane
            armLz = 1.5; armRz = -1.5; armL = 0; armR = 0; elbow = 0; tiltZ = Math.sin(a.t * 3) * 0.35;
          } else if (st === 2) { // jump fist pump
            yOff = Math.abs(Math.sin(a.t * 5)) * 0.5; armR = -3.0; armL = 0.2; armRz = -0.2; elbow = 0.2;
          } else if (st === 3) { // flip
            const f = Math.min(1, a.t / 0.9);
            yOff = Math.sin(f * Math.PI) * 1.4; tiltX = -f * Math.PI * 2; kneeL = kneeR = 1.4; armL = armR = -1.5;
          } else { // arms out, chest to the crowd
            armL = -2.9; armR = -2.9; armLz = 0.35; armRz = -0.35; elbow = 0; headX = -0.35; tiltX = -0.2;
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
    const look = p.look || {};
    const root = child(base || I, p.x, Math.max(0, (p.y || 0)) + yOff * scale, p.z, p.face + extraYaw, 0, 0, scale, scale, scale);
    const hips = child(root, 0, 0.99, 0, 0, tiltX, tiltZ);
    const skin = p.skin, hair = p.hair;
    const shirt = kit.shirtRgb, shorts = kit.shortsRgb, socks = kit.socksRgb;
    const al = alpha == null ? 1 : alpha;
    const c4 = (c) => (al < 1 ? [c[0], c[1], c[2], al] : c);
    if (!shadowMode) R.setMat(0.12, 0.35);
    // torso (kit texture wraps around it)
    const torso = child(hips, 0, -0.02, 0, 0, 0, 0, 0.225, 0.62, 0.135);
    dp(meshes.torso, torso, c4([1, 1, 1]), kitTex);
    pop();
    // name + number on the back
    if (!shadowMode && al >= 1 && look.name != null) {
      const nb = child(hips, 0, 0.17, -0.142, Math.PI, 0.06, 0, 0.3, 0.3, 1);
      R.blend(true, false);
      R.draw(meshes.quad, nb, [1, 1, 1], nameTexture(look.name, p.num | 0, kit.numCss, kit.numOutline), { unlit: 0.25 });
      R.blend(false);
      pop();
    }
    // shorts
    const sh = child(hips, 0, -0.2, 0, 0, 0, 0, 0.2, 0.24, 0.14);
    dp(meshes.shorts, sh, c4(shorts), null);
    pop();
    // neck + head
    const neck = child(hips, 0, 0.53, 0, 0, 0, 0, 0.055, 0.1, 0.055);
    dp(meshes.neck, neck, c4(skin), null); pop();
    const headJ = child(hips, 0, 0.62, 0.005, 0, headX, 0);
    const head = child(headJ, 0, 0.1, 0.005, 0, 0, 0, 0.098, 0.122, 0.112);
    dp(meshes.sphere, head, c4(skin), null); pop();
    if (!shadowMode && !S.low) {
      // nose and ears for a bit of form
      const nose = child(headJ, 0, 0.085, 0.112, 0, 0.3, 0, 0.018, 0.03, 0.022); R.draw(meshes.lowSphere, nose, c4(skin), null); pop();
      [1, -1].forEach((s) => { const ear = child(headJ, s * 0.096, 0.1, -0.005, 0, 0, 0, 0.014, 0.03, 0.022); R.draw(meshes.lowSphere, ear, c4(skin), null); pop(); });
      if (look.beard) { const bd = child(headJ, 0, 0.055, 0.04, 0, 0.2, 0, 0.088, 0.06, 0.082); R.draw(meshes.sphere, bd, c4(hair), null); pop(); }
    }
    const hs = look.hs || 0;
    if (hs === 0 || hs === 3 || hs === 5 || hs === 6) { // short / long / bun / quiff
      const cap = child(headJ, 0, 0.115, -0.006, 0, -0.12, 0, 0.104, 0.1, 0.12);
      dp(meshes.hemi, cap, c4(hair), null); pop();
      if (hs === 3) { const back = child(headJ, 0, 0.06, -0.07, 0, 0.25, 0, 0.1, 0.12, 0.06); dp(meshes.sphere, back, c4(hair), null); pop(); }
      if (hs === 5) { const bun = child(headJ, 0, 0.215, -0.07, 0, 0, 0, 0.042, 0.04, 0.042); dp(meshes.sphere, bun, c4(hair), null); pop(); }
      if (hs === 6) { const q = child(headJ, 0, 0.19, 0.04, 0, 0.3, 0, 0.07, 0.045, 0.07); dp(meshes.sphere, q, c4(hair), null); pop(); }
    } else if (hs === 1) { // buzz cut
      const cap = child(headJ, 0, 0.12, -0.004, 0, -0.1, 0, 0.1, 0.09, 0.115);
      dp(meshes.hemi, cap, c4([hair[0] * 0.6 + skin[0] * 0.4, hair[1] * 0.6 + skin[1] * 0.4, hair[2] * 0.6 + skin[2] * 0.4]), null); pop();
    } else if (hs === 2) { // big curly hair
      const fro = child(headJ, 0, 0.15, -0.015, 0, 0, 0, 0.13, 0.12, 0.14);
      dp(meshes.sphere, fro, c4(hair), null); pop();
    } // hs 4 = shaved
    // legs
    const leg = (side, ang, knee) => {
      const hip = child(hips, side * 0.1, -0.1, 0, 0, ang, 0);
      const th = child(hip, 0, -0.44, 0, 0, 0, 0, 0.09, 0.44, 0.098);
      dp(meshes.thigh, th, c4(skin), null); pop();
      const sl = child(hip, 0, -0.2, 0, 0, 0, 0, 0.104, 0.24, 0.11);
      dp(meshes.sleeve, sl, c4(shorts), null); pop();
      const kn = child(hip, 0, -0.42, 0, 0, knee, 0);
      if (!shadowMode) { const kc = child(kn, 0, 0, 0, 0, 0, 0, 0.062, 0.07, 0.068); R.draw(meshes.lowSphere, kc, c4(skin), null); pop(); }
      const sk = child(kn, 0, -0.42, 0, 0, 0, 0, 0.07, 0.42, 0.076);
      dp(meshes.shin, sk, c4(socks), null); pop();
      const boot = child(kn, 0, -0.43, 0.035, 0, Math.PI / 2, 0, 0.052, 0.27, 0.045);
      const bt = child(boot, 0, -0.5, 0, 0, 0, 0, 1, 1, 1);
      dp(meshes.boot, bt, c4(kit.bootRgb || [0.1, 0.1, 0.1]), null); pop(2);
      pop(2);
    };
    // side +1 = left (local +x is left for a body facing +z)
    leg(1, legL, kneeL);
    leg(-1, legR, kneeR);
    const longSleeve = p.gloves || look.sleeve;
    const arm = (side, ang, az) => {
      const shj = child(hips, side * 0.215, 0.5, 0, 0, ang, az);
      if (!shadowMode) { const sc = child(shj, 0, -0.02, 0, 0, 0, 0, 0.07, 0.07, 0.07); R.draw(meshes.lowSphere, sc, c4(shirt), null); pop(); }
      const ua = child(shj, 0, -0.3, 0, 0, 0, 0, 0.056, 0.3, 0.06);
      dp(meshes.uarm, ua, c4(longSleeve ? shirt : skin), null); pop();
      if (!longSleeve) { const sl = child(shj, 0, -0.17, 0, 0, 0, 0, 0.066, 0.19, 0.07); dp(meshes.sleeve, sl, c4(shirt), null); pop(); }
      else { const sl = child(shj, 0, -0.17, 0, 0, 0, 0, 0.062, 0.19, 0.066); dp(meshes.sleeve, sl, c4(shirt), null); pop(); }
      const el = child(shj, 0, -0.29, 0, 0, -elbow, 0);
      if (!shadowMode) { const ec = child(el, 0, 0, 0, 0, 0, 0, 0.044, 0.046, 0.046); R.draw(meshes.lowSphere, ec, c4(longSleeve ? shirt : skin), null); pop(); }
      const fa = child(el, 0, -0.27, 0, 0, 0, 0, 0.046, 0.27, 0.048);
      dp(meshes.farm, fa, c4(longSleeve ? shirt : skin), null); pop();
      const hand = child(el, 0, -0.3, 0, 0, 0, 0, p.gloves ? 0.055 : 0.04, p.gloves ? 0.07 : 0.055, p.gloves ? 0.04 : 0.03);
      dp(meshes.lowSphere, hand, c4(p.gloves ? kit.gloveRgb : skin), null); pop();
      pop(2);
    };
    arm(1, armL, armLz);
    arm(-1, armR, armRz);
    pop(2);
  }

  S.drawShadow = function (x, z, size, alpha = 1) {
    const mt = m4.trs(m4.create(), x, 0.03, z, 0, 0, 0, size, 1, size);
    R.draw(meshes.plane, mt, [1, 1, 1, alpha], tex.shadow, { unlit: 1 });
  };

  // ---------- world draw ----------
  S.drawWorld = function (W) {
    if (!staticList) { buildStatic(); buildShadowMatrix(); }
    if (W.kits && W.kits[0] && W.kits[1]) setCrowd(W.kits);
    const now = performance.now() / 1000;
    R.beginFrame();
    R.post.begin(!S.low && S.postFX !== false);
    R.clear(0.035, 0.05, 0.09);
    R.setMat(0.05, 0);
    for (const o of staticList) {
      let opts = o.opts;
      if (opts && opts.crowd) { R.setMat(0, 0); R.draw(o.mesh, o.mat, [0.78, 0.78, 0.8], tex.crowd, { uvs: opts.uvs, uv: [0, (W.crowdBounce || 0) * 0.4] }); R.setMat(0.05, 0); continue; }
      if (opts && opts.pitch) { R.setMat(0.1, 0); R.draw(o.mesh, o.mat, [0.84, 0.88, 0.82], o.t, null); R.setMat(0.05, 0); continue; }
      if (opts && opts.shiny) { R.setMat(0.6, 0.1); R.draw(o.mesh, o.mat, o.color, o.t, null); R.setMat(0.05, 0); continue; }
      R.draw(o.mesh, o.mat, o.color, o.t, opts);
    }
    // LED boards scroll
    const scroll = (now * 0.035) % 1;
    for (const l of ledList) R.draw(meshes.quad, l.mat, [1, 1, 1], tex.led, { uvs: l.uvs, uv: [scroll, 0], unlit: 1 });
    for (const l of roofLights) R.draw(meshes.quad, l.mat, [1, 1, 1], tex.roofLight, { uvs: l.uvs, unlit: 1 });
    // contact shadows (soft blobs) then long projected shadows
    R.blend(true, false);
    for (const p of W.players) if (!p.off) S.drawShadow(p.x, p.z, 0.9, p.ghost ? 0.4 : 0.75);
    if (W.ball) S.drawShadow(W.ball.x, W.ball.z, 0.4 + Math.min(1.5, W.ball.y * 0.12), Math.max(0.25, 1 - W.ball.y * 0.06));
    R.blend(false);
    // players: skinned bodies with floodlight shadows, then shirt and shorts numbers
    const posed = GF.Body.drawPlayers(W, (p) => W.kits[p.team][p.gk ? 'gk' : 'out'], S.low);
    GF.Body.drawNumbers(posed, nameTexture, meshes.quad);
    // markers
    R.blend(true, false);
    if (W.markers) for (const mk of W.markers) {
      const mt = m4.trs(m4.create(), mk.x, 0.045, mk.z, mk.rot || 0, 0, 0, mk.size || 1.6, 1, mk.size || 1.6);
      R.draw(meshes.plane, mt, mk.color, mk.tex === 'glow' ? tex.glow : tex.ring, { unlit: 1 });
    }
    R.blend(false);
    R.setMat(0.3, 0.05);
    // ball
    if (W.ball) {
      const b = W.ball;
      const mt = m4.trs(m4.create(), b.x, b.y, b.z, 0, b.rollX || 0, b.rollZ || 0, 0.11, 0.11, 0.11);
      R.draw(meshes.sphere, mt, [1, 1, 1], tex.ball);
    }
    if (W.extra) W.extra(R, meshes, tex);
    R.setMat(0.05, 0);
    drawNets();
    // floodlight glow sprites (billboards toward camera)
    R.blend(true, false);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => {
      const x = a * 86, z = b * 66;
      const yaw = Math.atan2(R.cam.x - x, R.cam.z - z);
      R.draw(meshes.quad, m4.trs(m4.create(), x, 46, z, yaw, 0, 0, 18, 16, 1), [1, 1, 0.95, 0.6], tex.glow, { unlit: 1 });
    });
    R.blend(false);
    R.post.end(0.55);
  };

  S.meshes = meshes;
  S.nameTexture = nameTexture;
  S.tex = tex;
  S.prepareKit = function (kit, isGK) {
    const k = Object.assign({}, kit);
    k.shirtRgb = hexToRgb(k.shirt); k.shortsRgb = hexToRgb(k.shorts); k.socksRgb = hexToRgb(k.socks);
    const lum = k.shirtRgb[0] * 0.3 + k.shirtRgb[1] * 0.59 + k.shirtRgb[2] * 0.11;
    k.numRgb = lum > 0.62 ? [0.1, 0.1, 0.12] : [1, 1, 1];
    k.numCss = lum > 0.62 ? '#14161c' : '#ffffff';
    k.numOutline = lum > 0.62 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.45)';
    if (k.trim && Math.abs(lum - (hexToRgb(k.trim).reduce((s2, v, i) => s2 + v * [0.3, 0.59, 0.11][i], 0))) > 0.35) k.numCss = k.trim;
    k.bootRgb = isGK ? [0.95, 0.4, 0.1] : hexToRgb(['#111111', '#f5f5f5', '#ff5722', '#00bcd4', '#ffeb3b', '#e91e63'][Math.floor(Math.random() * 6)]);
    k.gloveRgb = [0.95, 0.95, 0.3];
    k.tex = S.kitTexture({ shirt: k.shirt, shorts: k.shorts, trim: k.trim, pattern: k.pattern });
    k.trimRgb = hexToRgb(k.trim || k.shorts);
    const team = k.teamKey && GF.D ? GF.D.getTeam(k.teamKey) : null;
    const role = isGK ? 'gk' : team && team.home && team.home.shirt === k.shirt ? 'home' : 'away';
    k.tex2 = GF.Body.kitTexture({ shirt: k.shirt, shorts: k.shorts, trim: k.trim, pattern: k.pattern }, k.teamKey || '', role);
    return k;
  };
})(window.GF);
