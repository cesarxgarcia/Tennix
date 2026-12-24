// A Head Speed MP Legend 2025, built to its published specs (Tennis Warehouse, average strung):
// 27 in / 686 mm long, 100 in² / 645 cm² head, 23 mm beam all round, 16 mains x 19 crosses,
// 4 pts head-light (that is the real frame's balance; here it only sets the look).
// Gloss black frame, black grommet strip, white overgrip with black finishing tape, black butt cap.
// Built in the wireframe racket's own frame: handle along -x, string bed centred at x = hc in the
// xy plane, beam depth along z. The contact point is the string-bed centre, as in the wireframe.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// v2, 12-23: the racket is a model made in Blender (v2/racket/racket.glb), in this same frame with the bed's centre at its
// origin. Every size is read off photos of the real racket, a Wilson RF 01 Pro (see v2/racket/CREDITS.md): the outline of
// the head, throat, shaft, handle and butt cap, all 35 strings, the handle's depth and corners. The head is one smooth
// surface. Its materials are named as the ones below, so the settings colour it as before (its cap takes
// the frame's). Each mesh keeps its part's name in userData.part. If the file can't be read, the code-built racket stands in.
// 12-24: the grommets are back, as a second file on the same frame (v2/racket/grommets.glb): a bumper over the tip, a strip down each side,
// a barrel at every string hole, and the string running outside the frame from hole to hole. Both files are fetched together.
let MODEL = null, GROM = null;
let MBOX = null; const BED = { length: 0.3226, width: 0.2469 }; // the bed inside the frame, as measured
const fetchModel = (n) => new GLTFLoader().loadAsync(new URL('../../racket/' + n, import.meta.url).href).then((g) => g.scene, (e) => { console.warn('racket ' + n + ': ' + e.message); return null; });
[MODEL, GROM] = await Promise.all([fetchModel('racket.glb'), fetchModel('grommets.glb')]); if (MODEL) MBOX = new THREE.Box3().setFromObject(MODEL); // the ends are the frame's own, without the bumper

export const SPEC = {
  length: 0.686, headArea: 0.064516, beam: 0.023, mains: 16, crosses: 19,
  side: 0.0125,        // frame width in the string plane, head (mine: no source gives it)
  gauge: 0.00125,      // string 1.25 mm (common pro gauge)
  gripPerim: 0.108,    // grip size 4 1/4 in (#2), the octagon's perimeter
};

// (unused now: the bed is the traced ellipse) string-bed outline: a slightly squared oval, a touch wider toward the tip (as Speed heads are)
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
    frame: new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, color: '#0b0c0e', roughness: 0.32, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }),
    grommet: new THREE.MeshStandardMaterial({ color: '#121315', roughness: 0.6 }),
    grip: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#f4f4f2', roughness: 0.85, map: overgripTex() }),
    tape: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: '#0d0e10', roughness: 0.45 }),
    strings: new THREE.MeshStandardMaterial({ color: '#e8eaec', roughness: 0.45 }),
  };
}

// Measured off Head's own front photo of the Speed MP Legend 2025 (scale set by its 686 mm length;
// the traced string bed comes out at 101 in², the spec's 100 in²). Distances in metres from the tip (d),
// and out from the centre line (y), for one side; the other side is its mirror.
const TRACE = {
  bedA: 0.1225, bedB: 0.1695, bedC: 0.1815,   // string bed: a true ellipse, half width, half length, centre from the tip
  side: 0.009, tip: 0.012,                    // frame width face-on: 9 mm down the sides, 12 mm at the tip (bumper)
  leave: 0.312,                               // where the arms leave the head
  arm: [[0.336, 0.0665, 0.0105], [0.356, 0.053, 0.010], [0.367, 0.0469, 0.0102], [0.400, 0.0302, 0.0108],
        [0.433, 0.0166, 0.0115], [0.460, 0.0098, 0.012], [0.472, 0.0071, 0.0142]], // [d, centre y, width]
  bridgeW: 0.009, bridgeEnd: 0.066,         // bridge: the bed ellipse's own bottom, 9 mm thick, run into the arms
  grip: 0.495,                                // grip starts this far from the tip
};

export function buildRacketModel(hc, M) {
  const G = new THREE.Group(), S = SPEC, T = TRACE;
  const k = Math.sqrt(S.headArea / (Math.PI * T.bedA * T.bedB)); // trim the traced bed to exactly 100 in²
  const A = T.bedA * k, B = T.bedB * k, tipX = hc + T.bedC * k, butt = tipX - S.length, gripTop = tipX - T.grip;
  if (MODEL) {
    const m = MODEL.clone(true); m.position.x = hc; G.add(m);
    if (GROM) { const g = GROM.clone(true); g.position.x = hc; G.add(g); }
    if (M.grip.map) { M.grip.map = null; M.grip.needsUpdate = true; } // the wraps are shape now, not a picture
    G.traverse((o) => { if (o.isMesh) { o.userData.part = o.userData.part || o.material.name; o.material = M[o.userData.part] || M.frame; o.castShadow = true; } });
    G.userData = { tipX: hc + MBOX.max.x, butt: hc + MBOX.min.x, bedLength: BED.length, bedWidth: BED.width }; // the model's own ends: the hand is placed from its butt
    return G;
  }
  const X = (d) => tipX - d; // distance from the tip -> x
  // one side of the frame tube, tip to butt: around the head (offset from the bed ellipse by half the frame),
  // then down the traced arm into the shaft
  const half = []; // {x, y, w, g}
  for (let i = 0; i <= 120; i++) {
    const th = i / 120 * Math.PI * 0.9, ex = -B * Math.cos(th), ey = A * Math.sin(th); // ex along the length (toward the tip negative)
    const nx = -ex / (B * B), ny = ey / (A * A), nl = Math.hypot(nx, ny); // outward normal (in d, y)
    const w = T.side + (T.tip - T.side) * Math.cos(Math.min(th, Math.PI / 2)) ** 8;
    const d = T.bedC * k + ex - nx / nl * w / 2 * 1, y = ey + ny / nl * w / 2;
    if (d > T.leave) break;
    half.push({ d, y, w, g: 0.0016 });
  }
  for (const [d, y, w] of T.arm) half.push({ d, y, w, g: 0.0016 * Math.max(0, 1 - (d - T.leave) / 0.03) });
  for (let i = 1; i <= 6; i++) half.push({ d: 0.472 + (S.length - 0.004 - 0.472) * i / 6, y: 0.0071, w: 0.0142, g: 0 });
  // both sides as one tube: butt, up one side, round the tip, down the other
  const pts = [...half.slice().reverse().map((q) => ({ ...q, y: -q.y })), ...half.slice(1)];
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(X(q.d), q.y, 0)), false, 'centripetal');
  const n = 600, path = [], Wd = [], Gd = [];
  // widths follow the nearest traced point by arc length
  const lens = [0]; for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].d - pts[i - 1].d, pts[i].y - pts[i - 1].y));
  const at = (u, key) => { const L = u * lens.at(-1); let i = 1; while (i < lens.length - 1 && lens[i] < L) i++; const f = (L - lens[i - 1]) / (lens[i] - lens[i - 1] || 1); return pts[i - 1][key] + (pts[i][key] - pts[i - 1][key]) * f; };
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = curve.getPointAt(u), tn = curve.getTangentAt(u);
    let nn = sideNormal(tn); if (prev ? nn.dot(prev) < 0 : nn.y > 0) nn.negate(); prev = nn; // first point is on the -y side: outward is -y
    path.push({ p, n: nn }); Wd.push(at(u, 'w')); Gd.push(at(u, 'g'));
  }
  G.add(new THREE.Mesh(sweep(path, (i) => beamProfile(Wd[i], S.beam, Gd[i]), false), M.frame));
  // grommet strip in the channel round the head
  const strip = []; path.forEach((q, i) => { if (Gd[i] > 0.0012) strip.push({ p: q.p.clone().addScaledVector(q.n, Wd[i] / 2 - 0.0011), n: q.n }); });
  G.add(new THREE.Mesh(sweep(strip, () => beamProfile(0.0024, S.beam * 0.34, 0, 16), false), M.grommet));
  // bridge: the bottom of the bed ellipse itself, 9 mm thick (as traced), running on into the arms
  {
    const bp = [], bw = [], E = T.bridgeEnd * k;
    for (let i = 0; i <= 60; i++) {
      const y = -E + 2 * E * i / 60, d = T.bedC * k + B * Math.sqrt(Math.max(0, 1 - (y / A) ** 2)) + 0.0045; // centred 4.5 mm below the bed edge, as traced
      const dd = -(B / A) * (y / A) / Math.sqrt(Math.max(1e-4, 1 - (y / A) ** 2)); // slope of d along y
      const nn = new THREE.Vector3(-1, -dd, 0).normalize(); // in plane, toward the handle (-x)... perpendicular to the curve
      const tn = new THREE.Vector3(-dd, 1, 0).normalize(); nn.copy(sideNormal(tn)); if (nn.x > 0) nn.negate();
      bp.push({ p: new THREE.Vector3(X(d), y, 0), n: nn });
      bw.push(T.bridgeW + 0.003 * Math.max(0, (Math.abs(y) - 0.045 * k) / (E - 0.045 * k)));
    }
    const tap = (i) => 1 - 0.45 * Math.max(0, 1 - Math.min(i, 60 - i) / 8) ** 2; // ends taper into the arms
    G.add(new THREE.Mesh(sweep(bp, (i) => beamProfile(bw[i] * tap(i), S.beam * 0.94 * tap(i)), false), M.frame));
  }
  // handle: octagon, soft corners; overgrip wound over it, finishing tape at the top, butt cap at the end
  const across = S.gripPerim / 8 * (1 + Math.SQRT2), r = across / 2;
  const oct = (r, soft = 0.0016) => {
    const V = []; for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2, R = r / Math.cos(Math.PI / 8); V.push(new THREE.Vector2(Math.cos(a) * R, Math.sin(a) * R)); }
    const out = []; V.forEach((v, i) => { for (const w of [V[(i + 7) % 8], V[(i + 1) % 8]]) { const q = v.clone().add(w.clone().sub(v).normalize().multiplyScalar(soft)); out.push([q.x, q.y]); } });
    return out; };
  const line = (x0, x1, m = 2) => { const a = []; for (let i = 0; i <= m; i++) a.push({ p: new THREE.Vector3(x0 + (x1 - x0) * i / m, 0, 0), n: new THREE.Vector3(0, -1, 0) }); return a; };
  const capL = 0.012;
  G.add(new THREE.Mesh(sweep(line(butt + capL, gripTop - 0.016, 8), () => oct(r + 0.0007), false), M.grip));
  G.add(new THREE.Mesh(sweep(line(gripTop - 0.02, gripTop + 0.008, 6), (i) => oct(THREE.MathUtils.lerp(r + 0.0011, 0.0148, Math.max(0, (i - 3) / 3))), false), M.tape));
  G.add(new THREE.Mesh(sweep(line(butt, butt + capL), (i) => oct(r + (i ? 0.0014 : 0.0026)), false), M.frame));
  // strings: 16 mains, 19 crosses across the elliptical bed, woven over and under at every crossing
  const mainsY = [], crossX = [];
  for (let i = 0; i < S.mains; i++) mainsY.push((i / (S.mains - 1) - 0.5) * 2 * (A - 0.013));
  for (let j = 0; j < S.crosses; j++) crossX.push(-B + 0.017 + j / (S.crosses - 1) * (2 * B - 0.038)); // from tip side to throat side
  const hc0 = tipX - T.bedC * k, bend = S.gauge * 0.5, rad = S.gauge / 2, into = 0.004, tubes = [];
  mainsY.forEach((y, i) => { const h = B * Math.sqrt(1 - (y / A) ** 2), pts = [new THREE.Vector3(hc0 - h - into, y, 0)];
    crossX.forEach((x, j) => { if (Math.abs(x) < h) pts.push(new THREE.Vector3(hc0 - x, y, bend * ((i + j) % 2 ? 1 : -1))); });
    pts.push(new THREE.Vector3(hc0 + h + into, y, 0)); pts.sort((a, b) => a.x - b.x);
    tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 4, rad, 6, false)); });
  crossX.forEach((x, j) => { const h = A * Math.sqrt(1 - (x / B) ** 2), pts = [new THREE.Vector3(hc0 - x, -h - into, 0)];
    mainsY.forEach((y, i) => { if (Math.abs(y) < h) pts.push(new THREE.Vector3(hc0 - x, y, -bend * ((i + j) % 2 ? 1 : -1))); });
    pts.push(new THREE.Vector3(hc0 - x, h + into, 0));
    tubes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 4, rad, 6, false)); });
  for (const g of tubes) G.add(new THREE.Mesh(g, M.strings));
  G.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  G.userData = { tipX, butt, bedLength: 2 * B, bedWidth: 2 * A };
  return G;
}
