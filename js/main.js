import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { COURT, DEFAULTS, LEGACY, clone, merge } from './state.js';
import { solve, netYForSpeed, R } from './ball.js';
import { ShotRig, LegacyRig, smoothSeries, monotone, fewTurns, turnsIn, forwardOf, rightOf, wobble } from './camera.js';
import { evalCurve, invertCurve, slopeAt, CurveEditor, SpeedPlot } from './curve.js';
import { Timeline } from './timeline.js';
import { buildCourt, buildNet, buildSideDots, retone, setLineView } from './court.js';
import { C, setTheme } from './theme.js';
import { Racket } from './racket.js';
import { Panel, el } from './ui.js';

const $ = (s) => document.querySelector(s);
const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clamp01 = (x) => clamp(x, 0, 1);
const rad = (d) => d * Math.PI / 180;
const deg = (r) => r * 180 / Math.PI;
const r3 = (v) => Math.round(v * 1000) / 1000;
const HEX = C; // live palette (theme.js)
const tone = (m, t) => { m.userData.tone = t; m.color.set(C[t]); return m; };

// ---------- state ----------
let S = clone(DEFAULTS);
const UI_KEY = 'tennix.ui.v1';
const U = Object.assign(
  { t: 0, playing: false, loop: true, rate: 1, dirBall: 6, shotBall: 1, guides: false, dirCam: null, solo: null, sel: null, margin: 0.06 },
  (() => { try { return JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch { return {}; } })(),
);
U.playing = false;
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
setTheme(darkMQ.matches ? 'dark' : 'light'); // follows the system
let uiSaved = '';
setInterval(() => { const s = JSON.stringify(U); if (s !== uiSaved) { try { localStorage.setItem(UI_KEY, s); uiSaved = s; } catch {} } }, 800);

let sol = null;
const rig = new ShotRig();
let keys = []; // shots resolved to their moments, in time order
const M = {}; // markers
window.__tennix = { U, M, rig, get S() { return S; }, get sol() { return sol; }, get keys() { return keys; }, get shotCam() { return shotCam; }, get dirCam() { return dirCam; }, get rings() { return aimRings; }, get knobs() { return aimKnobs; }, camAt: (t) => camAt(t, false), rebuild: () => rebuild(), ballAt: (t, o) => ballAt(t, o) }; // console access while tuning

// ---------- history + saving ----------
let undo = [], redo = [], committed = '';
function commit() {
  const s = JSON.stringify(S);
  if (s === committed) return;
  if (committed) undo.push(committed);
  if (undo.length > 300) undo.shift();
  redo = []; committed = s; scheduleSave();
  if (window.__logReady) renderLog();
}
function restore(s) { loadSetup(JSON.parse(s)); committed = s; rebuild(); rebuildCamPanel(); scheduleSave(); markTrack(); if (window.__logReady) renderLog(); }
function doUndo() { if (!undo.length) return; redo.push(committed); restore(undo.pop()); }
function doRedo() { if (!redo.length) return; undo.push(committed); restore(redo.pop()); }

// Every change is kept in the browser at once (backup) and written to setup.json.
// If the server is off, it keeps retrying, so nothing is lost.
const BACKUP_KEY = 'tennix.setup.backup';
let saveTimer = null, retryTimer = null;
function scheduleSave() {
  try { localStorage.setItem(BACKUP_KEY, JSON.stringify({ at: Date.now(), S })); } catch {}
  clearTimeout(saveTimer); setStatus('saving…'); saveTimer = setTimeout(saveFile, 400);
}
async function saveFile() {
  clearTimeout(retryTimer);
  try {
    const r = await fetch('setup.json', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S, null, 2) });
    if (!r.ok) throw new Error(r.status);
    try { localStorage.setItem(BACKUP_KEY, JSON.stringify({ at: Date.now(), S, saved: true })); } catch {}
    setStatus('saved to setup.json');
  } catch {
    setStatus('server off: kept in browser, retrying', true);
    retryTimer = setTimeout(saveFile, 3000);
  }
}
function setStatus(t, warn) { const e = $('#status'); if (e) { e.textContent = t; e.classList.toggle('warn', !!warn); } }

// ---------- renderers, scene ----------
const dirCanvas = $('#dirCanvas'), shotCanvas = $('#shotCanvas');
const rDir = new THREE.WebGLRenderer({ canvas: dirCanvas, antialias: true });
const rShot = new THREE.WebGLRenderer({ canvas: shotCanvas, antialias: true });
for (const r of [rDir, rShot]) { r.setPixelRatio(devicePixelRatio); r.setClearColor(C.clear); }
const scene = new THREE.Scene();
const dirPersp = new THREE.PerspectiveCamera(45, 1, 0.05, 500);
const dirOrtho = new THREE.OrthographicCamera(-1, 1, 1, -1, -300, 600);
let dirCam = dirPersp;
const shotCam = new THREE.PerspectiveCamera(50, 16 / 9, 0.03, 500);
const orbit = new OrbitControls(dirCam, dirCanvas);
orbit.zoomToCursor = true; // the wheel zooms on the pointer
// View presets, each framed to the court for the Director view's current size.
// Top and Side are orthographic (flat); Persp and Back are perspective.
let orthoHalf = 15;
const dirAspect = () => dirCanvas.clientWidth / Math.max(1, dirCanvas.clientHeight) || 1.5;
function updateOrtho() {
  const a = dirAspect();
  dirOrtho.left = -orthoHalf * a; dirOrtho.right = orthoHalf * a; dirOrtho.top = orthoHalf; dirOrtho.bottom = -orthoHalf;
  dirOrtho.updateProjectionMatrix();
}
function useCam(c) {
  dirCam = c; orbit.object = c; tc.camera = c;
  if (c === dirOrtho) updateOrtho();
  else { c.aspect = dirAspect(); c.updateProjectionMatrix(); }
}
const PAD = 1.5; // metres of air around the court
const CW = COURT.W / 2, CL = COURT.half;
let fitPos = null;
// Screen space kept clear of the overlays: the selector rows on top, the tips line below.
const INSET_TOP = 120, INSET_BOTTOM = 28;
function setView(k) {
  const W = dirCanvas.clientWidth || 600, H = dirCanvas.clientHeight || 400;
  const usable = Math.max(60, H - INSET_TOP - INSET_BOTTOM), lift = (INSET_TOP - INSET_BOTTOM) / 2;
  dirPersp.clearViewOffset();
  if (k === 'top') {
    useCam(dirOrtho);
    const m = Math.max(2 * (CL + PAD) / usable, 2 * (CW + PAD) / W); // metres per pixel
    orthoHalf = m * H / 2; dirOrtho.zoom = 1; updateOrtho();
    const z = -lift * m; // screen up is the far end (-z)
    dirOrtho.up.set(0, 1, 0); dirOrtho.position.set(0, 120, z + 0.0001); orbit.target.set(0, 0, z);
  } else if (k === 'side') {
    useCam(dirOrtho);
    const m = Math.max(2 * (CL + PAD) / W, 10 / usable);
    orthoHalf = m * H / 2; dirOrtho.zoom = 1; updateOrtho();
    const y = orthoHalf - PAD - INSET_BOTTOM * m; // ground sits just above the tips line
    dirOrtho.up.set(0, 1, 0); dirOrtho.position.set(120, y, 0); orbit.target.set(0, y, 0);
  } else if (k === 'back') { // dead behind the near baseline, 1.6 m back, eyes at 1.8 m
    useCam(dirPersp);
    dirPersp.position.set(0, 1.8, CL + 1.6); orbit.target.set(0, 0, -CL);
  } else { // persp: three-quarter view that fits the whole court in the clear area
    useCam(dirPersp);
    const r = Math.hypot(CL + PAD, CW + PAD, 1.5);
    const vf = 2 * Math.atan(Math.tan(rad(dirPersp.fov) / 2) * usable / H);
    const hf = 2 * Math.atan(Math.tan(rad(dirPersp.fov) / 2) * W / H);
    const d = r / Math.sin(Math.min(vf, hf) / 2);
    orbit.target.set(0, 0.5, 0);
    dirPersp.position.copy(new V3(1, 0.75, 1.15).normalize().multiplyScalar(d).add(orbit.target));
    dirPersp.setViewOffset(W, H, 0, -lift, W, H);
  }
  orbit.update();
  U.view = k; fitPos = dirCam.position.clone();
  markView(); saveDirCam();
}
function markView() { document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === U.view)); }
function saveDirCam() {
  U.dirCam = { type: dirCam === dirOrtho ? 'ortho' : 'persp', p: dirCam.position.toArray(), t: orbit.target.toArray(), half: orthoHalf, zoom: dirOrtho.zoom };
}
orbit.addEventListener('end', () => {
  if (fitPos && (dirCam.position.distanceTo(fitPos) > 1e-4 || (dirCam === dirOrtho && dirOrtho.zoom !== 1))) { U.view = null; fitPos = null; markView(); }
  saveDirCam();
});

const sideDots = buildSideDots(), tmpDir = new V3();
scene.add(buildCourt(), buildNet(), sideDots);
const editor = new THREE.Group();
scene.add(editor);

// The ball: solid, in the ball colour, with a thick white seam (the real ball's curve) and a
// CG logo, painted on it so the spin reads at any rpm. Repainted when the theme changes.
const ballTex = new THREE.CanvasTexture(document.createElement('canvas'));
ballTex.colorSpace = THREE.SRGBColorSpace;
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), new THREE.MeshBasicMaterial({ map: ballTex }));
scene.add(ballMesh);
function paintBall() {
  const W = 1024, H = 512, w = 512, h = 256, SEAM = 0.1; // seam half-width, radians
  // the seam: a closed curve on the sphere; turned so the clear patch for the logo sits on the equator
  const seamPts = (swap) => { const b = 0.25, a = 1 - b, z = 2 * Math.sqrt(a * b), p = [];
    for (let i = 0; i < 240; i++) { const t = i / 240 * Math.PI * 2, v = [a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), z * Math.sin(2 * t)];
      p.push(swap ? [v[0], v[2], v[1]] : v); } return p; };
  const dirOf = (px, py, ww, hh) => { const th = (py + 0.5) / hh * Math.PI, ph = (px + 0.5) / ww * Math.PI * 2;
    return [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]; };
  const near = (pts, d) => { let m = -2; for (const q of pts) { const c = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; if (c > m) m = c; } return Math.acos(Math.min(1, m)); };
  let best = null;
  for (const swap of [false, true]) { const pts = seamPts(swap); let far = { d: -1 };
    for (let py = 4; py < 64; py += 4) for (let px = 0; px < 128; px += 4) { const d = near(pts, dirOf(px, py, 128, 64)); if (d > far.d) far = { d, px, py }; }
    const lat = Math.abs(far.py / 64 - 0.5); if (!best || lat < best.lat) best = { pts, far, lat }; }
  const small = document.createElement('canvas'); small.width = w; small.height = h;
  const sg = small.getContext('2d'), img = sg.createImageData(w, h);
  const hx = parseInt(C.ball.slice(1), 16), yb = [hx >> 16 & 255, hx >> 8 & 255, hx & 255];
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const d = near(best.pts, dirOf(px, py, w, h)), k = Math.min(1, Math.max(0, (SEAM - d) / 0.02 + 0.5)), o = (py * w + px) * 4; // soft edge
    for (let c = 0; c < 3; c++) img.data[o + c] = Math.round(yb[c] + (255 - yb[c]) * k);
    img.data[o + 3] = 255;
  }
  sg.putImageData(img, 0, 0);
  const cv = ballTex.image; cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, W, H);
  // the logo, on the clear patch (and its twin on the far side)
  g.fillStyle = '#16181d'; g.font = '800 92px Geist, Inter, Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lx = best.far.px / 128 * W, ly = best.far.py / 64 * H;
  for (const x of [lx, (lx + W / 2) % W]) g.fillText('CG', x, ly);
  ballTex.needsUpdate = true;
}
paintBall();
const traj = new THREE.Line(new THREE.BufferGeometry(), tone(new THREE.LineBasicMaterial({ transparent: true, opacity: 0.5 }), 'ball'));
const aimTicks = new THREE.LineSegments(new THREE.BufferGeometry(), tone(new THREE.LineBasicMaterial(), 'cam'));
const camPath = new THREE.Line(new THREE.BufferGeometry(), tone(new THREE.LineBasicMaterial({ transparent: true, opacity: 0.75 }), 'cam'));
const frus = new THREE.LineSegments(new THREE.BufferGeometry(), tone(new THREE.LineBasicMaterial(), 'cam'));
const lookLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(), new V3(0, 0, -1)]), tone(new THREE.LineDashedMaterial({ dashSize: 0.25, gapSize: 0.18, transparent: true, opacity: 0.5 }), 'cam'));
const trajIn = new THREE.Line(new THREE.BufferGeometry(), tone(new THREE.LineDashedMaterial({ dashSize: 0.2, gapSize: 0.14, transparent: true, opacity: 0.5 }), 'ball'));
editor.add(traj, trajIn, camPath, frus, lookLine, aimTicks);

function ringGeo(r, n = 48) { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push(new V3(Math.cos(a) * r, 0, Math.sin(a) * r)); } return new THREE.BufferGeometry().setFromPoints(p); }
const bounceRing = new THREE.Line(ringGeo(0.22), tone(new THREE.LineBasicMaterial(), 'ball'));
bounceRing.position.y = 0.004;
const netRing = new THREE.Line(ringGeo(0.12), tone(new THREE.LineBasicMaterial(), 'ball'));
netRing.rotation.x = Math.PI / 2;
editor.add(bounceRing, netRing);
// The landing pulse: two yellow rings ripple out on the court as the ball touches down.
// They live in the scene (not the editor), so the shot shows them too.
const PULSE = { life: 0.6, reach: 1.2, gap: 0.12 }; // seconds each ring lives, metres it spreads to, seconds between the rings
const pulses = [0, 1].map(() => { const l = new THREE.Line(ringGeo(1, 64), tone(new THREE.LineBasicMaterial({ transparent: true }), 'ball')); l.visible = false; scene.add(l); return l; });
// The ball's shadow on the court, straight below it (light from overhead): a soft disc that
// grows fainter and wider as the ball rises, so its height reads at a glance.
const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.55, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), tone(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }), 'shadow'));
shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 1; scene.add(shadow);
function sizeShadow() { // after the view sets the ball's size
  const h = Math.max(0, ballMesh.position.y - R);
  shadow.position.set(ballMesh.position.x, 0.004, ballMesh.position.z);
  shadow.scale.setScalar(ballMesh.scale.x * R * 2.6 * (1 + h * 0.35));
  shadow.material.opacity = 0.85 / (1 + h * 0.8); // dark: it dims the court lines and grid beneath it
  shadow.visible = ballMesh.visible;
}
function placePulse(t) {
  const tb = S.timing.ballBounce, [bx, bz] = S.ball.bounce;
  pulses.forEach((l, k) => {
    const u = (t - tb - k * PULSE.gap) / PULSE.life;
    l.visible = u > 0 && u < 1;
    if (!l.visible) return;
    const e = 1 - (1 - u) * (1 - u) * (1 - u); // fast out, easing as it spreads
    l.position.set(bx, 0.006, bz); l.scale.setScalar(Math.max(0.01, e * PULSE.reach));
    l.material.opacity = (1 - u) * (1 - u);
  });
}

const racket = new Racket(C.racket, C.arm);
tone(racket.mat, 'racket'); tone(racket.armMat, 'arm');
scene.add(racket.group);

// ---------- handles ----------
const handleGeo = new THREE.SphereGeometry(1, 14, 10);
const handles = [];
function makeHandle(kind, idx, color) {
  const m = new THREE.Mesh(handleGeo, new THREE.MeshBasicMaterial({ color: C[color], transparent: true, opacity: 0.9, depthTest: false }));
  m.renderOrder = 10;
  m.userData = { kind, idx, tone: color };
  editor.add(m); handles.push(m);
  return m;
}
const hIncoming = makeHandle('incoming', 0, 'ball');
const hPost = makeHandle('post', 0, 'ball');
const hAim = makeHandle('aim', 0, 'cam'); // the end of the look line: drag it to point the camera
const hContact = makeHandle('contact', 0, 'ball');
const hNet = makeHandle('net', 0, 'ball');
const hBounce = makeHandle('bounce', 0, 'ball');
const hShoulder = makeHandle('shoulder', 0, 'racket');
let camHandles = [];
function syncCamHandles() {
  while (camHandles.length > S.shots.length) { const h = camHandles.pop(); editor.remove(h); handles.splice(handles.indexOf(h), 1); }
  while (camHandles.length < S.shots.length) camHandles.push(makeHandle('cam', camHandles.length, 'cam'));
}
const handleFor = (sel) => !sel ? null : sel.kind === 'cam' ? camHandles[sel.idx] : { aim: hAim, incoming: hIncoming, post: hPost, contact: hContact, net: hNet, bounce: hBounce, shoulder: hShoulder }[sel.kind];

const tc = new TransformControls(dirCam, dirCanvas);
// restore the last director view
if (U.view) setView(U.view);
else if (U.dirCam) {
  useCam(U.dirCam.type === 'ortho' ? dirOrtho : dirPersp);
  orthoHalf = U.dirCam.half || orthoHalf; dirOrtho.zoom = U.dirCam.zoom || 1; updateOrtho();
  dirCam.position.fromArray(U.dirCam.p); orbit.target.fromArray(U.dirCam.t); orbit.update();
} else setView('persp');
tc.setSize(0.75);
const tcHelper = tc.getHelper();
scene.add(tcHelper);
tc.addEventListener('dragging-changed', (e) => { orbit.enabled = !e.value; if (!e.value) commit(); });
tc.addEventListener('objectChange', () => { writeHandle(tc.object); rebuild(); });

// Point the camera at a spot: the shot at the playhead (a new one if there is none) turns
// to face it. Tracking is switched off, so the aim is yours.
function aimAt(q) {
  const i = shotAt(U.t, true), sh = S.shots[i];
  const d = [q[0] - sh.p[0], q[1] - sh.p[1], q[2] - sh.p[2]], L = Math.hypot(...d);
  if (L < 0.2) return;
  let yaw = Math.atan2(d[0], -d[2]) * 180 / Math.PI;
  while (yaw - sh.yaw > 180) yaw -= 360;
  while (yaw - sh.yaw < -180) yaw += 360;
  const lock = U.view === 'top' ? 'pan' : U.view === 'side' ? 'tilt' : null; // Top: side to side only; Side: up and down only
  if (lock !== 'tilt') sh.yaw = r3(yaw);
  if (lock !== 'pan') sh.pitch = r3(clamp(Math.asin(-d[1] / L) * 180 / Math.PI, -89, 90));
  sh.set = true;
  if (S.camera.track !== 'off') { S.camera.track = 'off'; markTrack(); }
}
function writeHandle(h) {
  const p = h.position, d = h.userData;
  if (d.kind === 'contact') S.ball.contact = [p.x, Math.max(0.05, p.y), p.z];
  else if (d.kind === 'aim') aimAt(p.toArray());
  else if (d.kind === 'incoming') S.ball.incoming = [p.x, Math.max(0.05, p.y), p.z];
  else if (d.kind === 'post') S.ball.post = [p.x, Math.max(0.05, p.y), p.z];
  else if (d.kind === 'bounce') S.ball.bounce = [p.x, p.z];
  else if (d.kind === 'net') S.ball.netY = Math.max(0.2, p.y);
  else if (d.kind === 'cam') { S.shots[d.idx].p = [p.x, p.y, p.z]; S.shots[d.idx].set = true; }
  else if (d.kind === 'shoulder') S.racket.shoulder = [p.x - S.ball.contact[0], p.y - S.ball.contact[1], p.z - S.ball.contact[2]];
}

function select(sel) {
  if (sel && !handleFor(sel)) sel = null;
  U.sel = sel;
  if (sel) U.group = groupOf(sel.kind);
  const h = handleFor(sel);
  if (!h) { tc.detach(); } else {
    tc.attach(h);
    const k = sel.kind;
    tc.showX = k !== 'net'; tc.showZ = k !== 'net'; tc.showY = k !== 'bounce';
    if (k === 'aim') { const top = U.view === 'top', side = U.view === 'side'; tc.showX = !side; tc.showZ = !side; tc.showY = !top; }
  }
  for (const m of handles) m.material.color.set(m === h ? C.sel : C[m.userData.tone]);
  dimGroups();
  rebuildCamPanel();
  renderSelbar();
  showDelBtn();
  syncShot();
}
// Delete button, bottom right of the Director view, while a camera shot is selected.
const delBtn = el('button', 'delbtn', $('#dirView'));
delBtn.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.6 6.5v4.5M9.4 6.5v4.5"/></svg>';
delBtn.addEventListener('click', () => deleteShot());
function showDelBtn() {
  const on = !!(U.sel && U.sel.kind === 'cam' && S.shots[U.sel.idx]);
  delBtn.style.display = on ? '' : 'none';
  if (on) { delBtn.disabled = S.shots.length <= 1; delBtn.title = S.shots.length <= 1 ? 'The last shot stays' : 'Delete shot ' + shotLabel(S.shots[U.sel.idx]) + ' (Delete key)'; }
}
function deleteShot() {
  if (!U.sel || U.sel.kind !== 'cam' || S.shots.length <= 1) return;
  S.shots.splice(U.sel.idx, 1); select(null); rebuild(); commit();
}

let down = null;
dirCanvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, gizmo: tc.axis !== null }; });
dirCanvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4, gz = down.gizmo;
  down = null;
  if (moved || gz) return;
  const r = dirCanvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  const ray = new THREE.Raycaster();
  ray.setFromCamera(ndc, dirCam);
  if (e.altKey) { // Alt-click the court: drop the bounce mark there
    const hit = new V3();
    if (ray.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), 0), hit)) { S.ball.bounce = [hit.x, hit.z]; rebuild(); commit(); }
    return;
  }
  const hit = ray.intersectObjects(handles.filter((h) => groupOf(h.userData.kind) === U.group && handleShown(h)), false)[0];
  select(hit ? { kind: hit.object.userData.kind, idx: hit.object.userData.idx } : null);
});

// ---------- aim rings: grab to turn the selected camera ----------
// Two flat rings around the selected camera, like an atom icon. The flat one (seen as a
// circle from Top) turns it left and right; the upright one, standing along where it
// looks (seen as a circle from Side), tilts it up and down.
const ringUnit = (() => { const p = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2; p.push(new V3(Math.cos(a), 0, Math.sin(a))); } return new THREE.BufferGeometry().setFromPoints(p); })();
const mkRing = () => { const l = new THREE.Line(ringUnit, new THREE.LineBasicMaterial({ color: C.cam, depthTest: false, transparent: true })); l.renderOrder = 11; return l; };
const knobGeo = new THREE.SphereGeometry(1, 12, 8);
const mkKnob = () => { const m = new THREE.Mesh(knobGeo, new THREE.MeshBasicMaterial({ color: C.cam, depthTest: false, transparent: true })); m.renderOrder = 12; return m; };
const aimRings = { pan: mkRing(), tilt: mkRing() }, aimKnobs = { pan: mkKnob(), tilt: mkKnob() };
scene.add(aimRings.pan, aimRings.tilt, aimKnobs.pan, aimKnobs.tilt);
const ringShown = { pan: false, tilt: false };
let ringHot = null, ringDrag = null, ringsOn = false; // ringsOn: drawn in the Director view this frame
const ringShot = () => U.sel && U.sel.kind === 'cam' && S.shots[U.sel.idx] ? U.sel.idx : -1;
// World size of one screen pixel at a point, in the Director view.
function pxAt(q) {
  const H = dirCanvas.clientHeight || 500;
  if (dirCam === dirOrtho) return (dirOrtho.top - dirOrtho.bottom) / dirOrtho.zoom / H;
  return 2 * dirCam.position.distanceTo(q) * Math.tan(rad(dirCam.fov / 2)) / H;
}
// The rings sit inside the move arrows (0.4 of their scale; the tips reach 0.6);
// a ring dot still takes the click before an arrow does.
function arrowScale(c) {
  const f = dirCam === dirOrtho ? (dirOrtho.top - dirOrtho.bottom) / dirOrtho.zoom
    : dirCam.position.distanceTo(c) * Math.min(1.9 * Math.tan(rad(dirCam.fov / 2)) / dirCam.zoom, 7);
  return f * tc.size / 4;
}
// The tilt ring stands along the heading; in Side view it faces you, so it reads as a full circle.
const viewDir = () => dirCam.getWorldDirection(new V3());
// Where a stop aims. While the camera tracks the ball, every stop but Start and End aims at the ball (base),
// and its ring turn (ao) goes on top; otherwise it's the stop's own pan and tilt.
function stopAim(i) {
  const sh = S.shots[i];
  if (S.camera.track === 'off' || S.camera.track === false || i === 0 || i === S.shots.length - 1 || !keys[i]) return { yaw: sh.yaw, pitch: sh.pitch, base: null };
  const o = { pos: new V3(...sh.p), yaw: sh.yaw, pitch: sh.pitch, roll: 0, fov: sh.fov || 50 };
  aimTracked(keys[i].t, o);
  const ao = sh.ao || [0, 0];
  return { yaw: o.yaw + ao[0], pitch: clamp(o.pitch + ao[1], -89, 90), base: { yaw: o.yaw, pitch: o.pitch } };
}
function ringPlane(k, sh, A) {
  const c = new V3(...sh.p);
  let n = new V3(0, 1, 0);
  if (k === 'tilt') {
    const v = viewDir(); v.y = 0;
    n = U.view === 'side' && v.lengthSq() > 1e-6 ? v.normalize() : rightOf(A.yaw).normalize();
  }
  // The heading laid into the tilt ring: up/down is measured from it.
  let f = forwardOf(A.yaw, 0, new V3()); f.addScaledVector(n, -f.dot(n));
  if (k === 'tilt' && f.lengthSq() < 0.01) f = new V3(0, 1, 0).cross(n);
  return { c, n, f: f.normalize(), r: 0.4 * arrowScale(c) };
}
// A ring seen edge on is only a line: it hides and can't be grabbed (Top shows the flat ring, Side the upright one).
const edgeOn = (P) => Math.abs(viewDir().dot(P.n)) < 0.15;
function placeRings() {
  const i = ringShot(), on = i >= 0 && U.show.cam !== false && U.show.stops !== false && U.group === 'camera';
  ringsOn = on;
  for (const k of ['pan', 'tilt']) { aimRings[k].visible = aimKnobs[k].visible = ringShown[k] = on; }
  if (!on) return;
  const sh = S.shots[i], A = ringDrag ? ringDrag.A : stopAim(i);
  for (const k of ['pan', 'tilt']) {
    const P = ringPlane(k, sh, A), { c, n, r } = P, ring = aimRings[k];
    const shown = !edgeOn(P); ring.visible = aimKnobs[k].visible = ringShown[k] = shown;
    if (!shown) continue;
    ring.position.copy(c); ring.scale.setScalar(r);
    ring.quaternion.setFromUnitVectors(new V3(0, 1, 0), n);
    const hot = ringDrag ? ringDrag.k === k : ringHot === k, col = hot ? C.sel : C.cam;
    ring.material.color.set(col); ring.material.opacity = hot ? 1 : 0.8;
    const d = k === 'pan' ? forwardOf(A.yaw, 0, tmpDir) : tmpDir.copy(P.f).multiplyScalar(Math.cos(rad(A.pitch))).add(new V3(0, -Math.sin(rad(A.pitch)), 0));
    aimKnobs[k].position.copy(c).addScaledVector(d, r);
    aimKnobs[k].scale.setScalar(7 * pxAt(aimKnobs[k].position));
    aimKnobs[k].material.color.set(col);
  }
}
function rayAt(e) {
  const r = dirCanvas.getBoundingClientRect(), ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), dirCam);
  return ray.ray;
}
// Where the pointer meets a ring's plane, or null when the ring is seen edge on.
function ringHit(ray, P, minCos) {
  if (Math.abs(ray.direction.dot(P.n)) < minCos) return null;
  const hit = new V3();
  return ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(P.n, P.c), hit) ? hit : null;
}
function ringUnder(e) {
  const i = ringShot();
  if (i < 0 || !ringsOn) return null;
  // The dots win over everything, the move arrows included: within 16 px of one, it's yours.
  const r = dirCanvas.getBoundingClientRect();
  for (const k of ['pan', 'tilt']) {
    if (!ringShown[k]) continue;
    const q = aimKnobs[k].position.clone().project(dirCam);
    if (Math.hypot(r.left + (q.x + 1) / 2 * r.width - e.clientX, r.top + (1 - q.y) / 2 * r.height - e.clientY) < 16) return k;
  }
  if (tc.axis !== null) return null;
  const ray = rayAt(e), sh = S.shots[i], A = stopAim(i);
  let best = null, bestD = 12; // within 12 px of the ring
  for (const k of ['pan', 'tilt']) {
    const P = ringPlane(k, sh, A), hit = edgeOn(P) ? null : ringHit(ray, P, 0.12);
    if (!hit) continue;
    const dpx = Math.abs(hit.distanceTo(P.c) - P.r) / pxAt(hit);
    if (dpx < bestD) { bestD = dpx; best = k; }
  }
  return best;
}
// The pointer's angle around a ring: pan as a heading, tilt as up/down from the heading.
function ringAngle(k, P, hit) {
  const d = hit.clone().sub(P.c);
  if (k === 'pan') return Math.hypot(d.x, d.z) < 1e-4 ? null : Math.atan2(d.x, -d.z) * 180 / Math.PI;
  return Math.atan2(-d.y, d.dot(P.f)) * 180 / Math.PI;
}
function turnByRing(e) {
  const sh = S.shots[ringDrag.i], P = ringDrag.P, A = ringDrag.A, hit = ringHit(rayAt(e), P, 0.02);
  if (!hit) return;
  // Relative: the camera keeps where it points at the click and turns only by how far you drag.
  const g = ringAngle(ringDrag.k, P, hit);
  if (g == null) return;
  if (ringDrag.last == null) { ringDrag.last = g; return; }
  let dg = g - ringDrag.last;
  while (dg > 180) dg -= 360;
  while (dg < -180) dg += 360;
  ringDrag.last = g;
  if (ringDrag.k === 'pan') A.yaw += dg;
  else A.pitch = clamp(A.pitch + dg, -89, 90);
  // Tracking is never touched: the turn goes on top of it (ao), or, untracked, into the stop's own pan and tilt.
  if (A.base) sh.ao = [r3(A.yaw - A.base.yaw), r3(A.pitch - A.base.pitch)];
  else { sh.yaw = r3(A.yaw); sh.pitch = r3(A.pitch); }
  sh.set = true;
  rebuild();
}
dirCanvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const k = ringUnder(e);
  if (!k) return;
  e.stopImmediatePropagation(); e.preventDefault();
  ringDrag = { k, i: ringShot(), id: e.pointerId };
  ringDrag.A = stopAim(ringDrag.i);
  ringDrag.P = ringPlane(k, S.shots[ringDrag.i], ringDrag.A); // held for the whole drag, so nothing flips mid-move
  const h0 = ringHit(rayAt(e), ringDrag.P, 0.02);
  ringDrag.last = h0 ? ringAngle(k, ringDrag.P, h0) : null;
  try { dirCanvas.setPointerCapture(e.pointerId); } catch (_) {}
  orbit.enabled = false; dirCanvas.style.cursor = 'grabbing';
}, { capture: true });
dirCanvas.addEventListener('pointermove', (e) => {
  if (ringDrag) { turnByRing(e); return; }
  if (e.buttons) return;
  const k = ringUnder(e);
  if (k !== ringHot) { ringHot = k; dirCanvas.style.cursor = k ? 'grab' : ''; }
});
const endRingDrag = (e) => {
  if (!ringDrag) return;
  try { dirCanvas.releasePointerCapture(ringDrag.id); } catch (_) {}
  ringDrag = null; orbit.enabled = true; ringHot = ringUnder(e); dirCanvas.style.cursor = ringHot ? 'grab' : '';
  commit();
};
dirCanvas.addEventListener('pointerup', endRingDrag, { capture: true });
dirCanvas.addEventListener('pointercancel', endRingDrag);

// ---------- selector: Camera / Ball / Racket, with fine nudging ----------
const GROUPS = [['camera', 'Camera'], ['ball', 'Ball'], ['racket', 'Racket']];
function groupOf(k) { return k === 'cam' || k === 'aim' ? 'camera' : k === 'shoulder' ? 'racket' : 'ball'; }
if (!GROUPS.some((g) => g[0] === U.group)) U.group = 'ball';
if (!U.nudge) U.nudge = 0.05;
if (U.syncShot === undefined) U.syncShot = true;
// The moment in the sequence that a stop belongs to.
function momentOf(sel) {
  if (!sel) return null;
  const T = S.timing;
  if (sel.kind === 'contact' || sel.kind === 'shoulder') return 0;
  if (sel.kind === 'aim') return null;
  if (sel.kind === 'incoming') return -T.preroll;
  if (sel.kind === 'post') return T.duration;
  if (sel.kind === 'net') return M.ballNet;
  if (sel.kind === 'bounce') return T.ballBounce;
  if (sel.kind === 'cam') return keys[sel.idx] ? keys[sel.idx].t : null;
  return null;
}
let holdPlayhead = false; // set while a shot edit selects its shot: the playhead stays put
function syncShot() {
  if (!U.syncShot || !U.sel || holdPlayhead) return;
  const t = momentOf(U.sel);
  if (t == null) return;
  U.playing = false; updateTransport();
  const [a, b] = range();
  U.t = clamp(t, a, b);
}
const AXES = { aim: 'xyz', incoming: 'xyz', post: 'xyz', contact: 'xyz', net: 'y', bounce: 'xz', cam: 'xyz', shoulder: 'xyz' };
function groupItems(g) {
  if (g === 'ball') return [{ kind: 'incoming', idx: 0, label: 'Prestart' }, { kind: 'contact', idx: 0, label: 'Start' }, { kind: 'net', idx: 0, label: 'Net' }, { kind: 'bounce', idx: 0, label: 'End' }, { kind: 'post', idx: 0, label: 'Postcontact' }];
  if (g === 'camera') return [{ kind: 'aim', idx: 0, label: 'Aim' }, ...S.shots.map((sh, i) => ({ kind: 'cam', idx: i, label: shotLabel(sh) }))];
  return [{ kind: 'shoulder', idx: 0, label: 'Shoulder' }];
}
function getPos(sel) {
  const k = sel.kind;
  if (k === 'contact') return S.ball.contact.slice();
  if (k === 'incoming') return S.ball.incoming.slice();
  if (k === 'aim') return hAim.position.toArray();
  if (k === 'post') return postPoint().slice();
  if (k === 'net') return [sol ? sol.netX : 0, S.ball.netY, 0];
  if (k === 'bounce') return [S.ball.bounce[0], 0, S.ball.bounce[1]];
  if (k === 'cam') return S.shots[sel.idx].p.slice();
  return S.ball.contact.map((v, i) => v + S.racket.shoulder[i]);
}
function setAxis(sel, i, v) {
  const k = sel.kind;
  if (k === 'contact') S.ball.contact[i] = i === 1 ? Math.max(0.05, v) : v;
  else if (k === 'aim') { const q = hAim.position.toArray(); q[i] = v; aimAt(q); }
  else if (k === 'incoming') S.ball.incoming[i] = i === 1 ? Math.max(0.05, v) : v;
  else if (k === 'post') { S.ball.post = postPoint().slice(); S.ball.post[i] = i === 1 ? Math.max(0.05, v) : v; }
  else if (k === 'net') S.ball.netY = Math.max(0.2, v);
  else if (k === 'bounce') S.ball.bounce[i === 0 ? 0 : 1] = v;
  else if (k === 'cam') { S.shots[sel.idx].p[i] = v; S.shots[sel.idx].set = true; }
  else S.racket.shoulder[i] = v - S.ball.contact[i];
}
function nudge(axis, dir, mult = 1) {
  if (!U.sel || !AXES[U.sel.kind].includes(axis)) return;
  const i = 'xyz'.indexOf(axis);
  setAxis(U.sel, i, getPos(U.sel)[i] + dir * U.nudge * mult);
  rebuild(); commit();
}
function dimGroups() {
  for (const h of handles) {
    const on = groupOf(h.userData.kind) === U.group;
    h.material.opacity = on ? 0.95 : 0.15;
  }
}
const selbar = $('#selbar');
let selbarCount = -1, selInputs = [];
function renderSelbar() {
  selbar.innerHTML = '';
  selInputs = [];
  selbarCount = S.shots.length;
  const top = el('div', 'selrow', selbar);
  const g = el('div', 'seg', top);
  const sync = el('label', 'sync', top), cb = el('input', null, sync);
  cb.type = 'checkbox'; cb.checked = U.syncShot;
  el('span', null, sync, 'Shot follows selection');
  cb.addEventListener('change', () => { U.syncShot = cb.checked; syncShot(); });
  for (const [k, label] of GROUPS) {
    const b = el('button', U.group === k ? 'on' : '', g, label);
    b.addEventListener('click', () => {
      U.group = k;
      select(U.sel && groupOf(U.sel.kind) === k ? U.sel : (k === 'racket' ? { kind: 'shoulder', idx: 0 } : null));
    });
  }
  const it = el('div', 'items', selbar);
  for (const item of groupItems(U.group)) {
    const on = U.sel && U.sel.kind === item.kind && U.sel.idx === item.idx;
    const b = el('button', (on ? 'on' : '') + (item.kind === 'cam' && !S.shots[item.idx].set ? ' auto' : ''), it, item.label);
    b.addEventListener('click', () => select(on ? null : { kind: item.kind, idx: item.idx }));
  }
  if (!U.sel) { el('div', 'hint', selbar, 'Pick one, or click its dot · Tab steps through'); return; }
  const box = el('div', 'nudge', selbar);
  const st = el('select', 'step', box);
  for (const [v, l] of [[0.01, '1 cm'], [0.05, '5 cm'], [0.1, '10 cm'], [0.5, '50 cm'], [1, '1 m']]) {
    const o = el('option', null, st, l); o.value = v; if (Math.abs(v - U.nudge) < 1e-9) o.selected = true;
  }
  st.addEventListener('change', () => { U.nudge = parseFloat(st.value); });
  st.title = 'Nudge step';
  for (const axis of AXES[U.sel.kind]) {
    const i = 'xyz'.indexOf(axis), row = el('div', 'ax', box);
    el('span', 'axl', row, axis === 'y' ? 'height' : axis);
    el('button', 'nb', row, '−').addEventListener('click', (e) => nudge(axis, -1, e.shiftKey ? 0.1 : 1));
    const inp = el('input', 'num', row);
    inp.type = 'text'; inp.spellcheck = false;
    el('button', 'nb', row, '+').addEventListener('click', (e) => nudge(axis, 1, e.shiftKey ? 0.1 : 1));
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') inp.blur();
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); nudge(axis, e.key === 'ArrowUp' ? 1 : -1, e.shiftKey ? 0.1 : 1); }
    });
    inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (isFinite(v)) { setAxis(U.sel, i, v); rebuild(); commit(); } });
    selInputs.push({ inp, i });
  }
  el('div', 'hint', selbar, '⌥ arrows: x and z · ⌥⇧ ↑↓: height · Shift on − + steps a tenth');
  refreshSelbar();
}
function refreshSelbar() {
  if (!U.sel) return;
  const p = getPos(U.sel);
  for (const { inp, i } of selInputs) if (document.activeElement !== inp) inp.value = p[i].toFixed(3);
}
function cycleItem(dir) {
  const list = groupItems(U.group);
  let j = U.sel ? list.findIndex((x) => x.kind === U.sel.kind && x.idx === U.sel.idx) : -1;
  j = (j + dir + list.length) % list.length;
  select({ kind: list[j].kind, idx: list[j].idx });
}

// ---------- shots: framings set at moments of the ball's flight ----------
// A shot's moment comes from where it sits on the flight, so it stays with the ball when
// the ball's timing changes: Start, At net, Bounce, a % of the flight (real flight time),
// a time before contact, a time after the bounce, or the End of the sequence.
const AT = [['start', 'Start'], ['flight', '% of flight'], ['net', 'At net'], ['bounce', 'Bounce'], ['before', 'Before contact'], ['after', 'After bounce'], ['end', 'End']];
function shotTime(sh) {
  const T = S.timing, span = Math.max(1e-3, T.ballBounce - T.ballStart);
  switch (sh.at) {
    case 'start': return T.ballStart;
    case 'net': return M.ballNet ?? T.ballStart + 0.4 * span;
    case 'bounce': return T.ballBounce;
    case 'end': return T.duration;
    case 'before': return T.ballStart - (sh.s || 0);
    case 'after': return T.ballBounce + (sh.s || 0);
    default: return T.ballStart + invertCurve(S.curves.ball, clamp01(sh.f || 0)) * span;
  }
}
function shotLabel(sh) {
  switch (sh.at) {
    case 'start': return 'Start';
    case 'net': return 'At net';
    case 'bounce': return 'Bounce';
    case 'end': return 'End';
    case 'before': return 'Start −' + (sh.s || 0).toFixed(2);
    case 'after': return 'Bounce +' + (sh.s || 0).toFixed(2);
    default: return (sh.f * 100).toFixed(sh.f * 100 % 1 ? 1 : 0) + '%';
  }
}
// Where a moment sits on the flight; within 0.02 s of a mark it takes the mark.
const SNAP = 0.02;
function anchorFor(t) {
  const T = S.timing, span = Math.max(1e-3, T.ballBounce - T.ballStart);
  if (Math.abs(t - T.duration) < SNAP) return { at: 'end' };
  if (Math.abs(t - T.ballStart) < SNAP) return { at: 'start' };
  if (M.ballNet != null && Math.abs(t - M.ballNet) < SNAP) return { at: 'net' };
  if (Math.abs(t - T.ballBounce) < SNAP) return { at: 'bounce' };
  if (t < T.ballStart) return { at: 'before', s: r3(T.ballStart - t) };
  if (t > T.ballBounce) return { at: 'after', s: r3(t - T.ballBounce) };
  return { at: 'flight', f: Math.round(evalCurve(S.curves.ball, (t - T.ballStart) / span) * 10000) / 10000 };
}
function setAnchor(sh, a) { delete sh.f; delete sh.s; Object.assign(sh, a); }

// Shots (in time order) resolved to their moments, for a ShotRig.
function keysOf(list) {
  const out = [];
  for (const sh of list) {
    let t = shotTime(sh);
    if (out.length && t <= out[out.length - 1].t + 1e-3) t = out[out.length - 1].t + 1e-3;
    out.push({ t, p: sh.p, yaw: sh.yaw || 0, pitch: sh.pitch || 0, roll: sh.roll || 0, fov: sh.fov || 50, ease: sh.ease || 0, ao: sh.ao });
  }
  return out;
}
const wrap180 = (a) => ((a + 180) % 360 + 360) % 360 - 180;
// Smooth: the original line, bent so it passes through every shot you set. Each of your
// shots says how far it sits from the original line (place, pan, tilt, roll, lens) at its
// moment; those offsets blend smoothly in time, and fade back to the original line by the
// End unless you set the End yourself. The other shots are rebuilt on the bent line, at the
// original line's moments (skipping any within 0.1 s of one of yours).
// Even speed: the camera's distance along its line runs on one smooth curve through the
// shots you set (and the first and last), instead of jumping at every shot. The other shots
// keep their framing and their place on the line; only their moment moves, to when the
// camera now passes them. The result becomes the original line.
function evenSpeed(fixed) {
  const n = S.shots.length;
  if (n < 3 || !rig.curve) return;
  S.shots.sort((a, b) => shotTime(a) - shotTime(b));
  rebuild();
  const ts = keys.map((k) => k.t), L = rig.L.slice();
  const fx = S.shots.map((sh, i) => (fixed ? fixed(sh) : !!sh.set) || i === 0 || i === n - 1);
  const X = [], Y = [], E = [];
  fx.forEach((f, i) => { if (f) { X.push(ts[i]); Y.push(L[i]); E.push(S.shots[i].ease || 0); } });
  const F = monotone(X, Y, E);
  S.shots.forEach((sh, i) => { if (!fx[i]) setAnchor(sh, anchorFor(F.inv(L[i]))); });
  S.base = S.shots.map((sh) => { const c = clone(sh); delete c.set; return c; });
  if (U.sel && U.sel.kind === 'cam') select(null);
  rebuild(); rebuildCamPanel(); renderSelbar(); renderShotpad(); commit();
  setStatus('smoothed: the camera keeps its stops; ' + (n - X.length) + ' re-timed so the speed flows');
}

// Smooth: every stop stays where it is and aims where it aims. Stops on the ball's moments
// (Start, At net, Bounce, End) keep their moment; the others move in time so the camera's
// speed flows from one stop to the next.
const MOMENT = { start: 1, net: 1, bounce: 1, end: 1 };
function smoothLine() { evenSpeed((sh) => !!MOMENT[sh.at]); }
function smoothShots() {
  if (!Array.isArray(S.base) || !S.base.length) S.base = S.shots.filter((s) => !s.set).map((s) => clone(s));
  if (!S.base.length) return;
  const base = S.base.slice().sort((a, b) => shotTime(a) - shotTime(b));
  const B = new ShotRig(); B.rebuild(keysOf(base));
  const o = { pos: new V3() }, mine = S.shots.filter((s) => s.set);
  const knots = mine.map((sh) => {
    const t = shotTime(sh); B.at(t, o);
    return { t, d: [sh.p[0] - o.pos.x, sh.p[1] - o.pos.y, sh.p[2] - o.pos.z, wrap180(sh.yaw - o.yaw), sh.pitch - o.pitch, (sh.roll || 0) - o.roll, sh.fov - o.fov] };
  }).sort((a, b) => a.t - b.t);
  const tEnd = shotTime(base[base.length - 1]);
  if (!knots.length || knots[knots.length - 1].t < tEnd - 0.05) knots.push({ t: tEnd, d: [0, 0, 0, 0, 0, 0, 0] });
  const D = smoothSeries(knots.map((k) => k.t), knots.map((k) => k.d));
  const out = mine.slice();
  for (const b of base) {
    const t = shotTime(b);
    if (mine.some((m) => Math.abs(shotTime(m) - t) < 0.1)) continue;
    B.at(t, o);
    const d = D(t), sh = { at: b.at };
    if (b.f != null) sh.f = b.f;
    if (b.s != null) sh.s = b.s;
    Object.assign(sh, { p: [o.pos.x + d[0], o.pos.y + d[1], o.pos.z + d[2]], yaw: r3(o.yaw + d[3]), pitch: r3(clamp(o.pitch + d[4], -89, 90)), roll: r3(o.roll + d[5]), fov: r3(o.fov + d[6]), ease: b.ease || 0 });
    out.push(sh);
  }
  untwist(out, tEnd, base);
  S.shots = out;
  if (U.sel && U.sel.kind === 'cam') select(null);
  rebuild(); rebuildCamPanel(); renderSelbar(); commit();
  setStatus('smoothed through ' + mine.length + ' of your shots');
}

// The shots Smooth makes may change direction (left/right, height, along the court, pan,
// tilt, roll, lens) only as often as the original line does, or as your fixed shots (and
// the original End) force, so the line can't zigzag between them.
function untwist(list, tEnd, base) {
  list.sort((a, b) => shotTime(a) - shotTime(b));
  const fixed = list.map((sh) => !!sh.set || Math.abs(shotTime(sh) - tEnd) < 1e-3);
  if (fixed.filter(Boolean).length < 2) return;
  const unwrap = (l) => { const y = []; l.forEach((sh, i) => y.push(i ? y[i - 1] + wrap180(sh.yaw - y[i - 1]) : sh.yaw)); return y; };
  const yaw = unwrap(list), bYaw = unwrap(base);
  const ch = [
    [(sh) => sh.p[0], (sh, v) => (sh.p[0] = v)], [(sh) => sh.p[1], (sh, v) => (sh.p[1] = v)], [(sh) => sh.p[2], (sh, v) => (sh.p[2] = v)],
    [(sh, i, yw = yaw) => yw[i], (sh, v) => (sh.yaw = r3(wrap180(v)))], [(sh) => sh.pitch, (sh, v) => (sh.pitch = r3(clamp(v, -89, 90)))],
    [(sh) => sh.roll || 0, (sh, v) => (sh.roll = r3(v))], [(sh) => sh.fov, (sh, v) => (sh.fov = r3(v))],
  ];
  for (const [get, put] of ch) {
    const y = list.map((sh, i) => get(sh, i)), w = fixed.map((f) => (f ? 1e9 : 1));
    const f = fewTurns(y, w, Math.max(turnsIn(y.filter((_, i) => fixed[i])), turnsIn(base.map((sh, i) => get(sh, i, bYaw)))));
    list.forEach((sh, i) => { if (!fixed[i]) put(sh, f[i]); });
  }
}

function solveBall() {
  sol = solve(S.ball);
  const T = S.timing, span = T.ballBounce - T.ballStart;
  M.ballNet = sol.ok ? T.ballStart + invertCurve(S.curves.ball, sol.tNet / sol.tLand) * span : null;
}
// Load a setup. One from the first camera model (a path) becomes shots: one per old point,
// at the old point's moment, framed as the old camera framed it there.
function loadSetup(raw) {
  raw = raw || {};
  S = merge(DEFAULTS, raw);
  let conv = false;
  if (!Array.isArray(S.shots) || !S.shots.length) { solveBall(); S.shots = legacyShots(raw); conv = true; }
  if (!Array.isArray(S.base) || !S.base.length) { S.base = S.shots.filter((s) => !s.set).map((s) => clone(s)); conv = true; }
  return conv;
}
function legacyShots(raw) {
  const rc = raw.camera || {}, rt = raw.timing || {}, rcv = raw.curves || {};
  const camStart = rt.camStart ?? LEGACY.timing.camStart, camEnd = rt.camEnd ?? LEGACY.timing.camEnd;
  const cam = rcv.cam || LEGACY.curves.cam, target = rc.target || LEGACY.camera.target, lag = rc.lag ?? LEGACY.camera.lag;
  const points = rc.points && rc.points.length >= 2 ? rc.points : LEGACY.camera.points;
  const lr = new LegacyRig(); lr.rebuild(points);
  const lens = lr.curve.getLengths(600), n = points.length - 1;
  const c = new THREE.PerspectiveCamera(), o = { pos: new V3() }, b = new V3(), lk = new V3();
  return points.map((pt, i) => {
    const u = lens[Math.round(600 * i / n)] / lens[600];
    const t = camStart + invertCurve(cam, u) * (camEnd - camStart);
    lr.at(u, o);
    ballAt(t - lag, b);
    lk.fromArray(target).lerp(b, o.follow);
    c.position.fromArray(pt.p);
    const fwd = lk.clone().sub(c.position).normalize(), pitch = Math.max(0, Math.asin(clamp(-fwd.y, -1, 1)));
    c.up.set(0, Math.cos(pitch), -Math.sin(pitch));
    c.lookAt(lk);
    if (o.pan) c.rotateOnWorldAxis(new V3(0, 1, 0), rad(-o.pan));
    if (o.tilt) c.rotateX(rad(-o.tilt));
    if (o.roll) c.rotateZ(rad(o.roll));
    const e = new THREE.Euler().setFromQuaternion(c.quaternion, 'YXZ');
    let yaw = -deg(e.y), roll = deg(e.z);
    const tilt = -deg(e.x);
    if (tilt > 80) { yaw -= roll; roll = 0; } // looking down, pan and roll turn the same way: keep it all in pan
    return { ...anchorFor(t), p: pt.p.slice(), yaw: r3(yaw), pitch: r3(tilt), roll: r3(roll), fov: r3(o.fov), ease: 0 };
  });
}

// ---------- shot camera controls: frame the camera at the playhead's moment ----------
if (!U.angStep) U.angStep = 1;
// The shot at time t. If none is there, one is added (framed as the camera is now, so
// nothing jumps), placed on the flight at that moment.
function shotAt(t, add) {
  for (let i = 0; i < keys.length; i++) if (Math.abs(keys[i].t - t) < SNAP) return i;
  if (!add) return null;
  const o = rig.at(t, { pos: new V3() });
  const sh = { ...anchorFor(t), p: o.pos.toArray(), yaw: r3(o.yaw), pitch: r3(o.pitch), roll: r3(o.roll), fov: r3(o.fov), ease: 0, set: true };
  S.shots.push(sh);
  rebuild();
  return S.shots.indexOf(sh);
}
function keyHere() {
  const n0 = S.shots.length, i = shotAt(U.t, true), added = S.shots.length > n0;
  if (!(U.sel && U.sel.kind === 'cam' && U.sel.idx === i)) {
    holdPlayhead = true; select({ kind: 'cam', idx: i }); holdPlayhead = false; // editing never moves the playhead...
  }
  if (added) U.t = keys[i].t; // ...except onto a new shot that took a mark a hair away
  return i;
}
function camMove(kind, amt, dir) {
  const i = keyHere(), sh = S.shots[i];
  sh.set = true;
  if (kind === 'fwd' || kind === 'side' || kind === 'ray') {
    const d = kind === 'ray' ? dir : kind === 'fwd' ? forwardOf(sh.yaw, sh.pitch) : rightOf(sh.yaw);
    sh.p = sh.p.map((v, k) => v + d.getComponent(k) * amt);
  } else if (kind === 'tilt') sh.pitch = clamp(sh.pitch + amt, -89, 90);
  else if (kind === 'pan') sh.yaw += amt;
  else if (kind === 'x' || kind === 'y' || kind === 'z') sh.p['xyz'.indexOf(kind)] += amt;
  else if (kind === 'roll') sh.roll = (sh.roll || 0) + amt;
  else if (kind === 'fov') sh.fov = clamp(sh.fov + amt, 5, 120);
  else if (kind === 'ease') sh.ease = clamp((sh.ease || 0) + amt, 0, 1);
  rebuild();
}
const shotpad = $('#shotpad');
// The camera controls on the shot: every value of the shot at the playhead, each with a
// number to type, − / + steps and a wheel. The first change where there's no shot adds one.
const ballTmp = new V3();
const PAD_ROWS = [ // key, label, unit, step kind, digits, − title, + title
  ['x', 'x', 'm', 'm', 2, 'left', 'right'],
  ['y', 'Height', 'm', 'm', 2, 'down', 'up'],
  ['z', 'z', 'm', 'm', 2, 'toward the far end', 'toward the near end'],
  ['fwd', 'Dist', 'm', 'm', 2, 'closer to the ball', 'back from the ball'],
  ['side', 'Side', 'm', 'm', 2, 'slide left', 'slide right'],
  ['pan', 'Pan', '°', 'deg', 1, 'turn left', 'turn right'],
  ['tilt', 'Tilt', '°', 'deg', 1, 'look up', 'look down'],
  ['roll', 'Roll', '°', 'deg', 1, 'roll left', 'roll right'],
  ['fov', 'Lens', '°', 'deg', 1, 'narrower', 'wider'],
  ['ease', 'Ease', '', 'ease', 2, 'flow through', 'come to rest'],
];
const STEP = { m: () => U.nudge, deg: () => U.angStep, ease: () => 0.05 };
// the pose being edited: the shot at the playhead, else the camera there now
function padPose() {
  const i = shotAt(U.t, false);
  if (i != null) { const sh = S.shots[i]; return { i, sh, p: sh.p, yaw: sh.yaw, pitch: sh.pitch, roll: sh.roll || 0, fov: sh.fov, ease: sh.ease || 0 }; }
  const o = rig.at(U.t, { pos: new V3() });
  return { i: null, sh: null, p: o.pos.toArray(), yaw: o.yaw, pitch: o.pitch, roll: o.roll, fov: o.fov, ease: 0 };
}
function padValue(k, q) {
  if (k === 'x' || k === 'y' || k === 'z') return q.p['xyz'.indexOf(k)];
  if (k === 'pan') return q.yaw;
  if (k === 'tilt') return q.pitch;
  if (k === 'fwd' || k === 'side') { // distance to the ball, and how far the camera sits to its right
    ballAt(U.t, ballTmp);
    const d = [q.p[0] - ballTmp.x, q.p[1] - ballTmp.y, q.p[2] - ballTmp.z];
    if (k === 'fwd') return Math.hypot(...d);
    const r = rightOf(q.yaw); return d[0] * r.x + d[2] * r.z;
  }
  return q[k];
}
// change amount for a control, signed the way its number reads (+ grows the number)
function padMove(k, amt) { camMove(k, k === 'fwd' ? -amt : amt); }
function renderShotpad() {
  shotpad.innerHTML = '';
  shotpad._inputs = [];
  if (U.padOpen === undefined) U.padOpen = true;
  shotpad.classList.toggle('closed', !U.padOpen);
  const head = el('div', 'padhead', shotpad);
  const tog = el('button', 'tog', head, U.padOpen ? '▾' : '▸');
  tog.title = U.padOpen ? 'Fold the camera controls' : 'Open the camera controls';
  tog.addEventListener('click', () => { U.padOpen = !U.padOpen; renderShotpad(); });
  const where = el('span', 'where', head);
  shotpad._where = where;
  const sm = el('button', 'smooth', head, 'Smooth');
  sm.title = 'Smooth the movement between your stops: they stay put; stops not on a ball moment move in time so the speed flows';
  sm.addEventListener('click', smoothLine);
  const q = padPose();
  shotpad._sig = q.i == null ? 'none' : q.i + ':' + q.sh.at;
  if (!U.padOpen) return;
  const steps = el('div', 'padsteps', shotpad);
  const ds = el('select', null, steps);
  for (const [v, l] of [[0.01, '1 cm'], [0.05, '5 cm'], [0.1, '10 cm'], [0.5, '50 cm'], [1, '1 m']]) { const o = el('option', null, ds, l); o.value = v; if (Math.abs(v - U.nudge) < 1e-9) o.selected = true; }
  ds.addEventListener('change', () => { U.nudge = parseFloat(ds.value); renderSelbar(); });
  ds.title = 'Step for x, Height, z, Dist and Side';
  const as = el('select', null, steps);
  for (const v of [0.1, 0.5, 1, 2, 5]) { const o = el('option', null, as, v + '°'); o.value = v; if (Math.abs(v - U.angStep) < 1e-9) o.selected = true; }
  as.addEventListener('change', () => { U.angStep = parseFloat(as.value); });
  as.title = 'Step for Pan, Tilt, Roll and Lens';
  if (q.sh) { // when the shot sits on the flight, and whether Smooth keeps it
    const sh = q.sh, ar = el('div', 'padat', shotpad);
    el('span', 'axl', ar, 'At');
    const at = el('select', null, ar);
    for (const [k, l] of AT) { const o = el('option', null, at, l); o.value = k; if (k === sh.at) o.selected = true; }
    at.addEventListener('change', () => {
      const T = S.timing, t = shotTime(sh), k = at.value, span = Math.max(1e-3, T.ballBounce - T.ballStart);
      if (k === 'flight') setAnchor(sh, { at: k, f: r3(clamp01(evalCurve(S.curves.ball, (t - T.ballStart) / span))) || 0.5 });
      else if (k === 'before') setAnchor(sh, { at: k, s: r3(Math.max(0.05, T.ballStart - t)) });
      else if (k === 'after') setAnchor(sh, { at: k, s: r3(Math.max(0.05, t - T.ballBounce)) });
      else setAnchor(sh, { at: k });
      sh.set = true;
      rebuild(); U.t = shotTime(sh); rebuildCamPanel(); renderSelbar(); renderShotpad(); commit();
    });
    const fld = sh.at === 'flight' ? ['f', 100, '%', 1] : sh.at === 'before' || sh.at === 'after' ? ['s', 1, 's', 2] : null;
    if (fld) {
      const n = el('input', 'pnum', ar); n.spellcheck = false;
      n.value = (sh[fld[0]] * fld[1]).toFixed(fld[3]);
      n.title = sh.at === 'flight' ? 'Share of the ball\'s real flight time' : sh.at === 'before' ? 'Seconds before contact' : 'Seconds after the bounce';
      n.addEventListener('keydown', (e) => e.stopPropagation());
      n.addEventListener('change', () => { const v = parseFloat(n.value); if (isFinite(v)) { sh[fld[0]] = Math.max(0, v / fld[1]); sh.set = true; rebuild(); U.t = shotTime(sh); commit(); } renderShotpad(); });
      el('span', 'unit', ar, fld[2]);
    }
    const ck = el('label', 'padset', shotpad), cb = el('input', null, ck);
    cb.type = 'checkbox'; cb.checked = !!sh.set;
    ck.append(' Set by you (Smooth keeps it)');
    cb.addEventListener('change', () => { if (cb.checked) sh.set = true; else delete sh.set; rebuild(); rebuildCamPanel(); renderSelbar(); commit(); });
  }
  for (const [k, label, unit, sk, dg, lo, hi] of PAD_ROWS) {
    const r = el('div', 'padrow', shotpad);
    el('span', 'axl', r, label);
    const btn = (txt, dir, t) => { const b = el('button', 'nb', r, txt); b.title = t[0].toUpperCase() + t.slice(1) + ' (Shift: a tenth)'; b.addEventListener('click', (e) => { padMove(k, dir * STEP[sk]() * (e.shiftKey ? 0.1 : 1)); commit(); }); };
    btn('−', -1, lo);
    wheel(r, k, sk, 'Roll or drag: ' + label.toLowerCase() + ' (up or right: ' + hi + ')');
    btn('+', 1, hi);
    const n = el('input', 'pnum', r); n.spellcheck = false; n.inputMode = 'decimal';
    n.addEventListener('keydown', (e) => e.stopPropagation());
    n.addEventListener('change', () => {
      const v = parseFloat(n.value);
      if (isFinite(v)) { const cur = padValue(k, padPose()); padMove(k, v - cur); commit(); }
      n.blur();
    });
    el('span', 'unit', r, unit);
    shotpad._inputs.push([n, k, dg]);
  }
  el('div', 'hint', shotpad, 'Or on the shot: drag to aim · scroll to zoom toward the pointer · Shift-drag to slide. Dist is to the ball; Side is how far right of it the camera sits.');
  refreshShotpad();
  if (U.sel && U.sel.kind === 'aim') refreshSelbar();
}
// A scroll wheel for one control: roll it, or drag it sideways. Rolling up or dragging right
// goes toward the control's right-hand button (closer, right, down, right).
const WHEEL_RATE = { m: { roll: 0.01, drag: 0.02 }, deg: { roll: 0.02, drag: 0.1 }, ease: { roll: 0.002, drag: 0.005 } }; // per pixel
function wheel(parent, kind, sk, title) {
  const wh = el('div', 'wheel', parent), rate = WHEEL_RATE[sk] || WHEEL_RATE.m;
  wh.title = title;
  let acc = 0, wTimer = null;
  const roll = (px, r) => {
    padMove(kind, px * r); acc += px;
    wh.style.backgroundPosition = '0 0, ' + (acc * 1.5).toFixed(1) + 'px 0';
    clearTimeout(wTimer); wTimer = setTimeout(commit, 300);
  };
  wh.addEventListener('wheel', (e) => { e.preventDefault(); roll(e.deltaX - e.deltaY, rate.roll); }, { passive: false });
  wh.addEventListener('pointerdown', (e) => {
    wh.setPointerCapture(e.pointerId);
    let x = e.clientX;
    const mv = (ev) => { const d = ev.clientX - x; x = ev.clientX; if (d) roll(d, rate.drag * (ev.shiftKey ? 0.1 : 1)); };
    const up = () => { wh.removeEventListener('pointermove', mv); wh.removeEventListener('pointerup', up); commit(); };
    wh.addEventListener('pointermove', mv); wh.addEventListener('pointerup', up);
  });
  return wh;
}
function refreshShotpad() {
  if (!shotpad._where) return;
  const q = padPose(), sig = q.i == null ? 'none' : q.i + ':' + q.sh.at;
  if (sig !== shotpad._sig && !shotpad.contains(document.activeElement)) { renderShotpad(); return; }
  shotpad._where.textContent = 'Camera at ' + U.t.toFixed(2) + ' s · ' + (q.i == null ? 'first change adds a shot here' : 'edits shot ' + shotLabel(q.sh));
  for (const [n, k, dg] of shotpad._inputs || []) if (document.activeElement !== n) { const v = padValue(k, q); n.value = isFinite(v) ? v.toFixed(dg) : '–'; }
}
{ // mouse on the shot view
  let drag = null, wheelTimer = null;
  shotCanvas.addEventListener('pointerdown', (e) => { shotCanvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, moved: false }; });
  shotCanvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!dx && !dy) return;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved = true;
    if (e.shiftKey) camMove('side', dx * 0.01);
    else { camMove('pan', dx * 0.08); camMove('tilt', dy * 0.08); }
  });
  const end = () => { if (drag && drag.moved) commit(); drag = null; };
  shotCanvas.addEventListener('pointerup', end);
  shotCanvas.addEventListener('pointercancel', end);
  shotCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    // move the camera along the ray under the pointer: what's under it stays under it
    const r = shotCanvas.getBoundingClientRect();
    camAt(U.t, false);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), shotCam);
    camMove('ray', -e.deltaY * 0.01, ray.ray.direction);
    clearTimeout(wheelTimer); wheelTimer = setTimeout(commit, 300);
  }, { passive: false });
}

// ---------- evaluation ----------
const tmpA = new V3(), tmpB = new V3();
// Before contact: the ball coming from the other side, a free arc (gravity, in the same slow
// motion as the shot) from the Incoming mark at the first frame into the contact point.
function incomingAt(t, out) {
  const T = S.timing, t0 = -T.preroll, span = T.ballStart - t0;
  if (span <= 1e-3 || !S.ball.incoming) return out.fromArray(S.ball.contact);
  const slow = sol && sol.ok ? Math.max(0.05, (T.ballBounce - T.ballStart) / sol.tLand) : 1;
  const Tr = span / slow, tr = (t - t0) / slow, I = S.ball.incoming, Cc = S.ball.contact, g = -9.81;
  const v = [(Cc[0] - I[0]) / Tr, (Cc[1] - I[1] - 0.5 * g * Tr * Tr) / Tr, (Cc[2] - I[2]) / Tr];
  return out.set(I[0] + v[0] * tr, I[1] + v[1] * tr + 0.5 * g * tr * tr, I[2] + v[2] * tr);
}
function incomingSpeed() { // real km/h as the ball reaches the racket
  const T = S.timing, span = T.ballStart + T.preroll;
  if (!sol || !sol.ok || span <= 1e-3) return null;
  const slow = (T.ballBounce - T.ballStart) / sol.tLand, Tr = span / slow, I = S.ball.incoming, Cc = S.ball.contact;
  const vx = (Cc[0] - I[0]) / Tr, vz = (Cc[2] - I[2]) / Tr, vy = (Cc[1] - I[1] + 0.5 * 9.81 * Tr * Tr) / Tr;
  return Math.hypot(vx, vy, vz) * 3.6;
}
// After the bounce: the flight's own path, or, once Postcontact is set, a free arc from the
// bounce to the Postcontact mark at the last frame.
function flightAfter(t, out) {
  const T = S.timing, span = Math.max(1e-3, T.ballBounce - T.ballStart);
  const tau = sol.tLand + (t - T.ballBounce) * slopeAt(S.curves.ball, 1) * sol.tLand / span;
  return sol.posAt(Math.min(tau, sol.tEnd), out);
}
const postTmp = new V3();
function postPoint() { return S.ball.post || (sol && sol.ok ? flightAfter(S.timing.duration, postTmp).toArray() : [0, 0.5, -14]); }
function postAt(t, out) {
  const T = S.timing, span = T.duration - T.ballBounce;
  const L = sol.posAt(sol.tLand, postTmp), P = S.ball.post;
  if (span <= 1e-3) return out.copy(L);
  const slow = Math.max(0.05, (T.ballBounce - T.ballStart) / sol.tLand), Tr = span / slow, tr = (t - T.ballBounce) / slow, g = -9.81;
  const v = [(P[0] - L.x) / Tr, (P[1] - L.y - 0.5 * g * Tr * Tr) / Tr, (P[2] - L.z) / Tr];
  return out.set(L.x + v[0] * tr, L.y + v[1] * tr + 0.5 * g * tr * tr, L.z + v[2] * tr);
}
// Topspin: the ball rolls forward over the axis to the right of its flight, at its real rpm
// slowed like the rest of the shot.
const spinAxis = new V3();
function spinBall(t) {
  const T = S.timing, d = followDir(), slow = sol && sol.ok ? Math.max(0.05, (T.ballBounce - T.ballStart) / sol.tLand) : 1;
  const ang = -(S.ball.rpm || 0) / 60 * Math.PI * 2 * (t + T.preroll) / slow;
  spinAxis.set(d.rx, 0, d.rz);
  ballMesh.quaternion.setFromAxisAngle(spinAxis, ang);
}
function ballAt(t, out) {
  if (t <= S.timing.ballStart) return incomingAt(t, out);
  if (!sol || !sol.ok) return out.fromArray(S.ball.contact);
  if (t > S.timing.ballBounce) return S.ball.post ? postAt(t, out) : flightAfter(t, out);
  const T = S.timing, span = Math.max(1e-3, T.ballBounce - T.ballStart);
  let tau;
  if (t <= T.ballBounce) tau = evalCurve(S.curves.ball, (t - T.ballStart) / span) * sol.tLand;
  else tau = sol.tLand + (t - T.ballBounce) * slopeAt(S.curves.ball, 1) * sol.tLand / span;
  return sol.posAt(Math.min(tau, sol.tEnd), out);
}
const camOut = { pos: new V3(), yaw: 0, pitch: 0, roll: 0, fov: 50 };
const look = new V3();
// Keep the ball in frame: up to the bounce the camera aims at the ball (the contact point
// before contact), then eases from that aim into the shots' own aim by the End shot.
const ballAim = new V3();
function trackWeight(t) {
  if (S.camera.track === 'off' || S.camera.track === false || !keys.length) return 0;
  const F = S.camera.follow, te = keys[keys.length - 1].t;
  const tb = F && F.on ? followTimes().tR : S.timing.ballBounce; // with Follow, the turn to the End view starts with the pull
  if (t <= tb) return 1;
  if (t >= te) return 0;
  const u = (t - tb) / (te - tb);
  return 1 - u * u * (3 - 2 * u);
}
// The aim never sweeps through empty angles: it looks at a point that slides from the ball
// (or the landing) to the spot the End shot looks at on the court, so the camera reels in on
// the court and arrives exactly on the End framing.
const endFocus = new V3();
function endFocusOf(out) {
  const e = S.shots[S.shots.length - 1], f = forwardOf(e.yaw, e.pitch, tmpB);
  const d = f.y < -0.05 ? e.p[1] / -f.y : 20; // where its view meets the ground
  return out.set(e.p[0] + f.x * d, e.p[1] + f.y * d, e.p[2] + f.z * d);
}
function aimCore(t, o) {
  const w = trackWeight(t);
  if (S.camera.track === 'off' || S.camera.track === false || !keys.length) return;
  if (S.camera.track === 'landing') ballAim.set(S.ball.bounce[0], R, S.ball.bounce[1]);
  else ballAt(t, ballAim);
  if (w < 1) ballAim.lerp(endFocusOf(endFocus), 1 - w);
  const dx = ballAim.x - o.pos.x, dy = ballAim.y - o.pos.y, dz = ballAim.z - o.pos.z, d = Math.hypot(dx, dy, dz);
  if (d < 0.3) return;
  const e = S.shots[S.shots.length - 1], horiz = Math.hypot(dx, dz);
  let yaw = horiz > 1e-4 ? Math.atan2(dx, -dz) * 180 / Math.PI : e.yaw;
  while (yaw - e.yaw > 180) yaw -= 360;
  while (yaw - e.yaw < -180) yaw += 360;
  // the heading turns to End's as the pull goes (and fully once it looks almost straight down)
  const near = clamp01(1 - horiz / 1.5), turn = Math.max(1 - w, near * near * (3 - 2 * near));
  yaw += (e.yaw - yaw) * turn;
  o.yaw = yaw;
  o.pitch = Math.asin(clamp(-dy / d, -1, 1)) * 180 / Math.PI;
}
// Glide: from Glide from on, the view settles into exactly the End shot with no adjustments.
// Tilt: one even curve that takes over from the follow at its speed and slowing and lands on
// End's. Court in view: only grows, into exactly End's (never past it, so nothing zooms back
// in); the lens follows from it. Baseline hold (0 to 1) bends the tilt partly toward keeping
// the far baseline steady near the top edge, eased in. Pan stays the follow's own turn.
const gO = { pos: new V3(), yaw: 0, pitch: 0, roll: 0, fov: 50 };
const R2D = 180 / Math.PI, D2R = Math.PI / 180;
function baselineDrop(pos, yaw) { // angle below level of the far baseline, straight ahead
  const cy = Math.cos(yaw * D2R), s = cy > 0.05 ? (pos.z + CL) / cy : 1e3;
  return Math.atan2(pos.y, Math.max(0.01, s)) * R2D;
}
const baseY = (pitch, drop, fov) => Math.tan((pitch - drop) * D2R) / Math.tan(fov * D2R / 2);
function coreAt(t) { rig.at(t, gO); camPos(t, gO.pos); aimCore(t, gO); return gO; }
function landCurve(v, a) {
  // eases the start speed and slowing down only as far as needed to never move backwards
  // or past the end
  v = Math.max(0, v);
  const q5 = (vv, aa) => (u) => { const u2 = u * u, u3 = u2 * u, u4 = u3 * u, u5 = u4 * u;
    return vv * (u - 6 * u3 + 8 * u4 - 3 * u5) + aa * (0.5 * u2 - 1.5 * u3 + 1.5 * u4 - 0.5 * u5) + (10 * u3 - 15 * u4 + 6 * u5); };
  for (let sv = 10; sv >= 0; sv--) for (let sa = 10; sa >= 0; sa--) {
    const g = q5(v * sv / 10, a * sa / 10);
    let p = 0, good = true;
    for (let k = 1; k <= 40 && good; k++) { const q = g(k / 40); if (q < p - 1e-6 || q > 1 + 1e-6) good = false; p = q; }
    if (good) return g;
  }
  return q5(0, 0);
}
// a curve that leaves x0 at the follow's speed v and slowing a (seconds), and settles on xE at D:
// a smooth spring, plus a small fade-in correction so it lands on xE exactly, at rest
function springTo(x0, v, a, xE, D) {
  const A = x0 - xE;
  let lam = 4 / D;
  if (Math.abs(A) > 1e-6) { const disc = v * v - A * a; if (disc >= 0) { const r1 = (-v + Math.sqrt(disc)) / A, r2 = (-v - Math.sqrt(disc)) / A; const r = [r1, r2].filter((r) => r > 1.5 / D).sort((p, q) => p - q)[0]; if (r) lam = r; } }
  else if (Math.abs(v) > 1e-6) lam = Math.max(1.5 / D, -a / (2 * v));
  lam = Math.min(lam, 12 / D);
  const B = v + lam * A, x = (tt) => xE + (A + B * tt) * Math.exp(-lam * tt);
  const rE = x(D) - xE, h = 1e-3, vE = (x(D) - x(D - h)) / h;
  return (tt) => { const u = clamp01(tt / D), u3 = u * u * u, w = u3 * (u * (6 * u - 15) + 10); return x(tt) - rE * w - vE * D * u3 * (u - 1); };
}
const slopes = (f, t, h) => { const m = f(t - h), z = f(t), p = f(t + h); return [z, (p - m) / (2 * h), (p - 2 * z + m) / (h * h)]; };
let glideMemo = null;
function glidePlan(ta, te, e) {
  const sig = JSON.stringify([S.shots, S.camera, S.ball, ta, te]);
  if (glideMemo && glideMemo.sig === sig) return glideMemo;
  const D = te - ta, h = 0.03;
  const yOf = (t) => { const o = coreAt(t); return baseY(o.pitch, baselineDrop(o.pos, o.yaw), o.fov); };
  const cOf = (t) => { const o = coreAt(t); return o.pos.y / Math.max(0.02, Math.sin(o.pitch * D2R)) * Math.tan(o.fov * D2R / 2); };
  const [y0, yv, ya] = slopes(yOf, ta, h), [c0, cv, ca] = slopes(cOf, ta, h);
  const yE = baseY(e.pitch, baselineDrop(tmpA.fromArray(e.p), e.yaw), e.fov);
  const cE = e.p[1] / Math.max(0.02, Math.sin(e.pitch * D2R)) * Math.tan(e.fov * D2R / 2);
  const Y = springTo(y0, yv, ya, yE, D);
  const [p0, pv, pa] = slopes((t) => coreAt(t).pitch, ta, h);
  const pS = e.pitch - p0, Pf = Math.abs(pS) < 1e-4 ? null : landCurve(pv * D / pS, pa * D * D / pS);
  const P = (tt) => Pf ? p0 + pS * Pf(clamp01(tt / D)) : p0;
  // the amount of court in view only grows toward End's (never past it, never back)
  const C = springTo(c0, cv, ca, cE, D);
  glideMemo = { sig, Y, C, P };
  return glideMemo;
}
function aimTracked(t, o) {
  aimCore(t, o);
  const H = S.camera.hold, e = S.shots[S.shots.length - 1];
  if (!H || !H.on || S.camera.track === 'off' || !keys.length) return;
  const te = keys[keys.length - 1].t, ta = H.from, D = te - ta;
  if (t <= ta || D <= 0.05) return;
  const G = glidePlan(ta, te, e), mix = S.camera.hold.mix ?? 0.5;
  // tilt: one even curve (and, by Baseline hold, partly the tilt that pins the far baseline)
  const c = G.C(t - ta), drop = baselineDrop(o.pos, o.yaw);
  let pitch = G.P(t - ta), fov = 0;
  const fovFor = (p) => clamp(2 * Math.atan(c * Math.sin(clamp(p, 1, 90) * D2R) / Math.max(0.05, o.pos.y)) * R2D, 5, 120);
  if (mix > 0) {
    let ph = pitch;
    for (let it = 0; it < 8; it++) ph = clamp(drop + Math.atan(G.Y(t - ta) * Math.tan(fovFor(ph) * D2R / 2)) * R2D, -89, 90);
    const k = clamp01((t - ta) / 0.6), b = k * k * k * (k * (6 * k - 15) + 10); // eases in, no jerk
    pitch += (ph - pitch) * mix * b;
  }
  fov = fovFor(pitch);
  o.pitch = pitch; o.fov = fov;
}
// While tracking, a stop's ring turn (ao: [pan, tilt] in degrees) rides on top of the tracked aim.
// Between stops it eases from one turn to the next; Start and End aim as set, so their turns count as 0.
function aimOffsetAt(t, out) {
  out[0] = out[1] = 0;
  if (S.camera.track === 'off' || S.camera.track === false || keys.length < 2) return out;
  const n = keys.length, of = (k) => (k > 0 && k < n - 1 && keys[k].ao) || [0, 0];
  if (t <= keys[0].t) { const a = of(0); out[0] = a[0]; out[1] = a[1]; return out; }
  if (t >= keys[n - 1].t) return out;
  let k = 0; while (k < n - 2 && t > keys[k + 1].t) k++;
  const u = clamp01((t - keys[k].t) / Math.max(1e-6, keys[k + 1].t - keys[k].t)), b = u * u * u * (u * (6 * u - 15) + 10);
  const a = of(k), c = of(k + 1);
  out[0] = a[0] + (c[0] - a[0]) * b; out[1] = a[1] + (c[1] - a[1]) * b;
  return out;
}
const aoTmp = [0, 0];
function aimAtBall(t, o) {
  aimTracked(t, o);
  const a = aimOffsetAt(t, aoTmp);
  if (a[0] || a[1]) { o.yaw += a[0]; o.pitch = clamp(o.pitch + a[1], -89, 90); }
  // Start aims where you set it, like End, and eases into the tracking by the next stop.
  if (S.camera.track === 'off' || S.camera.track === false || keys.length < 3 || t >= keys[1].t) return;
  const s0 = S.shots[0], u = clamp01((t - keys[0].t) / Math.max(1e-6, keys[1].t - keys[0].t)), b = u * u * u * (u * (6 * u - 15) + 10);
  let y0 = s0.yaw;
  while (o.yaw - y0 > 180) y0 += 360;
  while (o.yaw - y0 < -180) y0 -= 360;
  o.yaw = y0 + (o.yaw - y0) * b;
  o.pitch = s0.pitch + (o.pitch - s0.pitch) * b;
}
// ---------- follow ----------
const fTmp = new V3(), fTmp2 = new V3(), rigTmp = { pos: new V3() };
function followDir() { // the flight's direction on the ground, and the right of it
  const c = S.ball.contact, b = S.ball.bounce, dx = b[0] - c[0], dz = b[1] - c[2], L = Math.hypot(dx, dz) || 1;
  return { x: dx / L, z: dz / L, rx: -dz / L, rz: dx / L };
}
// On the ball's own line, Behind metres back along it (so it looks up while the ball climbs);
// until the ball is that far out, on the line drawn back from the racket.
// Chase, like a rubber band: the camera is tied to its spot Behind the ball by a spring. At
// contact the ball pops away and the band stretches; the camera bolts after it at once, swings in
// closer than Behind (Snap: seconds to that closest point), then drops back off elastically, and
// the pull takes it from there. Rubber (0 to 1): how much it swings past and springs back.
// Off keeps a fixed gap.
let chaseMemo = { sig: '', t0: 0, dt: 0.002, e: null };
function chaseGap(t) {
  const F = S.camera.follow;
  if (!F.rubber) return 0;
  const tEnd = keys.length ? keys[keys.length - 1].t : S.timing.duration, { t0 } = followTimes();
  const sig = JSON.stringify([S.ball, S.timing, F.snap, F.bounce, F.back, tEnd, S.shots]);
  if (chaseMemo.sig !== sig) {
    const dt = 0.002, n = Math.ceil((tEnd + 0.1 - t0) / dt) + 1;
    // the ball's distance along its flight from contact (sb), and its speed (vb)
    const vb = new Float64Array(n), sb = new Float64Array(n), a = new V3(), b = new V3();
    for (let i = 0; i < n; i++) { const tt = t0 + i * dt; ballAt(tt, a); ballAt(tt + 1e-3, b); vb[i] = a.distanceTo(b) / 1e-3; if (i) sb[i] = sb[i - 1] + (vb[i - 1] + vb[i]) / 2 * dt; }
    // where the camera is at contact (how far back from the ball) and how fast it moves
    const c = new V3().fromArray(S.ball.contact), h = 0.01, qm = new V3(), q0 = new V3(), qp = new V3();
    rig.at(t0 - h, rigTmp); qm.copy(rigTmp.pos); rig.at(t0, rigTmp); q0.copy(rigTmp.pos); rig.at(t0 + h, rigTmp); qp.copy(rigTmp.pos);
    const back = Math.max(0, F.back), g0 = Math.max(back, q0.distanceTo(c)), vc0 = qp.distanceTo(qm) / (2 * h);
    const z = clamp(1 - (F.bounce ?? 0.55), 0.05, 1), tp = Math.max(0.05, F.snap ?? 0.35);
    const w = z < 1 ? Math.PI / (tp * Math.sqrt(1 - z * z)) : 2 / tp;
    const e = new Float64Array(n);
    let x = -g0, v = vc0;
    for (let i = 0; i < n; i++) {
      e[i] = sb[i] - x - back;
      const u = Math.min(1, i * dt / 0.05), on = u * u * u * (u * (6 * u - 15) + 10); // the band tightens over 0.05 s: no infinite jolt
      const acc = on * (w * w * (sb[i] - back - x) + 2 * z * w * (vb[i] - v));
      v += acc * dt; x += v * dt;
    }
    chaseMemo = { sig, t0, dt, e };
  }
  const m = chaseMemo, f = (t - m.t0) / m.dt;
  if (f <= 0) return 0;
  const i = Math.min(m.e.length - 2, Math.floor(f)), u = Math.min(1, f - i);
  return m.e[i] + (m.e[i + 1] - m.e[i]) * u;
}
const fB = new V3(), fC = new V3(), fQ = new V3();
function followAt(t, out) {
  const F = S.camera.follow, d = followDir(), t0 = S.timing.ballStart, back = Math.max(0, F.back + chaseGap(t));
  ballAt(t, fB); fC.fromArray(S.ball.contact);
  const out0 = fB.distanceTo(fC);
  if (out0 <= back) {
    const tan = ballAt(t0 + 0.02, fQ).sub(fC).normalize();
    out.copy(fC).addScaledVector(tan, -(back - out0));
  } else {
    let a = t0, b = t; // the moment the ball was Behind metres back
    for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (ballAt(m, fQ).distanceTo(fB) > back) a = m; else b = m; }
    ballAt((a + b) / 2, out);
  }
  out.x += d.rx * F.side; out.y += F.up; out.z += d.rz * F.side;
  return out;
}
function followTimes() {
  const F = S.camera.follow, t0 = S.timing.ballStart, tE = keys.length ? keys[keys.length - 1].t : S.timing.duration;
  const tc = t0 + Math.max(0.01, F.catch);
  const tR = clamp(F.release == null ? M.ballNet : F.release, tc + 0.01, tE - 0.05);
  return { t0, tc, tR, tE };
}
// where the camera is at t: the shots' line, or, with Follow on, the follow then the pull
function camPos(t, out) {
  const F = S.camera.follow;
  rig.at(t, rigTmp);
  if (!F || !F.on || !keys.length || !sol || !sol.ok) return out.copy(rigTmp.pos);
  const { t0, tc, tR, tE } = followTimes();
  if (t <= t0) return out.copy(rigTmp.pos);
  if (t < tc) { const u = (t - t0) / (tc - t0), w = u * u * u * (u * (6 * u - 15) + 10); return out.copy(rigTmp.pos).lerp(followAt(t, fTmp), w); } // eases on and off the line with no jolt
  // the pull starts Ease-in seconds before Pulled at, so it has longer to build; the aim keeps
  // the ball framed while it does
  const lead = clamp(F.lead ?? 0.3, 0, Math.max(0, tR - tc)), tP = tR - lead;
  if (t <= tP) return followAt(t, out);
  if (t >= tE) return out.fromArray(S.shots[S.shots.length - 1].p);
  // pulled: one quintic from the follow (same place, speed and acceleration, so no jolt)
  // into the End shot, arriving at rest
  const h = 0.02, Pm = followAt(tP - h, fTmp).clone(), P0 = followAt(tP, fTmp2).clone(), Pp = followAt(tP + h, fTmp);
  const V0 = Pp.clone().sub(Pm).multiplyScalar(1 / (2 * h)), A0 = Pp.clone().add(Pm).sub(P0.clone().multiplyScalar(2)).multiplyScalar(1 / (h * h));
  const P1 = S.shots[S.shots.length - 1].p, D = tE - tP, u = (t - tP) / D, u2 = u * u, u3 = u2 * u, u4 = u3 * u, u5 = u4 * u;
  const H0 = 1 - 10 * u3 + 15 * u4 - 6 * u5, H1 = (u - 6 * u3 + 8 * u4 - 3 * u5) * D, H2 = (0.5 * u2 - 1.5 * u3 + 1.5 * u4 - 0.5 * u5) * D * D, H5 = 10 * u3 - 15 * u4 + 6 * u5;
  out.set(H0 * P0.x + H1 * V0.x + H2 * A0.x + H5 * P1[0], H0 * P0.y + H1 * V0.y + H2 * A0.y + H5 * P1[1], H0 * P0.z + H1 * V0.z + H2 * A0.z + H5 * P1[2]);
  return out;
}
const spA = new V3(), spB = new V3();
function camSpeed(t) { const h = 0.005; return camPos(t + h, spA).distanceTo(camPos(t - h, spB)) / (2 * h); }
function camAt(t, withShake = true) {
  rig.at(t, camOut);
  camPos(t, camOut.pos);
  aimAtBall(t, camOut);
  shotCam.position.copy(camOut.pos);
  const sh = S.camera.shake, ph = t * sh.freq * Math.PI * 2;
  if (withShake && sh.amp) shotCam.position.add(tmpB.set(wobble(ph, 1), wobble(ph, 2), wobble(ph, 3)).multiplyScalar(sh.amp / 100));
  const rr = withShake ? sh.rot : 0;
  shotCam.rotation.set(rad(-camOut.pitch), rad(-camOut.yaw), rad(camOut.roll + rr * wobble(ph, 4)), 'YXZ');
  if (rr) { shotCam.rotateX(rad(rr * 0.6 * wobble(ph, 5))); shotCam.rotateY(rad(rr * 0.6 * wobble(ph, 6))); }
  ballAt(t, ballAim); const aimLen = clamp(shotCam.position.distanceTo(ballAim), 2, 30);
  look.copy(shotCam.position).add(forwardOf(camOut.yaw, camOut.pitch, tmpB).multiplyScalar(aimLen));
  if (!(tc.object === hAim && tc.dragging)) hAim.position.copy(look);
  if (shotCam.fov !== camOut.fov) { shotCam.fov = camOut.fov; shotCam.updateProjectionMatrix(); }
}

let frusFov = -1;
function updateFrustum() {
  if (frusFov !== shotCam.fov) {
    frusFov = shotCam.fov;
    const d = 1.1, h = d * Math.tan(rad(shotCam.fov / 2)), w = h * 16 / 9;
    const c = [[-w, -h], [w, -h], [w, h], [-w, h]], p = [];
    for (const [x, y] of c) p.push(0, 0, 0, x, y, -d);
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; p.push(a[0], a[1], -d, b[0], b[1], -d); }
    p.push(-w * 0.3, h * 1.1, -d, 0, h * 1.45, -d, 0, h * 1.45, -d, w * 0.3, h * 1.1, -d);
    frus.geometry.dispose();
    frus.geometry = new THREE.BufferGeometry();
    frus.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  }
  frus.position.copy(shotCam.position); frus.quaternion.copy(shotCam.quaternion);
  const pos = lookLine.geometry.attributes.position;
  pos.setXYZ(0, shotCam.position.x, shotCam.position.y, shotCam.position.z);
  pos.setXYZ(1, look.x, look.y, look.z);
  pos.needsUpdate = true;
  lookLine.computeLineDistances();
}

function setFrame(t) {
  ballAt(t, ballMesh.position);
  spinBall(t);
  placePulse(t);
  camAt(t);
  racket.update(S, t, sol);
  updateFrustum();
  $('#hudT').textContent = (t >= 0 ? ' ' : '') + t.toFixed(2) + ' s';
  refreshShotpad();
}

// ---------- rebuild after any change ----------
function rebuild() {
  solveBall();
  if (!Array.isArray(S.shots) || !S.shots.length) { S.shots = legacyShots({}); S.base = S.shots.map((s) => clone(s)); }
  const before = S.shots.slice(), selObj = U.sel && U.sel.kind === 'cam' ? S.shots[U.sel.idx] : null;
  S.shots.sort((a, b) => shotTime(a) - shotTime(b));
  const reordered = S.shots.some((sh, i) => sh !== before[i]);
  if (selObj && S.shots.includes(selObj)) U.sel.idx = S.shots.indexOf(selObj);
  keys = keysOf(S.shots);
  rig.rebuild(keys);
  syncCamHandles();
  M.camNet = rig.netT();
  if (S.camera.follow && S.camera.follow.on) { let prev = null; M.camNet = null; const [ra, rb] = range(); for (let k = 0; k <= 800; k++) { const t = ra + (rb - ra) * k / 800, z = camPos(t, spA).z; if (prev && prev.z > 0 && z <= 0) { M.camNet = prev.t + (t - prev.t) * prev.z / (prev.z - z); break; } prev = { t, z }; } }

  traj.geometry.dispose();
  traj.geometry = new THREE.BufferGeometry();
  if (sol.ok) { const pts = [], a = S.timing.ballStart, b2 = S.timing.duration; for (let k = 0; k <= 240; k++) pts.push(ballAt(a + (b2 - a) * k / 240, new V3())); traj.geometry.setFromPoints(pts); }
  camPath.geometry.dispose();
  { const [ra, rb] = range(), pts = []; for (let k = 0; k <= 400; k++) pts.push(camPos(ra + (rb - ra) * k / 400, new V3())); camPath.geometry = new THREE.BufferGeometry().setFromPoints(pts); }
  const tick = [];
  for (const k of keys) { const f = forwardOf(k.yaw, k.pitch).multiplyScalar(1.4); tick.push(...k.p, k.p[0] + f.x, k.p[1] + f.y, k.p[2] + f.z); }
  aimTicks.geometry.dispose();
  aimTicks.geometry = new THREE.BufferGeometry();
  aimTicks.geometry.setAttribute('position', new THREE.Float32BufferAttribute(tick, 3));

  hContact.position.fromArray(S.ball.contact);
  hIncoming.position.fromArray(S.ball.incoming);
  hPost.position.fromArray(postPoint());
  { const pts = [], t0 = -S.timing.preroll, t1 = S.timing.ballStart; for (let k = 0; k <= 40; k++) pts.push(incomingAt(t0 + (t1 - t0) * k / 40, new V3()));
    trajIn.geometry.dispose(); trajIn.geometry = new THREE.BufferGeometry().setFromPoints(pts); trajIn.computeLineDistances(); }
  hBounce.position.set(S.ball.bounce[0], 0, S.ball.bounce[1]);
  bounceRing.position.set(S.ball.bounce[0], 0.004, S.ball.bounce[1]);
  hNet.position.set(sol.netX, S.ball.netY, 0);
  netRing.position.copy(hNet.position);
  hShoulder.position.fromArray(S.ball.contact).add(tmpA.fromArray(S.racket.shoulder));
  S.shots.forEach((sh, i) => camHandles[i].position.fromArray(sh.p));
  if (U.sel && !handleFor(U.sel)) select(null);
  if (tc.object) tc.object.updateMatrixWorld();
  panel.refresh(); camPanel.refresh();
  if (reordered) rebuildCamPanel();
  if (reordered || selbarCount !== S.shots.length) renderSelbar(); else refreshSelbar();
  dimGroups();
  if (!U.playing) syncShot();
  $('#err').textContent = sol.ok ? '' : sol.err;
}

// ---------- panel ----------
const live = () => rebuild();
const panel = new Panel($('#panel'), { onLive: live, onCommit: commit });
const camPanelWrap = el('div');
const camPanel = new Panel(camPanelWrap, { onLive: live, onCommit: commit });
const f2 = (v, d = 2) => (v == null || !isFinite(v) ? '–' : v.toFixed(d));
{
  const P = panel;
  let s = P.section('Ball');
  P.num(s, 'Prestart x', { get: () => S.ball.incoming[0], set: (v) => (S.ball.incoming[0] = v), unit: 'm' });
  P.num(s, 'Prestart height', { get: () => S.ball.incoming[1], set: (v) => (S.ball.incoming[1] = Math.max(0.05, v)), unit: 'm', min: 0.05 });
  P.num(s, 'Prestart z', { get: () => S.ball.incoming[2], set: (v) => (S.ball.incoming[2] = v), unit: 'm' });
  P.readout(s, 'Speed into the racket', () => f2(incomingSpeed(), 1) + ' km/h');
  P.num(s, 'Contact x', { get: () => S.ball.contact[0], set: (v) => (S.ball.contact[0] = v), unit: 'm' });
  P.num(s, 'Contact height', { get: () => S.ball.contact[1], set: (v) => (S.ball.contact[1] = v), unit: 'm', min: 0.05 });
  P.num(s, 'Contact z', { get: () => S.ball.contact[2], set: (v) => (S.ball.contact[2] = v), unit: 'm' });
  P.num(s, 'Net crossing', { get: () => S.ball.netY, set: (v) => (S.ball.netY = v), unit: 'm', min: 0.2 });
  P.num(s, 'End x', { get: () => S.ball.bounce[0], set: (v) => (S.ball.bounce[0] = v), unit: 'm' });
  P.num(s, 'End z', { get: () => S.ball.bounce[1], set: (v) => (S.ball.bounce[1] = v), unit: 'm' });
  P.num(s, 'Postcontact x', { get: () => postPoint()[0], set: (v) => { S.ball.post = postPoint().slice(); S.ball.post[0] = v; }, unit: 'm' });
  P.num(s, 'Postcontact height', { get: () => postPoint()[1], set: (v) => { S.ball.post = postPoint().slice(); S.ball.post[1] = Math.max(0.05, v); }, unit: 'm', min: 0.05 });
  P.num(s, 'Postcontact z', { get: () => postPoint()[2], set: (v) => { S.ball.post = postPoint().slice(); S.ball.post[2] = v; }, unit: 'm' });
  P.num(s, 'Spin', { get: () => S.ball.rpm, set: (v) => (S.ball.rpm = v), unit: 'rpm', step: 100, digits: 0 });
  P.num(s, 'Strength', {
    get: () => (sol && sol.ok ? sol.speed * 3.6 : NaN), unit: 'km/h', digits: 1, step: 0.5, min: 20, max: 260,
    set: (v) => { if (S.ball.apexOn) { S.ball.launch = v; return; } const y = netYForSpeed(S.ball, v); if (y != null) S.ball.netY = y; },
  });
  P.num(s, 'Drag', { get: () => S.ball.drag, set: (v) => (S.ball.drag = v), unit: '× real', min: 0, max: 3, step: 0.05 });
  P.check(s, 'Set apex: the arc peaks where you put it', { get: () => !!S.ball.apexOn, set: (v) => { S.ball.apexOn = !!v; } });
  P.num(s, 'Hold speed', { get: () => S.ball.hold ?? 1, set: (v) => (S.ball.hold = Math.max(0.2, v)), unit: '×', min: 0.2, max: 4, step: 0.1 });
  P.num(s, 'Bounce keeps', { get: () => S.ball.keep ?? 0.65, set: (v) => (S.ball.keep = Math.min(1.2, Math.max(0, v))), unit: '× speed', min: 0, max: 1.2, step: 0.05 });
  P.num(s, 'After-bounce drag', { get: () => S.ball.brake ?? 1, set: (v) => (S.ball.brake = Math.max(0, v)), unit: '× drag', min: 0, max: 30, step: 0.5 });
  P.num(s, 'Apex past net', { get: () => S.ball.apexAt, set: (v) => (S.ball.apexAt = v), unit: 'm', step: 0.1 });
  P.note(s, 'Strength is solved from the three marks; editing it moves the net crossing. With Set apex on, the apex and net crossing draw the arc, Strength paces it, Drag sets how much speed is left at the bounce, Hold speed when it goes (1 = like real drag, lower = it rips off the racket and settles, higher = it holds and goes late).');
  P.readout(s, 'Launch angle', () => (sol.ok ? f2(sol.angle, 1) + '°' : '–'));
  P.readout(s, 'Net clearance', () => (sol.ok ? { text: f2(sol.clearance * 100, 0) + ' cm', warn: sol.clearance < 0 } : '–'));
  P.readout(s, 'Apex', () => (sol.ok ? f2(sol.apex) + ' m' : '–'));
  P.readout(s, 'Real flight', () => (sol.ok ? f2(sol.tLand) + ' s' : '–'));
  P.readout(s, 'Slow motion', () => (sol.ok ? f2((S.timing.ballBounce - S.timing.ballStart) / sol.tLand, 1) + '×' : '–'));
  el('p', 'err', s).id = 'err';

  s = P.section('Timing');
  const T = () => S.timing;
  P.num(s, 'Pre-roll', { get: () => T().preroll, set: (v) => (T().preroll = v), unit: 's', min: 0, max: 3 });
  P.num(s, 'Duration', { get: () => T().duration, set: (v) => (T().duration = Math.max(v, 0.2)), unit: 's', min: 0.2, max: 20 });
  P.num(s, 'Ball start', { get: () => T().ballStart, set: (v) => (T().ballStart = Math.min(v, T().ballBounce - 0.05)), unit: 's' });
  P.num(s, 'Ball bounce', { get: () => T().ballBounce, set: (v) => (T().ballBounce = Math.max(v, T().ballStart + 0.05)), unit: 's' });
  P.readout(s, 'Ball over net', () => f2(M.ballNet) + ' s');
  P.readout(s, 'Camera over net', () => f2(M.camNet) + ' s');
  P.readout(s, 'Bounce − camera', () => (M.camNet == null ? '–' : f2(T().ballBounce - M.camNet) + ' s'));

  s = P.section('Camera');
  P.num(s, 'Shake', { get: () => S.camera.shake.amp, set: (v) => (S.camera.shake.amp = v), unit: 'cm', min: 0, step: 0.1, digits: 1 });
  P.num(s, 'Shake turn', { get: () => S.camera.shake.rot, set: (v) => (S.camera.shake.rot = v), unit: '°', min: 0, step: 0.05 });
  P.num(s, 'Shake rate', { get: () => S.camera.shake.freq, set: (v) => (S.camera.shake.freq = v), unit: 'Hz', min: 0.05, step: 0.05 });
  s.appendChild(camPanelWrap);

  s = P.section('Racket');
  P.check(s, 'Show racket', { get: () => S.racket.show, set: (v) => (S.racket.show = v) });
  P.num(s, 'Swing start', { get: () => S.racket.start, set: (v) => (S.racket.start = Math.min(-0.01, v)), unit: 's' });
  P.num(s, 'Swing end', { get: () => S.racket.end, set: (v) => (S.racket.end = Math.max(0.01, v)), unit: 's' });
  P.num(s, 'Arc', { get: () => S.racket.arc, set: (v) => (S.racket.arc = v), unit: '°', step: 1, digits: 0 });
  P.num(s, 'Low to high', { get: () => S.racket.tilt, set: (v) => (S.racket.tilt = v), unit: '°', step: 0.5, digits: 1 });
  ['x', 'y', 'z'].forEach((a, i) => P.num(s, 'Shoulder ' + a, { get: () => S.racket.shoulder[i], set: (v) => (S.racket.shoulder[i] = v), unit: 'm' }));

  s = P.section('View');
  P.num(s, 'Ball size, director', { get: () => U.dirBall, set: (v) => (U.dirBall = v), unit: '×', min: 1, max: 20, step: 0.5, digits: 1 });
  P.num(s, 'Ball size, shot', { get: () => U.shotBall, set: (v) => (U.shotBall = v), unit: '×', min: 1, max: 20, step: 0.5, digits: 1 });
  P.check(s, 'Paths in shot view', { get: () => U.guides, set: (v) => (U.guides = v) });

  s = P.section('File');
  el('p', 'status', s).id = 'status';
  const r = el('div', 'btns', s);
  P.btn(r, 'Undo', doUndo); P.btn(r, 'Redo', doRedo);
  P.btn(r, 'Save now', saveFile);
  P.btn(r, 'Reset all', () => { if (confirm('Reset every value to the starting defaults? Undo can bring it back.')) { loadSetup(clone(DEFAULTS)); rebuild(); rebuildCamPanel(); commit(); } });
}

function rebuildCamPanel() {
  camPanelWrap.innerHTML = '';
  camPanel.items = [];
  const P = camPanel, row = el('div', 'pts', camPanelWrap);
  el('span', 'lab', row, 'Shots');
  const sel = U.sel && U.sel.kind === 'cam' ? U.sel.idx : null;
  S.shots.forEach((sh, i) => {
    const b = P.btn(row, shotLabel(sh), () => select({ kind: 'cam', idx: i }), 'pt' + (sh.set ? '' : ' auto'));
    if (i === sel) b.classList.add('on');
  });
  const acts = el('div', 'btns', camPanelWrap);
  P.btn(acts, 'Smooth', smoothLine);
  { const F = S.camera.follow, fb = el('div', 'sub', camPanelWrap);
    el('h4', null, fb, 'Follow the ball');
    P.check(fb, 'On: from contact, ride behind the ball, then get pulled into End', { get: () => F.on, set: (v) => { F.on = !!v; rebuild(); } });
    P.num(fb, 'Behind, along its line', { get: () => F.back, set: (v) => { F.back = v; rebuild(); }, unit: 'm', step: 0.1 });
    P.check(fb, 'Chase: the ball pops away, the camera bolts after it, then drops back off like a rubber band', { get: () => !!F.rubber, set: (v) => { F.rubber = !!v; rebuild(); } });
    P.num(fb, 'Snap', { get: () => F.snap ?? 0.35, set: (v) => { F.snap = Math.max(0.05, v); rebuild(); }, unit: 's', min: 0.05, step: 0.05 });
    P.num(fb, 'Rubber', { get: () => F.bounce ?? 0.55, set: (v) => { F.bounce = clamp(v, 0, 0.95); rebuild(); }, min: 0, max: 0.95, step: 0.05 });
    P.num(fb, 'Above the line', { get: () => F.up, set: (v) => { F.up = v; rebuild(); }, unit: 'm', step: 0.1 });
    P.num(fb, 'Right', { get: () => F.side, set: (v) => { F.side = v; rebuild(); }, unit: 'm', step: 0.1 });
    P.num(fb, 'Reach it in', { get: () => F.catch, set: (v) => { F.catch = Math.max(0.01, v); rebuild(); }, unit: 's', min: 0.01, step: 0.05 });
    P.num(fb, 'Ease into the pull', { get: () => F.lead ?? 0.3, set: (v) => { F.lead = Math.max(0, v); rebuild(); }, unit: 's', min: 0, step: 0.05 });
    P.num(fb, 'Pulled at', { get: () => followTimes().tR, set: (v) => { F.release = v; rebuild(); }, unit: 's', step: 0.05 });
    const H = S.camera.hold;
    P.check(fb, 'Glide straight onto the End view (no overshoot)', { get: () => H.on, set: (v) => { H.on = !!v; rebuild(); } });
    P.num(fb, 'Glide from', { get: () => H.from, set: (v) => { H.from = v; rebuild(); }, unit: 's', step: 0.05 });
    P.num(fb, 'Baseline hold', { get: () => H.mix ?? 0.5, set: (v) => { H.mix = clamp(v, 0, 1); rebuild(); }, min: 0, max: 1, step: 0.25 });
    P.note(fb, 'While it follows, the shots between Start and End are not used; End is where the pull lands. Pulled at starts as the ball crosses the net until you set it.'); }
  P.btn(acts, 'Shot at playhead', () => { keyHere(); rebuildCamPanel(); commit(); });
  P.btn(acts, 'Delete shot', () => deleteShot());
  P.btn(acts, 'Birdseye end', () => {
    const sh = S.shots.find((x) => x.at === 'end') || S.shots[S.shots.length - 1];
    const zc = -COURT.half / 2, half = COURT.half / 2 * (1 + U.margin);
    sh.p = [0, half / Math.tan(rad(sh.fov / 2)), zc];
    sh.yaw = 0; sh.pitch = 90; sh.roll = 0; sh.set = true;
    rebuild(); commit();
  });
  P.note(camPanelWrap, 'Smooth: your stops stay put; the ones not on a ball moment move in time so the camera\'s speed flows. Birdseye end: the End shot (or the last one) straight above the far half, the net on the bottom edge.');
  if (sel != null && S.shots[sel]) P.note(camPanelWrap, 'Shot ' + shotLabel(S.shots[sel]) + ' is selected: edit it with the controls on the Shot view.');
  P.refresh();
}

// ---------- timeline + curves ----------
const range = () => [-S.timing.preroll, S.timing.duration];
const setT = (t) => { U.t = t; };
const timeline = new Timeline($('#tl'), {
  range,
  getT: () => U.t,
  setT,
  onCommit: commit,
  tracks: () => {
    const T = S.timing;
    return [
      { label: 'Racket', a: S.racket.start, b: S.racket.end, color: HEX.racket, setA: (v) => { S.racket.start = Math.min(-0.01, v); rebuild(); }, setB: (v) => { S.racket.end = Math.max(0.01, v); rebuild(); } },
      { label: 'Ball', a: T.ballStart, b: T.ballBounce, color: HEX.ball, setA: (v) => { T.ballStart = Math.min(v, T.ballBounce - 0.05); rebuild(); }, setB: (v) => { T.ballBounce = Math.max(v, T.ballStart + 0.05); rebuild(); } },
      {
        label: 'Camera', a: keys[0].t, b: keys[keys.length - 1].t, color: HEX.cam,
        keys: keys.map((k, i) => ({ t: k.t, on: !!(U.sel && U.sel.kind === 'cam' && U.sel.idx === i), auto: !S.shots[i].set })),
        pickKey: (j) => { holdPlayhead = true; select({ kind: 'cam', idx: j }); holdPlayhead = false; },
        setKey: (j, t) => { // drag a shot along the flight; it keeps its framing
          const [a, b] = range(), n = keys.length;
          t = clamp(t, j ? keys[j - 1].t + 0.01 : a, j < n - 1 ? keys[j + 1].t - 0.01 : b);
          setAnchor(S.shots[j], anchorFor(t)); S.shots[j].set = true;
          rebuild(); U.t = keys[j].t; rebuildCamPanel(); renderSelbar();
        },
      },
    ];
  },
  markers: () => [
    { t: 0, label: 'contact', color: HEX.white, row: 0 },
    { t: M.ballNet, label: 'ball over net', color: HEX.ball, row: 1 },
    { t: S.timing.ballBounce, label: 'bounce', color: HEX.ball, row: 0 },
    { t: M.camNet, label: 'camera over net', color: HEX.cam, row: 2 },
  ],
});
const curveBall = new CurveEditor($('#cvBall'), {
  title: 'Ball speed (time → real flight)', get color() { return C.ball; },
  get: () => S.curves.ball, set: (p) => (S.curves.ball = p), onLive: live, onCommit: commit,
  playX: () => (U.t - S.timing.ballStart) / (S.timing.ballBounce - S.timing.ballStart),
  guides: () => ({ v: [], h: [{ y: sol && sol.ok ? sol.tNet / sol.tLand : null, label: 'over net', color: HEX.ball }] }),
});
const curveCam = new SpeedPlot($('#cvCam'), {
  title: 'Camera speed, from your shots (m/s)', get color() { return C.cam; },
  range, speed: (t) => camSpeed(t), keys: () => keys.map((k) => k.t), playT: () => U.t,
  guides: () => [{ t: M.ballNet, label: 'ball over net', color: HEX.ball }, { t: S.timing.ballBounce, label: 'bounce', color: HEX.ball }],
});

// ---------- transport ----------
const playBtn = $('#play');
function updateTransport() { playBtn.textContent = U.playing ? 'Pause' : 'Play'; $('#loop').checked = U.loop; $('#rate').value = String(U.rate); }
playBtn.addEventListener('click', () => { if (!U.playing && U.t >= range()[1] - 1e-3) U.t = range()[0]; U.playing = !U.playing; updateTransport(); });
$('#loop').addEventListener('change', (e) => { U.loop = e.target.checked; });
$('#rate').addEventListener('change', (e) => { U.rate = parseFloat(e.target.value); });
$('#toStart').addEventListener('click', () => { U.t = range()[0]; });
$('#copyT').addEventListener('click', async () => {
  const txt = U.t.toFixed(2) + ' s', b = $('#copyT');
  try { await navigator.clipboard.writeText(txt); } catch { const ta = el('textarea', null, document.body); ta.value = txt; ta.select(); document.execCommand('copy'); ta.remove(); }
  b.textContent = 'Copied ' + txt; clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = 'Copy time'; }, 1200);
});
// pane toggles drawn like Claude's: a rounded box with a short bar on the pane's side
const paneIcon = (side) => '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="2" y="3" width="14" height="12" rx="2.5"/><path d="M' + (side === 'left' ? 5.75 : 12.25) + ' 6.25v5.5"/></svg>';
const panelBtn = $('#panelBtn');
panelBtn.innerHTML = paneIcon('right');
function applyPanel() { $('#app').classList.toggle('nopanel', !!U.panelHidden); panelBtn.title = U.panelHidden ? 'Show the right panel' : 'Hide the right panel'; panelBtn.classList.toggle('on', !U.panelHidden); }
panelBtn.addEventListener('click', () => { U.panelHidden = !U.panelHidden; applyPanel(); });
applyPanel();
function applyTheme() {
  setTheme(darkMQ.matches ? 'dark' : 'light');
  for (const r of [rDir, rShot]) r.setClearColor(C.clear);
  retone(scene);
  paintBall();
  const h = handleFor(U.sel);
  for (const m of handles) m.material.color.set(m === h ? C.sel : C[m.userData.tone]);
}
darkMQ.addEventListener('change', applyTheme);
applyTheme();

// ---------- saved lines (left pane) ----------
const logBtn = $('#logBtn');
logBtn.innerHTML = paneIcon('left');
function applyLog() { $('#app').classList.toggle('nolog', !!U.logHidden); logBtn.title = U.logHidden ? 'Show the saved lines' : 'Hide the saved lines'; logBtn.classList.toggle('on', !U.logHidden); }
logBtn.addEventListener('click', () => { U.logHidden = !U.logHidden; applyLog(); });
applyLog();
const LOG = {
  ball: {
    title: 'Ball lines', word: 'Ball line',
    take: () => ({ ball: clone(S.ball), curve: clone(S.curves.ball), ballStart: S.timing.ballStart, ballBounce: S.timing.ballBounce }),
    put: (e) => { S.ball = clone(e.ball); S.curves.ball = clone(e.curve); S.timing.ballStart = e.ballStart; S.timing.ballBounce = e.ballBounce; },
  },
  cam: {
    title: 'Camera lines', word: 'Camera line',
    take: () => ({ shots: clone(S.shots), base: clone(S.base), track: S.camera.track, follow: clone(S.camera.follow), hold: clone(S.camera.hold) }),
    put: (e) => { S.shots = clone(e.shots); S.base = clone(e.base); if (e.track) S.camera.track = e.track; S.camera.follow = e.follow ? clone(e.follow) : { ...S.camera.follow, on: false }; if (e.hold) S.camera.hold = clone(e.hold); markTrack(); },
  },
};
const sameLine = (k, e) => { const a = LOG[k].take(); return Object.keys(a).every((f) => JSON.stringify(a[f]) === JSON.stringify(e[f])); };
const when = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
function saveLine(k, name) {
  const list = S.log[k];
  const e = { name: name || LOG[k].word + ' ' + (list.length + 1), at: new Date().toISOString(), ...LOG[k].take() };
  list.unshift(e); // latest at the top
  return e;
}
function loadLine(k, i) {
  const e = S.log[k][i];
  if (!e || sameLine(k, e)) return;
  if (!S.log[k].some((x) => sameLine(k, x))) saveLine(k, 'Before loading “' + e.name + '”'); // never lose the line on screen
  LOG[k].put(e);
  if (U.sel) select(null);
  rebuild(); rebuildCamPanel(); renderSelbar(); commit(); renderLog();
  setStatus('loaded ' + LOG[k].word.toLowerCase() + ': ' + e.name);
}
function renderLog() {
  for (const k of ['ball', 'cam']) {
    const root = $(k === 'ball' ? '#logBall' : '#logCam');
    root.innerHTML = '';
    const head = el('div', 'loghead', root);
    el('h3', null, head, LOG[k].title);
    const sv = el('button', 'logsave', head, 'Save current');
    sv.title = 'Add the ' + LOG[k].word.toLowerCase() + ' on screen to the top of this list';
    sv.addEventListener('click', () => { saveLine(k); commit(); renderLog(); });
    const list = el('div', 'loglist', root);
    if (!S.log[k].length) el('div', 'lempty', list, 'Nothing saved yet.');
    S.log[k].forEach((e, i) => {
      const row = el('div', 'logrow' + (sameLine(k, e) ? ' cur' : ''), list);
      row.title = 'Click to load · double-click the name to rename';
      const nm = el('span', 'lname', row, e.name);
      if (sameLine(k, e)) el('span', 'ltag', nm, 'on screen');
      const del = el('button', 'ldel', row, '×');
      del.title = 'Remove from the list (⌘Z brings it back)';
      el('span', 'lwhen', row, when(e.at));
      row.addEventListener('click', (ev) => { if (ev.target === del || nm.isContentEditable) return; loadLine(k, i); });
      del.addEventListener('click', () => { S.log[k].splice(i, 1); commit(); renderLog(); });
      nm.addEventListener('dblclick', (ev) => {
        ev.stopPropagation(); nm.textContent = e.name; nm.contentEditable = 'true'; nm.focus();
        const r = document.createRange(); r.selectNodeContents(nm); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      });
      const done = (keep) => { if (nm.isContentEditable) { nm.contentEditable = 'false'; const v = nm.textContent.trim(); if (keep && v) e.name = v; commit(); renderLog(); } };
      nm.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') { ev.preventDefault(); done(true); } if (ev.key === 'Escape') done(false); });
      nm.addEventListener('blur', () => done(true));
    });
  }
}
renderLog();
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { setView(b.dataset.view); if (U.sel && U.sel.kind === 'aim') select(U.sel); }));
// what the Shot camera keeps centred up to the bounce
function markTrack() { document.querySelectorAll('[data-track]').forEach((b) => b.classList.toggle('on', b.dataset.track === (S.camera.track || 'ball'))); }
document.querySelectorAll('[data-track]').forEach((b) => b.addEventListener('click', () => { S.camera.track = b.dataset.track; markTrack(); commit(); }));
// what the Director view shows (the Shot view is never affected)
if (!U.show) U.show = { racket: true, ball: true, cam: true, stops: true };
function markShow() { document.querySelectorAll('[data-show]').forEach((b) => b.classList.toggle('on', U.show[b.dataset.show] !== false)); }
document.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.show; U.show[k] = U.show[k] === false; if (!U.show.stops || !U.show[k]) { if (tc.object) deselectIfHidden(); } markShow(); }));
function deselectIfHidden() { const h = handleFor(U.sel); if (h && !handleShown(h)) select(null); }
markShow();
function handleShown(h) {
  const sh = U.show, k = h.userData.kind;
  if (sh.stops === false) return false;
  if (k === 'cam' || k === 'aim') return sh.cam !== false;
  if (k === 'shoulder') return sh.racket !== false;
  return sh.ball !== false;
}
document.querySelectorAll('[data-solo]').forEach((b) => b.addEventListener('click', () => { U.solo = U.solo === b.dataset.solo ? null : b.dataset.solo; layout(); }));

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveFile(); return; }
  if (e.key === 'Tab') { e.preventDefault(); cycleItem(e.shiftKey ? -1 : 1); return; }
  if (e.altKey && U.sel && e.key.startsWith('Arrow')) {
    e.preventDefault();
    if (e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) nudge('y', e.key === 'ArrowUp' ? 1 : -1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') nudge('x', e.key === 'ArrowRight' ? 1 : -1);
    else nudge('z', e.key === 'ArrowUp' ? -1 : 1);
    return;
  }
  if (e.key === ' ') { e.preventDefault(); playBtn.click(); }
  else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const d = (e.shiftKey ? 0.1 : 1 / 60) * (e.key === 'ArrowRight' ? 1 : -1); const [a, b] = range(); U.t = clamp(U.t + d, a, b); }
  else if (e.key === 'Home') U.t = range()[0];
  else if (e.key === 'Escape') select(null);
  else if ((e.key === 'Delete' || e.key === 'Backspace') && U.sel && U.sel.kind === 'cam') deleteShot();
});

// ---------- layout ----------
function layout() {
  $('#views').dataset.solo = U.solo || '';
  document.querySelectorAll('[data-solo]').forEach((b) => b.classList.toggle('on', U.solo === b.dataset.solo));
  const d = $('#dirView'), s = $('#shotView'), fr = $('#shotFrame');
  if (d.offsetParent) {
    rDir.setSize(d.clientWidth, d.clientHeight, false);
    dirPersp.aspect = dirAspect(); dirPersp.updateProjectionMatrix(); updateOrtho();
    if (U.view) setView(U.view); // keep the preset framed when the view changes size
  }
  if (s.offsetParent) {
    const W = s.clientWidth - 16, H = s.clientHeight - 16;
    const w = Math.min(W, H * 16 / 9), h = w * 9 / 16;
    fr.style.width = w + 'px'; fr.style.height = h + 'px';
    rShot.setSize(w, h, false);
  }
}
new ResizeObserver(layout).observe($('#views'));

// ---------- loop ----------
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const [a, b] = range();
  if (U.playing) {
    U.t += dt * U.rate;
    if (U.t > b) { if (U.loop) U.t = a; else { U.t = b; U.playing = false; updateTransport(); } }
  }
  U.t = clamp(U.t, a, b);
  setFrame(U.t);
  const s = dirCam.position, px = dirCanvas.clientHeight || 500;
  for (const h of handles) h.scale.setScalar(dirCam === dirOrtho ? (orthoHalf * 2 / dirOrtho.zoom) / px * 6 : Math.max(0.03, s.distanceTo(h.position) * 0.011));
  if ($('#dirView').offsetParent) {
    ballMesh.scale.setScalar(U.dirBall); editor.visible = true; tcHelper.visible = !!tc.object;
    const sw = U.show, bOn = sw.ball !== false, cOn = sw.cam !== false;
    racket.group.visible = sw.racket !== false;
    ballMesh.visible = traj.visible = trajIn.visible = bounceRing.visible = netRing.visible = bOn;
    camPath.visible = frus.visible = lookLine.visible = aimTicks.visible = cOn;
    for (const h of handles) h.visible = handleShown(h);
    placeRings();
    sizeShadow();
    sideDots.visible = dirCam === dirOrtho && Math.abs(dirCam.getWorldDirection(tmpDir).y) < 0.5; // side-on
    setLineView(dirCanvas.clientWidth, dirCanvas.clientHeight);
    rDir.render(scene, dirCam);
  }
  if ($('#shotView').offsetParent) {
    ballMesh.scale.setScalar(U.shotBall); editor.visible = U.guides; frus.visible = lookLine.visible = false; tcHelper.visible = false; for (const o of [aimRings.pan, aimRings.tilt, aimKnobs.pan, aimKnobs.tilt]) o.visible = false;
    for (const h of handles) h.visible = false;
    racket.group.visible = ballMesh.visible = traj.visible = trajIn.visible = bounceRing.visible = netRing.visible = camPath.visible = aimTicks.visible = true;
    sideDots.visible = false;
    sizeShadow();
    setLineView(shotCanvas.clientWidth, shotCanvas.clientHeight);
    rShot.render(scene, shotCam);
    frus.visible = lookLine.visible = true;
    for (const h of handles) h.visible = true;
  }
  timeline.draw(); curveBall.draw(); curveCam.draw();
  requestAnimationFrame(tick);
}

// ---------- start ----------
(async () => {
  let backup = null;
  try { backup = JSON.parse(localStorage.getItem(BACKUP_KEY)); } catch {}
  try {
    const r = await fetch('setup.json', { cache: 'no-store' });
    let conv = r.ok ? loadSetup(await r.json()) : loadSetup({});
    if (backup && !backup.saved && backup.S) { conv = loadSetup(backup.S); setStatus('restored unsaved changes'); setTimeout(saveFile, 200); }
    else if (r.ok) { setStatus(conv ? 'camera path turned into shots' : 'loaded setup.json'); if (conv) setTimeout(saveFile, 200); }
    else { setStatus('new setup.json'); setTimeout(saveFile, 200); }
  } catch {
    loadSetup(backup && backup.S);
    setStatus('server off: kept in browser, retrying', true);
    setTimeout(saveFile, 3000);
  }
  committed = JSON.stringify(S);
  markTrack();
  renderLog();
  rebuild();
  renderShotpad();
  select(U.sel);
  markView();
  updateTransport();
  layout();
  requestAnimationFrame(tick);
})();
