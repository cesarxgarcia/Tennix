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
