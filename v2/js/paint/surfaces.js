// Clay and grass, painted into the court picture (metres in, pixels out) with a height map beside
// it for the relief. Hard court lives in wear.js.
import { vnoise, fbm, rng } from './wear.js';
import { cornerAt, CORNERS } from './corners.js';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rgbOf = (hex) => { const v = parseInt(hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
const hash = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// a slow field over the court at low resolution, read back smoothly at any point (metres)
function field(M, fn, w = 256, h = 512) {
  const a = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = fn((i + 0.5) / w * 2 * M.RW - M.RW, (j + 0.5) / h * 2 * M.RL - M.RL);
  return (x, z) => { const fx = Math.min(w - 1.001, Math.max(0, (x + M.RW) / (2 * M.RW) * w - 0.5)), fz = Math.min(h - 1.001, Math.max(0, (z + M.RL) / (2 * M.RL) * h - 0.5));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, p = j * w + i;
    return (a[p] * (1 - u) + a[p + 1] * u) * (1 - v) + (a[p + w] * (1 - u) + a[p + w + 1] * u) * v; };
}
// soft round dab of height (+ up, − down) and of colour
function dab(g, x, y, rx, ry, ang, stops) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); for (const [t, c] of stops) gr.addColorStop(t, c);
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore();
}
const hUp = (a) => `rgba(255,255,255,${a})`, hDn = (a) => `rgba(0,0,0,${a})`;

// ---------------- clay ----------------
// Crushed brick over a hard base, brushed and watered: the colour wanders a little, loose grains
// everywhere; here and there the top dressing is gone and the darker base shows; loose clay gathers
// in tiny dunes; a few slides scrape a smooth trail and push clay up at the end; clay is kicked over
// every line, most where players live. o: { base, lines, slides, gaps, dunes, scatter, grain, marks }
export function paintClay(cv, hcv, M, C, o, lines) {
  const g = cv.getContext('2d'), hg = hcv.getContext('2d'), W = cv.width, H = cv.height, { X, Z, sx } = M, L = C.half;
  const [br, bg, bb] = rgbOf(o.base), n = vnoise(301), n2 = vnoise(302), r = rng(9090);
  const busy = (x, z) => Math.exp(-((x / 3) ** 2) - (((Math.abs(z) - L - 0.6) / 1.6) ** 2)) + 0.35 * Math.exp(-(((Math.abs(x) - 4.2) / 1.2) ** 2) - (((Math.abs(z) - L + 1) / 3) ** 2));
  const tone = field(M, (x, z) => 1 + 0.075 * (fbm(n, x / 2.5, z / 2.5, 4) - 0.5) * 2 + 0.045 * (fbm(n2, x * 1.4, z * 1.4, 3) - 0.5) * 2 - 0.05 * busy(x, z)
    - 0.12 * Math.exp(-Math.min(M.RW - Math.abs(x), M.RL - Math.abs(z)) / 0.8) - 0.45 * (o.corners ?? 1) * cornerAt(x, z, M, true)); // compacted and darker where they play; darker by the walls, darkest in the corners
  const damp = field(M, (x, z) => sstep(0.58, 0.75, fbm(n2, x / 4 + 9, z / 4, 4))); // watered unevenly: damp patches a touch deeper red
  // brushed: the drag net leaves faint long strokes down the court
  const brush = field(M, (x, z) => { const xx = x + 0.5 * fbm(n, x * 0.3, z * 0.05, 2); return 0.022 * Math.sin(xx * Math.PI / 0.9) + 0.012 * Math.sin(xx * Math.PI / 0.225 + 1.3); }, 512, 512); // v2: the net is 2 m wide: lanes 1.8 m across, with a finer stroke inside each, strong enough to read from above
  const img = g.createImageData(W, H), himg = hg.createImageData(W, H);
  for (let j = 0; j < H; j++) { const z = (j + 0.5) / H * 2 * M.RL - M.RL;
    for (let i = 0; i < W; i++) { const x = (i + 0.5) / W * 2 * M.RW - M.RW, q = (j * W + i) * 4;
      const gr = hash(i, j, 1), gk = gr < 0.08 * o.grain ? 0.8 : gr > 1 - 0.06 * o.grain ? 1.18 : 1 + (hash(i, j, 2) - 0.5) * 0.1 * o.grain; // a grain of brick: darker or paler
      const k = tone(x, z) * (1 + brush(x, z)) * gk, d = damp(x, z);
      img.data[q] = Math.min(255, br * k * (1 - 0.07 * d)); img.data[q + 1] = Math.min(255, bg * k * (1 - 0.13 * d)); img.data[q + 2] = Math.min(255, bb * k * (1 - 0.11 * d)); img.data[q + 3] = 255;
      const hv = 128 + (hash(i, j, 3) - 0.5) * 3 * o.grain + (gk - 1) * 5; himg.data[q] = himg.data[q + 1] = himg.data[q + 2] = hv; himg.data[q + 3] = 255;
    } }
  g.putImageData(img, 0, 0); hg.putImageData(himg, 0, 0);
  const at = (zones) => { const tot = zones.reduce((s, q) => s + q[4], 0); let p = r() * tot; for (const q of zones) { p -= q[4]; if (p <= 0) return [q[0] + (r() * 2 - 1) * q[2], q[1] + (r() * 2 - 1) * q[3]]; } return [0, 0]; };
  const play = [[0, -L - 0.8, 4.5, 1.8, 3], [0, L + 0.8, 4.5, 1.8, 3], [0, -L + 2, 4, 2, 1], [0, L - 2, 4, 2, 1], [0, -C.svc, 4, 1.2, 0.6], [0, C.svc, 4, 1.2, 0.6], [0, 0, 5.5, 11, 0.8]];
  // the base showing where the top dressing is gone: small ragged patches, a duller brown, smooth and a hair lower
  for (let i = 0; i < 70 * o.gaps; i++) { const [x, z] = at(play), rr = (0.04 + r() ** 2 * 0.16) * sx, parts = 3 + Math.floor(r() * 5);
    for (let p = 0; p < parts; p++) { const ox = X(x) + (r() - 0.5) * rr * 1.8, oy = Z(z) + (r() - 0.5) * rr * 1.8, ra = rr * (0.35 + r() * 0.5), ry = ra * (0.4 + r() * 0.6), ang = r() * 3;
      dab(g, ox, oy, ra, ry, ang, [[0, 'rgba(150,84,58,0.4)'], [0.65, 'rgba(150,84,58,0.3)'], [1, 'rgba(150,84,58,0)']]);
      dab(hg, ox, oy, ra, ry, ang, [[0, 'rgba(122,122,122,0.9)'], [0.7, 'rgba(124,124,124,0.7)'], [1, 'rgba(128,128,128,0)']]); } }
  // slides: a smooth scraped trail, faintly darker and compacted, clay heaped at the front and a little to the sides
  for (let i = 0; i < 12 * o.slides; i++) {
    const [x0, z0] = at([[0, -L - 0.7, 3.8, 1.2, 2], [0, L + 0.7, 3.8, 1.2, 2], [0, -L + 1.2, 3.5, 1.2, 0.6], [0, L - 1.2, 3.5, 1.2, 0.6]]);
    const ang = (r() < 0.75 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.7 + (r() < 0.5 ? Math.PI : 0), len = (0.6 + r() * 1.2) * sx, wd = (0.12 + r() * 0.05) * sx, bend = (r() - 0.5) * 0.25;
    g.save(); g.translate(X(x0), Z(z0)); g.rotate(ang); hg.save(); hg.translate(X(x0), Z(z0)); hg.rotate(ang);
    for (let st = 0; st <= 1; st += 0.01) { const px = st * len, py = Math.sin(st * Math.PI) * bend * len, w = wd * (0.6 + 0.4 * Math.sin(Math.min(1, st * 1.5) * Math.PI / 2));
      // scraped smooth: the loose grains swept off, the clay under them a touch deeper and pressed flat
      dab(g, px, py, w * 0.75, w * 0.5, 0, [[0, 'rgba(176,84,50,0.16)'], [0.7, 'rgba(176,84,50,0.10)'], [1, 'rgba(176,84,50,0)']]);
      dab(hg, px, py, w * 0.75, w * 0.5, 0, [[0, 'rgba(124,124,124,0.5)'], [0.7, 'rgba(125,125,125,0.35)'], [1, 'rgba(128,128,128,0)']]);
      for (const sd of [-1, 1]) dab(hg, px, py + sd * w * 0.6, w * 0.18, w * 0.12, 0, [[0, hUp(0.05)], [1, hUp(0)]]); } // the loose clay pushed to the sides
    const ex = len, ey = Math.sin(Math.PI) * bend * len; // the heap at the front, a crescent
    for (let k = 0; k < 9; k++) { const a = (k / 8 - 0.5) * 2.2, rx = wd * (0.55 + r() * 0.35);
      const px = ex + Math.cos(a) * wd * 0.55, py = ey + Math.sin(a) * wd * 0.8;
      dab(g, px, py, rx, rx * 0.7, a, [[0, `rgba(${Math.min(255, br * 1.12)},${Math.min(255, bg * 1.1)},${Math.min(255, bb * 1.08)},0.55)`], [1, 'rgba(0,0,0,0)']]);
      dab(hg, px, py, rx, rx * 0.7, a, [[0, hUp(0.14)], [1, hUp(0)]]); }
    g.restore(); hg.restore();
  }
  // tiny dunes of loose clay: paler (dry on top), soft, gathered where players move and along the lines and edges
  for (let i = 0; i < 260 * o.dunes; i++) { const [x, z] = at([...play, [0, -M.RL + 0.6, M.RW, 0.5, 0.8], [0, M.RL - 0.6, M.RW, 0.5, 0.8], [M.RW - 0.5, 0, 0.4, M.RL, 0.5], [-M.RW + 0.5, 0, 0.4, M.RL, 0.5]]);
    const rx = (0.015 + r() ** 2 * 0.07) * sx, ry = rx * (0.4 + r() * 0.5), ang = r() * 3.14, px = X(x), py = Z(z);
    dab(g, px, py, rx, ry, ang, [[0, `rgba(${Math.min(255, br * 1.13)},${Math.min(255, bg * 1.15)},${Math.min(255, bb * 1.16)},0.55)`], [0.6, `rgba(${Math.min(255, br * 1.06)},${Math.min(255, bg * 1.07)},${Math.min(255, bb * 1.07)},0.3)`], [1, `rgba(${br},${bg},${bb},0)`]]); // dry loose clay, paler
    dab(hg, px, py, rx, ry, ang, [[0, hUp(0.1 + r() * 0.08)], [0.6, hUp(0.05)], [1, hUp(0)]]); }
  // the corners: loose clay swept and blown there, never played off: drifts of it, older and damper so darker, heaped up,
  // lying along the walls; each corner as much as has gathered in it
  { const ck = o.corners ?? 1, cf = field(M, (x, z) => cornerAt(x, z, M, true), 256, 512), FAR = CORNERS.filter((q) => q[1] < 0); // the clay is only seen looking at the far end: its near corners are never on screen
    const tot = FAR.reduce((a, q) => a + q[2], 0);
    for (let i = 0; i < 3200 * ck; i++) { let p = r() * tot, q = FAR[0]; for (const cc of FAR) { p -= cc[2]; if (p <= 0) { q = cc; break; } } // into a corner, the fuller ones more often
      const x = q[0] * (M.RW - q[3] * 2.4 * r() ** 1.4), z = q[1] * (M.RL - q[4] * 2.4 * r() ** 1.4), c = cf(x, z); if (r() > c * 1.6) continue;
      const ex = M.RW - Math.abs(x), ez = M.RL - Math.abs(z), along = ex < ez ? Math.PI / 2 : 0; // drifts lie along the nearer wall
      const rx = (0.04 + r() ** 2 * 0.22) * (0.6 + c) * M.sx, ry = rx * (0.25 + r() * 0.35), ang = along + (r() - 0.5) * 0.7, px = X(x), py = Z(z), dk = 0.72 + 0.14 * r();
      dab(g, px, py, rx, ry, ang, [[0, `rgba(${br * dk | 0},${bg * dk * 0.92 | 0},${bb * dk * 0.9 | 0},${0.35 + 0.3 * c})`], [0.6, `rgba(${br * dk | 0},${bg * dk * 0.92 | 0},${bb * dk * 0.9 | 0},${0.18 + 0.15 * c})`], [1, `rgba(${br},${bg},${bb},0)`]]);
      dab(hg, px, py, rx, ry, ang, [[0, hUp(0.16 + 0.22 * c)], [0.6, hUp(0.08 + 0.1 * c)], [1, hUp(0)]]); // and with height: the drift stands up off the court
      if (r() < 0.35) dab(g, px + rx * 0.2, py - ry * 0.3, rx * 0.5, ry * 0.5, ang, [[0, `rgba(${Math.min(255, br * 1.12)},${Math.min(255, bg * 1.12)},${Math.min(255, bb * 1.1)},0.3)`], [1, 'rgba(0,0,0,0)']]); } } // the dry crest, paler
  // old ball marks: faint ovals, pressed flat, a hint of scraped clay at the front
  for (let i = 0; i < 26 * o.marks; i++) { const [x, z] = at([[0, -L + 3, 4, 3, 1], [0, L - 3, 4, 3, 1], [0, -C.svc + 1, 3.5, 1.5, 0.8], [0, C.svc - 1, 3.5, 1.5, 0.8]]);
    const ang = Math.PI / 2 + (r() - 0.5) * 0.6, px = X(x), py = Z(z), a = 0.15 + r() * 0.2;
    dab(g, px, py, 0.05 * sx, 0.03 * sx, ang, [[0, `rgba(150,74,48,${a})`], [0.8, `rgba(150,74,48,${a * 0.6})`], [1, 'rgba(0,0,0,0)']]);
    dab(hg, px, py, 0.05 * sx, 0.03 * sx, ang, [[0, hDn(0.2)], [1, hDn(0)]]); }
  // the lines: white tape, then clay kicked and brushed over them, thickest where players live
  lines(g, o.lines); lines(hg, 'rgba(131,131,131,1)');
  const dust = field(M, (x, z) => o.scatter * (0.3 + 1.0 * busy(x, z)) * (0.35 + 1.3 * fbm(n, x * 2.2, z * 2.2, 4)), 512, 1024);
  for (const Ln of M.lines) {
    const len = Math.hypot(Ln[2] - Ln[0], Ln[3] - Ln[1]), nx = (Ln[3] - Ln[1]) / len, nz = -(Ln[2] - Ln[0]) / len;
    g.save(); g.beginPath(); g.moveTo(X(Ln[0]), Z(Ln[1])); g.lineTo(X(Ln[2]), Z(Ln[3])); g.lineTo(X(Ln[2] - nx * Ln[4]), Z(Ln[3] - nz * Ln[4])); g.lineTo(X(Ln[0] - nx * Ln[4]), Z(Ln[1] - nz * Ln[4])); g.closePath(); g.clip();
    for (let d = 0; d < len; d += 0.008) { const t = d / len, x = Ln[0] + (Ln[2] - Ln[0]) * t - nx * Ln[4] / 2, z = Ln[1] + (Ln[3] - Ln[1]) * t - nz * Ln[4] / 2, k = dust(x, z);
      if (k > 0.05) { g.fillStyle = `rgba(${br},${bg},${bb},${Math.min(0.06, k * 0.035)})`; g.fillRect(X(x) - Ln[4] * sx, Z(z) - Ln[4] * sx, 2 * Ln[4] * sx, 2 * Ln[4] * sx); } // a film of fine dust
      const cnt = Math.floor(k * 6 + r()); // and loose grains on top
      for (let c = 0; c < cnt; c++) { const ox = (r() - 0.5) * Ln[4] * 1.1, rr = (0.003 + r() ** 2 * 0.012) * sx, sh = 0.9 + r() * 0.25;
        g.fillStyle = `rgba(${Math.min(255, br * sh)},${Math.min(255, bg * sh)},${Math.min(255, bb * sh)},${Math.min(0.95, 0.25 + k * 0.6 * r())})`;
        g.beginPath(); g.arc(X(x + nx * ox), Z(z + nz * ox), rr, 0, 7); g.fill(); }
      if (k > 0.3 && r() < 0.12) dab(g, X(x), Z(z), (0.02 + r() * 0.05) * sx, (0.01 + r() * 0.02) * sx, Math.atan2(nz, nx) + Math.PI / 2 + (r() - 0.5),
        [[0, `rgba(${br},${bg},${bb},${0.35 + 0.3 * r()})`], [1, `rgba(${br},${bg},${bb},0)`]]); // a smear dragged across
    }
    g.restore();
  }
}

// ---------------- grass ----------------
// Wimbledon: rye grass cut to 8 mm and mown in bands; across the middle of each baseline, where the
// players live, it's worn thin and pale and, at the heart, down to the dry earth; lines painted on
// the grass, broken where it's worn. o: { base, light, soil, lines, stripes, stripeW, wear }
// The lawn's own unevenness, shared by the paint and the blades: mowing bands with wavy edges (the mower
// never runs dead straight), clumps a hand across, and patches a metre or two across that grow thicker,
// taller, yellower or bluer than their neighbours.
const LN = { band: vnoise(4501), clump: vnoise(4502), patch: vnoise(4503), hue: vnoise(4504) };
const bandWob = (x, z) => 0.16 * (fbm(LN.band, x * 0.45, z * 0.2, 3) - 0.5) * 2;
export function lawnAt(x, z, o) {
  const zz = z + bandWob(x, z);
  return { band: Math.floor((zz + 0.3) / o.stripeW) & 1, clump: fbm(LN.clump, x * 6.5, z * 6.5, 3), patch: fbm(LN.patch, x * 0.7, z * 0.7, 4), hue: fbm(LN.hue, x * 0.35 + 3, z * 0.35, 3) };
}
export function paintGrass(cv, hcv, M, C, o, lines) {
  const g = cv.getContext('2d'), hg = hcv.getContext('2d'), W = cv.width, H = cv.height, L = C.half;
  const [gr0, gg0, gb0] = rgbOf(o.base), [sr, sg, sb] = rgbOf(o.soil), [yr, yg, yb] = rgbOf(o.light), n = vnoise(401), n2 = vnoise(402);
  // worn: across the middle of each baseline, longest behind it, ragged at the edge
  const wornAt = (x, z) => { const zz = Math.abs(z) - L, warp = (fbm(n, x * 0.6, z * 0.6, 4) - 0.5) * 1.1;
    return o.wear * Math.max(0, Math.exp(-((x / 3.4) ** 2) - (((zz - 0.4) / 1.8) ** 2)) + 0.18 * Math.exp(-((x / 1.4) ** 2) - (((Math.abs(z) - C.svc) / 0.7) ** 2)) + 0.62 * Math.exp(-((x / 1.25) ** 2) - (((Math.abs(z) - C.svc + 1.3) / 1.5) ** 2)) + warp * 0.45); }; // centred just behind the baseline, where they stand; and a smaller path in the middle, net side of the service line, where they come in
  const worn = field(M, (x, z) => sstep(0.3, 0.7, wornAt(x, z) + (fbm(n2, x * 2, z * 2, 3) - 0.5) * 0.25), 512, 1024), bare = field(M, (x, z) => sstep(0.62, 0.78, wornAt(x, z) + (fbm(n2, x * 3, z * 3, 3) - 0.5) * 0.35), 512, 1024);
  const tuft = field(M, (x, z) => fbm(n, x * 7, z * 7, 3), 1024, 2048), soilT = field(M, (x, z) => 0.8 + 0.3 * fbm(n2, x * 1.5 + 7, z * 1.5, 4) + 0.12 * fbm(n, x * 9, z * 9, 2), 1024, 2048); // tufts left standing; earth paler where dry, darker where packed
  const wob = field(M, bandWob, 512, 1024), lawn = field(M, (x, z) => { const l = lawnAt(x, z, o); return (l.clump - 0.5) * 0.16 + (l.patch - 0.5) * 0.14; }, 1024, 2048), hueF = field(M, (x, z) => lawnAt(x, z, o).hue, 256, 512);
  const ck = o.corners ?? 1, corner = field(M, (x, z) => ck * cornerAt(x, z, M), 512, 1024); // the corners: never mown close, never walked: longer, rougher, darker, weeds and dead bits
  const tone = field(M, (x, z) => 1 + 0.06 * (fbm(n2, x / 3, z / 3, 4) - 0.5) * 2 - 0.1 * Math.exp(-Math.min(M.RW - Math.abs(x), M.RL - Math.abs(z)) / 0.9) - 0.5 * corner(x, z));
  const img = g.createImageData(W, H), himg = hg.createImageData(W, H);
  for (let j = 0; j < H; j++) { const z = (j + 0.5) / H * 2 * M.RL - M.RL;
    for (let i = 0; i < W; i++) { const x = (i + 0.5) / W * 2 * M.RW - M.RW, q = (j * W + i) * 4;
      const cn = corner(x, z), band = Math.floor((z + wob(x, z) + 0.3) / o.stripeW) & 1, st = 1 + (band ? 0.045 : -0.045) * o.stripes * (1 - cn) + lawn(x, z) * (1 + 1.5 * cn), hu = (hueF(x, z) - 0.5) * 2; // band, clumps and patches; in the corners the stripes go and it gets patchy
      const w = worn(x, z), b = bare(x, z), ci = i >> 2, fi = (i & 3) / 4, h1 = 0.6 * (hash(ci, j, 5) * (1 - fi) + hash(ci + 1, j, 5) * fi) + 0.4 * hash(i >> 1, j >> 1, 15), h2 = hash(ci, j, 6); // v2: the grain is short streaks along the mowing (blades lying one way), a few centimetres long: single-pixel static read as television snow
      const blade = 0.95 + h1 * (0.10 + 0.4 * cn), yel = h2 < 0.02 + 0.12 * cn ? 1 : 0; // some blades lighter, the odd yellow one (more of them, and dead ones, in the corners)
      let cr = gr0 * blade * st * (1 + 0.1 * hu), cg = gg0 * blade * st, cb = gb0 * blade * st * (1 - 0.12 * hu); // some patches yellower, some bluer
      if (yel) { cr = cr * 0.75 + yr * 0.25; cg = cg * 0.75 + yg * 0.25; cb = cb * 0.75 + yb * 0.25; }
      const ww = w * (1 - 0.5 * st + 0.5); // worn grass: thin, pale, dry; the stripes fade out
      cr += (yr * blade - cr) * ww * 0.6; cg += (yg * blade - cg) * ww * 0.6; cb += (yb * blade - cb) * ww * 0.6;
      const bb = b * sstep(0.3, 0.55, tuft(x, z) + 0.25 * b) * (0.7 + 0.6 * h2); // earth, with tufts and blades of grass left in it
      const sk = (0.95 + hash(i, j, 7) * 0.1) * soilT(x, z), tn = tone(x, z);
      cr += (sr * sk - cr) * Math.min(1, bb); cg += (sg * sk - cg) * Math.min(1, bb); cb += (sb * sk - cb) * Math.min(1, bb);
      if (cn > 0.02) { const m = 0.45 * cn; cr += (66 - cr) * m; cg += (80 - cg) * m; cb += (36 - cb) * m; } // duller, olive, unkempt
      if (cn > 0.05 && hash(i, j, 9) < 0.06 * cn) { cr = cr * 0.5 + 62; cg = cg * 0.5 + 54; cb = cb * 0.5 + 30; } // dead blades and bits of leaf
      img.data[q] = Math.min(255, cr * tn); img.data[q + 1] = Math.min(255, cg * tn); img.data[q + 2] = Math.min(255, cb * tn); img.data[q + 3] = 255;
      const hv = 128 + (h1 - 0.5) * (5 + 22 * cn) * (1 - b) + (hash(i, j, 8) - 0.5) * 4 * b - 6 * b; himg.data[q] = himg.data[q + 1] = himg.data[q + 2] = hv; himg.data[q + 3] = 255;
    } }
  g.putImageData(img, 0, 0); hg.putImageData(himg, 0, 0);
  // the lines, painted on the grass; where it's worn the paint is patchy and earth-stained
  lines(g, o.lines);
  const { X, Z, sx } = M, r = rng(4040);
  for (const Ln of M.lines) {
    const len = Math.hypot(Ln[2] - Ln[0], Ln[3] - Ln[1]), nx = (Ln[3] - Ln[1]) / len, nz = -(Ln[2] - Ln[0]) / len;
    g.save(); g.beginPath(); g.moveTo(X(Ln[0]), Z(Ln[1])); g.lineTo(X(Ln[2]), Z(Ln[3])); g.lineTo(X(Ln[2] - nx * Ln[4]), Z(Ln[3] - nz * Ln[4])); g.lineTo(X(Ln[0] - nx * Ln[4]), Z(Ln[1] - nz * Ln[4])); g.closePath(); g.clip();
    for (let d = 0; d < len; d += 0.006) { const t = d / len, x = Ln[0] + (Ln[2] - Ln[0]) * t - nx * Ln[4] / 2, z = Ln[1] + (Ln[3] - Ln[1]) * t - nz * Ln[4] / 2, w = worn(x, z), b = bare(x, z);
      const cnt = 1 + Math.floor(w * 4); // grass blades through the paint everywhere; more and more where worn
      for (let c = 0; c < cnt; c++) { const ox = (r() - 0.5) * Ln[4] * 1.1, useSoil = r() < b * 0.8, a = useSoil ? 0.5 + 0.4 * r() : (0.12 + 0.5 * w) * r();
        g.fillStyle = useSoil ? `rgba(${sr},${sg},${sb},${a})` : `rgba(${gr0},${gg0},${gb0},${a})`;
        g.beginPath(); g.arc(X(x + nx * ox), Z(z + nz * ox), (0.003 + r() * 0.006) * sx, 0, 7); g.fill(); } }
    g.restore();
  }
  return { worn, bare, corner };
}

// height canvas (grey, 128 = flat) to a tangent-space normal map canvas
export function heightToNormal(hcv, ncv, k) {
  const W = hcv.width, H = hcv.height, src = hcv.getContext('2d').getImageData(0, 0, W, H).data, out = ncv.getContext('2d').createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const h = (a, b) => src[(Math.min(H - 1, Math.max(0, b)) * W + Math.min(W - 1, Math.max(0, a))) * 4];
    const dx = (h(i + 1, j) - h(i - 1, j)) * k, dy = (h(i, j + 1) - h(i, j - 1)) * k, l = Math.hypot(dx, dy, 1), q = (j * W + i) * 4;
    out.data[q] = (-dx / l * 0.5 + 0.5) * 255; out.data[q + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[q + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[q + 3] = 255;
  }
  ncv.getContext('2d').putImageData(out, 0, 0);
}
