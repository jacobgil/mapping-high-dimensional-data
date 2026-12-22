// Before the history: the two things a map can keep. Local structure is who sits next to whom; global structure is
// how the groups are arranged. The viewer can point at the cloud to pick a point or a group.
(function () {
  const F = window.F, { seg, ease, v3 } = F;
  const K = 8, PER = 45, N = K * PER, C0 = [0, 1.25, 0];
  const HUES = ['#ff6b5c', '#ffa23e', '#ffd84a', '#ff7fb6', '#4ad6ff', '#5c8dff', '#58e6a8', '#b08bff'].map(F.hex);
  const CSS = ['#ff6b5c', '#ffa23e', '#ffd84a', '#ff7fb6', '#4ad6ff', '#5c8dff', '#58e6a8', '#b08bff'];

  function build() {
    const r = F.rng(7), P = new Float32Array(N * 3), c0 = new Float32Array(N * 3), dl = new Float32Array(N), cen = [];
    const off = [[0.3, 0.3, 0.3], [-0.3, -0.3, 0.3], [-0.3, 0.3, -0.3], [0.3, -0.3, -0.3]];
    for (let k = 0; k < K; k++) cen.push(v3.add(C0, [(k < 4 ? -1.15 : 1.15) + off[k % 4][0], off[k % 4][1], off[k % 4][2]]));
    for (let i = 0; i < N; i++) { const k = i % K; for (let d = 0; d < 3; d++) P[i * 3 + d] = cen[k][d] + r.normal() * 0.085; c0.set(HUES[k], i * 3); dl[i] = r(); }
    const nn = [];
    for (let i = 0; i < N; i++) { const d = []; for (let j = 0; j < N; j++) if (j !== i) d.push([(P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2, j]); d.sort((a, b) => a[0] - b[0]); nn.push(d.slice(0, 10).map((x) => x[1])); }
    return { P, c0, dl, cen, nn };
  }
  const at = (D, i) => [D.P[i * 3], D.P[i * 3 + 1], D.P[i * 3 + 2]];

  F.film.add({
    id: 'terms', label: 'Local and global structure', short: 'Local, global', year: '', color: '#37e0ff', mood: 'open',
    init(S) {
      const D = build(), st = { D, alpha: 0, local: 0, global: 0, sel: 0, grp: 0, k: 1 };
      st.sheet = S.make(new F.Sheet(S.world, 3.6, 2.6));
      st.cloud = S.make(new F.Cloud(S.world)); st.cloud.set({ a0: D.P, a1: D.P, c0: D.c0, c1: D.c0, dl: D.dl });
      return st;
    },
    beats: [
      {
        dur: 4.5, cap: 'Example data: 360 points in eight groups. The groups form two families.', sub: 'Every map in this film is judged on two things, shown next.',
        on(st, S, quiet) { st.k = quiet ? 1 : 0.03; },
        tick(st, u) { st.alpha = 0.95 * ease(seg(u, 0, 0.4)); },
      },
      {
        dur: 7.5, cap: 'Local structure: the nearest neighbours of each point.',
        sub: 'Move the pointer over the cloud to pick a point and see its neighbours.',
        on(st, S, quiet) { st.alpha = 0.95; if (!quiet) F.sfx.bell('A5', 0.07); },
        tick(st, u) { st.local = ease(seg(u, 0.05, 0.2)) * (1 - ease(seg(u, 0.94, 1))); },
      },
      {
        dur: 7.5, cap: 'Global structure: how the groups are arranged.',
        sub: 'Which groups are near each other, which are far apart, and by how much. Point at a group to measure from it.',
        on(st, S, quiet) { st.local = 0; if (!quiet) F.sfx.bell('D5', 0.07); },
        tick(st, u) { st.global = ease(seg(u, 0.05, 0.2)) * (1 - ease(seg(u, 0.94, 1))); },
      },
      {
        dur: 5, cap: 'The two lights at the top right score each method on local and on global structure.',
        sub: '\u2713 kept, \u2717 lost, ~ partly.',
        on(st, S, quiet) { st.global = 0; st.local = 0; if (!quiet) F.sfx.lock(); },
      },
    ],
    render(st, S) {
      const D = st.D, a = 0.4 + S.time * 0.08;
      S.aim([Math.sin(a) * 5.0, 2.1, Math.cos(a) * 5.0], [0, 1.0, 0], [0, 1, 0], st.k);
      st.sheet.place([0, 0, 0], [1, 0, 0], [0, 0, 1], 1);
      st.cloud.draw({ t: 0, size: 0.034, alpha: st.alpha });
      if (st.local > 0.01) {
        if (S.hot()) { let bd = 1e9; for (let j = 0; j < N; j++) { const q = S.px(at(D, j)), d = (q[0] - S.ptr[0]) ** 2 + (q[1] - S.ptr[1]) ** 2; if (d < bd) { bd = d; st.sel = j; } } }
        else st.sel = (Math.floor(S.time / 1.0) * 101 + 5) % N;
        const p = at(D, st.sel);
        for (const j of D.nn[st.sel]) { S.line(p, at(D, j), '#ffffff', 1.6, 0.9 * st.local); S.dot(at(D, j), '#ffffff', 3, st.local); }
        S.dot(p, '#ffffff', 8, st.local, true);
        S.label('its 10 nearest neighbours', p, '#ffffff', { size: 14, dx: 16, dy: -16, alpha: st.local, halo: true });
      }
      if (st.global > 0.01) {
        if (S.hot()) { let bd = 1e9; D.cen.forEach((c, k) => { const q = S.px(c), d = (q[0] - S.ptr[0]) ** 2 + (q[1] - S.ptr[1]) ** 2; if (d < bd) { bd = d; st.grp = k; } }); }
        else st.grp = (Math.floor(S.time / 1.5) * 3) % K;
        const c = D.cen[st.grp], dist = D.cen.map((o) => v3.len(v3.sub(o, c))), near = Math.min(...dist.filter((d) => d > 0));
        D.cen.forEach((o, k) => {
          if (k === st.grp) return; const same = (k < 4) === (st.grp < 4);
          S.line(c, o, same ? '#ffffff' : '#8fa6bb', same ? 2 : 1.3, (same ? 0.95 : 0.7) * st.global, same ? null : [6, 5]);
          S.label(`${(dist[k] / near).toFixed(1)}\u00d7`, o, same ? '#ffffff' : '#c3d4e4', { size: 14, dx: 12, dy: -12, alpha: st.global, halo: true });
          S.dot(o, CSS[k], 5, st.global);
        });
        S.dot(c, '#ffffff', 9, st.global, true);
        S.label(st.grp < 4 ? 'siblings near, the other family far' : 'siblings near, the other family far', c, '#ffffff', { size: 14, dx: 16, dy: 18, alpha: st.global, halo: true });
      }
    },
  });
})();
