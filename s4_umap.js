// 2018, UMAP: turn the data into a graph of neighbours and lay the graph flat. A real UMAP-style layout runs in the page
// (fuzzy nearest-neighbour graph, attraction along edges, sampled repulsion) on the same eight groups as the t-SNE chapter,
// once from a PCA start and once from a random start.
(function () {
  const F = window.F, { seg, ease, v3 } = F;
  const LIME = '#8dff6a', K = 8, PER = 45, N = K * PER, NN = 15, EPOCHS = 200, C0 = [0, 1.3, 0], A = 1.577, B = 0.895;   // a, b: the curve for min_dist 0.1
  const HUES = ['#ff6b5c', '#ffa23e', '#ffd84a', '#ff7fb6', '#4ad6ff', '#5c8dff', '#58e6a8', '#b08bff'].map(F.hex);

  function data() {                                                           // identical to the t-SNE chapter
    const r = F.rng(7), X = new Float32Array(N * 3), lab = new Uint8Array(N), cen = [];
    const off = [[0.3, 0.3, 0.3], [-0.3, -0.3, 0.3], [-0.3, 0.3, -0.3], [0.3, -0.3, -0.3]];
    for (let k = 0; k < K; k++) cen.push([(k < 4 ? -1.15 : 1.15) + off[k % 4][0], off[k % 4][1], off[k % 4][2]]);
    for (let i = 0; i < N; i++) { const k = i % K; lab[i] = k; for (let d = 0; d < 3; d++) X[i * 3 + d] = cen[k][d] + r.normal() * 0.085; }
    return { X, lab };
  }
  // Fuzzy graph: 15 nearest neighbours, weight exp(-(d - rho) / sigma) with sigma solved per point, then w = a + b - ab.
  function graph(X) {
    const W = new Map(), nbrs = [], own = [];
    for (let i = 0; i < N; i++) {
      const d = []; for (let j = 0; j < N; j++) if (j !== i) d.push([j, Math.hypot(X[i * 3] - X[j * 3], X[i * 3 + 1] - X[j * 3 + 1], X[i * 3 + 2] - X[j * 3 + 2])]);
      d.sort((p, q) => p[1] - q[1]); const nb = d.slice(0, NN), rho = nb[0][1], target = Math.log2(NN);
      let lo = 0, hi = Infinity, sg = 1;
      for (let t = 0; t < 64; t++) {
        let s = 0; for (const [, x] of nb) s += Math.exp(-Math.max(0, x - rho) / sg);
        if (Math.abs(s - target) < 1e-5) break;
        if (s > target) { hi = sg; sg = (lo + hi) / 2; } else { lo = sg; sg = hi === Infinity ? sg * 2 : (lo + hi) / 2; }
      }
      nbrs.push(nb.map((p) => p[0])); own.push(nb.map(([j, x]) => [j, Math.exp(-Math.max(0, x - rho) / sg), x]));
      for (const [j, x] of nb) W.set(i * N + j, Math.exp(-Math.max(0, x - rho) / sg));
    }
    const E = [];
    for (const [key, w] of W) { const i = Math.floor(key / N), j = key % N, o = W.get(j * N + i) || 0; if (i < j || !o) E.push([i, j, w + o - w * o]); }
    E.sort((p, q) => q[2] - p[2]);
    return { E, nbrs, own };
  }
  // Layout by stochastic gradient descent, as in UMAP: each edge pulls its ends together as often as its weight says, and every pull
  // is followed by five pushes against random points. Every epoch is kept, scaled to the sheet.
  function layout(E, init, seed) {
    const r = F.rng(seed), Y = Float64Array.from(init), frames = [], wmax = E[0][2];
    const every = E.map((e) => wmax / e[2]), due = every.slice(), clip = (x) => Math.max(-4, Math.min(4, x));
    const keep = () => { let mx = 0, my = 0, s = 0; for (let i = 0; i < N; i++) { mx += Y[i * 2] / N; my += Y[i * 2 + 1] / N; } for (let i = 0; i < N; i++) s += (Y[i * 2] - mx) ** 2 + (Y[i * 2 + 1] - my) ** 2; const k = 0.6 / Math.sqrt(s / N), f = new Float32Array(N * 2); for (let i = 0; i < N; i++) { f[i * 2] = (Y[i * 2] - mx) * k; f[i * 2 + 1] = (Y[i * 2 + 1] - my) * k; } frames.push(f); };
    keep();
    for (let ep = 1; ep <= EPOCHS; ep++) {
      const lr = 1 - (ep - 1) / EPOCHS;
      for (let e = 0; e < E.length; e++) {
        if (due[e] > ep) continue; due[e] += every[e];
        const i = E[e][0], j = E[e][1]; let dx = Y[i * 2] - Y[j * 2], dy = Y[i * 2 + 1] - Y[j * 2 + 1], d2 = dx * dx + dy * dy;
        if (d2 > 0) { const g = (-2 * A * B * Math.pow(d2, B - 1)) / (1 + A * Math.pow(d2, B)), gx = clip(g * dx) * lr, gy = clip(g * dy) * lr; Y[i * 2] += gx; Y[i * 2 + 1] += gy; Y[j * 2] -= gx; Y[j * 2 + 1] -= gy; }
        for (let s = 0; s < 5; s++) {
          const k = Math.floor(r() * N); if (k === i) continue;
          dx = Y[i * 2] - Y[k * 2]; dy = Y[i * 2 + 1] - Y[k * 2 + 1]; d2 = dx * dx + dy * dy;
          if (d2 > 0) { const g = (2 * B) / ((0.001 + d2) * (1 + A * Math.pow(d2, B))); Y[i * 2] += clip(g * dx) * lr; Y[i * 2 + 1] += clip(g * dy) * lr; } else { Y[i * 2] += 4 * lr; Y[i * 2 + 1] += 4 * lr; }
        }
      }
      keep();
    }
    return frames;
  }
  function starts(X) {
    const { C, mean } = F.cov3(X), Ev = F.eig3(C).vec, pca = new Float64Array(N * 2), rnd = new Float64Array(N * 2), r = F.rng(11); let mx = 0;
    for (let i = 0; i < N; i++) for (let a = 0; a < 2; a++) { let s = 0; for (let d = 0; d < 3; d++) s += (X[i * 3 + d] - mean[d]) * Ev[a][d]; pca[i * 2 + a] = s; mx = Math.max(mx, Math.abs(s)); }
    for (let i = 0; i < N * 2; i++) { pca[i] *= 10 / mx; rnd[i] = r() * 20 - 10; }                                   // both on UMAP's usual starting scale
    return { pca, rnd };
  }
  // How many times farther apart the two families are than siblings within a family (distances between group centres).
  function ratio(get, dim) {
    const c = Array.from({ length: K }, () => new Float64Array(dim));
    for (let i = 0; i < N; i++) for (let d = 0; d < dim; d++) c[i % K][d] += get(i, d) / PER;
    let a = 0, na = 0, b = 0, nb = 0;
    for (let p = 0; p < K; p++) for (let q = p + 1; q < K; q++) { let s = 0; for (let d = 0; d < dim; d++) s += (c[p][d] - c[q][d]) ** 2; s = Math.sqrt(s); if ((p < 4) === (q < 4)) { a += s; na++; } else { b += s; nb++; } }
    const fam = [0, 1].map((f) => { const m = new Float64Array(dim); for (let p = f * 4; p < f * 4 + 4; p++) for (let d = 0; d < dim; d++) m[d] += c[p][d] / 4; return Array.from(m); });
    return { r: b / nb / (a / na), fam };
  }
  // Share of each point's 10 nearest map neighbours that are among its 15 graph neighbours.
  function kept(f, nbrs) {
    let hit = 0;
    for (let i = 0; i < N; i++) {
      const d = []; for (let j = 0; j < N; j++) if (j !== i) d.push([j, (f[i * 2] - f[j * 2]) ** 2 + (f[i * 2 + 1] - f[j * 2 + 1]) ** 2]);
      d.sort((p, q) => p[1] - q[1]); const s = new Set(nbrs[i]); for (let t = 0; t < 10; t++) if (s.has(d[t][0])) hit++;
    }
    return hit / (N * 10);
  }
  const HIGH = { pos: [0, 3.7, 2.5], at: [0, 0, 0.12] }, SC = 1.9;
  function nearestTo(st, S) { let best = 1e9, k = st.pick; for (let i = 0; i < N; i++) { const p = S.px([st.a0[i * 3], st.a0[i * 3 + 1], st.a0[i * 3 + 2]]); if (p[2] < 0) continue; const d = (p[0] - S.ptr[0]) ** 2 + (p[1] - S.ptr[1]) ** 2; if (d < best) { best = d; k = i; } } return k; }
  const CARDS = [{ mono: 'LM', name: 'Leland McInnes', years: '2018', role: 'Tutte Institute' }, { mono: 'JH', name: 'John Healy', years: '2018', role: 'Tutte Institute' }, { mono: 'JM', name: 'James Melville', years: '2018', role: 'co-author' }];

  F.film.add({
    id: 'umap', label: 'UMAP', short: 'UMAP', year: '2018', color: LIME, mood: 'tension',
    init(S) {
      const D = data(), G = graph(D.X), I = starts(D.X), st = { D, E: G.E, alpha: 0, edges: 0, map: 0, t: 0, it: 0, runI: 0, ghost: 1, fam: 0, pairs: 0, few: 0, medges: 0, cam: 'orbit', k: 1 };
      st.runs = [layout(G.E, I.pca, 5), layout(G.E, I.rnd, 5)]; st.own = G.own; st.unit = 0; st.union = 0; st.far = 0; st.cites = 0; st.pick = 0;
      // The same data with the second family moved three times farther away: is the graph any different?
      const XF = Float32Array.from(D.X); for (let i = 0; i < N; i++) if (i % K >= 4) XF[i * 3] += 4.6;
      const GF = graph(XF), was = new Map(G.E.map((e) => [e[0] * N + e[1], e[2]])); let diff = Math.abs(GF.E.length - G.E.length), dw = 0;   // edges compared by their two ends (rounding can reorder the list)
      for (const e of GF.E) { const w = was.get(e[0] * N + e[1]); if (w === undefined) diff++; else dw = Math.max(dw, Math.abs(w - e[2])); }
      st.same = { diff, dw }; st.rdFar = ratio((i, d) => XF[i * 3 + d], 3); st.aFar = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) for (let d = 0; d < 3; d++) st.aFar[i * 3 + d] = C0[d] + XF[i * 3 + d] - (d ? 0 : 2.3);
      // two points that disagree most about their edge
      { let best = 0; st.pair = [0, 1, 1, 0]; const w = new Map(); G.own.forEach((l, i) => l.forEach(([j, x]) => w.set(i * N + j, x))); for (const [key, a] of w) { const i = Math.floor(key / N), j = key % N, b = w.get(j * N + i) || 0; if (b > 0.02 && a - b > best) { best = a - b; st.pair = [i, j, a, b]; } } }
      st.rd = ratio((i, d) => D.X[i * 3 + d], 3); st.rm = st.runs.map((f) => ratio((i, d) => f[EPOCHS][i * 2 + d], 2)); st.kept = st.runs.map((f) => kept(f[EPOCHS], G.nbrs));
      st.mine = G.E.filter((e) => e[0] === 0 || e[1] === 0).map((e) => (e[0] === 0 ? e[1] : e[0]));
      (F._dbg = F._dbg || {}).umap = { same: st.same, pair: st.pair, rdFar: st.rdFar.r, edges: G.E.length, rd: st.rd.r, rm: st.rm.map((x) => x.r), kept: st.kept };
      const a0 = new Float32Array(N * 3), c0 = new Float32Array(N * 3), dl = new Float32Array(N), r = F.rng(2);
      for (let i = 0; i < N; i++) { for (let d = 0; d < 3; d++) a0[i * 3 + d] = C0[d] + D.X[i * 3 + d]; c0.set(HUES[D.lab[i]], i * 3); dl[i] = r(); }
      st.a0 = a0; st.pos = new Float32Array(N * 3);
      st.sheet = S.make(new F.Sheet(S.world, 3.5, 2.9, 0x8dff6a));
      st.ghost3 = S.make(new F.Cloud(S.world)); st.ghost3.set({ a0, a1: st.aFar, c0, c1: c0, dl });
      st.mapC = S.make(new F.Cloud(S.world)); st.mapC.set({ a0, a1: st.pos, c0, c1: c0, dl, dynamic: true });
      return st;
    },
    beats: [
      {
        dur: 4.5, cap: 'Leland McInnes, John Healy and James Melville publish UMAP.', sub: 'It keeps the idea of t-SNE and is built to run on millions of points.', cards: CARDS,
        on(st, S, quiet) { st.k = quiet ? 1 : 0.03; },
        tick(st, u) { st.alpha = 0.9 * ease(seg(u, 0, 0.35)); },
      },
      {
        dur: 7, cap: 'Each point measures closeness in its own units.',
        sub: 'Its nearest neighbour counts as distance zero (\u03c1). Its scale \u03c3 is set so that its fifteen neighbours always add up to the same total weight, in a dense region or a sparse one.',
        math: 'w(j|i) = exp(\u2212max(0, d(i,j) \u2212 \u03c1\u1d62) / \u03c3\u1d62)\n\u03a3\u2c7c w(j|i) = log\u2082 k',
        on(st, S, quiet) { st.alpha = 0.9; st.cam = 'near'; st.k = quiet ? 1 : 0.04; st.edges = 0; st.union = 0; if (!quiet) F.sfx.whoosh(1.4); },
        tick(st, u, S) { st.unit = ease(seg(u, 0.1, 0.4)); st.pick = S.hot() ? nearestTo(st, S) : (Math.floor(S.time / 2.2) * 53) % N; },
      },
      {
        dur: 6.5, cap: 'The two weights between a pair of points can differ.', sub: 'UMAP combines them as w = a + b \u2212 ab, a fuzzy union: the edge is strong if either weight is.',
        math: 'w(i,j) = w(j|i) + w(i|j) \u2212 w(j|i) \u00b7 w(i|j)',
        on(st, S, quiet) { st.unit = 0; st.cam = 'pair'; st.k = quiet ? 1 : 0.04; st.edges = 0; },
        tick(st, u) { st.union = ease(seg(u, 0.1, 0.35)); },
      },
      {
        dur: 5, cap: 'Doing this for every point turns the data into a weighted graph.', sub: 'From here on, UMAP works with the graph only.',
        on(st, S, quiet) { st.union = 0; st.unit = 0; st.alpha = 0.9; st.cam = 'orbit'; st.k = quiet ? 1 : 0.04; if (!quiet) F.sfx.whoosh(1.4); },
        tick(st, u, S, dt) { st.edges = ease(seg(u, 0.05, 0.75)); },
      },
      {
        dur: 6.5, cap: 'Now lay the graph out flat: edges attract, and randomly sampled pairs repel.',
        sub: 'The layout minimises the cross-entropy between the graph weights w and the map similarities \u03c6.',
        math: '\u03c6 = 1 / (1 + a \u2016y\u1d62 \u2212 y\u2c7c\u2016\u00b2\u1d47)\nC = \u03a3 w log(w/\u03c6) + (1 \u2212 w) log((1 \u2212 w)/(1 \u2212 \u03c6))',
        on(st, S, quiet) { st.edges = 0; st.cam = 'high'; st.k = quiet ? 1 : 0.04; st.runI = 0; st.medges = 1; },
        tick(st, u, S, dt) {
          st.map = 1; st.t = ease(seg(u, 0, 0.16)); st.ghost = 1 - 0.85 * ease(seg(u, 0, 0.16)); st.it = EPOCHS * seg(u, 0.16, 0.92) ** 1.5; st.medges = 1 - 0.75 * seg(u, 0.7, 0.95);
          if (dt && !st.w) { st.w = 1; F.sfx.whoosh(1.2); } if (dt && u > 0.92 && !st.lk) { st.lk = 1; F.sfx.lock(); }
        },
      },
      {
        dur: 6.5, cap: 't-SNE has a term for every pair of points; UMAP only has the edges.', sub: 'For a million points, that is 500 billion pairs against at most 15 million edges.',
        on(st, S, quiet) { st.map = 1; st.t = 1; st.it = EPOCHS; st.ghost = 0.12; st.cam = 'high'; st.runI = 0; st.medges = 0; },
        tick(st, u, S, dt) { st.pairs = ease(seg(u, 0.05, 0.3)) * (1 - ease(seg(u, 0.5, 0.65))); st.few = ease(seg(u, 0.55, 0.7)); if (dt && u > 0.55 && !st.th) { st.th = 1; F.sfx.thud(); } },
      },
      {
        dur: 4.5, cap: 'The groups come out as islands again.', sub: 'Local structure is kept, as with t-SNE.', verdict: { near: 'yes' },
        on(st, S, quiet) { st.pairs = 0; st.few = 0; st.map = 1; st.t = 1; st.it = EPOCHS; st.ghost = 0.12; st.cam = 'high'; st.runI = 0; st.medges = 0; st.keptA = 1; if (!quiet) F.sfx.bell('A5', 0.1); },
      },
      {
        dur: 9, cap: 'But the graph holds no long distances.',
        sub: 'So a group that is three times farther away is not drawn three times farther. Move a whole family three times farther in the data: all 3,487 edges stay the same, and so does the map.',
        verdict: { near: 'yes', far: 'no' },
        on(st, S, quiet) { st.keptA = 0; st.cam = 'wide'; st.k = quiet ? 1 : 0.03; st.runI = 0; st.it = EPOCHS; st.ghost = 1; st.medges = 0; if (!quiet) F.sfx.whoosh(2); },
        tick(st, u) { st.far = ease(seg(u, 0.2, 0.6)); st.same.show = ease(seg(u, 0.6, 0.78)); },
      },
      {
        dur: 6.5, cap: 'This layout started from PCA, which is why the two families are on separate sides.',
        sub: 'The gap between them is still not to scale.', verdict: { near: 'yes', far: 'part' },
        on(st, S, quiet) { st.far = 0; st.same.show = 0; st.keptA = 0; st.cam = 'both'; st.k = quiet ? 1 : 0.035; st.runI = 0; st.it = EPOCHS; st.medges = 0; },
        tick(st, u) { st.ghost = 0.12 + 0.88 * ease(seg(u, 0, 0.25)); st.fam = ease(seg(u, 0.25, 0.5)); },
      },
      {
        dur: 7, cap: 'Start from random positions instead and that arrangement disappears.',
        sub: 'Whatever global structure a UMAP plot has, it got from its starting positions.', verdict: { near: 'yes', far: 'part' },
        cite: 'D. Kobak, G. C. Linderman, Initialization is critical for preserving global data structure in both t-SNE and UMAP. Nature Biotechnology 39, 156\u2013157 (2021).',
        on(st, S, quiet) { st.ghost = 1; st.fam = 1; st.cam = 'both'; st.runI = 1; st.medges = 0; if (!quiet) F.sfx.whoosh(1.5); },
        tick(st, u, S, dt) { st.it = EPOCHS * seg(u, 0.05, 0.75) ** 1.5; st.fam = u < 0.05 ? 1 - u / 0.05 : ease(seg(u, 0.75, 0.9)); if (dt && u > 0.8 && !st.so) { st.so = 1; F.sfx.sour(); } },
      },
      {
        dur: 7.5, cap: 'UMAP.', sub: 'More than 23,000 papers cite it, 44% of them in the life and health sciences, where it is now cited more often than t-SNE.',
        cite: 'L. McInnes, J. Healy, J. Melville, UMAP: Uniform Manifold Approximation and Projection for Dimension Reduction. arXiv:1802.03426 (2018).',
        verdict: { near: 'yes', far: 'part' },
        on(st) { st.runI = 0; st.it = EPOCHS; st.fam = 0; st.ghost = 1; st.cam = 'both'; st.k = 0.02; st.medges = 0; },
        tick(st, u) { st.cites = seg(u, 0.1, 0.6); },
      },
    ],
    render(st, S) {
      const a = 0.5 + S.time * 0.1, at = (i) => [st.a0[i * 3], st.a0[i * 3 + 1], st.a0[i * 3 + 2]], mp = (i) => [st.pos[i * 3], st.pos[i * 3 + 1], st.pos[i * 3 + 2]];
      if (st.cam === 'near') { const p = at(st.pick), q = at(0); S.aim(v3.add(q, [Math.sin(a) * 1.5, 0.45, Math.cos(a) * 1.5 + 0.5]), q, [0, 1, 0], st.k); }
      else if (st.cam === 'pair') { const p = v3.mix(at(st.pair[0]), at(st.pair[1]), 0.5); S.aim(v3.add(p, [Math.sin(a) * 0.75, 0.3, Math.cos(a) * 0.75 + 0.3]), p, [0, 1, 0], st.k); }
      else if (st.cam === 'wide') S.aim([0, 3.6, 8.6], [0, 0.5, 0], [0, 1, 0], st.k);
      else if (st.cam === 'orbit') S.aim([Math.sin(a) * 4.6, 2.0, Math.cos(a) * 4.6], [0, 0.95, 0], [0, 1, 0], st.k);
      else if (st.cam === 'both') S.aim([Math.sin(S.time * 0.15) * 0.8, 2.9, 5.4], [0, 0.55, 0], [0, 1, 0], st.k);
      else S.aim(HIGH.pos, HIGH.at, [0, 1, 0], st.k);
      st.sheet.place([0, 0, 0], [1, 0, 0], [0, 0, 1], 1);
      const fr = st.runs[st.runI], i0 = Math.min(EPOCHS - 1, Math.floor(st.it)), w = Math.min(1, st.it - i0), P = fr[i0], Q = fr[i0 + 1];
      for (let i = 0; i < N; i++) { st.pos[i * 3] = (P[i * 2] + (Q[i * 2] - P[i * 2]) * w) * SC; st.pos[i * 3 + 1] = 0.004; st.pos[i * 3 + 2] = -(P[i * 2 + 1] + (Q[i * 2 + 1] - P[i * 2 + 1]) * w) * SC; }
      st.ghost3.draw({ t: st.far, spread: 0, size: 0.03, alpha: st.alpha * st.ghost });
      if (st.unit > 0.01) {                                                   // one point's own fifteen weights
        const i = st.cam === 'near' && !S.hot() ? 0 : st.pick, p = at(i), l = st.own[i];
        for (const [j, w] of l) S.line(p, at(j), LIME, 0.6 + 3 * w, (0.2 + 0.8 * w) * st.unit);
        S.dot(p, '#ffffff', 6, st.unit, true);
        S.label('nearest neighbour: weight 1.00', p, '#ffffff', { size: 14, dx: 18, dy: -26, alpha: st.unit, halo: true });
        S.label(`fifteenth neighbour: weight ${l[NN - 1][1].toFixed(2)}`, p, LIME, { size: 14, dx: 18, dy: -8, alpha: st.unit, halo: true });
      }
      if (st.union > 0.01) {
        const [i, j, wa, wb] = st.pair, p = at(i), q = at(j);
        for (const [k, w] of st.own[i]) S.line(p, at(k), LIME, 1, 0.18 * st.union); for (const [k, w] of st.own[j]) S.line(q, at(k), '#4ad6ff', 1, 0.18 * st.union);
        S.line(p, q, '#ffffff', 2.5, st.union); S.dot(p, LIME, 6, st.union, true); S.dot(q, '#4ad6ff', 6, st.union, true);
        S.label(`this point says ${wa.toFixed(2)}`, p, LIME, { size: 13, dx: 12, dy: -14, alpha: st.union, halo: true });
        S.label(`this one says ${wb.toFixed(2)}`, q, '#4ad6ff', { size: 13, dx: 12, dy: 14, alpha: st.union, halo: true });
        S.label(`edge weight ${(wa + wb - wa * wb).toFixed(2)}`, v3.mix(p, q, 0.5), '#ffffff', { size: 14, align: 'center', dy: -22, alpha: st.union, halo: true });
      }
      if (st.same.show > 0.01) {
        S.label(`in the data, the families are now ${st.rdFar.r.toFixed(1)}\u00d7 farther apart than sibling groups`, [0, 2.6, 0], '#ffffff', { size: 14, align: 'center', alpha: st.same.show, halo: true });
        S.label(`edges changed: ${st.same.diff} of ${st.E.length.toLocaleString('en-US')}`, [0, 0.004, 0.2], LIME, { size: 16, align: 'center', alpha: st.same.show, halo: true });
      }
      if (st.map) { st.mapC.set({ a1: st.pos }); st.mapC.draw({ t: st.t, spread: 0.4, size: 0.034, alpha: 0.95 }); }
      const M = Math.min(st.E.length, 1300);
      if (st.edges > 0.01) {                                                  // the graph grows through the cloud, strongest edges first
        const n = Math.floor(M * st.edges);
        for (let e = 0; e < n; e++) S.line(at(st.E[e][0]), at(st.E[e][1]), LIME, 1, 0.34);
        S.label(`${st.E.length.toLocaleString('en-US')} edges`, [0, 2.25, 0], LIME, { size: 15, align: 'center', alpha: st.edges, halo: true });
      }
      if (st.map && st.t >= 1 && st.medges > 0.01 && st.cam === 'high' && st.it < EPOCHS) {   // the same edges, relaxing on the page
        for (let e = 0; e < M; e += 2) S.line(mp(st.E[e][0]), mp(st.E[e][1]), LIME, 1, 0.22 * st.medges);
        S.label(`pass ${String(Math.round(st.it)).padStart(3, '0')} of ${EPOCHS}`, [-1.7, 0, 1.6], LIME, { size: 14, mono: true, halo: true });
      }
      if (st.pairs > 0.01) {
        for (let j = 1; j < N; j++) S.line(mp(0), mp(j), '#ff5cc8', 1, 0.3 * st.pairs);
        S.dot(mp(0), '#ffffff', 6, st.pairs, true);
        S.label(`t-SNE: this point is weighed against all ${N - 1} others`, mp(0), '#ff5cc8', { size: 14, dx: 16, dy: -18, alpha: st.pairs, halo: true });
      }
      if (st.few > 0.01) {
        for (const j of st.mine) S.line(mp(0), mp(j), LIME, 1.6, 0.9 * st.few);
        S.dot(mp(0), '#ffffff', 6, st.few, true);
        S.label(`UMAP: it follows its ${st.mine.length} edges`, mp(0), LIME, { size: 14, dx: 16, dy: -18, alpha: st.few, halo: true });
      }
      if (st.keptA) S.label(`${Math.round(100 * st.kept[0])}% of map neighbours are graph neighbours`, [0, 0, 1.62], '#ffffff', { size: 14, align: 'center', halo: true });
      if (st.fam > 0.01) {
        const d = st.rd.fam.map((f) => v3.add(C0, f)), m = st.rm[st.runI].fam.map((f) => [f[0] * SC, 0.004, -f[1] * SC]), r = st.rm[st.runI].r;
        S.line(d[0], d[1], '#ffffff', 2, 0.9 * st.fam, [6, 5]); S.line(m[0], m[1], '#ffffff', 2, 0.9 * st.fam, [6, 5]);
        S.label(`in the data, the families are ${st.rd.r.toFixed(1)}\u00d7 farther apart than sibling groups`, v3.mix(d[0], d[1], 0.5), '#ffffff', { size: 14, align: 'center', dy: -16, alpha: st.fam, halo: true });
        S.label((st.runI ? 'random start: ' : 'PCA start: ') + (r < 1.15 ? 'no farther than siblings' : `${r.toFixed(1)}\u00d7 on the map`), v3.mix(m[0], m[1], 0.5), LIME, { size: 14, align: 'center', dy: -16, alpha: st.fam, halo: true });
      }
    },
  });
})();
