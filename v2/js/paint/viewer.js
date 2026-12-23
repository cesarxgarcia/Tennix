// v2 viewer (?paint&view): one object alone in the middle of a plain stage, to turn round. Nothing of the court or the
// camera run: everything else in the scene is hidden and the loop's camera is replaced by one you drive.
// Pick the ball, the player or the racket; drag to turn, scroll to zoom, right-drag to slide.
// The objects are the page's own (same shapes, materials, sun and sky light). The loop is held still; the bar's time
// picks the player's pose. The racket stands upright, handle down, when it is the one picked.
// What you picked and where you looked from are kept across reloads (localStorage tnxView2).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const W = window.__paint, KEY = 'tnxView2', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const BACK = new THREE.Color('#7b7f85'), FOV = 30; // a plain mid grey: the black frame, the white strings and the yellow ball all read on it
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
const size = V(); function fit() { box.getSize(size); const a = W.cam.aspect || 16 / 9; return (Math.max(size.y, Math.hypot(size.x, size.z) / a) / 2 / Math.tan(FOV * Math.PI / 360) + Math.hypot(size.x, size.z) / 2) * 1.12; }
const vcam = new THREE.PerspectiveCamera(FOV, 1, 0.01, 600), ctl = new OrbitControls(vcam, W.renderer.domElement);
ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.minDistance = 0.05; ctl.maxDistance = 40; ctl.zoomSpeed = 1.1;
let sel = THINGS[st.sel] ? st.sel : 'racket', fresh = true, mid = V();
const keep = () => { st.sel = sel; st.off[sel] = vcam.position.clone().sub(ctl.target).toArray().map((v) => +v.toFixed(4)); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ } };
function pick(k) { sel = k; fresh = true; for (const [q, b] of Object.entries(btns)) b.classList.toggle('on', q === k); }
// the list: three buttons on the picture's top left corner
const frame = document.querySelector('#paint .pframe'), list = document.createElement('div'), btns = {};
list.style.cssText = 'position:absolute;top:10px;left:10px;z-index:6;display:flex;gap:6px';
for (const [k, o] of Object.entries(THINGS)) { const b = document.createElement('button'); b.textContent = o.name; b.addEventListener('click', () => pick(k)); list.appendChild(b); btns[k] = b; }
frame.appendChild(list);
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
  if (sel === 'ball') { W.ball.matrix.compose(W.ball.position, W.ball.quaternion, V(1, 1, 1)); W.ball.matrixWorldNeedsUpdate = true; } // round: the loop flattens it for the frame it is on the strings
  // in the middle: the view is centred on it, and stays on it when the bar's time moves it
  const s = measure(), d = s.center.clone().sub(mid);
  if (fresh) {
    const o = st.off[sel] ? V().fromArray(st.off[sel]) : (sel === 'racket' ? V(0.32, 0.1, 0.94) : V(0.5, 0.2, -0.84)).normalize().multiplyScalar(fit()); // far enough to hold all of it
    ctl.target.copy(s.center); vcam.position.copy(s.center).add(o); fresh = false; keep();
  } else if (d.lengthSq() > 1e-12) { ctl.target.add(d); vcam.position.add(d); }
  mid.copy(s.center); ctl.update();
  const c = W.cam, far = vcam.position.distanceTo(ctl.target);
  c.position.copy(vcam.position); c.quaternion.copy(vcam.quaternion); c.fov = FOV; c.near = Math.max(0.005, far * 0.03); c.updateProjectionMatrix(); c.updateMatrixWorld();
  const fib = W.ball.children.find((q) => q.isLineSegments); // the nap is drawn when the ball is big enough to show it: judged from this camera, not the loop's
  if (fib) { const R = W.ball.geometry.parameters.radius, px = R / (c.position.distanceTo(W.ball.getWorldPosition(V())) * Math.tan(c.fov * Math.PI / 360)) * W.renderer.domElement.height / 2; fib.visible = W.P.ball.hair > 0 && px > 4; }
  if (W.lens && W.lens.level !== 2) W.lens.render({ dt: 0, cut: true, close: 0, focus: far });
  else { W.renderer.setRenderTarget(null); W.renderer.render(W.scene, c); }
};
pick(sel);
