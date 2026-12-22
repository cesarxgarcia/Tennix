import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { COURT, netHeightAt } from './state.js';
import { C } from './theme.js';

// tone: a key of the theme palette; retone() recolours every material that has one
function segs(arr, tone, opacity = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  const m = new THREE.LineBasicMaterial({ color: C[tone], transparent: opacity < 1, opacity });
  m.userData.tone = tone;
  return new THREE.LineSegments(g, m);
}
// Court lines and the net draw wider than the guide lines (plain 3D lines are always 1 px).
// width in screen px; main.js sets each view's size on these before it draws.
export const WIDE = { court: 1.75, net: 1.75 };
export const wideMats = [];
function wide(arr, tone, width, opacity = 1) {
  const g = new LineSegmentsGeometry(); g.setPositions(arr);
  const m = new LineMaterial({ color: C[tone], linewidth: width, transparent: opacity < 1, opacity });
  m.userData.tone = tone; wideMats.push(m);
  return new LineSegments2(g, m);
}
export function setLineView(w, h) { for (const m of wideMats) m.resolution.set(w, h); }
export function retone(root) {
  root.traverse((o) => { const m = o.material; if (m && m.userData && m.userData.tone) m.color.set(C[m.userData.tone]); });
}
const line = (a, x1, z1, x2, z2, y = 0.002) => a.push(x1, y, z1, x2, y, z2);

export function buildCourt() {
  const g = new THREE.Group();
  const L = COURT.half, W = COURT.W / 2, Ws = COURT.Ws / 2, S = COURT.svc;
  const a = [];
  line(a, -W, -L, W, -L); line(a, -W, L, W, L);
  line(a, -W, -L, -W, L); line(a, W, -L, W, L);
  line(a, -Ws, -L, -Ws, L); line(a, Ws, -L, Ws, L);
  line(a, -Ws, -S, Ws, -S); line(a, -Ws, S, Ws, S);
  line(a, 0, -S, 0, S);
  line(a, 0, -L, 0, -L + 0.1); line(a, 0, L, 0, L - 0.1);
  g.add(wide(a, 'court', WIDE.court));
  const b = [], RW = W + 3.66, RL = L + 6.4;
  line(b, -RW, -RL, RW, -RL); line(b, -RW, RL, RW, RL); line(b, -RW, -RL, -RW, RL); line(b, RW, -RL, RW, RL);
  g.add(segs(b, 'runoff', 0.8));
  const g1 = [], g2 = [], y = -0.001; // a 48 m ground grid, 1 m cells, centre lines stronger
  for (let i = -24; i <= 24; i++) { const t = i ? g2 : g1; t.push(i, y, -24, i, y, 24, -24, y, i, 24, y, i); }
  g.add(segs(g2, 'grid2'), segs(g1, 'grid1'));
  return g;
}

// Dots at the sideline ends of the service lines and baselines, for the Side view, where
// the ground lines collapse into one. Fixed size on screen.
export function buildSideDots() {
  const W = COURT.W / 2, a = [];
  for (const z of [-COURT.half, -COURT.svc, COURT.svc, COURT.half]) a.push(W, 0.01, z);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 15, 0, Math.PI * 2); x.fill();
  const m = new THREE.PointsMaterial({ color: C.court, size: 9, sizeAttenuation: false, map: new THREE.CanvasTexture(c), transparent: true, alphaTest: 0.5, depthTest: false });
  m.userData.tone = 'court';
  const p = new THREE.Points(g, m); p.renderOrder = 5;
  return p;
}

export function buildNet() {
  const g = new THREE.Group(), P = COURT.post, N = 64, a = [], top = [];
  top.push(-P, 0, 0, -P, COURT.netPost, 0, P, 0, 0, P, COURT.netPost, 0);
  for (let i = 0; i < N; i++) {
    const x1 = -P + 2 * P * i / N, x2 = -P + 2 * P * (i + 1) / N;
    top.push(x1, netHeightAt(x1), 0, x2, netHeightAt(x2), 0);
    for (let r = 1; r < 8; r++) { const f = r / 8; a.push(x1, netHeightAt(x1) * f, 0, x2, netHeightAt(x2) * f, 0); }
  }
  for (let x = -P + 0.25; x < P; x += 0.25) a.push(x, 0, 0, x, netHeightAt(x), 0);
  top.push(0, 0, 0, 0, COURT.netCenter, 0);
  g.add(segs(a, 'netMesh', 0.55));
  g.add(wide(top, 'netTop', WIDE.net));
  return g;
}
