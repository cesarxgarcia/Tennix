// A Head Speed MP Legend 2025, built to its published specs (Tennis Warehouse, average strung):
// 27 in / 686 mm long, 100 in² / 645 cm² head, 23 mm beam all round, 16 mains x 19 crosses,
// 4 pts head-light (that is the real frame's balance; here it only sets the look).
// Gloss black frame, black grommet strip, white overgrip with black finishing tape, black butt cap.
// Built in the wireframe racket's own frame: handle along -x, string bed centred at x = hc in the
// xy plane, beam depth along z. The contact point is the string-bed centre, as in the wireframe.
import * as THREE from 'three';

export const SPEC = {
  length: 0.686, headArea: 0.064516, beam: 0.023, mains: 16, crosses: 19,
  side: 0.0125,        // frame width in the string plane, head (mine: no source gives it)
  gauge: 0.00125,      // string 1.25 mm (common pro gauge)
  gripPerim: 0.108,    // grip size 4 1/4 in (#2), the octagon's perimeter
};

// string-bed outline: a slightly squared oval, a touch wider toward the tip (as Speed heads are)
function bedShape(a, b) {
  const m = 2.15, e = 0.05;
  return (t) => { const c = Math.cos(t), s = Math.sin(t);
    return new THREE.Vector2(a * Math.sign(c) * Math.abs(c) ** (2 / m), b * Math.sign(s) * Math.abs(s) ** (2 / m) * (1 + e * c)); };
}
function area(f, n = 720) { let A = 0; for (let i = 0; i < n; i++) { const p = f(i / n * 6.2832), q = f((i + 1) / n * 6.2832); A += p.x * q.y - q.x * p.y; } return Math.abs(A) / 2; }

// a beam cross-section: soft box, D deep (z) by W wide (in plane), with a channel on the outer face
function beamProfile(W, D, groove = 0, n = 40) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    let u = W / 2 * Math.sign(c) * Math.abs(c) ** (2 / 6), v = D / 2 * Math.sign(s) * Math.abs(s) ** (2 / 6);
    if (groove && u > 0) u -= groove * Math.exp(-((v / (D * 0.16)) ** 4)); // the grommet channel
    pts.push([u, v]);
  }
  return pts;
}
// sweep a section along a path. path: [{p: Vector3, n: in-plane side normal (Vector3)}]; prof(i) -> [[u, v], ...]
function sweep(path, prof, closed) {
  const P = [], idx = [], uv = [], rings = path.length, k = prof(0).length;
  path.forEach((q, i) => { const pr = prof(i); for (let j = 0; j < k; j++) { const [u, v] = pr[j]; P.push(q.p.x + q.n.x * u, q.p.y + q.n.y * u, q.p.z + v); uv.push(j / k, i / (rings - 1)); } });
  if (!closed) for (const i of [0, rings - 1]) { // flat caps on open ends
    const c = P.length / 3; P.push(path[i].p.x, path[i].p.y, path[i].p.z); uv.push(0.5, i ? 1 : 0);
    for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; i ? idx.push(c, a, b) : idx.push(c, b, a); }
  }
  const R = closed ? rings : rings - 1;
  for (let i = 0; i < R; i++) for (let j = 0; j < k; j++) {
    const a = i * k + j, b = i * k + (j + 1) % k, c = ((i + 1) % rings) * k + j, d = ((i + 1) % rings) * k + (j + 1) % k;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const sideNormal = (t) => new THREE.Vector3(t.y, -t.x, 0).normalize(); // right of the direction of travel, in plane

// the overgrip: white tape wound in a spiral, each wrap overlapping the last
function overgripTex() {
  const W = 256, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  const wraps = 7; // ~23 mm pitch over the wrapped length
  for (let k = -1; k <= wraps + 1; k++) for (const [off, col, lw] of [[0, 'rgba(0,0,0,0.16)', 3], [4, 'rgba(255,255,255,0.9)', 2]]) {
    g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(0, (k / wraps) * H + off); g.lineTo(W, ((k + 1) / wraps) * H + off); g.stroke();
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.035})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); } // perforation and texture
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function makeMaterials() {
  return {
    frame: new THREE.MeshPhysicalMaterial({ color: '#0b0c0e', roughness: 0.32, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }),
    grommet: new THREE.MeshStandardMaterial({ color: '#121315', roughness: 0.6 }),
    grip: new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.85, map: overgripTex() }),
    tape: new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: 0.45 }),
    strings: new THREE.MeshStandardMaterial({ color: '#e8eaec', roughness: 0.45 }),
  };
}

export function buildRacketModel(hc, M) {
  const G = new THREE.Group(), S = SPEC;
  // string bed sized so its area is the 100 in² head (width/length 0.79, as real 100s)
  const base = bedShape(1, 0.79), k = Math.sqrt(S.headArea / area(base)), bed = bedShape(k, 0.79 * k);
  const N = 240, inner = [], mid = [];
  for (let i = 0; i < N; i++) {
    const t = i / N * Math.PI * 2, p = bed(t), q = bed(t + 1e-3), tan = q.clone().sub(p).normalize();
    const out = new THREE.Vector2(tan.y, -tan.x); // outward (curve runs counter-clockwise)
    inner.push(p); mid.push({ p: new THREE.Vector3(hc + p.x + out.x * S.side / 2, p.y + out.y * S.side / 2, 0), n: new THREE.Vector3(out.x, out.y, 0), t });
  }
  // head: the hoop with its grommet channel
  G.add(new THREE.Mesh(sweep(mid, () => beamProfile(S.side, S.beam, 0.0018), true), M.frame));
  // grommet strip in the channel, round the head (the bumper across the tip is part of it)
  const strip = mid.map((q) => ({ p: q.p.clone().addScaledVector(q.n, S.side / 2 - 0.0012), n: q.n }));
  G.add(new THREE.Mesh(sweep(strip, () => beamProfile(0.0026, S.beam * 0.34, 0, 16), true), M.grommet));
  // where things sit along the handle
  const tipX = hc + k + S.side, butt = tipX - S.length, capL = 0.012, gripTop = butt + 0.185, junction = hc - k - S.side - 0.095;
  // throat and shaft: as real graphite frames are laid up, one tube. Each side leaves the hoop low,
  // curves in as a throat arm, and the two sides run down the handle pressed together as the shaft.
  const across = S.gripPerim / 8 * (1 + Math.SQRT2); // octagon across the flats for that perimeter
  const half = 0.0105; // each side's width in the shaft (21 mm shaft); mine, no source gives it
  for (const sgn of [1, -1]) {
    const t0 = Math.PI - sgn * 0.62, i0 = Math.round(((t0 + 6.2832) % 6.2832) / 6.2832 * N) % N;
    const pts = [], W = [], Gr = [];
    for (let s2 = 10; s2 >= 0; s2--) { const q = mid[(i0 + sgn * s2 + N * 2) % N]; pts.push(q.p.clone()); W.push(S.side * (1 - 0.06 * s2 / 10)); Gr.push(0.0018); } // buried in the hoop, slightly inside it so no edge shows // ride the hoop in, buried
    const P0 = pts.at(-1), dir = P0.clone().sub(pts.at(-2)).normalize();
    const P3 = new THREE.Vector3(junction, sgn * (half / 2 - 0.0002), 0), P1 = P0.clone().addScaledVector(dir, 0.055), P2 = P3.clone().add(new THREE.Vector3(0.06, 0, 0));
    const curve = new THREE.CubicBezierCurve3(P0, P1, P2, P3);
    for (let i = 1; i <= 36; i++) { pts.push(curve.getPoint(i / 36)); W.push(THREE.MathUtils.lerp(S.side, half, (i / 36) ** 1.5)); Gr.push(0.0018 * Math.max(0, 1 - i / 8)); }
    for (let i = 1; i <= 12; i++) { pts.push(new THREE.Vector3(junction - (junction - butt - 0.004) * i / 12, P3.y, 0)); W.push(half); Gr.push(0); }
    let prev = null; const path = pts.map((p, i) => { const tn = (pts[i + 1] || p).clone().sub(pts[i - 1] || p).normalize(); let n = sideNormal(tn);
      if (prev ? n.dot(prev) < 0 : n.y * sgn < 0) n.negate(); prev = n; return { p, n }; });
    G.add(new THREE.Mesh(sweep(path, (i) => beamProfile(W[i], S.beam * (i < 11 ? 1 - 0.04 * (10 - i) / 10 : 1), Gr[i]), false), M.frame));
  }
  // handle: octagon, soft corners; overgrip wound over it, finishing tape at the top, butt cap at the end
  const oct = (r, soft = 0.0016) => { // octagon with r to the flats, corners softened
    const V = []; for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2, R = r / Math.cos(Math.PI / 8); V.push(new THREE.Vector2(Math.cos(a) * R, Math.sin(a) * R)); }
    const pts = []; V.forEach((v, i) => { for (const w of [V[(i + 7) % 8], V[(i + 1) % 8]]) { const p = v.clone().add(w.clone().sub(v).normalize().multiplyScalar(soft)); pts.push([p.x, p.y]); } });
    return pts; };
  const line = (x0, x1, n = 2) => { const a = []; for (let i = 0; i <= n; i++) a.push({ p: new THREE.Vector3(x0 + (x1 - x0) * i / n, 0, 0), n: new THREE.Vector3(0, -1, 0) }); return a; };
  const r = across / 2;
  G.add(new THREE.Mesh(sweep(line(butt + capL, gripTop - 0.018, 8), () => oct(r + 0.0007), false), M.grip));
  G.add(new THREE.Mesh(sweep(line(gripTop - 0.022, gripTop + 0.012, 6), (i) => oct(THREE.MathUtils.lerp(r + 0.0011, across * 0.47, Math.max(0, (i - 3) / 3))), false), M.tape));
  const cap = sweep(line(butt, butt + capL), (i) => oct(r + (i ? 0.0014 : 0.0026)), false);
  G.add(new THREE.Mesh(cap, M.frame));
  const end = new THREE.Mesh(new THREE.CircleGeometry(r + 0.002, 8), M.frame); end.position.set(butt, 0, 0); end.rotation.y = -Math.PI / 2; end.rotation.x = Math.PI / 8; G.add(end);
  // strings: 16 mains, 19 crosses, woven (each bends over and under the other at every crossing)
  const span = (fn) => { const xs = []; for (let i = 0; i < N; i++) { const a = inner[i], b = inner[(i + 1) % N], v = fn(a, b); if (v !== null) xs.push(v); } return xs.sort((p, q) => p - q); };
  const cut = (y) => span((a, b) => ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) ? a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y) : null);
  const cutX = (x) => span((a, b) => ((a.x - x) * (b.x - x) <= 0 && a.x !== b.x) ? a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x) : null);
  const W2 = 0.79 * k, mainsY = [], crossX = [];
  for (let i = 0; i < S.mains; i++) mainsY.push((i / (S.mains - 1) - 0.5) * 2 * (W2 - 0.019));       // ~14.6 mm apart
  for (let j = 0; j < S.crosses; j++) crossX.push(-k + 0.021 + j / (S.crosses - 1) * (2 * k - 0.040)); // ~16 mm apart
  const bend = S.gauge * 0.5, rad = S.gauge / 2, into = 0.004, group = [];
  mainsY.forEach((y, i) => { const [x0, x1] = [cut(y)[0], cut(y).at(-1)], pts = [new THREE.Vector3(hc + x0 - into, y, 0)];
    crossX.forEach((x, j) => { if (x > x0 && x < x1) pts.push(new THREE.Vector3(hc + x, y, bend * ((i + j) % 2 ? 1 : -1))); });
    pts.push(new THREE.Vector3(hc + x1 + into, y, 0)); group.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 4, rad, 6, false)); });
  crossX.forEach((x, j) => { const ys = cutX(x), y0 = ys[0], y1 = ys.at(-1), pts = [new THREE.Vector3(hc + x, y0 - into, 0)];
    mainsY.forEach((y, i) => { if (y > y0 && y < y1) pts.push(new THREE.Vector3(hc + x, y, -bend * ((i + j) % 2 ? 1 : -1))); });
    pts.push(new THREE.Vector3(hc + x, y1 + into, 0)); group.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 4, rad, 6, false)); });
  for (const g of group) G.add(new THREE.Mesh(g, M.strings));
  G.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  G.userData = { tipX, butt, bedLength: 2 * k, bedWidth: 2 * W2 };
  return G;
}
