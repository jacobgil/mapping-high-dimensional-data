// 2008, t-SNE: keep the neighbours, forget the rest. A real t-SNE runs in the page on eight groups in two families;
// the islands come out sharp, and the gap between the families is lost.
(function () {
  const F = window.F, { seg, ease, v3 } = F;
  const PINK = '#ff5cc8', K = 8, PER = 45, N = K * PER, ITER = 260, C0 = [0, 1.3, 0];
  const HUES = ['#ff6b5c', '#ffa23e', '#ffd84a', '#ff7fb6', '#4ad6ff', '#5c8dff', '#58e6a8', '#b08bff'].map(F.hex);   // family one warm, family two cool

  function data() {
    const r = F.rng(7), X = new Float32Array(N * 3), lab = new Uint8Array(N), cen = [];
    const off = [[0.3, 0.3, 0.3], [-0.3, -0.3, 0.3], [-0.3, 0.3, -0.3], [0.3, -0.3, -0.3]];
    for (let k = 0; k < K; k++) cen.push([(k < 4 ? -1.15 : 1.15) + off[k % 4][0], off[k % 4][1], off[k % 4][2]]);
    for (let i = 0; i < N; i++) { const k = i % K; lab[i] = k; for (let d = 0; d < 3; d++) X[i * 3 + d] = cen[k][d] + r.normal() * 0.085; }
    return { X, lab };
  }
  // Affinities with a fixed perplexity (binary search per point), symmetrised.
  function affinities(X, perp) {
    const D = new Float32Array(N * N), P = new Float32Array(N * N), target = Math.log(perp);
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { let s = 0; for (let d = 0; d < 3; d++) s += (X[i * 3 + d] - X[j * 3 + d]) ** 2; D[i * N + j] = D[j * N + i] = s; }
    const row = new Float32Array(N), cond = [];
    for (let i = 0; i < N; i++) {
      let lo = 0, hi = Infinity, beta = 30;
      for (let t = 0; t < 40; t++) {
        let sum = 0, h = 0; for (let j = 0; j < N; j++) { row[j] = j === i ? 0 : Math.exp(-D[i * N + j] * beta); sum += row[j]; }
        for (let j = 0; j < N; j++) if (row[j] > 1e-12) { const p = row[j] / sum; h -= p * Math.log(p); }
        if (Math.abs(h - target) < 1e-4) break;
        if (h > target) { lo = beta; beta = hi === Infinity ? beta * 2 : (beta + hi) / 2; } else { hi = beta; beta = (beta + lo) / 2; }
        if (t === 39) break;
      }
      let sum = 0; for (let j = 0; j < N; j++) { row[j] = j === i ? 0 : Math.exp(-D[i * N + j] * beta); sum += row[j]; }
      for (let j = 0; j < N; j++) P[i * N + j] = row[j] / sum;
      if (i === 0) cond.push(...Array.from(row, (v, j) => [j, v / sum]).sort((a, b) => b[1] - a[1]).slice(0, 14));
    }
    const S = new Float32Array(N * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) S[i * N + j] = (P[i * N + j] + P[j * N + i]) / (2 * N);
    return { P: S, cond };
  }
  // Plain t-SNE (gradient descent with momentum and gains); every step is kept, scaled to the sheet.
  function run(P, seed) {
    const r = F.rng(seed), Y = new Float64Array(N * 2), V = new Float64Array(N * 2), G = new Float64Array(N * 2).fill(1), g = new Float64Array(N * 2), frames = [];
    for (let i = 0; i < N * 2; i++) Y[i] = r.normal() * 1e-2;
    const keep = () => { let s = 0; for (let i = 0; i < N * 2; i++) s += Y[i] * Y[i]; const k = 0.6 / Math.sqrt(s / N), f = new Float32Array(N * 2); for (let i = 0; i < N * 2; i++) f[i] = Y[i] * k; frames.push(f); };
    keep();
    const num = new Float32Array(N * N);
    for (let it = 0; it < ITER; it++) {
      const ex = it < 60 ? 4 : 1, mom = it < 60 ? 0.5 : 0.8; let Z = 0;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const dx = Y[i * 2] - Y[j * 2], dy = Y[i * 2 + 1] - Y[j * 2 + 1], q = 1 / (1 + dx * dx + dy * dy); num[i * N + j] = num[j * N + i] = q; Z += 2 * q; }
      g.fill(0);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (i !== j) { const q = num[i * N + j], m = 4 * (ex * P[i * N + j] - q / Z) * q; g[i * 2] += m * (Y[i * 2] - Y[j * 2]); g[i * 2 + 1] += m * (Y[i * 2 + 1] - Y[j * 2 + 1]); }
      let mx = 0, my = 0;
      for (let i = 0; i < N * 2; i++) { G[i] = Math.sign(g[i]) === Math.sign(V[i]) ? Math.max(0.01, G[i] * 0.8) : G[i] + 0.2; V[i] = mom * V[i] - 100 * G[i] * g[i]; Y[i] += V[i]; }
      for (let i = 0; i < N; i++) { mx += Y[i * 2] / N; my += Y[i * 2 + 1] / N; } for (let i = 0; i < N; i++) { Y[i * 2] -= mx; Y[i * 2 + 1] -= my; }
      keep();
    }
    return frames;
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
  const HIGH = { pos: [0, 3.7, 2.5], at: [0, 0, 0.12] };

  F.film.add({
    id: 'tsne', label: 't-SNE', short: 't-SNE', year: '2008', color: PINK, mood: 'open',
    init(S) {
      const D = data(), A = affinities(D.X, 20), st = { D, cond: A.cond, alpha: 0, nb: 0, map: 0, t: 0, it: 0, runI: 0, ghost: 1, fam: 0, cam: 'orbit', k: 1 };
      st.runs = [run(A.P, 3), run(A.P, 19)];
      // The same data with the second family moved three times farther away, mapped from the same start.
      const XF = Float32Array.from(D.X); for (let i = 0; i < N; i++) if (i % K >= 4) XF[i * 3] += 4.6;
      st.runFar = run(affinities(XF, 20).P, 3); st.rdFar = ratio((i, d) => XF[i * 3 + d], 3); st.rmFar = ratio((i, d) => st.runFar[ITER][i * 2 + d], 2); st.far = 0; st.cites = 0;
      { let m = 0; for (let i = 0; i < N * 2; i++) m = Math.max(m, Math.abs(st.runFar[ITER][i] - st.runs[0][ITER][i])); st.moved = m / 1.2; }   // largest shift of any dot, as a share of the map's width
      (F._dbg = F._dbg || {}).tsne = { rdFar: st.rdFar.r, rmFar: st.rmFar.r, moved: st.moved };
      st.aFar = new Float32Array(N * 3);
      st.rd = ratio((i, d) => D.X[i * 3 + d], 3); st.rm = st.runs.map((f) => ratio((i, d) => f[ITER][i * 2 + d], 2));
      const a0 = new Float32Array(N * 3), c0 = new Float32Array(N * 3), dl = new Float32Array(N), r = F.rng(2);
      for (let i = 0; i < N; i++) { for (let d = 0; d < 3; d++) { a0[i * 3 + d] = C0[d] + D.X[i * 3 + d]; st.aFar[i * 3 + d] = C0[d] + XF[i * 3 + d] - (d ? 0 : 2.3); } c0.set(HUES[D.lab[i]], i * 3); dl[i] = r(); }
      st.a0 = a0; st.pos = new Float32Array(N * 3);
      st.sheet = S.make(new F.Sheet(S.world, 3.5, 2.9, 0xff5cc8));
      st.ghost3 = S.make(new F.Cloud(S.world)); st.ghost3.set({ a0, a1: st.aFar, c0, c1: c0, dl });
      st.mapC = S.make(new F.Cloud(S.world)); st.mapC.set({ a0, a1: st.pos, c0, c1: c0, dl, dynamic: true });
      return st;
    },
    beats: [
      {
        dur: 4.5, hud: ['POINTS  360', 'GROUPS  8', 'FAMILIES  2'], cap: 'Laurens van der Maaten and Geoffrey Hinton give up on distances.',
        sub: 'Their method tries to keep one thing: the neighbours of each point.',
        cards: [{ mono: 'LM', name: 'Laurens van der Maaten', years: '2008', role: 'Tilburg University' }, { mono: 'GH', name: 'Geoffrey Hinton', years: '2008', role: 'University of Toronto' }],
        on(st, S, quiet) { st.k = quiet ? 1 : 0.03; },
        tick(st, u) { st.alpha = 0.9 * ease(seg(u, 0, 0.35)); },
      },
      {
        dur: 5, hud: ['NEIGHBOURS  WEIGHTED', 'PERPLEXITY  20'], cap: 'For each point, only its nearest neighbours count.',
        math: 'p(j|i) \u221d exp(\u2212\u2016x\u1d62 \u2212 x\u2c7c\u2016\u00b2 / 2\u03c3\u1d62\u00b2)',
        on(st, S, quiet) { st.alpha = 0.9; st.cam = 'near'; st.k = quiet ? 1 : 0.04; },
        tick(st, u, S, dt) { st.nb = ease(seg(u, 0.2, 0.6)); if (dt && u > 0.25 && !st.b1) { st.b1 = 1; F.sfx.bell('E5', 0.08); } },
      },
      {
        dur: 7, hud: ['ATTRACT  NEIGHBOURS', 'REPEL  EVERYONE ELSE'], cap: 'Scatter the points on the page. Neighbours attract each other, and all other pairs repel.',
        math: 'q(i,j) \u221d 1 / (1 + \u2016y\u1d62 \u2212 y\u2c7c\u2016\u00b2)',
        on(st, S, quiet) { st.nb = 0; st.cam = 'high'; st.k = quiet ? 1 : 0.04; st.runI = 0; st.tk = -1; },
        tick(st, u, S, dt) {
          st.map = 1; st.t = ease(seg(u, 0, 0.16)); st.ghost = 1 - 0.85 * ease(seg(u, 0, 0.16)); st.it = ITER * seg(u, 0.16, 0.95) ** 1.7;
          const k = Math.floor(u * 20); if (dt && k !== st.tk && u > 0.16 && u < 0.9) { st.tk = k; F.sfx.tick(); }
          if (dt && !st.w) { st.w = 1; F.sfx.whoosh(1.2); } if (dt && u > 0.95 && !st.lk) { st.lk = 1; F.sfx.lock(); }
        },
      },
      {
        dur: 4, hud: ['ISLANDS  8 OF 8', 'NEIGHBOURS  KEPT'], cap: 'Each group ends up as its own island.', sub: 'Local structure is kept: neighbours in the data are neighbours on the map.',
        verdict: { near: 'yes' },
        on(st, S, quiet) { st.map = 1; st.t = 1; st.it = ITER; st.ghost = 0.15; st.cam = 'high'; st.runI = 0; if (!quiet) F.sfx.bell('A5', 0.1); },
      },
      {
        dur: 6.5, hud: ['FAMILIES  FAR APART', 'ON THE MAP  NOT SO'], cap: 'The two families are far apart in the data. On the map they are mixed.',
        sub: 'Global structure is lost.',
        verdict: { near: 'yes', far: 'no' },
        on(st, S, quiet) { st.cam = 'both'; st.k = quiet ? 1 : 0.035; st.runI = 0; st.it = ITER; },
        tick(st, u, S, dt) { st.ghost = 0.15 + 0.85 * ease(seg(u, 0, 0.25)); st.fam = ease(seg(u, 0.25, 0.5)); if (dt && u > 0.3 && !st.so) { st.so = 1; F.sfx.sour(); } },
      },
      {
        dur: 9, cap: 'The reason: the repulsion between two dots is computed from the map alone.',
        sub: 'The data never enters it, and the attraction acts only between neighbours. Move one family three times farther away in the data, and the map still puts it no farther away than a sibling group.',
        math: 'push(i,j) = 4 q(i,j) (y\u1d62 \u2212 y\u2c7c) / (1 + \u2016y\u1d62 \u2212 y\u2c7c\u2016\u00b2)',
        verdict: { near: 'yes', far: 'no' },
        on(st, S, quiet) { st.cam = 'wide'; st.k = quiet ? 1 : 0.03; st.runI = 0; st.it = ITER; st.ghost = 1; st.fam = 0; if (!quiet) F.sfx.whoosh(2); },
        tick(st, u) { st.far = ease(seg(u, 0.2, 0.6)); st.fam = ease(seg(u, 0.6, 0.78)); },
      },
      {
        dur: 6, hud: ['SAME DATA', 'NEW RANDOM START'], cap: 'Run it again from another random start and the islands land in different places.',
        verdict: { near: 'yes', far: 'no' },
        on(st, S, quiet) { st.far = 0; st.ghost = 1; st.fam = 1; st.cam = 'both'; st.runI = 1; st.tk = -1; if (!quiet) F.sfx.whoosh(1.5); },
        tick(st, u, S, dt) { st.it = ITER * seg(u, 0.05, 0.85) ** 1.7; st.fam = u < 0.05 ? 1 - u / 0.05 : ease(seg(u, 0.8, 0.95)); const k = Math.floor(u * 18); if (dt && k !== st.tk && u < 0.85) { st.tk = k; F.sfx.tick(); } },
      },
      {
        dur: 7, cap: 't-SNE.', sub: 'More than 62,000 papers cite it, about one in five of them in the life and health sciences.',
        cite: 'L. van der Maaten, G. Hinton, Visualizing Data using t-SNE. Journal of Machine Learning Research 9 (86), 2579\u20132605 (2008).',
        verdict: { near: 'yes', far: 'no' },
        on(st) { st.far = 0; st.runI = 1; st.it = ITER; st.fam = 0; st.ghost = 1; st.cam = 'both'; st.k = 0.02; },
        tick(st, u) { st.cites = seg(u, 0.1, 0.6); },
      },
    ],
    render(st, S) {
      const a = 0.5 + S.time * 0.1, p0 = [st.a0[0], st.a0[1], st.a0[2]];
      if (st.cam === 'orbit') S.aim([Math.sin(a) * 4.8, 2.0, Math.cos(a) * 4.8], [0, 0.9, 0], [0, 1, 0], st.k);
      else if (st.cam === 'near') S.aim(v3.add(p0, [Math.sin(a) * 0.9, 0.35, Math.cos(a) * 0.9 + 0.5]), p0, [0, 1, 0], st.k);
      else if (st.cam === 'wide') S.aim([0.6, 3.6, 8.6], [0.9, 0.5, 0], [0, 1, 0], st.k);
      else if (st.cam === 'both') S.aim([Math.sin(S.time * 0.15) * 0.8, 2.9, 5.4], [0, 0.55, 0], [0, 1, 0], st.k);
      else S.aim(HIGH.pos, HIGH.at, [0, 1, 0], st.k);
      st.sheet.place([0, 0, 0], [1, 0, 0], [0, 0, 1], 1);
      // the map: frame st.it of the chosen run, blended between stored steps
      const fr = st.runs[st.runI], i0 = Math.min(ITER - 1, Math.floor(st.it)), w = Math.min(1, st.it - i0), A = fr[i0], B = fr[i0 + 1];
      for (let i = 0; i < N; i++) { st.pos[i * 3] = (A[i * 2] + (B[i * 2] - A[i * 2]) * w) * 1.9; st.pos[i * 3 + 1] = 0.004; st.pos[i * 3 + 2] = -(A[i * 2 + 1] + (B[i * 2 + 1] - A[i * 2 + 1]) * w) * 1.9; }
      if (st.far > 0) { const Ff = st.runFar[ITER]; for (let i = 0; i < N; i++) { st.pos[i * 3] += (Ff[i * 2] * 1.9 - st.pos[i * 3]) * st.far; st.pos[i * 3 + 2] += (-Ff[i * 2 + 1] * 1.9 - st.pos[i * 3 + 2]) * st.far; } }
      st.ghost3.draw({ t: st.far, spread: 0, size: 0.03, alpha: st.alpha * st.ghost });
      if (st.map) { st.mapC.set({ a1: st.pos }); st.mapC.draw({ t: st.t, spread: 0.4, size: 0.034, alpha: 0.95 }); }
      if (st.nb > 0.01) {
        const top = st.cond[0][1];
        for (const [j, p] of st.cond) S.line(p0, [st.a0[j * 3], st.a0[j * 3 + 1], st.a0[j * 3 + 2]], '#ffffff', 1 + 2 * (p / top), (0.25 + 0.7 * (p / top)) * st.nb);
        S.dot(p0, '#ffffff', 7, st.nb, true);
        S.label(`${st.cond.length} neighbours carry ${Math.round(100 * st.cond.reduce((s, c) => s + c[1], 0))}% of its weight`, p0, '#ffffff', { size: 14, dx: 16, dy: -18, alpha: st.nb, halo: true });
      }
      if (st.map && st.t >= 1 && st.cam === 'high' && st.it < ITER) S.label(`step ${String(Math.round(st.it)).padStart(3, '0')} of ${ITER}`, [-1.7, 0, 1.6], PINK, { size: 14, mono: true, halo: true });
      if (st.fam > 0.01) {
        const far = st.far > 0.5, RD = far ? st.rdFar : st.rd, RM = far ? st.rmFar : st.rm[st.runI], d = RD.fam.map((f) => v3.add(C0, far ? [f[0] - 2.3, f[1], f[2]] : f)), m = RM.fam.map((f) => [f[0] * 1.9, 0.004, -f[1] * 1.9]);
        S.line(d[0], d[1], '#ffffff', 2, 0.9 * st.fam, [6, 5]); S.line(m[0], m[1], '#ffffff', 2, 0.9 * st.fam, [6, 5]);
        S.label(far ? `in the data, the families are now ${RD.r.toFixed(1)}\u00d7 farther apart than sibling groups` : `in the data, the families are ${st.rd.r.toFixed(1)}\u00d7 farther apart than sibling groups`, v3.mix(d[0], d[1], 0.5), '#ffffff', { size: 14, align: 'center', dy: -16, alpha: st.fam, halo: true });
        S.label((far ? 'on the map, still ' : 'on the map, ') + (RM.r < 1.15 ? 'no farther than siblings' : `${RM.r.toFixed(1)}\u00d7`), v3.mix(m[0], m[1], 0.5), PINK, { size: 14, align: 'center', dy: -16, alpha: st.fam, halo: true });
      }
    },
  });
})();
