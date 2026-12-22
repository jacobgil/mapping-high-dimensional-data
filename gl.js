// The 3-D world (three.js), point clouds, sheets, and small linear-algebra helpers. Units: a sheet is about 2.6 wide.
(function () {
  const F = (window.F = window.F || {});

  // The world: a dusk sky, a dark floor, a perspective camera. Clouds of points are drawn with one shader that
  // blends two sets of positions and two sets of colours, so every transition runs on the graphics card.
  const VS = `
attribute vec3 a0; attribute vec3 a1; attribute vec3 c0; attribute vec3 c1; attribute float dl;
uniform float uT, uSpread, uSize, uPx, uColor;
varying vec3 vC;
void main() {
  float t = clamp(uT * (1.0 + uSpread) - dl * uSpread, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vec4 mv = modelViewMatrix * vec4(mix(a0, a1, t), 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.5, uSize * uPx / -mv.z);
  vC = mix(c0, c1, uColor);
}`;
  const FS = `
precision mediump float;
uniform float uAlpha; varying vec3 vC;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.1, d) * uAlpha;
  gl_FragColor = vec4(vC * a, a);
}`;

  F.World = class {
    constructor(canvas) {
      const T = window.THREE; this.ok = !!T; if (!T) return;
      try { this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: false }); } catch (e) { this.ok = false; return; }
      this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(38, 1, 0.05, 200);
      // Deep space: a near-black sky with a thin cold band at the horizon, stars, and a glowing grid to the horizon.
      const sky = new T.Mesh(new T.SphereGeometry(90, 32, 16), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `precision mediump float; varying vec3 vP;
          void main(){ float h = normalize(vP).y; vec3 top = vec3(0.004, 0.008, 0.022), mid = vec3(0.012, 0.035, 0.085), glow = vec3(0.1, 0.5, 0.72);
            vec3 c = mix(mid, top, smoothstep(0.0, 0.5, h)); c = mix(c, glow, exp(-abs(h) * 60.0) * 0.2);
            c = mix(c, vec3(0.004, 0.008, 0.02), smoothstep(0.0, -0.06, h)); gl_FragColor = vec4(c, 1.0); }`,
      }));
      this.scene.add(sky);
      const r = F.rng(3), sp = new Float32Array(2600 * 3);
      for (let i = 0; i < 2600; i++) { const a = r() * 6.2832, y = 0.02 + r() * 0.98, q = Math.sqrt(1 - y * y); sp.set([Math.cos(a) * q * 80, y * 80, Math.sin(a) * q * 80], i * 3); }
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
      this.stars = new T.Points(sg, new T.PointsMaterial({ color: 0xbfe6ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7, depthWrite: false, fog: false })); this.scene.add(this.stars);
      this.grid = new T.GridHelper(120, 120, 0x37e0ff, 0x37e0ff); this.grid.position.y = -1.4;
      this.grid.material.transparent = true; this.grid.material.opacity = 0.22; this.grid.material.depthWrite = false; this.scene.add(this.grid);
      this.scene.fog = new T.Fog(0x01040a, 7, 46);
      // Glow: bloom, when its scripts loaded.
      if (T.EffectComposer && T.UnrealBloomPass && T.RenderPass) {
        try {
          this.composer = new T.EffectComposer(this.r); this.composer.addPass(new T.RenderPass(this.scene, this.cam));
          this.bloom = new T.UnrealBloomPass(new T.Vector2(256, 256), 0.5, 0.45, 0.32); this.composer.addPass(this.bloom);
        } catch (e) { this.composer = null; }
      }
      this.canvas = canvas;
    }
    resize(w, h, dpr) { if (!this.ok) return; this.r.setPixelRatio(1); this.r.setSize(w, h, false); if (this.composer) this.composer.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.h = h; this.dpr = dpr; }
    fov(f) { if (this.ok && Math.abs(this.cam.fov - f) > 0.01) { this.cam.fov = f; this.cam.updateProjectionMatrix(); } }
    // Camera at `pos` looking at `at`. On tall screens it steps back so the same width stays in view.
    look(pos, at, up) {
      const c = this.cam, k = Math.max(1, 1.25 / c.aspect);
      c.position.set(at[0] + (pos[0] - at[0]) * k, at[1] + (pos[1] - at[1]) * k, at[2] + (pos[2] - at[2]) * k);
      c.up.set(...(up || [0, 1, 0])); c.lookAt(at[0], at[1], at[2]); c.updateMatrixWorld();
    }
    render() { if (!this.ok) return; if (this.composer) this.composer.render(); else this.r.render(this.scene, this.cam); }
  };

  F.Cloud = class {
    constructor(world) {
      const T = window.THREE; this.world = world; if (!world.ok) return;
      this.geo = new T.BufferGeometry();
      this.mat = new T.ShaderMaterial({
        vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, depthTest: false,
        blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
        uniforms: { uT: { value: 1 }, uSpread: { value: 0 }, uSize: { value: 0.02 }, uPx: { value: 1000 }, uColor: { value: 1 }, uAlpha: { value: 1 } },
      });
      this.obj = new T.Points(this.geo, this.mat); this.obj.frustumCulled = false; this.obj.visible = false; world.scene.add(this.obj);
    }
    // Float32Arrays: a0/a1/c0/c1 are n*3, dl is n. `dynamic` marks positions that change every frame.
    set(d) {
      if (!this.geo) return; const T = window.THREE;
      for (const k of ['a0', 'a1', 'c0', 'c1', 'dl']) if (d[k]) {
        const at = this.geo.getAttribute(k);
        if (at && at.array.length === d[k].length) { at.array.set(d[k]); at.needsUpdate = true; }
        else { const b = new T.BufferAttribute(d[k], k === 'dl' ? 1 : 3); if (d.dynamic) b.setUsage(T.DynamicDrawUsage); this.geo.setAttribute(k, b); if (k === 'a1') this.geo.setAttribute('position', b); }
      }
      const n = this.geo.getAttribute('a1').count;
      for (const k of ['a0', 'c0', 'c1']) if (!this.geo.getAttribute(k)) this.geo.setAttribute(k, k === 'a0' ? this.geo.getAttribute('a1') : new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      if (!this.geo.getAttribute('c1') || !d.c1 && !this.geo.getAttribute('c1')) this.geo.setAttribute('c1', this.geo.getAttribute('c0'));
      if (!this.geo.getAttribute('dl')) this.geo.setAttribute('dl', new T.BufferAttribute(new Float32Array(n), 1));
      this.obj.visible = true;
    }
    // o: t, spread, size (world units), color (0..1 blend of the two colour sets), alpha
    draw(o) {
      if (!this.mat) return; const u = this.mat.uniforms, w = this.world;
      u.uT.value = o.t ?? 1; u.uSpread.value = o.spread ?? 0; u.uSize.value = o.size ?? 0.02; u.uColor.value = o.color ?? 1; u.uAlpha.value = o.alpha ?? 1;
      u.uPx.value = w.h / (2 * Math.tan((w.cam.fov * Math.PI) / 360));
      this.obj.visible = (o.alpha ?? 1) > 0.003;
    }
    dispose() { if (!this.geo) return; this.world.scene.remove(this.obj); this.geo.dispose(); this.mat.dispose(); }
  };

  // A sheet: the flat surface a map is printed on. Lies in the plane spanned by its local x and z, normal y.
  F.Sheet = class {
    constructor(world, w = 2.6, h = 2.6, color = 0x37e0ff) {
      const T = window.THREE; this.world = world; if (!world.ok) return;
      this.g = new T.Group(); this.w = w; this.h = h;
      this.fill = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.05, side: T.DoubleSide, depthWrite: false }));
      this.fill.rotation.x = -Math.PI / 2; this.g.add(this.fill);
      const pts = [], n = 8;
      for (let i = 0; i <= n; i++) { const x = -w / 2 + (w * i) / n, z = -h / 2 + (h * i) / n; pts.push(x, 0, -h / 2, x, 0, h / 2, -w / 2, 0, z, w / 2, 0, z); }
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      this.grid = new T.LineSegments(lg, new T.LineBasicMaterial({ color, transparent: true, opacity: 0.1, depthWrite: false })); this.g.add(this.grid);
      const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute([-w / 2, 0, -h / 2, w / 2, 0, -h / 2, w / 2, 0, h / 2, -w / 2, 0, h / 2], 3));
      this.edge = new T.LineLoop(bg, new T.LineBasicMaterial({ color, transparent: true, opacity: 0.55 })); this.g.add(this.edge);
      world.scene.add(this.g);
    }
    // Place the sheet: centre c, in-plane axes ex and ez (unit vectors), so its normal is ex x ez (or the reverse).
    place(c, ex, ez, alpha = 1) {
      if (!this.g) return; const T = window.THREE, ey = F.v3.cross(ez, ex);
      const m = new T.Matrix4().makeBasis(new T.Vector3(...ex), new T.Vector3(...ey), new T.Vector3(...ez)); m.setPosition(c[0], c[1], c[2]);
      this.g.matrix.copy(m); this.g.matrixAutoUpdate = false; this.g.matrixWorldNeedsUpdate = true;
      this.fill.material.opacity = 0.05 * alpha; this.grid.material.opacity = 0.16 * alpha; this.edge.material.opacity = 0.9 * alpha; this.g.visible = alpha > 0.003;
    }
    dispose() { if (this.g) this.world.scene.remove(this.g); }
  };

  // 3x3 matrices as row-major arrays of 9; vectors as [x, y, z].
  const m3 = (F.m3 = {
    I: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    mul: (a, b) => { const r = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return r; },
    vec: (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]],
    rotX: (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; },
    rotY: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; },
    rotZ: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; },
    rows: (a, b, c) => [...a, ...b, ...c],
    // blend two rotations and re-orthonormalise (rows)
    mix: (a, b, t) => {
      const r = a.map((v, i) => v + (b[i] - v) * t);
      let x = v3.norm(r.slice(0, 3)), y = r.slice(3, 6);
      y = v3.norm(v3.sub(y, v3.scale(x, v3.dot(x, y))));
      return [...x, ...y, ...v3.cross(x, y)];
    },
  });
  const v3 = (F.v3 = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]), norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  });

  // Eigenvectors of a symmetric 3x3 matrix (Jacobi), largest eigenvalue first. Returns {val: [3], vec: [[3],[3],[3]]}.
  F.eig3 = function (A) {
    const a = [A.slice(0, 3), A.slice(3, 6), A.slice(6, 9)].map((r) => r.slice());
    const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let sweep = 0; sweep < 40; sweep++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (Math.abs(a[p][q]) < 1e-14) continue;
      const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]), c = Math.cos(th), s = Math.sin(th);
      for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
      for (let k = 0; k < 3; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; }
    }
    const o = [0, 1, 2].sort((i, j) => a[j][j] - a[i][i]);
    return { val: o.map((i) => a[i][i]), vec: o.map((i) => [V[0][i], V[1][i], V[2][i]]) };
  };
  // Covariance (row-major 9) and mean of points stored as a flat n*3 array.
  F.cov3 = function (P) {
    const n = P.length / 3, m = [0, 0, 0], C = new Array(9).fill(0);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) m[k] += P[i * 3 + k] / n;
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a * 3 + b] += (P[i * 3 + a] - m[a]) * (P[i * 3 + b] - m[b]) / n;
    return { C, mean: m };
  };

  // Seeded random numbers (mulberry32) and a normal sampler.
  F.rng = function (seed) {
    let s = seed >>> 0;
    const u = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    u.normal = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
    return u;
  };
  F.ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  F.easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  F.seg = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)));          // progress of the sub-interval [a, b] of a beat
  F.hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
})();
