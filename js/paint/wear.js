// Age on a hard court, painted into the court picture (metres in, pixels out), kept light:
// a few hairline cracks in the acrylic, line paint chipped here and there, faint tone
// differences in the coat, a few ball marks, and dirt gathered by the fence.

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = (r) => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return (s - 2) / 0.577; }; // ~N(0,1)

// before the lines: the coat itself
export function wearSurface(g, M, C, w) {
  if (w <= 0) return;
  const r = rng(1234), { X, Z, sx } = M;
  // faint tone differences in the coat (rolled on by hand, sun-faded unevenly)
  for (let i = 0; i < 220; i++) {
    const x = (r() * 2 - 1) * M.RW, z = (r() * 2 - 1) * M.RL, rad = (0.8 + r() * 3) * sx, dark = r() < 0.5;
    const gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), rad), a = (0.012 + r() * 0.02) * w;
    gr.addColorStop(0, dark ? `rgba(20,25,35,${a})` : `rgba(235,240,245,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(X(x) - rad, Z(z) - rad, 2 * rad, 2 * rad);
  }
}

// a hairline crack: a jagged walk with the odd branch, dark in the middle, pale lips
function crack(g, r, x, y, len, ang, px, depth = 0) {
  const pts = [[x, y]]; let a = ang, d = 0;
  while (d < len) { const st = px * (2 + r() * 5); a += (r() - 0.5) * 0.9; x += Math.cos(a) * st; y += Math.sin(a) * st; d += st; pts.push([x, y]);
    if (depth < 2 && r() < 0.06) crack(g, r, x, y, len * (0.2 + r() * 0.35), a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.8), px, depth + 1); }
  const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); };
  g.lineJoin = 'round'; g.lineCap = 'round';
  path(); g.strokeStyle = 'rgba(235,240,245,0.05)'; g.lineWidth = px * 2.2; g.stroke();
  path(); g.strokeStyle = `rgba(18,20,26,${0.55 - depth * 0.12})`; g.lineWidth = px * (depth ? 0.7 : 1); g.stroke();
}

// after the lines: what sits on top. o: { cracks, chips, coat: 'r,g,b' }
export function wearMarks(g, M, C, w, o) {
  const r = rng(98), { X, Z, sx } = M, px = 1;
  // 1. hairline cracks, lightly scattered; some run across a line
  const nc = Math.round(14 * o.cracks);
  for (let i = 0; i < nc; i++) {
    const x = (r() * 2 - 1) * (M.RW - 0.5), z = (r() * 2 - 1) * (M.RL - 0.5);
    crack(g, r, X(x), Z(z), (0.25 + r() ** 2 * 1.6) * sx, r() * Math.PI * 2, px);
  }
  // 2. line paint chipped: small flakes gone at the edges (once in a while mid-line), showing the coat
  const total = M.lines.reduce((s, l) => s + Math.hypot(l[2] - l[0], l[3] - l[1]), 0);
  const nchip = Math.round(o.chips * 1.2 * total);
  for (let i = 0; i < nchip; i++) {
    const L = M.lines[Math.floor(r() * M.lines.length)], t = r(), len = Math.hypot(L[2] - L[0], L[3] - L[1]);
    const nx = (L[3] - L[1]) / len, nz = -(L[2] - L[0]) / len, inset = r() < 0.85 ? r() * 0.006 : r() * L[4];
    const x = L[0] + (L[2] - L[0]) * t - nx * inset, z = L[1] + (L[3] - L[1]) * t - nz * inset;
    const s = (0.004 + r() ** 2 * 0.018) * sx, k = 5 + Math.floor(r() * 4);
    g.save(); g.beginPath(); // clip to the line: a chip never spills onto the coat around it
    g.moveTo(X(L[0]), Z(L[1])); g.lineTo(X(L[2]), Z(L[3])); g.lineTo(X(L[2] - nx * L[4]), Z(L[3] - nz * L[4])); g.lineTo(X(L[0] - nx * L[4]), Z(L[1] - nz * L[4])); g.closePath(); g.clip();
    g.beginPath();
    for (let j = 0; j < k; j++) { const a = j / k * 6.283, rr = s * (0.5 + r() * 0.6); g[j ? 'lineTo' : 'moveTo'](X(x) + Math.cos(a) * rr, Z(z) + Math.sin(a) * rr * (0.6 + r() * 0.4)); }
    g.closePath(); g.fillStyle = `rgba(${o.coat},${0.75 + r() * 0.25})`; g.fill(); g.restore();
  }
  if (w <= 0) return;
  // 3. a few ball marks where balls land, deep and in the boxes
  const L = C.half, lands = [[0, L - 1.5, 3.2, 1.3], [0, -L + 1.5, 3.2, 1.3], [0, 5, 2.6, 1.2], [0, -5, 2.6, 1.2]];
  for (let i = 0; i < 160 * w; i++) {
    const [zx, zz, ax, az] = lands[Math.floor(r() * 4)];
    const x = zx + gauss(r) * ax, z = zz + gauss(r) * az, a = 0.04 + r() * 0.1;
    g.save(); g.translate(X(x), Z(z)); g.rotate(r() * Math.PI); g.scale(1, 0.5 + r() * 0.3);
    const rr = (0.025 + r() * 0.03) * sx, gr = g.createRadialGradient(0, 0, 0, 0, 0, rr), col = r() < 0.6 ? '215,228,120' : '235,238,225';
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(-rr, -rr, 2 * rr, 2 * rr); g.restore();
  }
  // 4. dirt and leaves by the fence
  const band = 0.9 * sx, W = M.Wpx, H = M.Hpx;
  for (const [x0, y0, x1, y1] of [[0, 0, 0, band], [0, H, 0, H - band], [0, 0, band, 0], [W, 0, W - band, 0]]) {
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(80,72,60,${0.3 * w})`); gr.addColorStop(1, 'rgba(80,72,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  for (let i = 0; i < 1000 * w; i++) {
    const side = Math.floor(r() * 4), d = Math.abs(gauss(r)) * 0.3 + r() * 0.08;
    let x, z; if (side < 2) { x = (r() * 2 - 1) * M.RW; z = (side ? 1 : -1) * (M.RL - d); } else { z = (r() * 2 - 1) * M.RL; x = (side === 2 ? 1 : -1) * (M.RW - d); }
    g.save(); g.translate(X(x), Z(z)); g.rotate(r() * 6.3);
    const leaf = r() < 0.5;
    g.fillStyle = leaf ? `rgba(${110 + r() * 60},${85 + r() * 40},${45 + r() * 20},${0.5 + r() * 0.4})` : `rgba(${60 + r() * 30},${55 + r() * 25},${45 + r() * 20},${0.4 + r() * 0.4})`;
    const s = (leaf ? 0.03 + r() * 0.04 : 0.006 + r() * 0.015) * sx;
    g.beginPath(); g.ellipse(0, 0, s, s * (leaf ? 0.4 : 1), 0, 0, 7); g.fill(); g.restore();
  }
}

// The court in the large, at low resolution: R = how much light the coat gets (slow light and dark
// patches, darker by the windscreens where they block the sky), G = how shiny it is (patches, and
// polished smooth where players run). 0.5 = unchanged.
export function macroMap(cv, M, C, o) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, r = rng(77), kx = W / (2 * M.RW), kz = H / (2 * M.RL);
  const X = (x) => (x + M.RW) * kx, Z = (z) => (z + M.RL) * kz;
  const tone = new Float32Array(W * H).fill(1), rough = new Float32Array(W * H).fill(1);
  const blob = (arr, x, z, rad, amt) => { const cx = X(x), cz = Z(z), rp = rad * kx;
    for (let j = Math.max(0, Math.floor(cz - rp)); j < Math.min(H, cz + rp); j++) for (let i = Math.max(0, Math.floor(cx - rp)); i < Math.min(W, cx + rp); i++) {
      const d = Math.hypot(i - cx, j - cz) / rp; if (d < 1) arr[j * W + i] *= 1 + amt * (1 - d * d) ** 2; } };
  for (let k = 0; k < 140; k++) blob(tone, (r() * 2 - 1) * M.RW, (r() * 2 - 1) * M.RL, 1.5 + r() * 5, (r() - 0.5) * 0.16 * o.patches);
  for (let k = 0; k < 140; k++) blob(rough, (r() * 2 - 1) * M.RW, (r() * 2 - 1) * M.RL, 1.5 + r() * 5, (r() - 0.5) * 0.5 * o.patches);
  const L = C.half; // polished where players live: behind the baselines and just inside
  for (const [x, z, rad] of [[0, L + 1, 4], [0, -L - 1, 4], [0, L - 1.5, 3], [0, -L + 1.5, 3], [0, 6.4, 2.5], [0, -6.4, 2.5]]) blob(rough, x, z, rad, -0.3 * o.polish);
  const img = g.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i / kx - M.RW, z = j / kz - M.RL, d = Math.min(M.RW - Math.abs(x), M.RL - Math.abs(z));
    const ao = 1 - o.walls * 0.45 * Math.exp(-Math.max(0, d) / 0.7);
    const q = (j * W + i) * 4; img.data[q] = Math.min(255, tone[j * W + i] * ao * 128); img.data[q + 1] = Math.min(255, rough[j * W + i] * 128); img.data[q + 2] = 0; img.data[q + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
