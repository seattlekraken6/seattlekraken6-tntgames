/* Golazo FC — small math helpers (vectors are plain {x,y,z} or arrays for matrices) */
window.GF = window.GF || {};
(function (GF) {
  const M = {};
  M.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  M.lerp = (a, b, t) => a + (b - a) * t;
  M.rand = (a, b) => a + Math.random() * (b - a);
  M.randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  M.gauss = () => {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  M.len2 = (x, z) => Math.sqrt(x * x + z * z);
  M.dist2 = (a, b) => Math.sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
  M.angleDiff = (a, b) => {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  M.approach = (cur, target, maxStep) => {
    const d = target - cur;
    if (Math.abs(d) <= maxStep) return target;
    return cur + Math.sign(d) * maxStep;
  };
  // distance from point p to segment a-b on the ground plane; also returns t along segment
  M.segDist = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az;
    const l2 = dx * dx + dz * dz || 1e-6;
    let t = ((px - ax) * dx + (pz - az) * dz) / l2;
    t = M.clamp(t, 0, 1);
    const cx = ax + dx * t, cz = az + dz * t;
    return { d: Math.sqrt((px - cx) ** 2 + (pz - cz) ** 2), t };
  };

  // ---------- mat4 (column-major Float32Array) ----------
  const m4 = {};
  m4.create = () => {
    const o = new Float32Array(16);
    o[0] = o[5] = o[10] = o[15] = 1;
    return o;
  };
  m4.identity = (o) => {
    o.fill(0);
    o[0] = o[5] = o[10] = o[15] = 1;
    return o;
  };
  m4.mul = (o, a, b) => {
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
    for (let i = 0; i < 4; i++) {
      const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
      o[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
      o[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
      o[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
      o[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
    }
    return o;
  };
  m4.perspective = (o, fovy, aspect, near, far) => {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    o.fill(0);
    o[0] = f / aspect;
    o[5] = f;
    o[10] = (far + near) * nf;
    o[11] = -1;
    o[14] = 2 * far * near * nf;
    return o;
  };
  m4.lookAt = (o, ex, ey, ez, cx, cy, cz) => {
    let zx = ex - cx, zy = ey - cy, zz = ez - cz;
    let l = Math.hypot(zx, zy, zz) || 1;
    zx /= l; zy /= l; zz /= l;
    let xx = zz * 1 - 0 * zy, xy = 0 * zx - zz * 0, xz = 0 * zy - 1 * zx; // up=(0,1,0): x = up × z
    xx = 1 * zz - 0 * zy; xy = 0 * zx - 0 * zz; xz = 0 * zy - 1 * zx;
    l = Math.hypot(xx, xy, xz) || 1;
    xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    o[0] = xx; o[1] = yx; o[2] = zx; o[3] = 0;
    o[4] = xy; o[5] = yy; o[6] = zy; o[7] = 0;
    o[8] = xz; o[9] = yz; o[10] = zz; o[11] = 0;
    o[12] = -(xx * ex + xy * ey + xz * ez);
    o[13] = -(yx * ex + yy * ey + yz * ez);
    o[14] = -(zx * ex + zy * ey + zz * ez);
    o[15] = 1;
    return o;
  };
  // translation * rotY * rotX * rotZ * scale
  m4.trs = (o, tx, ty, tz, ry, rx, rz, sx, sy, sz) => {
    const cy = Math.cos(ry), syv = Math.sin(ry);
    const cx = Math.cos(rx), sxv = Math.sin(rx);
    const cz = Math.cos(rz), szv = Math.sin(rz);
    // R = Ry * Rx * Rz
    const r00 = cy * cz + syv * sxv * szv, r01 = -cy * szv + syv * sxv * cz, r02 = syv * cx;
    const r10 = cx * szv, r11 = cx * cz, r12 = -sxv;
    const r20 = -syv * cz + cy * sxv * szv, r21 = syv * szv + cy * sxv * cz, r22 = cy * cx;
    o[0] = r00 * sx; o[1] = r10 * sx; o[2] = r20 * sx; o[3] = 0;
    o[4] = r01 * sy; o[5] = r11 * sy; o[6] = r21 * sy; o[7] = 0;
    o[8] = r02 * sz; o[9] = r12 * sz; o[10] = r22 * sz; o[11] = 0;
    o[12] = tx; o[13] = ty; o[14] = tz; o[15] = 1;
    return o;
  };
  m4.transformPoint = (m, x, y, z) => {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return {
      x: (m[0] * x + m[4] * y + m[8] * z + m[12]) / w,
      y: (m[1] * x + m[5] * y + m[9] * z + m[13]) / w,
      z: (m[2] * x + m[6] * y + m[10] * z + m[14]) / w,
      w,
    };
  };
  GF.M = M;
  GF.m4 = m4;
})(window.GF);
