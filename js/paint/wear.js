// Wear and tear on a hard court, painted into the court picture (metres in, pixels out).
// Where players live the paint goes pale and gritty; shoes leave dark rubber; balls leave fuzz;
// lines pick up grime at their edges and get flecked; dirt and leaves gather by the fence.

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = (r) => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return (s - 2) / 0.577; }; // ~N(0,1)

// before the lines: the surface itself
export function wearSurface(g, M, C, w) {
  if (w <= 0) return;
  const r = rng(1234), { X, Z, sx } = M, L = C.half;
  // 1. mottling: big soft patches, slightly lighter or darker
  for (let i = 0; i < 260; i++) {
    const x = (r() * 2 - 1) * M.RW, z = (r() * 2 - 1) * M.RL, rad = (0.6 + r() * 3) * sx, dark = r() < 0.5;
    const gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), rad);
    const a = (0.02 + r() * 0.035) * w;
    gr.addColorStop(0, dark ? `rgba(20,25,35,${a})` : `rgba(235,240,245,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(X(x) - rad, Z(z) - rad, 2 * rad, 2 * rad);
  }
  // 2. where players live: behind each baseline and just inside it, pale and gritty
  const zones = [ // [x, z, spread x, spread z, weight]
    [0, L + 1.0, 2.6, 1.3, 1], [0, -L - 1.0, 2.6, 1.3, 1],
    [0, L - 1.2, 2.2, 1.1, 0.55], [0, -L + 1.2, 2.2, 1.1, 0.55],
    [3.2, L + 0.6, 1.4, 1.2, 0.5], [-3.2, L + 0.6, 1.4, 1.2, 0.5], [3.2, -L - 0.6, 1.4, 1.2, 0.5], [-3.2, -L - 0.6, 1.4, 1.2, 0.5],
    [0, 6.4, 2.5, 0.9, 0.25], [0, -6.4, 2.5, 0.9, 0.25], // service line, where the returner steps in
  ];
  for (const [zx, zz, ax, az, k] of zones) {
    const n = Math.round(26000 * k * w);
    for (let i = 0; i < n; i++) {
      const x = zx + gauss(r) * ax, z = zz + gauss(r) * az, s = (0.004 + r() * 0.012) * sx;
      const t = r();
      g.fillStyle = t < 0.6 ? `rgba(205,212,220,${0.025 + r() * 0.05})` : t < 0.9 ? `rgba(140,128,110,${0.04 + r() * 0.08})` : `rgba(40,40,45,${0.04 + r() * 0.06})`;
      g.fillRect(X(x) - s / 2, Z(z) - s / 2, s, s);
    }
    // under the grit, a soft pale haze
    const gr = g.createRadialGradient(X(zx), Z(zz), 0, X(zx), Z(zz), ax * 2.2 * sx);
    gr.addColorStop(0, `rgba(200,208,214,${0.22 * k * w})`); gr.addColorStop(1, 'rgba(215,222,230,0)');
    g.save(); g.translate(X(zx), Z(zz)); g.scale(1, az / ax); g.translate(-X(zx), -Z(zz));
    g.fillStyle = gr; g.fillRect(X(zx) - ax * 2.2 * sx, Z(zz) - ax * 2.2 * sx, ax * 4.4 * sx, ax * 4.4 * sx); g.restore();
  }
  // 3. fine dust everywhere, more toward the edges
  const nd = Math.round(90000 * w);
  for (let i = 0; i < nd; i++) {
    const x = (r() * 2 - 1) * M.RW, z = (r() * 2 - 1) * M.RL, edge = Math.max(Math.abs(x) / M.RW, Math.abs(z) / M.RL);
    if (r() > 0.35 + 0.65 * edge ** 3) continue;
    const s = (0.004 + r() * 0.012) * sx;
    g.fillStyle = r() < 0.7 ? `rgba(120,110,95,${0.06 + r() * 0.12})` : `rgba(220,225,230,${0.03 + r() * 0.05})`;
    g.fillRect(X(x), Z(z), s, s);
  }
}

// after the lines: marks that sit on top of everything
export function wearMarks(g, M, C, w, base) {
  if (w <= 0) return;
  const r = rng(98), { X, Z, sx } = M, L = C.half;
  // 1. grime at the line edges and flecks on the paint
  for (const [x1, z1, x2, z2] of M.lines) {
    const len = Math.hypot(x2 - x1, z2 - z1), n = Math.round(len * 160 * w);
    for (let i = 0; i < n; i++) {
      const t = r(), x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, s = (0.004 + r() * 0.01) * sx;
      const off = (r() - 0.5) * 0.11, nx = (z2 - z1) / len, nz = -(x2 - x1) / len;
      g.fillStyle = r() < 0.55 ? `rgba(70,65,58,${0.08 + r() * 0.14})` : `rgba(${base},${0.25 + r() * 0.4})`;
      g.fillRect(X(x + nx * off), Z(z + nz * off), s, s);
    }
  }
  // 2. shoe rubber: dark curved streaks where players push off and slide
  const pushes = [[0, L + 0.8, 3, 1.4], [0, -L - 0.8, 3, 1.4], [0, L - 1, 3, 1.2], [0, -L + 1, 3, 1.2], [0, 6.4, 3, 1], [0, -6.4, 3, 1]];
  const lay = document.createElement('canvas'); lay.width = M.Wpx; lay.height = M.Hpx; const g0 = g; { const g = lay.getContext('2d'); g.lineCap = 'round';
  for (let i = 0; i < 420 * w; i++) {
    const [zx, zz, ax, az] = pushes[Math.floor(r() * (r() < 0.75 ? 4 : 6))];
    const x = zx + gauss(r) * ax, z = zz + gauss(r) * az, len = (0.2 + r() ** 2 * 0.6) * sx, ang = r() * Math.PI * 2, bend = (r() - 0.5) * 0.9;
    const x0 = X(x), z0 = Z(z), x2 = x0 + Math.cos(ang) * len, z2 = z0 + Math.sin(ang) * len;
    g.strokeStyle = `rgba(${28 + r() * 20},${26 + r() * 16},${24 + r() * 12},${0.025 + r() * 0.06})`;
    g.lineWidth = (0.05 + r() * 0.08) * sx;
    g.beginPath(); g.moveTo(x0, z0); g.quadraticCurveTo((x0 + x2) / 2 - Math.sin(ang) * len * bend, (z0 + z2) / 2 + Math.cos(ang) * len * bend, x2, z2); g.stroke();
  }
  }
  g0.save(); g0.filter = `blur(${Math.max(1, 0.03 * sx)}px)`; g0.drawImage(lay, 0, 0); g0.restore();
  // 3. ball marks: fuzz smudges where balls land, deep and in the boxes
  const lands = [[0, L - 1.5, 3.2, 1.3], [0, -L + 1.5, 3.2, 1.3], [0, 5, 2.6, 1.2], [0, -5, 2.6, 1.2]];
  for (let i = 0; i < 380 * w; i++) {
    const [zx, zz, ax, az] = lands[Math.floor(r() * 4)];
    const x = zx + gauss(r) * ax, z = zz + gauss(r) * az, a = 0.06 + r() * 0.16, ang = r() * Math.PI;
    g.save(); g.translate(X(x), Z(z)); g.rotate(ang); g.scale(1, 0.5 + r() * 0.3);
    const rr = (0.025 + r() * 0.03) * sx, gr = g.createRadialGradient(0, 0, 0, 0, 0, rr);
    const col = r() < 0.6 ? '215,228,120' : '235,238,225';
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(-rr, -rr, 2 * rr, 2 * rr); g.restore();
  }
  // 4. dirt and leaves by the fence
  const band = 0.9 * sx, W = M.Wpx, H = M.Hpx;
  for (const [x0, y0, x1, y1] of [[0, 0, 0, band], [0, H, 0, H - band], [0, 0, band, 0], [W, 0, W - band, 0]]) {
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(80,72,60,${0.35 * w})`); gr.addColorStop(1, 'rgba(80,72,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  for (let i = 0; i < 1400 * w; i++) {
    const side = Math.floor(r() * 4), d = Math.abs(gauss(r)) * 0.35 + r() * 0.1;
    let x, z; if (side < 2) { x = (r() * 2 - 1) * M.RW; z = (side ? 1 : -1) * (M.RL - d); } else { z = (r() * 2 - 1) * M.RL; x = (side === 2 ? 1 : -1) * (M.RW - d); }
    g.save(); g.translate(X(x), Z(z)); g.rotate(r() * 6.3);
    const leaf = r() < 0.5;
    g.fillStyle = leaf ? `rgba(${110 + r() * 60},${85 + r() * 40},${45 + r() * 20},${0.5 + r() * 0.4})` : `rgba(${60 + r() * 30},${55 + r() * 25},${45 + r() * 20},${0.4 + r() * 0.4})`;
    const s = (leaf ? 0.03 + r() * 0.04 : 0.006 + r() * 0.015) * sx;
    g.beginPath(); g.ellipse(0, 0, s, s * (leaf ? 0.4 : 1), 0, 0, 7); g.fill(); g.restore();
  }
}
