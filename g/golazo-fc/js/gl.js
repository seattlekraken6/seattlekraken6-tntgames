/* Golazo FC — tiny dependency-free WebGL renderer */
(function (GF) {
  const { m4 } = GF;
  const R = {};
  let gl, prog, loc = {};
  const viewProj = m4.create();
  R.viewProj = viewProj;
  R.view = m4.create();
  R.proj = m4.create();
  R.cam = { x: 0, y: 30, z: 50 };

  const VS = `
attribute vec3 aPos; attribute vec3 aNorm; attribute vec2 aUV;
uniform mat4 uModel; uniform mat4 uVP; uniform mat3 uNM; uniform vec2 uUVOff; uniform vec2 uUVScale;
varying vec3 vNorm; varying vec2 vUV; varying vec3 vWorld;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vWorld = w.xyz;
  vNorm = uNM * aNorm;
  vUV = aUV * uUVScale + uUVOff;
  gl_Position = uVP * w;
}`;
  const FS = `
precision mediump float;
varying vec3 vNorm; varying vec2 vUV; varying vec3 vWorld;
uniform vec4 uColor; uniform sampler2D uTex; uniform float uUseTex; uniform float uUnlit;
uniform vec3 uLight; uniform vec3 uCam; uniform vec3 uFog; uniform vec2 uFogR;
uniform vec3 uSky; uniform vec3 uGround; uniform vec3 uSun; uniform float uSpecK; uniform float uRim; uniform float uExpo;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
void main(){
  vec4 c = uColor;
  if (uUseTex > 0.5) c *= texture2D(uTex, vUV);
  if (c.a < 0.02) discard;
  if (uUnlit > 0.99) { gl_FragColor = c; return; }
  vec3 base = pow(c.rgb, vec3(2.2));
  vec3 n = normalize(vNorm);
  vec3 v = normalize(uCam - vWorld);
  float diff = max(dot(n, uLight), 0.0);
  vec3 amb = mix(uGround, uSky, n.y * 0.5 + 0.5);
  vec3 h = normalize(uLight + v);
  float spec = pow(max(dot(n, h), 0.0), 28.0) * uSpecK;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * uRim;
  vec3 lit = base * (amb + uSun * diff) + uSun * spec + vec3(rim) * uSky * 2.5;
  vec3 col = pow(aces(lit * uExpo), vec3(1.0 / 2.2));
  col = mix(col, c.rgb, uUnlit);
  float d = length(uCam - vWorld);
  float f = clamp((d - uFogR.x) / (uFogR.y - uFogR.x), 0.0, 1.0);
  gl_FragColor = vec4(mix(col, uFog, f * 0.6), c.a);
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  R.init = function (canvas) {
    gl = canvas.getContext('webgl', { antialias: true, alpha: false, stencil: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) gl = canvas.getContext('experimental-webgl');
    if (!gl) throw new Error('WebGL not supported');
    R.gl = gl;
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    ['aPos', 'aNorm', 'aUV'].forEach((n) => (loc[n] = gl.getAttribLocation(prog, n)));
    ['uModel', 'uVP', 'uColor', 'uTex', 'uUseTex', 'uUnlit', 'uLight', 'uCam', 'uFog', 'uFogR', 'uUVOff', 'uUVScale', 'uSky', 'uGround', 'uSun', 'uSpecK', 'uRim', 'uExpo', 'uNM'].forEach(
      (n) => (loc[n] = gl.getUniformLocation(prog, n))
    );
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    R.aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    R.setLighting({ light: [0.35, 0.85, 0.4], sky: [0.3, 0.34, 0.44], ground: [0.1, 0.13, 0.08], sun: [1.3, 1.24, 1.12], fog: [0.05, 0.07, 0.12], fogR: [110, 300], expo: 1.0 });
    gl.uniform1f(loc.uSpecK, 0.25); gl.uniform1f(loc.uRim, 0.0);
    gl.uniform2f(loc.uUVOff, 0, 0);
    gl.uniform2f(loc.uUVScale, 1, 1);
    gl.uniform1i(loc.uTex, 0);
    R.white = R.texture(makeCanvas(2, 2, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 2, 2); }), false);
  };

  R.setLighting = function (L) {
    R.light = L;
    const ll = Math.hypot(...L.light);
    R.lightDir = L.light.map((v) => v / ll);
    gl.uniform3f(loc.uLight, R.lightDir[0], R.lightDir[1], R.lightDir[2]);
    gl.uniform3f(loc.uSky, ...L.sky); gl.uniform3f(loc.uGround, ...L.ground); gl.uniform3f(loc.uSun, ...L.sun);
    gl.uniform3f(loc.uFog, ...L.fog); gl.uniform2f(loc.uFogR, ...L.fogR); gl.uniform1f(loc.uExpo, L.expo);
  };
  // lathe: profile(t) -> [radius, y] for t in 0..1, swept around y. u wraps around (0 = facing +z), v = t
  R.latheMesh = function (profile, seg = 16, rings = 12) {
    const P = [], N = [], U = [], I = [];
    const pts = [];
    for (let r = 0; r <= rings; r++) pts.push(profile(r / rings));
    for (let r = 0; r <= rings; r++) {
      const [rad, y] = pts[r];
      const a = pts[Math.max(0, r - 1)], b = pts[Math.min(rings, r + 1)];
      let dy = b[1] - a[1], dr = b[0] - a[0];
      // outward normal in (r, y) plane is (dy, -dr) for a profile running in +y; sign fixed below
      let nr = dy, ny = -dr; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
      if (nr < 0 || (nr === 0 && ny === 0)) { nr = -nr; ny = -ny; }
      for (let s2 = 0; s2 <= seg; s2++) {
        const ang = (s2 / seg) * Math.PI * 2;
        const sx = Math.sin(ang), cz = Math.cos(ang);
        P.push(sx * rad, y, cz * rad); N.push(sx * nr, ny, cz * nr); U.push(s2 / seg, r / rings);
      }
    }
    for (let r = 0; r < rings; r++)
      for (let s2 = 0; s2 < seg; s2++) {
        const a = r * (seg + 1) + s2, b = a + seg + 1;
        const up = pts[r + 1][1] >= pts[r][1];
        if (up) I.push(a, a + 1, b, b, a + 1, b + 1); else I.push(a, b, a + 1, a + 1, b, b + 1);
      }
    return R.mesh(P, N, U, I);
  };
  R.setMat = function (spec, rim) { gl.uniform1f(loc.uSpecK, spec); gl.uniform1f(loc.uRim, rim); };
  // stencil-limited flat shadows: each pixel darkened once
  R.shadowPass = function (on) {
    if (on) {
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2);
    } else {
      gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
  };
  function makeCanvas(w, h, draw) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    return cv;
  }
  R.makeCanvas = makeCanvas;

  R.texture = function (canvas, mip = true, repeat = false) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    const pot = (canvas.width & (canvas.width - 1)) === 0 && (canvas.height & (canvas.height - 1)) === 0;
    if (mip && pot) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (R.aniso) gl.texParameterf(gl.TEXTURE_2D, R.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(R.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const wrap = repeat && pot ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };

  R.mesh = function (pos, norm, uv, idx) {
    const m = { count: idx.length };
    m.pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.pb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.STATIC_DRAW);
    m.nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.nb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(norm), gl.STATIC_DRAW);
    m.ub = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, m.ub); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    m.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    return m;
  };

  // ---------- primitive builders ----------
  R.boxMesh = function () {
    const P = [], N = [], U = [], I = [];
    const faces = [
      [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
      [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
      [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    ];
    faces.forEach(([n, u, v]) => {
      const b = P.length / 3;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, c]) => {
        P.push((n[0] + u[0] * a + v[0] * c) * 0.5, (n[1] + u[1] * a + v[1] * c) * 0.5, (n[2] + u[2] * a + v[2] * c) * 0.5);
        N.push(...n);
        U.push((a + 1) / 2, (c + 1) / 2);
      });
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    return R.mesh(P, N, U, I);
  };
  R.sphereMesh = function (seg = 14, rings = 10) {
    const P = [], N = [], U = [], I = [];
    for (let r = 0; r <= rings; r++) {
      const th = (r / rings) * Math.PI;
      for (let s = 0; s <= seg; s++) {
        const ph = (s / seg) * Math.PI * 2;
        const x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph);
        P.push(x, y, z); N.push(x, y, z); U.push(s / seg, 1 - r / rings);
      }
    }
    for (let r = 0; r < rings; r++)
      for (let s = 0; s < seg; s++) {
        const a = r * (seg + 1) + s, b = a + seg + 1;
        I.push(a, a + 1, b, b, a + 1, b + 1);
      }
    return R.mesh(P, N, U, I);
  };
  // cylinder along +y from 0..1, radius 1
  R.cylMesh = function (seg = 12, capped = true) {
    const P = [], N = [], U = [], I = [];
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      P.push(x, 0, z, x, 1, z); N.push(x, 0, z, x, 0, z); U.push(s / seg, 0, s / seg, 1);
    }
    for (let s = 0; s < seg; s++) { const a = s * 2; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    if (capped) {
      [0, 1].forEach((top) => {
        const c = P.length / 3; P.push(0, top, 0); N.push(0, top ? 1 : -1, 0); U.push(0.5, 0.5);
        for (let s = 0; s <= seg; s++) {
          const a = (s / seg) * Math.PI * 2; P.push(Math.cos(a), top, Math.sin(a)); N.push(0, top ? 1 : -1, 0); U.push(0.5, 0.5);
        }
        for (let s = 0; s < seg; s++) top ? I.push(c, c + s + 2, c + s + 1) : I.push(c, c + s + 1, c + s + 2);
      });
    }
    return R.mesh(P, N, U, I);
  };
  // flat quad on XZ plane, centered, size 1, normal +y
  R.planeMesh = function () {
    return R.mesh([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 1, 1, 1, 1, 0, 0, 0], [0, 2, 1, 0, 3, 2]);
  };
  // vertical quad on XY plane, normal +z, size 1, bottom at y=0
  R.quadMesh = function () {
    return R.mesh([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 0, 1, 0, 1, 1, 0, 1], [0, 1, 2, 0, 2, 3]);
  };

  // ---------- frame ----------
  R.resize = function (canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, R.dprCap || 2);
    const w = Math.floor(canvas.clientWidth * dpr), h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    R.w = canvas.clientWidth; R.h = canvas.clientHeight;
  };
  R.setCamera = function (ex, ey, ez, tx, ty, tz, fovDeg) {
    const aspect = R.w / Math.max(1, R.h);
    m4.perspective(R.proj, (fovDeg * Math.PI) / 180, aspect, 0.5, 600);
    m4.lookAt(R.view, ex, ey, ez, tx, ty, tz);
    m4.mul(viewProj, R.proj, R.view);
    R.cam.x = ex; R.cam.y = ey; R.cam.z = ez;
    gl.uniformMatrix4fv(loc.uVP, false, viewProj);
    gl.uniform3f(loc.uCam, ex, ey, ez);
  };
  R.clear = function (r, g, b) {
    gl.clearColor(r, g, b, 1);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  };
  // inverse-transpose of the model's upper 3x3 (keeps lighting right on squashed limbs)
  const NM = new Float32Array(9);
  function normalMat(m) {
    // M (columns): c0=(a,b,c) c1=(d,e,f) c2=(g,h,i); store cofactor(M)/det column-major
    const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
    const C00 = e * i - h * f, C01 = -(b * i - h * c), C02 = b * f - e * c;
    const C10 = -(d * i - g * f), C11 = a * i - g * c, C12 = -(a * f - d * c);
    const C20 = d * h - g * e, C21 = -(a * h - g * b), C22 = a * e - d * b;
    let det = a * C00 + d * C01 + g * C02; if (Math.abs(det) < 1e-12) det = 1e-12;
    const k = 1 / det;
    NM[0] = C00 * k; NM[1] = C10 * k; NM[2] = C20 * k;
    NM[3] = C01 * k; NM[4] = C11 * k; NM[5] = C21 * k;
    NM[6] = C02 * k; NM[7] = C12 * k; NM[8] = C22 * k;
  }
  let curMesh = null, curTex = null;
  R.beginFrame = function () { curMesh = null; curTex = null; R.drawCalls = 0; };
  R.draw = function (mesh, model, color, tex, opts) {
    if (curMesh !== mesh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pb); gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nb); gl.enableVertexAttribArray(loc.aNorm); gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.ub); gl.enableVertexAttribArray(loc.aUV); gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib);
      curMesh = mesh;
    }
    const t = tex || R.white;
    if (curTex !== t) { gl.bindTexture(gl.TEXTURE_2D, t); curTex = t; }
    gl.uniform1f(loc.uUseTex, tex ? 1 : 0);
    gl.uniform1f(loc.uUnlit, opts && opts.unlit ? opts.unlit : 0);
    if (opts && opts.uv) gl.uniform2f(loc.uUVOff, opts.uv[0], opts.uv[1]);
    if (opts && opts.uvs) gl.uniform2f(loc.uUVScale, opts.uvs[0], opts.uvs[1]);
    gl.uniformMatrix4fv(loc.uModel, false, model);
    normalMat(model);
    gl.uniformMatrix3fv(loc.uNM, false, NM);
    gl.uniform4f(loc.uColor, color[0], color[1], color[2], color.length > 3 ? color[3] : 1);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    if (opts && opts.uv) gl.uniform2f(loc.uUVOff, 0, 0);
    if (opts && opts.uvs) gl.uniform2f(loc.uUVScale, 1, 1);
    R.drawCalls++;
  };
  R.blend = function (on, depthWrite = !on) {
    if (on) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
    gl.depthMask(depthWrite);
  };
  R.cull = function (on) { if (on) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); };
  // world -> screen (CSS px). returns null if behind camera
  R.project = function (x, y, z) {
    const p = m4.transformPoint(viewProj, x, y, z);
    if (p.w <= 0.1) return null;
    return { x: (p.x * 0.5 + 0.5) * R.w, y: (1 - (p.y * 0.5 + 0.5)) * R.h, depth: p.w };
  };
  GF.R = R;
})(window.GF);
