// Wireframe racket on a rigid arm, swung about the shoulder so its head centre passes
// through the contact point at t = 0, face square to the shot. It speeds up into
// contact and slows through the follow-through, with no jump in speed at contact.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const rad = (d) => d * Math.PI / 180;

export class Racket {
  constructor(color, armColor) {
    this.group = new THREE.Group();
    this.mat = new THREE.LineBasicMaterial({ color });
    this.armMat = new THREE.LineBasicMaterial({ color: armColor, transparent: true, opacity: 0.6 });
    this.L = -1;
  }
  build(L) {
    if (Math.abs(L - this.L) < 1e-4) return;
    this.L = L;
    this.group.clear();
    const a = [], hc = L, rx = 0.17, ry = 0.135, N = 40;
    for (let i = 0; i < N; i++) {
      const t1 = i / N * Math.PI * 2, t2 = (i + 1) / N * Math.PI * 2;
      a.push(hc + rx * Math.cos(t1), ry * Math.sin(t1), 0, hc + rx * Math.cos(t2), ry * Math.sin(t2), 0);
    }
    for (let k = -3; k <= 3; k++) {
      const y = k * ry / 4, w = rx * Math.sqrt(1 - (y / ry) ** 2);
      a.push(hc - w, y, 0, hc + w, y, 0);
      const x = k * rx / 4, h = ry * Math.sqrt(1 - (x / rx) ** 2);
      a.push(hc + x, -h, 0, hc + x, h, 0);
    }
    const tb = hc - rx - 0.11, butt = hc - 0.515;
    a.push(hc - rx * 0.92, ry * 0.4, 0, tb, 0, 0, hc - rx * 0.92, -ry * 0.4, 0, tb, 0, 0);
    a.push(tb, 0, 0, butt, 0, 0);
    a.push(butt, 0.016, 0, butt + 0.19, 0.016, 0, butt, -0.016, 0, butt + 0.19, -0.016, 0);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
    this.group.add(new THREE.LineSegments(g, this.mat));
    const arm = new THREE.BufferGeometry();
    arm.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, butt + 0.07, 0, 0], 3));
    this.group.add(new THREE.LineSegments(arm, this.armMat));
  }
  angle(r, t) {
    const s = Math.max(1e-3, -r.start), e = Math.max(1e-3, r.end);
    const a0 = r.arc * s / (s + e), a1 = r.arc * e / (s + e);
    if (t <= -s) return -a0;
    if (t < 0) { const u = (t + s) / s; return -a0 + a0 * u * u; }
    if (t < e) { const u = t / e; return a1 * (1 - (1 - u) * (1 - u)); }
    return a1;
  }
  update(S, t, sol) {
    const r = S.racket;
    this.group.visible = r.show;
    if (!r.show) return;
    const C = new V3(...S.ball.contact), P = C.clone().add(new V3(...r.shoulder));
    const X = C.clone().sub(P), L = X.length();
    X.normalize();
    this.build(L);
    const n = sol && sol.ok ? new V3(sol.ux * sol.vs, sol.vy, sol.uz * sol.vs).normalize() : new V3(0, 0, -1);
    const Z = n.clone().addScaledVector(X, -n.dot(X)).normalize();
    const Y = new V3().crossVectors(Z, X);
    const base = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    const axis = new V3(0, 1, 0).applyAxisAngle(X, rad(r.tilt)).normalize();
    const q = new THREE.Quaternion().setFromAxisAngle(axis, rad(this.angle(r, t))).multiply(base);
    this.group.position.copy(P);
    this.group.quaternion.copy(q);
  }
}
