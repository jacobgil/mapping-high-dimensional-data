// Citing papers per year, drawn on the overlay in screen space (top right; under the lights on a narrow screen).
// Counts: OpenAlex, 21 December 2026 (works citing the paper, by publication year; `life` = those whose primary topic is in the
// Life Sciences or Health Sciences domains).
(function () {
  const F = window.F, S = F.stage;
  F.CITES = {
    tsne: { from: 2008, n: [2, 33, 53, 66, 77, 115, 215, 378, 741, 1392, 2385, 3658, 4659, 5701, 6315, 7423, 8371, 9188, 8930], total: 62224, life: [0, 2, 2, 9, 10, 19, 37, 71, 172, 339, 631, 870, 1137, 1291, 1254, 1321, 1537, 1687, 1710] },
    umap: { from: 2018, n: [45, 410, 1034, 1885, 2265, 2855, 3619, 4592, 6735], total: 23481, life: [26, 201, 561, 977, 1130, 1334, 1591, 1877, 2649] },     // preprint and software paper together
  };
  // grow: 0..1 reveals the bars left to right. span: first and last year of the axis (shared between chapters so heights compare).
  S.bars = function (d, color, grow, alpha, title) {
    if (alpha <= 0.01) return;
    const c = S.ov, z = S.dpr, narrow = S.W / z < 700, w = (narrow ? Math.min(S.W / z - 32, 330) : 470) * z, h = (narrow ? 90 : 190) * z, x0 = S.W - w - (narrow ? 16 : 58) * z, y0 = (narrow ? 112 : 132) * z;
    const y1 = 2008, n = 2026 - y1 + 1, bw = w / n, top = 9188;
    c.globalAlpha = alpha; c.fillStyle = 'rgba(2,6,14,0.78)'; c.fillRect(x0 - 14 * z, y0 - 48 * z, w + 28 * z, h + 74 * z);
    c.font = `400 ${12 * z}px 'Jost', sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = `400 ${(narrow ? 12 : 14) * z}px 'Jost', sans-serif`; c.fillStyle = '#e6ecf7'; c.fillText(title, x0, y0 - 30 * z); c.font = `400 ${12 * z}px 'Jost', sans-serif`; c.fillStyle = '#aab6cb'; c.fillText('white: papers in the life and health sciences', x0, y0 - 12 * z);
    for (let i = 0; i < d.n.length; i++) {
      const k = Math.max(0, Math.min(1, grow * d.n.length - i)); if (k <= 0) continue;
      const bh = (d.n[i] / top) * h * k, x = x0 + (d.from - y1 + i) * bw;
      c.fillStyle = color; c.globalAlpha = alpha * 0.9; c.fillRect(x + 1 * z, y0 + h - bh, bw - 2 * z, bh);
      c.fillStyle = '#ffffff'; c.globalAlpha = alpha * 0.95; { const lh = (d.life[i] / top) * h * k; c.fillRect(x + 1 * z, y0 + h - lh, bw - 2 * z, lh); }       // of which: papers in the life and health sciences
    }
    c.globalAlpha = alpha; c.fillStyle = '#8fa0bb'; c.fillRect(x0, y0 + h, w, 1 * z);
    c.font = `400 ${11 * z}px 'IBM Plex Mono', monospace`; c.textAlign = 'left'; c.fillText('2008', x0, y0 + h + 12 * z); c.textAlign = 'right'; c.fillText('2026', x0 + w, y0 + h + 12 * z);
    
    c.globalAlpha = 1;
  };
})();
