// What piles up in the corners of the run-off, where players hardly go: shared by all three courts, so the
// same corners are the dirty ones on grass, clay and fast. Each corner is its own: how much has gathered,
// how far it reaches along each wall, how ragged its edge is. 0 clean, 1 thick.
import { vnoise, fbm } from './wear.js';

// [x side, z side, how much, reach along the back wall (m, in x), reach along the side wall (m, in z)]
export const CORNERS = [
  [-1, -1, 1.0, 2.8, 5.0], // far left: the worst, drifted a long way down the side
  [1, -1, 0.55, 4.0, 2.6], // far right: lighter, spread along the back
  [-1, 1, 0.8, 3.4, 3.8], // near left
  [1, 1, 0.4, 2.1, 2.3], // near right: the cleanest
];
const N = vnoise(6161), N2 = vnoise(6162);
export function cornerAt(x, z, M, farOnly = false) { // farOnly: just the two far corners (the clay is only ever seen looking at the far end)
  let c = 0;
  for (const [sx, sz, amt, rx, rz] of CORNERS) {
    if (farOnly && sz > 0) continue;
    const ex = M.RW - sx * x, ez = M.RL - sz * z; // metres from this corner's two walls
    if (ex > rx * 4 || ez > rz * 4) continue;
    const k = Math.exp(-((ex / rx) ** 1.3) - ((ez / rz) ** 1.3)) + 0.18 * Math.exp(-Math.min(ex / 0.35, ez / 0.35)) * Math.exp(-Math.max(ex / (rx * 2), ez / (rz * 2))); // the corner, and a thin drift along each wall from it
    c += amt * k;
  }
  if (c < 0.003) return 0;
  const rag = fbm(N, x * 0.9, z * 0.9, 4), fine = fbm(N2, x * 4, z * 4, 3); // a ragged edge, and clumps inside it
  return Math.min(1, Math.max(0, c * (0.45 + 1.1 * rag) * (0.75 + 0.5 * fine)));
}

// The fast court's corners: just the elements. A film of grime, moss where it stays damp against the walls,
// and the bits that blow in and stay: grit, leaf litter, twigs, pine needles. k: how much (0 to 2).
export function cornerFast(g, M, k) {
  if (!(k > 0)) return;
  const cw = 256, ch = 512, cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const cg = cv.getContext('2d'), img = cg.createImageData(cw, ch), nm = vnoise(6163), C = [];
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const x = (i + 0.5) / cw * 2 * M.RW - M.RW, z = (j + 0.5) / ch * 2 * M.RL - M.RL, c = cornerAt(x, z, M), q = (j * cw + i) * 4;
    C.push(c); if (c <= 0) continue;
    const wall = Math.exp(-Math.min(M.RW - Math.abs(x), M.RL - Math.abs(z)) / 0.6), moss = Math.max(0, Math.min(1, (fbm(nm, x * 1.6, z * 1.6, 4) - 0.52) / 0.12)) * Math.min(1, c * 1.6) * (0.4 + 0.6 * wall);
    const gr = [58, 52, 40], ms = [66, 84, 40], a = Math.min(0.9, k * (0.75 * c + 0.5 * moss)), m = moss / Math.max(1e-3, 0.55 * c + 0.5 * moss) * 0.5 * Math.min(1, moss * 2);
    img.data[q] = gr[0] + (ms[0] - gr[0]) * m; img.data[q + 1] = gr[1] + (ms[1] - gr[1]) * m; img.data[q + 2] = gr[2] + (ms[2] - gr[2]) * m; img.data[q + 3] = a * 255;
  }
  cg.putImageData(img, 0, 0); g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, M.Wpx, M.Hpx); g.restore();
  let s = 8123; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), { X, Z, sx } = M;
  const at = (x, z) => C[Math.min(ch - 1, Math.max(0, ((z + M.RL) / (2 * M.RL) * ch) | 0)) * cw + Math.min(cw - 1, Math.max(0, ((x + M.RW) / (2 * M.RW) * cw) | 0))];
  for (let i = 0; i < 60000 * k; i++) {
    const x = (r() * 2 - 1) * M.RW, z = (r() * 2 - 1) * M.RL, c = at(x, z); if (r() > c * c * 1.5) continue;
    const kind = r(), px = X(x), py = Z(z);
    if (kind < 0.55) { const v = 70 + r() * 70; g.fillStyle = `rgba(${v},${v * 0.96},${v * 0.9},${0.5 + 0.4 * r()})`; g.fillRect(px, py, 1 + r() * 1.5 * sx / 100, 1 + r() * 1.5 * sx / 100); } // grit
    else if (kind < 0.85) { const rr = (0.006 + r() ** 2 * 0.025) * sx, h = r(); g.fillStyle = h < 0.5 ? `rgba(${110 + r() * 40},${70 + r() * 25},${30 + r() * 15},0.8)` : `rgba(${80 + r() * 30},${70 + r() * 20},${40},0.75)`; // leaf litter: brown, rust, some grey-olive
      g.beginPath(); g.ellipse(px, py, rr, rr * (0.35 + r() * 0.4), r() * 3.14, 0, 7); g.fill(); }
    else { const len = (0.02 + r() * 0.07) * sx, a = r() * 3.14; g.strokeStyle = r() < 0.6 ? `rgba(${96 + r() * 30},${72 + r() * 20},${44},0.75)` : `rgba(${140},${110},${60},0.6)`; g.lineWidth = Math.max(1, 0.003 * sx); // twigs and needles
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); g.stroke(); }
  }
}
