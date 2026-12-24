// The near-side player: a MakeHuman man (MPFB in Blender, CC0 and CC-BY assets, see
// assets/player/CREDITS.md) in a t-shirt and shorts, playing a real forehand: a professional's
// motion capture (3DTennisDS, mirrored from a left-hander) drives him every frame. Pelvis, chest
// and head turn as the player's did; legs and arms reach the captured ankles, wrists and elbows;
// the racket moves as the captured racket did, in his right hand. The whole capture is turned,
// scaled and placed once so that at contact the racket's head sits on the loop's contact point.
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

// drop the triangles whose three corners all pass `under(x, y, z)` (rest pose): cloth or skin always covered by another layer
function hide(geo, under) {
  const p = geo.attributes.position, ix = geo.index; if (!ix) return;
  const keep = [];
  for (let i = 0; i < ix.count; i += 3) {
    let all = true;
    for (let k = 0; k < 3 && all; k++) { const v = ix.getX(i + k); all = under(p.getX(v), p.getY(v), p.getZ(v)); }
    if (!all) keep.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
  }
  geo.setIndex(keep);
}
// The grip set by hand in the viewer (/catalog/, Hand; player2/grip.json): where the racket's grip point sits on the handle, up from the butt.
export const GRIP_AT = 0.07;
export class Player {
  constructor(scene) {
    this.root = new THREE.Group(); scene.add(this.root);
    this.ready = false; this.mats = {};
  }
  async load(url) {
    const g = await new GLTFLoader().loadAsync(url);
    this.model = g.scene; this.root.add(g.scene);
    // a Humanoit character (MetaHuman body, UE5 bone names): clothing comes as one material per panel
    const hum = (g.parser.json.materials || []).some((m) => m.name === 'Character surface');
    if (hum) { this.mats = { shirt: [], shorts: [], shoes: [] }; this.hum = true; }
    const SHIRT = /^(front|back|sleeves|collar|trim|Human\.elvs_crude_t-shirt_male)$/, SHORTS = /^(jersey|waistband|binding|snaps|seams|Human\.mindfront_male_swimming_trunks_01)$/, SHOES = /^(cap|canvas|tongue|bumper)$/;
    let body = null, tee = null, shoe = null, polo = null, trunks = null;
    g.scene.traverse((o) => {
      if (o.isBone) return;
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const m = o.material, n = m.name;
      if (hum) {
        m.transparent = false; m.depthWrite = true;
        if (n === 'Fitted cards') { m.alphaTest = 0.24; this.mats.hair = m; }
        else if (n === 'Eyebrows' || n === 'Lashes') m.alphaTest = 0.47;
        else if (n === 'Character surface') { this.mats.skin = m; body = o; } // the body under the shorts and the tee: dressed in their colours after this pass
        else if (/swimming_trunks/.test(n)) { hide(o.geometry, (x, y) => y > 1.065); this.mats.shorts.push(m); this.cloth(o, 'shorts'); } // our shorts: the top of the waistband, under the tee, goes
        else if (SHIRT.test(n)) { if (/t-shirt/.test(n)) tee = o.geometry; if (n !== 'collar' && n !== 'trim') m.map = null; this.mats.shirt.push(m); this.cloth(o, 'tee'); } // the tee's band print goes: a plain tee
        else if (SHORTS.test(n)) { this.mats.shorts.push(m); this.cloth(o, 'shorts'); }
        else if (SHOES.test(n)) this.mats.shoes.push(m);
        m.needsUpdate = true; return;
      }
      const cut = /short0\d|eyelash|eyebrow|high-poly/.test(n); // hair, lashes, brows, the cornea: cut out by alpha, never blended
      m.transparent = false; m.depthWrite = true; m.alphaTest = cut ? 0.5 : 0;
      if (/body/.test(n)) { m.roughness = 0.5; this.mats.skin = m; }
      else if (/t-shirt/.test(n)) { // loose over the body: pushed out 1.2 cm along its normals so the shorts' waistband stays under the hem
        m.roughness = 0.92; this.mats.shirt = m;
        this.cloth(o, 'tee');
      }
      else if (/polo/.test(n)) { // v2: a polo, its folds and weave from its own normal and roughness maps; plain, in the shirt colour
        m.map = null; m.metalness = 0; m.side = THREE.DoubleSide; this.mats.shirt = m; this.v2 = true;
        this.cloth(o, 'polo');
        // its hem was bound partly to the thighs, which pulled it about in a wide stance: the hem follows the hips only
        const bones = o.skeleton.bones, pel = bones.findIndex((b) => b.name === 'pelvis'), si = o.geometry.attributes.skinIndex;
        for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (/thigh|calf/.test(bones[si.getComponent(i, k)].name)) si.setComponent(i, k, pel);
        polo = o;
        si.needsUpdate = true;
      }
      else if (/tennis_shoes/.test(n)) { m.roughness = 0.62; m.metalness = 0; this.mats.shoes = m; shoe = o; } // v2: tennis shoes and socks, their own picture kept under the shoe colour
      else if (/trunks/.test(n)) { m.map = null; m.roughness = 0.88; this.mats.shorts = m; this.cloth(o, 'shorts'); trunks = o; }
      else if (/sneakers/.test(n)) { m.map = null; m.roughness = 0.6; this.mats.shoes = m; }
      // v2, 12-23: the figure is one mesh; shirt, shorts and socks are shells cut from the body's own skin (same points, same weights), so cloth cannot cross the body
      else if (/fused_shirt/.test(n)) { m.roughness = 0.92; m.metalness = 0; m.side = THREE.DoubleSide; this.mats.shirt = m; this.v2 = true; }
      else if (/fused_shorts/.test(n)) { m.roughness = 0.88; m.metalness = 0; m.side = THREE.DoubleSide; this.mats.shorts = m; }
      else if (/fused_sock/.test(n)) { m.roughness = 0.95; m.metalness = 0; m.side = THREE.DoubleSide; }
      else if (/shoe_upper/.test(n)) { m.metalness = 0; this.mats.shoes = m; }
      else if (/shoe_out/.test(n)) { m.metalness = 0; shoe = o; } // the soles are below the bare feet: the lowest part sets how high he stands
      else if (/shoe_/.test(n)) m.metalness = 0;
      else if (/short0\d/.test(n)) { m.roughness = 0.6; this.mats.hair = m; if (/short04/.test(n)) { m.alphaTest = 0.3; m.alphaToCoverage = true; } } // v2: the hairline soft, by coverage
      m.needsUpdate = true;
    });
    if (body) this.dress(body, tee);
    if (polo && trunks) { polo.geometry.computeBoundingBox(); const hem = polo.geometry.boundingBox.min.y + 0.035; hide(trunks.geometry, (x, y) => y > hem); } // v2: the shorts under the polo go (all but 3.5 cm behind the hem), so they can never show through it
    this.B = {}; g.scene.traverse((o) => { if (o.isBone) this.B[o.name] = o; });
    if (!this.B.spine_02 && this.B.spine_05) { this.B.spine_02 = this.B.spine_03; this.B.spine_03 = this.B.spine_05; } // UE5 names: spine 01, 03, 05
    this.rest = new Map(); for (const b of Object.values(this.B)) this.rest.set(b, [b.position.clone(), b.quaternion.clone()]);
    this.model.updateMatrixWorld(true);
    // the right hand's own axes, read at rest in hand space and squared up: across the palm
    // (pinky to index), out of the palm, and along the fingers
    const B = this.B, h = wp(B.hand_r), hqi = wq(B.hand_r).invert();
    const fing0 = wp(B.middle_01_r).sub(h), lat0 = wp(B.index_01_r).sub(wp(B.pinky_01_r));
    let palm0 = new V().crossVectors(lat0, fing0);
    if (palm0.dot(wp(B.pelvis).sub(h)) > 0) palm0.negate(); // out of the palm (MakeHuman's A-pose has the palms turned back and out)
    const lat = lat0.applyQuaternion(hqi).normalize(), fing1 = fing0.clone().applyQuaternion(hqi).normalize();
    const palm = palm0.applyQuaternion(hqi); palm.addScaledVector(lat, -palm.dot(lat)).normalize();
    const hand = new V().crossVectors(palm, lat), s = Math.sign(hand.dot(fing1)) || 1;
    this.hand = { lat, palm, fing: hand.multiplyScalar(s).normalize(), s, len: wp(B.middle_01_r).distanceTo(h) };
    // how a hand holds a handle: across the palm on a diagonal, from the heel of the palm (by the
    // little finger) to the base of the index finger; kept in the hand's own space
    const toL = (w) => w.clone().sub(h).applyQuaternion(hqi), pk = wp(B.pinky_01_r);
    const i1 = wp(B.index_01_r), i2 = wp(B.index_02_r);
    this.gripL = { heel: this.hand.lat.clone().multiplyScalar(-0.035).addScaledVector(this.hand.fing, 0.035), // the heel of the hand, under the little finger
      idx: toL(i1.clone().lerp(i2, 0.4)) }; // the index finger's first segment
    // rest rotations in model space (the model sits at the origin, unturned, while loading)
    this.rw = {}; for (const n of ['foot_l', 'foot_r']) this.rw[n] = wq(B[n]);
    this.headFwd = new V(0, 0, 1).applyQuaternion(wq(B.head).invert()); // the face's forward, in head space
    this.neckFwd = new V(0, 0, 1).applyQuaternion(wq(B.neck_01).invert());
    this.shoulder = wp(B.upperarm_r);
    this.reach = wp(B.upperarm_r).distanceTo(wp(B.lowerarm_r)) + wp(B.lowerarm_r).distanceTo(wp(B.hand_r)); // shoulder to wrist, arm straight // his right shoulder at rest, model space: he stands so it sits on the racket's swing centre
    this.footH = wp(B.foot_l).y; // ankle height above the soles
    if (this.hum) { let lo = 0; this.model.traverse((o) => { if (o.isMesh && this.mats.shoes.includes(o.material)) { o.geometry.computeBoundingBox(); lo = Math.min(lo, o.geometry.boundingBox.min.y); } }); this.footH -= lo; } // Humanoit's shoes: soles below the bare feet
    if (shoe) { shoe.geometry.computeBoundingBox(); this.footH -= Math.min(0, shoe.geometry.boundingBox.min.y); } // v2: the soles are below the bare feet
    this.hipC = wp(B.thigh_l).add(wp(B.thigh_r)).multiplyScalar(0.5);
    this.pelRest = wp(B.pelvis);
    this.calfLen = wp(B.calf_r).distanceTo(wp(B.foot_r));
    this.armLen = wp(B.upperarm_r).distanceTo(wp(B.lowerarm_r)) + wp(B.lowerarm_r).distanceTo(wp(B.hand_r));
    this.restQ = {}; for (const [n, b] of Object.entries(B)) this.restQ[n] = wq(b);
    this.restL = {}; for (const [n, b] of Object.entries(B)) this.restL[n] = b.quaternion.clone(); // local rest, where every grip starts from
    this.legLen = wp(B.thigh_r).distanceTo(wp(B.calf_r)) + this.calfLen;
    if (this.v2) try { // v2: a captured jog for the far player's run (see player2/CREDITS.md)
      const R = await (await fetch('player2/run.json')).json(), lo = Math.min(...R.ank_r.map((a) => a[1])); let sum = 0, n = 0;
      R.ank_r.forEach((a, i) => { if (a[1] < lo + 0.012) { const d = R.toe_r[i].map((v, k) => v - a[k]); sum += Math.asin(d[1] / Math.hypot(...d)); n++; } }); // the foot's own slope while it is flat on the ground
      R.flat = sum / n; this.run = R;
    } catch (e) { console.warn('run capture not loaded', e); }
    this.mo = await (await fetch('assets/player/forehand.json')).json();
    this.prepMo();
    this.ready = true;
  }
  // Humanoit: the skin the clothes cover is drawn in the clothes' own colour, never cut out, so
  // where the tee pulls away from the body (armpits, neckline) the gap reads as tee, not as a hole.
  // Rest pose, metres: under the tee = the torso below 1.45 and within 17 cm
  // of the middle, or within 5 cm of one of the tee's own points (so the edge follows its hem and neckline);
  // on the arms a ring round the upper arm down to where the sleeve ends; under the shorts = 0.71 to 1.065 high, 0.24 either side
  dress(o, tee) {
    const geo = o.geometry, p = geo.attributes.position, ix = geo.index; if (!ix) return;
    const C = 0.05, hash = new Map(), key = (x, y, z) => x + ',' + y + ',' + z;
    if (tee) { const tp = tee.attributes.position; for (let i = 0; i < tp.count; i++) { const k = key(Math.floor(tp.getX(i) / C), Math.floor(tp.getY(i) / C), Math.floor(tp.getZ(i) / C)); (hash.get(k) || hash.set(k, []).get(k)).push(tp.getX(i), tp.getY(i), tp.getZ(i)); } }
    const near = (x, y, z) => { const cx = Math.floor(x / C), cy = Math.floor(y / C), cz = Math.floor(z / C);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const l = hash.get(key(cx + a, cy + b, cz + c)); if (!l) continue;
        for (let j = 0; j < l.length; j += 3) { const dx = l[j] - x, dy = l[j + 1] - y, dz = l[j + 2] - z; if (dx * dx + dy * dy + dz * dz < C * C) return true; } }
      return false; };
    // the arms: a ring round the upper arm, as far down it as the sleeve reaches (its furthest point along the bone, less 1 cm)
    o.parent.updateMatrixWorld(true);
    const bone = (n) => o.skeleton.bones.find((b) => b.name === n), wpos = (b) => b.getWorldPosition(new V());
    const arms = ['l', 'r'].map((sd) => { const A = wpos(bone('upperarm_' + sd)), E = wpos(bone('lowerarm_' + sd)), d = E.clone().sub(A), L = d.length(); d.normalize(); let hem = 0;
      if (tee) { const tp = tee.attributes.position, q = new V(); for (let i = 0; i < tp.count; i++) { q.set(tp.getX(i), tp.getY(i), tp.getZ(i)).sub(A); const t = q.dot(d); if (t > 0 && t < L && q.addScaledVector(d, -t).length() < 0.12) hem = Math.max(hem, t); } }
      return { A, d, L, hem: hem - 0.01 }; });
    const q = new V(), onArm = (x, y, z) => { for (const r of arms) { q.set(x, y, z).sub(r.A); const t = q.dot(r.d); if (t > 0 && t < r.L && q.addScaledVector(r.d, -t).length() < 0.075 && Math.abs(x) > Math.abs(r.A.x) - 0.01) return t < r.hem ? 1 : 0; } return -1; };
    const zone = (v) => { const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
      if (y > 0.71 && y <= 1.065 && Math.abs(x) < 0.24) return 2;
      const arm = onArm(x, y, z); if (arm >= 0) return arm;
      if (y > 1.065 && (near(x, y, z) || (Math.abs(x) < 0.17 && y < 1.45))) return 1;
      return 0; };
    const z = new Uint8Array(p.count); for (let v = 0; v < p.count; v++) z[v] = zone(v);
    const lists = [[], [], []];
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); const k = z[a] === z[b] && z[b] === z[c] ? z[a] : 0; lists[k].push(a, b, c); }
    geo.setIndex(lists[0]);
    for (const [k, kind] of [[1, 'shirt'], [2, 'shorts']]) {
      if (!lists[k].length || !this.mats[kind].length) continue;
      const g2 = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(geo.attributes)) g2.setAttribute(n, a);
      g2.morphAttributes = geo.morphAttributes; g2.morphTargetsRelative = geo.morphTargetsRelative; g2.setIndex(lists[k]);
      const src = this.mats[kind][0], m = new THREE.MeshStandardMaterial({ color: src.color, roughness: src.roughness, metalness: 0, side: THREE.FrontSide });
      const s = new THREE.SkinnedMesh(g2, m); s.name = o.name + ' · under ' + kind;
      s.position.copy(o.position); s.quaternion.copy(o.quaternion); s.scale.copy(o.scale);
      s.bind(o.skeleton, o.bindMatrix); if (o.morphTargetInfluences) { s.morphTargetInfluences = o.morphTargetInfluences; s.morphTargetDictionary = o.morphTargetDictionary; }
      s.castShadow = s.receiveShadow = true; s.frustumCulled = false; o.parent.add(s); this.mats[kind].push(m);
    }
  }
  prepMo() { // the capture as vectors, and its sizes
    const M = this.mo, n = M.n; this.fr = [];
    for (let f = 0; f < n; f++) {
      const o = {};
      for (const [k, arrs] of Object.entries(M)) if (Array.isArray(arrs)) o[k.toLowerCase()] = arrs.map((a) => new V(a[f * 3], a[f * 3 + 1], a[f * 3 + 2]));
      this.fr.push(o);
    }
    const avg = (fn) => this.fr.reduce((a, o) => a + fn(o), 0) / n;
    this.moShank = avg((o) => o.kne_r[0].distanceTo(o.ank_r[0]));
    this.moArm = avg((o) => o.sho_r[0].distanceTo(o.elb_r[0]) + o.elb_r[0].distanceTo(o.wri_r[0]));
    this.moAnkMin = Math.min(...this.fr.map((o) => Math.min(o.ank_l[0].y, o.ank_r[0].y)));
  }
  at(tau) { // the capture at a time (s from contact), blended between frames
    const M = this.mo, x = Math.min(M.n - 1, Math.max(0, M.contact + tau * M.rate)), i = Math.min(M.n - 2, Math.floor(x)), u = x - i;
    const a = this.fr[i], b = this.fr[i + 1], o = {};
    for (const k in a) o[k] = a[k].map((v, j) => v.clone().lerp(b[k][j], u));
    return o;
  }
  colours(o) { if (!this.ready) return; for (const [k, c] of [['shirt', o.shirt], ['shorts', o.shorts], ['shoes', o.shoes]]) for (const m of [this.mats[k]].flat()) m.color.set(c); }

  // o: settings; racket: the paint racket group (its model's userData.butt = handle end, local x,
  // the head's centre at local x = L); contact: world contact point; n0: the face's normal at
  // contact in the loop; t: loop time, contact at 0
  // the tee is pushed out 1.2 cm along its normals so the shorts' waistband stays under its hem; the hems of both
  // swing behind the hips: a spring (this.swing) gives an offset and a twist, full at the hem, none at the waist
  cloth(mesh, kind) {
    const U = this.sw || (this.sw = { uSway: { value: new V() }, uTwist: { value: 0 }, uPiv: { value: new V() } });
    this.clothMesh = this.clothMesh || mesh;
    const m = mesh.material, [top, len] = kind === 'tee' ? [1.15, 0.19] : kind === 'polo' ? [1.12, 0.22] : [1.06, 0.38];
    m.customProgramCacheKey = () => 'cloth-' + kind;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'uniform vec3 uSway; uniform float uTwist; uniform vec3 uPiv;\n' + sh.vertexShader.replace('#include <skinning_vertex>', `${kind === 'polo' ? 'transformed.xz += normalize(position.xz - vec2(0.0, -0.01)) * 0.011 * (1.0 - smoothstep(1.16, 1.30, position.y)) * step(abs(position.x), 0.24);' : ''}
        #include <skinning_vertex>
        ${kind === 'tee' ? 'transformed += normalize(objectNormal) * 0.012;' : ''}
        { float w = clamp((${top.toFixed(3)} - position.y) / ${len.toFixed(3)}, 0.0, 1.0); w *= w;
          vec2 r = transformed.xz - uPiv.xz; float a = uTwist * w, c = cos(a), s = sin(a);
          transformed.xz = uPiv.xz + vec2(c * r.x + s * r.y, -s * r.x + c * r.y);
          transformed += uSway * w; }`);
    };
    m.needsUpdate = true;
  }
  // the hems lag the hips: a damped spring on the pelvis's acceleration (sway) and on its turn (twist), in loop time,
  // so the slow-motion swings slowly; a jump in time (the loop starting over, a scrub) puts the cloth back at rest
  swing(t, k = 1) {
    const S0 = this.sw; if (!S0 || !this.clothMesh) return;
    const B = this.B, P = wp(B.pelvis), L = wp(B.thigh_l), R = wp(B.thigh_r), psi = Math.atan2(L.x - R.x, L.z - R.z);
    let S = this.swS; const dt = S ? t - S.t : -1;
    if (S && dt === 0) return; // paused or held: the cloth holds where it is
    if (!S || dt < 0 || dt > 0.1) S = this.swS = { t, p: P, v: null, psi, w: 0, d: new V(), dv: new V(), th: 0, thv: 0 };
    else {
      let dpsi = psi - S.psi; dpsi = Math.atan2(Math.sin(dpsi), Math.cos(dpsi));
      const v = P.clone().sub(S.p).divideScalar(dt), w = dpsi / dt;
      if (S.v) {
        const a = v.clone().sub(S.v).divideScalar(dt), al = (w - S.w) / dt;
        const n = Math.ceil(dt * 480), h = dt / n, om = 2 * Math.PI * 2.2, z = 0.3; // 2.2 swings a second, 30% damped
        for (let i = 0; i < n; i++) {
          const acc = S.d.clone().multiplyScalar(-om * om).addScaledVector(S.dv, -2 * z * om).sub(a);
          S.dv.addScaledVector(acc, h); S.d.addScaledVector(S.dv, h);
          S.thv += (-om * om * S.th - 2 * z * om * S.thv - al) * h; S.th += S.thv * h;
        }
        if (S.d.length() > 0.025) S.d.setLength(0.025); // at most 2.5 cm, so the legs stay inside the shorts
        S.th = Math.max(-0.3, Math.min(0.3, S.th)); // at most 17 degrees of twist
      }
      Object.assign(S, { t, p: P, v, psi, w });
    }
    const M = this.clothMesh; M.updateMatrixWorld(true);
    const inv = new THREE.Matrix3().setFromMatrix4(M.matrixWorld).invert();
    S0.uSway.value.copy(S.d).multiplyScalar(k).applyMatrix3(inv);
    S0.uTwist.value = S.th * k;
    S0.uPiv.value.copy(M.worldToLocal(P.clone()));
  }
  update(o, racket, contact, n0, t, ballAt, R) {
    if (!this.ready) return;
    this.root.visible = o.show; if (!o.show) return;
    const key = JSON.stringify([o, contact.toArray(), n0.toArray(), racket.children[0] && racket.children[0].userData.butt]);
    if (key !== this.calKey) { // place the capture once: turned so its face at contact looks where the loop's does, scaled to him, moved so its racket head lands on the contact point
      this.calKey = key;
      const c = this.at(0), nm = c.rk[2];
      this.th = Math.atan2(n0.x, n0.z) - Math.atan2(nm.x, nm.z) + rad(o.yaw);
      this.sc = this.calfLen / this.moShank;
      this.off = new V(); this.pose(o, racket, 0);
      // the strings meet the ball, they don't cut it: at contact the face sits one ball radius behind its centre
      const N0 = new V(0, 0, 1).applyQuaternion(racket.quaternion);
      const miss = contact.clone().addScaledVector(N0, -R).sub(this.headNow);
      this.off.set(miss.x + o.x, miss.y, miss.z + o.z);
      // through impact the racket gives speed to the ball; here it slows just enough to stay behind
      // the loop's ball (80% of the ball's speed off the strings), then eases back to full speed over 0.15 s
      this.pose(o, racket, 0); const h0 = this.headNow.clone(), N = new V(0, 0, 1).applyQuaternion(racket.quaternion);
      this.pose(o, racket, 0.004 * o.speed); const vr = this.headNow.clone().sub(h0).dot(N) / 0.004;
      const vb = ballAt(0.004, new V()).sub(ballAt(0, new V())).dot(N) / 0.004;
      this.kOut = vr > 0 ? Math.min(1, 0.8 * vb / vr) : 1;
      this.tauT = [0]; for (let i = 1, a = 0; i <= 3000; i++) { const s = (i - 0.5) * 0.002, u = Math.min(1, s / 0.15); a += 0.002 * (this.kOut + (1 - this.kOut) * u * u * (3 - 2 * u)); this.tauT.push(a); }
    }
    this.pose(o, racket, this.tau(t) * o.speed + o.shift);
    this.swing(t, o.sway ?? 1);
  }
  tau(t) { // swing time from loop time: as is before contact, held back through impact after
    if (t <= 0 || !this.tauT) return t;
    const x = t / 0.002, i = Math.min(this.tauT.length - 2, Math.floor(x));
    return x >= this.tauT.length - 1 ? this.tauT[this.tauT.length - 1] + (t - 6) : this.tauT[i] + (this.tauT[i + 1] - this.tauT[i]) * (x - i);
  }
  map(p) { return p.clone().multiplyScalar(this.sc).applyAxisAngle(UP, this.th).add(this.off); } // capture to court
  dir(v) { return v.clone().applyAxisAngle(UP, this.th); }
  frameQ(a, up) { // a rotation whose forward is a and up is up (squared to a)
    const z = a.clone().normalize(), y = up.clone().addScaledVector(z, -up.dot(z)).normalize(), x = new V().crossVectors(y, z);
    return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
  pose(o, racket, tau) {
    const B = this.B, m = this.at(tau);
    for (const [b, [p, q]] of this.rest) { b.position.copy(p); b.quaternion.copy(q); }
    this.root.position.set(0, 0, 0); this.root.quaternion.identity(); this.root.updateMatrixWorld(true);
    const set = (n, q) => setWorldQ(B[n], q.clone().multiply(this.restQ[n]));
    // trunk: pelvis, chest and head as captured
    const qp = this.frameQ(this.dir(m.pel[1]), this.dir(m.pel[2])), qt = this.frameQ(this.dir(m.trx[1]), this.dir(m.trx[2])), qh = this.frameQ(this.dir(m.hed[1]), this.dir(m.hed[2]));
    const hip = this.map(m.pel[0]).add(new V(0, -this.moAnkMin * this.sc + this.footH, 0)); // the capture's hips, the shoes on the court
    B.pelvis.position.copy(B.pelvis.parent.worldToLocal(hip.clone().add(this.pelRest.clone().sub(this.hipC).applyQuaternion(qp))));
    B.pelvis.updateMatrixWorld(true);
    set('pelvis', qp);
    set('spine_01', qp.clone().slerp(qt, 0.34)); set('spine_02', qp.clone().slerp(qt, 0.67)); set('spine_03', qt);
    set('neck_01', qt.clone().slerp(qh, 0.5)); set('head', qh);
    const gy = -this.moAnkMin * this.sc + this.footH, onCourt = (v) => this.map(v).add(new V(0, gy, 0));
    // legs: ankles where the player's were, knees toward his knees; the floor stays the floor
    const drop = this.off.y; // the whole body was lowered (or raised) to meet the ball: the feet stay down
    for (const s of ['l', 'r']) {
      const A = onCourt(m['ank_' + s][0]); A.y -= drop; A.y = Math.max(this.footH, A.y);
      const K = onCourt(m['kne_' + s][0]); K.y -= drop * 0.5;
      twoBone(B['thigh_' + s], B['calf_' + s], B['foot_' + s], A, K.clone().add(this.dir(m.pel[1]).multiplyScalar(0.3)));
      const toe = this.dir(m['toe_' + s][0].clone().sub(m['hee_' + s][0]));
      set('foot_' + s, this.frameQ(new V(toe.x, Math.min(0, toe.y * 0.3), toe.z), UP));
    }
    // racket: the captured racket's turn, in his right hand
    const X = this.dir(m.rk[1]).normalize(), N = this.dir(m.rk[2]); N.addScaledVector(X, -N.dot(X)).normalize();
    const hl = this.hand, F = this.fist(o);
    const Nw = N.clone().applyAxisAngle(X, rad(o.gripTurn)); // the palm behind the strings, turned by the grip
    const handQ = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Nw, new V().crossVectors(X, Nw)).multiply(new THREE.Matrix4().makeBasis(F.A, F.U, new V().crossVectors(F.A, F.U)).transpose()));
    const k = this.armLen / this.moArm, model = racket.children[0];
    // the racket goes where the captured racket went (its butt kept where it was from his wrist);
    // the hand takes it there, and the arm reaches for the hand
    const Sr = wp(B.upperarm_r), Wc = Sr.clone().add(this.dir(m.wri_r[0].clone().sub(m.sho_r[0])).multiplyScalar(this.sc * k));
    const buttEnd = Wc.clone().add(this.dir(m.rk[0].clone().sub(m.wri_r[0])).multiplyScalar(this.sc));
    const Hp = buttEnd.clone().addScaledVector(X, -(0.012 - o.cap)), Wr = Hp.clone().sub(F.Cp.clone().applyQuaternion(handQ));
    // his own grip puts the wrist a little further from the shoulder than the worked-out fist did. Where the arm, dead straight,
    // would come up short of the handle, the shoulder goes with the reach: the collarbone turns toward the hand, by 25° at most
    if (this.grip && B.clavicle_r) {
      const C = wp(B.clavicle_r), L = this.armLen * 0.998, arm = Sr.clone().sub(C);
      if (Sr.distanceTo(Wr) > L) {
        const ax = new V().crossVectors(arm, Wr.clone().sub(C));
        if (ax.lengthSq() > 1e-10) { ax.normalize(); let lo = 0, hi = rad(25);
          for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (arm.clone().applyAxisAngle(ax, mid).add(C).distanceTo(Wr) > L) lo = mid; else hi = mid; }
          turnWorld(B.clavicle_r, ax, hi); this.give = hi; }
      } else this.give = 0;
    }
    for (const s of ['r', 'l']) {
      const S = wp(B['upperarm_' + s]), W = s === 'r' ? Wr.clone() : S.clone().add(this.dir(m['wri_' + s][0].clone().sub(m['sho_' + s][0])).multiplyScalar(this.sc * k));
      const E = S.clone().add(this.dir(m['elb_' + s][0].clone().sub(m['sho_' + s][0])).multiplyScalar(this.sc * k));
      twoBone(B['upperarm_' + s], B['lowerarm_' + s], B['hand_' + s], W, E.clone().addScaledVector(E.clone().sub(S.clone().lerp(W, 0.5)).normalize(), 0.3));
      if (s === 'r') {
        // the forearm takes the hand's turn about its own length (it is the forearm that rolls, not the wrist)
        const Ax = wp(B.hand_r).sub(wp(B.lowerarm_r)).normalize();
        const want = hl.palm.clone().applyQuaternion(handQ), now = hl.palm.clone().applyQuaternion(wq(B.hand_r));
        const fl = (v) => v.addScaledVector(Ax, -v.dot(Ax)).normalize(), a1 = fl(now), a2 = fl(want);
        turnWorld(B.lowerarm_r, Ax, Math.atan2(Ax.dot(new V().crossVectors(a1, a2)), a1.dot(a2)) * o.roll);
        setWorldQ(B.hand_r, handQ);
      }
      else { const hd = this.dir(m.hnd_l[0].clone().sub(m.wri_l[0])); aim(B.hand_l, wp(B.middle_01_l).sub(wp(B.hand_l)), hd); this.curl('l', 0.35); }
    }
    // the racket where the hand holds it: the handle runs through the hollow of the closed fist,
    // the butt cap just past the little finger
    for (const [n, q] of Object.entries(F.pose)) B[n].quaternion.copy(q);
    B.hand_r.updateMatrixWorld(true);
    if (model) {
      racket.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, new V().crossVectors(N, X), N));
      racket.position.copy(buttEnd).addScaledVector(X, -model.userData.butt); // the cap flush with the edge of the little finger
      racket.updateMatrixWorld(true);
      this.headNow = racket.position.clone().addScaledVector(X, model.userData.butt + 0.515);
    }
  }
  // The far-side player, chasing: the same man, no capture, a run built from his own bones. He waits in
  // the ready position, pushes off to his right and back toward the corner the ball is heading for,
  // reaches out with the racket as it goes past, and carries on out of the way.
  // o: { x, z (start), start (loop time he pushes off), speed (m per loop second), reach (loop time of
  // the reach) } plus the grip settings; path(t) gives { p, v } on the ground.
  runPose(o, g, racket, t, path, ballAt) {
    if (!this.ready) return;
    this.root.visible = o.show; if (!o.show) return;
    const B = this.B;
    for (const [b, [p, q]] of this.rest) { b.position.copy(p); b.quaternion.copy(q); }
    this.root.position.set(0, 0, 0); this.root.quaternion.identity(); this.root.updateMatrixWorld(true);
    const set = (n, q) => setWorldQ(B[n], q.clone().multiply(this.restQ[n]));
    const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
    const { p: G, v: vel, s: dist } = path(t), speed = vel.length();
    const kRun = sm(0.15, 0.85, speed / o.speed), toNet = new V(0, 0, 1);
    const fwd = toNet.clone().lerp(speed > 1e-3 ? vel.clone().normalize() : toNet, kRun).setY(0).normalize();
    const right = new V().crossVectors(fwd, UP).normalize(); // his right
    const ball = ballAt(t, new V()), toBall = ball.clone().sub(G).setY(0).normalize();
    const kReach = sm(o.reach - 0.35, o.reach, t) * (1 - sm(o.reach + 0.25, o.reach + 0.6, t));
    // the stride: cadence and step length grow with speed; the phase follows the distance run
    const step = 0.5 + 0.8 * kRun, ph = dist / step * Math.PI; // one step per half turn; a sprinter's step is about 1.3 m
    // v2: the run is a captured one (this.run: one cycle of a jog, from the right foot's strike, in his own frame: forward, up,
    // right). Where he is in the cycle follows the distance run, so a planted foot stays where it landed at any speed.
    const R = this.run, sc = R ? this.legLen / R.leg : 1, as = R ? this.armLen / R.arm : 1, cu = R ? dist / (R.stride * sc) : 0, kG = sm(0.02, 0.4, kRun);
    const smp = (key) => { const a = R[key], x = ((cu % 1) + 1) % 1 * R.n, i = Math.floor(x) % R.n, j = (i + 1) % R.n, w = x - Math.floor(x);
      return typeof a[i] === 'number' ? a[i] + (a[j] - a[i]) * w : new V(a[i][0] + (a[j][0] - a[i][0]) * w, a[i][1] + (a[j][1] - a[i][1]) * w, a[i][2] + (a[j][2] - a[i][2]) * w); };
    const W = (v, k = 1) => fwd.clone().multiplyScalar(v.x * k).addScaledVector(UP, v.y * k).addScaledVector(right, v.z * k);
    const split = Math.exp(-Math.pow((t - o.split) / 0.12, 2)); // the split step as the far player hits
    // trunk: crouched ready, leaning into the run, turned toward the ball as he reaches
    const crouch = 0.1 * (1 - kRun) + 0.27 * kRun + 0.05 * kReach, bob = 0.04 * kRun * Math.abs(Math.cos(ph)) + 0.06 * split; // low, driving, like the near player through his swing
    const lean = rad(8 + (R ? 0 : 26) * kRun + 4 * kReach), face = fwd.clone().lerp(toBall, 0.6 * kReach).normalize();
    const tilt = (f) => { const ff = f.clone().multiplyScalar(Math.cos(lean)).addScaledVector(UP, -Math.sin(lean)); return this.frameQ(ff, UP.clone().multiplyScalar(Math.cos(lean)).addScaledVector(f, Math.sin(lean))); };
    const qp = this.frameQ(fwd, UP), qt = tilt(face.clone().lerp(fwd, 0.3).normalize());
    if (R) { const pu = W(smp('pel_u')), pr = W(smp('pel_r')), cu2 = W(smp('chest_u')), cr = W(smp('chest_r')); // the hips and the chest as the runner carried them
      qp.slerp(this.frameQ(new V().crossVectors(pu, pr), pu), kRun); qt.slerp(this.frameQ(new V().crossVectors(cu2, cr), cu2), kRun * (1 - 0.6 * kReach)); }
    const hip = new V(G.x, R ? (this.hipC.y - 0.1) * (1 - kRun) + (this.footH + smp('hip') * sc) * kRun - 0.05 * kReach + 0.06 * split : this.hipC.y - crouch + bob, G.z);
    B.pelvis.position.copy(B.pelvis.parent.worldToLocal(hip.clone().add(this.pelRest.clone().sub(this.hipC).applyQuaternion(qp))));
    B.pelvis.updateMatrixWorld(true);
    set('pelvis', qp); set('spine_01', qp.clone().slerp(qt, 0.34)); set('spine_02', qp.clone().slerp(qt, 0.67)); set('spine_03', qt);
    const look = ball.clone().sub(wp(B.head)).normalize(), qh = this.frameQ(look, UP);
    set('neck_01', qt.clone().slerp(qh, 0.5)); set('head', qh);
    // legs: in the ready stance the feet sit apart; running, each foot plants under him and swings through
    const plant = (td) => path(Math.max(-1, td)).p;
    for (const [s, sg, off] of [['l', -1, 0], ['r', 1, Math.PI]]) {
      const a = ph + off, cyc = Math.floor(a / (2 * Math.PI)), u = a / (2 * Math.PI) - cyc; // u: 0..0.38 on the ground, then in the air
      const side = right.clone().multiplyScalar(sg * (0.17 * (1 - kRun) + 0.09 * kRun));
      let A, inAir = 0;
      if (kRun < 0.02) A = G.clone().add(side).setY(this.footH);
      else {
        // where this foot lands: under the body a little ahead of the hips, read from the path at that moment
        const tOf = (cy) => { let lo = t - 3, hi = t + 3; const want = (cy * 2 * Math.PI - off + 0.19 * 2 * Math.PI) / Math.PI * step;
          for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (path(m).s < want) lo = m; else hi = m; } return lo; };
        const P0 = plant(tOf(cyc)), P1 = plant(tOf(cyc + 1));
        const air = Math.min(1, Math.max(0, (u - 0.38) / 0.62)), lift = Math.sin(air * Math.PI) * (0.1 + 0.22 * kRun) + Math.max(0, Math.sin(air * Math.PI * 1.6 - 0.4)) * 0.2 * kRun;
        inAir = u < 0.38 ? 0 : sm(0, 0.2, air) * (1 - sm(0.8, 1, air)) * sm(0.02, 0.4, kRun);
        A = (u < 0.38 ? P0.clone() : P0.clone().lerp(P1, air * air * (3 - 2 * air))).add(side).setY(this.footH + lift);
        A.lerp(G.clone().add(side).setY(this.footH), 1 - sm(0.02, 0.4, kRun));
      }
      A.y += 0.06 * split;
      const K = hip.clone().lerp(A, 0.5).addScaledVector(fwd, 0.4).addScaledVector(right, sg * 0.05);
      if (R) { const g0 = G.clone().setY(this.footH); A.lerp(g0.clone().add(W(smp('ank_' + s), sc)), kG); A.y = Math.max(A.y, this.footH); K.lerp(g0.add(W(smp('kne_' + s), sc)).addScaledVector(fwd, 0.3), kG); }
      twoBone(B['thigh_' + s], B['calf_' + s], B['foot_' + s], A, K);
      // the foot: flat on the court while it's down; in the air it hangs off the shin as an ankle
      // lets it, square to the shin and pointed a little, never twisted out
      const flat = this.frameQ(fwd.clone().addScaledVector(right, sg * 0.08).normalize(), UP);
      // the toes point off the front of the shin, the side the knee juts out on, then pointed 18° down the shin
      const Hh = wp(B['thigh_' + s]), Kk = wp(B['calf_' + s]), Aa = wp(B['foot_' + s]), shinUp = Kk.clone().sub(Aa).normalize();
      const ha = Aa.clone().sub(Hh), front = Kk.clone().sub(Hh).addScaledVector(ha, -Kk.clone().sub(Hh).dot(ha) / ha.lengthSq());
      const toe = front.lengthSq() > 1e-4 ? front.normalize() : fwd.clone(); toe.lerp(fwd, front.length() > 0.03 ? 0 : 1);
      toe.addScaledVector(shinUp, -toe.dot(shinUp)).normalize();
      const hang = this.frameQ(toe.clone().multiplyScalar(Math.cos(rad(18))).addScaledVector(shinUp, -Math.sin(rad(18))).normalize(), shinUp);
      if (R) { // the foot as the runner's: heel down first, rolling onto the toe, trailing as it leaves
        const d = smp('toe_' + s).sub(smp('ank_' + s)), pt = Math.asin(d.y / d.length()) - R.flat, dH = fwd.clone().multiplyScalar(d.x).addScaledVector(right, d.z).normalize();
        set('foot_' + s, flat.clone().slerp(this.frameQ(dH.clone().multiplyScalar(Math.cos(pt)).addScaledVector(UP, Math.sin(pt)), UP.clone().multiplyScalar(Math.cos(pt)).addScaledVector(dH, -Math.sin(pt))), kG)); }
      else set('foot_' + s, flat.clone().slerp(hang, inAir));
    }
    // the racket in his right hand: up in front, ready; pumping as he runs; out toward the ball as he reaches
    const Sr = wp(B.upperarm_r), Sl = wp(B.upperarm_l), down = new V(0, -1, 0), sw = (R ? Math.max(-1, Math.min(1, -(smp('wri_r').x - 0.05) / 0.2)) : Math.sin(ph)) * kRun;
    let Wr = hip.clone().addScaledVector(fwd, 0.38).addScaledVector(right, 0.12).setY(hip.y + 0.08);
    Wr.lerp(R ? Sr.clone().add(W(smp('wri_r'), as)) : Sr.clone().addScaledVector(down, 0.42).addScaledVector(fwd, 0.15 - 0.32 * sw).addScaledVector(right, 0.12), kRun);
    const toB = ball.clone().sub(Sr).normalize();
    Wr.lerp(Sr.clone().addScaledVector(toB, this.armLen * 0.97), kReach);
    let X = fwd.clone().multiplyScalar(0.85).addScaledVector(UP, 0.45).addScaledVector(right, -0.15).normalize(); // head toward the net, up a touch
    X.lerp(UP.clone().multiplyScalar(0.75).addScaledVector(fwd, 0.55 - 0.3 * sw).addScaledVector(right, 0.2).normalize(), kRun).normalize();
    X.lerp(toB.clone().addScaledVector(UP, 0.15).normalize(), kReach).normalize();
    const N = right.clone().negate().addScaledVector(X, right.dot(X)).normalize(); // the face square to his side
    const F = this.fist(g), Nw = N.clone().applyAxisAngle(X, rad(g.gripTurn));
    const handQ = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Nw, new V().crossVectors(X, Nw)).multiply(new THREE.Matrix4().makeBasis(F.A, F.U, new V().crossVectors(F.A, F.U)).transpose()));
    const Hp = Wr.clone().add(F.Cp.clone().applyQuaternion(handQ)), buttEnd = Hp.clone().addScaledVector(X, 0.012 - g.cap);
    const pR = Sr.clone().lerp(Wr, 0.5).addScaledVector(fwd, -0.3).addScaledVector(right, 0.25).add(new V(0, -0.2, 0));
    if (R) pR.lerp(Sr.clone().add(W(smp('elb_r'), as)).addScaledVector(fwd, -0.15), kRun * (1 - kReach));
    twoBone(B.upperarm_r, B.lowerarm_r, B.hand_r, Wr, pR);
    { const Ax = wp(B.hand_r).sub(wp(B.lowerarm_r)).normalize(), want = this.hand.palm.clone().applyQuaternion(handQ), now = this.hand.palm.clone().applyQuaternion(wq(B.hand_r));
      const fl = (v) => v.addScaledVector(Ax, -v.dot(Ax)).normalize(), a1 = fl(now), a2 = fl(want);
      turnWorld(B.lowerarm_r, Ax, Math.atan2(Ax.dot(new V().crossVectors(a1, a2)), a1.dot(a2)) * g.roll); setWorldQ(B.hand_r, handQ); }
    for (const [n, q] of Object.entries(F.pose)) B[n].quaternion.copy(q);
    B.hand_r.updateMatrixWorld(true);
    const model = racket.children[0];
    if (model) {
      racket.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, new V().crossVectors(N, X), N));
      racket.position.copy(buttEnd).addScaledVector(X, -model.userData.butt); racket.updateMatrixWorld(true);
    }
    // left hand: on the throat in the ready position, pumping as he runs, out for balance as he reaches
    const throat = buttEnd.clone().addScaledVector(X, 0.36);
    let Wl = throat.clone();
    Wl.lerp(R ? Sl.clone().add(W(smp('wri_l'), as)) : Sl.clone().addScaledVector(down, 0.4).addScaledVector(fwd, 0.15 + 0.36 * sw).addScaledVector(right, -0.1), kRun);
    Wl.lerp(Sl.clone().addScaledVector(toB, -0.35).addScaledVector(down, 0.35), kReach);
    const pL = Sl.clone().lerp(Wl, 0.5).addScaledVector(fwd, -0.3).addScaledVector(right, -0.25).add(new V(0, -0.2, 0));
    if (R) pL.lerp(Sl.clone().add(W(smp('elb_l'), as)).addScaledVector(fwd, -0.15), kRun * (1 - kReach));
    twoBone(B.upperarm_l, B.lowerarm_l, B.hand_l, Wl, pL);
    this.curl('l', 0.45 + 0.3 * (1 - kRun));
    this.swing(t, g.sway ?? 1);
  }
  // The closed hand, posed once and held: each finger bends on its own hinge by fixed angles
  // (knuckle, middle joint, end joint), all scaled until the loop the fingers make fits a
  // 35 mm handle plus the flesh of the fingers. Returns, in the hand's own space, the handle's
  // axis (A, little finger to index), the palm's side of it (U) and where the little finger's
  // loop is centred (Cp).
  fist(o) {
    if (this.grip) { // the grip set by hand takes the place of the one worked out below
      const key = 'grip' + [o.gripTurn, o.cap].join(); if (this.fistKey === key) return this.fistV;
      const g = this.grip; this.grip = null; this.fistKey = null; const auto = this.fist(o); this.grip = g; // the worked-out one is still read, for its numbers
      this.fistV = { ...auto, ...this.gripFist(o) }; this.fistKey = key; return this.fistV;
    }
    const key = [o.tight, o.tilt].join(); if (this.fistKey === key) return this.fistV;
    const B = this.B, FS = ['index', 'middle', 'ring', 'pinky'], ANG = { index: [62, 88, 55], middle: [70, 95, 60], ring: [74, 95, 58], pinky: [78, 92, 52], thumb: [18, 32, 30] };
    const names = [...FS, 'thumb'].flatMap((f) => [1, 2, 3].map((i) => `${f}_0${i}_r`)).filter((n) => B[n]);
    const hqi = wq(B.hand_r).invert(), h = wp(B.hand_r), L = (w) => w.clone().sub(h).applyQuaternion(hqi);
    const palmW = this.hand.palm.clone().negate().applyQuaternion(wq(B.hand_r)); // hand.palm points out of the back of the hand: fingers close the other way
    const tipOf = (f) => { const a = wp(B[`${f}_02_r`]), c = wp(B[`${f}_03_r`]); return c.clone().addScaledVector(c.clone().sub(a).normalize(), a.distanceTo(c) * 0.8); };
    const pose = (kk, only, keep) => {
      if (!keep) { for (const n of names) B[n].quaternion.copy(this.restL[n]); B.hand_r.updateMatrixWorld(true); }
      for (const f of only ? [only] : [...FS, 'thumb']) for (let i = 1; i <= 3; i++) {
        const b = B[`${f}_0${i}_r`]; if (!b) continue;
        const c = i < 3 ? wp(B[`${f}_0${i + 1}_r`]) : tipOf(f), d = c.sub(wp(b)).normalize();
        turnWorld(b, new V().crossVectors(d, palmW).normalize(), rad(ANG[f][i - 1]) * (f === 'thumb' ? Math.min(kk, 1) : kk));
      }
    };
    const circ = (a, b, c) => { const ab = b.clone().sub(a), ac = c.clone().sub(a), n = new V().crossVectors(ab, ac), n2 = n.lengthSq();
      return a.clone().add(new V().crossVectors(n, ab).multiplyScalar(ac.lengthSq()).add(new V().crossVectors(ac, n).multiplyScalar(ab.lengthSq())).multiplyScalar(1 / (2 * n2))); };
    const fit = () => { const C = {}; let r = 0; for (const f of FS) { const a = wp(B[`${f}_01_r`]), b = wp(B[`${f}_02_r`]), t = tipOf(f); C[f] = circ(a, b, t); r += C[f].distanceTo(b) / FS.length; } return { C, r }; };
    // the handle across the palm, as a hand holds it: on the diagonal from the heel of the hand (little
    // finger side) to the base of the index finger, a handle's radius plus the palm's flesh off the bones
    for (const n of names) B[n].quaternion.copy(this.restL[n]); B.hand_r.updateMatrixWorld(true);
    const pp = this.hand.palm.clone().negate(), lift = 0.0175 + 0.011;
    const heel = this.hand.lat.clone().multiplyScalar(-0.03).addScaledVector(this.hand.fing, 0.045).addScaledVector(pp, lift);
    const idx = L(wp(B.index_01_r).lerp(wp(B.index_02_r), 0.25)).addScaledVector(pp, lift);
    let A = idx.clone().sub(heel).normalize();
    // tilted in the palm toward the knuckle line, so the handle runs down the tube the curled fingers make
    const tA = (sg) => A.clone().applyAxisAngle(pp, sg * rad(o.tilt)), lat = this.hand.lat;
    A = tA(1).dot(lat) > tA(-1).dot(lat) ? tA(1) : tA(-1);
    const U0 = this.hand.palm.clone(), U = U0.addScaledVector(A, -U0.dot(A)).normalize();
    // each finger closes forward, all its joints together, until its tip meets the handle
    const r = 0.0175 + 0.008 + o.tight, hqw = wq(B.hand_r), Hw = h.clone().add(heel.clone().applyQuaternion(hqw)), Aw = A.clone().applyQuaternion(hqw);
    const off = (p) => { const d = p.clone().sub(Hw); return d.addScaledVector(Aw, -d.dot(Aw)).length(); };
    const kks = {};
    for (const f of FS) { let best = { e: 1e9, kk: 1 };
      for (let kk = 0.3; kk <= 1.6; kk += 0.025) { pose(kk, f); const e = Math.abs(off(tipOf(f)) - r) + Math.max(0, r - off(wp(B[`${f}_02_r`]))) * 4; if (e < best.e) best = { e, kk }; }
      kks[f] = best.kk; }
    kks.index = Math.max(kks.index, kks.middle * 0.95); // the index wraps round too, no trigger finger
    for (const n of names) B[n].quaternion.copy(this.restL[n]); B.hand_r.updateMatrixWorld(true);
    for (const f of FS) pose(kks[f], f, true); pose(Math.min(1, kks.middle), 'thumb', true);
    const best = { kk: kks.middle, r, C: {} };
    const pose0 = {}; for (const n of names) pose0[n] = B[n].quaternion.clone();
    this.fistKey = key; this.fistV = { A, U, Cp: heel, pose: pose0, kk: best.kk, r: best.r, kks };
    return this.fistV;
  }
  // Each finger bone's own axes, read once with the fingers at rest: closing (toward the palm), sideways, and along itself.
  handAxes() {
    if (this.axes) return this.axes;
    const B = this.B, DG = ['thumb', 'index', 'middle', 'ring', 'pinky'];
    const names = DG.flatMap((f) => [1, 2, 3].map((i) => `${f}_0${i}_r`)), was = names.map((n) => B[n].quaternion.clone());
    for (const n of names) B[n].quaternion.copy(this.restL[n]); B.hand_r.updateMatrixWorld(true);
    const hq = wq(B.hand_r), n = this.hand.palm.clone().negate().applyQuaternion(hq), lat = this.hand.lat.clone().applyQuaternion(hq); // out of the palm; little finger to index
    const pad = wp(B.middle_01_r).addScaledVector(n, 0.04), ax = {}; // the thumb's last two joints close toward here: in front of the palm, under the middle finger
    for (const f of DG) for (let i = 1; i <= 3; i++) {
      const key = `${f}_0${i}_r`, b = B[key], kid = i < 3 ? B[`${f}_0${i + 1}_r`] : b.children.find((c) => c.isBone);
      const p = wp(b), d = (kid ? wp(kid).sub(p) : p.clone().sub(wp(B[`${f}_0${i - 1}_r`]))).normalize(), qi = wq(b).invert(), loc = (v) => v.clone().applyQuaternion(qi).normalize();
      let flex = new V().crossVectors(d, n).normalize();
      if (f === 'thumb' && i > 1) { const t = pad.clone().sub(p); flex = new V().crossVectors(d, t.addScaledVector(d, -t.dot(d)).normalize()).normalize(); }
      const sd = Math.sign(new V().crossVectors(n, d).dot(lat)) || 1; // sideways: + toward the thumb (the thumb itself: + across the palm, toward the fingers)
      ax[key] = { flex: loc(flex), side: loc(n.clone().multiplyScalar(f === 'thumb' ? -sd : sd)), twist: loc(d) };
    }
    names.forEach((nm, i) => B[nm].quaternion.copy(was[i])); B.hand_r.updateMatrixWorld(true);
    return (this.axes = ax);
  }
  // A hand set joint by joint (degrees from the fingers straight): every finger bone's turn, by name.
  gripQuats(h) {
    const AX = this.handAxes(), R = (axis, deg) => new Q().setFromAxisAngle(axis, rad(deg)), out = {};
    for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      const v = h[f], n = (i) => `${f}_0${i}_r`, a = (i) => AX[n(i)], q = this.restL[n(1)].clone();
      if (f === 'thumb') q.multiply(R(a(1).side, v.x)).multiply(R(a(1).flex, v.a)).multiply(R(a(1).twist, v.w)); else q.multiply(R(a(1).side, v.s)).multiply(R(a(1).flex, v.k));
      out[n(1)] = q; out[n(2)] = this.restL[n(2)].clone().multiply(R(a(2).flex, v.m)); out[n(3)] = this.restL[n(3)].clone().multiply(R(a(3).flex, v.t));
    }
    return out;
  }
  // The hand's own frame, in hand space: e1 across the palm (little finger to index), e3 out of the palm, e2 square to both; G where
  // the racket's grip point sits with every seat value at 0 (0.8 of the way from the wrist to the middle knuckle, 30 mm in front of the
  // palm's bones); Bq the frame as a turn.
  handFrame() {
    const B = this.B, e1 = this.hand.lat.clone(), e3 = this.hand.palm.clone().negate(), e2 = new V().crossVectors(e3, e1).normalize();
    const G = wp(B.middle_01_r).sub(wp(B.hand_r)).applyQuaternion(wq(B.hand_r).invert()).multiplyScalar(0.8).addScaledVector(e3, 0.03);
    return { e1, e2, e3, f: this.hand.fing.clone(), G, Bq: new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e1, e2, e3)) };
  }
  // The racket in the hand, from the six seat values: its turn and its grip point, both in hand space.
  seat(e) {
    const F = this.handFrame(), q = F.Bq.clone().multiply(new Q().setFromEuler(new THREE.Euler(rad(e.roll), rad(e.tilt), rad(e.yaw), 'ZYX'))); // roll about the handle itself, then tilt, then the swing in the palm
    return { q, P: F.G.clone().addScaledVector(F.e1, e.along / 1000).addScaledVector(F.e3, -e.deep / 1000).addScaledVector(F.f, e.side / 1000), F };
  }
  // The grip set by hand, in the terms the poses read: the handle's axis (A), the side of it the strings' back faces (U), the point
  // of the hand that sits 12 mm past the butt (Cp), and the fingers.
  gripFist(o) {
    const { q, P } = this.seat(this.grip.seat), A = new V(1, 0, 0).applyQuaternion(q), Nz = new V(0, 0, 1).applyQuaternion(q);
    return { A, U: Nz.applyAxisAngle(A, rad(o.gripTurn)), Cp: P.addScaledVector(A, -(GRIP_AT + 0.012 - o.cap)), pose: this.gripQuats(this.grip) };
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
