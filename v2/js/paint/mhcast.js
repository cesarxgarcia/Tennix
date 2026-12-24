// The film's two players, drawn live in the loop: Unreal's body (body, face, shirt and shorts on one skeleton), the grip and the
// movement the film has, and the shoes. Their files (mh/player.glb, mh/shoes.glb, mh/p1/, mh/<far>/) are on this Mac only: not in the public repo.
// run.i16: for each frame the loop shows him in (60 a second on screen; J.f0 is the first, J.nf how many) and each bone, how the bone has moved
// from the bind pose (place, then turn), in the page's metres, as 16-bit numbers: a place is the number / 2000, a turn the number / 32767. Each bone's place in the world is written straight from it; between two frames it is blended.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const HIDE = /saliva|eyeshell|eyelashes|eyeEdge|cartilage|LOD/;
const KIT = { near: { outfit_short: '#efefea', outfit_shirt: '#ecece6' }, far: { outfit_short: '#1f2b45', outfit_shirt: '#efefea' } }; // as in the film (the file's two names are the wrong way round: outfit_short is the shirt)
const SHOE_ON = { heel: 'foot', toe: 'ball', sock: 'calf', ankle: 'foot' }; // which bone carries each part of a shoe
export const NEAR_LAST = 26; // the near player is in the picture up to this frame, as in the film
export const WALK_FIRST = 118; // the people outside the fence are in the picture from this frame, as in the film
// the three people outside the fence: the same body, each at their own height (k), 45 cm off the fence as in the film (x), in their own shirt and shorts; two carry the court's racket bag
const WALKERS = [{ d: 'w1', k: 1, x: 0.45, kit: { outfit_short: '#f2f2ee', outfit_shirt: '#27314a' }, bag: { body: '#2b2d31', trim: '#b8c43a', tilt: -18 } },
  { d: 'w2', k: 0.922, x: -0.45, kit: { outfit_short: '#7d8791', outfit_shirt: '#23252a' }, bag: { body: '#1d2a44', trim: '#e9ebee', tilt: 18 } },
  { d: 'w3', k: 0.967, x: 0.45, kit: { outfit_short: '#3f6f5a', outfit_shirt: '#d8d4c8' } }];

export async function makeCast(scene, far = 'now') {
  const url = (n) => new URL('../../mh/' + n, import.meta.url).href, L = new GLTFLoader();
  const data = async (d) => { const [a, b] = await Promise.all([fetch(url(d + '/run.json')), fetch(url(d + '/run.i16'))]); if (!a.ok || !b.ok) throw new Error('no ' + d); return { J: await a.json(), run: new Int16Array(await b.arrayBuffer()) }; };
  const [gltf, shoes, d1, d2] = await Promise.all([L.loadAsync(url('player.glb')), L.loadAsync(url('shoes.glb')), data('p1'), data(far)]);
  const UP = new THREE.Vector3(0, 1, 0), v = () => new THREE.Vector3();
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), p2 = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);

  function body(g, { J, run }, kit, place = null, bagOf = null) {
    const NB = J.names.length, B = {}, root = new THREE.Group(); root.add(g); scene.add(root);
    g.traverse((o) => { if (o.isBone) B[o.name] = o;
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const own = (x) => { const c = x.clone(); if (HIDE.test(c.name)) c.visible = false; if (kit[c.name]) { c.color.set(kit[c.name]); c.roughness = 0.85; } c.metalness = 0; return c; };
        o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); } });
    root.updateMatrixWorld(true);
    const bones = J.names.map((n) => B[n] || null), rest = bones.map((b) => (b ? b.matrixWorld.clone() : null)), ix = Object.fromEntries(J.names.map((n, i) => [n, i]));
    for (const b of Object.values(B)) { b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; } // each bone's place in the world is written below, not worked out from its parent
    // the shoes: each part rides one bone, in that bone's own frame as Unreal has it
    const parts = [];
    for (const n of shoes.scene.children) { const [part, side] = n.name.split('_'), bn = SHOE_ON[part] + '_' + side, r = J.ref && J.ref[bn]; if (!r || ix[bn] == null) continue;
      const o = n.clone(true); o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; } }); o.matrixAutoUpdate = false; root.add(o);
      parts.push({ o, i: ix[bn], ref: new THREE.Matrix4().compose(new THREE.Vector3(r[0], r[1], r[2]), new THREE.Quaternion(r[3], r[4], r[5], r[6]), one) }); }
    let o0 = 0, o1 = 0, u = 0, bag = null;
    const at = (i) => { const a = o0 + i * 7, b = o1 + i * 7; p.set(run[a], run[a + 1], run[a + 2]).multiplyScalar(1 / 2000); q.set(run[a + 3], run[a + 4], run[a + 5], run[a + 6]).normalize();
      if (u > 0) { p.lerp(p2.set(run[b], run[b + 1], run[b + 2]).multiplyScalar(1 / 2000), u); q.slerp(q2.set(run[b + 3], run[b + 4], run[b + 5], run[b + 6]).normalize(), u); }
      if (ext) { const w = 1 - eph, j = i * 3, k = i * 4; p.x += ext * C.d[0] + eP[j] * w; p.y += ext * C.d[1] + eP[j + 1] * w; p.z += ext * C.d[2] + eP[j + 2] * w;
        q.premultiply(q2.set(0, 0, 0, 1).slerp(q3.set(eQ[k], eQ[k + 1], eQ[k + 2], eQ[k + 3]), w)); }
      return m.compose(p, q, one); };
    const A = J.f0 || 0, Z = A + (J.nf || J.n) - 1;
    // Past his last frame a walker keeps walking (J.cyc: his stride is T frames long and carries him d): the last stride is played again,
    // moved on by d each time; the small gap between its two ends (eP, eQ) is spread over the stride, so there is no step where it joins.
    const C = J.cyc || null, q3 = new THREE.Quaternion(); let ext = 0, eph = 0, eP = null, eQ = null;
    const seam = () => { eP = new Float32Array(NB * 3); eQ = new Float32Array(NB * 4); const pa = v(), pb = v(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
      const rd = (f, i, P, Q) => { const a = (f - A) * NB * 7 + i * 7; P.set(run[a], run[a + 1], run[a + 2]).multiplyScalar(1 / 2000); Q.set(run[a + 3], run[a + 4], run[a + 5], run[a + 6]).normalize(); };
      for (let i = 0; i < NB; i++) { rd(Z, i, pa, qa); rd(Z - C.T, i, pb, qb); eP[i * 3] = pa.x - pb.x - C.d[0]; eP[i * 3 + 1] = pa.y - pb.y - C.d[1]; eP[i * 3 + 2] = pa.z - pb.z - C.d[2];
        qa.multiply(qb.invert()); eQ[i * 4] = qa.x; eQ[i * 4 + 1] = qa.y; eQ[i * 4 + 2] = qa.z; eQ[i * 4 + 3] = qa.w; } };
    const frames = (fr) => { let f = Math.max(A, fr); ext = 0;
      if (f > Z) { if (C) { if (!eP) seam(); const o = f - Z; ext = Math.floor(o / C.T) + 1; const g = o - (ext - 1) * C.T; eph = g / C.T; f = Z - C.T + g; } else f = Z; }
      const f0 = Math.floor(f), f1 = Math.min(Z, f0 + 1); u = f - f0; o0 = (f0 - A) * NB * 7; o1 = (f1 - A) * NB * 7; return [f0, f1]; };
    return { root, J, B,
      hip(out) { return out.setFromMatrixPosition(B.pelvis.matrixWorld); }, // where he is, after pose()
      pose(fr) { frames(fr);
        for (let i = 0; i < NB; i++) if (bones[i]) { const w = bones[i].matrixWorld.multiplyMatrices(at(i), rest[i]); if (place) w.premultiply(place); }
        for (const s of parts) { s.o.matrix.multiplyMatrices(at(s.i), s.ref); if (place) s.o.matrix.premultiply(place); s.o.matrixWorldNeedsUpdate = true; }
        if (bagOf) { const sp = B.spine_03.matrixWorld;
          if (!bag) { // the bag is set on his back once, as the film does it: its underside on his back (25 cm behind the bone, 6 cm up, times his height), its length up his back, leaning across it; from then on it rides the bone
            const o = bagOf.o, k = bagOf.k, l = v().setFromMatrixPosition(B.upperarm_l.matrixWorld), r = v().setFromMatrixPosition(B.upperarm_r.matrixWorld), side = l.sub(r).setY(0).normalize(), fwd = v().crossVectors(side, UP).normalize();
            const R0 = new THREE.Matrix4().makeBasis(side, fwd.clone().negate(), v().crossVectors(side, fwd.clone().negate())), lean = new THREE.Matrix4().makeRotationAxis(fwd, bagOf.tilt * Math.PI / 180);
            const c = new THREE.Box3().setFromObject(o).getCenter(v()), tgt = v().setFromMatrixPosition(sp).addScaledVector(fwd, -0.25 * k).addScaledVector(UP, 0.06 * k);
            const M = new THREE.Matrix4().makeTranslation(tgt.x, tgt.y, tgt.z).multiply(lean).multiply(R0).multiply(new THREE.Matrix4().makeScale(0.8 * k, 0.8 * k, 0.8 * k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
            bag = new THREE.Matrix4().copy(sp).invert().multiply(M); o.matrixAutoUpdate = false; root.add(o); }
          bagOf.o.matrix.multiplyMatrices(sp, bag); bagOf.o.matrixWorldNeedsUpdate = true; } },
      racket(fr, obj) { const [f0, f1] = frames(fr), a = J.racket[f0], b = J.racket[f1]; // his racket, where the film has it
        obj.position.set(a[0], a[1], a[2]).lerp(p2.set(b[0], b[1], b[2]), u); obj.quaternion.set(a[3], a[4], a[5], a[6]).slerp(q2.set(b[3], b[4], b[5], b[6]), u); } };
  }
  const near = body(gltf.scene, d1, KIT.near), farP = body(cloneSkinned(gltf.scene), d2, KIT.far);
  // the people outside the fence come after the two players are up, so they never hold the players back
  const out = { near, far: farP, frames: d1.J.n, walkers: [] };
  (async () => { const bagG = await L.loadAsync(url('bag.glb'));
    for (const w of WALKERS) { const D = await data(w.d); let bagOf = null;
      if (w.bag) { const o = bagG.scene.clone(true); o.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.frustumCulled = false; c.material = c.material.clone(); const n = c.material.name; if (/body/.test(n)) c.material.color.set(w.bag.body); if (/trim/.test(n)) c.material.color.set(w.bag.trim); } }); bagOf = { o, k: w.k, tilt: w.bag.tilt }; }
      const b = body(cloneSkinned(gltf.scene), D, w.kit, new THREE.Matrix4().makeTranslation(w.x, 0, 0).multiply(new THREE.Matrix4().makeScale(w.k, w.k, w.k)), bagOf); b.root.visible = false; out.walkers.push(b); } })().catch((e) => console.warn('walkers: ' + e.message));
  return out;
}
