// The lawn (v2), painted the way real ones look. What the photos of played-on grass courts agree on:
//  - the green is yellow, not emerald, and it wanders: clumps, thin spots, paler and darker patches.
//  - mown the length of the court, so the stripes run from baseline to baseline, a tone apart and soft at the edge.
//  - the wear is a wide band along each baseline, not a round hole: green, then thin, then straw, then trodden earth,
//    with grass left standing in it; two darker spots just inside, where they land the serve; a thin patch by the posts.
//  - the lines are chalk on blades: broken along both edges, green showing through, half gone where it's worn.
// Heights are kept in millimetres and turned into slopes here, as on the clay.
import { vnoise, fbm, rng } from './wear.js';
import { cornerAt } from './corners.js';
import { noiseTile, sstep, rgbOf } from './clay.js';

// the lay of the lawn at a spot, shared by the painted court and the blades that stand on it
const LN = { band: vnoise(511), clump: vnoise(512), patch: vnoise(513), hue: vnoise(514) };
export function lawnAt(x, z, o) {
  const xx = x + 0.09 * (fbm(LN.band, x * 0.3, z * 0.35, 3) - 0.5) * 2; // no mower drives dead straight
  return { band: Math.floor(xx / o.stripeW + 100.5) & 1, clump: fbm(LN.clump, x * 6.5, z * 6.5, 3), patch: fbm(LN.patch, x * 0.7, z * 0.7, 4), hue: fbm(LN.hue, x * 0.35 + 3, z * 0.35, 3) };
}
// a slow field over the court, worked out coarse: read a row at a time for the painting, or at a spot for the blades
function field(M, fn, w = 160, h = 320) {
  const a = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = fn((i + 0.5) / w * 2 * M.RW - M.RW, (j + 0.5) / h * 2 * M.RL - M.RL);
  const get = (fx, fz) => { fx = Math.min(w - 1.001, Math.max(0, fx)); fz = Math.min(h - 1.001, Math.max(0, fz)); const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, q = j * w + i;
    return (a[q] * (1 - u) + a[q + 1] * u) * (1 - v) + (a[q + w] * (1 - u) + a[q + w + 1] * u) * v; };
  return { at: (x, z) => get((x + M.RW) / (2 * M.RW) * w - 0.5, (z + M.RL) / (2 * M.RL) * h - 0.5), row: (out, W, H, j) => { const fz = (j + 0.5) / H * h - 0.5; for (let i = 0; i < W; i++) out[i] = get((i + 0.5) / W * w - 0.5, fz); } };
}

// o: { base, light, soil, lines, stripes, stripeW, wear, corners }
export function paintGrass(cv, ncv, M, C, o, lines) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, L = C.half, n = vnoise(401), n2 = vnoise(402), N = 1024, K = N - 1;
  const [br, bg, bb] = rgbOf(o.base), [yr, yg, yb] = rgbOf(o.light), [er, eg, eb] = rgbOf(o.soil), [lr, lg, lb] = rgbOf(o.lines);
  // the one grass, three ways: thick and shaded, as it lies, dry at the tips (ratios to the base, read off the photos)
  const DEEP = [br * 1.02, bg * 0.74, bb * 0.55], MID = [br * 1.40, bg * 0.93, bb * 0.86], PALE = [br * 1.85, bg * 1.10, bb * 1.25];
  const STRAW = [yr * 1.04, yg * 0.93, yb * 1.12], EARTH = [er * 0.90, eg * 0.86, eb * 0.92], PACK = [er * 0.60, eg * 0.54, eb * 0.60];

  // where they play. zz: metres behind the baseline (minus: inside the court)
  const wearAt = (x, z) => { const zz = Math.abs(z) - L, s = z < 0 ? 0 : 40, wx = x + (fbm(n, x * 0.45 + s, z * 0.45, 3) - 0.5) * 2.6, wz = zz + (fbm(n2, x * 0.55 + s, z * 0.55, 3) - 0.5) * 1.5;
    const back = Math.exp(-((Math.abs(wx) / 4.5) ** 4) - (wz > 0.55 ? ((wz - 0.55) / 1.55) ** 2 : ((wz - 0.55) / 0.75) ** 2));
    const serve = 0.8 * (Math.exp(-(((wx - 1.2) / 0.95) ** 2) - (((wz + 0.35) / 0.55) ** 2)) + Math.exp(-(((wx + 1.3) / 1.05) ** 2) - (((wz + 0.3) / 0.5) ** 2)));
    const posts = 0.50 * Math.exp(-(((Math.abs(wx) - 7.5) / 0.8) ** 2) - ((z / 2.4) ** 2));
    const mid = 0.24 * Math.exp(-((wx / 2.4) ** 2) - (((Math.abs(z) - C.svc + 1.2) / 1.8) ** 2));
    const lump = (fbm(n, x * 1.5 + 9, z * 1.5, 4) - 0.5) * 0.9, base = Math.min(1, back * 0.86 + serve) + posts + mid;
    return Math.min(1, Math.max(0, o.wear * (base + lump * Math.min(1, base * 2.2)))); };
  const ck = o.corners ?? 1;
  const fW = field(M, wearAt, 256, 512), fC = field(M, (x, z) => ck * cornerAt(x, z, M));
  const fT = field(M, (x, z) => { const l = lawnAt(x, z, o); return (l.patch - 0.5) * 0.75 + (fbm(n2, x / 3.4, z / 3.4, 4) - 0.5) * 0.45 - 0.12 * Math.exp(-Math.min(M.RW - Math.abs(x), M.RL - Math.abs(z)) / 0.9); }, 256, 512);
  const fH = field(M, (x, z) => lawnAt(x, z, o).hue - 0.5), fB = field(M, (x, z) => 0.09 * (fbm(LN.band, x * 0.3, z * 0.35, 3) - 0.5) * 2);
  const T1 = noiseTile(21, 10, 6), T2 = noiseTile(22, 96, 4, 0.75), T3 = noiseTile(23, 5, 5, 0.6);

  // the lines, on their own, so their edges can be broken
  const mk = document.createElement('canvas'); mk.width = W; mk.height = H; const m = mk.getContext('2d', { willReadFrequently: true });
  m.fillStyle = '#000'; m.fillRect(0, 0, W, H); lines(m, '#0000ff'); const D = m.getImageData(0, 0, W, H).data;
  const at = (q) => (q >= 0 && q < D.length ? D[q + 2] : 0);

  const wr = new Float32Array(W), cr = new Float32Array(W), tr = new Float32Array(W), hr = new Float32Array(W), bw = new Float32Array(W);
  const img = g.createImageData(W, H), P = img.data, hgt = new Float32Array(W * H), rnd = rng(4712), sx = M.sx, W4 = W * 4;
  for (let j = 0; j < H; j++) {
    fW.row(wr, W, H, j); fC.row(cr, W, H, j); fT.row(tr, W, H, j); fH.row(hr, W, H, j); fB.row(bw, W, H, j);
    const a1 = (j & K) * N, a2 = ((j * 2 + 91) & K) * N, a3 = (((j >> 2) + 311) & K) * N, a4 = (((j * 5) >> 4) & K) * N, a5 = ((j * 3 + 201) & K) * N;
    for (let i = 0; i < W; i++) { const p = j * W + i, q = p * 4, h = rnd();
      const t1 = T1[a1 + ((i + 77) & K)], t2 = T2[a1 + (i & K)], tb = T3[a2 + ((i * 2) & K)], comb = T2[a4 + ((i * 2 + 40) & K)], fib = T2[a3 + ((i + 500) & K)], f3g = T2[a5 + ((i * 3 + 641) & K)]; // comb, fib: streaks the way it was mown
      const cn = cr[i], w = wr[i] * (1 - cn), x = (i + 0.5) / sx - M.RW + bw[i], bp = x / o.stripeW + 100.5, bf = bp - Math.floor(bp), be = Math.min(bf, 1 - bf) * o.stripeW / 0.05, band = ((Math.floor(bp) & 1) ? 1 : -1) * Math.min(1, be + (t2 - 0.5) * 0.6);
      // the grass: how dry and pale it is here, 0 to 1
      let d = 0.48 + tr[i] * 0.62 + (tb - 0.5) * 0.34 + (t1 - 0.5) * 0.30 + (t2 - 0.5) * 0.22 + (f3g - 0.5) * 0.34 + (comb - 0.5) * 0.12 + band * 0.125 * o.stripes * (1 - cn) * (1 - w) + w * 0.45 - cn * (0.5 - (t2 - 0.5) * 1.6);
      d = Math.min(1, Math.max(0, d));
      let R, G, B; if (d < 0.5) { const u = d * 2; R = DEEP[0] + (MID[0] - DEEP[0]) * u; G = DEEP[1] + (MID[1] - DEEP[1]) * u; B = DEEP[2] + (MID[2] - DEEP[2]) * u; }
      else { const u = d * 2 - 1; R = MID[0] + (PALE[0] - MID[0]) * u; G = MID[1] + (PALE[1] - MID[1]) * u; B = MID[2] + (PALE[2] - MID[2]) * u; }
      R *= 1 + 0.22 * hr[i]; B *= 1 - 0.25 * hr[i];
      // worn: every bit of ground is grass, straw or earth, and which one is up to how worn it is there
      const f3 = T2[a5 + ((i * 3 + 9) & K)], pick = (f3 - 0.5) * 0.75 + (h - 0.5) * 0.34 + (t2 - 0.5) * 0.30 + (t1 - 0.5) * 0.22 + (fib - 0.5) * 0.30;
      const dryBit = Math.max(sstep(0.16, 0.86, w + pick * 0.8), 0.5 * sstep(0.74, 0.98, tb * 0.35 + t1 * 0.25 + f3 * 0.40 + 0.10 * tr[i])), earth = 0.92 * sstep(0.50, 1.12, w + pick * 0.75), pack = Math.min(1, 1.35 * earth) * sstep(0.46, 0.68, t1 * 0.35 + tb * 0.45 + f3 * 0.20 + 0.10 * (w - 0.5));
      const st = 0.82 + 0.36 * t2; R += (STRAW[0] * st - R) * dryBit * 0.86; G += (STRAW[1] * st - G) * dryBit * 0.86; B += (STRAW[2] * st - B) * dryBit * 0.86;
      const es = 0.9 + 0.2 * h; R += ((EARTH[0] + (PACK[0] - EARTH[0]) * pack) * es - R) * earth * 0.9; G += ((EARTH[1] + (PACK[1] - EARTH[1]) * pack) * es - G) * earth * 0.9; B += ((EARTH[2] + (PACK[2] - EARTH[2]) * pack) * es - B) * earth * 0.9;
      const gk = (0.95 + 0.10 * h) * (cn > 0.05 && h < 0.05 * cn ? 1.5 : 1); R *= gk; G *= gk; B *= gk;
      let up = ((t2 - 0.5) * 3.2 + (comb - 0.5) * 0.6 + (h - 0.5) * 1.0) * (1 - 0.65 * dryBit) * (1 + 1.5 * cn) + (t1 - 0.5) * 2.0 - 2.2 * dryBit - 1.4 * earth;
      const c0 = at(q); if (c0 || at(q - 4) || at(q + 4) || at(q - W4) || at(q + W4)) { // chalk on the blades: it catches the high ones and misses the gaps
        const cov = (c0 * 2 + at(q - 4) + at(q + 4) + at(q - W4) + at(q + W4)) / 1530;
        const see = sstep(0.30, 0.72, cov + (f3g - 0.5) * 0.7 + (h - 0.5) * 0.35) * (0.94 - 0.34 * sstep(0.46, 0.80, 1 - f3g)) * (1 - 0.75 * sstep(0.35, 0.95, w * 0.8 + (t1 - 0.5) * 0.5 + (f3 - 0.5) * 0.5)) * (0.88 + 0.24 * tb);
        const s = 0.93 + 0.09 * t2; R += (lr * s - R) * see; G += (lg * s - G) * see; B += (lb * s - B) * see; }
      P[q] = R; P[q + 1] = G; P[q + 2] = B; P[q + 3] = 255; hgt[p] = up;
    } }
  g.putImageData(img, 0, 0);

  const mm = 2000 / sx, ng = ncv.getContext('2d'), nim = ng.createImageData(W, H), Q = nim.data;
  for (let j = 0; j < H; j++) { const p = j * W, u = Math.max(0, j - 1) * W, d = Math.min(H - 1, j + 1) * W;
    for (let i = 0; i < W; i++) { const dx = (hgt[p + Math.min(W - 1, i + 1)] - hgt[p + Math.max(0, i - 1)]) / mm, dy = (hgt[d + i] - hgt[u + i]) / mm, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), q = (p + i) * 4;
      Q[q] = (-dx * l * 0.5 + 0.5) * 255; Q[q + 1] = (dy * l * 0.5 + 0.5) * 255; Q[q + 2] = (l * 0.5 + 0.5) * 255; Q[q + 3] = 255; } }
  ng.putImageData(nim, 0, 0);
  return { worn: (x, z) => sstep(0.30, 0.70, fW.at(x, z)), bare: (x, z) => sstep(0.60, 0.95, fW.at(x, z)), corner: fC.at };
}
