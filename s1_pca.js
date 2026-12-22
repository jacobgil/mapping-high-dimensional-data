// 1901, principal components: the sheet of closest fit. A cloud floats above the table; a line, then a second,
// then the sheet they span; every point drops onto it. The verdict: the sheet is a shadow.
(function () {
  const F = window.F, { seg, ease, v3 } = F;
  const C0 = [0, 1.2, 0], N = 2600, PAPER = [0.95, 0.92, 0.84], UP = F.hex('#ffb454'), DOWN = F.hex('#5fb0ff');

  function build() {
    const r = F.rng(11), e1 = v3.norm([1, 0.22, 0.3]);
    let e3 = [-0.3, 1, 0.28]; e3 = v3.norm(v3.sub(e3, v3.scale(e1, v3.dot(e1, e3)))); const e2 = v3.cross(e3, e1);
    const P = new Float32Array(N * 3), side = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      side[i] = i % 2; const a = r.normal() * 0.8, b = r.normal() * 0.46, c = (side[i] ? 0.2 : -0.2) + r.normal() * 0.04;
      for (let k = 0; k < 3; k++) P[i * 3 + k] = a * e1[k] + b * e2[k] + c * e3[k];
    }
    const { C } = F.cov3(P), E = F.eig3(C);
    let pc1 = E.vec[0], pc2 = E.vec[1]; if (pc1[0] < 0) pc1 = v3.scale(pc1, -1); if (pc2[2] < 0) pc2 = v3.scale(pc2, -1);
    let n = v3.cross(pc2, pc1); if (n[1] < 0) n = v3.scale(n, -1);
    const a0 = new Float32Array(N * 3), a1 = new Float32Array(N * 3), c0 = new Float32Array(N * 3), c1 = new Float32Array(N * 3), dl = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], h = v3.dot(p, n), q = v3.sub(p, v3.scale(n, h));
      for (let k = 0; k < 3; k++) { a0[i * 3 + k] = C0[k] + p[k]; a1[i * 3 + k] = C0[k] + q[k]; }
      c0.set(PAPER, i * 3); c1.set(h > 0 ? UP : DOWN, i * 3); dl[i] = r();
    }
    return { a0, a1, c0, c1, dl, C, lam: E.val, pc1, pc2, n };
  }
  const along = (C, d) => { const w = F.m3.vec(C, d); return v3.dot(d, w); };
  // The k nearest points to point i in a position array.
  function nearest(P, i, k = 10) {
    const best = [], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    for (let j = 0; j < N; j++) if (j !== i) {
      const d = (P[j * 3] - x) ** 2 + (P[j * 3 + 1] - y) ** 2 + (P[j * 3 + 2] - z) ** 2;
      if (best.length < k || d < best[k - 1][0]) { let q = best.length < k ? best.push([d, j]) - 1 : k - 1; best[q] = [d, j]; while (q > 0 && best[q - 1][0] > d) { [best[q - 1], best[q]] = [best[q], best[q - 1]]; q--; } }
    }
    return best.map((b) => b[1]);
  }
  const D0 = build(), TOTAL = D0.lam[0] + D0.lam[1] + D0.lam[2], KEPT = Math.round((100 * (D0.lam[0] + D0.lam[1])) / TOTAL);
  // Of a point's ten nearest neighbours on the map, how many are among its true ten: averaged over a sample.
  F._pca = { get KEPT() { return KEPT; }, get REAL() { return REAL; } };
  const REAL = (() => { let s = 0; for (let i = 0; i < N; i += 13) { const t = new Set(nearest(D0.a0, i)); s += nearest(D0.a1, i).filter((j) => t.has(j)).length; } return Math.round((100 * s) / (10 * Math.ceil(N / 13))); })();
  // The sheet's frame between lying on the table (t = 0) and the plane of closest fit (t = 1).
  function frame(D, t) {
    const ex = v3.norm(v3.mix([1, 0, 0], D.pc1, t)); let ez = v3.mix([0, 0, 1], D.pc2, t);
    ez = v3.norm(v3.sub(ez, v3.scale(ex, v3.dot(ex, ez))));
    return { c: v3.mix([0, 0, 0], C0, t), ex, ez };
  }
  const orbit = (S, r = 4.5, y = 1.9, speed = 0.09, phase = 0.5) => { const a = phase + S.time * speed; return [Math.sin(a) * r, y, Math.cos(a) * r]; };

  F.film.add({
    id: 'pca', label: 'Principal components', short: 'PCA', year: '1901', color: '#37e0ff', mood: 'pca',
    init(S) {
      const D = D0, st = { D, nb: 0, sel: 0, alpha: 0, flat: 0, split: 0, l1: 0, l2: 0, d1: null, d2: null, sheet: 0, drop: 0, cam: 'orbit', k: 1 };
      st.sheet3 = S.make(new F.Sheet(S.world, 4.6, 2.9));
      st.cloud = S.make(new F.Cloud(S.world)); st.cloud.set(D);
      return st;
    },
    beats: [
      {
        dur: 4.5, cap: 'Karl Pearson asks which flat sheet lies closest to a cloud of points.',
        cards: [{ mono: 'KP', name: 'Karl Pearson', years: '1857\u20131936', role: 'University College London' }],
        on(st, S, quiet) { st.k = quiet ? 1 : 0.03; },
        tick(st, u) { st.alpha = 0.85 * ease(seg(u, 0, 0.4)); },
      },
      {
        dur: 5, hud: ['SEARCHING  AXIS 1', 'MAXIMISE  SPREAD'], cap: 'Turn a line until the points spread widest along it.',
        on(st) { st.alpha = 0.85; st.s1 = v3.norm([0.25, 0.9, -0.4]); st.tk = -1; },
        tick(st, u, S, dt) {
          const t = F.easeOut(seg(u, 0.05, 0.8)), w = Math.sin(u * 22) * 0.18 * (1 - t);
          st.l1 = ease(seg(u, 0, 0.12)); st.d1 = v3.norm(v3.add(v3.mix(st.s1, st.D.pc1, t), v3.scale(st.D.pc2, w)));
          const k = Math.floor(u * 14); if (dt && k !== st.tk && u < 0.8) { st.tk = k; F.sfx.tick(); }
          if (dt && u >= 0.8 && !st.k1) { st.k1 = 1; F.sfx.lock(); }
        },
      },
      {
        dur: 3.5, hud: ['AXIS 1  LOCKED', 'SEARCHING  AXIS 2'], cap: 'Add a second line at right angles to the first.',
        on(st) { st.l1 = 1; st.d1 = st.D.pc1; st.tk = -1; },
        tick(st, u, S, dt) {
          const a = (1 - F.easeOut(seg(u, 0.05, 0.75))) * 2.4; st.l2 = ease(seg(u, 0, 0.15));
          st.d2 = v3.norm(v3.add(v3.scale(st.D.pc2, Math.cos(a)), v3.scale(st.D.n, Math.sin(a))));
          const k = Math.floor(u * 10); if (dt && k !== st.tk && u < 0.75) { st.tk = k; F.sfx.tick(); }
          if (dt && u >= 0.75 && !st.k2) { st.k2 = 1; F.sfx.lock(); }
        },
      },
      {
        dur: 4.5, hud: ['AXIS 1  LOCKED', 'AXIS 2  LOCKED', 'PLANE  FOUND'], cap: 'The two lines span a sheet, and no other sheet lies closer to the points.',
        on(st) { st.l2 = 1; st.d2 = st.D.pc2; },
        tick(st, u, S, dt) { st.sheet = ease(seg(u, 0.05, 0.75)); if (dt && !st.w) { st.w = 1; F.sfx.whoosh(3.5); } },
      },
      {
        dur: 5.5, hud: ['PROJECTING', '3 \u2192 2 DIMENSIONS'], cap: 'Drop each point straight onto the sheet, and three dimensions become two.', math: 'C = X\u1d40X / n      C v = \u03bb v',
        on(st, S, quiet) { st.sheet = 1; st.k = quiet ? 1 : 0.035; },
        tick(st, u, S, dt) {
          st.flat = seg(u, 0.05, 0.5); st.drop = Math.sin(Math.PI * seg(u, 0.03, 0.55)); st.l1 = st.l2 = 1 - ease(seg(u, 0.45, 0.6));
          if (u > 0.55) st.cam = 'face';
          if (dt && u > 0.5 && !st.th) { st.th = 1; F.sfx.thud(); }
        },
      },
      {
        dur: 5.5, cap: 'The projection keeps the global structure.',
        sub: `The overall shape and the long axis are still there, and points that were far apart stay far apart. The sheet keeps ${KEPT}% of the total spread.`,
        verdict: { far: 'yes' },
        on(st, S, quiet) { st.flat = 1; st.cam = 'face'; st.drop = 0; st.d1 = st.D.pc1; st.d2 = st.D.pc2; st.k = quiet ? 1 : 0.035; if (!quiet) F.sfx.lock(); },
        tick(st, u) { st.l1 = st.l2 = ease(seg(u, 0.05, 0.3)); },
      },
      {
        dur: 9, cap: 'It loses much of the local structure.',
        sub: `Points that land side by side can come from opposite sides of the sheet. Only ${REAL}% of map neighbours are true neighbours. Move the pointer to pick a point.`,
        verdict: { near: 'no', far: 'yes' },
        on(st, S, quiet) { st.flat = 1; st.cam = 'face'; st.drop = 0; st.k = quiet ? 1 : 0.035; },
        tick(st, u, S, dt) {
          st.l1 = st.l2 = 1 - ease(seg(u, 0, 0.1)); st.split = ease(seg(u, 0.03, 0.2)); st.nb = ease(seg(u, 0.12, 0.25));
          if (u > 0.36) { st.cam = 'edge'; st.flat = 1 - ease(seg(u, 0.42, 0.62)); }
          if (dt && u > 0.42 && !st.so) { st.so = 1; F.sfx.sour(); }
        },
      },
      {
        dur: 4.5, cap: 'Principal component analysis.',
        sub: 'Harold Hotelling named it in 1933. Single-cell pipelines still start with it: the data is usually reduced to about 50 principal components before any other map is drawn.',
        cite: 'K. Pearson, Philosophical Magazine 2 (11), 559\u2013572 (1901). H. Hotelling, Journal of Educational Psychology 24, 417\u2013441 and 498\u2013520 (1933).',
        cards: [{ mono: 'KP', name: 'Karl Pearson', years: '1857\u20131936', role: 'University College London' }, { mono: 'HH', name: 'Harold Hotelling', years: '1895\u20131973', role: 'Columbia University' }],
        verdict: { near: 'no', far: 'yes' },
        on(st) { st.flat = 0; st.split = 1; st.cam = 'orbit'; st.k = 0.02; st.sheet = 1; st.nb = 0; st.l1 = st.l2 = 0; },
      },
    ],
    render(st, S) {
      const D = st.D, f = frame(D, st.sheet);
      if (st.cam === 'face') S.aim(v3.add(C0, v3.scale(D.n, 5.4)), C0, D.pc2, st.k);
      else if (st.cam === 'edge') S.aim(v3.add(C0, v3.add(v3.scale(D.pc1, 5.0), v3.scale(D.n, 0.6))), C0, D.n, st.k);
      else S.aim(orbit(S), [0, 0.8, 0], [0, 1, 0], st.k);
      st.sheet3.place(f.c, f.ex, f.ez, 1);
      st.cloud.draw({ t: st.flat, spread: 0.6, size: 0.02, alpha: st.alpha, color: st.split });
      const era = '#eaf6ff';
      for (const [d, a, name] of [[st.d1, st.l1, '1'], [st.d2, st.l2, '2']]) if (d && a > 0.01) {
        const L = (name === '1' ? 2.2 : 1.25) * a, A = v3.add(C0, v3.scale(d, -L)), B = v3.add(C0, v3.scale(d, L));
        S.line(A, B, era, 2, 0.95 * a);
        { const right = S.px(B)[0] > S.W * 0.62; S.label(`axis ${name}: ${Math.round((100 * along(D.C, d)) / TOTAL)}% of the spread`, B, era, { size: 14, dx: right ? -10 : 10, dy: -12, align: right ? 'right' : 'left', alpha: a, halo: true }); }
      }
      if (st.nb > 0.01) {
        // the chosen point: under the pointer if it moved lately, otherwise a new one every second
        const f = ease(st.flat), at = (j) => [0, 1, 2].map((k) => D.a0[j * 3 + k] + (D.a1[j * 3 + k] - D.a0[j * 3 + k]) * f);
        if (S.hot()) { let bd = 1e9; for (let j = 0; j < N; j += 2) { const q = S.px(at(j)), d = (q[0] - S.ptr[0]) ** 2 + (q[1] - S.ptr[1]) ** 2; if (d < bd) { bd = d; st.sel = j; } } }
        else st.sel = (Math.floor(S.time / 1.1) * 397 + 31) % N;
        const i = st.sel, truth = new Set(nearest(D.a0, i)), map = nearest(D.a1, i), p = at(i); let ok = 0;
        for (const j of map) { const good = truth.has(j); ok += good; S.line(p, at(j), good ? '#5cf2a5' : '#ff6a5c', 2, 0.95 * st.nb); S.dot(at(j), good ? '#5cf2a5' : '#ff6a5c', 3, st.nb); }
        S.dot(p, '#ffffff', 8, st.nb, true);
        S.label(`${ok} of its 10 map neighbours are true neighbours`, p, '#ffffff', { size: 14, dx: 16, dy: -16, alpha: st.nb, halo: true });
      }
      if (st.drop > 0.02) for (let i = 0; i < N; i += 40) S.line([D.a0[i * 3], D.a0[i * 3 + 1], D.a0[i * 3 + 2]], [D.a1[i * 3], D.a1[i * 3 + 1], D.a1[i * 3 + 2]], era, 1, 0.5 * st.drop);
    },
  });
})();
