// v2 viewer (?paint&view): one object alone in the middle of a plain stage, to turn round. Nothing of the court or the
// camera run: everything else in the scene is hidden and the loop's camera is replaced by one you drive.
// Pick the ball, the player or the racket; drag to turn, scroll to zoom, right-drag to slide.
// The objects are the page's own (same shapes, materials, sun and sky light). The loop is held still; the bar's time
// picks the player's pose. The racket stands upright, handle down, when it is the one picked.
// On the racket there are three more: Beam (the frame's depth, in mm), Flat (seen square on, with no perspective) and
// Speed 40% (the Head Speed's outline in black over it, at the same scale, butt to butt, when Flat is on).
// What you picked, where you looked from and those three are kept across reloads (localStorage tnxView2).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const W = window.__paint, KEY = 'tnxView2', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BACK = new THREE.Color('#7b7f85'), FOV = 30, FLAT = 1.5, BEAM0 = 18.5; // BEAM0: the frame's depth at the tip as the model is built, in mm // a plain mid grey: the black frame, the white strings and the yellow ball all read on it
let st = {}; try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
st.off = st.off || {};
const top = (o) => { while (o.parent && o.parent !== W.scene) o = o.parent; return o; };
const THINGS = {
  ball: { name: 'Ball', show: () => [W.ball] },
  player: { name: 'Player', show: () => [W.player.root, W.racket] }, // his racket stays in his hand
  racket: { name: 'Racket', show: () => [W.racket] },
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
const speed = el('img', { src: new URL('../../racket/speed-legend-outline.png', import.meta.url).href, alt: '' }); // 4 px a mm; the tip on row 10, the butt on row 2754, the axis on column 560
speed.style.cssText = 'position:absolute;left:0;top:0;z-index:5;opacity:.4;pointer-events:none;transform-origin:0 0;display:none'; frame.appendChild(speed);
function sync() {
  tools.style.display = sel === 'racket' ? 'flex' : 'none'; const b = +st.beam || BEAM0;
  beamIn.value = b; beamOut.textContent = b.toFixed(1) + ' mm'; mark(flatBtn, !!st.flat); mark(spdBtn, !!st.speed);
  ctl.enableRotate = !flat(); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ }
}
beamIn.addEventListener('input', () => { st.beam = +beamIn.value; sync(); });
flatBtn.addEventListener('click', () => { st.flat = !st.flat; if (!st.flat) st.speed = false; fresh = true; sync(); });
spdBtn.addEventListener('click', () => { st.speed = !st.speed; if (st.speed && !st.flat) { st.flat = true; fresh = true; } sync(); });
sync();
ctl.addEventListener('end', keep); window.addEventListener('pagehide', keep);

W.clock.s = W.clock.s; // held still, at the time the bar shows
const loopTick = window.__paintTick;
window.__paintTick = (dt) => {
  loopTick(dt); // the loop poses the player and the racket for the bar's time (and draws its own view, replaced below)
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
