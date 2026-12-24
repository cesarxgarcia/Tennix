// Tennix · v2 · what stands around the court: the umpire's chair at the net, a bench each side of it with a bag,
// its player's racket leaning on it (head on the ground, grip on the seat) and a tube of balls, and people walking past outside the fence.
// All of it is built here from tubes, slats and rounded boxes, joined into a few meshes, so it costs a handful of draws.
// Sizes are real ones: a 1.85 m umpire's seat, a 1.8 m bench with its seat at 0.45 m, a 76 cm racket bag, a 4-ball tube.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildRacketModel, makeMaterials } from './racket.js';
import { NEW, kit } from './court3.js';
let KIT = null; // the rebuilt chair, bench and bag, once their file is in
const fromKit = (thing, mats) => KIT[thing].map(([m, g]) => { const o = new THREE.Mesh(g.clone(), mats[m]); o.castShadow = o.receiveShadow = true; return o; });

const V = (x, y, z) => new THREE.Vector3(x, y, z);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const flat = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; };
// a straight tube from a to b
function rod(a, b, r, seg = 10) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return flat(g); }
// one tube bent through the points (its corners rounded, as bent steel is)
function bent(pts, r, seg = 10) { const c = new THREE.CurvePath(); const R = 0.06;
  const P = pts.map((p) => p.clone()); let prev = P[0];
  for (let i = 1; i < P.length - 1; i++) { const a = P[i].clone().sub(P[i - 1]), b = P[i + 1].clone().sub(P[i]), k = Math.min(R, a.length() / 2.2, b.length() / 2.2);
    const p0 = P[i].clone().addScaledVector(a.normalize(), -k), p1 = P[i].clone().addScaledVector(b.normalize(), k);
    c.add(new THREE.LineCurve3(prev, p0)); c.add(new THREE.QuadraticBezierCurve3(p0, P[i], p1)); prev = p1; }
  c.add(new THREE.LineCurve3(prev, P[P.length - 1]));
  return flat(new THREE.TubeGeometry(c, pts.length * 14, r, seg, false)); }
function box(w, h, d, x, y, z, r = 0.006, rx = 0, rz = 0) { const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); return flat(g); }
function cyl(r, h, x, y, z, seg = 16, r2 = r) { const g = new THREE.CylinderGeometry(r2, r, h, seg); g.translate(x, y, z); return flat(g); }
const join = (list, mat, shadow = true) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = shadow; m.receiveShadow = true; return m; };

// wood for the slats: long streaks of grain, a little weathered
function woodTex() { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const g = cv.getContext('2d'), r = rng(11);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 260; i++) { const y = r() * 64, w = 60 + r() * 400, x = r() * 512 - 100; g.fillStyle = `rgba(${r() < 0.6 ? '60,35,15' : '255,240,220'},${0.03 + r() * 0.07})`; g.fillRect(x, y, w, 0.6 + r() * 1.6); }
  for (let i = 0; i < 5; i++) { const x = r() * 512, y = r() * 64; g.strokeStyle = 'rgba(50,28,12,0.25)'; g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); g.ellipse(x, y, 6 * k, 1.6 * k, 0, 0, 7); g.stroke(); } } // a knot or two
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
// a woven cloth for the bags
function clothTex() { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), r = rng(5);
  g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) { const v = 128 + ((x + y) % 4 ? 14 : -14) + (r() - 0.5) * 22; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 2, 2); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); return t; }

// the umpire's chair: a tall frame of bent tube, steps up the front, a seat with arms and a writing tray; it faces +x
function chair(M) {
  const tube = [], step = [], seat = [], foot = [];
  const H = 1.85, bx = 0.52, bz = 0.42, tx = 0.24, tz = 0.25, r = 0.019; // seat height; half base (front-back, side-side); half top
  for (const sz of [-1, 1]) {
    const fb = V(bx, 0.03, sz * bz), ft = V(tx, H, sz * tz), bb = V(-bx, 0.03, sz * bz), bt = V(-tx, H, sz * tz);
    tube.push(rod(fb, ft, r), bent([bb, bt, V(-tx - 0.06, H + 0.62, sz * tz)], r)); // front leg; the back leg bends at the seat and carries on up as the backrest post
    tube.push(rod(fb.clone().lerp(ft, 0.3), bb.clone().lerp(bt, 0.3), r * 0.8), rod(fb.clone().lerp(ft, 0.3), bb.clone().lerp(bt, 0.78), r * 0.7)); // side rail and brace
    tube.push(bent([V(-tx - 0.02, H + 0.25, sz * tz), V(-tx, H + 0.25, sz * (tz + 0.04)), V(tx + 0.05, H + 0.25, sz * (tz + 0.04)), V(tx + 0.05, H, sz * tz)], r * 0.8)); // arm
    for (const p of [fb, bb]) foot.push(cyl(0.025, 0.035, p.x, 0.0175, p.z, 12));
  }
  tube.push(rod(V(-bx, 0.03, -bz).lerp(V(-tx, H, -tz), 0.3), V(-bx, 0.03, bz).lerp(V(-tx, H, tz), 0.3), r * 0.8), rod(V(-tx, H, -tz), V(-tx, H, tz), r * 0.8), rod(V(tx, H, -tz), V(tx, H, tz), r * 0.8)); // back rail, seat rails
  for (let i = 1; i <= 5; i++) { const k = i * 0.3 / H, a = V(bx, 0.03, -bz).lerp(V(tx, H, -tz), k), b = V(bx, 0.03, bz).lerp(V(tx, H, tz), k); // steps up the front, 30 cm apart; the top one is the footrest
    step.push(box(0.085, 0.022, b.z - a.z + 0.02, a.x, a.y, 0, 0.005)); }
  seat.push(box(0.46, 0.035, 0.50, 0.0, H + 0.02, 0, 0.015), box(0.03, 0.34, 0.48, -tx - 0.01, H + 0.42, 0, 0.012, 0, 0.09)); // seat and back
  seat.push(box(0.24, 0.018, 0.30, tx - 0.02, H + 0.275, tz + 0.17, 0.006)); // writing tray on the right arm
  return [join(tube, M.frame), join(step, M.alu), join(seat, M.shell), join(foot, M.rubber, false)];
}

// a club bench: slats of wood on two bent-tube frames; it faces +x, its length runs along z
function bench(M, L, seed) {
  const tube = [], wood = [], foot = [], r = rng(seed), rr = 0.017;
  for (const z of [-L / 2 + 0.18, L / 2 - 0.18]) {
    tube.push(bent([V(0.2, 0.02, z), V(0.2, 0.42, z), V(-0.2, 0.42, z), V(-0.27, 0.88, z)], rr), rod(V(-0.22, 0.02, z), V(-0.2, 0.42, z), rr), rod(V(0.2, 0.18, z), V(-0.215, 0.18, z), rr * 0.75));
    for (const x of [0.2, -0.22]) foot.push(cyl(0.022, 0.03, x, 0.015, z, 12));
  }
  tube.push(rod(V(-0.215, 0.18, -L / 2 + 0.18), V(-0.215, 0.18, L / 2 - 0.18), rr * 0.75));
  const slat = (w, x, y, tilt) => { const g = box(w, 0.022, L, 0, 0, 0, 0.005); const c = 0.86 + r() * 0.2, col = new Float32Array(g.attributes.position.count * 3).fill(c); // each slat its own shade
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.rotateZ(tilt); g.translate(x, y, (r() - 0.5) * 0.004); return g; };
  for (let i = 0; i < 4; i++) wood.push(slat(0.092, 0.17 - i * 0.104, 0.444, 0));
  for (let i = 0; i < 2; i++) wood.push(slat(0.092, -0.205 - i * 0.019, 0.64 + i * 0.125, Math.PI / 2 + 0.15)); // the back, leaning with its posts
  const w = new THREE.Mesh(mergeGeometries(wood), M.wood); w.castShadow = w.receiveShadow = true;
  return [join(tube, M.frame), w, join(foot, M.rubber, false)];
}

// a racket bag lying along z: a rounded body, a panel on its face, a zip down its back, two handles
function bag(M, body, trim) {
  const g = new THREE.Group(), b = new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.30, 0.76, 6, 0.1), new THREE.MeshStandardMaterial({ color: body, roughness: 0.9, bumpMap: M.cloth, bumpScale: 0.6 }));
  { const p = b.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / 0.38, y = p.getY(i); p.setX(i, p.getX(i) * (1 - 0.12 * z * z) * (1 - 0.25 * Math.max(0, y) / 0.15)); p.setY(i, y * (1 - 0.1 * z * z)); } b.geometry.computeVertexNormals(); } // narrower at the ends and toward the top, as a full bag sits
  b.castShadow = b.receiveShadow = true; b.position.y = 0.15; g.add(b);
  const tm = new THREE.MeshStandardMaterial({ color: trim, roughness: 0.75 }), dk = new THREE.MeshStandardMaterial({ color: '#0e0f12', roughness: 0.6 });
  g.add(join([box(0.012, 0.13, 0.42, 0.134, 0.135, 0, 0.005)], tm, false));
  g.add(join([box(0.01, 0.006, 0.66, 0.0, 0.302, 0, 0.002)], dk, false));
  for (const x of [-0.05, 0.05]) { const h = new THREE.TorusGeometry(0.085, 0.009, 6, 16, Math.PI); h.rotateY(Math.PI / 2); h.rotateZ(-x * 9); h.translate(x * 1.6, 0.27, 0); g.add(join([flat(h)], dk)); }
  return g;
}

// a clear tube of four balls with a pull-off lid
function tube(M) {
  const g = new THREE.Group(), R = 0.033;
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(M.ballGeo, M.ball); b.position.y = 0.006 + R + i * R * 2.02; b.rotation.set(i * 1.3, i * 2.1, i); g.add(b); }
  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.0375, 0.285, 20, 1, true), M.clear); can.position.y = 0.1425; can.renderOrder = 2; g.add(can);
  g.add(join([cyl(0.039, 0.014, 0, 0.289, 0, 20), cyl(0.0375, 0.006, 0, 0.003, 0, 20)], M.alu));
  g.traverse((o) => { if (o.isMesh && o !== can) o.castShadow = true; });
  return g;
}

// someone walking: a body of rounded parts on a few joints, moved by a plain walk (legs and arms swing opposite, the knee
// bends as the leg comes through, the body rises a little on each step). Seen from the bird's-eye, over the windscreen.
class Walker {
  constructor(o) {
    this.o = o; const g = this.g = new THREE.Group(), k = o.h / 1.76;
    const mat = (c, rough = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: rough });
    const skin = mat(o.skin, 0.7), top = mat(o.top), bot = mat(o.bottom), shoe = mat(o.shoes, 0.6), hair = mat(o.hair, 0.8);
    const part = (geo, m, par, x, y, z) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.castShadow = true; par.add(p); return p; };
    const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
    this.body = new THREE.Group(); g.add(this.body); g.scale.setScalar(k);
    const torso = part(cap(0.135, 0.3), top, this.body, 0, 1.22, 0); torso.scale.set(1.18, 1, 0.72);
    const hips = part(cap(0.125, 0.1), bot, this.body, 0, 0.95, 0); hips.scale.set(1.15, 1, 0.75);
    part(cap(0.045, 0.05), skin, this.body, 0, 1.52, 0);
    this.head = new THREE.Group(); this.head.position.set(0, 1.56, 0); this.body.add(this.head);
    const hd = part(new THREE.SphereGeometry(0.1, 16, 12), skin, this.head, 0, 0.09, 0.008); hd.scale.set(0.9, 1.08, 1);
    const hr = part(new THREE.SphereGeometry(0.104, 16, 10, 0, Math.PI * 2, 0, Math.PI * (o.long ? 0.62 : 0.5)), hair, this.head, 0, 0.098, -0.008); hr.scale.set(0.93, 1.08, 1.04);
    if (o.cap) { part(new THREE.SphereGeometry(0.106, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), mat(o.cap, 0.8), this.head, 0, 0.1, 0).scale.set(0.93, 1.08, 1.04); part(new THREE.CylinderGeometry(0.075, 0.075, 0.008, 14, 1, false, -Math.PI / 2, Math.PI), mat(o.cap, 0.8), this.head, 0, 0.115, 0.07); }
    this.arm = []; this.leg = [];
    for (const sd of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(sd * 0.2, 1.42, 0); this.body.add(sh);
      part(cap(0.047, 0.2), o.sleeve ? top : skin, sh, 0, -0.14, 0); part(new THREE.SphereGeometry(0.058, 10, 8), top, sh, 0, 0, 0);
      const el = new THREE.Group(); el.position.set(0, -0.29, 0); sh.add(el);
      part(cap(0.04, 0.19), o.sleeve ? top : skin, el, 0, -0.125, 0); part(new THREE.SphereGeometry(0.043, 8, 6), skin, el, 0, -0.27, 0.005);
      this.arm.push({ sh, el, sd });
      const hip = new THREE.Group(); hip.position.set(sd * 0.095, 0.92, 0); this.body.add(hip);
      part(cap(0.075, 0.27), bot, hip, 0, -0.2, 0);
      const kn = new THREE.Group(); kn.position.set(0, -0.44, 0); hip.add(kn);
      part(cap(0.052, 0.27), o.shorts ? skin : bot, kn, 0, -0.2, 0);
      const an = new THREE.Group(); an.position.set(0, -0.41, 0); kn.add(an);
      part(new RoundedBoxGeometry(0.09, 0.07, 0.26, 2, 0.03), shoe, an, 0, -0.03, 0.06);
      this.leg.push({ hip, kn, an, sd });
    }
    if (o.bag) { const b = part(new RoundedBoxGeometry(0.25, 0.62, 0.15, 4, 0.07), mat(o.bag, 0.85), this.body, 0.03, 1.2, -0.17); b.rotation.z = 0.35; } // a racket bag across the back
  }
  // d: metres walked. One cycle (two steps) every `stride` metres
  pose(d) {
    const o = this.o, ph = d / (o.stride * (o.h / 1.76)) * Math.PI * 2;
    this.body.position.y = 0.018 * Math.cos(ph * 2) - 0.012; this.body.rotation.y = 0.07 * Math.sin(ph); this.body.rotation.x = 0.04;
    this.head.rotation.y = -0.05 * Math.sin(ph);
    for (const a of this.arm) { const q = Math.sin(ph + (a.sd > 0 ? Math.PI : 0)); a.sh.rotation.x = -0.42 * q; a.sh.rotation.z = a.sd * 0.07; a.el.rotation.x = -0.25 - 0.22 * Math.max(0, q); }
    for (const l of this.leg) { const p = ph + (l.sd > 0 ? 0 : Math.PI), q = Math.sin(p);
      l.hip.rotation.x = -0.46 * q + 0.05; const sw = Math.max(0, Math.sin(p + 1.9)); // the knee bends while the leg comes forward
      l.kn.rotation.x = 0.1 + 1.0 * sw * sw; l.an.rotation.x = -(l.hip.rotation.x + l.kn.rotation.x) * 0.55 + 0.18 * Math.max(0, -q); }
  }
}

export class Props {
  constructor(scene) { this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.walkers = []; this.key = ''; }
  // o: P.props; c: P.club (for the frame colour); ballTex: the ball's own skin; L: the racket's head-centre distance
  build(o, c, ctx) {
    if (NEW && !KIT && !this.asked) { this.asked = true; kit.then((k) => { KIT = k; this.key = ''; if (k) this.build(...this.last); }); }
    this.last = [o, c, ctx]; const key = JSON.stringify([o, c.fenceCol, ctx.RW, ctx.L, !!KIT]); if (key === this.key) return; this.key = key;
    this.group.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); this.group.clear(); this.walkers = [];
    this.group.visible = o.on; if (!o.on) return;
    const M = this.M ||= {
      frame: new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.35 }), // powder-coated tube, in the fence's green
      alu: new THREE.MeshStandardMaterial({ color: '#b9bdc2', roughness: 0.38, metalness: 0.85 }),
      shell: new THREE.MeshStandardMaterial({ color: '#e4e6e2', roughness: 0.55 }),
      rubber: new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.95 }),
      wood: new THREE.MeshStandardMaterial({ color: '#b5814d', roughness: 0.72, map: woodTex(), vertexColors: true }),
      clear: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
      ball: new THREE.MeshStandardMaterial({ color: ctx.ballTex ? '#ffffff' : '#cfe23a', map: ctx.ballTex || null, roughness: 1 }),
      ballGeo: new THREE.SphereGeometry(0.033, 20, 14), cloth: clothTex(), racket: makeMaterials(),
    };
    M.frame.color.set(c.fenceCol).multiplyScalar(1.25);
    if (KIT && !M.kit) { const v = (m, o) => { const n = m.clone(); n.vertexColors = true; return Object.assign(n, o); }; M.kit = { frame: v(M.frame), alu: v(M.alu, { roughness: 0.45 }), shell: v(M.shell), rubber: v(M.rubber), wood: v(M.wood, { roughness: 0.8 }), dark: new THREE.MeshStandardMaterial({ color: '#1a1b1f', roughness: 0.75, vertexColors: true }) }; }
    if (KIT) M.kit.frame.color.copy(M.frame.color);
    const cloth = (col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.88, bumpMap: M.cloth, bumpScale: 0.5, vertexColors: true }), theBag = (a, t) => { const g = new THREE.Group(); g.add(...fromKit('bag', { ...M.kit, body: cloth(a), trim: cloth(t) })); return g; };
    const sd = o.side, face = sd > 0 ? Math.PI : 0, put = (list, x, z, ry) => { const g = new THREE.Group(); for (const m of [list].flat()) g.add(m); g.position.set(x, 0, z); g.rotation.y = ry; this.group.add(g); return g; };
    if (o.chair) put(KIT ? fromKit('chair', M.kit) : chair(M), sd * (ctx.post + 0.04 + 0.9 + 0.52), 0, face); // its front feet 0.9 m outside the net post, as the rules set it
    if (o.benches) for (const far of [1, 0]) {
      const z = (far ? -1 : 1) * o.benchZ, bx = sd * (ctx.RW - 0.55), B = put(KIT ? fromKit('bench', M.kit) : bench(M, 1.8, far ? 3 : 9), bx, z, face);
      if (o.kit) { // on each bench a bag, a tube of balls on the far one, and that side's player's racket: its head on the ground, face down, its grip up on the seat's edge. Where each thing sits is drawn from the seed, bench by bench, so the two benches are never laid out alike and a frame is always the same frame
        const rnd = rng(((o.seed ?? 11) * 2 + far) * 7919), R = (a, b) => a + (b - a) * rnd();
        const zb = (far ? 1 : -1) * (rng((o.seed ?? 11) * 31)() < 0.5 ? 1 : -1) * R(0.15, 0.45), b = (KIT ? theBag : (x, y) => bag(M, x, y))(far ? o.bagA : o.bagB, far ? o.trimA : o.trimB); b.position.set(R(-0.04, 0.0), 0.455, zb); b.rotation.y = R(-0.24, 0.24); B.add(b);
        const hold = buildRacketModel(ctx.L, (ctx.rackets && ctx.rackets[far]) || M.racket), rk = new THREE.Group(); hold.traverse((m) => { if (m.isMesh) m.castShadow = true; });
        const box3 = new THREE.Box3().setFromObject(hold); hold.position.x = -box3.min.x; rk.add(hold); // its butt at the group's origin, its tip Lr along x
        const Lr = box3.max.x - box3.min.x, tz = (box3.max.z - box3.min.z) / 2, hz = 0.015, ex = 0.216, ey = 0.455; // the racket's length and half thickness; half the grip's; the seat's front edge
        const zr = -Math.sign(zb) * R(0.1, 0.75) * (rnd() < 0.75 ? 1 : -1), psi = R(-0.24, 0.24), over = R(0.06, 0.14); // where along the bench the grip rests, how far the racket is skewed, how much grip pokes past the edge
        let a = 0.85; for (let k = 0; k < 4; k++) a = Math.asin(Math.min(0.98, (ey + hz / Math.cos(a) - Math.cos(a) * tz - 0.001) / (Lr - over))); // the lean that puts the tip's lower edge on the ground and the grip's underside on the seat's edge
        const run = (Lr - over) * Math.cos(a), X = V(Math.cos(a) * Math.cos(psi), -Math.sin(a), -Math.cos(a) * Math.sin(psi)), Z = V(-Math.sin(a) * Math.cos(psi), -Math.cos(a), Math.sin(a) * Math.sin(psi)), Y = new THREE.Vector3().crossVectors(Z, X);
        const tip = V(ex + run * Math.cos(psi), Math.cos(a) * tz + 0.001, zr - run * Math.sin(psi));
        rk.matrixAutoUpdate = false; rk.matrix.makeBasis(X, Y, Z).setPosition(tip.clone().addScaledVector(X, -Lr)); B.add(rk);
        if (far) { const spans = [[-0.82, zb - 0.46], [zb + 0.46, 0.82]].filter((q) => q[1] - q[0] > 0.05), q = spans[Math.floor(rnd() * spans.length) % spans.length]; const tb = tube(M); tb.position.set(R(-0.02, 0.08), 0.455, R(q[0], q[1])); B.add(tb); } // the tube of balls, on the far bench, clear of the bag
      }
    }
    if (o.people) for (const w of o.walkers) { const W = new Walker(w); this.walkers.push(W); this.group.add(W.g); }
    this.RW = ctx.RW;
  }
  // s: seconds since the video began (it runs on while the last frame holds). Each walker is on a line outside the side
  // fence; where they are is a plain function of s, so a frame is always the same frame.
  update(s, cam) {
    const show = cam.position.y > 2.4; // from court level they are behind the windscreen
    for (const W of this.walkers) { const o = W.o; W.g.visible = show; if (!show) continue;
      const d = o.at + o.speed * s, z = ((d + o.track / 2) % o.track + o.track) % o.track - o.track / 2; // round a long track, so now and then someone comes by again
      W.g.position.set(o.side * (this.RW + o.out), 0, o.dir * z); W.g.rotation.y = o.dir > 0 ? 0 : Math.PI; W.pose(d); }
  }
}
