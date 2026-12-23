// The scoreboard: 13 methods on the 179 public benchmark data sets (numbers in bench_data.js). Local = neighbours kept (LCMC),
// global = rank correlation of distances. Then the time to map MNIST, quality against time, and a million points.
(function () {
  const F = window.F, { seg, ease } = F, GOLD = '#ffe9a6', GREY = '#9aa9c4';
  const lerp = (a, b, t) => a + (b - a) * t, mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  // where each method's name sits next to its average: [dx, dy, align]
  const TAG = { PCA: [22, 0, 'left'], 't-SNE': [22, 6, 'left'], UMAP: [-20, 6, 'right'], PaCMAP: [-12, 0, 'right'], TriMap: [-12, -6, 'right'], DREAMS: [12, 0, 'left'], LocalMAP: [-12, -10, 'right'], UMATO: [12, -8, 'left'], PHATE: [-12, 4, 'right'], 'cuML UMAP': [4, 20, 'center'], 'cuML t-SNE': [12, 10, 'left'], 'TorchDR UMAP': [12, -8, 'left'], AnchorMap: [-26, -4, 'right'] };
  const TIME_OF = { 't-SNE (openTSNE)': 't-SNE' };
  let NS = 0;                                                               // number of data sets

  F.film.add({
    id: 'bench', label: 'The scoreboard', short: 'Scores', year: '', color: GOLD, mood: 'quiet',
    init(S) {
      const B = F.BENCH, M = B.methods, st = { on: [0, 0, 0], cond: 0, zoom: 0, front: 0, gain: 0, names: 0, sc: 1, race: -1, tp: 0, mil: 0, k: 1, M };
      NS = M[0].l.length;
      for (const m of M) { m.L = mean(m.l); m.G = mean(m.g); }
      st.groups = [0, 1, 2].map((g) => {
        const ms = M.filter((m) => m.group === g), n = ms.length * NS, r = F.rng(11 + g), c0 = new Float32Array(n * 3), dl = new Float32Array(n), jit = new Float32Array(n * 3), pos = new Float32Array(n * 3), src = [];
        ms.forEach((m, a) => { const col = F.hex(m.color); for (let s = 0; s < NS; s++) { const i = a * NS + s; c0.set(col, i * 3); dl[i] = r(); jit.set([r.normal(), r.normal(), 0.3 + r() * 0.7], i * 3); src.push([m, s]); } });
        const cloud = S.make(new F.Cloud(S.world)); cloud.set({ a0: pos, a1: pos, c0, c1: c0, dl, dynamic: true });
        return { n, jit, pos, src, cloud };
      });
      // the frontier: methods that no other method beats on both counts
      st.stair = (ms) => ms.filter((m) => !ms.some((o) => o !== m && o.L >= m.L && o.G >= m.G)).sort((a, b) => a.L - b.L);
      st.old = st.stair(M.filter((m) => m.group < 2)); st.now = st.stair(M);
      { const a = M.find((m) => m.group === 2), o = M.filter((m) => m !== a); let lead = 0, behind = 0;     // dataset by dataset, against every other method
        for (let s = 0; s < NS; s++) { if (o.some((m) => m.l[s] > a.l[s] && m.g[s] > a.g[s])) behind++; else if (o.every((m) => a.l[s] >= m.l[s] && a.g[s] >= m.g[s])) lead++; }
        st.count = { lead, behind, trade: NS - lead - behind }; st.tally = 0; }
      // a large cloud for the last beat: points streaming in from all around onto a map of nested islands
      { const n = 42000, r = F.rng(5), a0 = new Float32Array(n * 3), a1 = new Float32Array(n * 3), c0 = new Float32Array(n * 3), dl = new Float32Array(n), HU = ['#37e0ff', '#ff5cc8', '#8dff6a', '#ffe9a6', '#b08bff', '#ff8a4a'].map(F.hex);
        const big = Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.047 + 0.4) * 1.75, Math.sin(i * 1.047 + 0.4) * 0.8]), sub = big.map((b) => Array.from({ length: 5 }, () => [b[0] + r.normal() * 0.34, b[1] + r.normal() * 0.2, 0.04 + r() * 0.09]));
        for (let i = 0; i < n; i++) { const b = i % 6, s = sub[b][Math.floor(r() * 5)], a = r() * 6.2832, e = r() * 2 - 1, q = Math.sqrt(1 - e * e), R = 7 + r() * 9;
          a0.set([Math.cos(a) * q * R, Math.abs(e) * R * 0.7 + 0.5, Math.sin(a) * q * R], i * 3); a1.set([s[0] + r.normal() * s[2], 0.006, s[1] + r.normal() * s[2] * 0.8], i * 3);
          const h = HU[b], w = 0.55 + 0.45 * r(); c0.set([h[0] * w, h[1] * w, h[2] * w], i * 3); dl[i] = r(); }
        st.big = S.make(new F.Cloud(S.world)); st.big.set({ a0, a1, c0, c1: c0, dl }); }
      st.sheet = S.make(new F.Sheet(S.world, 6.0, 3.0, 0xffe9a6));
      return st;
    },
    beats: [
      {
        dur: 6.5, cap: '179 data sets, each mapped by PCA and by t-SNE.', sub: 'Each dot is one data set. Farther right means more true neighbours kept; higher means more true distances kept. These are PCA and t-SNE.',
        on(st, S, quiet) { Object.assign(st, { on: [0, 0, 0], cond: 0, zoom: 0, front: 0, gain: 0, names: 0, sc: 1, race: -1, tp: 0, mil: 0, k: quiet ? 1 : 0.04 }); if (!quiet) F.sfx.whoosh(1.6); },
        tick(st, u) { st.on[0] = ease(seg(u, 0.05, 0.6)); },
      },
      {
        dur: 6, cap: 'On average, PCA is good on distances and t-SNE on neighbours.', sub: 'The two clusters are their averages over the 179 data sets.',
        on(st) { st.on = [1, 0, 0]; st.front = 0; st.gain = 0; },
        tick(st, u, S, dt) { st.cond = ease(seg(u, 0.05, 0.45)); st.zoom = ease(seg(u, 0.4, 0.85)); st.names = ease(seg(u, 0.75, 1)); if (dt && u > 0.4 && !st.s1) { st.s1 = 1; F.sfx.whoosh(1.2); } },
      },
      {
        dur: 7, cap: 'Ten more methods land in between.', sub: 'Twelve methods in all, each with its default settings, scored by the same script. None of them is above and to the right of this line.',
        on(st, S, quiet) { st.on = [1, 0, 0]; st.cond = 1; st.zoom = 1; st.names = 1; st.gain = 0; if (!quiet) F.sfx.whoosh(1.4); },
        tick(st, u) { st.on[1] = ease(seg(u, 0.03, 0.45)); st.front = ease(seg(u, 0.5, 0.85)); },
      },
      {
        dur: 7.5, cap: 'AnchorMap is above and to the right of it.', sub: 'Averaged over the 179 data sets it keeps more neighbours than t-SNE (0.45 against 0.43) and more of the distances than PCA (0.78 against 0.69).',
        on(st, S, quiet) { st.on = [1, 1, 0]; st.cond = 1; st.zoom = 1; st.names = 1; st.front = 1; if (!quiet) F.sfx.braam(); },
        tick(st, u, S, dt) { st.on[2] = ease(seg(u, 0.08, 0.4)); st.gain = ease(seg(u, 0.4, 0.75)); if (dt && u > 0.4 && !st.s3) { st.s3 = 1; F.sfx.lock(); } },
      },
      {
        dur: 7, cap: 'Averages can hide individual losses.', sub: 'Every data set again, one dot for each method.',
        on(st, S, quiet) { st.on = [1, 1, 1]; st.front = 0; st.sc = 1; st.race = -1; if (!quiet) F.sfx.whoosh(1.8); },
        tick(st, u) { st.gain = 1 - ease(seg(u, 0, 0.15)); st.names = 1 - ease(seg(u, 0, 0.15)); st.zoom = 1 - ease(seg(u, 0.1, 0.5)); st.cond = 1 - ease(seg(u, 0.3, 0.8)); st.tally = ease(seg(u, 0.7, 0.9)); },
      },
      {
        dur: 9, cap: 'Seconds to map 70,000 handwritten digits (MNIST).', sub: 'Each library with its default settings.',
        on(st, S, quiet) { st.on = [1, 1, 1]; st.cond = 0; st.zoom = 0; st.gain = 0; st.names = 0; st.tp = 0; st.fin = 0; st.tally = 0; if (!quiet) F.sfx.riser(0.8); },
        tick(st, u, S, dt) { st.sc = 1 - ease(seg(u, 0, 0.1)); st.race = 60 * seg(u, 0.12, 0.9) ** 1.5; if (dt) { const done = F.BENCH.mnist.filter((m) => m[1] <= st.race).length; if (done > st.fin) { st.fin = done; F.sfx.lock(); } } },
      },
      {
        dur: 7.5, cap: 'Quality against time, on one chart.', sub: 'Left is faster. Up is better: neighbours and distances kept, averaged. Rings ran on a graphics card, discs on a processor.',
        on(st, S, quiet) { st.sc = 0; st.race = -1; st.mil = 0; if (!quiet) F.sfx.whoosh(1.4); },
        tick(st, u) { st.tp = ease(seg(u, 0.03, 0.4)); },
      },
      {
        dur: 8, cap: 'A million points take 14.4 seconds.', sub: 'On one graphics card. The picture is an illustration, not that map.', big: true,
        on(st, S, quiet) { st.sc = 0; st.race = -1; st.tp = 0; st.k = quiet ? 1 : 0.03; if (!quiet) F.sfx.braam(); },
        tick(st, u) { st.mil = seg(u, 0.03, 0.8); },
      },
    ],
    render(st, S) {
      const z = S.dpr, c = S.ov, narrow = S.W < S.H, small = S.W / z < 700, M = st.M;
      S.aim(narrow ? [0, 7.6, 3.4] : [Math.sin(S.time * 0.12) * (st.mil > 0 ? 0.9 : 0.25), st.mil > 0 ? 3.2 : 4.3, st.mil > 0 ? 4.4 : 3.5], [0, 0, narrow ? 0.1 : 0.25], [0, 1, 0], st.k);
      st.sheet.place([0, 0, 0], [1, 0, 0], [0, 0, 1], 0.6);
      // the axes of the scatter: the whole range first, then only the part where the averages lie
      const x0 = lerp(0, 0.05, st.zoom), x1 = lerp(1, 0.55, st.zoom), y0 = lerp(-0.4, 0.38, st.zoom), y1 = lerp(1, 0.84, st.zoom);
      const X = (l) => -2.6 + 5.2 * (l - x0) / (x1 - x0), Z = (g) => 0.9 - 2.2 * (g - y0) / (y1 - y0), P = (l, g) => [X(l), 0.006, Z(g)];
      st.groups.forEach((G, g) => {
        const on = st.on[g], p = G.pos;
        for (let i = 0; i < G.n; i++) { const [m, s] = G.src[i], fall = (1 - on) ** 2 * G.jit[i * 3 + 2] * 2.6;
          p[i * 3] = X(lerp(m.l[s], m.L, st.cond)) + G.jit[i * 3] * 0.035 * st.cond; p[i * 3 + 1] = 0.006 + fall; p[i * 3 + 2] = Z(lerp(m.g[s], m.G, st.cond)) + G.jit[i * 3 + 1] * 0.03 * st.cond; }
        G.cloud.set({ a1: p }); G.cloud.draw({ t: 1, size: (small ? 0.05 : 0.036) * (g === 2 ? 1.4 : 1), alpha: 0.92 * Math.min(1, on * 2.5) * st.sc * (g < 2 && st.cond < 1 && st.on[2] > 0 ? (g ? 0.3 : 0.6) + (g ? 0.7 : 0.4) * st.cond : 1) });
      });
      st.big.draw({ t: ease(st.mil), spread: 0.55, size: small ? 0.026 : 0.017, alpha: st.mil > 0 ? 0.9 : 0 });
      const font = (px, mono, w = 400) => { c.font = `${w} ${px * z}px ${mono ? "'IBM Plex Mono', monospace" : "'Jost', sans-serif"}`; };
      if (st.sc > 0.01) {
        const a = st.sc, tick = st.zoom > 0.5 ? [[0.1, 0.2, 0.3, 0.4, 0.5], [0.4, 0.5, 0.6, 0.7, 0.8]] : [[0, 0.25, 0.5, 0.75, 1], [0, 0.5, 1]], fade = Math.abs(st.zoom - 0.5) * 2;
        S.line([-2.6, 0, 0.98], [2.6, 0, 0.98], '#8fa0bb', 1, 0.8 * a); S.line([-2.68, 0, 0.9], [-2.68, 0, -1.3], '#8fa0bb', 1, 0.8 * a);
        for (const v of tick[0]) S.label(v.toFixed(v === 0 || v === 1 ? 0 : 2).replace(/0$/, '').replace(/\.$/, ''), [X(v), 0, 0.98], '#aab6cb', { size: 11, mono: true, align: 'center', dy: 12, alpha: a * fade });
        for (const v of tick[1]) S.label(String(v), [-2.68, 0, Z(v)], '#aab6cb', { size: 11, mono: true, align: 'right', dx: -8, alpha: a * fade });
        S.label('neighbours kept  \u2192', [2.6, 0, 0.98], '#e6ecf7', { size: small ? 12 : 14, align: 'right', dy: small ? 28 : 30, alpha: a });
        S.label('\u2191  distances kept', [-2.68, 0, -1.3], '#e6ecf7', { size: small ? 12 : 14, align: 'left', dy: -16, alpha: a });
        const stairs = (ms) => { const o = [[x0, ms[0].G]]; ms.forEach((m, i) => { o.push([m.L, m.G]); o.push([m.L, i + 1 < ms.length ? ms[i + 1].G : y0]); }); return o; };
        if (st.gain > 0.01) {                                                 // the ground gained: between the old frontier and the new one
          const poly = stairs(st.now).concat(stairs(st.old).reverse()).map(([l, g]) => S.px(P(l, g)));
          c.globalAlpha = 0.2 * st.gain * a; c.fillStyle = GOLD; c.beginPath(); poly.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); c.fill(); c.globalAlpha = 1;
          S.path(stairs(st.now).map(([l, g]) => P(l, g)), GOLD, 2.2, st.gain * a);
        }
        if (st.front > 0.01) { const pts = stairs(st.old).map(([l, g]) => P(l, g)), k = Math.max(2, Math.ceil(st.front * pts.length)); S.path(pts.slice(0, k), '#ffffff', 1.6, 0.75 * a * (1 - 0.5 * st.gain)); }
        if (st.names > 0.01) for (const m of M) {
          const on = st.on[m.group]; if (on < 0.6) continue; const t = TAG[m.name], lead = m.group !== 1 || m.name === 'UMAP'; if (small && !lead) continue;
          S.label(lead && !small ? `${m.name}  ${m.L.toFixed(2)} / ${m.G.toFixed(2)}` : m.name, P(m.L, m.G), lead ? m.color : '#e6ecf7', { size: m.group === 2 ? (small ? 17 : 22) : lead ? (small ? 13 : 16) : 14.5, weight: m.group === 2 ? 600 : lead ? 500 : 400, align: t[2], dx: t[0], dy: t[1], alpha: st.names * a * Math.min(1, (on - 0.6) * 4), halo: true });
        }
      }
      if (st.tally > 0.01 && st.sc > 0.01) { const q = st.count, y = small ? -1.78 : -1.72;
        S.label(`Of ${NS} datasets, AnchorMap is ahead of every other method on both scores on ${q.lead}, behind another method on both on ${q.behind},`, [0, 0, y], '#ffffff', { size: small ? 11 : 14, align: 'center', alpha: st.tally * st.sc, halo: true });
        S.label(`and on ${q.trade} it is ahead on one score and behind on the other against at least one method.`, [0, 0, y], '#ffffff', { size: small ? 11 : 14, align: 'center', dy: small ? 15 : 19, alpha: st.tally * st.sc, halo: true }); }
      if (st.race >= 0) {                                                     // the race: one bar per library, growing with the clock until it has finished
        const T = F.BENCH.mnist.slice().reverse(), rh = (small ? 25 : 34) * z, w = Math.min(S.W - 36 * z, 760 * z), xl = (S.W - w) / 2, top = S.H * (small ? 0.2 : 0.17), nameW = (small ? 150 : 230) * z, bw = w - nameW - (small ? 58 : 76) * z, a = Math.min(1, st.race * 4 + 0.15);
        c.globalAlpha = 0.8 * a; c.fillStyle = 'rgba(2,6,14,0.82)'; c.fillRect(xl - 18 * z, top - 46 * z, w + 36 * z, rh * T.length + 92 * z);
        c.globalAlpha = a; c.textBaseline = 'middle'; font(small ? 13 : 15, true); c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.fillText(`clock  ${st.race.toFixed(1).padStart(4, '0')} s`, xl, top - 24 * z);
        font(11, false); c.fillStyle = '#aab6cb'; c.textAlign = 'right'; c.fillText('hollow bar: on a graphics card', xl + w, top - 24 * z);
        T.forEach(([name, s, gpu, col], i) => {
          const y = top + i * rh, done = st.race >= s, len = Math.max(2 * z, bw * Math.min(st.race, s) / 58), ours = name === 'AnchorMap';
          font(small ? 12 : 14.5, false, ours ? 600 : 400); c.fillStyle = ours ? GOLD : '#e6ecf7'; c.textAlign = 'right'; c.globalAlpha = a; c.fillText(ours ? `AnchorMap, ${gpu ? 'graphics card' : 'processor'}` : name, xl + nameW - 10 * z, y + rh / 2);
          c.globalAlpha = a * (done ? 1 : 0.7);
          if (gpu) { c.strokeStyle = col; c.lineWidth = 1.6 * z; c.strokeRect(xl + nameW, y + rh * 0.24, len, rh * 0.52); c.fillStyle = col; c.globalAlpha *= 0.25; c.fillRect(xl + nameW, y + rh * 0.24, len, rh * 0.52); c.globalAlpha = a * (done ? 1 : 0.7); }
          else { c.fillStyle = col; c.fillRect(xl + nameW, y + rh * 0.24, len, rh * 0.52); }
          if (done) { font(small ? 11.5 : 13, true, ours ? 600 : 400); c.fillStyle = ours ? GOLD : '#ffffff'; c.textAlign = 'left'; c.globalAlpha = a; c.fillText(`${s < 10 ? (s + 1e-9).toFixed(s < 2 ? 2 : 1) : Math.round(s)} s`, xl + nameW + len + 8 * z, y + rh / 2); }
        });
        font(small ? 10 : 12, false); c.fillStyle = '#aab6cb'; c.textAlign = 'left'; c.globalAlpha = a;
        c.fillText('Warm runs, default settings. Intel i9-14900K: AnchorMap on 4 cores, the other processor runs on 6 threads.', xl, top + rh * T.length + 8 * z); c.fillText('Graphics card: NVIDIA RTX 5070 Ti.', xl, top + rh * T.length + (small ? 21 : 25) * z);
        c.globalAlpha = 1;
      }
      if (st.tp > 0.01) {                                                     // each quality measure against time, side by side, flat on the screen; every method named
        const a = st.tp, c = S.ov, z = S.dpr, LT = (s) => (Math.log10(s) - Math.log10(0.5)) / (Math.log10(100) - Math.log10(0.5)), font = (px, w = 400, mono) => { c.font = `${w} ${px * z}px ${mono ? "'IBM Plex Mono', monospace" : "'Jost', sans-serif"}`; };
        const W = Math.min(S.W - 40 * z, 1240 * z), X0 = (S.W - W) / 2, Y0 = S.H * 0.13, H = S.H * (small ? 0.5 : 0.56), gap = (small ? 26 : 70) * z, pw = (W - gap) / 2, padL = 46 * z, padB = 30 * z, padT = 34 * z;
        c.globalAlpha = 0.93 * a; c.fillStyle = 'rgba(2,6,14,0.94)'; c.fillRect(X0 - 14 * z, Y0 - 30 * z, W + 28 * z, H + 44 * z); c.globalAlpha = a; c.textBaseline = 'middle';
        font(small ? 11 : 13.5); c.fillStyle = '#aab6cb'; c.textAlign = 'center'; c.fillText('MNIST, 70,000 images. Left is faster, up is better. Rings: graphics card. Discs: processor.', S.W / 2, Y0 - 12 * z, W);
        [['Neighbors kept', (m) => m.L, 0.28, 0.52], ['Distance correlation', (m) => m.G, 0.4, 0.82]].forEach(([title, val, q0, q1], pi) => {
          const x0 = X0 + pi * (pw + gap) + padL, x1 = X0 + pi * (pw + gap) + pw - 8 * z, y0 = Y0 + padT, y1 = Y0 + H - padB, TX = (s) => x0 + (x1 - x0) * LT(s), QY = (q) => y1 - (y1 - y0) * (q - q0) / (q1 - q0);
          c.strokeStyle = 'rgba(143,160,187,0.22)'; c.lineWidth = z; c.fillStyle = '#aab6cb'; font(small ? 10 : 12, 400, true);
          for (const s of [1, 10, 100]) { c.beginPath(); c.moveTo(TX(s), y0); c.lineTo(TX(s), y1); c.stroke(); c.textAlign = 'center'; c.fillText(`${s} s`, TX(s), y1 + 14 * z); }
          for (let q = Math.ceil(q0 * 10) / 10; q <= q1 + 1e-9; q += 0.1) { c.beginPath(); c.moveTo(x0, QY(q)); c.lineTo(x1, QY(q)); c.stroke(); c.textAlign = 'right'; c.fillText(q.toFixed(1), x0 - 8 * z, QY(q)); }
          c.strokeStyle = '#8fa0bb'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y1); c.lineTo(x1, y1); c.stroke();
          font(small ? 13 : 17, 500); c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.fillText(title, x0, y0 - 16 * z);
          const fs = small ? 10.5 : 13.5, lh = (fs + 4) * z, items = F.BENCH.mnist.map(([name, s, gpu, col]) => { const m = M.find((q) => q.name === (TIME_OF[name] || name)), ours = name === 'AnchorMap', x = TX(s), y = QY(val(m)), text = ours ? `AnchorMap (${gpu ? 'graphics card' : 'processor'})` : name; font(fs, ours ? 600 : 400); const tw = c.measureText(text).width, left = !ours && s > 15; return { x, y, ly: y, col, gpu, ours, text, tw, left, ax: x }; });
          { const cx = Math.min(...items.filter((q) => q.left).map((q) => q.x)); for (const q of items) if (q.left) q.ax = cx; }     // slow methods share one label column, left of all their dots
          { const g = items.slice().sort((p, q) => p.y - q.y), span = (q) => (q.left ? [q.ax - 14 * z - q.tw, q.ax + 6 * z] : [q.x - 6 * z, q.x + 14 * z + q.tw]);     // labels must not overlap: push them apart vertically
            for (let it = 0; it < 80; it++) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const A = span(g[i]), B = span(g[j]); if (A[0] > B[1] || B[0] > A[1]) continue; const lo = g[i].ly <= g[j].ly ? g[i] : g[j], hi = lo === g[i] ? g[j] : g[i], d = hi.ly - lo.ly; if (d < lh) { hi.ly += (lh - d) / 2; lo.ly -= (lh - d) / 2; } } }
          items.forEach((q, i) => { const k = ease(seg(a, i * 0.05, i * 0.05 + 0.5)), r = (q.ours ? 7 : 5) * z * k, lx = q.left ? q.ax - 12 * z : q.x + 12 * z;
            c.globalAlpha = a * k; if (Math.abs(q.ly - q.y) > 2 * z || q.ax < q.x - z) { c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = z; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(lx + (q.left ? 4 : -4) * z, q.ly); c.stroke(); }
            c.beginPath(); c.arc(q.x, q.y, r, 0, 6.2832); if (q.gpu) { c.strokeStyle = q.col; c.lineWidth = 2 * z; c.stroke(); } else { c.fillStyle = q.col; c.fill(); }
            font(fs, q.ours ? 600 : 400); c.fillStyle = q.ours || q.col !== '#9aa7bd' ? q.col : '#e6ecf7'; c.textAlign = q.left ? 'right' : 'left'; c.fillText(q.text, lx, q.ly); });
          c.globalAlpha = a;
        });
        c.globalAlpha = 1;
      }
      if (st.mil > 0) {                                                       // measured fits
        const PTS = [[1e5, 1.4], [3e5, 4.8], [1e6, 14.4]], u = Math.min(1, st.mil / 0.92), w = Math.min(S.W - 60 * z, 520 * z), h = (small ? 90 : 130) * z, xl = (S.W - w) / 2, yb = S.H * (small ? 0.2 : 0.14) + h, X = (n) => xl + w * n / 1.05e6, Y = (t) => yb - h * t / 16;
        c.globalAlpha = 0.8; c.fillStyle = 'rgba(2,6,14,0.82)'; c.fillRect(xl - 46 * z, yb - h - 22 * z, w + 150 * z, h + 82 * z); c.globalAlpha = 1;
        c.strokeStyle = '#8fa0bb'; c.lineWidth = z; c.beginPath(); c.moveTo(xl, yb - h); c.lineTo(xl, yb); c.lineTo(xl + w, yb); c.stroke();
        c.textBaseline = 'middle'; font(11, true); c.fillStyle = '#aab6cb'; c.textAlign = 'right'; for (const t of [0, 4, 8, 12, 16]) c.fillText(`${t} s`, xl - 7 * z, Y(t)); c.textAlign = 'center'; for (const n of [1e5, 3e5, 1e6]) c.fillText(n.toLocaleString('en-US'), X(n), yb + 12 * z);
        const nNow = 1e6 * ease(u); c.strokeStyle = GOLD; c.lineWidth = 2 * z; c.beginPath(); c.moveTo(X(PTS[0][0]), Y(PTS[0][1]));
        for (let i = 1; i < PTS.length; i++) { const [n0, t0] = PTS[i - 1], [n1, t1] = PTS[i], k = Math.max(0, Math.min(1, (nNow - n0) / (n1 - n0))); if (k > 0) c.lineTo(X(n0 + (n1 - n0) * k), Y(t0 + (t1 - t0) * k)); } c.stroke();
        for (const [n, t] of PTS) if (nNow >= n) { c.fillStyle = GOLD; c.beginPath(); c.arc(X(n), Y(t), 4.5 * z, 0, 7); c.fill(); font(small ? 12 : 14, true, 600); c.fillStyle = '#ffffff'; c.textAlign = n > 5e5 ? 'right' : 'left'; c.fillText(`${t.toFixed(1)} s`, X(n) + (n > 5e5 ? -9 : 9) * z, Y(t) - 11 * z); }
        font(small ? 10 : 12, false); c.fillStyle = '#aab6cb'; c.textAlign = 'left'; c.fillText('points in the data set; seconds for one complete fit', xl, yb + 30 * z);
        c.fillText('AnchorMap, NVIDIA RTX 5070 Ti. Synthetic clusters, 50 features. Picture below: illustration.', xl - 38 * z, yb + 46 * z);
      }
    },
  });
})();
