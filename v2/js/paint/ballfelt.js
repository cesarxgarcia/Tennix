// The paint view's ball, close enough to read: felt made of fibres, the seam a smooth rubber
// groove set into it, the CG printed onto the felt and a touch worn where fibres poke through.
// Four equirectangular maps, laid out as three.js lays a sphere: colour, bump, roughness and the
// sheen's colour (felt glows at grazing light, rubber doesn't). Noise is read in 3D on the
// sphere, so nothing stretches at the poles.
import { seamModel } from '../ballskin.js';

const W = 2048, H = 1024;
const hash = (x, y, z) => { let h = x * 374761393 + y * 668265263 + z * 2147483647; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash(xi + i, yi + j, zi + k);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm = (x, y, z, o) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f, z * f); f *= 2.03; a *= 0.5; } return s / (1 - Math.pow(0.5, o)); };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - b < 0 && a > b) ? (a - x) / (a - b) : (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

let cache = null, LAST = null, INK = new Float32Array(W * H), FELT = [217, 239, 59]; // the per-pixel fields don't change with colour, so they are worked out once
export function fields() {
  if (cache) return cache;
  const { pts } = seamModel(), N = W * H;
  const seam = new Float32Array(N), fib = new Float32Array(N), mot = new Float32Array(N), wear = new Float32Array(N), hair = new Float32Array(N);
  const coarse = pts.filter((_, i) => i % 4 === 0);
  for (let py = 0; py < H; py++) {
    const th = (py + 0.5) / H * Math.PI, st = Math.sin(th), ct = Math.cos(th);
    for (let px = 0; px < W; px++) {
      const ph = (px + 0.5) / W * Math.PI * 2, d0 = -Math.cos(ph) * st, d1 = ct, d2 = Math.sin(ph) * st, i = py * W + px;
      // distance to the seam (radians): nearest coarse point, then the fine points around it
      let bm = -2, bj = 0; for (let j = 0; j < coarse.length; j++) { const q = coarse[j], c = q[0] * d0 + q[1] * d1 + q[2] * d2; if (c > bm) { bm = c; bj = j * 4; } }
      for (let j = bj - 4; j <= bj + 4; j++) { const q = pts[(j + pts.length) % pts.length], c = q[0] * d0 + q[1] * d1 + q[2] * d2; if (c > bm) bm = c; }
      seam[i] = Math.acos(Math.min(1, bm));
      // felt: fine fibres (about 1 mm), and a softer mottling of the nap (about 1 cm)
      const x = d0 * 30, y = d1 * 30, z = d2 * 30;
      fib[i] = 0.6 * vnoise(x * 6, y * 6, z * 6) + 0.4 * vnoise(x * 13 + 7, y * 13, z * 13);
      mot[i] = fbm(d0 * 3 + 11, d1 * 3, d2 * 3, 3);
      wear[i] = fbm(d0 * 9 + 3, d1 * 9, d2 * 9, 3);
      const hv = vnoise(x * 4 + 5, y * 4 + 3, z * 4) * 0.7 + vnoise(x * 9, y * 9 + 9, z * 9) * 0.3; hair[i] = Math.min(1, Math.max(0, (hv - 0.3) / 0.4)); // tufts about 0.3 mm across
    }
  }
  return (cache = { seam, fib, mot, wear, hair });
}

// o: { felt, ink, worn (0..1), seamW (mm) }; out: { col, bump, rough, sheen, disp, fur } canvases
export function paintFelt(out, o, m = feltMaps(o, letters(o))) { // m: maps already worked out (ballwork.js)
  for (const [k, c] of Object.entries(out)) { c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(m[k], W, H), 0, 0); }
  out.col.cgDirs = cgDirs();
}
export function cgDirs() { const { u, v } = seamModel(); return [(u + 0.5) % 1].map((uu) => { const ph = uu * Math.PI * 2, th = v * Math.PI; return [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]; }); }
export function letters(o) { // the CXG alone (his call 12-25; it was CG, at 184 px): how much ink, point by point
  const { u, v } = seamModel(), lc = document.createElement('canvas'); lc.width = W; lc.height = H;
  const lg = lc.getContext('2d'); lg.fillStyle = '#fff'; lg.font = '800 144px Geist, Inter, Helvetica, Arial, sans-serif'; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.filter = `blur(${1 + o.bleed * 2.5}px)`; // ink bleeds a touch into the felt
  const ul = (u + 0.5) % 1; // the far-side patch: the logo that shows in the close-up
  for (const x of [ul * W - W, ul * W, ul * W + W]) { lg.save(); lg.translate(x, v * H); if (o.flip) lg.rotate(Math.PI); lg.fillText('CXG', 0, 0); lg.restore(); } // one logo; turned over (flip) when the spin would bring it to the camera upside down
  return lg.getImageData(0, 0, W, H).data;
}
// the sums alone, with nothing of the page in them
export function feltMaps(o, logo) {
  const { seam, fib, mot, wear, hair } = fields(), N = W * H, R = 33.5; // ball radius, mm
  const f = rgb(o.felt), k = rgb(o.ink); FELT = f; const rub = [178, 176, 166]; // v2: cream rubber, not white: in the sun the white one burnt out to a plastic stripe
  const half = o.seamW / 2 / R, edge = 0.5 / R; // seam half-width and its soft edge, radians
  const C = new ImageData(W, H), Bm = new ImageData(W, H), Ro = new ImageData(W, H), Sh = new ImageData(W, H), Dp = new ImageData(W, H), Fu = new ImageData(W, H);
  for (let i = 0; i < N; i++) {
    const fi = fib[i], fuzz = (fi - 0.5) * 2; // -1..1
    // the felt laps a little over the seam's edge, unevenly
    const sd = seam[i] - half + fuzz * (o.lap ?? 0.25) / R, sm = 1 - Math.min(1, Math.max(0, sd / edge + 0.5)); // 1 on rubber
    const groove = 1 - Math.min(1, Math.max(0, (seam[i] - half) / (half * 0.9 + 1e-6))); // deeper toward the seam's middle
    const lum = 1 + fuzz * 0.07 + (mot[i] - 0.5) * 0.08, warm = (mot[i] - 0.5) * 0.04;
    let r = f[0] * lum * (1 + warm), g = f[1] * lum, b = f[2] * lum * (1 - warm * 2);
    // ink: printed on, a touch worn: thinner where fibres stand up, and a few rubbed patches
    // the stamp's edge is sharp but follows the fibres: ragged at their scale (about 0.2 mm), not a soft fade
    const lo0 = logo[i * 4 + 3] / 255, lo = Math.min(1, Math.max(0, (lo0 + (fi - 0.5) * 4.8 * lo0 * (1 - lo0) - 0.5) / 0.2 + 0.5)) * (0.88 + 0.12 * Math.min(1, mot[i] * 1.6)), rub2 = Math.min(1, Math.max(0, (wear[i] - (0.78 - o.worn * 0.2)) * 6));
    // ink soaked into the felt: multiplied over the felt's colour, thinner where fibres stand up
    const ia = lo * (0.93 - o.bleed * 0.2) * (1 - o.worn * (0.55 * Math.max(0, fuzz) + 0.6 * rub2)) * (1 - o.bleed * 0.45 * Math.max(0, fuzz + 0.3));
    INK[i] = ia;
    r *= 1 - ia * (1 - k[0] / 255); g *= 1 - ia * (1 - k[1] / 255); b *= 1 - ia * (1 - k[2] / 255);
    // rubber seam
    r += (rub[0] * (0.97 + fuzz * 0.01) - r) * sm; g += (rub[1] * (0.97 + fuzz * 0.01) - g) * sm; b += (rub[2] * (0.97 + fuzz * 0.01) - b) * sm;
    // a thin shadow where the felt meets the groove
    const lip = Math.exp(-Math.pow((seam[i] - half - 0.6 / R) / (0.5 / R), 2)) * (o.lip ?? 0.18);
    r *= 1 - lip; g *= 1 - lip; b *= 1 - lip;
    const j = i * 4;
    C.data[j] = Math.min(255, r); C.data[j + 1] = Math.min(255, g); C.data[j + 2] = Math.min(255, b); C.data[j + 3] = 255;
    const bump = (1 - sm) * (0.62 + fuzz * 0.3 + (mot[i] - 0.5) * 0.1) + sm * (0.3 - groove * 0.08);
    Bm.data[j] = Bm.data[j + 1] = Bm.data[j + 2] = Math.max(0, Math.min(255, bump * 255)); Bm.data[j + 3] = 255;
    const rough = (1 - sm) * (1 - ia * 0.12) + sm * 0.78; // v2: the rubber is matte
    Ro.data[j] = Ro.data[j + 1] = Ro.data[j + 2] = rough * 255; Ro.data[j + 3] = 255;
    // the surface: felt puffed up, the seam pressed in as a round-bottomed groove
    const gd = Math.max(0, 1 - seam[i] / (half + 1.2 / R)), gv = Math.sin(gd * Math.PI / 2);
    const dp = (1 - gv) * (0.9 + (mot[i] - 0.5) * 0.2);
    Dp.data[j] = Dp.data[j + 1] = Dp.data[j + 2] = dp * 255; Dp.data[j + 3] = 255;
    // fibres: how tall the nap stands here (none on the rubber, thinning toward the groove)
    const fu = (1 - sm) * Math.min(1, Math.max(0, (seam[i] - half) / (1.2 / R))) * (0.35 + 0.65 * hair[i]);
    Fu.data[j] = Fu.data[j + 2] = fu * 255; Fu.data[j + 3] = 255;
    Fu.data[j + 1] = (0.55 + 0.45 * Math.min(1, Math.max(0, (mot[i] - 0.3) * 2.4))) * (0.7 + 0.3 * fi) * (0.35 + 0.65 * Math.min(1, Math.max(0, (seam[i] - half) / (3.5 / R)))) * 255; // v2: where court dust sits in the nap: in patches about 1 cm across, thinner on the rubber
    const shn = (1 - sm) * (1 - ia * 0.7) * (0.75 + fuzz * 0.25);
    Sh.data[j] = Math.min(255, f[0] * shn * 1.05); Sh.data[j + 1] = Math.min(255, f[1] * shn * 1.05); Sh.data[j + 2] = Math.min(255, f[2] * shn); Sh.data[j + 3] = 255;
  }
  LAST = new Uint8ClampedArray(C.data);
  return { col: C.data, bump: Bm.data, rough: Ro.data, sheen: Sh.data, disp: Dp.data, fur: Fu.data };
}

// What the felt is at a point on the ball (a unit direction in the ball's own frame): how far from the
// seam (radians) and the printed colour there (sRGB 0..255), read from the last painted maps.
export function feltAt(d) {
  const th = Math.acos(Math.max(-1, Math.min(1, d[1]))), ph = (Math.atan2(d[2], -d[0]) + Math.PI * 2) % (Math.PI * 2);
  const px = Math.min(W - 1, Math.floor(ph / (Math.PI * 2) * W)), py = Math.min(H - 1, Math.floor(th / Math.PI * H)), i = py * W + px;
  return { seam: fields().seam[i], ink: INK[i], felt: FELT, rgb: LAST ? [LAST[i * 4], LAST[i * 4 + 1], LAST[i * 4 + 2]] : FELT };
}
