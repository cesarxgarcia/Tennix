// ?paint&wire: the loop as wireframes, for tuning its timing fast. The court, net, fence, players and rackets are lines; only the ball
// is the real one, the whole way. Same camera, same clock, same players' frames as the painted loop (paint.js), plus the additions in
// more.js (lead-in, the beat after contact, two more strokes, the fence and the roll), read from /landing/more.json and set live by
// the page around it (landing/more-ui.js). It talks to that page the way paint.js does (window.__paint).
import * as THREE from 'three';
import { COURT } from '../state.js';
import { R } from '../ball.js';
import { buildCourt, buildNet, setLineView } from '../court.js';
import { C, setTheme } from '../theme.js';
const BG = '#20252d', goDark = () => { setTheme('dark'); C.clear = BG; }; goDark(); // always the dark wireframe, whatever the system: the yellow ball has to show (his call 12-25). The ground is lifted off black, so the dissolve from black still shows
import { paintFelt, letters, cgDirs } from './ballfelt.js';
import { buildFibres, fibreMaterial } from './fibres.js';
import { buildRacketModel, makeMaterials } from './racket.js';
import { makeMore, MORE_DEFAULTS, RW, RL } from './more.js';

const T = window.__tennix, QS = new URLSearchParams(location.search), rad = (d) => d * Math.PI / 180;
let ballThread = null; try { ballThread = new Worker(new URL('./ballwork.js', import.meta.url), { type: 'module' }); } catch (e) { console.warn('ball', e); }

// the looks file: only the clock's values and the ball's felt are read from it
let PF = {}; try { const r = await fetch('paint.json', { cache: 'no-store' }); if (r.ok) PF = await r.json(); } catch {}
const P = { slowmo: { on: true, start: 0.87, end: 1.04, slow: 0.002, hold: 0.35, dist: 0.45, out: 0.6, ...(PF.slowmo || {}) }, loopRate: PF.loopRate ?? 1.75,
  ball: { felt: '#d9ef3b', ink: '#16181d', fuzz: 0.7, nap: 1.5, worn: 0.35, seamW: 5, groove: 1.2, hair: 0.7, bleed: 0.35, fibres: 220000, lean: 72, curl: 15, napLen: 1.6, stray: 0.05, flat: 84, curl2: 150, tangle: 4.4, depth: 2, lip: 0.05, seam: 3.4, lap: 0.3, ...(PF.ball || {}) },
  light: { elev: 75, azim: 30, ...(PF.light || {}) }, fenceH: (PF.club && PF.club.fenceH) || 4 };
let UI = { playing: true, loop: true }; try { Object.assign(UI, JSON.parse(localStorage.getItem('tennix.v2.ui')) || {}); } catch {}

// ---------- page ----------
const el = (tag, cls, into) => { const e = document.createElement(tag); if (cls) e.className = cls; if (into) into.appendChild(e); return e; };
const root = el('div', null, document.body); root.id = 'paint';
const stage = el('div', 'stage', root), frame = el('div', 'pframe', stage), canvas = el('canvas', null, frame), bar = el('div', 'pbar', root);
const playBtn = el('button', null, bar), scrub = el('input', 'pscrub', bar), tRead = el('span', 'pt', bar);
scrub.type = 'range'; scrub.min = 0; scrub.max = 1000; scrub.value = 0;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); // nothing here is for looks (his call 12-25: "i dont need any quality"): it has to scrub fast
let gShown = -1, stale = 4, idle = 0; // the picture is drawn again only when something has moved
let pxScale = 1; // the tuning page shows the picture smaller: it is drawn at the size it is shown
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 600);
const dark = () => true;
const LINE = () => (dark() ? '#8f98a5' : '#5b6470'), DIM = () => (dark() ? '#4a515c' : '#a9b0ba');
function tones() { stale = 4; scene.background = new THREE.Color(C.clear); stage.style.background = C.clear; for (const m of toned) m[0].color.set(m[1]()); }
const toned = [];
const lineMat = (col, o = 1) => { const m = new THREE.LineBasicMaterial({ transparent: o < 1, opacity: o }); toned.push([m, col]); return m; };

// ---------- court, net, fence ----------
{ const c = buildCourt(); for (const o of [...c.children]) if (/grid/.test(o.material.userData.tone || '')) c.remove(o); scene.add(c, buildNet()); }
{ const a = [], H = P.fenceH, ring = [[-RW, -RL], [RW, -RL], [RW, RL], [-RW, RL]];
  for (let i = 0; i < 1; i++) { const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % 4], n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 3.05);
    a.push(x0, H, z0, x1, H, z1, x0, H * 0.55, z0, x1, H * 0.55, z1); // the top rail, and the top of the windscreen
    for (let k = 0; k < n; k++) { const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n; a.push(x, 0, z, x, H, z); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); scene.add(new THREE.LineSegments(g, lineMat(DIM))); }

// ---------- the ball: the real one ----------
const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.setFromSphericalCoords(60, rad(90 - P.light.elev), rad(P.light.azim)); scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f98, 1.1));
const mk = (srgb) => { const c = document.createElement('canvas'), t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [c, t]; };
const [skinCv, skinTex] = mk(true), [bumpCv, bumpTex] = mk(false), [roughCv, roughTex] = mk(false), [sheenCv, sheenTex] = mk(true), [dispCv, dispTex] = mk(false), [furCv, furTex] = mk(false);
const ballMat = new THREE.MeshPhysicalMaterial({ map: skinTex, bumpMap: bumpTex, roughnessMap: roughTex, roughness: 1, sheen: 1, sheenColorMap: sheenTex, sheenRoughness: 0.55, displacementMap: dispTex });
const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 192), ballMat); scene.add(ball);
// when the ball is a speck in the picture (the court as a card on the home) a dot stands in its place, 7 px on the screen whatever the page's own scaling, so its flight can be followed
const spot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#e4ff4a'; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill();
  const p = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)), new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), transparent: true, alphaTest: 0.5, sizeAttenuation: false, depthTest: false, size: 7 }));
  p.frustumCulled = false; p.renderOrder = 9; scene.add(p); return p; })();
const shown = () => { let k = 1, w = window; try { while (w.frameElement) { const f = w.frameElement; k *= f.getBoundingClientRect().width / (f.offsetWidth || 1); w = w.parent; } } catch (e) {} return k || 1; }; // how large one of this page's px is on the screen
const fibreMat = fibreMaterial(), fibres = new THREE.LineSegments(new THREE.BufferGeometry(), fibreMat); fibres.frustumCulled = false; ball.add(fibres);
const fibreAt = new THREE.Vector3();
fibres.onBeforeRender = (rr, sc, camNow) => {
  const d = camNow.position.distanceTo(ball.getWorldPosition(fibreAt)), px = R / (d * Math.tan(camNow.fov * Math.PI / 360)) * rr.domElement.height / 2; fibreMat.uniforms.cover.value = Math.min(1, Math.max(0.5, 0.0002 * px / R));
  fibreMat.uniforms.sunDir.value.copy(sun.position).normalize(); fibreMat.uniforms.sunCol.value.copy(sun.color).multiplyScalar(sun.intensity);
  fibreMat.uniforms.amb.value.setRGB(0.55, 0.58, 0.62); fibreMat.uniforms.shine.value = P.ball.fuzz;
};
let logoFlip = false; // set by phaseSpin so the CXG reads upright in the close-up
const feltOf = (b) => ({ ...b, seamW: b.seam ?? b.seamW, flip: logoFlip });
const napOf = (b) => ({ count: Math.min(b.fibres, 80000), // fewer hairs than the painted ball: this page has to scrub fast
  len: b.napLen ?? b.hair, stray: b.stray ?? 0, ink: b.ink, flat: b.flat, curl2: b.curl2, tangle: b.tangle, lean: b.lean, curl: b.curl, seamW: b.seam ?? b.seamW, bleed: b.bleed, depth: b.depth ?? b.groove });
function wearBall(b, maps, strands) {
  paintFelt({ col: skinCv, bump: bumpCv, rough: roughCv, sheen: sheenCv, disp: dispCv, fur: furCv }, feltOf(b), maps);
  for (const t of [skinTex, bumpTex, roughTex, sheenTex, dispTex, furTex]) t.needsUpdate = true;
  ballMat.sheen = b.fuzz; ballMat.sheenColor.set('#ffffff'); ballMat.bumpScale = b.nap;
  ballMat.displacementScale = (b.depth ?? b.groove) / 1000; ballMat.displacementBias = -(b.depth ?? b.groove) / 1000;
  // no nap on this page: the ball is its painted felt alone
}
let ballJob = '', ballId = 0, ballIn = null; const ballDressed = new Promise((ok) => (ballIn = ok));
if (ballThread) {
  ballThread.onmessage = ({ data }) => { if (data.id === ballId) { wearBall(P.ball, data.maps, data.g); ballIn(); } };
  ballThread.onerror = (e) => { console.warn('ball', e.message); ballThread = null; wearBall(P.ball); ballIn(); };
}
function paintBall() {
  if (!ballThread) { wearBall(P.ball); ballIn(); return; }
  const o = feltOf(P.ball), job = JSON.stringify(o); if (job === ballJob) return; ballJob = job;
  const logo = letters(o); ballThread.postMessage({ id: ++ballId, felt: o, logo, nap: napOf(P.ball), R }, [logo.buffer]);
}
// its shadow: a soft dot on the court under it
const shade = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
shade.rotation.x = -Math.PI / 2; shade.visible = false; // not on this page

// ---------- rackets and players, as lines ----------
const wireOf = (col, o = 0.5) => { const m = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: o }); toned.push([m, col]); return m; };
const W1 = wireOf(LINE, 0.45), W2 = wireOf(() => (dark() ? '#6f9ae8' : '#2459d1'), 0.45), W3 = wireOf(DIM, 0.4), WR = wireOf(() => C.racket, 0.8), GONE = new THREE.MeshBasicMaterial({ visible: false });
const wired = new WeakSet(), THIN = { near: 14, far: 28, racket: 28 };
// The film's bodies and the rackets are far too fine to draw as lines (1.6 million lines a frame): one triangle in k is kept.
const thinned = new Map();
function thinGeo(g, k) {
  const src = g.index ? g.index.array : null, n = (src ? src.length : g.attributes.position.count) / 3; if (k < 2 || n < 1500) return g;
  const key = g.uuid + ':' + k; if (thinned.has(key)) return thinned.get(key);
  const out = new Uint32Array(Math.ceil(n / k) * 3); let j = 0;
  for (let i = 0; i < n; i += k) for (let e = 0; e < 3; e++) out[j++] = src ? src[i * 3 + e] : i * 3 + e;
  const g2 = new THREE.BufferGeometry(); for (const a in g.attributes) g2.setAttribute(a, g.attributes[a]);
  g2.morphAttributes = g.morphAttributes; g2.morphTargetsRelative = g.morphTargetsRelative; g2.setIndex(new THREE.BufferAttribute(out, 1)); g2.boundingSphere = g.boundingSphere; g2.boundingBox = g.boundingBox;
  thinned.set(key, g2); return g2;
}
function wire(rootObj, mat, k = 1) { rootObj.traverse((o) => { if (!o.isMesh || wired.has(o)) return; wired.add(o); o.geometry = thinGeo(o.geometry, k); const sw = (m) => (m && m.visible === false ? GONE : mat); o.material = Array.isArray(o.material) ? o.material.map(sw) : sw(o.material); o.castShadow = o.receiveShadow = false; }); }
const racketGroup = new THREE.Group(), oppRacket = new THREE.Group(); scene.add(racketGroup, oppRacket);
let racketL = -1;
function buildRackets(L) { racketL = L; for (const g of [racketGroup, oppRacket]) { g.clear(); const m = buildRacketModel(L, makeMaterials()); m.traverse((o) => { if (o.isMesh) { o.material = WR; o.geometry = thinGeo(o.geometry, THIN.racket); } }); g.add(m); } }
let mh = null, mhState = 'loading', nWalk = 0; const hipV = new THREE.Vector3();
import('./mhcast.js').then((M) => M.makeCast(scene, 'now').then((c) => { mh = c; mh.last = M.NEAR_LAST; mh.walk = M.WALK_FIRST; wire(c.near.root, W1, THIN.near); wire(c.far.root, W2, THIN.far); mhState = 'in'; stale = 4; })).catch((e) => { mhState = 'none'; console.warn('film players: ' + e.message); });

// ---------- the added ball's paths and marks ----------
const guides = new THREE.Group(); scene.add(guides);
const ringGeo = (() => { const p = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; p.push(new THREE.Vector3(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22)); } return new THREE.BufferGeometry().setFromPoints(p); })();
const pathMat = lineMat(() => C.ball, 0.55), markMat = lineMat(() => C.ball);
function drawGuides() {
  return; // the added ball's paths and marks are on the timing page's top view; the picture holds the court, the net, the far fence, the players and the ball, nothing else (his call 12-25)
  for (const o of [...guides.children]) { guides.remove(o); if (o.geometry !== ringGeo) o.geometry.dispose(); }
  const I = more.info; if (!I.paths) return;
  for (const p of I.paths) { if (p.k === 'A') continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.pts, 3)); guides.add(new THREE.Line(g, pathMat)); }
  const M = I.marks3 || {}, ring = (x, z) => { const r = new THREE.Line(ringGeo, markMat); r.position.set(x, 0.004, z); guides.add(r); };
  if (M.nearB) ring(...M.nearB); if (M.farB) ring(...M.farB); if (M.rest) ring(...M.rest);
  const tick = []; for (const k of ['farC', 'nearC']) if (M[k]) { const [x, y, z] = M[k]; tick.push(x, 0, z, x, y, z, x - 0.15, y, z, x + 0.15, y, z); }
  if (M.fence) { const [x, y] = M.fence, z = -(RL - 0.12); tick.push(x - 0.2, y, z, x + 0.2, y, z, x, y - 0.2, z, x, y + 0.2, z); }
  if (tick.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tick, 3)); guides.add(new THREE.LineSegments(g, markMat)); }
}

// ---------- the loop's own clock (as paint.js has it): s, seconds on screen, to loop time ----------
const CLK = { key: '', h: 1 / 240, t: null, S1: 0 };
function slowWin() { const m = P.slowmo, a = T.range()[0], ts = a + m.start * P.loopRate, te = a + Math.max(m.start, m.end) * P.loopRate; return { ts, te, tc: (ts + te) / 2, d: Math.min((te - ts) / 2, m.hold * P.loopRate * m.slow / 2) }; }
function slowAt(t) {
  const m = P.slowmo; if (!m.on) return { f: 1, w: 0 };
  const { ts, te, tc, d } = slowWin(); if (t <= ts || t >= te) return { f: 1, w: 0 };
  const u = t < tc - d ? (t - ts) / Math.max(1e-6, tc - d - ts) : t > tc + d ? (te - t) / Math.max(1e-6, te - tc - d) : 1;
  return { f: 1 - (1 - m.slow) * u * u, w: u * u * (3 - 2 * u) };
}
function clock() {
  const [a, b] = T.range(), key = JSON.stringify([a, b, P.loopRate, P.slowmo, T.S.timing, T.S.ball]);
  if (key === CLK.key) return CLK; CLK.key = key;
  const ts = [a]; for (let q = a; q < b && ts.length < 240 * 120;) { q = Math.min(b, q + CLK.h * P.loopRate * slowAt(q).f); ts.push(q); }
  CLK.t = Float64Array.from(ts); CLK.S1 = (ts.length - 1) * CLK.h; return CLK;
}
function clockAt(s) { const K = clock(), b = T.range()[1]; if (s >= K.S1) return { t: b, tx: b + (s - K.S1) * P.loopRate };
  const x = Math.max(0, s) / K.h, i = Math.floor(x), q = K.t[i] + (K.t[Math.min(i + 1, K.t.length - 1)] - K.t[i]) * (x - i); return { t: q, tx: q }; }
function clockOf(q) { const K = clock(); let lo = 0, hi = K.t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (K.t[m] <= q) lo = m; else hi = m; } const d = K.t[hi] - K.t[lo]; return (lo + (d > 0 ? Math.min(1, Math.max(0, (q - K.t[lo]) / d)) : 0)) * K.h; }
function closeW(t) { const m = P.slowmo; if (!m.on) return 0; const { tc } = slowWin(); if (t <= tc) return slowAt(t).w; const u = Math.min(1, (t - tc) / Math.max(1e-3, m.out ?? 0.6)); return 1 - u * u * (3 - 2 * u); }

// ---------- the additions ----------
const more = makeMore({ T, loopRate: P.loopRate, S1: () => clock().S1, clockOf, slowStart: () => slowWin().ts });
let X = { ...MORE_DEFAULTS }; try { const r = await fetch('/landing/more.json', { cache: 'no-store' }); if (r.ok) X = { ...X, ...(await r.json()) }; } catch {}
function setMore(v) { stale = 4; X = { ...MORE_DEFAULTS, ...(v || {}) }; more.set(X); drawGuides(); if (endCam) { endA = more.gOf(clockOf(T.S.timing.ballBounce)); endB = more.gOf(clock().S1); } }

// the ball's spin is turned once, by a fixed amount, so the CXG faces the camera at the slow-mo's centre (as paint.js does)
const spinFix = new THREE.Quaternion(); let spinKey = '';
function phaseSpin() {
  if (!skinCv.cgDirs) return;
  const key = JSON.stringify([P.slowmo, P.loopRate, T.S.ball, T.S.timing, T.S.camera, skinCv.cgDirs]); if (key === spinKey) return; spinKey = key; spinFix.identity();
  if (!P.slowmo.on) return;
  const { tc } = slowWin(); T.setFrame(tc + 1e-4); const q2 = T.ball.quaternion.clone(); T.setFrame(tc);
  const qc = T.ball.quaternion.clone(), b = T.ball.position.clone(), toCam = T.shotCam.position.clone().sub(b).normalize();
  const dq = q2.multiply(qc.clone().invert()), axis = new THREE.Vector3(dq.x, dq.y, dq.z); if (axis.lengthSq() < 1e-12) return; axis.normalize();
  const flat = (v) => v.clone().addScaledVector(axis, -v.dot(axis)).normalize(), tg = flat(toCam);
  let best = null;
  for (const d of skinCv.cgDirs) { const p = flat(new THREE.Vector3(...d).applyQuaternion(qc)), ang = Math.atan2(axis.dot(new THREE.Vector3().crossVectors(p, tg)), p.dot(tg)); if (best === null || Math.abs(ang) < Math.abs(best)) best = ang; }
  spinFix.setFromAxisAngle(axis, best);
  const d0 = new THREE.Vector3(...skinCv.cgDirs[0]), upL = new THREE.Vector3(0, 1, 0).addScaledVector(d0, -d0.y).normalize();
  const upW = upL.applyQuaternion(qc).applyQuaternion(spinFix), view = toCam.clone().negate();
  const scrUp = new THREE.Vector3(0, 1, 0).addScaledVector(view, -view.y).normalize();
  const flip = upW.addScaledVector(view, -upW.dot(view)).dot(scrUp) < 0;
  if (flip !== logoFlip) { logoFlip = flip; paintBall(); }
}
skinCv.cgDirs = cgDirs(); phaseSpin(); paintBall();

// ---------- a frame ----------
const lookM = new THREE.Matrix4(), lookQ = new THREE.Quaternion(), toBall = new THREE.Vector3(), closeP = new THREE.Vector3();
function camAt(t) {
  T.setFrame(t); const sc = T.shotCam;
  cam.position.copy(sc.position); cam.quaternion.copy(sc.quaternion);
  if (cam.fov !== sc.fov) { cam.fov = sc.fov; cam.updateProjectionMatrix(); }
  ball.position.copy(T.ball.position); ball.quaternion.copy(T.ball.quaternion).premultiply(spinFix);
  const sw = closeW(t);
  if (sw > 0) { toBall.copy(ball.position).sub(sc.position).normalize(); closeP.copy(ball.position).addScaledVector(toBall, -P.slowmo.dist);
    cam.position.lerp(closeP, sw); lookQ.setFromRotationMatrix(lookM.lookAt(cam.position, ball.position, cam.up)); cam.quaternion.slerp(lookQ, sw); }
}
const EDGE = QS.has('bare') ? 0 : 24;
function layout() {
  stale = 4;
  const W = stage.clientWidth - EDGE, Hh = stage.clientHeight - EDGE, w = Math.max(16, Math.min(W, Hh * 16 / 9)), h = w * 9 / 16;
  frame.style.width = w + 'px'; frame.style.height = h + 'px'; renderer.setSize(w, h, false); cam.aspect = 16 / 9; cam.updateProjectionMatrix();
}
new ResizeObserver(layout).observe(stage);
let g = 0, over = 0, walkDone = false, endCam = null, endA = 0, endB = 1, theme = '';
const setPlaying = (v) => { UI.playing = v; playBtn.textContent = v ? 'Pause' : 'Play'; };
playBtn.addEventListener('click', () => setPlaying(!UI.playing));
scrub.addEventListener('input', () => { g = more.L * scrub.value / 1000; setPlaying(false); });
const stamp = (v) => v.toFixed(3) + ' s';

function poseAt(g) { // the camera and the ball at a moment
  const s = more.sOf(g), { t, tx } = clockAt(s);
  camAt(Math.min(T.range()[1], t)); more.leadCam(g, cam, ball.position);
  if (endCam) { const x = Math.max(0, Math.min(1, (g - endA) / (endB - endA))), w = x * x * (3 - 2 * x);
    if (w > 0) { cam.position.z += endCam.move * w; cam.rotateX(endCam.tilt * w * Math.PI / 180); cam.translateZ(-endCam.zoom * w); } }
  more.ball(tx, ball.position, ball.quaternion); // past its first bounce the ball is the added one
  return s;
}
function path(step = 0.05, to = more.L) { // both, from above, along the whole thing: [g, camera x, z, ball x, z] per step (the next frame sets them right again)
  const n = Math.floor(to / step) + 1, out = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) { const q = Math.min(to, i * step); poseAt(q); out.set([q, cam.position.x, cam.position.z, ball.position.x, ball.position.z], i * 5); }
  poseAt(g); return out;
}
window.__paintTick = (dt) => {
  if (document.documentElement.dataset.theme !== 'dark' || C.clear !== BG) { goDark(); tones(); } // the system's light or dark does not take it along
  if (document.documentElement.dataset.theme !== theme) { theme = document.documentElement.dataset.theme; tones(); }
  const L = more.L; phaseSpin();
  if (UI.playing) { g += dt; if (g >= L) g = UI.loop === false ? L : g - L; }
  if (g === gShown && stale <= 0 && performance.now() > 8000 && ++idle % 30) { if (g >= L - 1e-6 && UI.playing) over += dt; return; } // nothing moved: not drawn again (twice a second all the same, and always while the page is still coming up)
  gShown = g; stale--;
  const s = poseAt(g);
  shade.position.set(ball.position.x, 0.003, ball.position.z); shade.scale.setScalar(R * (1.2 + ball.position.y * 0.5)); shade.material.opacity = 0.3 / (1 + ball.position.y * 0.6);
  fibres.visible = false;
  { const k = shown(), d = cam.position.distanceTo(ball.position), px = R / (d * Math.tan(cam.fov * Math.PI / 360)) * (renderer.domElement.height / renderer.getPixelRatio()) / 2 * k; // the ball's radius on the screen
    spot.visible = px < 3.5; if (spot.visible) { spot.position.copy(ball.position); spot.material.size = 7 / k; } }
  const rk = T.racket; if (Math.abs(rk.L - racketL) > 1e-4) buildRackets(rk.L);
  racketGroup.visible = oppRacket.visible = false;
  if (mh) { const fr = s * 60, n = fr <= mh.last + 0.5; // the film's players, on the frames the painted loop shows them on
    mh.near.root.visible = n; if (n) { mh.near.pose(fr); mh.near.racket(fr, racketGroup); racketGroup.visible = true; }
    mh.far.pose(fr); mh.far.racket(fr, oppRacket); oppRacket.visible = true;
    over = g >= L - 1e-6 ? (UI.playing ? over + dt : over) : 0;
    for (const w of mh.walkers) w.root.visible = false; // the people outside the fence are not on this page
    walkDone = over > 0; }
  else { over = g >= L - 1e-6 ? over + dt : 0; walkDone = over > 0; }
  tRead.textContent = stamp(g); if (UI.playing) scrub.value = Math.round(g / L * 1000);
  setLineView(renderer.domElement.width / renderer.getPixelRatio(), renderer.domElement.height / renderer.getPixelRatio());
  renderer.render(scene, cam);
};

setMore(X);
window.__paint = { wire: true, scene, cam, renderer, P, get mh() { return mh; }, get mhState() { return mhState; }, get walkDone() { return walkDone; }, player: { ready: true }, opp: { ready: true },
  get endCam() { return endCam; }, set endCam(v) { stale = 4; endCam = v && (v.zoom || v.tilt || v.move) ? { zoom: +v.zoom || 0, tilt: +v.tilt || 0, move: +v.move || 0 } : null; endA = more.gOf(clockOf(T.S.timing.ballBounce)); endB = more.gOf(clock().S1); },
  get surface() { return 'fast'; }, set surface(k) {},
  path, get ball() { return ball.position; }, get scale() { return pxScale; }, set scale(v) { v = Math.max(0.25, Math.min(2, +v || 1)); if (v === pxScale) return; pxScale = v; renderer.setPixelRatio(v); layout(); }, // the pixel ratio itself: the timing page asks for the size it shows the picture at
  get more() { return X; }, set more(v) { setMore(v); }, get moreInfo() { return more.info; }, moreDefaults: MORE_DEFAULTS,
  clock: { get L() { return more.L; }, get S1() { return more.gOf(clock().S1); }, get s() { return g; }, set s(v) { g = Math.max(0, Math.min(more.L, +v || 0)); setPlaying(false); }, get over() { return over; }, set over(v) { over = Math.max(0, +v || 0); },
    get playing() { return UI.playing; }, play: (v) => setPlaying(v !== false), again: () => { g = 0; setPlaying(true); }, get bounceS() { return more.gOf(clockOf(T.S.timing.ballBounce)); },
    get fade() { return X.fade; }, get marks() { return more.info.marks; } } };
await Promise.race([ballDressed, new Promise((ok) => setTimeout(ok, 6000))]);
setPlaying(UI.playing); layout(); tones();
window.__paint.ready = true;
