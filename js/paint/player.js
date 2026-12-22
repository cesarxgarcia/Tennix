// The near-side player: a MakeHuman man (MPFB in Blender, CC0 and CC-BY assets, see
// assets/player/CREDITS.md) in a t-shirt and shorts. Every frame he is posed from rest, the
// same way: feet planted, knees bent to the ball's height, hips and shoulders turning with the
// swing, the right hand holding the racket's grip (a two-bone arm solve to the wrist, the hand
// turned to the racket's own frame, fingers closed round the handle), the left arm folding in,
// eyes on the ball.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = THREE.Vector3, Q = THREE.Quaternion;
const UP = new V(0, 1, 0);
const v1 = new V(), v2 = new V(), v3 = new V(), q1 = new Q(), q2 = new Q();
const rad = (d) => d * Math.PI / 180;

const wp = (b, out = new V()) => b.getWorldPosition(out);
const wq = (b, out = new Q()) => b.getWorldQuaternion(out);
function setWorldQ(b, q) { // give a bone this world rotation
  b.parent.getWorldQuaternion(q2); b.quaternion.copy(q2.invert().multiply(q)); b.updateMatrixWorld(true);
}
function turnWorld(b, axis, ang) { // turn a bone about a world axis
  q1.setFromAxisAngle(axis, ang); setWorldQ(b, q1.multiply(wq(b)));
}
function aim(b, from, to, k = 1) { // turn a bone so its world direction `from` points along `to`
  q1.setFromUnitVectors(from.clone().normalize(), to.clone().normalize());
  if (k < 1) q1.slerp(new Q(), 1 - k);
  setWorldQ(b, q1.multiply(wq(b)));
}
// two bones (upper, lower) whose end is `end`: put `end` on target T, the middle joint bending toward pole P
function twoBone(upper, lower, end, T, P) {
  const A = wp(upper), B = wp(lower), C = wp(end);
  const a = A.distanceTo(B), b = B.distanceTo(C);
  const u = T.clone().sub(A); let d = u.length(); u.normalize();
  d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, d));
  const v = P.clone().sub(A); v.addScaledVector(u, -v.dot(u)).normalize();
  const x = (a * a - b * b + d * d) / (2 * d), K = A.clone().addScaledVector(u, x).addScaledVector(v, Math.sqrt(Math.max(0, a * a - x * x)));
  aim(upper, B.clone().sub(A), K.clone().sub(A));
  const B2 = wp(lower), C2 = wp(end);
  aim(lower, C2.clone().sub(B2), A.clone().addScaledVector(u, d).sub(B2));
}

export class Player {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root);
    this.ready = false; this.mats = {};
  }
  async load(url) {
    const g = await new GLTFLoader().loadAsync(url);
    this.model = g.scene; this.root.add(g.scene);
    g.scene.traverse((o) => {
      if (o.isBone) return;
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const m = o.material, n = m.name;
      const cut = /short02|eyelash|eyebrow|high-poly/.test(n); // hair, lashes, brows, the cornea: cut out by alpha, never blended
      m.transparent = false; m.depthWrite = true; m.alphaTest = cut ? 0.5 : 0;
      if (/body/.test(n)) { m.roughness = 0.5; this.mats.skin = m; }
      else if (/t-shirt/.test(n)) { // loose over the body: pushed out 1.2 cm along its normals so the shorts' waistband stays under the hem
        m.roughness = 0.92; this.mats.shirt = m;
        m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n transformed += normalize(objectNormal) * 0.012;'); };
      }
      else if (/trunks/.test(n)) { m.map = null; m.roughness = 0.88; this.mats.shorts = m; }
      else if (/sneakers/.test(n)) { m.map = null; m.roughness = 0.6; this.mats.shoes = m; }
      else if (/short02/.test(n)) { m.roughness = 0.6; this.mats.hair = m; }
      m.needsUpdate = true;
    });
    this.B = {}; g.scene.traverse((o) => { if (o.isBone) this.B[o.name] = o; });
    this.rest = new Map(); for (const b of Object.values(this.B)) this.rest.set(b, [b.position.clone(), b.quaternion.clone()]);
    this.model.updateMatrixWorld(true);
    // the right hand's own axes, read at rest in hand space and squared up: across the palm
    // (pinky to index), out of the palm, and along the fingers
    const B = this.B, h = wp(B.hand_r), hqi = wq(B.hand_r).invert();
    const fing0 = wp(B.middle_01_r).sub(h), lat0 = wp(B.index_01_r).sub(wp(B.pinky_01_r));
    let palm0 = new V().crossVectors(lat0, fing0);
    if (palm0.dot(wp(B.pelvis).sub(h)) < 0) palm0.negate(); // palms face in at rest
    const lat = lat0.applyQuaternion(hqi).normalize(), fing1 = fing0.clone().applyQuaternion(hqi).normalize();
    const palm = palm0.applyQuaternion(hqi); palm.addScaledVector(lat, -palm.dot(lat)).normalize();
    const hand = new V().crossVectors(palm, lat), s = Math.sign(hand.dot(fing1)) || 1;
    this.hand = { lat, palm, fing: hand.multiplyScalar(s).normalize(), s, len: wp(B.middle_01_r).distanceTo(h) };
    // rest rotations in model space (the model sits at the origin, unturned, while loading)
    this.rw = {}; for (const n of ['foot_l', 'foot_r']) this.rw[n] = wq(B[n]);
    this.headFwd = new V(0, 0, 1).applyQuaternion(wq(B.head).invert()); // the face's forward, in head space
    this.neckFwd = new V(0, 0, 1).applyQuaternion(wq(B.neck_01).invert());
    this.shoulder = wp(B.upperarm_r);
    this.reach = wp(B.upperarm_r).distanceTo(wp(B.lowerarm_r)) + wp(B.lowerarm_r).distanceTo(wp(B.hand_r)); // shoulder to wrist, arm straight // his right shoulder at rest, model space: he stands so it sits on the racket's swing centre
    this.footH = wp(B.foot_l).y; // ankle height above the soles
    this.ready = true;
  }
  colours(o) { if (!this.ready) return; this.mats.shirt.color.set(o.shirt); this.mats.shorts.color.set(o.shorts); this.mats.shoes.color.set(o.shoes); }

  // o: settings; racket: the paint racket group (its model's userData.butt = handle end, local x)
  // contact: world contact point; ball: world ball position
  update(o, racket, contact, ball) {
    if (!this.ready) return;
    this.root.visible = o.show; if (!o.show) return;
    const B = this.B;
    for (const [b, [p, q]] of this.rest) { b.position.copy(p); b.quaternion.copy(q); }
    // stand him where the shot is played: facing the far court, turned by `yaw`, the contact out to his right
    const yaw = Math.PI + rad(o.yaw);
    this.root.quaternion.setFromAxisAngle(UP, yaw);
    const sh = this.shoulder.clone().applyQuaternion(this.root.quaternion);
    this.root.position.set(racket.position.x - sh.x + o.x, 0, racket.position.z - sh.z + o.z);
    // his shoulder stands higher than the swing centre, so at contact the grip can be out of reach:
    // step him toward it until the wrist reaches with the arm 92% straight
    const m0 = racket.children[0];
    if (m0) {
      const Pv = racket.position, Xc = contact.clone().sub(Pv).normalize();
      const gc = Pv.clone().addScaledVector(Xc, m0.userData.butt + o.gripUp);
      const S = this.root.position.clone().add(sh).setY(this.shoulder.y - o.crouch);
      const need = this.reach * 0.92 + this.hand.len * o.gripDepth, dy = S.y - gc.y;
      const flat = new V(gc.x - S.x, 0, gc.z - S.z), dh = flat.length(), want = Math.sqrt(Math.max(0, need * need - dy * dy));
      if (dh > want) this.root.position.addScaledVector(flat.normalize(), dh - want);
    }
    this.root.updateMatrixWorld(true);
    const F = new V(0, 0, 1).applyAxisAngle(UP, yaw), R = new V(-1, 0, 0).applyAxisAngle(UP, yaw); // his forward and his right
    const rootQ = this.root.quaternion.clone();

    // the racket's frame this instant, and the grip the hand closes round
    const model = racket.children[0];
    if (!model) return;
    racket.updateMatrixWorld(true);
    const rq = racket.getWorldQuaternion(new Q());
    const X = new V(1, 0, 0).applyQuaternion(rq), N = new V(0, 0, 1).applyQuaternion(rq); // handle toward the head; face normal
    const grip = new V(model.userData.butt + o.gripUp, 0, 0).applyMatrix4(racket.matrixWorld);

    // how far the swing has carried the body round: the head's bearing about him, against contact
    const head = new V(model.userData.tipX - 0.17, 0, 0).applyMatrix4(racket.matrixWorld);
    const ctr = this.root.position, bear = (p) => Math.atan2(p.x - ctr.x, p.z - ctr.z);
    let sw = bear(head) - bear(contact); while (sw > Math.PI) sw -= 2 * Math.PI; while (sw < -Math.PI) sw += 2 * Math.PI;
    const turn = THREE.MathUtils.clamp(sw * o.follow, -rad(80), rad(80));

    // 1. hips down, turned, leaning in
    const pel = B.pelvis, pw = wp(pel), drop = new V(0, -o.crouch, 0);
    pel.position.copy(pel.parent.worldToLocal(pw.clone().add(drop)));
    pel.updateMatrixWorld(true);
    turnWorld(pel, UP, rad(o.hips) + turn * 0.55);
    // 2. spine: the rest of the turn, a lean toward the ball and forward over the knees
    const Fs = F.clone().applyAxisAngle(UP, rad(o.hips) + turn * 0.55);
    for (const n of ['spine_01', 'spine_02', 'spine_03']) {
      turnWorld(B[n], UP, (rad(o.shoulders) + turn * 0.45) / 3);
      turnWorld(B[n], Fs, -rad(o.side) / 3); // side bend toward the hitting side
      turnWorld(B[n], new V().crossVectors(UP, Fs).normalize(), rad(o.lean) / 3);
    }
    // 3. legs: feet planted on the court, knees forward and a little out
    const footAt = (side, fwd, out) => this.root.position.clone().addScaledVector(F, fwd).addScaledVector(R, out * side);
    for (const [s, sgn, fwd] of [['l', -1, o.leadFoot], ['r', 1, -o.backFoot]]) {
      const T = footAt(sgn, fwd, o.stance / 2).setY(this.footH);
      const P = wp(B['calf_' + s]).addScaledVector(F, 1).addScaledVector(R, sgn * 0.3);
      twoBone(B['thigh_' + s], B['calf_' + s], B['foot_' + s], T, P);
      setWorldQ(B['foot_' + s], new Q().setFromAxisAngle(UP, sgn * rad(-o.toeOut)).multiply(rootQ.clone().multiply(this.rw['foot_' + s])));
    }
    // 4. right arm to the grip: the handle runs across the palm toward the index knuckle (turned
    // `gripAngle` toward the fingers), the palm behind the strings (semi-western forehand), the
    // wrist set back from the handle by the depth of the hand
    const hl = this.hand, ga = rad(o.gripAngle);
    const latL = hl.lat.clone().multiplyScalar(Math.cos(ga)).addScaledVector(hl.fing, Math.sin(ga)).normalize();
    const fingL = new V().crossVectors(hl.palm, latL).multiplyScalar(hl.s).normalize();
    const palmW = N.clone().addScaledVector(X, -N.dot(X)).normalize(), fingW = new V().crossVectors(palmW, X).multiplyScalar(hl.s).normalize();
    const Ml = new THREE.Matrix4().makeBasis(latL, fingL, hl.palm), Mw = new THREE.Matrix4().makeBasis(X, fingW, palmW);
    const handQ = new Q().setFromRotationMatrix(Mw.multiply(Ml.transpose()));
    const wrist = grip.clone().addScaledVector(hl.fing.clone().applyQuaternion(handQ), -hl.len * o.gripDepth)
      .addScaledVector(hl.palm.clone().applyQuaternion(handQ), -0.03);
    const elbowPole = wp(B.upperarm_r).addScaledVector(UP, -1).addScaledVector(F, -0.4).addScaledVector(R, 0.5);
    twoBone(B.upperarm_r, B.lowerarm_r, B.hand_r, wrist, elbowPole);
    setWorldQ(B.hand_r, handQ);
    this.curl('r', o.fingers);
    // where the arm falls short (the wireframe swings about a fixed point, a body doesn't), the
    // racket comes to the hand instead: at contact the shortfall is nil, so the shot is as set
    const miss = wp(B.hand_r).sub(wrist); this.err = miss.length();
    racket.position.add(miss); racket.updateMatrixWorld(true);
    // 5. left arm folds in across the chest at contact
    const chest = wp(B.spine_03), lt = chest.clone().addScaledVector(Fs, 0.38).addScaledVector(R, -0.05 + turn * 0.25).addScaledVector(UP, -0.12);
    twoBone(B.upperarm_l, B.lowerarm_l, B.hand_l, lt, wp(B.upperarm_l).addScaledVector(UP, -1).addScaledVector(R, -1));
    this.curl('l', 0.5);
    // 6. eyes on the ball (the head does most of it, the neck the rest)
    const want = ball.clone().sub(wp(B.head)).normalize();
    aim(B.neck_01, this.neckFwd.clone().applyQuaternion(wq(B.neck_01)), want, 0.35);
    aim(B.head, this.headFwd.clone().applyQuaternion(wq(B.head)), want, 0.8);
  }
  curl(s, k) { // close the fingers toward the palm, round the handle
    const B = this.B, palmW = this.hand.palm.clone().applyQuaternion(wq(B['hand_' + s]));
    for (const f of ['index', 'middle', 'ring', 'pinky']) for (const [i, a] of [[1, 62], [2, 75], [3, 45]]) {
      const b = B[`${f}_0${i}_${s}`], c = b.children.find((x) => x.isBone);
      if (!c) continue;
      const dir = wp(c).sub(wp(b)).normalize(), axis = new V().crossVectors(dir, palmW).normalize();
      turnWorld(b, axis, rad(a) * k);
    }
    for (const [i, a] of [[1, 20], [2, 35], [3, 30]]) {
      const b = B[`thumb_0${i}_${s}`], c = b.children.find((x) => x.isBone); if (!c) continue;
      const dir = wp(c).sub(wp(b)).normalize(), axis = new V().crossVectors(dir, palmW).normalize();
      turnWorld(b, axis, rad(a) * k);
    }
  }
}
