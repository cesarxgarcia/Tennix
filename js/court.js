import * as THREE from 'three';
import { COURT, netHeightAt } from './state.js';

function segs(arr, color, opacity = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
  return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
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
  g.add(segs(a, 0xe9ecef));
  const b = [], RW = W + 3.66, RL = L + 6.4;
  line(b, -RW, -RL, RW, -RL); line(b, -RW, RL, RW, RL); line(b, -RW, -RL, -RW, RL); line(b, RW, -RL, RW, RL);
  g.add(segs(b, 0x59606b, 0.8));
  const grid = new THREE.GridHelper(48, 48, 0x2a2f37, 0x1b1f25);
  grid.position.y = -0.001;
  g.add(grid);
  return g;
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
  g.add(segs(a, 0x7d8590, 0.55));
  g.add(segs(top, 0xd0d5db));
  return g;
}
