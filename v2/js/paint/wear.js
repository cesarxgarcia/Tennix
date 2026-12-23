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

// a crack: the ground pushed up from below and split. A jagged walk, widest near the middle,
// tapering to nothing at both ends, its width uneven along the way; dark, the earth underneath.
function crack(g, r, x, y, len, ang, px, depth = 0) {
  // mostly one line; now and then one branch, rarely two (branches never branch)
  const nb = depth ? 0 : (r() < 0.45 ? 0 : r() < 0.75 ? 1 : 2), at = Array.from({ length: nb }, () => (0.25 + r() * 0.5) * len), br = [];
  const pts = [[x, y]]; let a = ang, d = 0;
  while (d < len) { const st = px * (2 + r() * 3); a += (r() - 0.5) * 0.28 + (ang - a) * 0.08; x += Math.cos(a) * st; y += Math.sin(a) * st;
    for (const b of at) if (d < b && d + st >= b) br.push([x, y, a]);
    d += st; pts.push([x, y]); }
  for (const [bx, by, ba] of br) crack(g, r, bx, by, len * (0.25 + r() * 0.3), ba + (r() < 0.5 ? 1 : -1) * (0.45 + r() * 0.5), px, 1);
  const n = pts.length; if (n < 3) return;
  const peak = 0.35 + r() * 0.3, wMax = px * (depth ? 0.9 : 1.6) * (0.7 + r() * 0.5); // where it opened most, and how far
  const L = [], R = []; let k = 1;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    let tx = q[0] - o[0], ty = q[1] - o[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    k = k * 0.6 + (0.45 + r() * 1.1) * 0.4; // width wanders along the way
    const prof = t < peak ? Math.pow(t / peak, 0.8) : Math.pow((1 - t) / (1 - peak), 0.8); // 0 at the ends, 1 at the peak
    const h = 0.5 * Math.max(0.15 * px, wMax * prof * k) * (i === 0 || i === n - 1 ? 0 : 1);
    L.push([p[0] - ty * h, p[1] + tx * h]); R.push([p[0] + ty * h, p[1] - tx * h]);
  }
  g.beginPath(); g.moveTo(L[0][0], L[0][1]); for (const p of L) g.lineTo(p[0], p[1]); for (let i = n - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath();
  g.fillStyle = `rgba(38,30,22,${0.85 - depth * 0.2})`; g.fill();
}

// after the lines: what sits on top. o: { cracks, chips, coat: 'r,g,b' }
export function wearMarks(g, M, C, w, o) {
  const r = rng(98), { X, Z, sx } = M, px = 1;
  // 1. hairline cracks, lightly scattered; some run across a line
  const nc = Math.round(11 * o.cracks);
  for (let i = 0; i < nc; i++) {
    const x = (r() * 2 - 1) * (M.RW - 0.5), z = (r() * 2 - 1) * (M.RL - 0.5);
    crack(g, r, X(x), Z(z), (0.12 + r() ** 2 * 0.7) * sx, r() * Math.PI * 2, px);
  }
  // now and then a crack runs straight across a line (lines are laid over the coat and crack with it)
  for (let i = 0; i < Math.round(3 * o.cracks); i++) {
    const Ln = M.lines[Math.floor(r() * M.lines.length)], t = 0.1 + r() * 0.8, len = Math.hypot(Ln[2] - Ln[0], Ln[3] - Ln[1]);
    const nx = (Ln[3] - Ln[1]) / len, nz = -(Ln[2] - Ln[0]) / len, x = Ln[0] + (Ln[2] - Ln[0]) * t + nx * 0.12, z = Ln[1] + (Ln[3] - Ln[1]) * t + nz * 0.12;
    crack(g, r, X(x), Z(z), (0.25 + r() * 0.35) * sx, Math.atan2(-nz * sx, -nx * sx) + (r() - 0.5) * 0.6, px);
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
  const nT = vnoise(11), nF = vnoise(23); // light and dark in uneven shapes and sizes, not round blobs of one size
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = i / kx - M.RW, z = j / kz - M.RL;
    tone[j * W + i] *= 1 + o.patches * 0.07 * (fbm(nT, x / 6 + 0.3 * fbm(nT, x / 3, z / 3, 2), z / 6, 5) - 0.5) * 2; }
  // squeegee passes: the coat went on in long strokes down the court, each a touch lighter or darker
  const rs = rng(4242), bands = []; for (let x = -M.RW; x < M.RW;) { const w = 0.35 + rs() * 0.6; bands.push([x, x + w, (rs() - 0.5) * 0.06 * (o.streaks ?? 1)]); x += w * (0.7 + rs() * 0.4); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const z = j / kz - M.RL, x = i / kx - M.RW + (fbm(nT, i / kx * 0.8, z * 0.12, 2) - 0.5) * 0.3;
    let v = 0; for (const [a, b, d] of bands) if (x >= a && x < b) v += d; tone[j * W + i] *= 1 + v; }
  for (let k = 0; k < 140; k++) blob(rough, (r() * 2 - 1) * M.RW, (r() * 2 - 1) * M.RL, 1.5 + r() * 5, (r() - 0.5) * 0.5 * o.patches);
  const L = C.half; // polished where players live: behind the baselines and just inside
  for (const [x, z, rad] of [[0, L + 1, 4], [0, -L - 1, 4], [0, L - 1.5, 3], [0, -L + 1.5, 3], [0, 6.4, 2.5], [0, -6.4, 2.5]]) blob(rough, x, z, rad, -0.3 * o.polish);
  const img = g.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = i / kx - M.RW, z = j / kz - M.RL, d = Math.min(M.RW - Math.abs(x), M.RL - Math.abs(z));
    const ao = 1 - o.walls * 0.45 * Math.exp(-Math.max(0, d) / 0.7);
    const f = fadeField(x, z, C, o, nF); // chalky where faded, and rougher
    const q = (j * W + i) * 4; img.data[q] = Math.min(255, tone[j * W + i] * ao * 128); img.data[q + 1] = Math.min(255, rough[j * W + i] * (1 + 0.35 * f) * 128); img.data[q + 2] = Math.round(f * 255); img.data[q + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

// ---------- a public court, not a show court ----------
// Smooth value noise and fractal noise (metres in, about 0.5 out), so patches come in
// uneven shapes and sizes instead of round blobs of one size.
function vnoise(seed) {
  const r = rng(seed), p = new Float32Array(256 * 256); for (let i = 0; i < p.length; i++) p[i] = r();
  const h = (a, b) => p[((b & 255) << 8) | (a & 255)];
  return (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), u0 = x - xi, v0 = y - yi, u = u0 * u0 * (3 - 2 * u0), v = v0 * v0 * (3 - 2 * v0);
    const a = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * u, b = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * u; return a + (b - a) * v; };
}
function fbm(n, x, y, oct = 4) { let s = 0, a = 0.5, f = 1, t = 0; for (let o = 0; o < oct; o++) { s += a * n(x * f + o * 17.3, y * f - o * 9.1); t += a; a *= 0.5; f *= 2.03; } return s / t; }
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rgbOf = (hex) => { const v = parseInt(hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };

// an uneven closed outline around (cx, cy): radius wobbling with noise
function wobbly(g, n, cx, cy, rx, ry, amt, seed) {
  g.beginPath();
  for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, k = 1 + amt * (fbm(n, Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3 - seed, 3) - 0.5) * 2.4;
    g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k); }
  g.closePath();
}

// before the lines: nothing at full resolution for now (puddle stains and streaks live in the soft macro map)
export function publicSurface(g, M, C, o) {
}

// after the lines. o: { fade, scuffs, dirt, inside: '#hex' }
export function publicMarks(g, M, C, o) {
  const r = rng(777), n = vnoise(57), { X, Z, sx } = M, L = C.half;
  // 0. grime like an old vignette: dust, moss and grit gather in the corners and along the edges, unevenly;
  // inside the lines, where shoes keep rubbing it away, the coat stays cleaner (cleanest where players run)
  if ((o.dirt ?? 1) > 0) {
    const cw = 192, ch = 384, cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
    const cg = cv.getContext('2d'), img = cg.createImageData(cw, ch), W = C.W / 2;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const x = (i + 0.5) / cw * 2 * M.RW - M.RW, z = (j + 0.5) / ch * 2 * M.RL - M.RL;
      const ex = M.RW - Math.abs(x), ez = M.RL - Math.abs(z);
      let d = 0.55 * Math.exp(-Math.min(ex, ez) / 2.4) + 0.6 * Math.exp(-ex / 3.5) * Math.exp(-ez / 3.5);
      const inside = Math.abs(x) < W && Math.abs(z) < L;
      const busy = Math.exp(-((x / 2.8) ** 2) - (((Math.abs(z) - L) / 2.2) ** 2)) + Math.exp(-((x / 2.2) ** 2) - (((Math.abs(z) - C.svc) / 1.8) ** 2));
      if (inside) d *= 0.4; d *= Math.max(0.1, 1 - 0.8 * busy);
      d *= 0.35 + 1.3 * fbm(n, x * 0.35, z * 0.35, 4);
      const q = (j * cw + i) * 4; img.data[q] = 74; img.data[q + 1] = 66; img.data[q + 2] = 48; img.data[q + 3] = Math.min(255, d * 0.45 * o.dirt * 255);
    }
    cg.putImageData(img, 0, 0); g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, M.Wpx, M.Hpx); g.restore();
  }
  // 1. line paint worn thin where players stand and slide: the coat shows through in uneven patches
  if (o.fade > 0) {
    const [cr, cg, cb] = rgbOf(o.inside);
    for (const Ln of M.lines) {
      const len = Math.hypot(Ln[2] - Ln[0], Ln[3] - Ln[1]), nx = (Ln[3] - Ln[1]) / len, nz = -(Ln[2] - Ln[0]) / len;
      g.save(); g.beginPath();
      g.moveTo(X(Ln[0]), Z(Ln[1])); g.lineTo(X(Ln[2]), Z(Ln[3])); g.lineTo(X(Ln[2] - nx * Ln[4]), Z(Ln[3] - nz * Ln[4])); g.lineTo(X(Ln[0] - nx * Ln[4]), Z(Ln[1] - nz * Ln[4])); g.closePath(); g.clip();
      for (let d = 0; d < len; d += 0.03) {
        const t = d / len, x = Ln[0] + (Ln[2] - Ln[0]) * t, z = Ln[1] + (Ln[3] - Ln[1]) * t;
        const busy = Math.exp(-((x / 2.2) ** 2) - (((Math.abs(z) - L) / 0.9) ** 2)) + 0.6 * Math.exp(-((x / 1.2) ** 2) - (((Math.abs(z) - C.svc) / 0.6) ** 2));
        const thin = o.fade * (0.12 * sstep(0.5, 0.7, fbm(n, x * 1.7, z * 1.7)) + 0.45 * busy * fbm(n, x * 6, z * 6, 2));
        if (thin < 0.02) continue;
        g.fillStyle = `rgba(${cr},${cg},${cb},${Math.min(0.7, thin)})`; g.beginPath(); g.arc(X(x - nx * Ln[4] / 2), Z(z - nz * Ln[4] / 2), (0.02 + r() * 0.04) * sx, 0, 7); g.fill();
      }
      g.restore();
    }
  }
  // 2. shoe scuffs: grey rubber smears where feet stop and turn, behind the baselines and by the service line
  const zones = [[0, L + 0.6, 2.4, 0.9, 1], [0, -L - 0.6, 2.4, 0.9, 1], [0, L - 1.2, 2, 0.9, 0.5], [0, -L + 1.2, 2, 0.9, 0.5], [0, C.svc + 0.8, 1.5, 0.8, 0.35], [0, -C.svc - 0.8, 1.5, 0.8, 0.35]];
  const tot = zones.reduce((s, q) => s + q[4], 0);
  for (let i = 0; i < 52 * o.scuffs; i++) {
    let p = r() * tot, q = zones[0]; for (const zz of zones) { p -= zz[4]; if (p <= 0) { q = zz; break; } }
    const x = q[0] + gauss(r) * q[2], z = q[1] + gauss(r) * q[3], len = (0.05 + r() ** 2 * 0.25) * sx, ang = r() * Math.PI * 2, bend = (r() - 0.5) * 1.2;
    g.save(); g.translate(X(x), Z(z)); g.rotate(ang); g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len / 2, len * bend * 0.3, len, 0);
    const sh = 45 + r() * 30, sa = 0.02 + r() * 0.05, sw = 4 + r() * 8; // soft edge, darker core
    for (const [k, m] of [[1, 1], [0.55, 1.4]]) { g.strokeStyle = `rgba(${sh},${sh},${sh + 6},${sa * m})`; g.lineWidth = sw * k; g.stroke(); }
    g.restore();
  }
}

// The large-scale wear for the court shader, at low resolution, in the macro map's blue channel:
// sun-faded, chalky coat in uneven patches, and worn pale where players stand.
const PUDDLES = (() => { const r = rng(4243), out = []; for (let i = 0; i < 6; i++) out.push([(r() * 2 - 1) * 7, (r() * 2 - 1) * 16, 0.7 + r() * 1.6]); return out; })();
export function fadeField(x, z, C, o, n) {
  const L = C.half, wx = fbm(n, x * 0.18 + 3, z * 0.18, 3) - 0.5, wz = fbm(n, x * 0.18, z * 0.18 - 5, 3) - 0.5; // warp, so the patches twist
  const sun = sstep(0.5, 0.72, fbm(n, x / 5 + wx * 2, z / 5 + wz * 2, 5));
  const busy = Math.exp(-((x / 2.6) ** 2) - (((Math.abs(z) - L - 0.4) / 1.6) ** 2)) + 0.28 * Math.exp(-((x / 1.6) ** 2) - (((Math.abs(z) - C.svc) / 1.0) ** 2));
  let pud = 0; for (const [px, pz, pr] of PUDDLES) { const d = Math.hypot((x - px) / pr, (z - pz) / (pr * 0.7)) + (fbm(n, x * 0.9 + px, z * 0.9 - pz, 3) - 0.5) * 0.9;
    pud = Math.max(pud, 1 - sstep(0.35, 1.25, d)); } // dried puddles: a pale silt film that thins out to nothing at the edge
  return Math.min(1, (o.stains ?? 1) * 0.12 * pud + o.fade * (0.11 * sun + 0.3 * busy * (0.35 + 1.3 * (fbm(n, x * 1.3, z * 1.3, 4) - 0.25))));
}
export { vnoise, fbm, rng };
