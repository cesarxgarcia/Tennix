// The fast court, after photos of the Australian Open's: two blues close in brightness (the inside greyer,
// where shoes and balls dull it; the outside cleaner), drawn over with hundreds of thin shoe scratches.
import { rng, fbm, vnoise } from './wear.js';

// the lock's saved blues stand for "AO": here they become the ones measured in the photos; any other pick is used as it is
const AO = { '#3d86c6': '#557ba6', '#1d4e8f': '#2b6db2' };
export const courtBlue = (hex) => AO[hex.toLowerCase()] ?? hex;

const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283 * r());

// the coat before the lines: pulled across the court in thin strokes, each a hair lighter or darker
export function coatStrokes(g, M, k = 1) {
  const r = rng(6161), { X, Z, sx } = M; g.save(); g.lineCap = 'round';
  for (let i = 0; i < 2600 * k; i++) {
    const x = (r() * 2 - 1) * M.RW, z = (r() * 2 - 1) * M.RL, len = 0.8 + r() * 3.5, dz = (r() - 0.5) * 0.12, up = r() < 0.5;
    g.strokeStyle = up ? `rgba(215,232,250,${0.01 + r() * 0.022})` : `rgba(10,30,70,${0.012 + r() * 0.028})`; g.lineWidth = (0.008 + r() ** 3 * 0.03) * sx;
    g.beginPath(); g.moveTo(X(x), Z(z)); g.quadraticCurveTo(X(x + len / 2), Z(z + dz), X(x + len), Z(z + dz * 0.4)); g.stroke();
  }
  g.restore();
}

// after the lines: scratches from soles. Most are pale (the coat's sand burnished white), some deep blue or
// grey rubber; thin, gently curved, often two or three side by side; thickest where players stop and turn
export function soleScratches(g, M, C, k = 1) {
  const r = rng(909), n = vnoise(31), { X, Z, sx } = M, L = C.half; g.save(); g.lineCap = 'round';
  const zones = [[0, L + 0.5, 3.0, 1.1, 5], [0, -L - 0.5, 3.0, 1.1, 5], [0, L - 1.6, 3.2, 1.5, 3], [0, -L + 1.6, 3.2, 1.5, 3], [0, C.svc, 2.8, 2.0, 1.6], [0, -C.svc, 2.8, 2.0, 1.6], [0, 0, 5, 8, 2]];
  const tot = zones.reduce((s, q) => s + q[4], 0);
  for (let i = 0; i < 2400 * k; i++) {
    let p = r() * tot, q = zones[0]; for (const zz of zones) { p -= zz[4]; if (p <= 0) { q = zz; break; } }
    const x = q[0] + gauss(r) * q[2], z = q[1] + gauss(r) * q[3]; if (Math.abs(x) > M.RW || Math.abs(z) > M.RL || fbm(n, x * 0.7, z * 0.7, 3) < 0.36) continue;
    const kind = r(), len = (0.12 + r() ** 1.8 * 0.85) * sx, a = (r() < 0.6 ? (r() - 0.5) * 1.1 : r() * 6.283), bend = (r() - 0.5) * 0.7, sib = r() < 0.3 ? 2 + Math.floor(r() * 2) : 1;
    const col = kind < 0.5 ? '226,238,250' : kind < 0.88 ? '18,62,120' : '40,44,56', al = (0.05 + r() ** 3 * 0.22) * (kind < 0.62 ? 0.8 : 1.1);
    g.save(); g.translate(X(x), Z(z)); g.rotate(a);
    for (let s = 0; s < sib; s++) { const y = s * (0.012 + r() * 0.02) * sx, l = len * (0.6 + r() * 0.4);
      const gr = g.createLinearGradient(0, 0, l, 0); gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.15 + r() * 0.3, `rgba(${col},${al})`); gr.addColorStop(1, `rgba(${col},0)`); // the sole bites, drags, lifts
      g.strokeStyle = gr; g.lineWidth = 0.5 + r() ** 3 * 1.0; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(l / 2, y + l * bend * 0.5, l, y); g.stroke(); }
    g.restore();
  }
  g.restore();
}

// ---------- an outdoor court some years in, after photos of real ones waiting to be resurfaced ----------
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// before the lines: the coat rubbed through to the tan-grey layer beneath, grime settled in cloudy grey-green, and a few repainted patches a tone off
export function agedCoat(g, M, C, k = 1) {
  if (k <= 0) return;
  const n = vnoise(404), W = 1024, H = Math.round(W * M.RL / M.RW), L = C.half, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cg = cv.getContext('2d'), img = cg.createImageData(W, H), D = img.data, st = 8, gw = W / st + 2, gh = Math.ceil(H / st) + 2, bareM = new Float32Array(gw * gh), dirtM = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { // where, in the large
    const x = (i * st / W * 2 - 1) * M.RW, z = (j * st / H * 2 - 1) * M.RL, az = Math.abs(z), q = j * gw + i;
    const feet = Math.exp(-((x / 3.2) ** 2) - (((az - L - 0.35) / 0.9) ** 2)) + 0.55 * Math.exp(-((x / 2.6) ** 2) - (((az - C.svc - 0.4) / 1.3) ** 2)); // where players stand
    const edge = Math.exp(-Math.min(M.RW - Math.abs(x), M.RL - az) / 1.1);
    bareM[q] = 0.62 * feet + 0.45 * edge + 0.55 * step(0.56, 0.78, fbm(n, x / 2.6 + 9, z / 3.4, 3));
    dirtM[q] = step(0.42, 0.72, fbm(n, x / 3.8 - 4, z / 3.1 + 7, 4)) * 0.8 + 0.5 * edge;
  }
  for (let j = 0; j < H; j++) { const v = j / st, j0 = v | 0, fv = v - j0;
    for (let i = 0; i < W; i++) {
      const u = i / st, i0 = u | 0, fu = u - i0, q = j0 * gw + i0, bl = (A) => (A[q] * (1 - fu) + A[q + 1] * fu) * (1 - fv) + (A[q + gw] * (1 - fu) + A[q + gw + 1] * fu) * fv;
      const b = bl(bareM), d = bl(dirtM); if (b < 0.06 && d < 0.04) continue;
      const x = (i / W * 2 - 1) * M.RW, z = (j / H * 2 - 1) * M.RL, f = fbm(n, x * 2.2, z * 4.5, 4), s = n(x * 19, z * 34); // ragged, a little longer along the strokes the coat went on in
      const den = step(0.50, 1.02, b * 0.68 + f * 0.62), pit = 0.5 * s + 0.5 * n(x * 41 + 7, z * 47); // it goes grain by grain, the high sand first: a thinning, never an outlined patch
      const bare = (step(0.80 - 0.62 * den, 1.12 - 0.62 * den, pit) * 0.40 + 0.14) * den * Math.min(1.3, k), grime = d * (0.25 + 0.75 * f) * (0.75 + 0.5 * s) * 0.44 * Math.min(1.6, k);
      const a = bare + grime * (1 - bare); if (a < 0.004) continue; const w = bare / a, p = (j * W + i) * 4;
      D[p] = 168 * w + 50 * (1 - w); D[p + 1] = 164 * w + 68 * (1 - w); D[p + 2] = 150 * w + 78 * (1 - w); D[p + 3] = a * 255;
    } }
  cg.putImageData(img, 0, 0);
  // repairs: brushed on in one go, straight-ish sides, a paler lilac blue
  const { X, Z, sx } = M;
  for (const [x, z, w, h, a] of [[-2.7, -8.3, 0.9, 0.45, 0.2], [3.2, 7.4, 1.1, 0.5, -0.15], [1.5, -3.1, 0.6, 0.8, 0.1], [-6.6, -5.2, 0.7, 1.0, 0.1], [-1.9, 4.0, 0.7, 0.4, 0.3], [6.9, 9.6, 0.8, 0.6, 0]]) {
    g.save(); g.translate(X(x), Z(z)); g.rotate(a); g.fillStyle = `rgba(136,156,200,${0.042 * Math.min(1.4, k)})`;
    for (let c = 0; c < 6; c++) { g.beginPath(); for (let i = 0; i < 40; i++) { const t = i / 40 * 6.283, q = Math.pow(Math.abs(Math.cos(t)) ** 4 + Math.abs(Math.sin(t)) ** 4, -0.25) * (0.24 + 0.50 * n(i < 20 ? i * 0.55 + x * 9 : (40 - i) * 0.55 + x * 9, c * 0.6 + z * 9)); g.lineTo(Math.cos(t) * q * w * sx, Math.sin(t) * q * h * sx); } g.closePath(); g.fill(); } // coats that don't quite cover each other
    g.restore();
  }
  g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, M.Wpx, M.Hpx); g.restore();
}

// after the lines: long cracks that wander for metres, straight through the line paint; damp and dirt darken the coat beside them, and stretches were filled with a pale compound
export function longCracks(g, M, k = 1) {
  const r = rng(2718), { X, Z, sx } = M; g.save(); g.lineCap = g.lineJoin = 'round';
  const walk = (x, z, a, len) => { const P = [[x, z]]; let c = a; for (let d = 0; d < len;) { const s = 0.015 + r() ** 2 * 0.09, b = c + (r() - 0.5) * 1.7; c += (r() - 0.5) * 0.22 + (a - c) * 0.06; /* asphalt breaks round its stones: short sharp turns on a nearly straight way */ x += Math.cos(b) * s; z += Math.sin(b) * s; d += s; P.push([x, z]); } return P; };
  const path = (P, i0, i1) => { g.beginPath(); g.moveTo(X(P[i0][0]), Z(P[i0][1])); for (let i = i0 + 1; i <= i1; i++) g.lineTo(X(P[i][0]), Z(P[i][1])); g.stroke(); };
  const draw = (P, w) => { const n = P.length - 1;
    for (const [lw, a] of [[0.26, 0.02], [0.12, 0.03], [0.04, 0.06]]) { g.strokeStyle = `rgba(28,44,72,${a})`; g.lineWidth = lw * sx; path(P, 0, n); }
    for (let i = 0; i < n;) { const e = Math.min(n, i + 3 + Math.floor(r() * 9)), t = (i + e) / 2 / n, thin = Math.min(1, t * 6, (1 - t) * 4); // darker, wider, thinner, on and off
      const fill = fbm(FN, i * 0.03 + w * 50, 3.3, 2) > 0.60; g.strokeStyle = fill ? `rgba(196,200,198,${0.55 * thin})` : `rgba(26,26,30,${(0.45 + r() * 0.4) * thin})`; g.lineWidth = Math.max(0.6, w * sx * (0.5 + r() * 0.9) * (fill ? 1.4 : 1)); path(P, i, e); i = e; } };
  const FN = vnoise(88), runs = [[-7.6, -9.3, 0.42, 7.5], [2.2, -18.0, 1.75, 5.2], [8.9, 6.1, 2.75, 8.5], [-3.4, 17.9, -1.3, 4.6], [4.6, -2.4, 0.9, 3.0]];
  for (const [x, z, a, len] of runs.slice(0, Math.round(runs.length * Math.min(1, k)))) { const P = walk(x, z, a, len); draw(P, 0.006);
    for (let b = 0; b < 2; b++) { const p = P[Math.floor((0.25 + r() * 0.5) * P.length)]; draw(walk(p[0], p[1], a + (r() < 0.5 ? 1 : -1) * (0.7 + r() * 0.6), 0.3 + r() * 0.9), 0.0035); } }
  g.restore();
}

// line paint pitted down to the dark coat in stretches, and rubber dragged off soles behind the baselines
export function pitsAndRubber(g, M, C, chips = 1, scuffs = 1) {
  const r = rng(3141), n = vnoise(63), { X, Z, sx } = M, L = C.half;
  for (const Ln of M.lines) { const len = Math.hypot(Ln[2] - Ln[0], Ln[3] - Ln[1]), tx = (Ln[2] - Ln[0]) / len, tz = (Ln[3] - Ln[1]) / len;
    for (let i = 0; i < len * 90 * chips; i++) { const d = r() * len, x = Ln[0] + tx * d, z = Ln[1] + tz * d, m = step(0.50, 0.68, fbm(n, x * 0.8, z * 0.8, 3)); if (r() > m * 0.8 + 0.03) continue;
      const o = (0.04 + r() * 0.92) * Ln[4], s = (0.0025 + r() ** 3 * 0.009) * sx; g.fillStyle = `rgba(74,96,122,${0.35 + r() * 0.45})`; g.beginPath(); g.ellipse(X(x - tz * o), Z(z + tx * o), s, s * (0.5 + r() * 0.6), r() * 3, 0, 7); g.fill(); } }
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < 420 * scuffs; i++) { const side = r() < 0.5 ? 1 : -1, x = gauss(r) * 2.9, z = side * (L + 0.75 + gauss(r) * 0.75), len = (0.06 + r() ** 2 * 0.34) * sx, a = (r() - 0.5) * 0.9, w = (0.012 + r() ** 2 * 0.035) * sx, al = 0.03 + r() ** 2 * 0.10;
    if (fbm(n, x * 0.9 + 5, z * 0.9, 3) < 0.45) continue; g.save(); g.translate(X(x), Z(z)); g.rotate(a);
    for (let s = 0; s < 4; s++) { g.strokeStyle = `rgba(24,34,52,${al})`; g.lineWidth = w * (0.25 + r() * 0.3); const y = (r() - 0.5) * w, o = r() * len * 0.25; g.beginPath(); g.moveTo(o, y); g.quadraticCurveTo(len / 2, y + len * 0.06, len * (0.7 + r() * 0.3), y); g.stroke(); }
    g.restore(); }
  g.restore();
}
