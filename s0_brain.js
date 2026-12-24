// Opening: what dimensionality reduction is, on real data. 15,603 single nuclei from human middle temporal gyrus (Hodge et al. 2019):
// a brain outline for context, one nucleus and its gene measurements, the table of nuclei by genes, each row turned into one dot of a
// map, and two checks computed from that map (data/mtg.json, written by anchor/runs/film/export_mtg.py). The outline is an
// illustration: no point is ever drawn at an anatomical position.
(function () {
  const F = window.F, { seg, ease } = F, CYAN = '#37e0ff', GOLD = '#ffe9a6';
  F.loadIntro = async function () { F.mtg = await (await fetch('data/mtg.json')).json(); };
  // lateral view, unit box (x right, y down); a closed outline, the lateral sulcus, the cerebellum and the brain stem
  const OUT = [[0.08, 0.52], [0.10, 0.36], [0.20, 0.20], [0.36, 0.10], [0.55, 0.08], [0.74, 0.14], [0.88, 0.28], [0.94, 0.46], [0.90, 0.60], [0.78, 0.66], [0.66, 0.64], [0.60, 0.70], [0.48, 0.80], [0.34, 0.82], [0.22, 0.74], [0.24, 0.64], [0.14, 0.62]];
  const SULC = [[0.24, 0.63], [0.34, 0.60], [0.46, 0.55], [0.62, 0.50]], MTG = [[0.27, 0.74], [0.38, 0.73], [0.50, 0.69], [0.58, 0.64]];
  const FOLDS = [[[0.50, 0.09], [0.47, 0.22], [0.49, 0.34], [0.45, 0.47]], [[0.62, 0.10], [0.60, 0.24], [0.63, 0.36], [0.60, 0.46]], [[0.30, 0.17], [0.34, 0.28], [0.30, 0.40], [0.33, 0.50]], [[0.16, 0.36], [0.24, 0.40], [0.22, 0.50]], [[0.76, 0.18], [0.74, 0.32], [0.78, 0.44], [0.74, 0.56]], [[0.86, 0.34], [0.84, 0.46], [0.86, 0.56]], [[0.30, 0.68], [0.42, 0.65], [0.54, 0.60]]];
  function smooth(c, pts, closed, X, Y) {       // a curve through the points (Catmull-Rom as cubic segments)
    const n = pts.length, g = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    c.beginPath(); c.moveTo(X(pts[0][0]), Y(pts[0][1]));
    for (let i = 0; i < (closed ? n : n - 1); i++) { const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      c.bezierCurveTo(X(p1[0] + (p2[0] - p0[0]) / 6), Y(p1[1] + (p2[1] - p0[1]) / 6), X(p2[0] - (p3[0] - p1[0]) / 6), Y(p2[1] - (p3[1] - p1[1]) / 6), X(p2[0]), Y(p2[1])); }
  }
  const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (k) => { const q = (k + h / 30) % 12; return l - a * Math.max(-1, Math.min(q - 3, 9 - q, 1)); }; return [f(0), f(8), f(4)]; };

  F.film.add({
    id: 'open', label: 'Mapping high-dimensional data', short: 'Opening', year: '', color: CYAN, mood: 'open',
    init(S) {
      const d = F.mtg, n = d.n, st = { out: 0, grid: 0, row: 0, tbl: 0, m: 0, col: 0, chain: 0, nb: 0, grp: 0, a: 1, k: 1, d };
      // one hue family for each class of the annotation: inhibitory cool, excitatory warm, non-neuronal green
      const fam = { GABAergic: [185, 265], Glutamatergic: [5, 55], 'Non-neuronal': [95, 150] }, cnt = {}, seen = {};
      d.cls.forEach((c) => (cnt[c] = (cnt[c] || 0) + 1));
      st.hue = d.subs.map((s, i) => { const c = d.cls[i], j = (seen[c] = (seen[c] || 0) + 1) - 1, [h0, h1] = fam[c]; return hsl(h0 + (h1 - h0) * (cnt[c] > 1 ? j / (cnt[c] - 1) : 0.5), 0.85, 0.62); });
      const grid = new Float32Array(n * 3), map = new Float32Array(n * 3), grey = new Float32Array(n * 3), col = new Float32Array(n * 3), dl = new Float32Array(n), r = F.rng(3);
      const cols = 180, rows = Math.ceil(n / cols), turn = d.aspect[1] > d.aspect[0], ax = turn ? d.aspect[1] : d.aspect[0], ay = turn ? d.aspect[0] : d.aspect[1], s = Math.min(4.9 / ax, 2.35 / ay);   // a map may be turned freely: its long side lies across the screen
      for (let i = 0; i < n; i++) {
        grid.set([-2.5 + 5 * ((i % cols) + 0.5) / cols, 0.006, -1.2 + 2.25 * (Math.floor(i / cols) + 0.5) / rows], i * 3);
        { const u = d.xy[i * 2 + (turn ? 1 : 0)] / 4095, v = d.xy[i * 2 + (turn ? 0 : 1)] / 4095; map.set([(u - ax / 2) * s, 0.006, -(v - ay / 2) * s - 0.1], i * 3); }
        grey.set([0.55, 0.6, 0.7], i * 3); col.set(st.hue[d.sub[i]], i * 3); dl[i] = r();
      }
      dl[d.sel] = 0; st.gridP = grid; st.mapP = map;
      st.cloud = S.make(new F.Cloud(S.world)); st.cloud.set({ a0: grid, a1: map, c0: grey, c1: col, dl });
      st.sheet = S.make(new F.Sheet(S.world, 6.0, 3.0, 0x37e0ff));
      const at = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
      st.cen = d.subs.map((_, k) => { let x = 0, z = 0, m = 0; for (let i = 0; i < n; i++) if (d.sub[i] === k) { x += map[i * 3]; z += map[i * 3 + 2]; m++; } return [x / m, 0.006, z / m]; });
      st.selAt = (t) => { const a = at(grid, d.sel), b = at(map, d.sel), e = ease(t); return [a[0] + (b[0] - a[0]) * e, 0.006, a[2] + (b[2] - a[2]) * e]; };
      st.mapAt = (i) => at(map, i);
      Object.assign(st, { m: 1, col: 1, a: 0.55 });                         // the poster: the finished map, dimmed
      return st;
    },
    beats: [
      { dur: 1 },                                                           // the poster, before Play
      {
        dur: 8, cap: 'Dimensionality reduction is used to visualize high-dimensional data, such as single-cell measurements from the brain.', sub: 'Here: gene activity in thousands of individual cells.',
        cite: 'Data: 15,603 single nuclei from human middle temporal gyrus. R. D. Hodge et al., Nature 573, 61 (2019); Allen Institute for Brain Science.',
        on(st, S, quiet) { Object.assign(st, { out: 0, grid: 0, row: 0, tbl: 0, m: 0, col: 0, chain: 0, nb: 0, grp: 0, a: 0, k: quiet ? 1 : 0.05 }); },
        tick(st, u) { st.out = ease(seg(u, 0.02, 0.3)) * (1 - ease(seg(u, 0.62, 0.8))); st.grid = ease(seg(u, 0.7, 0.95)); st.a = 0.5 * st.grid; },
      },
      {
        dur: 10, cap: 'Each cell is described by thousands of numbers.', sub: 'Each measured gene adds a dimension to that description.',
        on(st, S, quiet) { Object.assign(st, { out: 0, grid: 1, a: 0.5, m: 0, col: 0, chain: 0, nb: 0, grp: 0 }); if (!quiet) F.sfx.lock(); },
        tick(st, u) { st.row = ease(seg(u, 0.04, 0.28)); st.tbl = ease(seg(u, 0.42, 0.7)); },
      },
      {
        dur: 10, cap: 'Dimensionality reduction replaces each long list with fewer coordinates.', sub: 'For a map, we choose two: one horizontal and one vertical.',
        on(st, S, quiet) { Object.assign(st, { out: 0, grid: 1, row: 1, tbl: 1, nb: 0, grp: 0 }); if (!quiet) F.sfx.whoosh(1.2); },
        tick(st, u) { st.tbl = 1 - ease(seg(u, 0.05, 0.3)); st.row = 1 - ease(seg(u, 0.2, 0.4)); st.chain = ease(seg(u, 0.05, 0.25)); st.m = seg(u, 0.3, 0.8); st.a = 0.5 + 0.4 * ease(seg(u, 0.3, 0.6)); st.col = ease(seg(u, 0.8, 1)); },
      },
      {
        dur: 10, cap: 'The challenge is deciding which relationships to preserve.', sub: 'Reducing thousands of dimensions to two can change who appears nearby and how far apart groups appear.',
        on(st) { Object.assign(st, { out: 0, grid: 1, row: 0, tbl: 0, chain: 0, m: 1, col: 1, a: 0.9 }); },
        tick(st, u) { st.nb = ease(seg(u, 0.05, 0.2)) * (1 - ease(seg(u, 0.5, 0.6))); st.grp = ease(seg(u, 0.6, 0.78)); },
      },
      {
        dur: 9, cap: 'We want similar cells to remain neighbors, while also preserving relationships between groups.', sub: 'To understand how different methods approach this problem, we\u2019ll start with a simpler dataset.',
        on(st) { Object.assign(st, { out: 0, grid: 1, row: 0, tbl: 0, chain: 0, m: 1, col: 1, nb: 0 }); },
        tick(st, u) { st.grp = 1 - ease(seg(u, 0, 0.2)); st.a = 0.9 - 0.75 * ease(seg(u, 0.55, 1)); },
      },
    ],
    render(st, S) {
      const d = st.d, c = S.ov, z = S.dpr, small = S.W / z < 700, narrow = S.W < S.H;
      const sel = st.selAt(st.m), zf = st.nb, P0 = narrow ? [0, 7.6, 3.4] : [Math.sin(S.time * 0.1) * 0.25, 4.3, 3.5], A0 = [0, 0, narrow ? 0.1 : 0.25], mix = (a, b) => a.map((v, i) => v + (b[i] - v) * zf);
      S.aim(mix(P0, [sel[0], narrow ? 1.5 : 0.85, sel[2] + 0.7]), mix(A0, [sel[0], 0, sel[2] - 0.05]), [0, 1, 0], st.nb > 0 || st.zoomed ? 0.07 : st.k); st.zoomed = st.nb > 0 ? 1 : st.zoomed && st.grp < 0.99 ? 1 : 0;   // closer for the neighbors of one nucleus
      st.sheet.place([0, 0, 0], [1, 0, 0], [0, 0, 1], 0.5);
      st.cloud.draw({ t: st.m, spread: 0.5, color: st.col, size: (small ? 0.022 : 0.016) * (1 - 0.55 * st.nb), alpha: st.a });
      const font = (px, mono, w = 400) => { c.font = `${w} ${px * z}px ${mono ? "'IBM Plex Mono', monospace" : "'Jost', sans-serif"}`; };
      if (st.out > 0.01) {                                                  // the outline: context only
        const w = Math.min(S.W * 0.5, S.H * 0.62), x0 = (S.W - w) / 2, y0 = S.H * 0.1, X = (x) => x0 + x * w, Y = (y) => y0 + y * w * 0.86;
        c.globalAlpha = st.out; c.strokeStyle = '#cfe9ff'; c.lineWidth = 2 * z; c.lineJoin = 'round'; c.lineCap = 'round';
        smooth(c, OUT, true, X, Y); c.stroke(); c.globalAlpha = st.out * 0.6; c.lineWidth = 1.3 * z; smooth(c, SULC, false, X, Y); c.stroke();
        for (const g of FOLDS) { smooth(c, g, false, X, Y); c.stroke(); }
        c.beginPath(); c.ellipse(X(0.79), Y(0.77), w * 0.12, w * 0.07, -0.2, 0, 6.2832); c.stroke(); c.beginPath(); c.moveTo(X(0.61), Y(0.74)); c.quadraticCurveTo(X(0.62), Y(0.86), X(0.66), Y(0.97)); c.stroke();
        c.globalAlpha = st.out; c.strokeStyle = CYAN; c.lineWidth = 7 * z; smooth(c, MTG, false, X, Y); c.stroke();
        font(small ? 12 : 15, false, 500); c.fillStyle = CYAN; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('middle temporal gyrus', X(0.3), Y(0.9));
        font(small ? 10 : 12); c.fillStyle = '#aab6cb'; c.fillText('illustration, for orientation only', X(0.3), Y(0.9) + 18 * z); c.globalAlpha = 1;
      }
      if (st.grid > 0.01 && st.m < 0.02 && st.row < 0.02 && st.tbl < 0.02) S.label(`${d.n.toLocaleString('en-US')} nuclei, one dot each, in no particular order`, [0, 0, -1.42], '#e6ecf7', { size: small ? 12 : 15, align: 'center', alpha: st.grid, halo: true });
      const sp = S.px(sel);
      if (st.grid > 0.5 && (st.row > 0.01 || st.m > 0 || st.chain > 0)) S.dot(sel, '#ffffff', 7, Math.max(st.row, st.m > 0 ? 1 : 0, st.chain), true);
      if (st.row > 0.01) {                                                  // one nucleus and its measurements, then the table
        const ncol = small ? 5 : d.genes.length, cw = (small ? 46 : 74) * z, lw = (small ? 78 : 118) * z, rh = (small ? 22 : 28) * z, w = lw + cw * (ncol + 1), x0 = (S.W - w) / 2, y0 = S.H * (small ? 0.2 : 0.16), nr = d.rows.length;
        const h = rh * (1 + 1 + (nr - 1 + 1) * st.tbl);
        c.globalAlpha = 0.9 * st.row; c.fillStyle = 'rgba(2,6,14,0.9)'; c.fillRect(x0 - 16 * z, y0 - 12 * z, w + 32 * z, h + 50 * z);
        c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = z; c.beginPath(); c.moveTo(sp[0], sp[1]); c.lineTo(x0 + lw / 2, y0 + rh * 2); c.stroke();
        c.textBaseline = 'middle'; font(small ? 10.5 : 12.5, true, 500); c.fillStyle = CYAN; c.textAlign = 'right'; c.globalAlpha = st.row;
        for (let j = 0; j < ncol; j++) c.fillText(d.genes[j], x0 + lw + cw * (j + 1) - 8 * z, y0 + rh / 2); c.fillText('\u2026', x0 + lw + cw * (ncol + 1) - 8 * z, y0 + rh / 2);
        for (let i = 0; i < nr; i++) { const a = i ? st.tbl : 1; if (a < 0.01) continue; const y = y0 + rh * (1.5 + i * (i ? st.tbl : 1));
          c.globalAlpha = st.row * a; if (!i) { c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(x0 - 6 * z, y - rh / 2, w + 12 * z, rh); }
          font(small ? 10.5 : 12.5, false, i ? 400 : 600); c.fillStyle = i ? '#aab6cb' : '#ffffff'; c.textAlign = 'left'; c.fillText(i ? `nucleus ${i + 1}` : 'this nucleus', x0, y);
          font(small ? 10.5 : 12.5, true); c.textAlign = 'right'; c.fillStyle = i ? '#cfd8e6' : '#ffffff';
          for (let j = 0; j < ncol; j++) c.fillText(d.table[i][j].toFixed(1), x0 + lw + cw * (j + 1) - 8 * z, y); c.fillText('\u2026', x0 + lw + cw * (ncol + 1) - 8 * z, y); }
        if (st.tbl > 0.5) { c.globalAlpha = st.row * st.tbl; font(small ? 10.5 : 12.5); c.fillStyle = '#aab6cb'; c.textAlign = 'left'; c.fillText(`\u22ee   ${d.n.toLocaleString('en-US')} nuclei in all`, x0, y0 + rh * (1.5 + nr * st.tbl)); }
        c.globalAlpha = st.row; font(small ? 10 : 12); c.fillStyle = '#aab6cb'; c.textAlign = 'left';
        c.fillText(`Prepared gene-expression measurements: ${d.nGenes.toLocaleString('en-US')} selected genes of ${d.nMeasured.toLocaleString('en-US')} measured, normalized, log scale.`.slice(0, small ? 58 : 200), x0, y0 + h + 24 * z);
        c.globalAlpha = 1;
      }
      if (st.chain > 0.01) S.label('gene measurements  \u2192  two coordinates  \u2192  one point on a map', [0, 0, -1.62], GOLD, { size: small ? 12 : 17, weight: 500, align: 'center', alpha: st.chain, halo: true });
      if (st.m > 0.02 && st.nb < 0.01 && st.grp < 0.01 && st.a > 0.6) {
        const q = [d.xy[d.sel * 2], d.xy[d.sel * 2 + 1]];
        S.label(`(${(q[0] / 100).toFixed(1)}, ${(q[1] / 100).toFixed(1)})`, sel, '#ffffff', { size: 13, mono: true, dx: 12, dy: -12, alpha: ease(seg(st.m, 0.2, 0.5)), halo: true });
        if (st.col > 0.3) S.label(`Map: ${d.method}, from 50 principal components of the prepared measurements. Colors: cell types annotated in the study, added afterwards.`, [0, 0, -1.62], '#aab6cb', { size: small ? 10 : 13, align: 'center', dy: 24, alpha: st.col, halo: true });
      }
      if (st.nb > 0.01) {                                                   // the selected nucleus: nearest in the data (lines) against nearest on the map (ring)
        const onMap = new Set(d.nnMap);
        for (const j of d.nnData) { S.line(sel, st.mapAt(j), onMap.has(j) ? '#ffffff' : GOLD, 1.3, 0.85 * st.nb); S.dot(st.mapAt(j), onMap.has(j) ? '#ffffff' : GOLD, 3.5, st.nb); }
        c.globalAlpha = st.nb; c.textAlign = 'center'; c.textBaseline = 'middle'; font(small ? 11 : 15, false, 500); c.fillStyle = '#ffffff'; c.lineWidth = 3 * z; c.strokeStyle = 'rgba(1,4,10,0.85)';
        const t1 = `This nucleus: ${d.selKeep} of its ${d.k} nearest neighbors in the data are among its ${d.k} nearest on the map. Across the map: ${Math.round(100 * d.keep)}%.`, t2 = 'Lines: its nearest neighbors in the data. Gold: no longer among its nearest on the map.';
        c.strokeText(t1, S.W / 2, S.H * 0.14, S.W - 30 * z); c.fillText(t1, S.W / 2, S.H * 0.14, S.W - 30 * z); font(small ? 10 : 12.5); c.fillStyle = '#aab6cb'; c.strokeText(t2, S.W / 2, S.H * 0.14 + 22 * z, S.W - 30 * z); c.fillText(t2, S.W / 2, S.H * 0.14 + 22 * z, S.W - 30 * z); c.globalAlpha = 1;
      }
      if (st.grp > 0.01) {                                                  // groups: annotated cell types, their centres on the map
        const k0 = d.subs.indexOf(d.selSub);
        st.cen.forEach((p, k) => { if (k !== k0) S.line(st.cen[k0], p, '#ffffff', 1, 0.45 * st.grp); S.dot(p, '#ffffff', 4, st.grp, true); if (!small || k === k0) S.label(d.subs[k], p, '#ffffff', { size: 11.5, dx: 8, dy: -9, alpha: st.grp, halo: true }); });
        S.label(`Distances between the ${d.subs.length} annotated cell types: rank correlation between data and map ${d.rho.toFixed(2)}.`, [0, 0, -1.62], '#ffffff', { size: small ? 11 : 15, align: 'center', alpha: st.grp, halo: true });
        S.label('Near on this map means similar gene activity, not nearby in the brain. The annotations were not given to the method.', [0, 0, -1.62], '#aab6cb', { size: small ? 10 : 12.5, align: 'center', dy: 20, alpha: st.grp, halo: true });
      }
    },
  });
})();
