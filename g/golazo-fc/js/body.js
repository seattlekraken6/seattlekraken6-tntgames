/* Golazo FC — skinned player bodies: one smooth mesh per player (16-bone skeleton), sculpted heads with
   painted faces, hair styles (including dreadlocks), kit regions, boots and gloves. */
(function (GF) {
  const { R, m4, M } = GF;
  const SK = R.skin;
  const B = {};
  GF.Body = B;
  const PI = Math.PI;
  const smooth = (e0, e1, x) => { const t = M.clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

  // ---------- skeleton (bind pose, metres, facing +z, player's left = +x) ----------
  // 0 pelvis 1 chest 2 head 3 Lthigh 4 Lshin 5 Lfoot 6 Rthigh 7 Rshin 8 Rfoot 9 Luarm 10 Lfarm 11 Lhand 12 Ruarm 13 Rfarm 14 Rhand
  const BIND = [
    [0, 0.99, 0], [0, 1.11, 0], [0, 1.61, 0.005],
    [0.1, 0.89, 0], [0.1, 0.47, 0], [0.1, 0.07, 0],
    [-0.1, 0.89, 0], [-0.1, 0.47, 0], [-0.1, 0.07, 0],
    [0.19, 1.49, 0], [0.19, 1.2, 0], [0.19, 0.94, 0],
    [-0.19, 1.49, 0], [-0.19, 1.2, 0], [-0.19, 0.94, 0],
  ];
  const REG = { skin: 0, shirt: 1, shorts: 2, socks: 3, boot: 4, sole: 5, glove: 6, face: 7, hair: 8, lock: 9 };

  // ---------- geometry builder ----------
  function Geo() { return { pos: [], norm: [], uv: [], bone: [], w: [], reg: [], idx: [] }; }
  function vert(g, p, u, v, b, reg) {
    g.pos.push(p[0], p[1], p[2]); g.norm.push(0, 0, 0); g.uv.push(u, v);
    g.bone.push(b[0], b[1]); g.w.push(b[2] == null ? 1 : b[2]); g.reg.push(reg);
    return g.pos.length / 3 - 1;
  }
  // superellipse direction
  const se = (th, n) => { const s = Math.sin(th), c = Math.cos(th), e = 2 / n; return [Math.sign(s) * Math.pow(Math.abs(s), e), Math.sign(c) * Math.pow(Math.abs(c), e)]; };
  // tube through rings; each ring {y, cx, cz, rx, rz, b:[b0,b1,w0], reg, v, n}. xf maps (x,y,z)->model space
  function tube(g, rings, o = {}) {
    const seg = o.seg || 16, u0 = o.u0 == null ? 0 : o.u0, u1 = o.u1 == null ? 1 : o.u1;
    const xf = o.xf || ((p) => p);
    const start = g.pos.length / 3, istart = g.idx.length;
    // duplicate rings where the material changes so each triangle has one region
    const R2 = [];
    rings.forEach((r, i) => {
      if (i > 0 && r.reg !== rings[i - 1].reg) R2.push(Object.assign({}, r, { reg: rings[i - 1].reg, dupPrev: true }));
      R2.push(r);
    });
    const rowStart = [];
    R2.forEach((r) => {
      rowStart.push(g.pos.length / 3);
      for (let s = 0; s <= seg; s++) {
        const th = (s / seg) * 2 * PI - PI; // 0 = front
        const [sx, sz] = se(th, r.n || 2);
        const p = xf([(r.cx || 0) + r.rx * sx, r.y, (r.cz || 0) + r.rz * sz]);
        vert(g, p, u0 + (u1 - u0) * (s / seg), r.v == null ? 0 : r.v, r.b, r.reg);
      }
    });
    for (let i = 0; i < R2.length - 1; i++) {
      if (R2[i + 1].dupPrev) continue; // zero-width seam
      const a0 = rowStart[i], b0 = rowStart[i + 1];
      for (let s = 0; s < seg; s++) g.idx.push(a0 + s, a0 + s + 1, b0 + s, b0 + s, a0 + s + 1, b0 + s + 1);
    }
    const cap = (ri) => {
      const r = R2[ri];
      const c = vert(g, xf([r.cx || 0, r.y, r.cz || 0]), (u0 + u1) / 2, r.v == null ? 0 : r.v, r.b, r.reg);
      const a0 = rowStart[ri];
      for (let s = 0; s < seg; s++) g.idx.push(c, a0 + s + 1, a0 + s);
      return c;
    };
    if (o.capStart) cap(0);
    if (o.capEnd) cap(R2.length - 1);
    orient(g, istart, start, o.center ? o.center : null);
  }
  // flip the winding of triangles added since istart if they face inwards (tested on the middle of the part)
  function orient(g, istart, vstart) {
    const P = g.pos;
    let cx = 0, cy = 0, cz = 0, n = 0;
    for (let i = vstart; i < P.length / 3; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; n++; }
    cx /= n; cy /= n; cz /= n;
    let score = 0;
    for (let t = istart; t < g.idx.length; t += 3) {
      const a = g.idx[t], b = g.idx[t + 1], c = g.idx[t + 2];
      const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
      const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az;
      const vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      score += nx * (ax - cx) + ny * (ay - cy) + nz * (az - cz);
    }
    if (score < 0) for (let t = istart; t < g.idx.length; t += 3) { const tmp = g.idx[t + 1]; g.idx[t + 1] = g.idx[t + 2]; g.idx[t + 2] = tmp; }
  }
  // generic grid surface (rows x cols) from a function -> {p, u, v}, wrapping columns
  function grid(g, rows, cols, fn, b, reg, flipCheck = true) {
    const vstart = g.pos.length / 3, istart = g.idx.length;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const q = fn(i / rows, j / cols); vert(g, q.p, q.u, q.v, q.b || b, q.reg == null ? reg : q.reg); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = vstart + i * (cols + 1) + j, c = a + cols + 1;
      g.idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
    if (flipCheck) orient(g, istart, vstart);
  }
  function normals(g) {
    const P = g.pos, N = g.norm;
    for (let i = 0; i < N.length; i++) N[i] = 0;
    for (let t = 0; t < g.idx.length; t += 3) {
      const a = g.idx[t], b = g.idx[t + 1], c = g.idx[t + 2];
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
      const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      [a, b, c].forEach((k) => { N[k * 3] += nx; N[k * 3 + 1] += ny; N[k * 3 + 2] += nz; });
    }
    // weld normals of coincident vertices of the same part type (seams around tubes)
    const key = (i) => `${Math.round(P[i * 3] * 2000)},${Math.round(P[i * 3 + 1] * 2000)},${Math.round(P[i * 3 + 2] * 2000)}`;
    const map = new Map();
    for (let i = 0; i < P.length / 3; i++) { const k = key(i) + '|' + (g.reg[i] === REG.face ? 0 : g.reg[i] === REG.lock ? 9 : 1); if (!map.has(k)) map.set(k, []); map.get(k).push(i); }
    map.forEach((list) => {
      if (list.length < 2) return;
      let x = 0, y = 0, z = 0; list.forEach((i) => { x += N[i * 3]; y += N[i * 3 + 1]; z += N[i * 3 + 2]; });
      list.forEach((i) => { N[i * 3] = x; N[i * 3 + 1] = y; N[i * 3 + 2] = z; });
    });
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  }

  // ---------- the head ----------
  const HC = [0, 1.705, 0.012], HS = [0.079, 0.11, 0.1];
  function sculpt(x, y, z) {
    if (z < 0) z *= 1.07;
    x *= 1 + 0.1 * smooth(-0.1, 0.7, y) * (1 - smooth(0.75, 1.0, y));
    const j = smooth(0.12, 1.0, -y);
    x *= 1 - 0.32 * j;
    if (z < 0) z *= 1 - 0.18 * j;
    x *= 1 + 0.05 * Math.exp(-(((y + 0.05) / 0.22) ** 2));
    if (z > 0) {
      z += 0.06 * Math.exp(-(((y + 0.84) / 0.14) ** 2)) * Math.max(0, 1 - Math.abs(x) * 2.2); // chin
      const fz = smooth(0.25, 0.7, z);
      z += 0.05 * fz * Math.exp(-(((y - 0.17) / 0.07) ** 2)) * Math.exp(-((x / 0.6) ** 2)); // brow
      z -= 0.065 * fz * Math.exp(-(((Math.abs(x) - 0.34) / 0.14) ** 2 + ((y - 0.05) / 0.1) ** 2)); // eye sockets
      const nose = Math.exp(-((x / 0.11) ** 2)) * (y < -0.2 ? Math.exp(-(((y + 0.2) / 0.07) ** 2)) : y < 0.1 ? 1 : Math.exp(-(((y - 0.1) / 0.06) ** 2)));
      z += fz * nose * (0.07 + 0.13 * smooth(0.1, -0.2, y)); // bridge to tip
      z += 0.035 * fz * Math.exp(-((x / 0.27) ** 2 + ((y + 0.46) / 0.07) ** 2)); // lips
      z += 0.025 * fz * Math.exp(-(((Math.abs(x) - 0.45) / 0.15) ** 2 + ((y + 0.15) / 0.14) ** 2)); // cheeks
    }
    return [x, y, z];
  }
  function headUnit(th, ph) { return [Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)]; }
  function headPoint(th, ph, grow = 0) {
    const u = headUnit(th, ph);
    const s = sculpt(u[0], u[1], u[2]);
    const k = 1 + grow;
    return [HC[0] + s[0] * HS[0] * k, HC[1] + s[1] * HS[1] * k, HC[2] + s[2] * HS[2] * k];
  }
  function addHead(g) {
    grid(g, 30, 48, (a, b) => {
      const th = a * PI, ph = b * 2 * PI - PI;
      return { p: headPoint(th, ph), u: b, v: 1 - a };
    }, [2, 2, 1], REG.face);
    // ears
    [1, -1].forEach((s) => {
      tube(g, [
        { y: HC[1] - 0.035, cx: s * 0.079, cz: -0.004, rx: 0.004, rz: 0.012, b: [2, 2, 1], reg: REG.skin },
        { y: HC[1] - 0.015, cx: s * 0.081, cz: -0.006, rx: 0.007, rz: 0.017, b: [2, 2, 1], reg: REG.skin },
        { y: HC[1] + 0.012, cx: s * 0.082, cz: -0.008, rx: 0.007, rz: 0.018, b: [2, 2, 1], reg: REG.skin },
        { y: HC[1] + 0.03, cx: s * 0.082, cz: -0.009, rx: 0.005, rz: 0.012, b: [2, 2, 1], reg: REG.skin },
      ], { seg: 8, capStart: true, capEnd: true });
    });
  }

  // ---------- the body ----------
  function addBody(g, longSleeve, gloves) {
    const P = 0, C = 1;
    const bl = (b0, b1, w) => [b0, b1, w];
    // shorts (pelvis) and shorts legs
    tube(g, [
      { y: 0.85, rx: 0.13, rz: 0.1, n: 2.4, b: bl(P, P, 1), reg: REG.shorts },
      { y: 0.9, rx: 0.188, rz: 0.13, n: 2.4, b: bl(P, P, 1), reg: REG.shorts },
      { y: 0.98, rx: 0.186, rz: 0.13, n: 2.4, b: bl(P, P, 1), reg: REG.shorts },
      { y: 1.05, rx: 0.17, rz: 0.12, n: 2.4, b: bl(P, P, 1), reg: REG.shorts },
    ], { seg: 20, capStart: true });
    [1, -1].forEach((s) => {
      const T = s > 0 ? 3 : 6;
      tube(g, [
        { y: 0.94, cx: s * 0.095, rx: 0.106, rz: 0.11, b: bl(P, T, 0.6), reg: REG.shorts },
        { y: 0.86, cx: s * 0.1, rx: 0.107, rz: 0.112, b: bl(T, P, 0.7), reg: REG.shorts },
        { y: 0.77, cx: s * 0.1, rx: 0.103, rz: 0.106, b: bl(T, T, 1), reg: REG.shorts },
        { y: 0.755, cx: s * 0.1, rx: 0.098, rz: 0.1, b: bl(T, T, 1), reg: REG.shorts },
      ], { seg: 16 });
    });
    // shirt / torso: front at u = 0.5, hem v = 0.2 to collar v = 1
    const tb = (y) => (y < 1.07 ? bl(P, P, 1) : y < 1.2 ? bl(C, P, smooth(1.07, 1.2, y)) : bl(C, C, 1));
    const T2 = [[0.955, 0.192, 0.142, 0, 0.2], [1.04, 0.176, 0.128, 0, 0.3], [1.12, 0.172, 0.124, 0, 0.4], [1.22, 0.186, 0.13, 0.004, 0.52],
      [1.32, 0.205, 0.138, 0.01, 0.65], [1.41, 0.222, 0.136, 0.008, 0.77], [1.48, 0.228, 0.124, 0, 0.86], [1.53, 0.2, 0.108, -0.006, 0.92],
      [1.56, 0.12, 0.084, -0.008, 0.97], [1.578, 0.07, 0.066, -0.008, 0.995], [1.582, 0.058, 0.056, -0.008, 1]];
    tube(g, T2.map(([y, rx, rz, cz, v]) => ({ y, rx, rz, cz, v, n: 2.5, b: tb(y), reg: REG.shirt })), { seg: 28, capEnd: true });
    // neck
    tube(g, [
      { y: 1.52, cz: -0.008, rx: 0.058, rz: 0.056, b: bl(C, C, 1), reg: REG.skin },
      { y: 1.6, cz: -0.006, rx: 0.056, rz: 0.054, b: bl(C, 2, 0.5), reg: REG.skin },
      { y: 1.66, cz: -0.004, rx: 0.052, rz: 0.05, b: bl(2, 2, 1), reg: REG.skin },
      { y: 1.69, cz: 0, rx: 0.044, rz: 0.044, b: bl(2, 2, 1), reg: REG.skin },
    ], { seg: 14 });
    // legs
    [1, -1].forEach((s) => {
      const T = s > 0 ? 3 : 6, Sh = s > 0 ? 4 : 7, F = s > 0 ? 5 : 8;
      const x = s * 0.1;
      tube(g, [
        { y: 0.97, cx: x, rx: 0.086, rz: 0.088, b: bl(P, T, 0.5), reg: REG.skin },
        { y: 0.88, cx: x, rx: 0.092, rz: 0.094, b: bl(T, T, 1), reg: REG.skin },
        { y: 0.77, cx: x - s * 0.003, rx: 0.088, rz: 0.091, b: bl(T, T, 1), reg: REG.skin },
        { y: 0.66, cx: x - s * 0.004, rx: 0.078, rz: 0.083, cz: 0.004, b: bl(T, T, 1), reg: REG.skin },
        { y: 0.56, cx: x - s * 0.006, rx: 0.064, rz: 0.068, cz: 0.006, b: bl(T, T, 1), reg: REG.skin },
        { y: 0.5, cx: x - s * 0.005, rx: 0.056, rz: 0.06, b: bl(T, Sh, 0.72), reg: REG.skin },
        { y: 0.47, cx: x - s * 0.004, rx: 0.055, rz: 0.058, cz: 0.006, b: bl(T, Sh, 0.45), reg: REG.skin },
        { y: 0.435, cx: x - s * 0.003, rx: 0.055, rz: 0.056, b: bl(Sh, T, 0.85), reg: REG.skin },
        { y: 0.415, cx: x - s * 0.002, rx: 0.058, rz: 0.059, b: bl(Sh, Sh, 1), reg: REG.socks, v: 1 },
        { y: 0.36, cx: x, rx: 0.062, rz: 0.066, cz: -0.012, b: bl(Sh, Sh, 1), reg: REG.socks, v: 0.88 },
        { y: 0.29, cx: x, rx: 0.056, rz: 0.06, cz: -0.01, b: bl(Sh, Sh, 1), reg: REG.socks, v: 0.72 },
        { y: 0.2, cx: x, rx: 0.044, rz: 0.046, cz: -0.004, b: bl(Sh, Sh, 1), reg: REG.socks, v: 0.5 },
        { y: 0.12, cx: x, rx: 0.036, rz: 0.038, b: bl(Sh, F, 0.7), reg: REG.socks, v: 0.25 },
        { y: 0.08, cx: x, rx: 0.034, rz: 0.036, b: bl(F, F, 1), reg: REG.socks, v: 0.12 },
      ], { seg: 16 });
      // boot: loft from heel to toe (ring y = forward distance, cz = height)
      const xf = (p) => [x + p[0], p[2], p[1]];
      const BR = [[-0.064, 0.03, 0.03, 0.05], [-0.05, 0.043, 0.055, 0.066], [-0.01, 0.048, 0.06, 0.066], [0.05, 0.051, 0.045, 0.051],
        [0.11, 0.053, 0.034, 0.039], [0.165, 0.046, 0.028, 0.032], [0.197, 0.032, 0.021, 0.028], [0.212, 0.012, 0.01, 0.026]];
      tube(g, BR.map(([y, rx, rz, cz]) => ({ y, rx, rz, cz, n: 3, b: bl(F, F, 1), reg: REG.boot })), { seg: 16, capStart: true, capEnd: true, xf });
      tube(g, BR.map(([y, rx, , ]) => ({ y, rx: rx + 0.004, rz: 0.007, cz: 0.007, n: 4, b: bl(F, F, 1), reg: REG.sole })), { seg: 12, capStart: true, capEnd: true, xf });
    });
    // arms: sleeve v 0.2 (shoulder) to 0 (wrist)
    [1, -1].forEach((s) => {
      const U = s > 0 ? 9 : 12, Fa = s > 0 ? 10 : 13, H = s > 0 ? 11 : 14;
      const x = s * 0.19;
      const sl = longSleeve ? REG.shirt : REG.skin;
      const rings = [
        { y: 1.54, cx: x - s * 0.02, rx: 0.04, rz: 0.05, b: bl(U, 1, 0.5), reg: REG.shirt, v: 0.2 },
        { y: 1.5, cx: x - s * 0.002, rx: 0.06, rz: 0.066, b: bl(U, 1, 0.85), reg: REG.shirt, v: 0.19 },
        { y: 1.43, cx: x + s * 0.004, rx: 0.06, rz: 0.063, b: bl(U, U, 1), reg: REG.shirt, v: 0.155 },
        { y: 1.35, cx: x + s * 0.003, rx: 0.058, rz: 0.06, b: bl(U, U, 1), reg: REG.shirt, v: 0.11 },
      ];
      if (!longSleeve) rings.push({ y: 1.35, cx: x + s * 0.003, rx: 0.05, rz: 0.051, b: bl(U, U, 1), reg: REG.skin, v: 0.1 });
      rings.push(
        { y: 1.28, cx: x + s * 0.002, rx: 0.05, rz: 0.053, cz: 0.004, b: bl(U, U, 1), reg: sl, v: 0.08 },
        { y: 1.225, cx: x, rx: 0.043, rz: 0.046, b: bl(U, Fa, 0.7), reg: sl, v: 0.065 },
        { y: 1.2, cx: x, rx: 0.041, rz: 0.044, b: bl(U, Fa, 0.45), reg: sl, v: 0.06 },
        { y: 1.17, cx: x, rx: 0.043, rz: 0.046, b: bl(Fa, U, 0.85), reg: sl, v: 0.052 },
        { y: 1.1, cx: x, rx: 0.044, rz: 0.047, cz: 0.003, b: bl(Fa, Fa, 1), reg: sl, v: 0.035 },
        { y: 1.02, cx: x, rx: 0.036, rz: 0.038, b: bl(Fa, Fa, 1), reg: sl, v: 0.015 },
        { y: 0.955, cx: x, rx: 0.028, rz: 0.03, b: bl(Fa, H, 0.6), reg: sl, v: 0.003 },
        { y: 0.94, cx: x, rx: 0.026, rz: 0.028, b: bl(H, H, 1), reg: sl, v: 0 },
      );
      tube(g, rings, { seg: 14, capStart: true, u0: longSleeve ? 0.5 : 0, u1: longSleeve ? 1 : 0.5 });
      // hand (palm faces the body)
      const hr = gloves ? REG.glove : REG.skin, k = gloves ? 1.25 : 1;
      tube(g, [
        { y: 0.955, cx: x, rx: 0.022 * k, rz: 0.03 * k, b: bl(H, H, 1), reg: hr },
        { y: 0.92, cx: x, rx: 0.02 * k, rz: 0.043 * k, b: bl(H, H, 1), reg: hr },
        { y: 0.87, cx: x, rx: 0.017 * k, rz: 0.042 * k, cz: 0.004, b: bl(H, H, 1), reg: hr },
        { y: 0.84, cx: x, rx: 0.012 * k, rz: 0.028 * k, cz: 0.006, b: bl(H, H, 1), reg: hr },
      ], { seg: 10, capEnd: true });
    });
  }

  // ---------- hair ----------
  const HAIR_STYLES = [
    { f: 0.33, s: 0.5, b: 0.64, t: 0.05, top: 0.035 },                  // 0 short crop
    { f: 0.35, s: 0.5, b: 0.62, t: 0.028, top: 0 },                     // 1 buzz
    { f: 0.3, s: 0.56, b: 0.68, t: 0.36, top: 0.12, round: 1 },         // 2 afro
    { f: 0.33, s: 0.72, b: 0.86, t: 0.07, top: 0.03, back: 0.12 },      // 3 long
    null,                                                               // 4 shaved
    { f: 0.33, s: 0.5, b: 0.63, t: 0.045, top: 0.02, bun: 1 },           // 5 bun
    { f: 0.32, s: 0.5, b: 0.62, t: 0.045, top: 0.03, quiff: 0.1 },      // 6 quiff
    { f: 0.32, s: 0.52, b: 0.66, t: 0.06, top: 0.03, locks: 1 },       // 7 dreadlocks
    { f: 0.33, s: 0.48, b: 0.6, t: 0.03, top: 0.11, fade: 1 },          // 8 textured top, faded sides
  ];
  function addHair(g, st) {
    const H = HAIR_STYLES[st];
    if (!H) return;
    const thEnd = (ph) => { const c = Math.cos(ph); return (c > 0 ? M.lerp(H.s, H.f, c) : M.lerp(H.s, H.b, -c)) * PI; };
    const thick = (th, ph) => {
      const e = thEnd(ph), c = Math.cos(ph);
      let t = H.t * smooth(e, e - 0.35, th) + 0.02;
      if (H.fade) t = (th < 0.36 * PI ? H.t + H.top : H.t * 0.6) * smooth(e, e - 0.2, th) + 0.01;
      else t += H.top * smooth(0.32 * PI, 0.1 * PI, th);
      if (H.quiff) t += H.quiff * Math.max(0, c) * smooth(0.42 * PI, 0.2 * PI, th) * smooth(0.0, 0.15 * PI, th);
      if (H.back) t += H.back * Math.max(0, -c) * smooth(0.3 * PI, 0.7 * PI, th) * smooth(e, e - 0.15, th);
      if (H.round) t *= 1 + 0.25 * Math.max(0, -c);
      t += H.t * 0.25 * (Math.sin(ph * 11 + th * 5) * Math.sin(th * 13 - ph * 3)) * smooth(e, e - 0.25, th);
      return t;
    };
    grid(g, 14, 40, (a, b) => {
      const ph = b * 2 * PI - PI, th = a * thEnd(ph);
      return { p: headPoint(th, ph, thick(th, ph)), u: b * 3, v: a };
    }, [2, 2, 1], REG.hair);
    if (H.bun) tube(g, [
      { y: HC[1] + 0.1, cz: HC[2] - 0.065, rx: 0.02, rz: 0.02, b: [2, 2, 1], reg: REG.hair, v: 0 },
      { y: HC[1] + 0.125, cz: HC[2] - 0.075, rx: 0.042, rz: 0.04, b: [2, 2, 1], reg: REG.hair, v: 0.5 },
      { y: HC[1] + 0.16, cz: HC[2] - 0.08, rx: 0.03, rz: 0.03, b: [2, 2, 1], reg: REG.hair, v: 1 },
    ], { seg: 10, capEnd: true });
    if (H.locks) {
      // dreadlocks hanging from the scalp, framing the face
      let seed = 7;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 44; i++) {
        const ph = -PI + (i / 44) * 2 * PI + (rnd() - 0.5) * 0.12;
        const front = Math.cos(ph);
        if (front > 0.62) continue; // keep the face clear
        const th = (front > 0.2 ? 0.27 + rnd() * 0.06 : 0.33 + rnd() * 0.16) * PI;
        const root = headPoint(th, ph, 0.07);
        const out = headUnit(PI / 2, ph);
        const len = front > 0.2 ? 0.12 + rnd() * 0.06 : 0.15 + rnd() * 0.11;
        const sway = (rnd() - 0.5) * 0.02;
        const pts = [];
        for (let k = 0; k <= 5; k++) {
          const t = k / 5;
          // fall outwards over the scalp, then hang; side locks sweep back behind the ears
          const spread = 0.008 + 0.028 * Math.sin(Math.min(1, t * 1.6) * PI * 0.5);
          const back = front > 0.2 ? -0.035 * t : front > -0.3 ? -0.015 * t : -0.008 * t;
          pts.push([root[0] + out[0] * spread + sway * t, root[1] - len * t - 0.012 * t * t, root[2] + out[2] * spread + back]);
        }
        lock(g, pts, 0.0072 + rnd() * 0.002);
      }
    }
  }
  function lock(g, pts, r) {
    const vstart = g.pos.length / 3, istart = g.idx.length, seg = 5;
    pts.forEach((p, k) => {
      const t = k / (pts.length - 1);
      const rr = r * (1 - 0.35 * t);
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * 2 * PI;
        vert(g, [p[0] + Math.cos(a) * rr, p[1], p[2] + Math.sin(a) * rr], s / seg, t, [2, 2, 1], REG.lock);
      }
    });
    for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < seg; s++) {
      const a = vstart + k * (seg + 1) + s, c = a + seg + 1;
      g.idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
    const tip = vert(g, [pts[pts.length - 1][0], pts[pts.length - 1][1] - r * 0.6, pts[pts.length - 1][2]], 0.5, 1, [2, 2, 1], REG.lock);
    const last = vstart + (pts.length - 1) * (seg + 1);
    for (let s = 0; s < seg; s++) g.idx.push(last + s, tip, last + s + 1);
    orient(g, istart, vstart);
  }

  // ---------- textures ----------
  const SKIN = ['#e3ae88', '#c98f68', '#a26b48', '#7a4b33', '#ecc3a3', '#8d5a3c'];
  const tex = {};
  const faceCache = new Map();
  function shadeHex(hex, k) { const c = GF.S.hexToRgb(hex).map((v) => M.clamp(v * k, 0, 1)); return `rgb(${(c[0] * 255) | 0},${(c[1] * 255) | 0},${(c[2] * 255) | 0})`; }
  function rgbCss(c, k = 1, a = 1) { return `rgba(${(M.clamp(c[0] * k, 0, 1) * 255) | 0},${(M.clamp(c[1] * k, 0, 1) * 255) | 0},${(M.clamp(c[2] * k, 0, 1) * 255) | 0},${a})`; }
  function faceTexture(skinI, hairRgb, beard, eye, brow) {
    const key = skinI + '|' + hairRgb.join(',') + '|' + beard + '|' + eye + '|' + brow;
    if (faceCache.has(key)) return faceCache.get(key);
    const skin = GF.S.hexToRgb(SKIN[skinI] || SKIN[0]);
    const cv = R.makeCanvas(256, 256, (c) => {
      c.clearRect(0, 0, 256, 256);
      // map: x = u*256 (front centre 128), y = theta/pi*256 (top = 0)
      const cx = 128;
      const blob = (x, y, rx, ry, col, a) => { const gr = c.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); gr.addColorStop(0, rgbCss(col, 1, a)); gr.addColorStop(1, rgbCss(col, 1, 0)); c.save(); c.translate(x, y); c.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); c.translate(-x, -y); c.fillStyle = gr; c.beginPath(); c.arc(x, y, Math.max(rx, ry), 0, PI * 2); c.fill(); c.restore(); };
      // soft shading: cheeks, under-jaw, eye sockets, temples
      blob(cx, 212, 60, 26, [skin[0] * 0.55, skin[1] * 0.45, skin[2] * 0.4], 0.45);
      [-1, 1].forEach((s) => {
        blob(cx + s * 22, 150, 13, 10, [skin[0] * 1.05, skin[1] * 0.72, skin[2] * 0.66], 0.28);
        blob(cx + s * 14, 121, 10, 6, [skin[0] * 0.55, skin[1] * 0.45, skin[2] * 0.42], 0.55); // socket
        blob(cx + s * 30, 112, 9, 14, [skin[0] * 0.75, skin[1] * 0.65, skin[2] * 0.6], 0.25);
      });
      // nose: shading and nostrils
      blob(cx, 140, 7, 14, [skin[0] * 0.8, skin[1] * 0.68, skin[2] * 0.62], 0.25);
      [-1, 1].forEach((s) => blob(cx + s * 3.3, 147, 2.4, 1.6, [skin[0] * 0.25, skin[1] * 0.18, skin[2] * 0.16], 0.85));
      // eyes
      [-1, 1].forEach((s) => {
        const ex = cx + s * 14, ey = 121;
        c.fillStyle = 'rgba(236,230,222,0.95)';
        c.beginPath(); c.ellipse(ex, ey, 6.2, 2.5, 0, 0, PI * 2); c.fill();
        c.fillStyle = eye; c.beginPath(); c.arc(ex + s * -0.6, ey + 0.2, 2.3, 0, PI * 2); c.fill();
        c.fillStyle = '#0b0b0b'; c.beginPath(); c.arc(ex + s * -0.6, ey + 0.2, 1.1, 0, PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(ex - s * 1.5, ey - 1, 0.9, 0.9);
        c.strokeStyle = rgbCss(skin, 0.32, 0.95); c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(ex, ey + 0.6, 6.6, 3.0, 0, PI * 1.05, PI * 1.95); c.stroke();
        c.strokeStyle = rgbCss(skin, 0.55, 0.5); c.lineWidth = 0.8;
        c.beginPath(); c.ellipse(ex, ey - 0.2, 6.0, 2.8, 0, PI * 0.15, PI * 0.85); c.stroke();
        // eyebrow
        c.strokeStyle = rgbCss(hairRgb, 0.9, 0.92); c.lineWidth = brow; c.lineCap = 'round';
        c.beginPath(); c.moveTo(ex - s * 7, 113 + 1); c.quadraticCurveTo(ex - s * 1, 110.5, ex + s * 7.5, 113.5); c.stroke();
      });
      // mouth and lips
      c.fillStyle = rgbCss([skin[0] * 0.78 + 0.06, skin[1] * 0.58, skin[2] * 0.55], 1, 0.85);
      c.beginPath(); c.ellipse(cx, 168.5, 9.5, 2.6, 0, 0, PI * 2); c.fill();
      c.beginPath(); c.ellipse(cx, 163.5, 8.5, 2.0, 0, 0, PI * 2); c.fill();
      c.strokeStyle = rgbCss(skin, 0.3, 0.9); c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(cx - 9.5, 166); c.quadraticCurveTo(cx, 167.5, cx + 9.5, 166); c.stroke();
      // beard / stubble
      if (beard) {
        const a = beard === 2 ? 0.85 : 0.35;
        c.save(); c.globalAlpha = a;
        c.fillStyle = rgbCss(hairRgb, 0.85, 1);
        c.beginPath(); c.moveTo(cx - 40, 130); c.quadraticCurveTo(cx - 38, 196, cx, 214); c.quadraticCurveTo(cx + 38, 196, cx + 40, 130);
        c.lineTo(cx + 26, 140); c.quadraticCurveTo(cx + 20, 178, cx, 180); c.quadraticCurveTo(cx - 20, 178, cx - 26, 140); c.fill();
        c.fillRect(cx - 12, 156, 24, 4); // moustache
        c.restore();
        c.fillStyle = rgbCss([skin[0] * 0.78 + 0.06, skin[1] * 0.58, skin[2] * 0.55], 1, 0.85);
        c.beginPath(); c.ellipse(cx, 168.5, 8, 2.2, 0, 0, PI * 2); c.fill();
      }
      // fine skin noise
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${(skin[0] * 160) | 0},${(skin[1] * 120) | 0},${(skin[2] * 100) | 0},0.05)`; c.fillRect(Math.random() * 256, 90 + Math.random() * 140, 1, 1); }
    });
    const t = R.texture(cv, true);
    faceCache.set(key, t);
    return t;
  }
  function hairTexture() {
    return R.makeCanvas(128, 128, (c) => {
      c.fillStyle = '#7a7a7a'; c.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 900; i++) {
        const x = Math.random() * 128, y = Math.random() * 128, l = 10 + Math.random() * 40, v = Math.random();
        c.strokeStyle = v < 0.5 ? `rgba(0,0,0,${0.15 + v * 0.3})` : `rgba(255,255,255,${(v - 0.5) * 0.35})`;
        c.lineWidth = 0.7 + Math.random(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + (Math.random() - 0.5) * 4, y + l); c.stroke();
      }
    });
  }
  // kit texture for the skinned shirt: torso v 0.2..1 (canvas y 0..204), sleeves v 0..0.2 (canvas y 204..256)
  const SPONSORS = ['NORDA', 'ZENTRA', 'LUMEX', 'ORBITA', 'VOLTEX', 'KAIRO', 'AERIS', 'MERIDIAN', 'SOLARIS', 'TRIVEX', 'HALCYON', 'QUANTA'];
  const lumOf = (hex) => GF.S.hexToRgb(hex).reduce((s2, v, i) => s2 + v * [0.3, 0.59, 0.11][i], 0);
  const SPFONT = {
    serif: (px) => `italic 700 ${px}px Georgia, "Times New Roman", serif`,
    script: (px) => `italic 700 ${px + 3}px "Brush Script MT", "Segoe Script", "Lucida Handwriting", Georgia, cursive`,
    bold: (px) => `900 ${px}px "Arial Black", Arial, sans-serif`,
    round: (px) => `800 ${px + 2}px "Trebuchet MS", "Verdana", Arial, sans-serif`,
    wide: (px) => `800 ${px - 3}px Arial, sans-serif`,
    box: (px) => `900 ${px - 2}px Arial, sans-serif`,
  };
  function drawSponsor(c, sp, role, shirt, y) {
    if (!sp) return;
    let [text, col, style, box] = sp;
    // away and keeper shirts keep the sponsor but flip its colour when it would vanish
    if (!box) {
      const ls = lumOf(shirt), lc = lumOf(col);
      if (Math.abs(ls - lc) < (role === 'home' ? 0.18 : 0.35)) col = ls > 0.55 ? (lc < 0.45 ? col : '#111111') : '#FFFFFF';
    }
    const lines = text.length > 13 && text.includes(' ') && style !== 'box' ? [text.slice(0, text.lastIndexOf(' ', Math.ceil(text.length / 2) + 2)), text.slice(text.lastIndexOf(' ', Math.ceil(text.length / 2) + 2) + 1)] : [text];
    const px = lines.length > 1 ? 15 : text.length > 11 ? 17 : 21;
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = (SPFONT[style] || SPFONT.bold)(px);
    if (style === 'wide' && 'letterSpacing' in c) c.letterSpacing = '2px';
    if (box) {
      const w = Math.min(96, c.measureText(text).width + 14), h = px + 10;
      c.fillStyle = box; c.fillRect(128 - w / 2, y - h / 2, w, h);
      if (lumOf(box) > 0.8 && lumOf(shirt) > 0.8) { c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.strokeRect(128 - w / 2, y - h / 2, w, h); }
    }
    c.fillStyle = col;
    lines.forEach((ln, i) => c.fillText(ln, 128, y + (i - (lines.length - 1) / 2) * (px + 1), box ? 86 : 92));
    c.restore();
  }
  function drawCrest(c, team, cx, cy, fallback) {
    const cr = team && team.crest ? team.crest : ['shield', fallback, '#ffffff', fallback];
    const [shape, c1, c2, c3] = cr;
    c.save();
    c.fillStyle = c1; c.strokeStyle = c2; c.lineWidth = 1.6;
    c.beginPath();
    if (shape === 'circle') c.arc(cx, cy, 9, 0, PI * 2);
    else { c.moveTo(cx - 8, cy - 9); c.lineTo(cx + 8, cy - 9); c.lineTo(cx + 8, cy + 2); c.quadraticCurveTo(cx + 8, cy + 9, cx, cy + 12); c.quadraticCurveTo(cx - 8, cy + 9, cx - 8, cy + 2); c.closePath(); }
    c.fill(); c.stroke();
    c.fillStyle = c2; c.fillRect(cx - 4, cy - 3, 8, 3);
    c.fillStyle = c3 || c2; c.fillRect(cx - 1.5, cy - 6, 3, 11);
    c.restore();
  }
  // kit texture for the skinned shirt: torso v 0.2..1 (canvas y 0..204), sleeves v 0..0.2 (canvas y 204..256)
  const kitCache = new Map();
  B.kitTexture = function (kit, teamKey, role) {
    const key = JSON.stringify([kit.shirt, kit.shorts, kit.trim, kit.pattern, teamKey, role]);
    if (kitCache.has(key)) return kitCache.get(key);
    const team = GF.D && teamKey ? GF.D.getTeam(teamKey) : null;
    const X = (GF.KITS && GF.KITS[teamKey]) || {};
    const h = GF.D ? GF.D.hash(teamKey || kit.shirt) : 1;
    const cv = R.makeCanvas(256, 256, (c) => {
      const W = 256, TH = 204;
      const home = role === 'home';
      const main = kit.shirt, trim = kit.trim || kit.shorts;
      const p = home && X.p ? X.p : kit.pattern || 'plain';
      const pc = home && X.pc ? X.pc : trim;
      c.fillStyle = main; c.fillRect(0, 0, W, 256);
      c.fillStyle = pc;
      // torso patterns (x: around the body, front centre at 128; y: collar 0 -> hem 204)
      if (p === 'stripes') for (let x = -8; x < W; x += 32) c.fillRect(x + 8, 0, 16, TH);
      else if (p === 'pinstripe') for (let x = 0; x < W; x += 16) c.fillRect(x, 0, 3, TH);
      else if (p === 'hoops') for (let y = 20; y < TH; y += 44) c.fillRect(0, y, W, 22);
      else if (p === 'halves') c.fillRect(128, 0, 128, TH);
      else if (p === 'band') c.fillRect(0, 66, W, 36);
      else if (p === 'sash') { c.beginPath(); c.moveTo(150, 0); c.lineTo(178, 0); c.lineTo(118, TH); c.lineTo(90, TH); c.fill(); }
      else if (p === 'checks') { for (let y = 0; y < TH; y += 24) for (let x = 0; x < W; x += 16) { if (((x / 16) + (y / 24)) % 2 < 1) c.fillRect(x, y, 16, 24); } }
      else if (p === 'centre') { c.fillRect(104, 0, 48, TH); c.fillStyle = lumOf(main) > 0.8 ? '#c62828' : '#ffffff'; c.fillRect(98, 0, 6, TH); c.fillRect(152, 0, 6, TH); }
      else if (p === 'cross') { c.fillRect(118, 0, 20, TH); c.fillRect(64, 60, 128, 18); }
      else if (p === 'diagonal') { c.beginPath(); c.moveTo(56, TH); c.lineTo(200, 0); c.lineTo(256, 0); c.lineTo(256, TH); c.closePath(); c.fill(); }
      // side panels
      c.fillStyle = trim; c.globalAlpha = 0.85;
      c.fillRect(56, 40, 6, TH - 40); c.fillRect(194, 40, 6, TH - 40);
      c.globalAlpha = 1;
      // collar: V or crew
      c.fillStyle = (home && X.cl) || trim;
      if (h % 2) { c.fillRect(0, 0, W, 5); c.beginPath(); c.moveTo(110, 0); c.lineTo(128, 22); c.lineTo(146, 0); c.lineTo(138, 0); c.lineTo(128, 12); c.lineTo(118, 0); c.fill(); }
      else c.fillRect(0, 0, W, 8);
      // club crest on the left chest (player's left = u ~0.6 -> x ~156), kit maker mark on the right
      drawCrest(c, team, 156, 46, trim);
      c.fillStyle = lumOf(main) > 0.7 && p !== 'centre' ? '#111827' : '#ffffff';
      c.beginPath(); c.moveTo(94, 44); c.lineTo(104, 38); c.lineTo(106, 41); c.lineTo(98, 46); c.lineTo(106, 51); c.lineTo(104, 54); c.closePath(); c.fill();
      // chest sponsor: national teams have none; clubs use their sponsor (or a made-up one if not listed)
      const isNation = team && team.league === 'int';
      const sp = isNation ? null : X.sp !== undefined ? X.sp : [SPONSORS[h % SPONSORS.length], lumOf(main) > 0.62 ? '#111827' : '#ffffff', 'bold'];
      drawSponsor(c, sp, role, p === 'band' || p === 'centre' ? pc : main, p === 'band' ? 84 : p === 'cross' ? 100 : 88);
      // sleeves (canvas y 204..256 = v 0.2..0); cuffs for short (v ~0.1) and long (v ~0) sleeves
      const sl = home && X.sl ? X.sl : main;
      c.fillStyle = sl; c.fillRect(0, TH, W, 52);
      if (p === 'stripes' && !(home && X.sl)) { c.fillStyle = pc; for (let x = 0; x < W; x += 32) c.fillRect(x, TH, 12, 52); }
      c.fillStyle = sl === trim ? main : trim; c.fillRect(0, 226, 128, 5); c.fillRect(128, 250, 128, 6);
      // fabric: fine mesh and soft folds
      for (let y = 0; y < 256; y += 3) { c.fillStyle = 'rgba(0,0,0,0.045)'; c.fillRect(0, y, W, 1); }
      for (let x = 0; x < W; x += 3) { c.fillStyle = 'rgba(255,255,255,0.025)'; c.fillRect(x, 0, 1, 256); }
      const g = c.createLinearGradient(0, 0, 0, TH);
      g.addColorStop(0, 'rgba(255,255,255,0.05)'); g.addColorStop(0.7, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.16)');
      c.fillStyle = g; c.fillRect(0, 0, W, TH);
      for (let i = 0; i < 7; i++) { // creases near the waist
        const x = 60 + i * 22 + (h % 7);
        const gr = c.createLinearGradient(x - 6, 0, x + 6, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.09)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gr; c.fillRect(x - 6, 140, 12, 64);
      }
    });
    const t = R.texture(cv, true);
    kitCache.set(key, t);
    return t;
  };
  // small number for the front of the shorts
  const numCache = new Map();
  function shortsNumber(num, col) {
    const k = num + '|' + col;
    if (numCache.has(k)) return numCache.get(k);
    const t = R.texture(R.makeCanvas(64, 64, (c) => {
      c.clearRect(0, 0, 64, 64); c.font = '800 52px "Barlow Condensed", Arial Narrow, Arial, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(String(num), 32, 36);
    }), true);
    numCache.set(k, t);
    return t;
  }

  // ---------- meshes ----------
  const meshes = {};
  function bodyMesh(longSleeve, gloves) {
    const k = (longSleeve ? 'L' : 'S') + (gloves ? 'G' : '');
    if (!meshes[k]) { const g = Geo(); addBody(g, longSleeve, gloves); addHead(g); normals(g); meshes[k] = SK.mesh(g); }
    return meshes[k];
  }
  function hairMesh(st) {
    const k = 'h' + st;
    if (meshes[k] === undefined) {
      if (!HAIR_STYLES[st]) meshes[k] = null;
      else { const g = Geo(); addHair(g, st); normals(g); meshes[k] = SK.mesh(g); }
    }
    return meshes[k];
  }
  B.init = function () {
    tex.hair = R.texture(hairTexture(), true, true);
    // warm up the common meshes
    bodyMesh(false, false); bodyMesh(true, false); bodyMesh(true, true);
    for (let i = 0; i < HAIR_STYLES.length; i++) hairMesh(i);
  };

  // ---------- posing ----------
  const W = []; for (let i = 0; i < 16; i++) W.push(m4.create());
  const tmp = m4.create();
  function link(out, parent, tx, ty, tz, ry, rx, rz) { m4.trs(tmp, tx, ty, tz, ry, rx, rz, 1, 1, 1); m4.mul(out, parent, tmp); return out; }
  const BINDINV = BIND.map((b) => m4.trs(m4.create(), -b[0], -b[1], -b[2], 0, 0, 0, 1, 1, 1));
  // pose params (from the scene's animation code) -> 16 skinning matrices (Float32Array) + world matrices
  B.pose = function (p, q, base, out) {
    const s = p.height || 1;
    const root = m4.create();
    m4.trs(root, p.x, Math.max(0, p.y || 0) + q.yOff * s, p.z, p.face + q.yaw, 0, 0, s, s, s);
    if (base) m4.mul(root, base, root);
    const run = q.spd;
    const pelvisYaw = Math.sin(p.phase || 0) * 0.16 * run;
    link(W[0], root, 0, 0.99, 0, pelvisYaw, q.tiltX * 0.45, q.tiltZ * 0.5);
    link(W[1], W[0], 0, 0.12, 0, -pelvisYaw * 1.7 + q.chestYaw, q.tiltX * 0.55 + q.breath, q.tiltZ * 0.5);
    link(W[2], W[1], 0, 0.5, 0.005, q.headYaw - (-pelvisYaw * 0.7), q.headX - q.tiltX * 0.35, 0);
    const leg = (i, sx, ang, abd, knee, foot) => {
      link(W[i], W[0], sx * 0.1, -0.1, 0, 0, ang, abd);
      link(W[i + 1], W[i], 0, -0.42, 0, 0, knee, 0);
      link(W[i + 2], W[i + 1], 0, -0.4, 0, 0, foot, 0);
    };
    leg(3, 1, q.legL, q.legLz, q.kneeL, q.footL);
    leg(6, -1, q.legR, q.legRz, q.kneeR, q.footR);
    const arm = (i, sx, ang, az, elbow, wrist) => {
      link(W[i], W[1], sx * 0.19, 0.38, 0, sx * q.armTwist, ang, az);
      link(W[i + 1], W[i], 0, -0.29, 0, 0, -elbow, 0);
      link(W[i + 2], W[i + 1], 0, -0.26, 0, 0, wrist, 0);
    };
    arm(9, 1, q.armL, q.armLz, q.elbowL, q.wristL);
    arm(12, -1, q.armR, q.armRz, q.elbowR, q.wristR);
    for (let i = 0; i < 15; i++) { m4.mul(tmp, W[i], BINDINV[i]); out.set(tmp, i * 16); }
    out.set(root, 15 * 16);
    return W;
  };
  // the scene's simpler animation values -> the full set used here
  B.params = function (p, a, ball) {
    const spd = Math.min(1, p.speed / 8.5);
    const ph = p.phase || 0;
    const q = {
      spd, yOff: Math.abs(Math.sin(ph)) * 0.05 * spd, tiltX: 0.16 * spd, tiltZ: 0, yaw: 0, headX: -0.04 * spd, headYaw: 0, chestYaw: 0, breath: 0,
      legL: -Math.sin(ph) * 0.95 * spd, legR: Math.sin(ph) * 0.95 * spd, legLz: 0.03, legRz: -0.03,
      kneeL: Math.max(0, Math.sin(ph + 1.2)) * 1.25 * spd + 0.08, kneeR: Math.max(0, -Math.sin(ph + 1.2)) * 1.25 * spd + 0.08,
      armL: Math.sin(ph) * 0.75 * spd, armR: -Math.sin(ph) * 0.75 * spd, armLz: 0.12 + 0.05 * spd, armRz: -0.12 - 0.05 * spd, armTwist: 0.15 * spd,
      elbowL: 0.3 + 1.05 * spd + Math.max(0, Math.sin(ph)) * 0.25 * spd, elbowR: 0.3 + 1.05 * spd + Math.max(0, -Math.sin(ph)) * 0.25 * spd, wristL: 0, wristR: 0,
      footL: 0, footR: 0,
    };
    if (spd < 0.05) {
      const tt = (p.phase || 0) * 0.3 + p.x * 0.1 + performance.now() / 1000 * 1.3;
      q.breath = Math.sin(tt) * 0.015; q.armLz = 0.16 + Math.sin(tt) * 0.015; q.armRz = -q.armLz;
      q.kneeL = 0.14; q.kneeR = 0.1; q.legL = 0.02; q.legR = -0.06; q.legLz = 0.07; q.legRz = -0.07; q.elbowL = q.elbowR = 0.28;
    }
    if (p.jockey) { q.tiltX = 0.05; q.kneeL = q.kneeR = 0.55; q.legL = -0.3; q.legR = -0.22; q.yOff -= 0.09; q.armLz = 0.45; q.armRz = -0.45; q.elbowL = q.elbowR = 0.7; q.legLz = 0.14; q.legRz = -0.14; }
    if (a) {
      const t = M.clamp(a.t / a.dur, 0, 1);
      switch (a.type) {
        case 'kick': {
          const k = t < 0.35 ? M.lerp(0, 1.0, t / 0.35) : M.lerp(1.0, -1.5, Math.min(1, (t - 0.35) / 0.4));
          q.legR = k; q.kneeR = t < 0.35 ? 1.25 * (t / 0.35) : 1.25 * (1 - Math.min(1, (t - 0.35) / 0.4)) + 0.05;
          q.legL = 0.15; q.kneeL = 0.3; q.armLz = 0.85; q.armRz = -0.6; q.armL = -0.35; q.armR = 0.3; q.tiltX = t > 0.35 ? -0.2 : 0.14; q.tiltZ = -0.1;
          q.chestYaw = t < 0.35 ? -0.35 : 0.3; q.footR = t > 0.35 ? 0.55 : 0.2; q.elbowL = q.elbowR = 0.5;
          break;
        }
        case 'slide': {
          q.yOff = -0.62; q.tiltX = -1.05; q.legL = -1.15; q.legR = -1.45; q.kneeL = 0.6; q.kneeR = 0.05; q.armL = 0.6; q.armR = 0.6; q.armLz = 0.7; q.armRz = -0.7; q.footR = 0.4;
          break;
        }
        case 'tackle': { q.legR = -0.95 * Math.sin(t * PI); q.kneeR = 0.1; q.tiltX = 0.22; q.armLz = 0.55; q.armRz = -0.55; break; }
        case 'dive': {
          const e = Math.sin(Math.min(1, t * 1.6) * PI * 0.5);
          q.tiltZ = (a.side || 1) * 1.35 * e;
          q.yOff = Math.sin(Math.min(1, t * 1.3) * PI) * (a.h || 0.5);
          q.armL = -2.7; q.armR = -2.7; q.armLz = 0.2; q.armRz = -0.2; q.legL = 0.1; q.legR = -0.2; q.kneeL = 0.3; q.kneeR = 0.45; q.elbowL = q.elbowR = 0.1;
          if (t > 0.7) q.yOff = Math.max(q.yOff, 0);
          break;
        }
        case 'jump': case 'header': {
          q.yOff = Math.sin(t * PI) * (a.h || 0.45); q.armL = -0.7; q.armR = -0.7; q.armLz = 0.7; q.armRz = -0.7; q.kneeL = q.kneeR = 0.7; q.footL = q.footR = 0.5;
          q.tiltX = a.type === 'header' ? 0.3 - 0.6 * t : 0; q.headX = a.type === 'header' ? 0.45 - 0.9 * t : 0;
          break;
        }
        case 'fall': {
          const e = Math.min(1, t * 4), g2 = t > 0.75 ? (t - 0.75) / 0.25 : 0;
          q.tiltX = M.lerp(-1.45 * e, 0, g2); q.yOff = M.lerp(-0.75 * e, 0, g2); q.legL = -0.3; q.legR = -0.6; q.armLz = 1.0; q.armRz = -1.0;
          break;
        }
        case 'throw': { q.armL = -2.8 + t * 1.6; q.armR = q.armL; q.armLz = 0.25; q.armRz = -0.25; q.elbowL = q.elbowR = 1.3 * (1 - t); q.tiltX = -0.18 + 0.4 * t; break; }
        case 'hold': { q.armL = -1.2; q.armR = -1.2; q.elbowL = q.elbowR = 1.25; q.armLz = 0.3; q.armRz = -0.3; break; }
        case 'celebrate': {
          const st = a.style || 0;
          if (st === 0) { q.yOff = -0.45; q.tiltX = -0.45; q.legL = 0.2; q.legR = 0.2; q.kneeL = 2.2; q.kneeR = 2.2; q.footL = q.footR = 0.8; q.armL = -2.8; q.armR = -2.8; q.armLz = 0.6; q.armRz = -0.6; q.headX = -0.5; q.elbowL = q.elbowR = 0.2; }
          else if (st === 1) { q.armLz = 1.5; q.armRz = -1.5; q.armL = 0; q.armR = 0; q.elbowL = q.elbowR = 0.05; q.tiltZ = Math.sin(a.t * 3) * 0.35; }
          else if (st === 2) { q.yOff = Math.abs(Math.sin(a.t * 5)) * 0.5; q.armR = -3.0; q.armL = 0.2; q.armRz = -0.2; q.elbowR = 0.2; q.elbowL = 1.2; }
          else if (st === 3) { const f = Math.min(1, a.t / 0.9); q.yOff = Math.sin(f * PI) * 1.4; q.tiltX = -f * PI * 2; q.kneeL = q.kneeR = 1.4; q.armL = q.armR = -1.5; }
          else { q.armL = -2.9; q.armR = -2.9; q.armLz = 0.4; q.armRz = -0.4; q.elbowL = q.elbowR = 0; q.headX = -0.35; q.tiltX = -0.2; }
          break;
        }
        case 'skill': { q.yaw = (a.spin || 0) * Math.sin(t * PI); q.legR = -0.6 * Math.sin(t * PI * 2); q.kneeR = 0.6; q.armLz = 0.65; q.armRz = -0.65; break; }
      }
    }
    // feet stay roughly flat on the grass; toes point through the swing
    if (!a || a.type !== 'kick') {
      q.footL += -(q.legL + q.kneeL) * 0.65 + 0.1 * spd;
      q.footR += -(q.legR + q.kneeR) * 0.65 + 0.1 * spd;
    }
    // look at the ball
    if (ball && (!a || a.type === 'kick' || a.type === 'tackle')) {
      let d = Math.atan2(ball.x - p.x, ball.z - p.z) - (p.face + q.yaw);
      while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI;
      q.headYaw = M.clamp(d, -0.9, 0.9) * 0.8;
      const dist = Math.hypot(ball.x - p.x, ball.z - p.z);
      if (dist < 3) q.headX += 0.25 * (1 - dist / 3);
    }
    return q;
  };

  // ---------- per player look ----------
  const lookCache = new WeakMap();
  function lookOf(p) {
    let L = p.look || {};
    const key = (L.name || '') + (p.num || 0);
    const h = GF.D ? GF.D.hash(key + 'look') : 7;
    const skinI = Math.max(0, S().skinCols.indexOf(p.skin));
    return {
      st: L.hs == null ? 0 : L.hs,
      longSleeve: !!(p.gloves || L.sleeve),
      gloves: !!p.gloves || h % 17 === 0,
      skinI,
      beard: L.beard ? (h % 3 === 0 ? 1 : 2) : 0,
      eye: (skinI === 0 || skinI === 4) && h % 5 < 2 ? ['#3d6fa8', '#5a7d4a', '#6a8aa0'][h % 3] : ['#3a2617', '#2b1a10', '#4a3020'][h % 3],
      brow: 2 + (h % 3) * 0.5,
      tip: h % 2 === 0,
      boot: ['#ff6a13', '#f5f5f5', '#111111', '#ff2d7a', '#22d3ee', '#c8ff2e', '#2563eb', '#facc15'][(h >>> 3) % 8],
    };
  }
  const S = () => GF.S;

  // ---------- drawing ----------
  const boneBufs = new Map();
  const shadowDirs = [[0.42, 0.72, 0.32, 0.3], [-0.5, 0.7, 0.36, 0.17], [0.46, 0.7, -0.4, 0.15], [-0.42, 0.72, -0.38, 0.14]];
  const shadowMats = shadowDirs.map(([x, y, z]) => { const m = m4.create(); m[4] = -x / y; m[5] = 0; m[6] = -z / y; m[13] = 0.02; return m; });
  B.drawPlayers = function (Wd, kitOf, low) {
    const list = Wd.players.filter((p) => !p.off);
    SK.begin();
    SK.tex(2, tex.hair);
    const posed = [];
    for (const p of list) {
      const kit = kitOf(p);
      let buf = boneBufs.get(p);
      if (!buf) { buf = new Float32Array(16 * 16); boneBufs.set(p, buf); }
      const q = B.params(p, p.anim, Wd.ball);
      const Wm = B.pose(p, q, null, buf);
      const L = lookOf(p);
      posed.push({ p, buf, L, kit, chest: m4.clone ? m4.clone(Wm[1]) : Float32Array.from(Wm[1]), thighL: Float32Array.from(Wm[3]) });
      SK.bones(buf);
      const hair = p.hair || [0.1, 0.08, 0.06];
      SK.setV('uSkin', GF.S.hexToRgb(SKIN[L.skinI]));
      SK.setV('uShorts', kit.shortsRgb); SK.setV('uSocks', kit.socksRgb);
      SK.setV('uBand', kit.trimRgb || kit.shortsRgb);
      SK.setV('uBoot', p.gloves ? [0.95, 0.45, 0.1] : GF.S.hexToRgb(L.boot));
      SK.setV('uSole', L.boot === '#f5f5f5' ? [0.12, 0.12, 0.14] : [0.95, 0.95, 0.95]);
      SK.setV('uGlove', p.gloves ? kit.gloveRgb : [0.06, 0.06, 0.07]);
      SK.setV('uHair', hair);
      SK.setV('uHairTip', L.st === 7 && L.tip ? [0.85, 0.66, 0.32] : hair);
      SK.tex(0, kit.tex2);
      SK.tex(1, faceTexture(L.skinI, hair, L.beard, L.eye, L.brow));
      const ghost = p.ghost;
      if (ghost) { R.blend(true, false); SK.alpha(0.5); }
      SK.draw(bodyMesh(L.longSleeve, L.gloves));
      const hm = hairMesh(L.st);
      if (hm) SK.draw(hm);
      if (ghost) { R.blend(false); SK.alpha(1); }
    }
    // floodlight shadows: one soft shadow per corner light (each pixel darkened once per light)
    R.shadowPass(true);
    const dirs = low ? 1 : shadowMats.length;
    for (let k = 0; k < dirs; k++) {
      R.stencilClear();
      SK.pre(shadowMats[k]);
      SK.flat(0, 0, 0, shadowDirs[k][3] * (low ? 1.2 : 1));
      for (const e of posed) {
        if (e.p.ghost) continue;
        SK.bones(e.buf);
        SK.draw(bodyMesh(e.L.longSleeve, e.L.gloves));
        const hm = hairMesh(e.L.st); if (hm) SK.draw(hm);
      }
    }
    SK.flat(0, 0, 0, 0); SK.pre(null);
    R.shadowPass(false);
    SK.end();
    return posed;
  };
  // numbers on shirts and shorts (static shader, after the skinned pass)
  B.drawNumbers = function (posed, nameTex, quad) {
    R.blend(true, false);
    const mt = m4.create(), t2 = m4.create();
    for (const e of posed) {
      const p = e.p, look = p.look || {};
      if (p.ghost || look.name == null) continue;
      m4.trs(t2, 0, 0.13, -0.15, Math.PI, 0.1, 0, 0.27, 0.27, 1);
      m4.mul(mt, e.chest, t2);
      R.draw(quad, mt, [1, 1, 1], nameTex(look.name, p.num | 0, e.kit.numCss, e.kit.numOutline), { unlit: 0.2 });
      m4.trs(t2, 0.045, -0.1, 0.112, 0.25, 0.08, 0, 0.065, 0.065, 1);
      m4.mul(mt, e.thighL, t2);
      R.draw(quad, mt, [1, 1, 1], shortsNumber(p.num | 0, e.kit.numCss), { unlit: 0.2 });
    }
    R.blend(false);
  };
})(window.GF);
