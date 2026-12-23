// The viewer (/viewer): one object alone in the middle of a plain stage, to turn round. Its own page: it loads the ball, the
// player, the racket and nothing else. No court, no loop, no wireframe; it draws only when something changes.
// Pick the ball, the player, the racket or the hand; drag to turn, scroll to zoom, right-drag to slide.
// The objects are the loop's own (same files, shapes, materials, sun and sky light). What the loop works out as it plays is read
// from player2/poses.json instead: where every bone and the racket are in three poses, the colours, the light.
// Racket: Beam (the frame's depth, in mm), Flat (seen square on, with no perspective) and Speed 40% (the Head Speed's outline in
// black over it, at the same scale, butt to butt, when Flat is on).
// Player: three poses, by button: Swing prep and Contact (his own, at 0.124 s and 0.288 s of the loop) and Run start (the far
// player's run at 0.74 s, shown on this same body). His shirt and shorts are the ones settled for that pose (player2/poses.glb).
// Hand: his right hand and the racket's grip alone (the arm cut at the forearm, the racket above the grip), to set the grip by hand.
// The arm is straight, as he is modelled, and the racket starts square to it: the handle across the palm, the strings facing where the
// palm faces. A slider for every finger joint, each held to the range a real joint has; All four fingers puts one angle on all four.
// Views: Free (drag to turn), or locked Side (the palm facing you, the knuckles pointing down), Front and Back (down the handle from
// either end, through the inside of the grip). In a locked view the racket has arrows to slide it and a circle to turn it; the six
// Racket in the hand sliders are the same six values. Racket shows or hides it.
// What you picked, where you looked from and every setting are kept across reloads (localStorage tnxView2).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { R } from '../ball.js';
import { paintFelt } from './ballfelt.js';
import { buildFibres, fibreMaterial } from './fibres.js';
import { buildRacketModel, makeMaterials } from './racket.js';
import { Player } from './player.js';

const KEY = 'tnxView2', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), el = (t, p = {}) => Object.assign(document.createElement(t), p);
const BACK = new THREE.Color('#7b7f85'), FOV = 30, FLAT = 1.5, BEAM0 = 18.5; // a plain mid grey: the black frame, the white strings and the yellow ball all read on it. BEAM0: the frame's depth at the tip as built, in mm
const DATA = await (await fetch(new URL('../../player2/poses.json', import.meta.url), { cache: 'no-store' })).json(), LT = DATA.light;
let st = {}; try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
st.off = st.off || {};
let dirty = true; const redraw = () => { dirty = true; };

// ---------- the stage: the loop's sun, sky light and exposure; no ground ----------
const frame = document.querySelector('#paint .pframe'), canvas = frame.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = LT.exposure;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
const scene = new THREE.Scene(); scene.background = BACK;
const cam = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.01, 600), ctl = new OrbitControls(cam, canvas);
ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.minDistance = 0.05; ctl.maxDistance = 80; ctl.zoomSpeed = 1.1;
const sunDir = V().fromArray(LT.sunDir), sun = new THREE.DirectionalLight(new THREE.Color().fromArray(LT.sunCol), LT.sun); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 1.4, bottom: -1.4, near: 0.5, far: 25 }); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.002;
scene.add(sun, sun.target, new THREE.HemisphereLight(0x000000, BACK, LT.up)); // the light the ground throws back up, here the stage's grey
new RGBELoader().setDataType(THREE.FloatType).loadAsync(`assets/sky/kloofendal_${LT.skyMap === 'clear' ? '43d_clear' : '48d_partly_cloudy'}_puresky.hdr`).then((t) => {
  t.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose();
  scene.environmentIntensity = LT.env; scene.environmentRotation.set(0, LT.envTurn, 0); redraw();
});
new ResizeObserver(() => { const w = frame.clientWidth, h = frame.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); redraw(); }).observe(frame);

// ---------- the ball ----------
const mk = (srgb) => { const c = document.createElement('canvas'), t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [c, t]; };
const [skinCv, skinTex] = mk(true), [bumpCv, bumpTex] = mk(false), [roughCv, roughTex] = mk(false), [sheenCv, sheenTex] = mk(true), [dispCv, dispTex] = mk(false), [furCv, furTex] = mk(false);
const ballMat = new THREE.MeshPhysicalMaterial({ map: skinTex, bumpMap: bumpTex, roughnessMap: roughTex, roughness: 1, sheen: 1, sheenColorMap: sheenTex, sheenRoughness: 0.55, displacementMap: dispTex });
const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 192), ballMat); ball.castShadow = true; ball.visible = false; scene.add(ball);
const fibreMat = fibreMaterial(), fibres = new THREE.LineSegments(new THREE.BufferGeometry(), fibreMat); fibres.frustumCulled = false; ball.add(fibres);
fibres.onBeforeRender = (rr, sc, c) => {
  const px = R / (c.position.distanceTo(ball.position) * Math.tan(c.fov * Math.PI / 360)) * rr.domElement.height / 2; fibreMat.uniforms.cover.value = Math.min(1, Math.max(0.5, 0.0002 * px / R));
  fibreMat.uniforms.sunDir.value.copy(sunDir); fibreMat.uniforms.sunCol.value.copy(sun.color).multiplyScalar(sun.intensity);
  fibreMat.uniforms.amb.value.setRGB(0.55, 0.58, 0.62).multiplyScalar(LT.sky * (scene.environmentIntensity ?? 1)); fibreMat.uniforms.shine.value = DATA.ball.fuzz;
};
let ballMade = false;
function makeBall() { // painted the first time the ball is shown
  const b = DATA.ball; ballMade = true;
  paintFelt({ col: skinCv, bump: bumpCv, rough: roughCv, sheen: sheenCv, disp: dispCv, fur: furCv }, { ...b, seamW: b.seam ?? b.seamW, flip: false });
  for (const t of [skinTex, bumpTex, roughTex, sheenTex, dispTex, furTex]) t.needsUpdate = true;
  ballMat.sheen = b.fuzz; ballMat.sheenColor.set('#ffffff'); ballMat.bumpScale = b.nap;
  ballMat.displacementScale = (b.depth ?? b.groove) / 1000; ballMat.displacementBias = -(b.depth ?? b.groove) / 1000;
  fibres.geometry = buildFibres({ count: b.fibres, len: b.napLen ?? b.hair, stray: b.stray ?? 0, ink: b.ink, flat: b.flat, curl2: b.curl2, tangle: b.tangle, lean: b.lean, curl: b.curl, seamW: b.seam ?? b.seamW, bleed: b.bleed }, R);
  fibres.visible = (b.hair ?? 1) > 0;
}

// ---------- the racket ----------
const racket = new THREE.Group(), RM = makeMaterials(); scene.add(racket);
{ const r = DATA.racket; RM.frame.color.set(r.frame); RM.frame.clearcoatRoughness = r.gloss; RM.grommet.color.set(r.accent); RM.grip.color.set(r.grip); RM.tape.color.set(r.tape); RM.strings.color.set(r.strings); }
racket.add(buildRacketModel(DATA.L, RM));
const ends = () => { const u = racket.children[0].userData; return u && u.butt != null ? u : { butt: DATA.L - 0.686, tipX: DATA.L }; }; // the model's own ends, once its file is in
const UP = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
function standRacket() { const u = ends(); racket.scale.setScalar(1); racket.quaternion.copy(UP); racket.position.copy(V((u.tipX + u.butt) / 2, 0, 0).applyQuaternion(UP).negate()); racket.updateMatrixWorld(true); } // upright about its middle, handle down, strings facing +z

// ---------- the player ----------
const pl = new Player(scene); pl.root.visible = false;
const m4 = new THREE.Matrix4(), m4b = new THREE.Matrix4();
function setPose(k) { // every bone and the racket where the loop has them in this pose
  const D = DATA.poses[k]; pl.root.updateMatrixWorld(true);
  for (const n of DATA.order) { const b = pl.B[n], e = D.bones[n]; if (!b || !e) continue; m4.fromArray(e); m4b.copy(b.parent.matrixWorld).invert().multiply(m4).decompose(b.position, b.quaternion, b.scale); b.matrixWorld.copy(m4); }
  pl.root.updateMatrixWorld(true);
  m4.fromArray(D.racket).decompose(racket.position, racket.quaternion, racket.scale); racket.updateMatrixWorld(true);
}
let cloth = null;
function dress(key) { // key: the pose shown, or null: his shirt and shorts as settled for it, in place of the ones that bend with his skin
  if (!cloth || !pl.ready) return;
  const shirt = [pl.mats.shirt].flat()[0], shorts = [pl.mats.shorts].flat()[0];
  pl.model.traverse((o) => { if (o.isMesh && (o.material === shirt || o.material === shorts)) o.visible = !key; });
  cloth.visible = !!key; if (!key) return;
  cloth.traverse((o) => { if (o.isMesh) { o.material = /^shirt/.test(o.name) || /^shirt/.test(o.parent.name) ? shirt : shorts; o.visible = o.name.includes('_' + key) || o.parent.name.includes('_' + key); } });
  cloth.matrix.fromArray(DATA.poses[key].model); cloth.updateMatrixWorld(true);
}
pl.load('player2/player.glb').then(() => { pl.colours(DATA.player); pl.root.visible = false; fresh = fresh || sel === 'hand'; apply(); }).catch((e) => console.error('player', e));
new GLTFLoader().loadAsync('player2/poses.glb').then((g) => { cloth = g.scene; cloth.matrixAutoUpdate = false; cloth.visible = false; cloth.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } }); scene.add(cloth); apply(); })
  .catch((e) => console.warn('the posed clothes did not load; he wears the ones that bend with his skin', e));

// ---------- what is shown ----------
const THINGS = { ball: 'Ball', player: 'Player', racket: 'Racket', hand: 'Hand' };
let sel = THINGS[st.sel] ? st.sel : 'racket', fresh = true, mid = V();
const lockH = () => sel === 'hand' && hview() !== 'free'; // the hand seen square on from the side or down the handle, held there
const flat = () => (sel === 'racket' && !!st.flat) || lockH(); // square on, from so far back through so long a lens (1.5 degrees) that nothing narrows with distance
const box = new THREE.Box3(), ball3 = new THREE.Sphere(), size = V();
function measure() { // the middle and the size of what is shown, as it is posed now (two of his bones stay at the court's origin, far from him: left out)
  if (sel === 'ball') box.setFromCenterAndSize(V(), V(2.4 * R, 2.4 * R, 2.4 * R));
  else if (sel === 'racket') { box.setFromObject(racket); if (box.isEmpty()) box.setFromCenterAndSize(V(), V(0.3, 0.7, 0.05)); }
  else if (!pl.ready) box.setFromCenterAndSize(V(0, 0.9, 0), V(1, 1.9, 1));
  else if (sel === 'hand') box.setFromCenterAndSize(pl.B.hand_r.getWorldPosition(V()).lerp(pl.B.middle_01_r.getWorldPosition(V()), 0.7), V(0.23, 0.23, 0.23));
  else { box.makeEmpty(); for (const [n, b] of Object.entries(pl.B)) if (n !== 'Root' && n !== 'neutral_bone') box.expandByPoint(b.getWorldPosition(size)); box.expandByScalar(0.14); box.union(new THREE.Box3().setFromObject(racket)); }
  return box.getBoundingSphere(ball3);
}
// how far back holds all of it: its height, or its width where the picture is narrower than it
function fit(fov = FOV) { box.getSize(size); const a = cam.aspect || 16 / 9; return (Math.max(size.y, Math.hypot(size.x, size.z) / a) / 2 / Math.tan(fov * Math.PI / 360) + Math.hypot(size.x, size.z) / 2) * 1.12; }
const keep = () => { st.sel = sel; if (!flat()) st.off[sel] = cam.position.clone().sub(ctl.target).toArray().map((v) => +v.toFixed(4)); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ } };
const mark = (b, on) => { b.classList.toggle('on', on); b.style.background = on ? '#15171a' : ''; b.style.color = on ? '#fff' : ''; }; // the one that is on reads dark
function pick(k) { sel = k; fresh = true; sync(); apply(); }
// the list: four buttons on the picture's top left corner
const list = el('div'), btns = {}; list.style.cssText = 'position:absolute;top:10px;left:10px;z-index:6;display:flex;gap:6px';
for (const [k, name] of Object.entries(THINGS)) { const b = btns[k] = el('button', { textContent: name }); b.addEventListener('click', () => pick(k)); list.appendChild(b); }
frame.appendChild(list);
// the racket's own three, under the list
const tools = el('div'); tools.style.cssText = 'position:absolute;top:44px;left:10px;z-index:6;display:flex;gap:8px;align-items:center;font:12px/1 system-ui,sans-serif;color:#fff';
const beamIn = el('input', { type: 'range', min: 14, max: 30, step: 0.5, title: 'The depth of the frame at the tip. 18.5 mm is the racket as built' }), beamOut = el('span'), flatBtn = el('button', { textContent: 'Flat', title: 'Square on, with no perspective' }), spdBtn = el('button', { textContent: 'Speed 40%', title: 'The Head Speed MP Legend in black over it, at the same scale, butt to butt' });
beamOut.style.cssText = 'font-family:ui-monospace,Menlo,monospace;min-width:52px'; beamIn.style.width = '130px';
tools.append(el('span', { textContent: 'Beam' }), beamIn, beamOut, flatBtn, spdBtn); frame.appendChild(tools);
// the player's three poses, under the list; no timeline
const POSES = { prep: 'Swing prep', contact: 'Contact', run: 'Run start' };
const pose = () => (POSES[st.pose] ? st.pose : 'contact'), poseRow = el('div'), poseBtns = {};
poseRow.style.cssText = 'position:absolute;top:44px;left:10px;z-index:6;display:flex;gap:6px';
for (const [k, name] of Object.entries(POSES)) { const b = poseBtns[k] = el('button', { textContent: name }); b.addEventListener('click', () => { st.pose = k; sync(); apply(); }); poseRow.appendChild(b); }
frame.appendChild(poseRow);
// ---- the hand: every finger joint and the racket's seat, by slider
// Ranges, in degrees from the hand as modelled (fingers straight): the published normal ranges of motion attributed to the AAOS
// (fingers: knuckle 90 closed and 45 back, 25 to either side, middle joint 100, tip joint 90; thumb: knuckle 50, tip joint 80,
// 70 away from the palm). The thumb's base is measured from where the model holds it, so its ranges are wider than a real one's.
const HAND_T = 0.288, D2R = Math.PI / 180, Qt = () => new THREE.Quaternion(), DIGITS = { thumb: 'Thumb', index: 'Index', middle: 'Middle', ring: 'Ring', pinky: 'Little' };
const ROWS = {
  seat: [['roll', 'Roll', -180, 180, '°'], ['tilt', 'Tilt', -90, 90, '°'], ['yaw', 'Swing in the palm', -180, 180, '°'], ['along', 'Across the palm', -100, 100, 'mm'], ['deep', 'Into the palm', -60, 60, 'mm'], ['side', 'Toward fingertips', -100, 100, 'mm']], // measured in the hand's own frame, from the racket square to the arm
  thumb: [['a', 'Away from the palm', -30, 70, '°'], ['x', 'Across the palm', -60, 45, '°'], ['w', 'Twist', -30, 60, '°'], ['m', 'Knuckle', 0, 50, '°'], ['t', 'Tip joint', 0, 80, '°']],
  finger: [['k', 'Knuckle', -45, 90, '°'], ['s', 'Sideways', -25, 25, '°'], ['m', 'Middle joint', 0, 100, '°'], ['t', 'Tip joint', 0, 90, '°']],
  all: [['k', 'Knuckles', -45, 90, '°'], ['m', 'Middle joints', 0, 100, '°'], ['t', 'Tip joints', 0, 90, '°']], // the four fingers together: the slider's angle goes onto all four, over whatever each had; a finger's own slider then moves that finger alone
};
const FOUR = ['index', 'middle', 'ring', 'pinky'];
const rowsOf = (g) => ROWS[g] || ROWS.finger;
function handStart() { // the grip the loop closes by itself, read into these joints: where you start from
  const k = DATA.kks || {}, A = { index: [62, 88, 55], middle: [70, 95, 60], ring: [74, 95, 58], pinky: [78, 92, 52] }, r = Math.round, o = { v: 2, seat: { roll: 0, tilt: 0, yaw: 0, along: 0, deep: 0, side: 0 } };
  for (const f in A) { const q = k[f] || 1; o[f] = { k: r(Math.min(90, A[f][0] * q)), s: 0, m: r(Math.min(100, A[f][1] * q)), t: r(Math.min(90, A[f][2] * q)) }; }
  const q = Math.min(1, k.middle || 1); o.thumb = { a: r(18 * q), x: 0, w: 0, m: r(32 * q), t: r(30 * q) }; return o;
}
if (st.hand && st.hand.v !== 2) { st.hand.v = 2; st.hand.seat = { roll: 0, tilt: 0, yaw: 0, along: 0, deep: 0, side: 0 }; } // a pose saved before the racket was measured from the hand: its fingers are kept
const HV = { free: 'Free', side: 'Side', front: 'Front', back: 'Back' }, hview = () => (HV[st.hview] ? st.hview : 'free'), hvBtns = {};
const hp = el('div'), hin = {};
hp.style.cssText = 'position:absolute;top:10px;right:10px;bottom:10px;width:300px;z-index:6;overflow:auto;padding:8px 10px;background:rgba(21,23,26,.84);color:#fff;font:12px/1.2 system-ui,sans-serif;border-radius:6px;display:none';
{ const top = el('div'); top.style.cssText = 'display:flex;gap:6px;margin-bottom:4px';
  const reset = el('button', { textContent: 'Start again', title: 'Back to the grip the loop closes by itself' }), copy = el('button', { textContent: 'Copy pose', title: 'Every value here, as text' });
  reset.addEventListener('click', () => { st.hand = handStart(); fill(); sync(); apply(); });
  copy.addEventListener('click', () => { const t = JSON.stringify(st.hand); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { copy.textContent = 'Copied'; }, () => { window.prompt('The pose', t); }); setTimeout(() => { copy.textContent = 'Copy pose'; }, 1200); });
  top.append(reset, copy); hp.appendChild(top);
  const vr = el('div'); vr.style.cssText = 'display:flex;gap:6px;margin:6px 0 2px;align-items:center';
  for (const [k, name] of Object.entries(HV)) { const b = hvBtns[k] = el('button', { textContent: name }); b.addEventListener('click', () => { st.hview = k; fresh = true; sync(); apply(); }); vr.appendChild(b); }
  const rk = el('label'), rkIn = hvBtns.racket = el('input', { type: 'checkbox' }); rk.style.cssText = 'margin-left:auto;display:flex;gap:4px;align-items:center;cursor:pointer';
  rkIn.addEventListener('change', () => { st.noRacket = !rkIn.checked; sync(); apply(); }); rk.append(rkIn, el('span', { textContent: 'Racket' })); vr.appendChild(rk); hp.appendChild(vr);
  for (const [g, name] of [['seat', 'Racket in the hand'], ['all', 'All four fingers'], ...Object.entries(DIGITS)]) {
    const h = el('div', { textContent: name }); h.style.cssText = 'margin:9px 0 3px;font-weight:600'; hp.appendChild(h);
    for (const [k, label, min, max, unit] of rowsOf(g)) {
      const r = el('label'), inp = el('input', { type: 'range', min, max, step: 1 }), out = el('span');
      r.style.cssText = 'display:grid;grid-template-columns:118px 1fr 50px;gap:6px;align-items:center;height:20px'; out.style.cssText = 'font-family:ui-monospace,Menlo,monospace;text-align:right'; inp.style.width = '100%';
      inp.addEventListener('input', () => { if (!st.hand) return;
        if (g === 'all') { for (const f of FOUR) st.hand[f][k] = +inp.value; fill(); }
        else { st.hand[g][k] = +inp.value; out.textContent = inp.value + (unit === '°' ? '°' : ' mm'); if (FOUR.includes(g)) fill(); }
        sync(); apply(); });
      r.append(el('span', { textContent: label }), inp, out); hp.appendChild(r); hin[g + '.' + k] = [inp, out, unit];
    }
  }
  frame.appendChild(hp); }
function fill() { if (!st.hand) return; for (const [id, [inp, out, unit]] of Object.entries(hin)) { const [g, k] = id.split('.'), v = g === 'all' ? Math.round(FOUR.reduce((a, f) => a + st.hand[f][k], 0) / 4) : (st.hand[g] || {})[k] || 0; inp.value = v; out.textContent = +(+v).toFixed(1) + (unit === '°' ? '°' : ' mm'); } }
fill();
let AX = null;
function handAxes() { // each finger bone's own axes, read once with the fingers at rest: closing (toward the palm), sideways, and along itself
  const B = pl.B, wp = (b) => b.getWorldPosition(V()), wq = (b) => b.getWorldQuaternion(Qt());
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
  const B = pl.B, h = st.hand, R = (axis, deg) => Qt().setFromAxisAngle(axis, deg * D2R); AX = AX || handAxes();
  for (const f of Object.keys(DIGITS)) {
    const v = h[f], n = (i) => `${f}_0${i}_r`, a = (i) => AX[n(i)], q = B[n(1)].quaternion.copy(pl.restL[n(1)]);
    if (f === 'thumb') q.multiply(R(a(1).side, v.x)).multiply(R(a(1).flex, v.a)).multiply(R(a(1).twist, v.w)); else q.multiply(R(a(1).side, v.s)).multiply(R(a(1).flex, v.k));
    B[n(2)].quaternion.copy(pl.restL[n(2)]).multiply(R(a(2).flex, v.m)); B[n(3)].quaternion.copy(pl.restL[n(3)]).multiply(R(a(3).flex, v.t));
  }
  B.hand_r.updateMatrixWorld(true);
  seatRacket();
}
// The hand's own frame, in the world: e1 across the palm (little finger to index: where the handle lies), e3 out of the palm,
// e2 square to both; f toward the fingertips; G where the grip sits with every slider at 0: 0.8 of the way from the wrist to the
// middle knuckle, 30 mm in front of the palm's bones; HB the frame as a turn.
const HF = { e1: V(), e2: V(), e3: V(), f: V(), G: V(), HB: Qt() }, GRIP = 0.07; // GRIP: the point of the racket that sits there, 70 mm up from the butt
function handFrame() {
  const B = pl.B, hq = B.hand_r.getWorldQuaternion(Qt()), w = B.hand_r.getWorldPosition(V());
  HF.e1.copy(pl.hand.lat).applyQuaternion(hq).normalize(); HF.e3.copy(pl.hand.palm).negate().applyQuaternion(hq).normalize(); HF.e2.crossVectors(HF.e3, HF.e1).normalize();
  HF.f.copy(pl.hand.fing).applyQuaternion(hq).normalize(); HF.G.copy(w).lerp(B.middle_01_r.getWorldPosition(V()), 0.8).addScaledVector(HF.e3, 0.03);
  HF.HB.setFromRotationMatrix(m4.makeBasis(HF.e1, HF.e2, HF.e3)); return HF;
}
const seatQ = (e) => Qt().setFromEuler(new THREE.Euler(e.roll * D2R, e.tilt * D2R, e.yaw * D2R, 'ZYX')); // roll about the handle itself, then tilt, then the swing in the palm
function seatRacket() { // the racket where the six values put it; the handles sit on its grip point
  const F = handFrame(), e = st.hand.seat, g = racket, P = F.G.clone().addScaledVector(F.e1, e.along / 1000).addScaledVector(F.e3, -e.deep / 1000).addScaledVector(F.f, e.side / 1000);
  g.scale.setScalar(1); g.quaternion.copy(F.HB).multiply(seatQ(e)); g.position.copy(P).sub(V(ends().butt + GRIP, 0, 0).applyQuaternion(g.quaternion)); g.updateMatrixWorld(true);
  if (!drag) { grip.position.copy(P); grip.quaternion.copy(F.HB); grip.updateMatrixWorld(true); }
}
// the handles on the racket, in a locked view: three arrows that slide it along the hand's axes, and a circle that turns it about the line you look along
const grip = new THREE.Object3D(); scene.add(grip);
let drag = false, E0 = Qt();
const tcT = new TransformControls(cam, canvas), tcR = new TransformControls(cam, canvas);
tcT.setMode('translate'); tcT.setSpace('local'); tcT.setSize(0.8); tcR.setMode('rotate'); tcR.setSpace('local'); tcR.setSize(1.15);
for (const [tc, mode, keepIt] of [[tcT, 'translate', (n) => /^[XYZ]$/.test(n)], [tcR, 'rotate', (n) => n === 'E']]) { // arrows only; the one circle only
  for (const part of [tc._gizmo.gizmo[mode], tc._gizmo.picker[mode]]) for (const c of [...part.children]) if (!keepIt(c.name)) part.remove(c);
  scene.add(tc.getHelper());
  tc.addEventListener('change', redraw);
  tc.addEventListener('dragging-changed', (ev) => { drag = ev.value; ctl.enabled = !drag; (tc === tcT ? tcR : tcT).enabled = !drag; if (drag) E0 = seatQ(st.hand.seat); else { seatRacket(); keep(); } });
  tc.addEventListener('objectChange', () => { // what the handles did, written back into the six values
    const F = HF, e = st.hand.seat, d = grip.position.clone().sub(F.G), r1 = (v) => Math.round(v * 10) / 10;
    e.along = r1(d.dot(F.e1) * 1000); e.deep = r1(-d.dot(F.e3) * 1000); e.side = r1(d.dot(F.f) * 1000);
    const eu = new THREE.Euler().setFromQuaternion(F.HB.clone().invert().multiply(grip.quaternion).multiply(E0), 'ZYX'); e.roll = r1(eu.x / D2R); e.tilt = r1(eu.y / D2R); e.yaw = r1(eu.z / D2R);
    fill(); seatRacket(); alone(true); redraw();
  });
}
function handles(on) { for (const tc of [tcT, tcR]) { if (on && tc.object !== grip) tc.attach(grip); else if (!on && tc.object) tc.detach(); } }
function restPose() { for (const [b, [p, q]] of pl.rest) { b.position.copy(p); b.quaternion.copy(q); } pl.root.position.set(0, 0, 0); pl.root.quaternion.identity(); pl.root.updateMatrixWorld(true); } // as he is modelled: the arm straight, the hand in line with it
// only the hand and the grip are drawn: the skin is cut at the forearm (150 mm above the wrist) and to a box round the hand, the racket 270 mm up from the butt
const cuts = [0, 1, 2, 3, 4, 5, 6].map(() => new THREE.Plane()), cutRk = new THREE.Plane(), hid = []; let cutOn = false;
function alone(on) {
  if (!pl.ready) return;
  const skin = [pl.mats.skin].flat()[0];
  for (const o of hid.splice(0)) o.visible = true;
  if (on) {
    const B = pl.B, w = B.hand_r.getWorldPosition(V()), nn = w.clone().sub(B.lowerarm_r.getWorldPosition(V())).normalize(), c = w.clone().lerp(B.middle_01_r.getWorldPosition(V()), 0.7);
    cuts[0].setFromNormalAndCoplanarPoint(nn, w.clone().addScaledVector(nn, -0.15));
    [V(1, 0, 0), V(-1, 0, 0), V(0, 1, 0), V(0, -1, 0), V(0, 0, 1), V(0, 0, -1)].forEach((a, i) => cuts[i + 1].setFromNormalAndCoplanarPoint(a, c.clone().addScaledVector(a, -0.2)));
    const g = racket, u = g.children[0].userData; cutRk.setFromNormalAndCoplanarPoint(V(-1, 0, 0).applyQuaternion(g.quaternion), g.localToWorld(V(u.butt + 0.27, 0, 0)));
    pl.model.traverse((o) => { if (o.isMesh && o.visible && o.material !== skin) { o.visible = false; hid.push(o); } });
  }
  if (on === cutOn) return; cutOn = on; 
  skin.clippingPlanes = on ? cuts : null; skin.needsUpdate = true;
  racket.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) { m.clippingPlanes = on ? [cutRk] : null; m.needsUpdate = true; } });
}
const speed = el('img', { src: new URL('../../racket/speed-legend-outline.png', import.meta.url).href, alt: '' }); // 4 px a mm; the tip on row 10, the butt on row 2754, the axis on column 560
speed.style.cssText = 'position:absolute;left:0;top:0;z-index:5;opacity:.4;pointer-events:none;transform-origin:0 0;display:none'; frame.appendChild(speed);
function sync() {
  for (const [q, b] of Object.entries(btns)) mark(b, q === sel);
  tools.style.display = sel === 'racket' ? 'flex' : 'none'; poseRow.style.display = sel === 'player' ? 'flex' : 'none'; hp.style.display = sel === 'hand' ? 'block' : 'none'; for (const [k, b] of Object.entries(poseBtns)) mark(b, k === pose()); const b = +st.beam || BEAM0;
  beamIn.value = b; beamOut.textContent = b.toFixed(1) + ' mm'; mark(flatBtn, !!st.flat); mark(spdBtn, !!st.speed);
  for (const [k, b] of Object.entries(hvBtns)) { if (k === 'racket') b.checked = !st.noRacket; else mark(b, k === hview()); }
  ctl.enableRotate = !flat(); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ }
}
beamIn.addEventListener('input', () => { st.beam = +beamIn.value; sync(); apply(); });
flatBtn.addEventListener('click', () => { st.flat = !st.flat; if (!st.flat) st.speed = false; fresh = true; sync(); apply(); });
spdBtn.addEventListener('click', () => { st.speed = !st.speed; if (st.speed && !st.flat) { st.flat = true; fresh = true; } sync(); apply(); });
ctl.addEventListener('end', keep); window.addEventListener('pagehide', keep);

// set the stage for what is picked: only it is there to draw
function apply() {
  const pv = sel === 'player', hv = sel === 'hand';
  if (sel === 'ball' && !ballMade) makeBall();
  ball.visible = sel === 'ball'; racket.visible = sel !== 'ball' && !(hv && st.noRacket); pl.root.visible = pl.ready && (pv || hv);
  if (!hv) alone(false); if (!pv) dress(null); // the cut is switched only when the Hand view is entered or left: switching it rebuilds the shaders
  if (sel === 'racket') standRacket();
  if (pl.ready && pv) { setPose(pose()); dress(pose()); }
  if (pl.ready && hv) { restPose(); dress(null); if (!st.hand) { st.hand = handStart(); fill(); } poseHand(); alone(true); }
  handles(pl.ready && lockH() && !st.noRacket);
  const bz = sel === 'racket' ? (+st.beam || BEAM0) / BEAM0 : 1; racket.traverse((o) => { if (o.isMesh && o.userData.part === 'frame') o.scale.z = bz; }); // the frame's depth only: strings, grip and cap stay
  // in the middle: the view is centred on it, and stays on it when its pose moves it
  const s = measure(), d = s.center.clone().sub(mid);
  if (fresh) {
    cam.up.set(0, 1, 0);
    let o = null; if (lockH() && pl.ready) { const v = hview(); o = (v === 'side' ? HF.e3.clone() : HF.e1.clone().multiplyScalar(v === 'front' ? 1 : -1)).multiplyScalar(fit(FLAT)); cam.up.copy(HF.f).negate(); } // side: from in front of the palm; front: from the index side, down the handle; back: from the little finger's. The wrist is up, so the knuckles point down
    o = o || (flat() ? V(0, 0, fit(FLAT)) : st.off[sel] ? V().fromArray(st.off[sel]) : (sel === 'racket' ? V(0.32, 0.1, 0.94) : V(0.5, 0.2, -0.84)).normalize().multiplyScalar(fit())); // far enough to hold all of it
    ctl.target.copy(s.center); cam.position.copy(s.center).add(o); fresh = false; keep();
  } else if (d.lengthSq() > 1e-12) { ctl.target.add(d); cam.position.add(d); }
  mid.copy(s.center); sun.target.position.copy(s.center); sun.position.copy(s.center).addScaledVector(sunDir, 10); sun.target.updateMatrixWorld();
  redraw();
}
const t0 = performance.now();
function tick() {
  requestAnimationFrame(tick);
  const moved = ctl.update(); if (!dirty && !moved && performance.now() - t0 > 8000) return; // nothing changed: nothing is drawn (the first seconds always are, while the files come in)
  dirty = false;
  const far = cam.position.distanceTo(ctl.target); cam.fov = flat() ? FLAT : FOV; cam.near = flat() ? Math.max(0.005, far - 2) : Math.max(0.005, far * 0.03); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  // the Speed's outline: same scale as the racket on screen, its butt on the racket's butt, its axis along the racket's
  const on = flat() && !!st.speed; speed.style.display = on ? 'block' : 'none';
  if (on) {
    const u = ends(), px = (x) => { const p = racket.localToWorld(V(x, 0, 0)).project(cam); return [(p.x + 1) / 2 * frame.clientWidth, (1 - p.y) / 2 * frame.clientHeight]; };
    const B = px(u.butt), T = px(u.tipX), k = Math.hypot(T[0] - B[0], T[1] - B[1]) / ((u.tipX - u.butt) * 1000) / 4;
    speed.style.transform = `translate(${B[0]}px,${B[1]}px) rotate(${Math.atan2(T[0] - B[0], B[1] - T[1])}rad) scale(${k}) translate(-560px,-2754px)`;
  }
  renderer.render(scene, cam);
}
sync(); apply(); setTimeout(() => { if (sel === 'racket') { fresh = !st.off.racket && !flat() ? true : fresh; apply(); } }, 1500); // the racket's file is in by now: stood up by its own ends
window.__viewer = { pick, pl, racket, measure, cam, ctl, grip, HF, frame, get ready() { return pl.ready && !!cloth && !!scene.environment; }, st };
tick();
