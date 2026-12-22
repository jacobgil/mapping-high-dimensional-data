// Shared by the AnchorMap chapter: the eight-group data set of the t-SNE chapter, exact t-SNE, and the same t-SNE with anchors
// (each step, map distances from every point to a few random landmarks are pulled toward the distances in the data).
(function () {
  const F = window.F, K = 8, PER = 45, N = K * PER, ITER = 260;

  function data() {
    const r = F.rng(7), X = new Float32Array(N * 3), lab = new Uint8Array(N), cen = [];
    const off = [[0.3, 0.3, 0.3], [-0.3, -0.3, 0.3], [-0.3, 0.3, -0.3], [0.3, -0.3, -0.3]];
    for (let k = 0; k < K; k++) cen.push([(k < 4 ? -1.15 : 1.15) + off[k % 4][0], off[k % 4][1], off[k % 4][2]]);
    for (let i = 0; i < N; i++) { const k = i % K; lab[i] = k; for (let d = 0; d < 3; d++) X[i * 3 + d] = cen[k][d] + r.normal() * 0.085; }
    return { X, lab };
  }
  function dist2(X) {
    const D = new Float32Array(N * N);
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { let s = 0; for (let d = 0; d < 3; d++) s += (X[i * 3 + d] - X[j * 3 + d]) ** 2; D[i * N + j] = D[j * N + i] = s; }
    return D;
  }
  function affinities(D, perp) {
    const P = new Float32Array(N * N), target = Math.log(perp), row = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      let lo = 0, hi = Infinity, beta = 30;
      for (let t = 0; t < 40; t++) {
        let sum = 0, h = 0; for (let j = 0; j < N; j++) { row[j] = j === i ? 0 : Math.exp(-D[i * N + j] * beta); sum += row[j]; }
        for (let j = 0; j < N; j++) if (row[j] > 1e-12) { const p = row[j] / sum; h -= p * Math.log(p); }
        if (Math.abs(h - target) < 1e-4) break;
        if (h > target) { lo = beta; beta = hi === Infinity ? beta * 2 : (beta + hi) / 2; } else { hi = beta; beta = (beta + lo) / 2; }
      }
      let sum = 0; for (let j = 0; j < N; j++) { row[j] = j === i ? 0 : Math.exp(-D[i * N + j] * beta); sum += row[j]; }
      for (let j = 0; j < N; j++) P[i * N + j] = row[j] / sum;
    }
    const S = new Float32Array(N * N); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) S[i * N + j] = (P[i * N + j] + P[j * N + i]) / (2 * N);
    return S;
  }
  // t-SNE by gradient descent with momentum and gains. With anc = {B, L, rho, from, ramp, reuse, init}: the run starts from the layout
  // `init` instead of random positions, and after step `from` a second gradient is added: that of 1 - r, where r is the Pearson
  // correlation, over all points and L random landmarks, between the square root of the map distance and the rank of the input
  // distance (B, ranks scaled to 0..1). The landmarks are redrawn every `reuse` steps. That gradient is scaled to rho times the size
  // of the t-SNE gradient, times the ramp. Every step is kept, scaled to the sheet; the landmarks of each step are kept too.
  function run(P, seed, anc) {
    const r = F.rng(seed), Y = new Float64Array(N * 2), V = new Float64Array(N * 2), G = new Float64Array(N * 2).fill(1), g = new Float64Array(N * 2), ga = new Float64Array(N * 2), frames = [], marks = [];
    for (let i = 0; i < N * 2; i++) Y[i] = r.normal() * 1e-2;
    if (anc && anc.init) { let s = 0; for (let i = 0; i < N; i++) s += anc.init[i * 2] ** 2; const k = 1e-2 / Math.sqrt(s / N); for (let i = 0; i < N * 2; i++) Y[i] = anc.init[i] * k; }
    const keep = () => { let s = 0; for (let i = 0; i < N * 2; i++) s += Y[i] * Y[i]; const k = 0.6 / Math.sqrt(s / N), f = new Float32Array(N * 2); for (let i = 0; i < N * 2; i++) f[i] = Y[i] * k; frames.push(f); };
    keep();
    const num = new Float32Array(N * N), early = anc ? anc.from : 60; let lm = null;
    for (let it = 0; it < ITER; it++) {
      const ex = it < early ? 4 : 1, mom = it < early ? 0.5 : 0.8; let Z = 0;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const dx = Y[i * 2] - Y[j * 2], dy = Y[i * 2 + 1] - Y[j * 2 + 1], q = 1 / (1 + dx * dx + dy * dy); num[i * N + j] = num[j * N + i] = q; Z += 2 * q; }
      g.fill(0);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (i !== j) { const q = num[i * N + j], m = 4 * (ex * P[i * N + j] - q / Z) * q; g[i * 2] += m * (Y[i * 2] - Y[j * 2]); g[i * 2 + 1] += m * (Y[i * 2 + 1] - Y[j * 2 + 1]); }
      if (anc && it >= anc.from) {
        if (!lm || (it - anc.from) % (anc.reuse || 1) === 0) { lm = []; for (let l = 0; l < anc.L; l++) lm.push(Math.floor(r() * N)); }
        let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0;
        for (const l of lm) for (let i = 0; i < N; i++) if (i !== l) { const A = Math.sqrt(Math.hypot(Y[i * 2] - Y[l * 2], Y[i * 2 + 1] - Y[l * 2 + 1]) + 1e-6), B = anc.B[i * N + l]; sa += A; sb += B; saa += A * A; sbb += B * B; sab += A * B; n++; }
        const ma = sa / n, mb = sb / n, na = Math.sqrt(Math.max(saa - sa * ma, 0)) + 1e-12, nb = Math.sqrt(Math.max(sbb - sb * mb, 0)) + 1e-12, rr = (sab - sa * mb) / (na * nb); ga.fill(0);
        for (const l of lm) for (let i = 0; i < N; i++) if (i !== l) {
          const dx = Y[i * 2] - Y[l * 2], dy = Y[i * 2 + 1] - Y[l * 2 + 1], dm = Math.hypot(dx, dy) + 1e-6, A = Math.sqrt(dm), e = -((anc.B[i * N + l] - mb) / nb - rr * (A - ma) / na) / na / (2 * A * dm);
          ga[i * 2] += e * dx; ga[i * 2 + 1] += e * dy; ga[l * 2] -= e * dx; ga[l * 2 + 1] -= e * dy;
        }
        let nt = 0, nn = 0; for (let i = 0; i < N * 2; i++) { nt += g[i] * g[i]; nn += ga[i] * ga[i]; }
        const w = anc.rho * Math.min(1, (it - anc.from + 1) / anc.ramp) * Math.sqrt(nt / (nn || 1));
        for (let i = 0; i < N * 2; i++) g[i] += w * ga[i];
      }
      marks.push(anc && it >= anc.from ? lm : null);
      for (let i = 0; i < N * 2; i++) { G[i] = Math.sign(g[i]) === Math.sign(V[i]) ? Math.max(0.01, G[i] * 0.8) : G[i] + 0.2; V[i] = mom * V[i] - 100 * G[i] * g[i]; Y[i] += V[i]; }
      let mx = 0, my = 0; for (let i = 0; i < N; i++) { mx += Y[i * 2] / N; my += Y[i * 2 + 1] / N; } for (let i = 0; i < N; i++) { Y[i * 2] -= mx; Y[i * 2 + 1] -= my; }
      keep();
    }
    return { frames, marks };
  }
  // How many times farther apart the two families are than siblings within a family (distances between group centres).
  function ratio(get, dim) {
    const c = Array.from({ length: K }, () => new Float64Array(dim));
    for (let i = 0; i < N; i++) for (let d = 0; d < dim; d++) c[i % K][d] += get(i, d) / PER;
    let a = 0, na = 0, b = 0, nb = 0;
    for (let p = 0; p < K; p++) for (let q = p + 1; q < K; q++) { let s = 0; for (let d = 0; d < dim; d++) s += (c[p][d] - c[q][d]) ** 2; s = Math.sqrt(s); if ((p < 4) === (q < 4)) { a += s; na++; } else { b += s; nb++; } }
    const fam = [0, 1].map((f) => { const m = new Float64Array(dim); for (let p = f * 4; p < f * 4 + 4; p++) for (let d = 0; d < dim; d++) m[d] += c[p][d] / 4; return Array.from(m); });
    return { r: b / nb / (a / na), fam, cen: c.map((x) => Array.from(x)) };
  }
  // Local: share of each point's 10 nearest map neighbours that are among its 10 nearest in the data.
  function local(f, D) {
    let hit = 0; const top = (get, i) => { const d = []; for (let j = 0; j < N; j++) if (j !== i) d.push([j, get(j)]); d.sort((p, q) => p[1] - q[1]); return d.slice(0, 10).map((p) => p[0]); };
    for (let i = 0; i < N; i++) { const s = new Set(top((j) => D[i * N + j], i)); for (const j of top((j) => (f[i * 2] - f[j * 2]) ** 2 + (f[i * 2 + 1] - f[j * 2 + 1]) ** 2, i)) if (s.has(j)) hit++; }
    return hit / (N * 10);
  }
  // Global: rank correlation between the 28 distances among group centres in the data and on the map.
  function global(f, X) {
    const a = ratio((i, d) => X[i * 3 + d], 3).cen, b = ratio((i, d) => f[i * 2 + d], 2).cen, u = [], v = [];
    for (let p = 0; p < K; p++) for (let q = p + 1; q < K; q++) { u.push(Math.hypot(...a[p].map((x, d) => x - a[q][d]))); v.push(Math.hypot(...b[p].map((x, d) => x - b[q][d]))); }
    const rank = (x) => { const o = x.map((_, i) => i).sort((i, j) => x[i] - x[j]), r = []; o.forEach((i, k) => (r[i] = k)); return r; }, ru = rank(u), rv = rank(v), m = (ru.length - 1) / 2;
    let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < ru.length; i++) { sxy += (ru[i] - m) * (rv[i] - m); sxx += (ru[i] - m) ** 2; syy += (rv[i] - m) ** 2; }
    return sxy / Math.sqrt(sxx * syy);
  }
  // Ranks of the input distances over all pairs, scaled to 0..1 (ties are not expected in this data).
  function ranks(D) {
    const idx = []; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) idx.push(i * N + j);
    idx.sort((p, q) => D[p] - D[q]); const B = new Float32Array(N * N);
    idx.forEach((p, k) => { const i = Math.floor(p / N), j = p % N; B[i * N + j] = B[j * N + i] = k / (idx.length - 1); });
    return B;
  }
  F.core = { K, PER, N, ITER, data, dist2, affinities, run, ratio, local, global, ranks };
})();
