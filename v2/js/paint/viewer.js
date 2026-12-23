// v2 viewer (?paint&view): one object alone in the middle of a plain stage, to turn round. Nothing of the court or the
// camera run: everything else in the scene is hidden and the loop's camera is replaced by one you drive.
// Pick the ball, the player or the racket; drag to turn, scroll to zoom, right-drag to slide.
// The objects are the page's own (same shapes, materials, sun and sky light). There is no timeline here: the loop is held
// still and its bar is hidden. The racket stands upright, handle down, when it is the one picked.
// The player stands in one of three poses, picked by button: Swing prep and Contact (his own, at 0.124 s and 0.288 s of the
// loop) and Run start (the far player's run at 0.74 s, shown on this same body). In each, his shirt and shorts are the ones
// simulated for that pose in Blender (player2/poses.glb), in place of the ones that bend with his skin.
// On the racket there are three more: Beam (the frame's depth, in mm), Flat (seen square on, with no perspective) and
// Speed 40% (the Head Speed's outline in black over it, at the same scale, butt to butt, when Flat is on).
// Hand: his right hand and the racket's grip alone (the arm cut at the forearm, the racket above the grip), to set the grip by hand:
// a slider for every finger joint, each held to the range a real joint has, and six for how the racket sits in the hand.
// What you picked, where you looked from, those three and the hand's pose are kept across reloads (localStorage tnxView2).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const W = window.__paint, KEY = 'tnxView2', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BACK = new THREE.Color('#7b7f85'), FOV = 30, FLAT = 1.5, BEAM0 = 18.5; // BEAM0: the frame's depth at the tip as the model is built, in mm // a plain mid grey: the black frame, the white strings and the yellow ball all read on it
let st = {}; try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
st.off = st.off || {};
const top = (o) => { while (o.parent && o.parent !== W.scene) o = o.parent; return o; };
const THINGS = {
  ball: { name: 'Ball', show: () => [W.ball] },
  player: { name: 'Player', show: () => [W.player.root, W.racket] }, // his racket stays in his hand
  racket: { name: 'Racket', show: () => [W.racket] },
  hand: { name: 'Hand', show: () => [W.player.root, W.racket] },
};
// the racket alone: stood up about the middle of its length, handle down, strings facing +z
const UP = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
function standRacket() {
  const g = W.racket, u = g.children[0] ? g.children[0].userData : null, m = V(u && u.tipX != null ? (u.tipX + u.butt) / 2 : 0.3, 0, 0);
  g.updateMatrixWorld(true); const mid = g.localToWorld(m.clone());
  g.quaternion.copy(UP); g.position.copy(mid).sub(m.multiply(g.scale).applyQuaternion(UP)); g.updateMatrixWorld(true);
}
// the middle and the size of what is shown, as it is posed now
const box = new THREE.Box3(), one = new THREE.Box3(), ball3 = new THREE.Sphere();
function measure() {
  if (sel === 'hand' && W.player.ready) { const B = W.player.B, c = B.hand_r.getWorldPosition(V()).lerp(B.middle_01_r.getWorldPosition(V()), 0.7); box.setFromCenterAndSize(c, V(0.23, 0.23, 0.23)); return box.getBoundingSphere(ball3); }
  box.makeEmpty();
  for (const r of THINGS[sel].show()) { r.updateMatrixWorld(true); r.traverse((o) => { if (!o.isMesh || !o.visible) return; if (o.isSkinnedMesh) o.computeBoundingBox(); else if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); one.copy(o.isSkinnedMesh ? o.boundingBox : o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.union(one); }); }
  return box.getBoundingSphere(ball3);
}
// how far back holds all of it: its height, or its width where the picture is narrower than it
const size = V(); function fit(fov = FOV) { box.getSize(size); const a = W.cam.aspect || 16 / 9; return (Math.max(size.y, Math.hypot(size.x, size.z) / a) / 2 / Math.tan(fov * Math.PI / 360) + Math.hypot(size.x, size.z) / 2) * 1.12; }
const flat = () => sel === 'racket' && !!st.flat; // square on, from so far back through so long a lens (1.5 degrees) that nothing narrows with distance
const vcam = new THREE.PerspectiveCamera(FOV, 1, 0.01, 600), ctl = new OrbitControls(vcam, W.renderer.domElement);
ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.minDistance = 0.05; ctl.maxDistance = 80; ctl.zoomSpeed = 1.1;
let sel = THINGS[st.sel] ? st.sel : 'racket', fresh = true, mid = V();
const keep = () => { st.sel = sel; if (!flat()) st.off[sel] = vcam.position.clone().sub(ctl.target).toArray().map((v) => +v.toFixed(4)); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ } };
const mark = (b, on) => { b.classList.toggle('on', on); b.style.background = on ? '#15171a' : ''; b.style.color = on ? '#fff' : ''; }; // the one that is on reads dark
function pick(k) { sel = k; fresh = true; for (const [q, b] of Object.entries(btns)) mark(b, q === k); if (typeof tools !== 'undefined') sync(); }
// the list: three buttons on the picture's top left corner
const frame = document.querySelector('#paint .pframe'), list = document.createElement('div'), btns = {};
list.style.cssText = 'position:absolute;top:10px;left:10px;z-index:6;display:flex;gap:6px';
for (const [k, o] of Object.entries(THINGS)) { const b = document.createElement('button'); b.textContent = o.name; b.addEventListener('click', () => pick(k)); list.appendChild(b); btns[k] = b; }
frame.appendChild(list);
// the racket's own three, under the list
const tools = document.createElement('div'), el = (t, p = {}) => Object.assign(document.createElement(t), p);
tools.style.cssText = 'position:absolute;top:40px;left:10px;z-index:6;display:flex;gap:8px;align-items:center;font:12px/1 system-ui,sans-serif;color:#fff';
const beamIn = el('input', { type: 'range', min: 14, max: 30, step: 0.5, title: 'The depth of the frame at the tip. 18.5 mm is the racket as built' }), beamOut = el('span'), flatBtn = el('button', { textContent: 'Flat', title: 'Square on, with no perspective' }), spdBtn = el('button', { textContent: 'Speed 40%', title: 'The Head Speed\'s outline in black over the racket, at the same scale' });
beamOut.style.cssText = 'font-family:ui-monospace,Menlo,monospace;min-width:52px'; beamIn.style.width = '130px';
tools.append(el('span', { textContent: 'Beam' }), beamIn, beamOut, flatBtn, spdBtn); frame.appendChild(tools);
// the player's three poses, under the list; no timeline
const POSES = { prep: { name: 'Swing prep', t: 0.124 }, contact: { name: 'Contact', t: 0.288 }, run: { name: 'Run start', t: 0.74, run: true } };
const pose = () => (POSES[st.pose] ? st.pose : 'contact'), poseRow = el('div'), poseBtns = {};
poseRow.style.cssText = 'position:absolute;top:40px;left:10px;z-index:6;display:flex;gap:6px';
for (const [k, o] of Object.entries(POSES)) { const b = poseBtns[k] = el('button', { textContent: o.name }); b.addEventListener('click', () => { st.pose = k; sync(); }); poseRow.appendChild(b); }
frame.appendChild(poseRow);
const bar = document.querySelector('#paint .pbar'); if (bar) bar.style.display = 'none';
// his shirt and shorts as simulated for each pose: plain meshes, set on him by his hips
let cloth = null, clothAt = null; const m4 = new THREE.Matrix4(), m4b = new THREE.Matrix4();
Promise.all([new GLTFLoader().loadAsync(new URL('../../player2/poses.glb', import.meta.url).href), fetch(new URL('../../player2/poses.json', import.meta.url)).then((r) => r.json())])
  .then(([g, j]) => { clothAt = Object.fromEntries(Object.entries(j).map(([k, o]) => [k, new THREE.Matrix4().fromArray(o.pelvis).invert()])); cloth = g.scene; cloth.matrixAutoUpdate = false; cloth.traverse((o) => { if (o.isMesh) { o.userData.posed = true; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } }); })
  .catch((e) => console.warn('the posed clothes did not load; he wears the ones that bend with his skin', e));
function dress(key) { // key: the pose shown, or null when the player isn't
  const pl = W.player; if (!cloth || !pl.ready) return;
  const shirt = [pl.mats.shirt].flat()[0], shorts = [pl.mats.shorts].flat()[0];
  if (cloth.parent !== pl.model) { pl.model.add(cloth); cloth.traverse((o) => { if (o.isMesh) o.material = /^shirt/.test(o.name) || /^shirt/.test(o.parent.name) ? shirt : shorts; }); }
  pl.model.traverse((o) => { if (o.isMesh && !o.userData.posed && (o.material === shirt || o.material === shorts)) o.visible = !key; });
  cloth.traverse((o) => { if (o.isMesh) o.visible = !!key && (o.name.includes('_' + key) || o.parent.name.includes('_' + key)); });
  if (!key) return;
  pl.model.updateMatrixWorld(true); cloth.matrix.copy(m4.copy(pl.model.matrixWorld).invert().multiply(pl.B.pelvis.matrixWorld)).multiply(clothAt[key]); cloth.updateMatrixWorld(true);
}
// ---- the hand: every finger joint and the racket's seat, by slider
// Ranges, in degrees from the hand as modelled (fingers straight): the published normal ranges of motion attributed to the AAOS
// (fingers: knuckle 90 closed and 45 back, 25 to either side, middle joint 100, tip joint 90; thumb: knuckle 50, tip joint 80,
// 70 away from the palm). The thumb's base is measured from where the model holds it, so its ranges are wider than a real one's.
const HAND_T = 0.288, D2R = Math.PI / 180, Qt = () => new THREE.Quaternion(), DIGITS = { thumb: 'Thumb', index: 'Index', middle: 'Middle', ring: 'Ring', pinky: 'Little' };
const ROWS = {
  seat: [['roll', 'Roll', -180, 180, '°'], ['tilt', 'Tilt', -45, 45, '°'], ['yaw', 'Swing in the palm', -45, 45, '°'], ['along', 'Along the handle', -40, 40, 'mm'], ['deep', 'Into the palm', -20, 20, 'mm'], ['side', 'Across the palm', -20, 20, 'mm']],
  thumb: [['a', 'Away from the palm', -30, 70, '°'], ['x', 'Across the palm', -60, 45, '°'], ['w', 'Twist', -30, 60, '°'], ['m', 'Knuckle', 0, 50, '°'], ['t', 'Tip joint', 0, 80, '°']],
  finger: [['k', 'Knuckle', -45, 90, '°'], ['s', 'Sideways', -25, 25, '°'], ['m', 'Middle joint', 0, 100, '°'], ['t', 'Tip joint', 0, 90, '°']],
};
const rowsOf = (g) => ROWS[g] || ROWS.finger;
function handStart() { // the grip the loop closes by itself, read into these joints: where you start from
  const k = (W.player.fistV && W.player.fistV.kks) || {}, A = { index: [62, 88, 55], middle: [70, 95, 60], ring: [74, 95, 58], pinky: [78, 92, 52] }, r = Math.round, o = { seat: { roll: 0, tilt: 0, yaw: 0, along: 0, deep: 0, side: 0 } };
  for (const f in A) { const q = k[f] || 1; o[f] = { k: r(Math.min(90, A[f][0] * q)), s: 0, m: r(Math.min(100, A[f][1] * q)), t: r(Math.min(90, A[f][2] * q)) }; }
  const q = Math.min(1, k.middle || 1); o.thumb = { a: r(18 * q), x: 0, w: 0, m: r(32 * q), t: r(30 * q) }; return o;
}
const hp = el('div'), hin = {};
hp.style.cssText = 'position:absolute;top:10px;right:10px;bottom:10px;width:300px;z-index:6;overflow:auto;padding:8px 10px;background:rgba(21,23,26,.84);color:#fff;font:12px/1.2 system-ui,sans-serif;border-radius:6px;display:none';
{ const top = el('div'); top.style.cssText = 'display:flex;gap:6px;margin-bottom:4px';
  const reset = el('button', { textContent: 'Start again', title: 'Back to the grip the loop closes by itself' }), copy = el('button', { textContent: 'Copy pose', title: 'Every value here, as text' });
  reset.addEventListener('click', () => { st.hand = handStart(); fill(); sync(); });
  copy.addEventListener('click', () => { const t = JSON.stringify(st.hand); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { copy.textContent = 'Copied'; }, () => { window.prompt('The pose', t); }); setTimeout(() => { copy.textContent = 'Copy pose'; }, 1200); });
  top.append(reset, copy); hp.appendChild(top);
  for (const [g, name] of [['seat', 'Racket in the hand'], ...Object.entries(DIGITS)]) {
    const h = el('div', { textContent: name }); h.style.cssText = 'margin:9px 0 3px;font-weight:600'; hp.appendChild(h);
    for (const [k, label, min, max, unit] of rowsOf(g)) {
      const r = el('label'), inp = el('input', { type: 'range', min, max, step: 1 }), out = el('span');
      r.style.cssText = 'display:grid;grid-template-columns:118px 1fr 50px;gap:6px;align-items:center;height:20px'; out.style.cssText = 'font-family:ui-monospace,Menlo,monospace;text-align:right'; inp.style.width = '100%';
      inp.addEventListener('input', () => { if (!st.hand) return; st.hand[g][k] = +inp.value; out.textContent = inp.value + (unit === '°' ? '°' : ' mm'); sync(); });
      r.append(el('span', { textContent: label }), inp, out); hp.appendChild(r); hin[g + '.' + k] = [inp, out, unit];
    }
  }
  frame.appendChild(hp); }
function fill() { if (!st.hand) return; for (const [id, [inp, out, unit]] of Object.entries(hin)) { const [g, k] = id.split('.'), v = (st.hand[g] || {})[k] || 0; inp.value = v; out.textContent = v + (unit === '°' ? '°' : ' mm'); } }
fill();
let AX = null;
function handAxes() { // each finger bone's own axes, read once with the fingers at rest: closing (toward the palm), sideways, and along itself
  const pl = W.player, B = pl.B, wp = (b) => b.getWorldPosition(V()), wq = (b) => b.getWorldQuaternion(Qt());
  const names = Object.keys(DIGITS).flatMap((f) => [1, 2, 3].map((i) => `${f}_0${i}_r`)), was = names.map((n) => B[n].quaternion.clone());
  for (const n of names) B[n].quaternion.copy(pl.restL[n]); B.hand_r.updateMatrixWorld(true);
  const hq = wq(B.hand_r), n = pl.hand.palm.clone().negate().applyQuaternion(hq), lat = pl.hand.lat.clone().applyQuaternion(hq); // out of the palm; little finger to index
  const pad = wp(B.middle_01_r).addScaledVector(n, 0.04), ax = {}; // the thumb's last two joints close toward here: in front of the palm, under the middle finger
  for (const f of Object.keys(DIGITS)) for (let i = 1; i <= 3; i++) {
    const key = `${f}_0${i}_r`, b = B[key], kid = i < 3 ? B[`${f}_0${i + 1}_r`] : b.children.find((c) => c.isBone);
    const p = wp(b), d = (kid ? wp(kid).sub(p) : p.clone().sub(wp(B[`${f}_0${i - 1}_r`]))).normalize(), qi = wq(b).invert(), loc = (v) => v.clone().applyQuaternion(qi).normalize();
    let flex = V().crossVectors(d, n).normalize();
    if (f === 'thumb' && i > 1) { const t = pad.clone().sub(p); flex = V().crossVectors(d, t.addScaledVector(d, -t.dot(d)).normalize()).normalize(); }
    const sd = Math.sign(V().crossVectors(n, d).dot(lat)) || 1; // sideways: + toward the thumb (the thumb itself: + across the palm, toward the fingers)
    ax[key] = { flex: loc(flex), side: loc(n.clone().multiplyScalar(f === 'thumb' ? -sd : sd)), twist: loc(d) };
  }
  names.forEach((nm, i) => B[nm].quaternion.copy(was[i])); B.hand_r.updateMatrixWorld(true); return ax;
}
function poseHand() {
  const pl = W.player, B = pl.B, h = st.hand, R = (axis, deg) => Qt().setFromAxisAngle(axis, deg * D2R); AX = AX || handAxes();
  for (const f of Object.keys(DIGITS)) {
    const v = h[f], n = (i) => `${f}_0${i}_r`, a = (i) => AX[n(i)], q = B[n(1)].quaternion.copy(pl.restL[n(1)]);
    if (f === 'thumb') q.multiply(R(a(1).side, v.x)).multiply(R(a(1).flex, v.a)).multiply(R(a(1).twist, v.w)); else q.multiply(R(a(1).side, v.s)).multiply(R(a(1).flex, v.k));
    B[n(2)].quaternion.copy(pl.restL[n(2)]).multiply(R(a(2).flex, v.m)); B[n(3)].quaternion.copy(pl.restL[n(3)]).multiply(R(a(3).flex, v.t));
  }
  B.hand_r.updateMatrixWorld(true);
  // the racket in the hand: turned and slid about the middle of the hand on the grip (70 mm up from the butt)
  const g = W.racket, u = g.children[0].userData, e = h.seat, hq = B.hand_r.getWorldQuaternion(Qt());
  const X = V(1, 0, 0).applyQuaternion(g.quaternion), n = pl.hand.palm.clone().negate().applyQuaternion(hq), lat = pl.hand.lat.clone().applyQuaternion(hq);
  const P = g.localToWorld(V(u.butt + 0.07, 0, 0)), q = R(X, e.roll).multiply(R(n, e.yaw)).multiply(R(lat, e.tilt));
  g.position.sub(P).applyQuaternion(q).add(P).addScaledVector(X, e.along / 1000).addScaledVector(n, -e.deep / 1000).addScaledVector(lat, e.side / 1000);
  g.quaternion.premultiply(q); g.updateMatrixWorld(true);
}
// only the hand and the grip are drawn: the skin is cut at the forearm and to a box round the hand, the racket 270 mm up from the butt
const cuts = [0, 1, 2, 3, 4, 5, 6].map(() => new THREE.Plane()), cutRk = new THREE.Plane(), hid = []; let cutOn = false;
function alone(on) {
  const pl = W.player; if (!pl.ready) return;
  const skin = [pl.mats.skin].flat()[0];
  for (const o of hid.splice(0)) o.visible = true;
  if (on) {
    const B = pl.B, w = B.hand_r.getWorldPosition(V()), nn = w.clone().sub(B.lowerarm_r.getWorldPosition(V())).normalize(), c = w.clone().lerp(B.middle_01_r.getWorldPosition(V()), 0.7);
    cuts[0].setFromNormalAndCoplanarPoint(nn, w.clone().addScaledVector(nn, -0.09));
    [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)].forEach((a, i) => cuts[i + 1].setFromNormalAndCoplanarPoint(a, c.clone().addScaledVector(a, -0.2)));
    const g = W.racket, u = g.children[0].userData; cutRk.setFromNormalAndCoplanarPoint(V(-1, 0, 0).applyQuaternion(g.quaternion), g.localToWorld(V(u.butt + 0.27, 0, 0)));
    pl.model.traverse((o) => { if (o.isMesh && o.visible && o.material !== skin) { o.visible = false; hid.push(o); } });
  }
  if (on === cutOn) return; cutOn = on; W.renderer.localClippingEnabled = on;
  skin.clippingPlanes = on ? cuts : null; skin.needsUpdate = true;
  W.racket.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) { m.clippingPlanes = on ? [cutRk] : null; m.needsUpdate = true; } });
}
const speed = el('img', { src: new URL('../../racket/speed-legend-outline.png', import.meta.url).href, alt: '' }); // 4 px a mm; the tip on row 10, the butt on row 2754, the axis on column 560
speed.style.cssText = 'position:absolute;left:0;top:0;z-index:5;opacity:.4;pointer-events:none;transform-origin:0 0;display:none'; frame.appendChild(speed);
function sync() {
  tools.style.display = sel === 'racket' ? 'flex' : 'none'; poseRow.style.display = sel === 'player' ? 'flex' : 'none'; hp.style.display = sel === 'hand' ? 'block' : 'none'; for (const [k, b] of Object.entries(poseBtns)) mark(b, k === pose()); const b = +st.beam || BEAM0;
  beamIn.value = b; beamOut.textContent = b.toFixed(1) + ' mm'; mark(flatBtn, !!st.flat); mark(spdBtn, !!st.speed);
  ctl.enableRotate = !flat(); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ }
}
beamIn.addEventListener('input', () => { st.beam = +beamIn.value; sync(); });
flatBtn.addEventListener('click', () => { st.flat = !st.flat; if (!st.flat) st.speed = false; fresh = true; sync(); });
spdBtn.addEventListener('click', () => { st.speed = !st.speed; if (st.speed && !st.flat) { st.flat = true; fresh = true; } sync(); });
sync();
ctl.addEventListener('end', keep); window.addEventListener('pagehide', keep);

W.clock.s = W.clock.s; // held still
const loopTick = window.__paintTick;
window.__paintTick = (dt) => {
  const pz = sel === 'player' ? POSES[pose()] : sel === 'hand' ? { t: HAND_T } : null;
  if (pz && Math.abs(W.clock.s - pz.t) > 1e-6) W.clock.s = pz.t;
  loopTick(dt); // the loop poses the player and the racket for that time (and draws its own view, replaced below)
  if (pz && pz.run && W.player.ready) W.runOn(W.player, W.racket, pz.t); // the far player's run, on this body
  alone(false); dress(sel === 'player' ? pose() : null);
  if (sel === 'hand' && W.player.ready) { if (!st.hand) { st.hand = handStart(); fill(); } poseHand(); alone(true); }
  // alone on the stage: the lights and what was picked, nothing else
  const shown = new Set(THINGS[sel].show().map(top));
  for (const o of W.scene.children) o.visible = o.isLight || shown.has(o);
  for (const r of THINGS[sel].show()) r.visible = true;
  W.scene.background = BACK; W.scene.fog = null;
  if (sel === 'racket') standRacket();
  const bz = sel === 'racket' ? (+st.beam || BEAM0) / BEAM0 : 1; W.racket.traverse((o) => { if (o.isMesh && o.userData.part === 'frame') o.scale.z = bz; }); // the frame's depth only: strings, grip and cap stay
  if (sel === 'ball') { W.ball.matrix.compose(W.ball.position, W.ball.quaternion, V(1, 1, 1)); W.ball.matrixWorldNeedsUpdate = true; } // round: the loop flattens it for the frame it is on the strings
  // in the middle: the view is centred on it, and stays on it when the bar's time moves it
  const s = measure(), d = s.center.clone().sub(mid);
  if (fresh) {
    const o = flat() ? V(0, 0, fit(FLAT)) : st.off[sel] ? V().fromArray(st.off[sel]) : (sel === 'racket' ? V(0.32, 0.1, 0.94) : V(0.5, 0.2, -0.84)).normalize().multiplyScalar(fit()); // far enough to hold all of it
    ctl.target.copy(s.center); vcam.position.copy(s.center).add(o); fresh = false; keep();
  } else if (d.lengthSq() > 1e-12) { ctl.target.add(d); vcam.position.add(d); }
  mid.copy(s.center); ctl.update();
  const c = W.cam, far = vcam.position.distanceTo(ctl.target);
  c.position.copy(vcam.position); c.quaternion.copy(vcam.quaternion); c.fov = flat() ? FLAT : FOV; c.near = flat() ? Math.max(0.005, far - 2) : Math.max(0.005, far * 0.03); c.updateProjectionMatrix(); c.updateMatrixWorld();
  const fib = W.ball.children.find((q) => q.isLineSegments); // the nap is drawn when the ball is big enough to show it: judged from this camera, not the loop's
  if (fib) { const R = W.ball.geometry.parameters.radius, px = R / (c.position.distanceTo(W.ball.getWorldPosition(V())) * Math.tan(c.fov * Math.PI / 360)) * W.renderer.domElement.height / 2; fib.visible = W.P.ball.hair > 0 && px > 4; }
  // the Speed's outline: same scale as the racket on screen, its butt on the racket's butt, its axis along the racket's
  const on = flat() && !!st.speed; speed.style.display = on ? 'block' : 'none';
  if (on) {
    const u = W.racket.children[0].userData, px = (x) => { const p = W.racket.localToWorld(V(x, 0, 0)).project(c); return [(p.x + 1) / 2 * frame.clientWidth, (1 - p.y) / 2 * frame.clientHeight]; };
    const B = px(u.butt), T = px(u.tipX), k = Math.hypot(T[0] - B[0], T[1] - B[1]) / ((u.tipX - u.butt) * 1000) / 4;
    speed.style.transform = `translate(${B[0]}px,${B[1]}px) rotate(${Math.atan2(T[0] - B[0], B[1] - T[1])}rad) scale(${k}) translate(-560px,-2754px)`;
  }
  if (W.lens && W.lens.level !== 2) W.lens.render({ dt: 0, cut: true, close: 0, focus: far });
  else { W.renderer.setRenderTarget(null); W.renderer.render(W.scene, c); }
};
pick(sel);
