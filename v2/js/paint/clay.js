// The clay court (v2), painted the way real ones wear. What the photos of played-on courts agree on:
//  - scuffed, dry clay is PALER than the court; damp, packed clay is darker. The colour wanders slowly, never evenly.
//  - marks follow the play: a big pale patch behind each baseline, a fan round the net posts, slides mostly side to
//    side, hundreds of short scuffs everywhere else, thinning out to the sides.
//  - marks are dust, so their edges are ragged and streaked, and crumbs of clay lie at the end of a slide.
//  - the lines are broken: buried in places, worn through in others, ragged along both edges.
// Marks are drawn soft into a mask, then every pixel decides against noise whether the dust reached it: that is what
// gives the torn edges. Height is kept in millimetres, so the slopes the sun catches are real ones.
import { vnoise, fbm, rng } from './wear.js';
import { cornerAt } from './corners.js';

export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const rgbOf = (hex) => { const v = parseInt(hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };

// a tile of noise, N pixels square, that repeats without a seam: octaves from `f0` cells a tile up; 0..1, mean 0.5
const N = 1024;
export function noiseTile(seed, f0, oct, fall = 0.55) {
  const r = rng(seed), out = new Float32Array(N * N); let amp = 1, tot = 0;
  for (let o = 0, f = f0; o < oct && f <= N / 2; o++, f *= 2, amp *= fall) { tot += amp;
    const G = new Float32Array(f * f); for (let i = 0; i < G.length; i++) G[i] = r();
    const st = f / N;
    for (let j = 0; j < N; j++) { const y = j * st, j0 = y | 0, v0 = y - j0, v = v0 * v0 * (3 - 2 * v0), a = j0 * f, b = ((j0 + 1) % f) * f;
      for (let i = 0; i < N; i++) { const x = i * st, i0 = x | 0, u0 = x - i0, u = u0 * u0 * (3 - 2 * u0), i1 = (i0 + 1) % f;
        const p = G[a + i0] + (G[a + i1] - G[a + i0]) * u, q = G[b + i0] + (G[b + i1] - G[b + i0]) * u; out[j * N + i] += amp * (p + (q - p) * v); } } }
  let m = 0; for (let i = 0; i < out.length; i++) m += (out[i] /= tot); m /= out.length; // the spread opened up, so a threshold at 0.5 cuts it in half
  let s = 0; for (let i = 0; i < out.length; i++) s += (out[i] - m) ** 2; s = Math.sqrt(s / out.length);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, 0.5 + (out[i] - m) / s * 0.2));
  return out;
}
// a slow field over the court, worked out coarse and read back smoothly, one row at a time
function field(M, fn, w = 160, h = 320) {
  const a = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[j * w + i] = fn((i + 0.5) / w * 2 * M.RW - M.RW, (j + 0.5) / h * 2 * M.RL - M.RL);
  return (row, W, H, j) => { const fz = Math.min(h - 1.001, Math.max(0, (j + 0.5) / H * h - 0.5)), j0 = fz | 0, v = fz - j0, p = j0 * w;
    for (let i = 0; i < W; i++) { const fx = Math.min(w - 1.001, Math.max(0, (i + 0.5) / W * w - 0.5)), i0 = fx | 0, u = fx - i0, q = p + i0;
      row[i] = (a[q] * (1 - u) + a[q + 1] * u) * (1 - v) + (a[q + w] * (1 - u) + a[q + w + 1] * u) * v; } };
}

// o: { base, lines, slides, gaps, dunes, scatter, grain, marks, corners }
export function paintClay(cv, ncv, M, C, o, lines) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, { X, Z, sx } = M, L = C.half, n = vnoise(301), n2 = vnoise(302), r = rng(9090);
  const [br, bg, bb] = rgbOf(o.base);
  // the one clay, three ways: damp and packed, as it lies, and dry dust on top (ratios to the base, read off the photos)
  const DAMP = [br * 0.66, bg * 0.66, bb * 0.70], MID = [br * 0.84, bg * 0.89, bb * 0.98], DRY = [br * 0.99, bg * 1.24, bb * 1.58], [lr, lg, lb] = rgbOf(o.lines);

  // where they play: behind the baselines most, the fan round each net post, a little in mid-court
  const patch = (x, z) => { const zz = Math.abs(z) - L, wx = x + (fbm(n, x * 0.5, z * 0.5, 3) - 0.5) * 2.4, wz = zz + (fbm(n2, x * 0.6, z * 0.6 + 4, 3) - 0.5) * 1.6;
    return Math.exp(-(Math.abs(wx / 3.3) ** 3) - (((wz - 1.25) / 1.05) ** 2)); };
  const post = (x, z) => Math.exp(-(((Math.abs(x) - 6.9) / 1.1) ** 2) - ((z / 1.3) ** 2));
  const mid = (x, z) => 0.5 * Math.exp(-((x / 2.6) ** 2) - (((Math.abs(z) - C.svc + 1.6) / 2.2) ** 2)) + 0.45 * Math.exp(-((x / 4.2) ** 2) - (((Math.abs(z) - L + 1.2) / 2.2) ** 2));
  const play = (x, z) => Math.min(1, 1.0 * patch(x, z) + 0.7 * post(x, z) + 0.75 * mid(x, z) + 0.1 * Math.exp(-((x / 7) ** 4)));

  // ---- the marks, soft, into one mask: red = dust scuffed up, green = crumbs, blue = the painted lines ----
  const mk = document.createElement('canvas'); mk.width = W; mk.height = H; const m = mk.getContext('2d', { willReadFrequently: true });
  m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.globalCompositeOperation = 'lighter'; m.lineCap = 'round';
  const red = (a) => `rgb(${Math.round(255 * Math.min(1, a))},0,0)`, green = (a) => `rgb(0,${Math.round(255 * Math.min(1, a))},0)`;
  // one shoe's drag: ribs of the sole side by side, each as strong as it pressed. The outer ones touch for less of the
  // way, so it narrows at both ends; it bites where the foot lands and thins out to nothing where it lifts
  const drag = (x, z, ang, len, wd, bend, a) => { m.save(); m.translate(X(x), Z(z)); m.rotate(ang);
    const ribs = Math.max(3, Math.round(wd / 0.016)), l = len * sx, b = bend * l, bite = 0.12 + r() * 0.3;
    const gd = m.createLinearGradient(-0.04 * sx, 0, l + 0.04 * sx, 0); gd.addColorStop(0, '#000'); gd.addColorStop(bite, red(a)); gd.addColorStop(bite + (1 - bite) * 0.45, red(a * 0.72)); gd.addColorStop(1, '#000'); m.strokeStyle = gd;
    for (let k = 0; k < ribs; k++) { const e = ((k + 0.5) / ribs - 0.5) * 2, y = e * 0.5 * wd * sx, in0 = 0.30 * e * e;
      const s0 = l * (in0 + r() * 0.14), s1 = l * (1 - in0 - r() * 0.22); if (r() < 0.16) continue; // a rib that never touched
      m.globalAlpha = 0.35 + 0.65 * r(); m.lineWidth = wd / ribs * sx * (0.9 + r() * 0.8);
      m.beginPath(); m.moveTo(s0, y + b * 4 * (s0 / l) * (1 - s0 / l)); m.quadraticCurveTo(l / 2, y * (0.8 + 0.3 * r()) + 2 * b, s1, y + b * 4 * (s1 / l) * (1 - s1 / l)); m.stroke(); }
    m.restore(); };
  const crumbs = (x, z, rad, cnt, big = 1) => { for (let i = 0; i < cnt; i++) { const a = r() * 6.283, d = rad * Math.sqrt(-Math.log(1 - r() * 0.98)) * 0.6, s = (0.003 + r() ** 3 * 0.011) * big * sx;
    m.fillStyle = green(0.5 + 0.5 * r()); m.beginPath(); m.arc(X(x + Math.cos(a) * d), Z(z + Math.sin(a) * d), Math.max(0.55, s), 0, 7); m.fill(); } };
  const pick = (w) => { for (let t = 0; t < 60; t++) { const x = (r() * 2 - 1) * (M.RW - 0.3), z = (r() * 2 - 1) * (M.RL - 0.4); if (r() < w(x, z)) return [x, z]; } return [(r() * 2 - 1) * 3, (r() < 0.5 ? -1 : 1) * (L + 1)]; };
  // short scuffs: a step, a push-off, a turn. All over, thick where they play
  for (let i = 0; i < 3400 * o.slides; i++) { const [x, z] = pick((a, b) => 0.16 + 0.84 * play(a, b)), side = Math.abs(Math.abs(z) - L) < 3.2;
    const a0 = side && r() < 0.6 ? (r() - 0.5) * 1.1 : r() * 6.283, cnt = 1 + Math.floor(r() ** 1.5 * 6), fresh = r() < 0.10 ? 0.6 + 0.3 * r() : 0.20 + 0.32 * r() ** 1.3, run = r() * 6.283;
    for (let k = 0; k < cnt; k++) { const d = k * (0.10 + 0.14 * r());
      drag(x + Math.cos(run) * d + (r() - 0.5) * 0.16, z + Math.sin(run) * d + (r() - 0.5) * 0.16, a0 + (r() - 0.5) * 0.8, 0.09 + r() ** 1.6 * 0.30, 0.03 + r() * 0.055, (r() - 0.5) * 0.3, fresh * (0.6 + 0.6 * r())); } }
  // slides: long, side to side along the baseline, a slight curve; the clay they pushed lies in crumbs at the end
  for (let i = 0; i < 210 * o.slides; i++) { const [x, z] = pick((a, b) => { const zz = Math.abs(b) - L; return Math.exp(-((a / 4.2) ** 4) - (((zz - 0.7) / 1.5) ** 2)); });
    const dir = r() < 0.5 ? 0 : Math.PI, ang = dir + (r() - 0.5) * (r() < 0.8 ? 0.7 : 2.6), len = 0.4 + r() ** 1.6 * 1.5, bend = (r() - 0.5) * 0.22;
    drag(x, z, ang, len, 0.07 + r() * 0.05, bend, 0.3 + 0.6 * r());
    crumbs(x + Math.cos(ang) * len * 1.02, z + Math.sin(ang) * len * 1.02, 0.09, 26, 1.25);
    for (let k = 0; k < 5; k++) { const u = r(); crumbs(x + Math.cos(ang) * len * u - Math.sin(ang) * 0.07, z + Math.sin(ang) * len * u + Math.cos(ang) * 0.07, 0.05, 4); } }
  // loose crumbs, in drifts where feet leave them
  for (let i = 0; i < 1500 * o.dunes; i++) { const [x, z] = pick((a, b) => 0.12 + 0.88 * play(a, b)); crumbs(x, z, 0.08 + r() * 0.3, 5 + r() * 12); }
  lines(m, '#0000ff');
  const D = m.getImageData(0, 0, W, H).data;

  // ---- the ground under the marks ----
  const T1 = noiseTile(11, 8, 7), T2 = noiseTile(12, 48, 5, 0.7), T3 = noiseTile(13, 4, 4, 0.5);
  const ck = o.corners ?? 1;
  const fDry = field(M, (x, z) => 0.42 + 0.24 * (fbm(n, x / 3.2, z / 3.2, 5) - 0.5) * 2 + 0.18 * (fbm(n2, x * 0.9, z * 0.9, 3) - 0.5) * 2 + 0.30 * patch(x, z) + 0.12 * post(x, z) + 0.12 * mid(x, z)
    - 0.24 * sstep(0.50, 0.78, fbm(n2, x / 3.6 + 9, z / 4.4, 5)) - 0.22 * Math.exp(-Math.min(M.RW - Math.abs(x), M.RL - Math.abs(z)) / 0.9)); // watered unevenly; damp by the walls, where the sun and the feet don't reach
  const fCor = field(M, (x, z) => ck * cornerAt(x, z, M, true));
  const fPlay = field(M, play), fWarp = field(M, (x, z) => 0.7 * fbm(n, x * 0.25, z * 0.12, 3), 128, 256);
  const fBury = field(M, (x, z) => o.scatter * (0.36 + 0.16 * Math.min(1, patch(x, z * 0.92) + 0.8 * mid(x, z)) + 0.30 * (fbm(n2, x * 0.8 + 3, z * 0.8, 3) - 0.5) * 2)); // how deep the lines lie
  const comb = new Float32Array(4096); { const q = rng(77); for (let i = 0; i < 4096; i++) comb[i] = q() - 0.5; } // the drag net's teeth
  const dry = new Float32Array(W), cor = new Float32Array(W), ply = new Float32Array(W), wrp = new Float32Array(W), bur = new Float32Array(W);
  const img = g.createImageData(W, H), P = img.data, hgt = new Float32Array(W * H), gr = rng(4711), K = N - 1;
  for (let j = 0; j < H; j++) {
    fDry(dry, W, H, j); fCor(cor, W, H, j); fPlay(ply, W, H, j); fWarp(wrp, W, H, j); fBury(bur, W, H, j);
    const a1 = (j & K) * N, a2 = ((j * 3 + 517) & K) * N, a3 = (((j >> 1) + 211) & K) * N;
    for (let i = 0; i < W; i++) { const p = j * W + i, q = p * 4;
      const t1 = T1[a1 + ((i + 300) & K)], t2 = T2[a1 + (i & K)], tb = T1[a3 + ((i >> 1) & K)], t3 = T3[a2 + ((i * 3) & K)], h = gr();
      const xx = ((i / sx) + wrp[i]) * 26, c0 = xx | 0, cf = xx - c0, streak = (comb[c0 & 4095] * (1 - cf) + comb[(c0 + 1) & 4095] * cf); // brushed: a tooth every 4 cm
      const s0 = D[q] / 255, ragged = s0 > 0.02 ? sstep(0.05, 1.15, s0 * 0.95 + ((t2 - 0.5) * 1.5 + (t1 - 0.5) * 1.0 + (tb - 0.5) * 0.9) * Math.min(1, s0 * 2.6)) * (0.55 + 0.9 * t2) : 0, cr = D[q + 1] / 255, c = cor[i];
      let d = dry[i] + (t1 - 0.5) * 0.26 + (tb - 0.5) * 0.22 + (t2 - 0.5) * 0.14 + streak * 0.13 * (1 - ply[i]);
      d += ragged * 0.62 * (1 - 0.6 * sstep(0.45, 1, d)); // dust on dust barely shows
      const bare = o.gaps * sstep(0.70, 0.80, tb * 0.6 + t3 * 0.4 + 0.1 * ply[i]) * (1 - ragged); // the dressing gone, the hard base showing
      d -= 0.22 * bare + 0.7 * c * (0.6 + 0.8 * (t1 - 0.3)); d -= cr * 0.24;
      d = Math.min(1, Math.max(0, d));
      let R, G, B; if (d < 0.5) { const u = d * 2; R = DAMP[0] + (MID[0] - DAMP[0]) * u; G = DAMP[1] + (MID[1] - DAMP[1]) * u; B = DAMP[2] + (MID[2] - DAMP[2]) * u; }
      else { const u = d * 2 - 1; R = MID[0] + (DRY[0] - MID[0]) * u; G = MID[1] + (DRY[1] - MID[1]) * u; B = MID[2] + (DRY[2] - MID[2]) * u; }
      let gk = 1 + (h - 0.5) * 0.10 * o.grain; if (h > 0.985) gk *= 1 + 0.12 * o.grain; else if (h < 0.02) gk *= 1 - 0.2 * o.grain;
      R *= gk; G *= gk; B *= gk;
      let up = (tb - 0.5) * 2.2 + (t1 - 0.5) * 1.6 + (t2 - 0.5) * 0.9 + (h - 0.5) * 0.35 * o.grain + streak * 0.5 * (1 - ply[i]) + cr * 3.2 * o.dunes - bare * 0.8 + ragged * (t2 - 0.35) * 1.6 + c * (tb * 16 + t1 * 9);
      if (D[q + 2] > 0) { // a line: paint in the clay, buried here, worn through there
        const edge = i > 0 && i < W - 1 && j > 0 && j < H - 1 && (D[q - 2] === 0 || D[q + 6] === 0 || D[q + 2 - W * 4] === 0 || D[q + 2 + W * 4] === 0) ? 0.2 : 0;
        const k = tb * 0.38 + t1 * 0.24 + t2 * 0.38 - edge * (t2 > 0.42 ? 1 : 0.2) - ragged * 0.22, see = sstep(bur[i] - 0.03, bur[i] + 0.045, k), dirt = 0.10 + 0.30 * sstep(0.35, 0.7, 1 - t1) + 0.32 * sstep(0, 0.24, bur[i] + 0.24 - k);
        const film = see * (1 - Math.min(0.7, dirt)) + (1 - see) * 0.16; // even buried, a little of it shows through the dust
        const pt = film * (0.86 + 0.28 * t2) * (h < 0.05 ? 0.6 : 1); R += (lr * gk - R) * pt; G += (lg * gk - G) * pt; B += (lb * gk - B) * pt; up += see * 1.3;
      }
      P[q] = R; P[q + 1] = G; P[q + 2] = B; P[q + 3] = 255; hgt[p] = up;
    } }
  g.putImageData(img, 0, 0);
  // old ball marks: a dark oval pressed flat, the dry top scraped to its front edge
  for (let i = 0; i < 46 * o.marks; i++) { const [x, z] = pick((a, b) => Math.exp(-((a / 4) ** 4)) * (Math.exp(-(((Math.abs(b) - L + 2.4) / 2) ** 2)) + 0.6 * Math.exp(-(((Math.abs(b) - 5) / 1.4) ** 2))));
    const ang = Math.PI / 2 + (r() - 0.5) * 0.7, a = 0.25 + r() * 0.35, rx = 0.05 * sx, ry = 0.028 * sx;
    g.save(); g.translate(X(x), Z(z)); g.rotate(ang); g.fillStyle = `rgba(${DRY.map(Math.round)},${a})`; g.beginPath(); g.ellipse(rx * 0.35, 0, rx, ry * 1.1, 0, 0, 7); g.fill();
    g.fillStyle = `rgba(${DAMP.map(Math.round)},${a + 0.2})`; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.restore(); }

  // ---- millimetres to slopes ----
  const mm = 2000 / sx, ng = ncv.getContext('2d'), nim = ng.createImageData(W, H), Q = nim.data;
  for (let j = 0; j < H; j++) { const u = Math.max(0, j - 1) * W, d = Math.min(H - 1, j + 1) * W;
    for (let i = 0; i < W; i++) { const p = j * W, dx = (hgt[p + Math.min(W - 1, i + 1)] - hgt[p + Math.max(0, i - 1)]) / mm, dy = (hgt[d + i] - hgt[u + i]) / mm, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), q = (p + i) * 4;
      Q[q] = (-dx * l * 0.5 + 0.5) * 255; Q[q + 1] = (dy * l * 0.5 + 0.5) * 255; Q[q + 2] = (l * 0.5 + 0.5) * 255; Q[q + 3] = 255; } }
  ng.putImageData(nim, 0, 0);
  return { normal: true };
}
