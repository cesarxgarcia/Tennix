// v2 viewer (?paint&view): the page exactly as it is (same objects, same light, same lens), with the loop's camera
// swapped for one you drive. Pick the ball, the player or the racket; drag to turn round it, scroll to zoom, right-drag
// to slide. The loop is held still at the bar's time, so the scrubber picks the moment and the view stays on the thing.
// What you picked, where you looked from and the time are kept across reloads (localStorage tnxView1).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const W = window.__paint, KEY = 'tnxView1', V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let st = {}; try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
st.off = st.off || {};
const THINGS = {
  ball: { name: 'Ball', d: 0.42, at: () => W.ball.getWorldPosition(V()) },
  player: { name: 'Player', d: 5, at: () => (W.player && W.player.B && W.player.B.pelvis ? W.player.B.pelvis.getWorldPosition(V()) : V(2.6, 0.9, 11.4)) },
  racket: { name: 'Racket', d: 1.5, at: () => { const g = W.racket, u = g.children[0] ? g.children[0].userData : null; g.updateMatrixWorld(true); return g.localToWorld(V(u && u.tipX != null ? (u.tipX + u.butt) / 2 : 0.3, 0, 0)); } }, // the middle of its length
};
const vcam = new THREE.PerspectiveCamera(30, 1, 0.01, 600), ctl = new OrbitControls(vcam, W.renderer.domElement);
ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.minDistance = 0.08; ctl.maxDistance = 80; ctl.zoomSpeed = 1.1;
let sel = THINGS[st.sel] ? st.sel : 'racket';
const keep = () => { st.sel = sel; st.off[sel] = vcam.position.clone().sub(ctl.target).toArray().map((v) => +v.toFixed(4)); st.s = +W.clock.s.toFixed(3); try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ } };
function pick(k) {
  sel = k; const t = THINGS[k].at(), o = st.off[k] ? V().fromArray(st.off[k]) : V(0.5, 0.28, -0.82).normalize().multiplyScalar(THINGS[k].d); // from the net's side, a little above
  ctl.target.copy(t); vcam.position.copy(t).add(o); ctl.update();
  for (const [q, b] of Object.entries(btns)) b.classList.toggle('on', q === k);
  keep();
}
// the list: three buttons on the picture's top left corner
const frame = document.querySelector('#paint .pframe'), box = document.createElement('div'), btns = {};
box.style.cssText = 'position:absolute;top:10px;left:10px;z-index:6;display:flex;gap:6px';
for (const [k, o] of Object.entries(THINGS)) { const b = document.createElement('button'); b.textContent = o.name; b.addEventListener('click', () => pick(k)); box.appendChild(b); btns[k] = b; }
frame.appendChild(box);
ctl.addEventListener('end', keep); window.addEventListener('pagehide', keep);

W.clock.s = st.s != null ? st.s : 0.288; // held still: by default the moment the racket meets the ball
const loopTick = window.__paintTick;
window.__paintTick = (dt) => {
  loopTick(dt); // the loop poses everything for the bar's time (and draws its own view, which the next draw replaces)
  const t = THINGS[sel].at(), d = t.clone().sub(ctl.target); if (d.lengthSq() > 1e-12) { ctl.target.add(d); vcam.position.add(d); } // stay on the thing as time moves
  ctl.update();
  const c = W.cam, far = vcam.position.distanceTo(t);
  c.position.copy(vcam.position); c.quaternion.copy(vcam.quaternion); c.fov = vcam.fov; c.near = Math.max(0.01, far * 0.04); c.updateProjectionMatrix(); c.updateMatrixWorld();
  const fib = W.ball.children.find((o) => o.isLineSegments); // the nap is drawn only when the ball is big enough to show it: judged from this camera, not the loop's
  if (fib) { const R = W.ball.geometry.parameters.radius, px = R / (c.position.distanceTo(W.ball.getWorldPosition(V())) * Math.tan(c.fov * Math.PI / 360)) * W.renderer.domElement.height / 2; fib.visible = W.P.ball.hair > 0 && px > 4; }
  if (W.lens && W.lens.level !== 2) W.lens.render({ dt: 0, cut: true, close: 0, focus: far });
  else { W.renderer.setRenderTarget(null); W.renderer.render(W.scene, c); }
};
pick(sel);
