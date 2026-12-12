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
uniform mat4 uModel; uniform mat4 uVP; uniform vec2 uUVOff; uniform vec2 uUVScale;
varying vec3 vNorm; varying vec2 vUV; varying vec3 vWorld;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vWorld = w.xyz;
  vNorm = mat3(uModel) * aNorm;
  vUV = aUV * uUVScale + uUVOff;
  gl_Position = uVP * w;
}`;
  const FS = `
precision mediump float;
varying vec3 vNorm; varying vec2 vUV; varying vec3 vWorld;
uniform vec4 uColor; uniform sampler2D uTex; uniform float uUseTex; uniform float uUnlit;
uniform vec3 uLight; uniform vec3 uCam; uniform vec3 uFog; uniform vec2 uFogR;
void main(){
  vec4 c = uColor;
  if (uUseTex > 0.5) c *= texture2D(uTex, vUV);
  if (c.a < 0.02) discard;
  vec3 n = normalize(vNorm);
  float diff = max(dot(n, uLight), 0.0);
  vec3 v = normalize(uCam - vWorld);
  vec3 h = normalize(uLight + v);
  float spec = pow(max(dot(n, h), 0.0), 24.0) * 0.18;
  vec3 lit = c.rgb * (0.48 + 0.62 * diff) + vec3(spec);
  vec3 col = mix(lit, c.rgb, uUnlit);
  float d = length(uCam - vWorld);
  float f = clamp((d - uFogR.x) / (uFogR.y - uFogR.x), 0.0, 1.0);
  gl_FragColor = vec4(mix(col, uFog, f * 0.75), c.a);
}`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  R.init = function (canvas) {
    gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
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
    ['uModel', 'uVP', 'uColor', 'uTex', 'uUseTex', 'uUnlit', 'uLight', 'uCam', 'uFog', 'uFogR', 'uUVOff', 'uUVScale'].forEach(
      (n) => (loc[n] = gl.getUniformLocation(prog, n))
    );
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    R.aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    const l = [0.35, 0.85, 0.4], ll = Math.hypot(...l);
    gl.uniform3f(loc.uLight, l[0] / ll, l[1] / ll, l[2] / ll);
    gl.uniform3f(loc.uFog, 0.05, 0.07, 0.12);
    gl.uniform2f(loc.uFogR, 90, 260);
    gl.uniform2f(loc.uUVOff, 0, 0);
    gl.uniform2f(loc.uUVScale, 1, 1);
    gl.uniform1i(loc.uTex, 0);
    R.white = R.texture(makeCanvas(2, 2, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 2, 2); }), false);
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
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  };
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
