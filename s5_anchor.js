// 2026, AnchorMap, explained from its source (anchormap-c6, commit 999ea4b, default settings): a coarse starting layout,
// the neighbourhood term, the landmark-distance term, the group-distance term, the schedule, then measured results. A simplified
// version runs in the page on the same eight groups: it starts from the coarse layout and applies exact t-SNE plus the landmark
// term (1 - Pearson correlation between square-root map distances and ranks of input distances). It has no group-distance term,
// no shared updates and no final refinement, and the captions say so. Numbers on screen are computed from the maps shown.
(function () {
  const F = window.F, { seg, ease, v3 } = F, C = F.core, { N, ITER } = C;
  const GOLD = '#ffe9a6', PINK = '#ff5cc8', C0 = [0, 1.3, 0], SC = 1.9, M = 24;
  const ANC = { L: 24, rho: 0.9, from: Math.round(ITER * 25 / 375), ramp: Math.round(ITER * 50 / 375), reuse: 4 };   // AnchorMap's schedule, in proportion
  const HUES = ['#ff6b5c', '#ffa23e', '#ffd84a', '#ff7fb6', '#4ad6ff', '#5c8dff', '#58e6a8', '#b08bff'].map(F.hex);
  const HIGH = { pos: [0, 3.7, 2.5], at: [0, 0, 0.12] };
  const CARDS = [{ mono: 'JG', name: 'Jacob Gildenblat', years: '2026', role: 'AnchorMap' }, { mono: 'JP', name: 'Jens Pahnke', years: '2026', role: 'AnchorMap' }];
  const Z = (st) => Object.assign(st, { alpha: 0, ghost: 1, map: 0, t: 0, ini: 0, drop: 0, lm: 0, wide: 0, grp: 0, grp2: 0, sched: 0, also: 0, sim: 0, loc: 0, fam: 0, glo: 0, sc: 0, agree: 0 });
  const hover = (st, S, every) => { if (S.hot()) { let best = 1e9; for (let i = 0; i < N; i++) { const p = S.px([st.a0[i * 3], st.a0[i * 3 + 1], st.a0[i * 3 + 2]]); if (!p) continue; const d = Math.hypot(p[0] - S.ptr[0], p[1] - S.ptr[1]); if (d < best) { best = d; st.pick = i; } } } else st.pick = (Math.floor(S.time / every) * 37) % N; };

  // Centres by k-means in the data, their layout by classical scaling (for straight-line distances: the centres' two principal axes),
  // every point placed by the same linear map, and one coarser grouping of the centres.
  function coarse(X, seed) {
    const r = F.rng(seed), cen = [], own = new Int16Array(N), d3 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, pt = (i) => [X[i * 3], X[i * 3 + 1], X[i * 3 + 2]];
    for (let m = 0; m < M; m++) cen.push(pt(Math.floor(r() * N)));
    for (let it = 0; it < 12; it++) {
      for (let i = 0; i < N; i++) { let b = 1e9; const p = pt(i); for (let m = 0; m < M; m++) { const q = d3(p, cen[m]); if (q < b) { b = q; own[i] = m; } } }
      for (let m = 0; m < M; m++) { const s = [0, 0, 0]; let c = 0; for (let i = 0; i < N; i++) if (own[i] === m) { const p = pt(i); s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; c++; } if (c) cen[m] = s.map((v) => v / c); }
    }
    const mu = [0, 1, 2].map((d) => cen.reduce((s, c) => s + c[d], 0) / M), cov = [0, 1, 2].map((a) => [0, 1, 2].map((b) => cen.reduce((s, c) => s + (c[a] - mu[a]) * (c[b] - mu[b]), 0)));
    const axes = [];
    for (let k = 0; k < 2; k++) { let v = [1, 0.3 + k, 0.2]; for (let it = 0; it < 200; it++) { let w = cov.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]); for (const a of axes) { const d = w[0] * a[0] + w[1] * a[1] + w[2] * a[2]; w = w.map((x, i) => x - d * a[i]); } const nrm = Math.hypot(...w); v = w.map((x) => x / nrm); } axes.push(v); }
    const pm = [0, 1, 2].map((d) => { let s = 0; for (let i = 0; i < N; i++) s += X[i * 3 + d]; return s / N; }), proj = (p) => axes.map((a) => (p[0] - pm[0]) * a[0] + (p[1] - pm[1]) * a[1] + (p[2] - pm[2]) * a[2]);
    const init = new Float64Array(N * 2); let ss = 0; for (let i = 0; i < N; i++) { const q = proj(pt(i)); init[i * 2] = q[0]; init[i * 2 + 1] = q[1]; ss += q[0] * q[0] + q[1] * q[1]; }
    const f = 0.6 / Math.sqrt(ss / N), flat = cen.map((c) => { const q = proj(c); return [q[0] * f * SC, 0.004, -q[1] * f * SC]; });
    const G = 6, gc = [], gown = new Int16Array(M); for (let g = 0; g < G; g++) gc.push(cen[Math.floor(r() * M)].slice());
    for (let it = 0; it < 12; it++) { for (let m = 0; m < M; m++) { let b = 1e9; for (let g = 0; g < G; g++) { const q = d3(cen[m], gc[g]); if (q < b) { b = q; gown[m] = g; } } }
      for (let g = 0; g < G; g++) { const s = [0, 0, 0]; let c = 0; for (let m = 0; m < M; m++) if (gown[m] === g) { s[0] += cen[m][0]; s[1] += cen[m][1]; s[2] += cen[m][2]; c++; } if (c) gc[g] = s.map((v) => v / c); } }
    const used = [...new Set(gown)], up = (c) => [c[0] + C0[0], c[1] + C0[1], c[2] + C0[2]];
    return { cen: cen.map(up), own, flat, init, gown, gc: gc.map(up), used };
  }
  // The quantities of the landmark term for one map: x = rank of the input distance, y = square root of the map distance.
  function pairs(f, B, lms) {
    const x = [], y = []; let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0, ymax = 0;
    for (const l of lms) for (let i = 0; i < N; i++) if (i !== l) { const a = Math.sqrt(Math.hypot(f[i * 2] - f[l * 2], f[i * 2 + 1] - f[l * 2 + 1])), b = B[i * N + l]; sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; n++; if (a > ymax) ymax = a; if ((i + l) % 3 === 0) { x.push(b); y.push(a); } }
    return { x, y, ymax, r: (sab - sa * sb / n) / Math.sqrt((saa - sa * sa / n) * (sbb - sb * sb / n)) };
  }
  // Rotate and reflect map b onto map a (both centred, same scale); returns the transform and two agreement figures.
  function align(a, b) {
    let best = null;
    for (const fl of [1, -1]) { let s = 0, c = 0; for (let i = 0; i < N; i++) { const bx = b[i * 2], by = fl * b[i * 2 + 1]; s += bx * a[i * 2 + 1] - by * a[i * 2]; c += bx * a[i * 2] + by * a[i * 2 + 1]; }
      const th = Math.atan2(s, c), co = Math.cos(th), si = Math.sin(th); let e = 0; for (let i = 0; i < N; i++) { const bx = b[i * 2], by = fl * b[i * 2 + 1]; e += Math.hypot(co * bx - si * by - a[i * 2], si * bx + co * by - a[i * 2 + 1]); }
      if (!best || e < best.e) best = { e, co, si, fl }; }
    let x0 = 1e9, x1 = -1e9; for (let i = 0; i < N; i++) { x0 = Math.min(x0, a[i * 2]); x1 = Math.max(x1, a[i * 2]); }
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const p = Math.hypot(a[i * 2] - a[j * 2], a[i * 2 + 1] - a[j * 2 + 1]), q = Math.hypot(b[i * 2] - b[j * 2], b[i * 2 + 1] - b[j * 2 + 1]); sa += p; sb += q; saa += p * p; sbb += q * q; sab += p * q; n++; }
    return Object.assign(best, { move: best.e / N / (x1 - x0), r: (sab - sa * sb / n) / Math.sqrt((saa - sa * sa / n) * (sbb - sb * sb / n)) });
  }

  F.film.add({
    id: 'anchor', label: 'AnchorMap', short: 'AnchorMap', year: '2026', color: GOLD, mood: 'tension',
    init(S) {
      const D = C.data(), D2 = C.dist2(D.X), P = C.affinities(D2, 20), B = C.ranks(D2), st = Z({ D, D2, B, it: 0, runI: 0, cam: 'both', k: 1, pick: 0, lmI: 0, scI: 0 });
      st.co = [coarse(D.X, 5), coarse(D.X, 11)];
      st.runs = [C.run(P, 3), C.run(P, 3, Object.assign({ B, init: st.co[0].init }, ANC)), C.run(P, 19, Object.assign({ B, init: st.co[1].init }, ANC))];   // t-SNE; then the simplified AnchorMap twice
      { const a = st.runs[1].frames[ITER], T = (st.al = align(a, st.runs[2].frames[ITER]));          // the second run is shown turned onto the first
        for (const f of st.runs[2].frames) for (let i = 0; i < N; i++) { const x = f[i * 2], y = T.fl * f[i * 2 + 1]; f[i * 2] = T.co * x - T.si * y; f[i * 2 + 1] = T.si * x + T.co * y; } }
      const fin = st.runs.map((r) => r.frames[ITER]);
      st.rd = C.ratio((i, d) => D.X[i * 3 + d], 3); st.rm = fin.map((f) => C.ratio((i, d) => f[i * 2 + d], 2)); st.local = fin.map((f) => C.local(f, D2)); st.glob = fin.map((f) => C.global(f, D.X));
      st.marks = st.runs[1].marks[ANC.from]; st.pairs = [pairs(fin[0], B, st.marks), pairs(fin[1], B, st.marks)];
      st.near90 = (i) => { const d = []; for (let j = 0; j < N; j++) if (j !== i) d.push([j, D2[i * N + j]]); d.sort((p, q) => p[1] - q[1]); return d.slice(0, 90).map((p) => p[0]); };
      (F._dbg = F._dbg || {}).anchor = { rd: st.rd.r, rm: st.rm.map((x) => x.r), local: st.local, glob: st.glob, lmk: st.pairs.map((p) => p.r), move: st.al.move, agree: st.al.r };
      const a0 = new Float32Array(N * 3), c0 = new Float32Array(N * 3), dl = new Float32Array(N), r = F.rng(2);
      for (let i = 0; i < N; i++) { for (let d = 0; d < 3; d++) a0[i * 3 + d] = C0[d] + D.X[i * 3 + d]; c0.set(HUES[D.lab[i]], i * 3); dl[i] = r(); }
      st.a0 = a0; st.pos = new Float32Array(N * 3);
      st.sheet = S.make(new F.Sheet(S.world, 3.5, 2.9, 0xffe9a6));
      st.ghost3 = S.make(new F.Cloud(S.world)); st.ghost3.set({ a0, a1: a0, c0, c1: c0, dl });
      st.mapC = S.make(new F.Cloud(S.world)); st.mapC.set({ a0, a1: st.pos, c0, c1: c0, dl, dynamic: true });
      return st;
    },
    beats: [
      {
        dur: 6, cap: "Neighborhood methods leave some relationships between distant groups weakly constrained.", sub: "AnchorMap adds information about those relationships to a t-SNE-style neighborhood objective.", verdict: {},
        on(st, S, quiet) { Z(st); st.runI = 0; st.it = ITER; st.map = 1; st.t = 1; st.cam = 'both'; st.k = quiet ? 1 : 0.03; },
        tick(st, u) { st.alpha = 0.9 * ease(seg(u, 0, 0.3)); st.fam = ease(seg(u, 0.3, 0.55)); },
      },
      {
        dur: 9, cap: "AnchorMap first constructs a coarse layout from representative centers in the data.", sub: "Individual points are placed around those centers, giving optimization a starting arrangement that already contains information about the broader geometry.", cite: "k-means centers, arranged by multidimensional scaling; each point is then placed by a linear map fitted around its center. Here: 24 centers.", verdict: {},
        on(st, S, quiet) { Z(st); st.alpha = 0.9; st.runI = 1; st.it = 0; st.cam = 'both'; st.k = quiet ? 1 : 0.04; if (!quiet) F.sfx.lock(); },
        tick(st, u) { st.ini = ease(seg(u, 0.05, 0.25)); st.drop = ease(seg(u, 0.32, 0.6)); st.t = ease(seg(u, 0.66, 0.95)); st.map = st.t > 0 ? 1 : 0; },
      },
      {
        dur: 8, cap: "A t-SNE-style neighborhood objective encourages strongly connected points to remain close on the map.", sub: "Each point\u2019s weights combine a narrow and a wide view of its neighborhood.", math: "L_nbr = \u03a3 p\u1d62\u2c7c log( p\u1d62\u2c7c / q\u1d62\u2c7c ),   q\u1d62\u2c7c \u221d w\u1d62\u2c7c = 1 / (1 + \u2016y\u1d62 \u2212 y\u2c7c\u2016\u00b2)\nattraction on y\u1d62:  4 \u03a3\u2c7c p\u1d62\u2c7c w\u1d62\u2c7c (y\u2c7c \u2212 y\u1d62)\nrepulsion on y\u1d62:   4 \u03a3\u2c7c q\u1d62\u2c7c w\u1d62\u2c7c (y\u1d62 \u2212 y\u2c7c)", cite: "90 neighbors per point: an equal mixture of UMAP-style weights on the nearest 15 and t-SNE weights over all 90. Here: t-SNE weights only.", verdict: {},
        on(st, S, quiet) { Z(st); st.alpha = 0.9; st.cam = 'orbit'; st.k = quiet ? 1 : 0.04; },
        tick(st, u, S) { st.wide = ease(seg(u, 0.1, 0.4)); hover(st, S, 1.6); },
      },
      {
        dur: 10, cap: "Sampled landmarks provide information about relationships beyond the immediate neighborhood.", sub: "AnchorMap adjusts the layout to improve agreement between landmark distances in the map and their targets in the input. The landmarks are data points that move with the map; they are not fixed pins.", math: "L_lmk = 1 \u2212 r( \u221a\u2016y\u1d62 \u2212 y\u2097\u2016 ,  rank \u2016x\u1d62 \u2212 x\u2097\u2016 )", cite: "r is a Pearson correlation; only the input side is ranked. 64 landmarks and half of the points, redrawn every 4 steps.", verdict: {},
        on(st, S, quiet) { Z(st); st.alpha = 0.9; st.cam = 'orbit'; st.k = quiet ? 1 : 0.04; st.scI = 0; },
        tick(st, u, S) { st.lm = ease(seg(u, 0.1, 0.4)); st.sc = ease(seg(u, 0.45, 0.65)); st.lmI = Math.floor(S.time / 1.8) % st.marks.length; },
      },
      {
        dur: 9.5, cap: "A second distance term compares the centers of groups formed at several resolutions.", sub: "This constrains relationships between larger regions as well as between individual points. The groups are computed from the input features, not from biological labels.", math: "L_grp = 1 \u2212 r( \u221a\u2016\u0233\u2090 \u2212 \u0233\u1d66\u2016 ,  \u221a\u2016x\u0304\u2090 \u2212 x\u0304\u1d66\u2016 )", cite: "16 groupings with 8 to 256 groups each, one per step in rotation. The browser demonstration omits this term.", verdict: {},
        on(st, S, quiet) { Z(st); st.alpha = 0.9; st.cam = 'orbit'; st.k = quiet ? 1 : 0.04; },
        tick(st, u) { st.grp = ease(seg(u, 0.08, 0.3)); st.grp2 = ease(seg(u, 0.5, 0.72)); },
      },
      {
        dur: 10, cap: "The balance changes during optimization.", sub: "The schedule controls when broader relationships influence the layout and how much freedom remains for local adjustments.", cite: "375 steps. The distance terms are off for 25 steps, rise until step 75, then keep full weight.", verdict: {},
        on(st, S, quiet) { Z(st); st.alpha = 0.35; st.cam = 'orbit'; st.k = quiet ? 1 : 0.04; },
        tick(st, u) { st.sched = Math.max(0.001, seg(u, 0.05, 0.6)); st.also = ease(seg(u, 0.55, 0.7)); },
      },
      {
        dur: 9, cap: "Watch the same points under the neighborhood and landmark objectives.", sub: "This browser version is simplified: it starts from the coarse layout and applies those two terms. It omits the group-distance term, the shared updates and the final refinement.", verdict: {},
        on(st, S, quiet) { Z(st); st.cam = 'high'; st.k = quiet ? 1 : 0.04; st.runI = 1; st.sim = 1; st.map = 1; st.t = 1; st.alpha = 0.9; st.ghost = 0.15; st.w = st.lk = 0; },
        tick(st, u, S, dt) { st.it = ITER * seg(u, 0.08, 0.94) ** 1.4; if (dt && u > 0.08 && !st.w) { st.w = 1; F.sfx.whoosh(1.2); } if (dt && u > 0.94 && !st.lk) { st.lk = 1; F.sfx.lock(); } },
      },
      {
        dur: 5.5, cap: "After the run, we measure the same two properties as before.", sub: "First, the share of each point\u2019s 10 nearest map neighbors that are among its 10 nearest in the data.", verdict: {},
        on(st) { Z(st); st.map = 1; st.t = 1; st.it = ITER; st.alpha = 0.9; st.ghost = 0.12; st.cam = 'high'; st.runI = 1; st.loc = 1; },
      },
      {
        dur: 8.5, cap: "The distances between groups agree more closely with the input in this example.", sub: "The score is the rank correlation between group-center distances in the data and on the map. It summarizes many pairs; a two-dimensional map can still distort individual distances.", verdict: {},
        on(st, S, quiet) { Z(st); st.map = 1; st.t = 1; st.it = ITER; st.alpha = 0.9; st.cam = 'both'; st.k = quiet ? 1 : 0.035; st.runI = 1; st.scI = 1; },
        tick(st, u) { st.fam = ease(seg(u, 0.1, 0.35)); st.glo = ease(seg(u, 0.3, 0.5)); st.sc = ease(seg(u, 0.45, 0.65)); },
      },
      {
        dur: 8, cap: "A second run draws different centers and landmarks.", sub: "After aligning the two maps by rotation and reflection, we measure how far the points moved and how closely the distances between points agree.", verdict: {},
        on(st, S, quiet) { Z(st); st.map = 1; st.t = 1; st.alpha = 0.9; st.ghost = 0.15; st.cam = 'high'; st.runI = 2; if (!quiet) F.sfx.whoosh(1.5); },
        tick(st, u) { st.it = ITER * seg(u, 0.05, 0.7) ** 1.4; st.agree = ease(seg(u, 0.72, 0.88)); },
      },
      {
        dur: 6, cap: "These are the core objectives of AnchorMap.", sub: "AnchorMap also uses the shared updates, the group move and the final refinement described earlier. The next question is whether the result extends beyond this constructed example.", cards: CARDS, verdict: {},
        on(st) { Z(st); st.map = 1; st.t = 1; st.runI = 1; st.it = ITER; st.alpha = 0.9; st.cam = 'both'; st.k = 0.02; st.glo = 1; },
      },    ],
    render(st, S) {
      const a = 0.5 + S.time * 0.1, at = (i) => [st.a0[i * 3], st.a0[i * 3 + 1], st.a0[i * 3 + 2]], mp = (i) => [st.pos[i * 3], st.pos[i * 3 + 1], st.pos[i * 3 + 2]];
      const c = S.ov, z = S.dpr, small = S.W / z < 700, font = (px, mono, w = 400) => { c.font = `${w} ${px * z}px ${mono ? "'IBM Plex Mono', monospace" : "'Jost', sans-serif"}`; }, pct = (v) => Math.round(100 * v) + '%';
      if (st.cam === 'orbit') S.aim([Math.sin(a) * 4.6, 2.0, Math.cos(a) * 4.6], [0, 0.95, 0], [0, 1, 0], st.k);
      else if (st.cam === 'both') S.aim([Math.sin(S.time * 0.15) * 0.8, 2.9, 5.4], [0, 0.55, 0], [0, 1, 0], st.k);
      else S.aim(HIGH.pos, HIGH.at, [0, 1, 0], st.k);
      st.sheet.place([0, 0, 0], [1, 0, 0], [0, 0, 1], 1);
      const R = st.runs[st.runI], fr = R.frames, i0 = Math.min(ITER - 1, Math.floor(st.it)), w = Math.min(1, st.it - i0), P = fr[i0], Q = fr[i0 + 1], co = st.co[st.runI === 2 ? 1 : 0];
      for (let i = 0; i < N; i++) { st.pos[i * 3] = (P[i * 2] + (Q[i * 2] - P[i * 2]) * w) * SC; st.pos[i * 3 + 1] = 0.004; st.pos[i * 3 + 2] = -(P[i * 2 + 1] + (Q[i * 2 + 1] - P[i * 2 + 1]) * w) * SC; }
      st.ghost3.draw({ t: 0, size: 0.03, alpha: st.alpha * st.ghost });
      st.mapC.set({ a1: st.pos }); st.mapC.draw({ t: st.t, spread: 0.4, size: 0.034, alpha: st.map ? 0.95 : 0 });
      const top = (text, col = GOLD, dy = 0) => S.label(text, [0, 2.3, 0], col, { size: small ? 11.5 : 14.5, align: 'center', dy, alpha: 1, halo: true });
      if (st.ini > 0.01) {                                                    // centres in the data, then the same centres laid out flat
        co.cen.forEach((p, m) => { const q = v3.mix(p, co.flat[m], st.drop); if (st.drop > 0.01 && st.drop < 0.99) S.line(p, q, GOLD, 0.8, 0.25 * st.ini); S.dot(q, GOLD, 5, st.ini, true); });
        top(st.t > 0.05 ? 'each point placed around its center' : st.drop > 0.05 ? 'the centers, arranged in two dimensions' : `${M} representative centers in the data (this small demonstration)`);
      }
      if (st.wide > 0.01) {                                                   // one point and its weighted neighbours; the nearest fifteen brighter
        const p = at(st.pick), nb = st.near90(st.pick);
        nb.forEach((j, q) => S.line(p, at(j), q < 15 ? '#ffffff' : GOLD, q < 15 ? 1.4 : 0.8, (q < 15 ? 0.8 : 0.28) * st.wide));
        S.dot(p, '#ffffff', 6, st.wide, true);
        S.label('one point and its 90 nearest neighbors in the data (white: the nearest 15)', [0, 2.3, 0], GOLD, { size: small ? 11.5 : 14.5, align: 'center', alpha: st.wide, halo: true });
      }
      if (st.lm > 0.01) {                                                     // the sampled landmarks; one of them with its distances to some of the points
        const l = st.marks[st.lmI % st.marks.length], p = at(l);
        for (const q of st.marks) S.dot(at(q), GOLD, 4, 0.7 * st.lm, true);
        for (let i = l % 9; i < N; i += 9) if (i !== l) S.line(p, at(i), GOLD, 1, 0.5 * st.lm);
        S.dot(p, '#ffffff', 7, st.lm, true);
        S.label(`${st.marks.length} sampled landmarks in this small demonstration; one of them with its distances to some of the points`, [0, 2.3, 0], GOLD, { size: small ? 11.5 : 14.5, align: 'center', alpha: st.lm, halo: true });
      }
      if (st.sc > 0.01) {                                                     // the two quantities the landmark term correlates, for the map named
        const pr = st.pairs[st.scI], s = (small ? 120 : 190) * z, x0 = S.W - s - (small ? 18 : 60) * z, y0 = S.H * (small ? 0.14 : 0.16);
        c.globalAlpha = 0.92 * st.sc; c.fillStyle = 'rgba(2,6,14,0.88)'; c.fillRect(x0 - 40 * z, y0 - 34 * z, s + 56 * z, s + 86 * z);
        c.globalAlpha = st.sc; c.strokeStyle = '#8fa0bb'; c.lineWidth = z; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y0 + s); c.lineTo(x0 + s, y0 + s); c.stroke();
        c.fillStyle = st.scI ? GOLD : PINK; c.globalAlpha = 0.55 * st.sc; for (let i = 0; i < pr.x.length; i++) c.fillRect(x0 + pr.x[i] * s - z, y0 + s - (pr.y[i] / pr.ymax) * s - z, 2 * z, 2 * z);
        c.globalAlpha = st.sc; c.textBaseline = 'middle'; font(small ? 10 : 12); c.fillStyle = '#aab6cb'; c.textAlign = 'center'; c.fillText('rank of input distance', x0 + s / 2, y0 + s + 14 * z);
        c.save(); c.translate(x0 - 14 * z, y0 + s / 2); c.rotate(-Math.PI / 2); c.fillText('\u221a map distance', 0, 0); c.restore();
        font(small ? 11 : 13, false, 500); c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.fillText(st.scI ? 'After this run' : 'On the t-SNE map of this data', x0 - 26 * z, y0 - 18 * z);
        font(small ? 11 : 13, true); c.fillStyle = st.scI ? GOLD : PINK; c.fillText(`r = ${pr.r.toFixed(2)}` + (st.scI ? `   (t-SNE: ${st.pairs[0].r.toFixed(2)})` : ''), x0 - 26 * z, y0 + s + 36 * z); c.globalAlpha = 1;
      }
      if (st.grp > 0.01) {                                                    // a fine grouping, then a coarser one, with the distances between their centres
        const fine = st.grp * (1 - 0.75 * st.grp2);
        for (let i = 0; i < N; i += 2) S.line(at(i), co.cen[co.own[i]], GOLD, 0.7, 0.22 * fine);
        for (let p = 0; p < M; p++) for (let q = p + 1; q < M; q++) if ((p + q) % 4 === 0) S.line(co.cen[p], co.cen[q], '#ffffff', 0.7, 0.2 * fine);
        co.cen.forEach((p, m) => { S.dot(p, GOLD, 4.5, st.grp * (1 - 0.5 * st.grp2), true); if (st.grp2 > 0.01) S.line(p, co.gc[co.gown[m]], GOLD, 0.9, 0.5 * st.grp2); });
        if (st.grp2 > 0.01) { for (const p of co.used) for (const q of co.used) if (p < q) S.line(co.gc[p], co.gc[q], '#ffffff', 1.5, 0.75 * st.grp2); for (const g of co.used) S.dot(co.gc[g], '#ffffff', 8, st.grp2, true); }
        top(st.grp2 > 0.3 ? `a coarser grouping: ${co.used.length} groups of those centers, and the distances between them` : `a fine grouping: ${M} centers, and the distances between them`);
      }
      if (st.sched > 0) {                                                     // AnchorMap's schedule, in screen space
        const wd = Math.min(S.W - 40 * z, 760 * z), x0 = (S.W - wd) / 2, y0 = S.H * (small ? 0.13 : 0.15), h = 56 * z, X = (step) => x0 + (step / 375) * wd, now = st.sched * 375, gs = Math.max(0, Math.min(1, (now - 25) / 50)), yb = y0 + h + 22 * z;
        c.globalAlpha = 0.9; c.fillStyle = 'rgba(2,6,14,0.82)'; c.fillRect(x0 - 16 * z, y0 - 34 * z, wd + 32 * z, h + 96 * z + (st.also > 0.01 ? (small ? 150 : 118) * z * st.also : 0));
        c.globalAlpha = 1; c.strokeStyle = '#8fa0bb'; c.lineWidth = z; c.beginPath(); c.moveTo(x0, y0 + h); c.lineTo(x0 + wd, y0 + h); c.stroke();
        c.fillStyle = 'rgba(255,233,166,0.28)'; c.strokeStyle = GOLD; c.lineWidth = 2 * z; c.beginPath(); c.moveTo(X(25), y0 + h); c.lineTo(X(75), y0); c.lineTo(X(375), y0); c.lineTo(X(375), y0 + h); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(X(0), yb, X(25) - X(0), 8 * z); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(X(25), yb, X(375) - X(25), 8 * z);
        c.strokeStyle = GOLD; c.lineWidth = 1.5 * z; c.setLineDash([4 * z, 4 * z]); c.beginPath(); c.moveTo(X(125), y0 - 4 * z); c.lineTo(X(125), yb + 8 * z); c.stroke(); c.setLineDash([]);
        c.strokeStyle = '#ffffff'; c.lineWidth = 2 * z; c.beginPath(); c.moveTo(X(now), y0 - 8 * z); c.lineTo(X(now), yb + 10 * z); c.stroke();
        c.textBaseline = 'middle'; font(small ? 11 : 13); c.fillStyle = '#e6ecf7'; c.textAlign = 'left'; c.fillText(`weight of the landmark and group-distance terms: ${gs.toFixed(2)}`, x0, y0 - 20 * z);
        font(small ? 9.5 : 11, true); c.fillStyle = '#aab6cb'; for (const [s2, al] of [[0, 'left'], [25, 'center'], [75, 'center'], [125, 'center'], [375, 'right']]) { c.textAlign = al; c.fillText(String(s2), X(s2), y0 + h + 11 * z); }
        font(small ? 9.5 : 11); c.textAlign = 'left'; c.fillText('neighbor attraction \u00d712 until step 25, then \u00d71.1', X(0), yb + 20 * z); c.fillStyle = GOLD; c.fillText('one-time group move', X(125) + 7 * z, y0 + h / 2);
        c.textAlign = 'right'; c.fillStyle = '#ffffff'; c.fillText(now >= 374 ? 'then: final refinement' : `step ${Math.round(now)}`, x0 + wd, y0 - 20 * z);
        if (st.also > 0.01) {                                                 // the other mechanisms that are active by default
          c.globalAlpha = st.also; c.textAlign = 'left'; let y = yb + 46 * z; const lines = [
            ['Maintaining local organization (active by default)', 1],
            ['Shared updates: 70% of a point\u2019s landmark update is the average over its group; four groupings take turns.', 0],
            ['Group move, once at step 125: a group whose nearest groups in the input are not near it on the map is moved next to them.', 0],
            ['Final refinement, after step 375: windows of 512 neighboring map points; attraction to each point\u2019s 15 nearest input neighbors inside the window, repulsion, and a pull back to the starting position.', 0],
            ['Not active by default: rigid group moves, temporary classifiers, relocation of single points, a trial between distance targets.', 2]];
          for (const [t, kind] of lines) { font(small ? 10 : 12, false, kind === 1 ? 600 : 400); c.fillStyle = kind === 1 ? '#ffffff' : kind === 2 ? '#8fa0bb' : '#cfd8e6';
            const words = t.split(' '); let line = ''; for (const wd2 of words) { if (c.measureText(line + wd2).width > wd && line) { c.fillText(line, x0, y); y += (small ? 13 : 15) * z; line = ''; } line += wd2 + ' '; } c.fillText(line, x0, y); y += (small ? 16 : 19) * z; }
          c.globalAlpha = 1;
        }
      }
      if (st.sim && st.it < ITER) {                                           // the run: this step's landmarks, and the weight from the schedule that produced these frames
        const lm = R.marks[i0], gs = i0 < ANC.from ? 0 : Math.min(1, (i0 - ANC.from + 1) / ANC.ramp);
        if (lm) for (const l of lm) S.dot(mp(l), GOLD, 5, 0.9, true);
        S.label(`step ${String(Math.round(st.it)).padStart(3, '0')} of ${ITER}   landmark term weight ${gs.toFixed(2)}`, [0, 0, -1.6], GOLD, { size: small ? 11.5 : 14, mono: true, align: 'center', dy: 22, halo: true });
        S.label('simplified browser version: coarse start, neighborhood term, landmark term', [0, 0, -1.6], '#aab6cb', { size: small ? 10.5 : 13, align: 'center', halo: true });
      }
      if (st.loc) S.label(`Neighbors preserved: ${pct(st.local[1])} in this run, ${pct(st.local[0])} for t-SNE on the same data`, [0, 0, -1.62], '#ffffff', { size: small ? 11.5 : 14, align: 'center', halo: true });
      if (st.fam > 0.01) {
        const d = st.rd.fam.map((f) => v3.add(C0, f)), m = st.rm[st.runI].fam.map((f) => [f[0] * SC, 0.004, -f[1] * SC]), r = st.rm[st.runI].r, col = st.runI ? GOLD : PINK;
        S.line(d[0], d[1], '#ffffff', 2, 0.9 * st.fam, [6, 5]); S.line(m[0], m[1], '#ffffff', 2, 0.9 * st.fam, [6, 5]);
        S.label(`in the data, the families are ${st.rd.r.toFixed(1)}\u00d7 farther apart than sibling groups`, v3.mix(d[0], d[1], 0.5), '#ffffff', { size: small ? 11 : 14, align: 'center', dy: -16, alpha: st.fam, halo: true });
        S.label((st.runI ? 'this run: ' : 't-SNE: ') + (r < 1.15 ? 'no farther than siblings' : `${r.toFixed(1)}\u00d7 on the map`), v3.mix(m[0], m[1], 0.5), col, { size: small ? 11 : 14, align: 'center', dy: -16, alpha: st.fam, halo: true });
      }
      if (st.glo > 0.01) S.label(`Group-center distances, rank correlation with the data: ${st.glob[1].toFixed(2)} in this run, ${st.glob[0].toFixed(2)} for t-SNE`, [0, 0, -1.62], '#ffffff', { size: small ? 11.5 : 14, align: 'center', alpha: st.glo, halo: true });
      if (st.agree > 0.01) {
        S.label(`Second run, turned onto the first: points moved ${(100 * st.al.move).toFixed(1)}% of the map width on average`, [0, 0, -1.62], '#ffffff', { size: small ? 11.5 : 14, align: 'center', alpha: st.agree, halo: true });
        S.label(`Distances between points in the two runs: correlation ${st.al.r.toFixed(3)}`, [0, 0, -1.62], '#aab6cb', { size: small ? 11 : 13, align: 'center', dy: 20, alpha: st.agree, halo: true });
      }
    },
  });
})();
