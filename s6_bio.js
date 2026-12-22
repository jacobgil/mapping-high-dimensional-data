// Biology. First 23,822 cells of adult mouse cortex (Tasic et al. 2018, as prepared by Kobak & Berens 2019): t-SNE, then AnchorMap, with two
// scores per method computed by anchor/runs/film/export_tasic.py (data/tasic.json). Then 3,450 people of the 1000 Genomes Project, mapped
// from their DNA: UMAP, then AnchorMap, then every
// person moved to the place where they were sampled. Each map was only turned, scaled and shifted to lie over the world; the fit to
// geography is the rank correlation between map distances and great-circle distances for the 16 populations sampled at home.
(function () {
  const F = window.F, { seg, ease } = F, GOLD = '#ffe9a6';
  const SUP = [['Africa', '#ffb02e'], ['Europe', '#4ad6ff'], ['South Asia', '#b08bff'], ['East Asia', '#58e6a8'], ['Americas', '#ff6b8a']];
  const wx = (x) => (x - 4) / 62, wz = (y) => -(y - 20) / 62;
  F.tasic = null; fetch('data/tasic.json').then((r) => r.json()).then((d) => { F.tasic = d; }).catch(() => {});
  const CLS = { GABAergic: 'Inhibitory neurons', Glutamatergic: 'Excitatory neurons', 'Non-Neuronal': 'Non-neuronal cells' };
  F.kg = null; fetch('data/kg.json').then((r) => r.json()).then((d) => { F.kg = d; }).catch(() => {});

  function build(S) {
    const d = F.kg, n = d.n, arr = (a) => { const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { o[i * 3] = wx(a[i * 2]); o[i * 3 + 1] = 0.006; o[i * 3 + 2] = wz(a[i * 2 + 1]); } return o; };
    const umap = arr(d.methods.umap), anchor = arr(d.methods.anchormap), place = arr(d.place), col = new Float32Array(n * 3), dim = new Float32Array(n * 3), dl = new Float32Array(n), r = F.rng(4);
    for (let i = 0; i < n; i++) { const c = F.hex(SUP[d.sup[i]][1]); col.set(c, i * 3); dim.set(d.home[i] ? c : c.map((v) => v * 0.16), i * 3); dl[i] = r(); }
    const cen = (P, homeOnly) => SUP.map((_, k) => { let x = 0, z = 0, m = 0; for (let i = 0; i < n; i++) if (d.sup[i] === k && (!homeOnly || d.home[i] || k === 4)) { x += P[i * 3]; z += P[i * 3 + 2]; m++; } return [x / m, 0.006, z / m]; });   // the Americas have no population sampled at home
    const A = new F.Cloud(S.world), B = new F.Cloud(S.world); S.make(A); S.make(B);
    A.set({ a0: umap, a1: anchor, c0: col, c1: col, dl }); B.set({ a0: anchor, a1: place, c0: col, c1: dim, dl });
    const land = d.land.map((p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([wx(p[i]), 0, wz(p[i + 1])]); return o; });
    const mean = (k) => (d.fit[k].reduce((a, b) => a + b, 0) / d.fit[k].length).toFixed(2);
    const t = F.tasic, tn = t.n, tarr = (a) => { const o = new Float32Array(tn * 3); for (let i = 0; i < tn; i++) { o[i * 3] = (a[i * 2] / 4095 - 0.5) * 2.75; o[i * 3 + 1] = 0.006; o[i * 3 + 2] = -(a[i * 2 + 1] / 4095 - 0.5) * 2.75 - 0.05; } return o; };
    const ts = tarr(t.maps.tsne), ta = tarr(t.maps.anchormap), tc = new Float32Array(tn * 3), tdl = new Float32Array(tn), pal = t.colors.map((h) => F.hex(h));
    for (let i = 0; i < tn; i++) { tc.set(pal[t.cl[i]], i * 3); tdl[i] = r(); }
    const T = new F.Cloud(S.world); S.make(T); T.set({ a0: ts, a1: ta, c0: tc, c1: tc, dl: tdl });
    const tcen = (P) => t.classes.map((_, k) => { let x = 0, z = 0, m = 0; for (let i = 0; i < tn; i++) if (t.cls[t.cl[i]] === k) { x += P[i * 3]; z += P[i * 3 + 2]; m++; } return [x / m, 0.006, z / m]; });
    return { ok: true, A, B, T, tcens: [tcen(ts), tcen(ta)], outline: land, cens: [cen(umap), cen(anchor), cen(place, true)], fit: { umap: mean('umap'), tsne: mean('tsne'), anchormap: mean('anchormap') }, sheet: S.make(new F.Sheet(S.world, 6.0, 3.0, 0xffe9a6)) };
  }

  F.film.add({
    id: 'bio', label: 'In biology', short: 'Biology', year: '', color: GOLD, mood: 'tension',
    init(S) { return Object.assign({ m: 0, w: 0, land: 0, names: 1, fits: 0, k: 1, tz: 1, tm: 0, tsc: 0 }, F.kg && F.tasic ? build(S) : { ok: false }); },
    beats: [
      {
        dur: 7, cap: 'Back to the brain: 23,822 cells from adult mouse cortex, mapped by t-SNE.', sub: 'Colors are the cell types assigned in the original study. No method was given them.',
        cite: 'Data: B. Tasic et al., Nature 563, 72 (2018), as prepared by D. Kobak and P. Berens, Nature Communications 10, 5416 (2019).', verdict: {},
        on(st, S, quiet) { st.tz = 1; st.tm = 0; st.tsc = 0; st.k = quiet ? 1 : 0.03; },
      },
      {
        dur: 10, cap: 'The same cells, mapped by AnchorMap.', sub: 'We compare the distances between the 133 cell types in the data and on each map, and the share of each cell\u2019s nearest neighbors that is preserved.', verdict: {},
        on(st, S, quiet) { st.tz = 1; st.tsc = 0; if (!quiet) F.sfx.whoosh(2); },
        tick(st, u) { st.tm = ease(seg(u, 0.08, 0.5)); st.tsc = ease(seg(u, 0.55, 0.75)); },
      },
      {
        dur: 6.5, cap: '3,450 people from 26 populations, mapped from their DNA.', sub: 'UMAP separates the populations well. Where it puts each one is arbitrary.',
        cite: 'Data: 1000 Genomes Project. UMAP of this cohort: A. Diaz-Papkovich et al., PLoS Genetics (2019).', verdict: { near: 'yes', far: 'no' },
        on(st, S, quiet) { st.tz = 0; st.m = 0; st.w = 0; st.land = 0; st.fits = 0; st.k = quiet ? 1 : 0.03; },
      },
      {
        dur: 6.5, cap: 'The same people, mapped by AnchorMap.', sub: 'The groups are still separate. Their arrangement has changed.', verdict: { near: 'yes', far: 'yes' },
        on(st, S, quiet) { st.tz = 0; st.w = 0; st.land = 0; st.fits = 0; if (!quiet) F.sfx.whoosh(2); },
        tick(st, u) { st.m = ease(seg(u, 0.08, 0.6)); },
      },
      {
        dur: 9, cap: 'Now move every person to the place where they were sampled.', sub: 'Most groups were already close to home: the map of their DNA looks like a map of the world. (Dimmed: populations sampled far from their ancestral region.)',
        verdict: { near: 'yes', far: 'yes' },
        on(st, S, quiet) { st.tz = 0; st.m = 1; st.fits = 0; if (!quiet) F.sfx.braam(); },
        tick(st, u) { st.land = ease(seg(u, 0.05, 0.35)); st.w = ease(seg(u, 0.4, 0.85)); },
      },
      {
        dur: 8, cap: 'The method was given DNA and no geography.', sub: 'Agreement between distances on the map and distances on the globe, for the 16 populations sampled in their home region (1 is perfect).',
        verdict: { near: 'yes', far: 'yes' },
        on(st, S, quiet) { st.tz = 0; st.m = 1; st.land = 1; },
        tick(st, u) { st.w = 1 - ease(seg(u, 0, 0.3)); st.fits = ease(seg(u, 0.3, 0.5)); },
      },
    ],
    render(st, S) {
      if (!st.ok) { if (!F.kg || !F.tasic) return; Object.assign(st, build(S)); }
      const narrow = S.W < S.H; S.aim(narrow ? [0, 7.6, 3.4] : [Math.sin(S.time * 0.12) * 0.35, 4.3, 3.5], [0, 0, narrow ? 0.1 : 0.25], [0, 1, 0], st.k);
      st.sheet.place([0, 0, 0], [1, 0, 0], [0, 0, 1], 0.6);
      st.T.draw({ t: st.tm, spread: 0.5, size: S.W / S.dpr < 700 ? 0.02 : 0.013, alpha: st.tz ? 0.95 : 0 });
      if (st.tz) {                                                            // mouse cortex: class names at their centres, then the two scores of each method
        st.A.draw({ t: 0, alpha: 0 }); st.B.draw({ t: 0, alpha: 0 });
        const t = F.tasic, a0 = st.tcens[0], a1 = st.tcens[1], small = S.W / S.dpr < 700;
        t.classes.forEach((name, k) => { if (CLS[name]) S.label(CLS[name], [a0[k][0] + (a1[k][0] - a0[k][0]) * st.tm, 0.006, a0[k][2] + (a1[k][2] - a0[k][2]) * st.tm], '#ffffff', { size: narrow ? 11 : 14, weight: 500, align: 'center', dy: narrow ? -16 : -30, halo: true }); });
        S.label(st.tm < 0.5 ? 't-SNE' : 'AnchorMap', [-2.7, 0.006, -1.3], st.tm < 0.5 ? '#ff5cc8' : GOLD, { size: small ? 14 : 20, weight: 600, halo: true });
        if (st.tsc > 0.01) { const c = S.ov, z = S.dpr, rows = [['t-SNE', 'tsne', '#ff5cc8'], ['UMAP', 'umap', '#8dff6a'], ['AnchorMap', 'anchormap', GOLD]], w = (small ? 300 : 430) * z, rh = (small ? 20 : 26) * z, x0 = S.W - w - (small ? 12 : 56) * z, y0 = S.H * 0.14, f = (px, wt = 400, mono) => { c.font = `${wt} ${px * z}px ${mono ? "'IBM Plex Mono', monospace" : "'Jost', sans-serif"}`; };
          c.globalAlpha = 0.92 * st.tsc; c.fillStyle = 'rgba(2,6,14,0.9)'; c.fillRect(x0 - 14 * z, y0 - 14 * z, w + 28 * z, rh * 4.2 + 44 * z); c.globalAlpha = st.tsc; c.textBaseline = 'middle';
          f(small ? 10 : 12); c.fillStyle = '#aab6cb'; c.textAlign = 'right'; c.fillText('cell-type distances', x0 + w * 0.68, y0 + rh * 0.4); c.fillText('neighbors kept', x0 + w, y0 + rh * 0.4);
          rows.forEach(([name, key, col], i) => { const y = y0 + rh * (1.5 + i); f(small ? 12 : 15, i === 2 ? 600 : 400); c.fillStyle = col; c.textAlign = 'left'; c.fillText(name, x0, y); f(small ? 12 : 15, 400, true); c.fillStyle = '#ffffff'; c.textAlign = 'right'; c.fillText(t.rho[key].toFixed(2), x0 + w * 0.68, y); c.fillText(Math.round(100 * t.keep[key]) + '%', x0 + w, y); });
          f(small ? 9.5 : 11.5); c.fillStyle = '#8fa0bb'; c.textAlign = 'left'; c.fillText('Mean of three runs. Distances: rank correlation between data and map,', x0, y0 + rh * 4.7, w); c.fillText('133 cell-type means. Neighbors: 15 nearest, 2,000 cells.', x0, y0 + rh * 4.7 + 15 * z, w); c.globalAlpha = 1; }
        return;
      }
      if (st.land > 0.01) for (const p of st.outline) S.path(p, '#8fb7d9', 1, 0.5 * st.land);
      const size = S.W / S.dpr < 700 ? 0.03 : 0.022;
      const second = st.w > 0 || st.land > 0.99;                             // both clouds are always in the scene: the idle one is drawn transparent
      st.B.draw({ t: st.w, color: st.w, spread: 0.25, size, alpha: second ? 0.95 : 0 }); st.A.draw({ t: st.m, spread: 0.5, size, alpha: second ? 0 : 0.95 });
      const c0 = st.w > 0 ? st.cens[1] : st.cens[0], c1 = st.w > 0 ? st.cens[2] : st.cens[1], t = st.w > 0 ? st.w : st.m;
      SUP.forEach(([name, col], k) => S.label(name, [c0[k][0] + (c1[k][0] - c0[k][0]) * t, 0.006, c0[k][2] + (c1[k][2] - c0[k][2]) * t], col, { size: narrow ? 11 : 15, weight: 500, align: 'center', dy: narrow ? -14 : -26, halo: true }));
      if (st.fits > 0.01) [['UMAP', st.fit.umap, '#8dff6a'], ['t-SNE', st.fit.tsne, '#ff5cc8'], ['AnchorMap', st.fit.anchormap, GOLD]].forEach(([name, v, col], i) =>
        S.label(`${name}  ${v}`, [-1.9 + i * 1.9, 0.006, -1.78], col, { size: i === 2 ? 22 : 17, weight: i === 2 ? 600 : 400, align: 'center', alpha: st.fits, halo: true }));
    },
  });
})();
