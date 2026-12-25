// Paint view (?paint): the loop from the wireframe tool, drawn for real. It reads setup.json
// through the tool (camera, ball, racket per frame) and never writes it; its own looks live
// in paint.json. Pick a thing on the left of the bar, tune it in the panel.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { COURT, netHeightAt } from '../state.js';
import { R } from '../ball.js';
import { paintFelt, letters, cgDirs } from './ballfelt.js';
import { buildFibres, fibreMaterial } from './fibres.js';
import { Panel, el } from '../ui.js';
import { Club } from './club.js';
import { makeBlades } from './blades.js';
import { courtBlue, coatStrokes, soleScratches, agedCoat, longCracks, pitsAndRubber } from './hard.js'; // v2: the fast court after AO photos
import { wearSurface, wearMarks, macroMap, publicMarks } from './wear.js';
import { buildRacketModel, makeMaterials } from './racket.js';
import { Player } from './player.js';
import { paintGrass, lawnAt } from './grass.js';
import { paintClay } from './clay.js';
import { cornerFast } from './corners.js';
import { Home, HOME_DEFAULTS } from './home.js';
import { makeLens, LOOKS } from './lens.js';
import { Props } from './props.js';
import * as C3 from './court3.js';
import { makeMore, MORE_DEFAULTS } from './more.js';
let ballThread = null; try { if (C3.NEW) ballThread = new Worker(new URL('./ballwork.js', import.meta.url), { type: 'module' }); } catch (e) { console.warn('ball', e); } // started first: the ball is worked out while the rest is fetched

const T = window.__tennix;
const $ = (q) => document.querySelector(q);
const rad = (d) => d * Math.PI / 180;

// ---------- looks (paint.json) ----------
const DEFAULTS = {
  slowmo: { on: true, start: 0.87, end: 1.04, slow: 0.002, hold: 0.35, dist: 0.45, out: 0.6 }, // a split-second slow-mo at the net, the camera in close on the ball, the CG facing it at the centre
  loopRate: 1.75, // the loop plays at this speed of the wireframe tool; here it is 1×
  endHold: 1, // seconds the loop sits on its last frame (the fast court from above) before it goes round again
  view: { surface: 'cycle', actors: false }, // which court is down: one of the three, or the cycle (grass, clay just before the close-up, fast before the bird's-eye); ball and players hidden while the courts are worked on
  cycle: { toClay: 0.105, clayLen: 0.2, toFast: 0.99, fastLen: 0.11, atContact: true, contactLen: 0.1 }, // dissolves: grass to clay, done as the camera starts closing on the ball; clay to fast after the bounce (loop seconds after each, and how long)
  clay: { corners: 1, base: '#bd5d36', lines: '#efebe2', grain: 1, gaps: 1, dunes: 1, slides: 1, scatter: 1, marks: 1, relief: 1, rough: 0.92, mark: 1, puff: 0, grains: 1, scan: 1 }, // scan (v2): real grit over the painted clay, from a scan; 0 = the lock's clay // Roland Garros: crushed brick
  grass: { corners: 1, base: '#3f7330', light: '#9a9a62', soil: '#a3906f', lines: '#f3f3ee', stripes: 1, stripeW: 1.0, wear: 1, relief: 1, rough: 0.85, blades: 1000000, bladeH: 9, bladeW: 4, lean: 0.9, sheen: 1 }, // sheen (v2): the lawn seen as leaning blades: stripes that depend on where you stand, a pale sheen far off, dark thatch near; 0 = the lock's flat lawn // Wimbledon: rye grass, mown in bands
  court: { ballMark: 1, corners: 0, inside: '#3d86c6', outside: '#1d4e8f', lines: '#f3f5f7', lineW: 0.05, baseW: 0.05, grain: 1, detail: 1, rough: 0.62, wear: 0.6, cracks: 1, chips: 1, patches: 1, polish: 1, walls: 1, fade: 1, dirt: 1, stains: 1, scuffs: 1, streaks: 1, gloss: 1 }, // gloss (v2): the top coat's shine, seen at low angles; 0 = the lock's court // AO: lighter blue in play, darker around
  net: { mesh: '#15171b', tape: '#f3f5f7', posts: '#1d2733', cell: 0.05, strand: 7, droop: 1 }, // droop (v2): how much the net hangs like cord, not a board
  ball: { felt: '#d9ef3b', ink: '#16181d', fuzz: 0.7, nap: 1.5, worn: 0.35, seamW: 5, groove: 1.2, hair: 0.7, bleed: 0.35, fibres: 220000, lean: 72, curl: 15,
    napLen: 1.6, stray: 0.05, flat: 84, curl2: 150, tangle: 4.4, depth: 2, lip: 0.05, seam: 3.4, lap: 0.3, soil: 0.3, shade: 0.22, squash: 0.45 }, // v2: a fibre's length (mm) and the share that work loose as curled wisps; how flat they lie (degrees off upright), how far each curls round (degrees) and how far off the comb they point (radians); the seam's width and how far the felt laps over it (mm); court dust in the felt; how dark the ball's shadow is (the sun's share of the court's light: 0.22 measured 12-23 against the shadow a 54 cm test sphere threw on the clay, so the ball's shadow is as dark as every other shadow on the court); how far it flattens on the strings (of its width)
  opp: { show: true, shirt: '#1f2b45', shorts: '#efefea', shoes: '#ececea', x: 2.5, z: -13.4, split: 0, recover: 0.5, start: 0.15, speed: 1.35, reach: 3.95, frame: '#c4121f', accent: '#141416', grip: '#1a1a1c', strings: '#e8eaec' }, // far-side player: same man, navy and white, a red Wilson; chases the ball and misses
  player: { show: true, model: 'makehuman', shirt: '#f2f2ef', shorts: '#1b2433', shoes: '#ecece8', x: 0, z: 0, yaw: 0, speed: 1, shift: 0, cap: 0, gripTurn: 180, tilt: 20, tight: 0, roll: 0.5 }, // near-side player: a captured pro forehand
  racket: { show: true, frame: '#0b0c0e', accent: '#121315', strings: '#e8eaec', grip: '#f4f4f2', tape: '#0d0e10', gloss: 0.06 }, // Head Speed MP Legend 2025: gloss black, white overgrip
  light: { skyMap: 'cloudy', elev: 75, azim: 30, sun: 2.2, sky: 0.8, exposure: 0.7, haze: 2, clouds: 0.35, fog: 0.004, bounce: 0.35 }, // bounce (v2): the light the sunlit court throws back up; 1 = what the sun and sky on it give, 0 = none
  club: { fence: true, fenceH: 4, fenceCol: '#1f3327', screenH: 2.2, sag: 1, screenCol: '#1c4a33', liquid: 0.3, liquidCell: 0.04, liquidScale: 2.3, logo: true, nameSize: 0.4, nameWash: 0.16, nameWashBack: 0.26, grass: '#6f9645', trees: 160, treeNear: 8, treeFar: 30, real: true, treeline: 260, pineShare: 0, leaves: '#4e6b2e', pines: '#3f5a2a', poles: true, poleH: 10 }, // like the Caparica club
  // v2: what stands around the court. side: which side the chair and benches are on (1 = the right of the bird's-eye)
  props: { on: true, side: -1, seed: 11, chair: true, benches: true, benchZ: 3.4, kit: true, bagA: '#1d2a44', trimA: '#e9ebee', bagB: '#2b2d31', trimB: '#b8c43a', people: true, walkers: [
    { side: 1, out: 0.8, dir: 1, at: -10, speed: 1.35, track: 70, h: 1.80, stride: 1.5, skin: '#c99a76', top: '#f2f2ee', bottom: '#27314a', shorts: true, sleeve: false, shoes: '#f4f4f4', hair: '#3a2a1c', bag: '#1d2a44' },
    { side: -1, out: 0.8, dir: -1, at: 1.95, speed: 1.25, track: 90, h: 1.66, stride: 1.38, skin: '#8d5a3b', top: '#7d8791', bottom: '#23252a', shorts: false, sleeve: true, shoes: '#d9d9d9', hair: '#17120e', long: true },
    { side: 1, out: 0.8, dir: -1, at: -14.2, speed: 1.4, track: 80, h: 1.74, stride: 1.46, skin: '#e0b592', top: '#3f6f5a', bottom: '#d8d4c8', shorts: true, sleeve: false, shoes: '#2a2c31', hair: '#6b4a2c', cap: '#f0f0ec' }] },
  home: HOME_DEFAULTS, // Home: the loop lands on the bird's-eye and the court becomes the page (see home.js)
};
const clone = (o) => JSON.parse(JSON.stringify(o));
function merge(d, s) { const o = clone(d); if (s && typeof s === 'object') for (const k of Object.keys(d)) { if (s[k] === undefined) continue; o[k] = d[k] && typeof d[k] === 'object' ? merge(d[k], s[k]) : s[k]; } return o; }
let P = clone(DEFAULTS);
try { const r = await fetch('paint.json', { cache: 'no-store' }); if (r.ok) P = merge(DEFAULTS, await r.json()); } catch {}
// v2: every line at the widest the ITF Rules of Tennis allow (Rule 1): the baselines 10 cm, every other line 5 cm (the centre service
// line and the centre mark are 5 cm by rule). Held here, not in paint.json: that file is also the locked loop's, which keeps its own widths.
const FILE_W = { lineW: P.court.lineW, baseW: P.court.baseW };
Object.assign(P.court, { lineW: 0.05, baseW: 0.10 });
// v2: every racket has a white grip, the far player's too (the locked loop's is black, and paint.json is its file as well)
const FILE_GRIP = P.opp.grip; P.opp.grip = P.racket.grip = '#f4f4f2';
let saveT = null;
// ?paint&home: the home alone, on the still bird's-eye: no loop, no panel, just a refresh (the drop and the cut again)
const HOMEONLY = new URLSearchParams(location.search).has('home');
if (HOMEONLY) document.documentElement.classList.add('homeonly');
function save() {
  if (HOMEONLY) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => fetch('paint.json', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...P, court: { ...P.court, ...FILE_W }, opp: { ...P.opp, grip: FILE_GRIP } }, null, 2) }).then((r) => status(r.ok ? 'saved to paint.json' : 'not saved', !r.ok)).catch(() => status('server off: not saved', true)), 300);
}

// what you had open (kept across reloads)
const UK = 'tennix.v2.ui';
const UI = Object.assign({ sel: 'court', playing: true }, (() => { try { return JSON.parse(localStorage.getItem(UK)) || {}; } catch { return {}; } })());
const keepUI = () => { try { localStorage.setItem(UK, JSON.stringify(UI)); } catch {} };

// ---------- page ----------
const root = el('div', null, document.body); root.id = 'paint';
const stage = el('div', 'stage', root), frame = el('div', 'pframe', stage), canvas = el('canvas', null, frame);
const bar = el('div', 'pbar', root);
// the bar holds only play, the scrubber and Loop; every other control is built off the page (its saved value still applies)
const off = document.createElement('div'), side = el('aside', 'pside', off);
const playBtn = el('button', null, bar, 'Pause'), scrub = el('input', 'pscrub', bar), tRead = el('span', 'pt', bar), copyBtn = el('button', 'pcopy', bar, 'Copy time');
scrub.type = 'range'; scrub.min = 0; scrub.max = 1000; scrub.step = 1;
// the exact moment on screen, to point at: the video's own seconds and its frame at 60 a second; Copy puts both on the clipboard
const FPS = 60, stamp = (v) => v.toFixed(3) + ' s  f' + String(Math.round(v * FPS)).padStart(3, '0');
copyBtn.addEventListener('click', () => { const txt = stamp(s); const done = () => { copyBtn.textContent = 'Copied'; setTimeout(() => { copyBtn.textContent = 'Copy time'; }, 900); }; const old = () => { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch {} ta.remove(); done(); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, old); else old(); });
const loopLab = el('label', 'ploop', bar), loopBox = el('input', null, loopLab); loopBox.type = 'checkbox'; el('span', null, loopLab, 'Loop');
// Loop on: round and round. Off: it plays once and stops on its last frame (the loop only; the home is its own thing)
loopBox.checked = UI.loop !== false;
loopBox.addEventListener('change', () => { UI.loop = loopBox.checked; keepUI(); });
const surfSeg = el('span', 'seg psurf', off), surfBtns = [['grass', 'Grass'], ['clay', 'Clay'], ['fast', 'Fast'], ['cycle', 'Cycle']].map(([v, l]) => { const b = el('button', null, surfSeg, l); b.addEventListener('click', () => { P.view.surface = v; showSurface(); save(); if (UI.sel === 'court') showGroup(); }); return [v, b]; });
const actBtn = el('button', 'pact', off, 'Ball & players'); actBtn.addEventListener('click', () => { P.view.actors = !P.view.actors; showSurface(); save(); });
// watch: the loop's own camera, or one that stays on a player as the loop plays (front three-quarter, his height)
const watchSeg = el('span', 'seg psurf', off), watchBtns = [['loop', 'Loop camera'], ['near', 'Near player'], ['far', 'Far player']].map(([v, l]) => { const b = el('button', null, watchSeg, l); b.addEventListener('click', () => { UI.watch = v; keepUI(); showWatch(); }); return [v, b]; });
UI.watch = 'loop'; // its switch is off the page: always the loop's own camera
function showWatch() { for (const [v, b] of watchBtns) b.classList.toggle('on', (UI.watch || 'loop') === v); }
showWatch();
const homeBtn = el('button', 'pact', off, 'Home'); homeBtn.title = 'The loop lands on the bird’s-eye and the home happens there';
homeBtn.addEventListener('click', () => { P.home.on = !P.home.on; homeBtn.classList.toggle('on', P.home.on); save(); if (P.home.on) replayHome(); if (UI.sel === 'home') showGroup(); });
const refreshBtn = el('button', 'prefresh', HOMEONLY ? bar : off, 'Refresh'); refreshBtn.title = 'The glass falls and the words are cut again'; // ?paint&home: the one control, in the bar
const back = el('a', 'plink', off, 'Wireframe'); back.href = './';
const stat = el('span', 'pstat', off);
function status(t, warn) { stat.textContent = t; stat.classList.toggle('warn', !!warn); }

// ---------- renderer, scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const CURVES = { aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping };
let LOOK = LOOKS[new URLSearchParams(location.search).get('look')] || (C3.NEW ? LOOKS.court : LOOKS.now); // v2: the look, ?look=<name>
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 600);

// sky and sun
const sky = new Sky(); sky.scale.setScalar(4000); scene.add(sky);
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 });
sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.015;
scene.add(sun, sun.target);
// a few soft clouds: one high sheet, fbm wisps, mostly clear sky
function cloudTex(cover) {
  const n = 1024, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), img = g.createImageData(n, n);
  const grid = (sz, seed) => { const a = new Float32Array(sz * sz); let x = seed; for (let i = 0; i < a.length; i++) { x = (x * 16807) % 2147483647; a[i] = x / 2147483647; } return a; };
  const oct = [[8, 1], [16, 0.5], [32, 0.25], [64, 0.125]].map(([sz, w], k) => ({ sz, w, a: grid(sz, 99 + k) }));
  const smp = (o, u, v) => { const x = u * o.sz, y = v * o.sz, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), at = (i, j) => o.a[((j % o.sz + o.sz) % o.sz) * o.sz + ((i % o.sz + o.sz) % o.sz)];
    return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0; for (const o of oct) v += smp(o, x / n, y / n) * o.w; v /= 1.875;
    const a = Math.max(0, Math.min(1, (v - (1 - cover)) / 0.22)), o = (y * n + x) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = a * a * 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
}
const cloudMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, opacity: 0.85 });
const clouds = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), cloudMat); clouds.rotation.x = Math.PI / 2; clouds.position.y = 260; scene.add(clouds);
let cloudCover = -1;
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene(), envSky = new Sky(); envSky.scale.setScalar(4000); envScene.add(envSky);
let envRT = null;
// photographed skies (Poly Haven, CC0). The sun in the photo is turned to where our sun is.
const SKIES = { cloudy: 'assets/sky/kloofendal_48d_partly_cloudy_puresky.hdr', clear: 'assets/sky/kloofendal_43d_clear_puresky.hdr' };
const hdr = {}; // name -> { tex, env, sunAz }
function loadSky(name) {
  if (hdr[name]) return hdr[name].p;
  const o = hdr[name] = {};
  if (C3.NEW && name === 'cloudy') return (o.p = C3.sky().then(({ t, pic, num }) => Object.assign(o, num, { tex: pic, env: pmrem.fromEquirectangular(t).texture }))); // the sky as a picture, its light from a tiny copy
  o.p = new RGBELoader().setDataType(THREE.FloatType).loadAsync(SKIES[name]).then((t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    // where the sun is in the photo: the brightest pixel
    const { data, width: w, height: h } = t.image; let best = -1, bi = 0;
    for (let i = 0; i < w * h; i++) { const v = data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]; if (v > best) { best = v; bi = i; } }
    const u = (bi % w + 0.5) / w, ph = 2 * Math.PI * (u - 0.5);
    o.sunAz = Math.atan2(Math.cos(ph), Math.sin(ph)); // angle from +z toward +x
    // v2: the photo's own sun is taken out of the light the sky gives: that light has no shadows, so it lit the shade too.
    // What it gave the ground (sunE) goes to our sun, which does cast them; the sky you see keeps its sun
    const sky = data.slice(), el = (y) => Math.PI / 2 - (y + 0.5) / h * Math.PI, sy = Math.floor(bi / w), se = el(sy), R1 = rad(1), R2 = rad(1.5);
    const near = [], ring = [0, 0, 0]; let rn = 0; o.sunE = 0;
    for (let y = Math.max(0, sy - 8); y <= Math.min(h - 1, sy + 8); y++) for (let k = 0; k < w; k++) {
      const e = el(y), a = Math.acos(Math.min(1, Math.sin(e) * Math.sin(se) + Math.cos(e) * Math.cos(se) * Math.cos((k - bi % w) / w * 2 * Math.PI))), i = (y * w + k) * 4;
      if (a < R1) near.push([i, e]); else if (a < R2) { rn++; for (let c = 0; c < 3; c++) ring[c] += data[i + c]; }
    }
    for (const [i, e] of near) for (let c = 0; c < 3; c++) { const v = ring[c] / rn; o.sunE += Math.max(0, data[i + c] - v) / 3 * Math.max(0, Math.sin(e)) * Math.cos(e) * (Math.PI / h) * (2 * Math.PI / w); sky[i + c] = Math.min(sky[i + c], v); }
    o.skyE = 0; for (let y = 0; y < h / 2; y++) { let v = 0; for (let k = 0; k < w; k++) { const i = (y * w + k) * 4; v += sky[i] + sky[i + 1] + sky[i + 2]; } o.skyE += v / 3 * Math.sin(el(y)) * Math.cos(el(y)) * (Math.PI / h) * (2 * Math.PI / w); }
    const soft = new THREE.DataTexture(sky, w, h, t.format, t.type); soft.mapping = t.mapping; soft.colorSpace = t.colorSpace; soft.flipY = t.flipY; soft.minFilter = soft.magFilter = THREE.LinearFilter; soft.needsUpdate = true;
    o.tex = t; o.env = pmrem.fromEquirectangular(soft).texture; soft.dispose();
    return o;
  });
  return o.p;
}
let skyToken = 0, skyFall = 0; // skyFall (v2): what the sky, without its sun, puts on the ground
async function applySky(L, dir) {
  const tok = ++skyToken;
  if (L.skyMap === 'drawn' || !SKIES[L.skyMap]) {
    sky.visible = true; scene.background = null;
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, 0.02); scene.environment = envRT.texture;
    cloudMat.visible = L.clouds > 0;
    return;
  }
  const o = await loadSky(L.skyMap); if (tok !== skyToken) return;
  sky.visible = false; cloudMat.visible = false;
  sun.intensity = L.sun + o.sunE * scene.environmentIntensity / Math.max(0.2, Math.sin(rad(L.elev))); skyFall = o.skyE * scene.environmentIntensity;
  scene.background = o.tex; scene.environment = o.env;
  const turn = -(rad(L.azim) - o.sunAz); // turns the photo so its sun sits at our sun's bearing
  scene.backgroundRotation.set(0, turn, 0); scene.environmentRotation.set(0, turn, 0);
}
function applyLight() {
  const L = P.light, dir = new THREE.Vector3().setFromSphericalCoords(1, rad(90 - L.elev), rad(L.azim));
  for (const s of [sky, envSky]) {
    const u = s.material.uniforms;
    u.turbidity.value = L.haze; u.rayleigh.value = 1.2; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
    u.sunPosition.value.copy(dir);
  }
  sun.position.copy(dir).multiplyScalar(60); sun.intensity = L.sun; skyFall = L.sky;
  scene.environmentIntensity = L.sky * LOOK.sky; scene.backgroundIntensity = LOOK.bg;
  renderer.toneMapping = CURVES[LOOK.curve]; renderer.toneMappingExposure = L.exposure * LOOK.exp;
  if (L.clouds !== cloudCover) { cloudCover = L.clouds; if (cloudMat.map) cloudMat.map.dispose(); cloudMat.map = L.clouds > 0 ? cloudTex(L.clouds * 0.5) : null; cloudMat.visible = L.clouds > 0; cloudMat.needsUpdate = true; }
  scene.fog = L.fog > 0 ? new THREE.FogExp2(new THREE.Color('#c8d5e0'), L.fog) : null;
  applySky(L, dir);
  if (typeof club !== 'undefined') club.light({ position: sun.position, target: sun.target, color: sun.color, intensity: L.sun }, new THREE.Color('#9fb6cf'), L.sky * 2.6);
}

// ---------- court ----------
// One fine grain normal map (acrylic with sand), tiled; the court picture on top.
function grainNormal(size = 512, amt = 1) {
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = Math.random();
  for (let pass = 0; pass < 2; pass++) { const c = h.slice(); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += c[((y + dy + size) % size) * size + (x + dx + size) % size]; h[y * size + x] = s / 9; } }
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'), img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (h[y * size + (x + 1) % size] - h[y * size + (x - 1 + size) % size]) * 6 * amt;
    const dy = (h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x]) * 6 * amt;
    const n = new THREE.Vector3(-dx, -dy, 1).normalize(), o = (y * size + x) * 4;
    img.data[o] = (n.x * 0.5 + 0.5) * 255; img.data[o + 1] = (n.y * 0.5 + 0.5) * 255; img.data[o + 2] = (n.z * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
const grain = grainNormal();
const RW = COURT.W / 2 + 3.66, RL = COURT.half + 6.4; // the painted area: court plus run-off
const courtCv = document.createElement('canvas'); courtCv.width = 2048; courtCv.height = 4096;
const courtTex = new THREE.CanvasTexture(courtCv); courtTex.colorSpace = THREE.SRGBColorSpace; courtTex.anisotropy = 16;
// the court's lines, in the court picture: every line snapped to whole pixels with the same pixel width, so all lines
// read as one thickness; the lines sit inside the court they mark (baselines and sidelines are part of the court)
function courtLines(g, M, colour, lw, bw) {
  const { X, Z, sx, sz } = M; M.lines = [];
  const W = COURT.W / 2, L = COURT.half, Ws = COURT.Ws / 2, S = COURT.svc;
  g.fillStyle = colour;
  const pw = (w) => Math.max(1, Math.round(w * sx)) / sx; // width rounded to whole pixels
  const hl = (x1, x2, z, w) => { w = pw(w); const z0 = Math.round(Z(z - w / 2)), h = Math.round(w * sz); g.fillRect(Math.round(X(x1)), z0, Math.round(X(x2)) - Math.round(X(x1)), h); M.lines.push([x1, z - w / 2, x2, z - w / 2, w], [x2, z + w / 2, x1, z + w / 2, w]); }; // across the court
  const vl = (x, z1, z2, w) => { w = pw(w); const x0 = Math.round(X(x - w / 2)), ww = Math.round(w * sx); g.fillRect(x0, Math.round(Z(z1)), ww, Math.round(Z(z2)) - Math.round(Z(z1))); M.lines.push([x - w / 2, z2, x - w / 2, z1, w], [x + w / 2, z1, x + w / 2, z2, w]); };   // along it
  hl(-W, W, -L + bw / 2, bw); hl(-W, W, L - bw / 2, bw);
  vl(-W + lw / 2, -L, L, lw); vl(W - lw / 2, -L, L, lw);
  vl(-Ws + lw / 2, -L, L, lw); vl(Ws - lw / 2, -L, L, lw);
  hl(-Ws, Ws, -S, lw); hl(-Ws, Ws, S, lw);
  vl(0, -S, S, lw);
  vl(0, -L, -L + bw + 0.1, lw); vl(0, L - bw - 0.1, L, lw); // the centre mark: 10 cm into the court from the baseline's inner edge
}
// the three courts as pictures already painted (v2/court/keys.json holds the settings they were painted with): the page
// opens on them; with any other setting the court is painted here, as before
const bakeKey = (k) => JSON.stringify([k === 'fast' ? P.court : Object.fromEntries(Object.entries(P[k]).filter(([q]) => !['blades', 'bladeH', 'bladeW', 'lean', 'rough', 'relief'].includes(q))), P.court.lineW, P.court.baseW]);
const plainCourt = (g, M, out, inn, lines) => { const W = COURT.W / 2, L = COURT.half; g.fillStyle = out; g.fillRect(0, 0, M.Wpx, M.Hpx); g.fillStyle = inn; g.fillRect(M.X(-W), M.Z(-L), 2 * W * M.sx, 2 * L * M.sz); lines(); }; // stands in for the moment before the picture lands
function paintCourt() {
  const c = P.court, g = courtCv.getContext('2d'), sx = courtCv.width / (2 * RW), sz = courtCv.height / (2 * RL);
  const X = (x) => (x + RW) * sx, Z = (z) => (z + RL) * sz;
  g.fillStyle = courtBlue(c.outside); g.fillRect(0, 0, courtCv.width, courtCv.height);
  const W = COURT.W / 2, L = COURT.half, Ws = COURT.Ws / 2, S = COURT.svc;
  g.fillStyle = courtBlue(c.inside); g.fillRect(X(-W), Z(-L), (2 * W) * sx, (2 * L) * sz);
  const M = { X, Z, sx, sz, RW, RL, Wpx: courtCv.width, Hpx: courtCv.height, lines: [] };
  courtMat.roughness = groundMat.roughness = c.rough; courtMat.clearcoat = 0.35 * (c.gloss ?? 0); courtMat.normalScale.setScalar(c.grain * 0.55); courtDetail.value = c.detail;
  if (C3.ready('fast', bakeKey('fast'))) { plainCourt(g, M, courtBlue(c.outside), courtBlue(c.inside), () => courtLines(g, M, c.lines, c.lineW, c.baseW)); courtTex.needsUpdate = true; macroU.value = C3.flat; C3.fast((t) => { if (C3.ready('fast', bakeKey('fast'))) courtMat.map = t; }); return; }
  courtMat.map = courtTex; macroU.value = macroTex;
  coatStrokes(g, M, c.streaks); wearSurface(g, M, COURT, c.wear); agedCoat(g, M, COURT, c.wear / 0.6);
  courtLines(g, M, c.lines, c.lineW, c.baseW);
  const hx = parseInt(courtBlue(c.inside).slice(1), 16), coat = [hx >> 16, (hx >> 8) & 255, hx & 255].join(','); // the coat under the line paint, seen where it chips
  wearMarks(g, M, COURT, c.wear, { cracks: c.cracks, chips: c.chips, coat });
  publicMarks(g, M, COURT, { fade: c.fade, scuffs: c.scuffs, dirt: c.dirt, inside: courtBlue(c.inside) });
  longCracks(g, M, c.cracks); pitsAndRubber(g, M, COURT, c.chips, c.scuffs); soleScratches(g, M, COURT, c.scuffs);
  cornerFast(g, M, c.corners); // and what the elements leave in the corners
  courtTex.needsUpdate = true;
  macroMap(macroCv, M, COURT, c); macroTex.needsUpdate = true;
  courtMat.roughness = groundMat.roughness = c.rough; courtMat.clearcoat = 0.35 * (c.gloss ?? 0);
  courtMat.normalScale.setScalar(c.grain * 0.55); /* v2: acrylic is sand under paint, finer than the scan's rubber */ courtDetail.value = c.detail;
}
const groundGrain = grain.clone(); groundGrain.repeat.set(600, 600); groundGrain.needsUpdate = true;
const groundMat = new THREE.MeshStandardMaterial({ normalMap: groundGrain });
// the lawn round the club, with a hole where the court lies: nothing under the court to flicker through it when the camera is high
const groundGeo = (() => { const sh = new THREE.Shape([[-300, -300], [300, -300], [300, 300], [-300, 300]].map(([x, y]) => new THREE.Vector2(x, y)));
  sh.holes.push(new THREE.Path([[-RW, -RL], [-RW, RL], [RW, RL], [RW, -RL]].map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ShapeGeometry(sh), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 300) / 600, (p.getY(i) + 300) / 600); return g; })();
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.002; ground.receiveShadow = true; scene.add(ground);
const courtGrain = grain.clone(); courtGrain.repeat.set(2 * RW * 2, 2 * RL * 2); courtGrain.needsUpdate = true;
const courtMat = new THREE.MeshPhysicalMaterial({ map: courtTex, normalMap: courtGrain, clearcoat: 0, clearcoatRoughness: 0.38 }); // v2: the acrylic's top coat is a second, smoother layer: at a low angle it mirrors the sky and what stands on the court, from above it barely shows
// scanned grain (Poly Haven 'Rubberized Track', CC0, 2 m a tile, its true size): bumps, shine, and the
// speckle of the sand in the coat, laid over the court colours
const macroCv = document.createElement('canvas'); macroCv.width = 512; macroCv.height = 1024;
const macroTex = new THREE.CanvasTexture(macroCv), macroU = { value: macroTex }; macroTex.colorSpace = THREE.NoColorSpace;
const scanNor = { value: null }; // v2: the scan's bumps, for the clay too
const TILE = 2, courtDetail = { value: 1 }, detailTex = { value: null }, detailRep = new THREE.Vector2(2 * RW / TILE, 2 * RL / TILE);
for (const [src, key] of [['assets/tex/rubberized_track_nor_gl.jpg', 'normalMap'], ['assets/tex/rubberized_track_rough.jpg', 'roughnessMap'], ['assets/tex/rubberized_track_detail.jpg', 'detail']]) {
  new THREE.TextureLoader().load(C3.pack(src), (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.repeat.copy(detailRep);
    if (key === 'detail') { t.colorSpace = THREE.SRGBColorSpace; detailTex.value = t; } else { courtMat[key] = t; if (key === 'normalMap') scanNor.value = t; }
    courtMat.needsUpdate = true; });
}
courtMat.onBeforeCompile = (sh) => {
  sh.uniforms.tMacro = macroU; sh.uniforms.tDetail = detailTex; sh.uniforms.uDetail = courtDetail; sh.uniforms.uDetailRep = { value: detailRep };
  sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    #ifdef USE_MAP
      // the scan's speckle, 1 on average; read twice (second copy turned and scaled) and blended in
      // wandering bands, so its 2 m tile never repeats in a grid
      vec2 du = vMapUv * uDetailRep, du2 = mat2(0.8, -0.6, 0.6, 0.8) * du * 0.71 + vec2(0.37, 0.11);
      float bw = smoothstep(0.3, 0.7, 0.5 + 0.25 * (sin(du.x * 1.7 + sin(du.y * 1.3) * 2.0) + sin(du.y * 2.3 + sin(du.x * 0.9) * 2.0)));
      vec3 dtl = mix(texture2D(tDetail, du).rgb, texture2D(tDetail, du2).rgb, bw) / 0.5;
      vec4 mac = texture2D(tMacro, vMapUv);
      diffuseColor.rgb *= mix(vec3(1.0), dtl, uDetail * (0.7 + 0.9 * mac.b)); // more sand shows where the coat is worn
      diffuseColor.rgb *= mac.r * 2.0; // patches of light and dark, darker by the walls
      float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)); // sun-faded: paler, greyer, chalky
      vec3 chalk = min(mix(diffuseColor.rgb, vec3(lum), 0.55) * 1.22 + vec3(0.02, 0.024, 0.03), vec3(1.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, chalk, mac.b);
    #endif`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    #ifdef USE_MAP
      roughnessFactor = clamp(roughnessFactor * texture2D(tMacro, vMapUv).g * 2.0, 0.04, 1.0); // shinier and duller patches, polished where players run
    #endif`).replace('void main() {', 'uniform sampler2D tDetail, tMacro; uniform float uDetail; uniform vec2 uDetailRep;\nvoid main() {');
};
C3.bakedShade(courtMat);
const court = new THREE.Mesh(new THREE.PlaneGeometry(2 * RW, 2 * RL), courtMat);
court.rotation.x = -Math.PI / 2; court.receiveShadow = true; scene.add(court);

// ---------- clay and grass (see surfaces.js) ----------
const hCv = document.createElement('canvas'); hCv.width = courtCv.width; hCv.height = courtCv.height; // height, shared while painting
const SURF = {}, BLADES = new URLSearchParams(location.search).has('blades');
for (const k of ['clay', 'grass']) {
  const cv = document.createElement('canvas'), ncv = document.createElement('canvas'); cv.width = ncv.width = courtCv.width; cv.height = ncv.height = courtCv.height;
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16;
  const nor = new THREE.CanvasTexture(ncv); nor.anisotropy = 16;
  SURF[k] = { cv, ncv, map, nor, key: '', mat: new THREE.MeshStandardMaterial({ map, normalMap: nor, roughness: 0.9 }) };
}
// v2: the lawn is leaning blades, and how it looks depends on where you stand. A band mown away from you shows the
// blades' lit backs and is lighter; one mown toward you shows into the thatch and is darker; from straight above there
// is little of either. Far off, at eye level, the tips catch the sky and the lawn goes pale; close to, the ground
// between the blades is dark thatch. GU is shared with the blades, so the two agree.
// v2: crushed brick is grit, and paint alone is too smooth for it close to. The grain comes from a scan of a real
// granular floor (the same Poly Haven scan the fast court uses), laid at 0.5 m a tile so its crumbs are brick-dust size:
// its speckle varies the colour grain by grain, its bumps catch the sun. Read twice, turned, so the tile never shows.
const CU = { tDetail: detailTex, tScanNor: scanNor, uScan: { value: 0 }, uRep: { value: new THREE.Vector2(2 * RW / 0.5, 2 * RL / 0.5) } };
SURF.clay.mat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, CU);
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform sampler2D tDetail, tScanNor; uniform float uScan; uniform vec2 uRep;\nvoid main() {')
    .replace('#include <map_fragment>', `#include <map_fragment>
      vec2 cu = vMapUv * uRep, cu2 = mat2(0.8, -0.6, 0.6, 0.8) * cu * 0.63 + vec2(0.37, 0.11);
      float cbw = smoothstep(0.3, 0.7, 0.5 + 0.25 * (sin(cu.x * 1.7 + sin(cu.y * 1.3) * 2.0) + sin(cu.y * 2.3 + sin(cu.x * 0.9) * 2.0)));
      vec2 cDn = vec2(0.0);
      if (uScan > 0.0) { float sp = dot(mix(texture2D(tDetail, cu).rgb, texture2D(tDetail, cu2).rgb, cbw), vec3(0.3333)) / 0.5; diffuseColor.rgb *= mix(1.0, sp, uScan);
        // close to, the court picture is softer than clay is: crushed brick, 2 to 6 mm bits, broken-edged and matte, some
        // darker, some paler than the ground, in drifts. They thin out and go before they'd be smaller than a pixel
        vec2 wm = vMapUv * uRep * 0.5; float px = max(length(dFdx(wm)), length(dFdy(wm)));
        float drift = smoothstep(0.35, 0.75, 0.5 + 0.25 * (sin(wm.x * 5.1 + sin(wm.y * 3.7) * 1.7) + sin(wm.y * 6.3 + sin(wm.x * 4.3) * 1.9)));
        for (int o = 0; o < 2; o++) { float cell = o == 0 ? 0.019 : 0.0085, fade = 1.0 - smoothstep(cell * 0.12, cell * 0.45, px); if (fade <= 0.0) continue;
          vec2 gp = wm / cell; gp += 0.22 * sin(gp.yx * 2.7 + float(o)); vec2 id = floor(gp); vec3 hs = fract(sin(vec3(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9)))) * 43758.5453);
          if (hs.z > 0.03 + 0.20 * drift) continue; float rad = 0.09 + 0.20 * fract(hs.z * 37.0); vec2 q = gp - id - (0.3 + 0.4 * hs.xy);
          float an = atan(q.y, q.x), r = length(q) / (rad * (1.0 + 0.22 * sin(an * 3.0 + hs.x * 6.3) + 0.14 * sin(an * 5.0 + hs.y * 6.3)));
          float on = (1.0 - smoothstep(0.7, 1.15, r)) * fade;
          diffuseColor.rgb *= mix(1.0, 0.80 + 0.45 * hs.y, on * 0.8); cDn += q / rad * 0.28 * on; } }`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uScan > 0.0) { vec2 dn = mix(texture2D(tScanNor, cu).xy, texture2D(tScanNor, cu2).xy, cbw) * 2.0 - 1.0; normal = normalize(normal + mat3(viewMatrix) * vec3(dn.x, 0.0, -dn.y) * 0.75 * uScan + mat3(viewMatrix) * vec3(cDn.x, 0.0, -cDn.y)); }`);
};
const GU = { uBand: { value: null }, uStripe: { value: 0 }, uSheen: { value: 0 }, uThatch: { value: 0 } };
// a mown blade is a stroke 3 to 5 mm wide and a few centimetres long, leaning about the way it was cut. x: on a blade, y: how lit
const LAWN = `
  vec2 lawnBlades(vec2 p) { float on = 0.0, lit = 0.5, top = -1.0;
    for (int k = 0; k < 4; k++) { float fk = float(k), ro = (fk - 1.5) * 0.42; vec2 u = mat2(cos(ro), -sin(ro), sin(ro), cos(ro)) * p + fk * vec2(0.317, 0.173); u /= vec2(0.0095, 0.030); u.y += 0.5 * mod(floor(u.x), 2.0);
      vec2 id = floor(u), f = fract(u) - 0.5; vec3 h = fract(sin(vec3(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9))) + fk * 17.0) * 43758.5453);
      float wv = f.x + (h.x - 0.5) * 0.4 + f.y * (h.y - 0.5) * 0.9, wd = 0.26 * (1.0 - 0.75 * smoothstep(0.1, 0.5, f.y)), s = (1.0 - smoothstep(wd * 0.7, wd * 1.25, abs(wv))) * (1.0 - smoothstep(0.38, 0.5, abs(f.y)));
      if (s * step(0.12, h.z) > 0.0 && h.z > top) { top = h.z; lit = mix(lit, h.z * (0.72 + 0.4 * (f.y + 0.5)), s); on = max(on, s); } }
    return vec2(on, lit); }`;
SURF.grass.mat.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, GU);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform sampler2D uBand; uniform float uStripe; uniform float uSheen; uniform float uThatch;' + LAWN)
    .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 Vw = normalize(cameraPosition - vWp); float gz = 1.0 - Vw.y; vec4 bd = texture2D(uBand, vMapUv); // r: which way the band was mown; g: bare earth
        float grass = 1.0 - bd.g, away = (bd.r * 2.0 - 1.0) * normalize(Vw.xz + 1e-5).y; // +1: the blades lean away from the eye
        diffuseColor.rgb *= 1.0 + uStripe * away * smoothstep(0.15, 0.9, gz) * grass;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.22, 1.16, 0.9) + 0.015, uSheen * gz * gz * gz * (0.65 + 0.35 * away) * grass);
        { // close to: the blades themselves. Lit blades over dark gaps; chalk sits on the blades and the gaps show through it
          float px = max(length(dFdx(vWp.xz)), length(dFdy(vWp.xz))), near = 1.0 - smoothstep(0.0022, 0.011, px);
          if (near > 0.0) { vec2 b2 = lawnBlades(vWp.xz); vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), chalk = smoothstep(0.45, 0.75, mn / max(mx, 1e-3)) * smoothstep(0.30, 0.55, mn);
            vec3 lit = c * (0.74 + 0.82 * b2.y), gap = mix(c * 0.54, vec3(0.085, 0.125, 0.03), chalk * 0.75);
            diffuseColor.rgb = mix(c, mix(gap, lit, b2.x), near * mix(1.0, 0.8, bd.g)); }
          float tuft = smoothstep(0.003, 0.010, px) * (1.0 - smoothstep(0.018, 0.075, px)); // further out, where a blade is less than a pixel: the tufts they stand in, the same shape three times the size
          if (tuft > 0.0) { vec2 b3 = lawnBlades(vWp.xz / 3.1 + 5.3); diffuseColor.rgb *= mix(1.0, mix(0.70, 0.80 + 0.62 * b3.y, b3.x), tuft * mix(1.0, 0.7, bd.g)); } }
        diffuseColor.rgb *= 1.0 - uThatch * (1.0 - smoothstep(1.5, 9.0, distance(cameraPosition, vWp))) * grass; }`);
};
C3.bakedShade(SURF.clay.mat); C3.bakedShade(SURF.grass.mat);
function bakeBands() { // the mowing bands and the bare earth as a small picture the lawn's look reads from
  const S = SURF.grass, W = 256, H = 512, d = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) { const z = (1 - (j + 0.5) / H) * 2 * RL - RL; for (let i = 0; i < W; i++) { const x = (i + 0.5) / W * 2 * RW - RW, q = (j * W + i) * 4;
    d[q] = lawnAt(x, z, P.grass).band ? 255 : 0; d[q + 1] = Math.min(255, 255 * Math.max(S.fields.bare(x, z), 0.6 * S.fields.worn(x, z), S.fields.corner ? S.fields.corner(x, z) : 0)); d[q + 3] = 255; } }
  if (GU.uBand.value) GU.uBand.value.dispose();
  const t = new THREE.DataTexture(d, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; GU.uBand.value = t;
}
function paintSurface(k) {
  const S = SURF[k], o = P[k], key = JSON.stringify(o); S.mat.roughness = o.rough; S.mat.normalScale.setScalar(o.relief * (k === 'grass' ? 0.45 : 1)); // v2: at full strength the lawn's relief lit every pixel its own way and the grass read as static
  if (key === S.key) return; S.key = key;
  const sx = courtCv.width / (2 * RW), sz = courtCv.height / (2 * RL);
  const M = { X: (x) => (x + RW) * sx, Z: (z) => (z + RL) * sz, sx, sz, RW, RL, Wpx: courtCv.width, Hpx: courtCv.height, lines: [] };
  const lines = (g, colour) => courtLines(g, M, colour, P.court.lineW, P.court.baseW);
  const bo = ['blades', 'bladeH', 'bladeW', 'lean'], ko = JSON.stringify(Object.fromEntries(Object.entries(o).filter(([q]) => !bo.includes(q))));
  if (ko !== S.pkey && !BLADES && C3.ready(k, bakeKey(k))) { S.pkey = ko; const g = S.cv.getContext('2d'), n = S.ncv.getContext('2d'); n.fillStyle = '#8080ff'; n.fillRect(0, 0, M.Wpx, M.Hpx);
    plainCourt(g, M, o.base, o.base, () => lines(g, o.lines || '#f2f2ee')); S.map.needsUpdate = S.nor.needsUpdate = true; S.mat.map = S.map; S.mat.normalMap = S.nor;
    C3.surface(k).then(([c, nn, b]) => { if (S.pkey !== ko || !c || !nn) return; S.mat.map = c; S.mat.normalMap = nn; if (b) GU.uBand.value = b; }); return; }
  S.mat.map = S.map; S.mat.normalMap = S.nor;
  if (ko !== S.pkey) { S.pkey = ko; S.fields = (k === 'clay' ? paintClay : paintGrass)(S.cv, S.ncv, M, COURT, o, lines); S.M = M; }
  else return;
  if (k === 'grass') bakeBands();
  S.map.needsUpdate = true; S.nor.needsUpdate = true;
}
// real blades on the grass, net to the back fence, where the camera sees them while the grass is down
// off since 12-23, his call: they hid the painted blades, which look better. ?blades brings them and their sliders back
const blades = makeBlades(scene, GU); let bladeKey = '';
function grassEnd() { return P.view.surface === 'cycle' ? slowWin().ts + P.cycle.toClay : T.range()[1]; }
function buildBlades() {
  const S = SURF.grass; if (!S.fields) return;
  const key = JSON.stringify([P.grass, P.view.surface, P.cycle, P.slowmo, P.loopRate, T.S.camera, T.S.ball, T.S.timing, cam.aspect.toFixed(2)]); if (key === bladeKey && blades.built) return; bladeKey = key;
  const cams = [], [a] = T.range(), e = grassEnd(), t0 = t;
  for (let u = a; u <= e + 1e-6; u += 0.04) { camAt(u); cam.updateMatrixWorld(); cams.push({ t: u, pos: cam.position.clone(), pv: new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse) }); }
  camAt(t0);
  const img = S.cv.getContext('2d').getImageData(0, 0, S.cv.width, S.cv.height).data;
  const n = blades.build({ cams, img, M: S.M, worn: S.fields.worn, bare: S.fields.bare, corner: S.fields.corner, o: P.grass, C: COURT });
  status(n.toLocaleString() + ' blades of grass');
}
// the dissolve: a second court a millimetre above the first, the next surface fading in on it
const court2 = new THREE.Mesh(court.geometry, courtMat); court2.rotation.x = -Math.PI / 2; court2.position.y = 0.001; court2.receiveShadow = true; court2.visible = false; scene.add(court2);
const surfMat = (k) => (k === 'fast' ? courtMat : SURF[k].mat);
function surfaceAt(t) { // [the surface down, the one fading in over it, how far]
  const k = P.view.surface; if (k !== 'cycle') return [k, null, 0];
  const c = P.cycle, t1 = slowWin().ts - c.clayLen + c.toClay, t2 = bounceInfo().t + (c.atContact ? 0 : c.toFast), fl = (c.atContact ? c.contactLen : settleTime()) * P.loopRate; // at contact: the court turns fast the moment the ball leaves the clay, and the splat lands on it // the clay is down by the time the camera closes on the ball; clay to fast takes as long as the clay takes to settle
  const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / Math.max(1e-6, b - a))); return u * u * (3 - 2 * u); };
  if (t < t1) return ['grass', null, 0];
  if (t < t1 + c.clayLen) return ['grass', 'clay', sm(t1, t1 + c.clayLen, t)];
  if (t < t2) return ['clay', null, 0];
  if (t < t2 + fl) return ['clay', 'fast', sm(t2, t2 + fl, t)];
  return ['fast', null, 0];
}
let surfNow = ['fast', null, 0]; let endSurf = null;
function placeSurface(t) {
  let [a, b, w] = surfNow = surfaceAt(t);
  if (endSurf) { const u = Math.min(1, (performance.now() - endSurf.t0) / 600), k = u * u * (3 - 2 * u); [a, b, w] = surfNow = u >= 1 || endSurf.a === endSurf.b ? [endSurf.b, null, 0] : [endSurf.a, endSurf.b, k]; } // the page around the loop swaps the court once the picture is still (the landing's surface control): the new one dissolves in over 0.6 s
  const see = (m, tr) => { if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } };
  court.material = surfMat(a); see(court.material, false); court.material.opacity = 1; court.material.depthWrite = true; // the court down is solid, so whatever sits on it draws over it
  court2.visible = !!b && w > 0;
  if (court2.visible) { court2.material = surfMat(b); see(court2.material, true); court2.material.opacity = w; court2.material.depthWrite = false; }
}
// v2: the court is a big sunlit sheet, and it lights whatever stands on it from below: the shaded side of a windscreen,
// under a chin, the legs. Its colour is the colour of the court that is down; its strength is what falls on the court.
const upLight = new THREE.HemisphereLight(0x000000, 0x000000, 0), upC = new THREE.Color(); scene.add(upLight);
function upLightNow() {
  const col = (k, out) => k === 'grass' ? out.set(P.grass.base) : k === 'clay' ? out.set(P.clay.base) : out.set(courtBlue(P.court.inside)).lerp(upC.set(courtBlue(P.court.outside)), 0.5);
  const [a, b, w] = surfNow, L = P.light; col(a, upLight.groundColor); if (b && w > 0) { const c2 = col(b, new THREE.Color()); upLight.groundColor.lerp(c2, w); }
  upLight.intensity = (L.bounce ?? 0) * (sun.intensity * Math.sin(rad(L.elev)) + skyFall);
}
const grassShare = () => (surfNow[0] === 'grass' ? 1 - (surfNow[1] ? surfNow[2] : 0) : surfNow[1] === 'grass' ? surfNow[2] : 0);
const clayShare = () => (surfNow[0] === 'clay' ? 1 - (surfNow[1] ? surfNow[2] : 0) : surfNow[1] === 'clay' ? surfNow[2] : 0);
const clayShareAt = (t) => { const [a, b, w] = surfaceAt(t); return a === 'clay' ? 1 - (b ? w : 0) : b === 'clay' ? w : 0; }; // the clay thrown at the bounce stays clay, whatever the court turns into
function showSurface() {
  const k = P.view.surface;
  for (const q of k === 'cycle' ? ['grass', 'clay'] : k === 'fast' ? [] : [k]) paintSurface(q);
  for (const [v, b] of surfBtns) b.classList.toggle('on', v === k);
  actBtn.classList.toggle('on', P.view.actors);
}

// the clay keeps the bounce: a mark where the ball landed, and a little puff of clay dust as it hits
function drawMark(cv, dark, rim) { // pressed flat and darker where the ball sat; the surface scraped forward, a thin paler rim
  const g = cv.getContext('2d'), rr = rng0(55); g.clearRect(0, 0, cv.width, cv.height);
  const blob = (x, y, rx, ry, a, c) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(0.75, `rgba(${c},${a * 0.7})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, 7); g.fill(); g.restore(); };
  blob(124, 64, 88, 38, 0.7, dark[0]); blob(118, 64, 72, 30, 0.6, dark[1]); blob(112, 64, 46, 20, 0.45, dark[2]); // darkest where it hit first
  for (let i = 0; i < 70; i++) { const a = rr() * 6.283, d = 0.9 + rr() * 0.2, fw = Math.cos(a) > 0 ? 1.15 : 1; blob(124 + Math.cos(a) * 88 * d * fw, 64 + Math.sin(a) * 38 * d, 3 + rr() * 5, 2 + rr() * 3, 0.45, rim); } // pushed to the rim, most at the front
}
const markCv = document.createElement('canvas'); markCv.width = 256; markCv.height = 128;
drawMark(markCv, ['128,54,32', '104,42,26', '88,34,22'], '222,142,104'); // the clay: the damp clay under the dry top
function rng0(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const markTex = new THREE.CanvasTexture(markCv); markTex.colorSpace = THREE.SRGBColorSpace;
const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.07), new THREE.MeshStandardMaterial({ map: markTex, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4 }));
mark.rotation.x = -Math.PI / 2; mark.visible = false; mark.renderOrder = 2; scene.add(mark);
// on the fast court the ball leaves the same mark it left on the clay
const fmCv = document.createElement('canvas'); fmCv.width = 256; fmCv.height = 128; let fmKey = '';
const fmTex = new THREE.CanvasTexture(fmCv); fmTex.colorSpace = THREE.SRGBColorSpace;
function fastMarkTex() { // the same mark in the court's own blue: darker where pressed (as the clay's is to the clay), a paler rim
  if (fmKey === P.court.inside) return; fmKey = P.court.inside;
  const h = P.court.inside.replace('#', ''), c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), rgb = (k, w = 0) => c.map((v) => Math.round(255 * Math.min(1, v * k + w))).join(',');
  drawMark(fmCv, [rgb(0.68), rgb(0.55), rgb(0.47)], rgb(0.75, 0.3)); fmTex.needsUpdate = true;
}
const fastMark = new THREE.Mesh(mark.geometry, new THREE.MeshStandardMaterial({ map: fmTex, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4 }));
fastMark.visible = false; fastMark.renderOrder = 2; scene.add(fastMark);
const PUFF = 420, puffPos = new Float32Array(PUFF * 3), puffA = new Float32Array(PUFF), puffS = new Float32Array(PUFF), puffSeed = [];
{ const r = rng0(77); for (let i = 0; i < PUFF; i++) { const a = r() * 6.283, fwdish = r() < 0.55; puffSeed.push({ a, fwd: fwdish, sp: 0.3 + r() * 1.1, up: 0.04 + r() ** 1.5 * 0.35, sz: 0.012 + r() * 0.035, life: 0.6 + r() * 1.2, del: r() * 0.05 }); } }
const puffGeo = new THREE.BufferGeometry(); puffGeo.setAttribute('position', new THREE.BufferAttribute(puffPos, 3)); puffGeo.setAttribute('a', new THREE.BufferAttribute(puffA, 1)); puffGeo.setAttribute('s', new THREE.BufferAttribute(puffS, 1));
const puffMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { col: { value: new THREE.Color('#e3a582') }, vh: { value: 1000 } },
  vertexShader: 'attribute float a; attribute float s; varying float vA; uniform float vh; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = a; gl_PointSize = s * projectionMatrix[1][1] * vh * 0.5 / -mv.z; gl_Position = projectionMatrix * mv; }',
  fragmentShader: `uniform vec3 col; varying float vA;
    void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(col, vA * 1.6 * pow(1.0 - d, 1.8)); // soft all the way to the edge, no discs
    #include <colorspace_fragment>
    }` });
const puff = new THREE.Points(puffGeo, puffMat); puff.frustumCulled = false; puff.visible = false; puff.renderOrder = 3; scene.add(puff);
// and the loose clay it throws: grains flung out in low arcs, mostly ahead of the ball, that land and stay
const GR = 700, grPos = new Float32Array(GR * 3), grA = new Float32Array(GR), grS = new Float32Array(GR), grC = new Float32Array(GR * 3), grSeed = [];
{ const r = rng0(91); for (let i = 0; i < GR; i++) { const fw = r() < 0.75, a = fw ? (r() - 0.5) * 1.8 : r() * 6.283, sp = fw ? 1.2 + r() * 3.8 : 0.4 + r() * 1.6;
    grSeed.push({ a, fw, sp, up: 0.6 + r() ** 1.5 * 2.6, sz: 0.008 + r() ** 2 * 0.02, del: r() * 0.02, lum: 0.8 + r() * 0.5 }); } }
const grGeo = new THREE.BufferGeometry(); grGeo.setAttribute('position', new THREE.BufferAttribute(grPos, 3)); grGeo.setAttribute('a', new THREE.BufferAttribute(grA, 1)); grGeo.setAttribute('s', new THREE.BufferAttribute(grS, 1)); grGeo.setAttribute('c', new THREE.BufferAttribute(grC, 3));
const grMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { vh: { value: 1000 } },
  vertexShader: 'attribute float a; attribute float s; attribute vec3 c; varying float vA; varying vec3 vC; uniform float vh; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = a; vC = c; gl_PointSize = max(1.5, s * projectionMatrix[1][1] * vh * 0.5 / -mv.z); gl_Position = projectionMatrix * mv; }',
  fragmentShader: `varying float vA; varying vec3 vC;
    void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vC * (1.0 - 0.35 * (q.y + 0.5)), vA * smoothstep(1.0, 0.6, d));
    #include <colorspace_fragment>
    }` });
const grains = new THREE.Points(grGeo, grMat); grains.frustumCulled = false; grains.visible = false; grains.renderOrder = 3; scene.add(grains);
let bounce = null; // { t, p, d }: when and where the ball lands, and which way it was going
// the photo's glass, falling, pushes air: grains it blows keep where they were blown (an offset on top of the splat)
const grOff = new Float32Array(GR * 3), grVel = new Float32Array(GR * 3); let grMoving = false;
function blowClay(x, z, range, s) {
  if (!grains.visible) return;
  for (let i = 0; i < GR; i++) { const dx = grPos[i * 3] - x, dz = grPos[i * 3 + 2] - z, d = Math.hypot(dx, dz); if (d > range || d < 1e-4) continue;
    const f = s * Math.pow(1 - d / range, 1.5) * (0.6 + 0.8 * Math.random()); grVel[i * 3] += dx / d * f; grVel[i * 3 + 2] += dz / d * f; grVel[i * 3 + 1] += f * 0.35 * Math.random(); }
  grMoving = true;
}
function stepClay(dt) {
  if (!grMoving) return; let any = false;
  for (let i = 0; i < GR; i++) { const o = i * 3; if (!grVel[o] && !grVel[o + 1] && !grVel[o + 2] && !grOff[o + 1]) continue; any = true;
    grVel[o + 1] -= 9.8 * dt; grOff[o] += grVel[o] * dt; grOff[o + 1] += grVel[o + 1] * dt; grOff[o + 2] += grVel[o + 2] * dt;
    if (grOff[o + 1] <= 0) { grOff[o + 1] = 0; grVel[o + 1] = 0; const fr = Math.exp(-dt * 7); grVel[o] *= fr; grVel[o + 2] *= fr; if (Math.hypot(grVel[o], grVel[o + 2]) < 0.01) grVel[o] = grVel[o + 2] = 0; } }
  grMoving = any;
}
function settleTime() { // seconds on screen from the bounce until the last grain has landed and the last of the dust has gone
  let m = 0; for (const q of grSeed) m = Math.max(m, q.del + 2 * q.up * Math.sqrt(Math.max(0.01, P.clay.grains)) / 9.8);
  if (P.clay.puff > 0) for (const q of puffSeed) m = Math.max(m, q.del + q.life); return m;
}
function fastDone() { const c = P.cycle, b = bounceInfo().t; if (P.view.surface !== 'cycle') return -1e9; return c.atContact ? b + Math.max(c.contactLen, settleTime()) * P.loopRate : b + c.toFast + settleTime() * P.loopRate; } // loop time the fast court is fully down (and, at contact, the last grain has landed on it)
function bounceInfo() {
  if (bounce && bounce.key === JSON.stringify(T.S.ball)) return bounce;
  const v = new THREE.Vector3(); let best = { y: 1e9, t: 0 };
  for (let tt = 1.5; tt <= 4; tt += 0.002) { T.ballAt(tt, v); if (v.y < best.y) best = { y: v.y, t: tt }; }
  const p = T.ballAt(best.t, new THREE.Vector3()), d = T.ballAt(best.t + 0.01, new THREE.Vector3()).sub(T.ballAt(best.t - 0.01, new THREE.Vector3())).setY(0).normalize();
  return (bounce = { key: JSON.stringify(T.S.ball), t: best.t, p: p.setY(0), d });
}
function clayBounce(t) {
  const b = bounceInfo(), share = P.view.surface === 'cycle' && P.cycle.atContact ? clayShareAt(b.t) : clayShare(), on = share > 0, age = (t - b.t) / P.loopRate; // the splat runs on the 1x clock, seconds on screen, not loop time
  const ms = clayShare(); // the mark is pressed into the clay court, so it goes with it
  mark.visible = ms > 0 && P.clay.mark > 0 && age >= 0;
  if (mark.visible) { mark.position.set(b.p.x + b.d.x * 0.02, 0.0025, b.p.z + b.d.z * 0.02); mark.rotation.set(-Math.PI / 2, 0, Math.atan2(-b.d.z, b.d.x)); mark.material.opacity = Math.min(1, P.clay.mark) * ms; }
  const fs = Math.max(0, 1 - clayShare() - grassShare()); // and the same mark, on the fast court
  fastMark.visible = fs > 0 && P.court.ballMark > 0 && age >= 0;
  if (fastMark.visible) { fastMarkTex(); fastMark.position.set(b.p.x + b.d.x * 0.02, 0.0025, b.p.z + b.d.z * 0.02); fastMark.rotation.set(-Math.PI / 2, 0, Math.atan2(-b.d.z, b.d.x)); fastMark.material.opacity = Math.min(1, P.court.ballMark) * fs; }
  const side = new THREE.Vector3(-b.d.z, 0, b.d.x);
  grains.visible = on && P.clay.grains > 0 && age >= 0;
  if (grains.visible) {
    const base = new THREE.Color(P.clay.base);
    for (let i = 0; i < GR; i++) { const q = grSeed[i], u = Math.max(0, age - q.del), sp = q.sp * Math.sqrt(P.clay.grains), up = q.up * Math.sqrt(P.clay.grains);
      const dx = q.fw ? b.d.x * Math.cos(q.a) + side.x * Math.sin(q.a) : Math.cos(q.a), dz = q.fw ? b.d.z * Math.cos(q.a) + side.z * Math.sin(q.a) : Math.sin(q.a);
      const tl = 2 * up / 9.8, tt = Math.min(u, tl), skid = Math.max(0, u - tl), go = sp * tt + sp * 0.25 * (1 - Math.exp(-skid * 12)) / 12 * 12 * 0.1; // up and over, lands, skids a touch and stops
      grPos[i * 3] = b.p.x + dx * go + grOff[i * 3]; grPos[i * 3 + 1] = 0.002 + Math.max(0, up * tt - 4.9 * tt * tt) + grOff[i * 3 + 1]; grPos[i * 3 + 2] = b.p.z + dz * go + grOff[i * 3 + 2];
      grA[i] = (i < GR * Math.min(1, P.clay.grains) ? 1 : 0) * share; grS[i] = q.sz;
      grC[i * 3] = base.r * q.lum; grC[i * 3 + 1] = base.g * q.lum * 0.97; grC[i * 3 + 2] = base.b * q.lum * 0.97; } // the loose top dressing: the court's own colour, some grains lighter, some darker
    grGeo.attributes.position.needsUpdate = grGeo.attributes.a.needsUpdate = grGeo.attributes.s.needsUpdate = grGeo.attributes.c.needsUpdate = true;
    grMat.uniforms.vh.value = renderer.domElement.height;
  }
  puff.visible = on && P.clay.puff > 0 && age >= 0 && age < 2.2;
  if (!puff.visible) return;
  for (let i = 0; i < PUFF; i++) { const q = puffSeed[i], u = Math.max(0, age - q.del), k = u / q.life;
    // thrown out low and mostly forward, with the ball; slows in the air, drifts up a touch, thins out
    const dir = q.fwd ? b.d.clone().multiplyScalar(0.8).addScaledVector(side, Math.sin(q.a) * 0.6) : new THREE.Vector3(Math.cos(q.a), 0, Math.sin(q.a));
    const go = q.sp * (1 - Math.exp(-u * 3)) / 3 * P.clay.puff;
    puffPos[i * 3] = b.p.x + dir.x * go; puffPos[i * 3 + 1] = 0.005 + q.up * (1 - Math.exp(-u * 2.5)) * P.clay.puff + 0.03 * u; puffPos[i * 3 + 2] = b.p.z + dir.z * go;
    puffA[i] = k >= 1 ? 0 : Math.min(1, u / 0.03) * (1 - k) ** 1.5 * 0.45 * share; puffS[i] = q.sz * (1 + k * 3) * Math.sqrt(P.clay.puff); } // thinning as it spreads
  puffGeo.attributes.position.needsUpdate = puffGeo.attributes.a.needsUpdate = puffGeo.attributes.s.needsUpdate = true;
  puffMat.uniforms.vh.value = renderer.domElement.height;
}

const club = new Club(scene, ground);
const props = new Props(scene);
const home = new Home(renderer, scene, cam, COURT, P, { blowClay }); window.__home = home; // for checks from the console
P.home.on = HOMEONLY; // the home content lives on ?paint&home only; ?paint is the camera loop alone
homeBtn.classList.toggle('on', P.home.on);
let homeLanded = false, homeClock = 0;
function replayHome() { s = 0; t = T.range()[0]; holdLeft = 0; homeLanded = false; homeClock = 0; grOff.fill(0); grVel.fill(0); home.reset(); setPlaying(true); } // from the top of the loop
refreshBtn.addEventListener('click', () => dropAgain());
// ?paint&home: a stepper for the photo's lean toward you when pulled (kept across reloads)
if (HOMEONLY) {
  const KEY = 'tennix.photoTilt', st = el('span', 'pstep', bar); el('span', 'plab', st, 'Photo tilt');
  const dn = el('button', null, st, '\u2212'), val = el('span', 'pval', st), up = el('button', null, st, '+');
  try { const v = localStorage.getItem(KEY); if (v != null) P.home.photoTilt = +v; } catch (e) {}
  const show = () => { const sl = home.secs[0].slabs[0]; const v = P.home.photoTilt ?? (sl.slot ? Math.round(home.photoFull(sl)) : 0); val.textContent = v + '\u00b0'; return v; };
  const step = (dv) => { P.home.photoTilt = Math.max(-30, Math.min(90, show() + dv)); try { localStorage.setItem(KEY, P.home.photoTilt); } catch (e) {} show(); };
  dn.addEventListener('click', () => step(-1)); up.addEventListener('click', () => step(1));
  setTimeout(show, 500);
}
function dropAgain() { grOff.fill(0); grVel.fill(0); home.reset(); if (homeLanded) { homeClock = 0; home.land(); } }
let homeKey = '', homeT = null; // the cut is redrawn when its words or room change
function homeLayout() { const H = P.home, k = JSON.stringify([H.top, H.bottom, H.side, H.size, H.photo, H.name, H.bold, H.body, H.stampAt, H.nameStep, H.titleStep, H.bodyStep, H.pad, H.shrink, H.spill, H.vcut, H.boxType, H.jitter, H.cracks, P.court.lineW, P.court.baseW]);
  if (k === homeKey) return; const first = !homeKey; homeKey = k; if (first) return; clearTimeout(homeT); homeT = setTimeout(() => home.rebuild(), 250); }
canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); home.pointer({ x: (e.clientX - r.left) / r.width * 2 - 1, y: -((e.clientY - r.top) / r.height * 2 - 1) }); });
canvas.addEventListener('pointerleave', () => home.pointer(null));
window.__paint = { scene, cam, renderer, sun, courtCv, SURF, GU, bakeKey, get ballCvs() { return { cv: { col: skinCv, bump: bumpCv, rough: roughCv, sheen: sheenCv, disp: dispCv, fur: furCv }, geo: fibres.geometry, flip: logoFlip }; }, home, get player() { return player; }, get opp() { return opp; }, get racket() { return racketGroup; }, get ball() { return ball; }, get P() { return P; }, get racketL() { return racketL; }, get mh() { return mh; }, get mhState() { return mhState; }, get walkDone() { return walkDone; }, get endCam() { return endCam; }, set endCam(v) { endCam = v && (v.zoom || v.tilt || v.move) ? { zoom: +v.zoom || 0, tilt: +v.tilt || 0, move: +v.move || 0 } : null; endA = clockOf(bounceInfo().t); endB = clock().S1; } };

// ---------- net ----------
function cellTex(px = 64, line = 5) { // one square of the net mesh, as alpha
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, px, px); g.fillStyle = '#fff';
  g.fillRect(0, 0, px, line); g.fillRect(0, 0, line, px);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const netGroup = new THREE.Group(); scene.add(netGroup);
const netMeshMat = new THREE.MeshStandardMaterial({ alphaMap: cellTex(64, P.net.strand), transparent: false, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.9 });
const tapeMat = new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide, map: tapeTex() });
// v2: the headband is a strip of vinyl folded over the cable and stitched along its hems: a weave, and two rows of stitches
function tapeTex() { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 2) for (let x = 0; x < 256; x += 2) { g.fillStyle = `rgba(0,0,0,${((x + y) % 4 ? 0.02 : 0.05) + Math.random() * 0.03})`; g.fillRect(x, y, 2, 2); }
  for (const y of [9, 15, 113, 119]) for (let x = 0; x < 256; x += 8) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x, y, 5, 1.5); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 16; return t; }
// the net as cord: a sheet of rows that can hang out of the flat, and the headband as a fold with some body
function sheet(x0, x1, yLo, yHi, nx, ny, uvScale, zAt) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, top = netTop(x), a = yLo(x, top), b = yHi(x, top);
    for (let j = 0; j <= ny; j++) { const v = j / ny, y = a + (b - a) * v; pos.push(x, y, zAt(x, v)); uv.push((x - x0) / uvScale, y / uvScale); } }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const k = i * (ny + 1) + j, m = k + ny + 1; idx.push(k, k + 1, m, k + 1, m + 1, m); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function band(x0, x1, nx) { // [z, y under the top]: down one face, over the cable, down the other
  const prof = [[-0.0065, -0.065], [-0.0075, -0.02], [-0.0052, 0.001], [0, 0.005], [0.0052, 0.001], [0.0075, -0.02], [0.0065, -0.065]], pos = [], uv = [], idx = [], n = prof.length;
  for (let i = 0; i <= nx; i++) { const x = x0 + (x1 - x0) * i / nx, top = netTop(x); prof.forEach(([z, y], j) => { pos.push(x, top + y, z); uv.push(x / 0.4, j / (n - 1)); }); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < n - 1; j++) { const k = i * n + j, m = k + n; idx.push(k, k + 1, m, k + 1, m + 1, m); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const postMat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.3 });
function strip(x0, x1, yLo, yHi, n, uvScale) { // a sheet that hangs from the sagging top
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, top = netTop(x), a = yLo(x, top), b = yHi(x, top);
    pos.push(x, a, 0, x, b, 0);
    uv.push(uvScale ? (x - x0) / uvScale : i / n, uvScale ? a / uvScale : 0, uvScale ? (x - x0) / uvScale : i / n, uvScale ? b / uvScale : 1);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// on the singles sticks the net sits at full height: flat from each post to its stick, then the dip to the strap
// (paint view only: the wireframe tool and the ball keep state.js's net)
function netTop(x) { const sx = COURT.Ws / 2 + 0.914, u = Math.min(1, Math.abs(x) / sx); return COURT.netCenter + (COURT.netPost - COURT.netCenter) * u * u; }
function buildNet() {
  if (netMeshMat.userData.strand !== P.net.strand) { netMeshMat.alphaMap?.dispose(); netMeshMat.alphaMap = cellTex(64, P.net.strand); netMeshMat.userData.strand = P.net.strand; netMeshMat.needsUpdate = true; }
  netGroup.clear();
  const Pp = COURT.post, n = P.net;
  const dr = n.droop ?? 0, pin = (x) => Math.min(1, Math.abs(x) / 0.5) * (1 - Math.pow(Math.abs(x) / Pp, 8)); // held flat at the strap and at the posts
  // the cord bellies a couple of centimetres between the cable and the ground, and its foot is loose: it lifts and dips along the court
  const belly = (x, v) => dr * pin(x) * (0.022 * Math.sin(Math.PI * v) * (0.55 + 0.45 * Math.sin(x * 0.9 + 0.7)) + 0.014 * (1 - v) * (1 - v) * Math.sin(x * 1.7 + 2) + 0.004 * Math.sin(x * 3.1 + v * 4));
  const mesh = new THREE.Mesh(sheet(-Pp, Pp, (x) => 0.03 - dr * 0.022 * (0.5 + 0.5 * Math.sin(x * 2.3)), (x, top) => top - 0.05, 160, 10, n.cell, belly), netMeshMat); mesh.castShadow = true;
  const tape = new THREE.Mesh(dr > 0 ? band(-Pp, Pp, 160) : strip(-Pp, Pp, (x, top) => top - 0.065, (x, top) => top + 0.004, 128), tapeMat); tape.castShadow = true;
  const strap = new THREE.Mesh(new THREE.PlaneGeometry(0.05, COURT.netCenter), tapeMat); strap.position.set(0, COURT.netCenter / 2, 0.002); strap.castShadow = true;
  netGroup.add(mesh, tape, strap);
  for (const x of [-Pp, Pp]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, COURT.netPost + 0.04, 24), postMat);
    post.position.set(x + Math.sign(x) * 0.04, (COURT.netPost + 0.04) / 2, 0); post.castShadow = true; netGroup.add(post);
  }
  for (const sd of [-1, 1]) { // the singles sticks: thin square rods under the net, 0.914 m outside the singles lines, up to the top of the tape
    const x = sd * (COURT.Ws / 2 + 0.914), h = COURT.netPost + 0.004, st = new THREE.Mesh(new THREE.BoxGeometry(0.025, h, 0.025), postMat);
    st.position.set(x, h / 2, 0); st.castShadow = true; netGroup.add(st);
  }
  netMeshMat.color.set(n.mesh); tapeMat.color.set(n.tape); postMat.color.set(n.posts);
}

// ---------- ball ----------
const mk = (srgb) => { const c = document.createElement('canvas'), t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [c, t]; };
const [skinCv, skinTex] = mk(true), [bumpCv, bumpTex] = mk(false), [roughCv, roughTex] = mk(false), [sheenCv, sheenTex] = mk(true), [dispCv, dispTex] = mk(false), [furCv, furTex] = mk(false);
// the core: felt surface with the seam pressed in (displaced, so the groove shows on the outline too)
const ballMat = new THREE.MeshPhysicalMaterial({ map: skinTex, bumpMap: bumpTex, roughnessMap: roughTex, roughness: 1, sheen: 1, sheenColorMap: sheenTex, sheenRoughness: 0.55, displacementMap: dispTex });
const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 192), ballMat); ball.castShadow = true; scene.add(ball);
// v2: court dust in the felt (the fur map's green says where it sits), as much as the court under it is clay
const soilU = { uSoilMap: { value: furTex }, uSoilCol: { value: new THREE.Color('#d08a63') }, uSoil: { value: 0 } };
ballMat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, soilU);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uSoilMap; uniform vec3 uSoilCol; uniform float uSoil;')
    .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, uSoilCol, texture2D(uSoilMap, vMapUv).g * uSoil);'); };
// v2: the ball flattens against what it hits. It is placed by hand: where it is, its spin, and a squeeze along one line
ball.matrixAutoUpdate = false;
const sqA = new THREE.Matrix4(), sqB = new THREE.Matrix4(), sqOne = new THREE.Vector3(1, 1, 1), sqC = new THREE.Vector3();
function setBall(k = 0, n = null) { // k: how far it is flattened (0..1 of its width) along n; the flat side stays where it touched
  sqC.copy(ball.position); if (k > 0) sqC.addScaledVector(n, -R * k);
  ball.matrix.compose(sqC, ball.quaternion, sqOne);
  if (k > 0) { const a = 1 - k, p = 1 + 0.35 * k, e = sqB.elements; // narrower along n, a little wider across it
    sqB.set(p + (a - p) * n.x * n.x, (a - p) * n.x * n.y, (a - p) * n.x * n.z, 0, (a - p) * n.y * n.x, p + (a - p) * n.y * n.y, (a - p) * n.y * n.z, 0, (a - p) * n.z * n.x, (a - p) * n.z * n.y, p + (a - p) * n.z * n.z, 0, 0, 0, 0, 1);
    sqA.makeRotationFromQuaternion(ball.quaternion); sqB.multiply(sqA); sqB.setPosition(sqC); ball.matrix.copy(sqB); }
  ball.matrixWorldNeedsUpdate = true;
}
const sqN = new THREE.Vector3(), sqP = new THREE.Vector3(), sqQ = new THREE.Vector3(), sqUp = new THREE.Vector3(0, 1, 0);
function squashBall(t, s) { // on the strings and on the court the ball is flat for about 5 ms: less than a frame, so the frame nearest shows it (12 ms of screen time either side)
  const rate = Math.max(1e-4, (clockAt(s + 0.002).t - clockAt(s).t) / 0.002), win = 0.012 * rate, K = P.ball.squash ?? 0;
  const wh = 1 - Math.abs(t) / win, b = bounceInfo(), wb = 1 - Math.abs(t - b.t) / win;
  if (K > 0 && wh > 0) { T.ballAt(0.02, sqP); T.ballAt(0, sqQ); sqN.copy(sqP).sub(sqQ).normalize(); setBall(K * wh, sqN); } // off the strings, along the way it leaves
  else if (K > 0 && wb > 0) { T.ballAt(b.t - 0.01, sqP); T.ballAt(b.t, sqQ); setBall(K * Math.min(1, Math.max(0, (sqP.y - sqQ.y) / 0.01) / 30) * wb, sqUp); } // on the court: by how hard it comes down (the strings' 30 m/s gives the full amount)
  else setBall();
}
// v2: the ball's own shadow on the court. The court's shadow map has 1.2 cm texels, and a 6.7 cm ball never showed in it:
// it hung over the court. Worked out per pixel instead: how much of the sun's disc the ball hides from that point (sharp
// under a low ball, wide and faint under a high one: the disc is 0.53 degrees across), and how much of the sky above it.
const shadeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  uniforms: { uC: { value: new THREE.Vector3() }, uL: { value: new THREE.Vector3(0, 1, 0) }, uR: { value: R }, uSun: { value: 0.22 } },
  vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 uC; uniform vec3 uL; uniform float uR; uniform float uSun; varying vec3 vW;
    void main() {
      vec3 d = uC - vW; float along = dot(d, uL), rho = length(d - uL * along), w = max(along, 0.0) * 0.00465 + 0.0012;
      float cov = min(1.0, uR * uR / (w * w)) * (1.0 - smoothstep(abs(uR - w), uR + w, rho)) * step(0.0, along);
      float D = length(d), sky = clamp(uR * uR * max(d.y, 0.0) / (D * D * D), 0.0, 1.0);
      gl_FragColor = vec4(0.0, 0.0, 0.0, uSun * cov + (1.0 - uSun) * sky);
    }` });
const ballShade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadeMat); ballShade.rotation.x = -Math.PI / 2; ballShade.renderOrder = 2; ballShade.frustumCulled = false; ballShade.visible = false; scene.add(ballShade);
function shadeBall() {
  const L = shadeMat.uniforms.uL.value.copy(sun.position).sub(sun.target.position).normalize(), c = ball.getWorldPosition(shadeMat.uniforms.uC.value);
  ballShade.visible = ball.visible && L.y > 0.05 && c.y < 12; if (!ballShade.visible) return;
  const along = c.y / L.y, size = 2 * (R / L.y + along * 0.00465 + 6 * R);
  ballShade.position.set(c.x - L.x * along, 0.004, c.z - L.z * along); ballShade.scale.set(size, size, 1);
  shadeMat.uniforms.uSun.value = P.ball.shade ?? 0.22;
}
// the nap: real fibres standing off the core (see fibres.js)
const fibreMat = fibreMaterial(), fibres = new THREE.LineSegments(new THREE.BufferGeometry(), fibreMat); fibres.frustumCulled = false; ball.add(fibres);
const fibreAt = new THREE.Vector3();
fibres.onBeforeRender = (rr, sc, camNow) => {
  { const d = camNow.position.distanceTo(ball.getWorldPosition(fibreAt)), px = camNow.isPerspectiveCamera ? R / (d * Math.tan(camNow.fov * Math.PI / 360)) * rr.domElement.height / 2 : 200; fibreMat.uniforms.cover.value = Math.min(1, Math.max(0.5, 0.0002 * px / R)); } // v2: a tuft is about 0.2 mm across; under a pixel wide it fills its share of the pixel, never less than half
  fibreMat.uniforms.sunDir.value.copy(sun.position).sub(sun.target.position).normalize();
  fibreMat.uniforms.sunCol.value.copy(sun.color).multiplyScalar(sun.intensity);
  fibreMat.uniforms.amb.value.setRGB(0.55, 0.58, 0.62).multiplyScalar(P.light.sky * (scene.environmentIntensity ?? 1));
  fibreMat.uniforms.shine.value = P.ball.fuzz;
};
let logoFlip = false; // set by phaseSpin so the CG reads upright in the close-up
const feltOf = (b) => ({ ...b, seamW: b.seam ?? b.seamW, flip: logoFlip });
const napOf = (b) => ({ count: b.fibres, len: b.napLen ?? b.hair, stray: b.stray ?? 0, ink: b.ink, flat: b.flat, curl2: b.curl2, tangle: b.tangle, lean: b.lean, curl: b.curl, seamW: b.seam ?? b.seamW, bleed: b.bleed, depth: b.depth ?? b.groove });
function wearBall(b, maps, strands) { // put the felt and the nap on the ball (worked out here when not given)
  paintFelt({ col: skinCv, bump: bumpCv, rough: roughCv, sheen: sheenCv, disp: dispCv, fur: furCv }, feltOf(b), maps);
  for (const t of [skinTex, bumpTex, roughTex, sheenTex, dispTex, furTex]) t.needsUpdate = true;
  ballMat.sheen = b.fuzz; ballMat.sheenColor.set('#ffffff'); ballMat.bumpScale = b.nap;
  ballMat.displacementScale = (b.depth ?? b.groove) / 1000; ballMat.displacementBias = -(b.depth ?? b.groove) / 1000; // felt top at the ball's radius
  fibres.geometry.dispose(); fibres.geometry = buildFibres(napOf(b), R, strands); fibres.geometry.computeBoundingSphere(); fibres.geometry.boundingSphere.radius *= 1.5; fibres.frustumCulled = true; fibres.visible = b.hair > 0; // skipped when the ball is out of frame
}
// ?court=new: worked out once, off the page's own thread. The page asks for it as soon as it knows which way up the CG goes,
// and shows its first frame with the ball already dressed (ballDressed). If the thread can't run, the page does it itself.
let ballJob = '', ballId = 0, ballIn = null; const ballDressed = C3.NEW ? new Promise((ok) => (ballIn = ok)) : null;
if (ballThread) {
  ballThread.onmessage = ({ data }) => { if (data.id === ballId) { wearBall(P.ball, data.maps, data.g); ballIn(); } };
  ballThread.onerror = (e) => { console.warn('ball', e.message); ballThread = null; wearBall(P.ball); ballIn(); };
}
function paintBall() {
  if (!ballThread) { wearBall(P.ball); if (ballIn) ballIn(); return; }
  const o = feltOf(P.ball), job = JSON.stringify(o); if (job === ballJob) return; ballJob = job;
  const logo = letters(o); ballThread.postMessage({ id: ++ballId, felt: o, logo, nap: napOf(P.ball), R }, [logo.buffer]);
}
const spinFix = new THREE.Quaternion(); let spinKey = '';
if (ballThread) { skinCv.cgDirs = cgDirs(); phaseSpin(); paintBall(); }

// ---------- racket ----------
// Built in the wireframe racket's own frame (arm along x, head in the xy plane), then it
// follows that racket every frame.
const racketGroup = new THREE.Group(); scene.add(racketGroup);
const RM = makeMaterials();
let racketL = -1;
function buildRacket(L) {
  racketL = L; racketGroup.clear();
  racketGroup.add(buildRacketModel(L, RM));
}
// ---------- the near-side player ----------
// two casts of the same two men, switched live in the Player panel: MakeHuman (the locked version) and
// Humanoit (a MetaHuman body); each is loaded the first time it's picked, then kept
const MODELS = { makehuman: new URLSearchParams(location.search).has('oldp') ? 'assets/player/player.glb' : 'player2/player.glb', // v2: the player rebuilt (polo, tennis shoes, hair); ?oldp = the lock's player
  humanoit: 'assets/player/humanoit/p1.glb' };
if (new URLSearchParams(location.search).has('hum')) P.player.model = 'humanoit';
if (!MODELS[P.player.model]) P.player.model = 'makehuman';
const cast = {};
// v2: the grip set by hand in the viewer (/catalog/, Hand), in place of the fist the page works out; no file: the worked-out fist
let GRIP = null; try { const r = await fetch('player2/grip.json', { cache: 'no-store' }); if (r.ok) GRIP = await r.json(); } catch {}
let player, opp; // the near-side player, and the far-side one: the same man, chasing the ball and missing it
// The film's players (Unreal's body, the grip, the film's run and forehand), drawn live in place of the two above wherever their files are
// (v2/mh/, on this Mac only). ?mh=0: the two above. ?mh=name: another run for the far player (mh/name/).
let mh = null, mhState = 'off', over = 0, walkDone = false; const hipV = new THREE.Vector3();
// The last shot's framing, set from outside (the landing's sliders): metres in along the way the camera looks, degrees of tilt, metres along the court.
// Brought in from the bounce to the end of the camera's move, so the loop before the bounce is as it was.
let endCam = null, endA = 0, endB = 1;
const fr2w = (s) => P.view.actors && P.props.on && P.props.people && s * 60 >= mh.walk - 0.5;
{ const q = new URLSearchParams(location.search).get('mh');
  if (q !== '0') { mhState = 'loading'; import('./mhcast.js').then((M) => M.makeCast(scene, q && /^[a-z0-9]+$/i.test(q) ? q : 'now').then((c) => { mh = c; mh.last = M.NEAR_LAST; mh.walk = M.WALK_FIRST; mhState = 'in'; status('film players in'); })).catch((e) => { mhState = 'none'; player = opp = undefined; useModel(); status('film players: ' + e.message); }); } }
// while the film's players are in (or on their way) the page's own are not fetched or posed: a stand-in keeps the switches working
const standIn = () => ({ ready: true, root: { visible: false }, B: {}, colours() {}, update(o) { this.root.visible = o.show; }, runPose(o) { this.root.visible = o.show; } });
function castFor(k) {
  if (!cast[k]) {
    const pl = new Player(scene), op = new Player(scene); if (k === 'makehuman' && GRIP && GRIP.v === 2) pl.grip = op.grip = GRIP;
    const both = Promise.all([pl.load(MODELS[k]).then(() => pl.colours(P.player)), op.load(MODELS[k]).then(() => op.colours(P.opp))]);
    cast[k] = { pl, op, ready: false };
    both.then(() => { cast[k].ready = true; status('player loaded'); useModel(); }).catch((e) => status('player: ' + e.message, true));
  }
  return cast[k];
}
function useModel() { // the cast picked, once it's loaded; until then the one on screen stays
  if (mhState === 'loading' || mhState === 'in') { if (!player) { player = standIn(); opp = standIn(); } return; }
  const c = castFor(P.player.model); if (!c.ready && player) return;
  player = c.pl; opp = c.op; for (const x of Object.values(cast)) if (x !== c) { x.pl.root.visible = false; x.op.root.visible = false; }
}
useModel();
const oppRacket = new THREE.Group(); scene.add(oppRacket);
const RM2 = makeMaterials(); let oppL = -1;
// his run on the ground: still until he pushes off, up to speed in 0.9 s, easing off after the reach;
// it heads to his right and bends back toward the corner the ball is going to
let oppKey = '', oppS = null;
// along a line behind the baseline the bird's-eye never sees (z), from his left to his right: still
// recovering from his last shot as the loop opens, a split step as the near player hits, then a sprint
// for where the ball will cross his line after the bounce; he is still short of it when the loop ends
function oppPath(t) {
  const o = P.opp, key = JSON.stringify([o.x, o.z, o.split, o.start, o.speed, o.recover]);
  if (key !== oppKey) { oppKey = key; oppS = []; let s = 0, x = o.x;
    const sm = (a, b, q) => { const u = Math.min(1, Math.max(0, (q - a) / (b - a))); return u * u * (3 - 2 * u); };
    for (let i = 0; i <= 1400; i++) { const tt = -1 + i * 0.005;
      const v = o.recover * (1 - 0.7 * Math.exp(-Math.pow((tt - o.split) / 0.12, 2))) * (1 - sm(o.start, o.start + 0.75, tt)) + o.speed * sm(o.start, o.start + 0.75, tt);
      oppS.push([s, v, x]); s += v * 0.005; x -= v * 0.005; } }
  const q = Math.min(1399.999, Math.max(0, (t + 1) / 0.005)), i = Math.floor(q), u = q - i, A = oppS[i], B = oppS[i + 1], L = (k) => A[k] + (B[k] - A[k]) * u;
  return { p: new THREE.Vector3(L(2), 0, o.z), v: new THREE.Vector3(-L(1), 0, 0), s: L(0) };
}
function tintOpp() { const r = P.opp; RM2.frame.color.set(r.frame); RM2.frame.clearcoatRoughness = 0.06; RM2.grommet.color.set(r.accent); RM2.grip.color.set(r.grip); RM2.tape.color.set(r.accent); RM2.strings.color.set(r.strings); }

function tintRacket() { const r = P.racket; RM.frame.color.set(r.frame); RM.frame.clearcoatRoughness = r.gloss; RM.grommet.color.set(r.accent); RM.grip.color.set(r.grip); RM.tape.color.set(r.tape); RM.strings.color.set(r.strings); }

// ---------- panel: pick a thing, tune it ----------
const tabs = el('div', 'ptabs', side), body = el('div', 'pbody', side);
const GROUPS = [['court', 'Court'], ['club', 'Club'], ['net', 'Net'], ['ball', 'Ball'], ['racket', 'Racket'], ['player', 'Player'], ['opp', 'Opponent'], ['light', 'Light'], ['loop', 'Loop'], ['home', 'Home']];
const tabBtns = GROUPS.map(([k, t]) => { const b = el('button', null, tabs, t); b.addEventListener('click', () => { UI.fold = UI.sel === k ? !UI.fold : false; UI.sel = k; keepUI(); showGroup(); }); return [k, b]; }); // the open tab, clicked again, folds its settings away
let panel = null;
function live() { applyAll(); }
function showGroup() {
  for (const [k, b] of tabBtns) b.classList.toggle('on', k === UI.sel);
  body.classList.toggle('fold', !!UI.fold);
  body.textContent = '';
  panel = new Panel(body, { onLive: live, onCommit: save });
  const p = panel, s = p.section(GROUPS.find(([k]) => k === UI.sel)[1]);
  const num = (o, k, label, unit, opt = {}) => p.num(s, label, { get: () => o[k], set: (v) => (o[k] = v), unit, ...opt });
  const col = (o, k, label) => p.color(s, label, { get: () => o[k], set: (v) => (o[k] = v) });
  if (UI.sel === 'court' && P.view.surface === 'clay') {
    const c = P.clay;
    p.note(s, 'Clay, Roland Garros: crushed brick over a hard base. The ball leaves its mark where it lands, and puffs a little clay dust.');
    col(c, 'base', 'Clay'); col(c, 'lines', 'Lines');
    num(c, 'grain', 'Loose grains', '', { min: 0, max: 2, step: 0.05 });
    num(c, 'gaps', 'Bits of clay missing', '', { min: 0, max: 3, step: 0.1 });
    num(c, 'dunes', 'Tiny dunes of loose clay', '', { min: 0, max: 3, step: 0.1 });
    num(c, 'corners', 'Clay drifted into the corners', '', { min: 0, max: 2, step: 0.05 });
    num(c, 'slides', 'Slide marks', '', { min: 0, max: 3, step: 0.1 });
    num(c, 'scatter', 'Clay over the lines', '', { min: 0, max: 3, step: 0.1 });
    num(c, 'marks', 'Old ball marks', '', { min: 0, max: 3, step: 0.1 });
    num(c, 'relief', 'Relief', '', { min: 0, max: 3, step: 0.05 });
    num(c, 'rough', 'Roughness', '', { min: 0.5, max: 1, step: 0.01 });
    num(c, 'mark', 'The bounce mark', '', { min: 0, max: 1, step: 0.05 });
    num(c, 'puff', 'Dust puff at the bounce', '', { min: 0, max: 3, step: 0.05 });
    num(c, 'grains', 'Loose clay thrown at the bounce', '', { min: 0, max: 3, step: 0.05 });
  } else if (UI.sel === 'court' && P.view.surface === 'cycle') {
    p.note(s, 'The loop runs all three: grass, then clay just before the camera closes on the ball, then fast after the bounce, just before the bird’s-eye. Pick Grass, Clay or Fast in the bar to tune one. The dissolves are timed in the Loop tab.');
  } else if (UI.sel === 'court' && P.view.surface === 'grass') {
    const c = P.grass;
    p.note(s, 'Grass, Wimbledon: rye grass mown in bands, worn to the earth across the middle of each baseline.');
    col(c, 'base', 'Grass'); col(c, 'light', 'Worn, dry grass'); col(c, 'soil', 'Bare earth'); col(c, 'lines', 'Lines');
    if (BLADES) { num(c, 'blades', 'Blades of grass', '', { min: 0, max: 3000000, step: 50000 });
    num(c, 'bladeH', 'Blade height', 'mm', { min: 3, max: 30, step: 0.5 });
    num(c, 'bladeW', 'Blade width', 'mm', { min: 1, max: 6, step: 0.1 });
    num(c, 'lean', 'Lean of the mown blades', 'rad', { min: 0, max: 1.6, step: 0.05 }); }
    num(c, 'stripes', 'Mowing bands', '', { min: 0, max: 3, step: 0.05 });
    num(c, 'stripeW', 'Band width', 'm', { min: 0.4, max: 3, step: 0.05 });
    num(c, 'wear', 'Worn at the baselines', '', { min: 0, max: 2, step: 0.05 });
    num(c, 'corners', 'Unkempt corners', '', { min: 0, max: 2, step: 0.05 });
    num(c, 'relief', 'Relief', '', { min: 0, max: 3, step: 0.05 });
    num(c, 'rough', 'Roughness', '', { min: 0.5, max: 1, step: 0.01 });
  } else if (UI.sel === 'court') {
    const c = P.court;
    p.note(s, 'Hard court, Australian Open colours.');
    num(c, 'ballMark', 'The ball\u2019s mark at the bounce, as on the clay', '', { min: 0, max: 1, step: 0.05 });
    col(c, 'inside', 'Inside the lines'); col(c, 'outside', 'Around the court'); col(c, 'lines', 'Lines');
    num(c, 'lineW', 'Line width', 'm', { min: 0.025, max: 0.1, step: 0.005, digits: 3 });
    num(c, 'baseW', 'Baseline width', 'm', { min: 0.025, max: 0.1, step: 0.005, digits: 3 });
    num(c, 'grain', 'Grain bumps', '', { min: 0, max: 3, step: 0.05 });
    num(c, 'detail', 'Grain speckle', '', { min: 0, max: 2, step: 0.05 });
    num(c, 'cracks', 'Hairline cracks', '', { min: 0, max: 4, step: 0.25 });
    num(c, 'corners', 'Dirt, moss and litter in the corners (off: the loop never shows them on fast)', '', { min: 0, max: 2, step: 0.05 });
    num(c, 'chips', 'Chipped line paint', '', { min: 0, max: 4, step: 0.25 });
    num(c, 'wear', 'Tone, ball marks, fence dirt', '', { min: 0, max: 1.5, step: 0.05 });
    num(c, 'rough', 'Roughness (lower = more sheen)', '', { min: 0, max: 1, step: 0.02 });
    num(c, 'patches', 'Light and shine patches', '', { min: 0, max: 3, step: 0.1 });
    num(c, 'polish', 'Polished where players run', '', { min: 0, max: 2, step: 0.1 });
    num(c, 'walls', 'Darker by the windscreens', '', { min: 0, max: 2, step: 0.1 });
    num(c, 'fade', 'Sun-faded, worn coat', '', { min: 0, max: 2, step: 0.05 });
    num(c, 'dirt', 'Grime in corners and edges', '', { min: 0, max: 3, step: 0.1 });
    num(c, 'stains', 'Dried puddle stains', '', { min: 0, max: 3, step: 0.2 });
    num(c, 'scuffs', 'Shoe scuffs', '', { min: 0, max: 3, step: 0.1 });
    num(c, 'streaks', 'Squeegee streaks', '', { min: 0, max: 3, step: 0.1 });
  } else if (UI.sel === 'club') {
    const c = P.club;
    p.note(s, 'Around the court, like the Caparica club: fence, windscreens with the No Excuses name, pines and trees.');
    p.check(s, 'Fence', { get: () => c.fence, set: (v) => (c.fence = v) });
    num(c, 'fenceH', 'Fence height', 'm', { min: 1, max: 8, step: 0.1 });
    col(c, 'fenceCol', 'Fence and posts');
    num(c, 'screenH', 'Windscreen height', 'm', { min: 0, max: 6, step: 0.1 });
    col(c, 'screenCol', 'Windscreen');
    num(c, 'liquid', 'Liquid dither on the windscreens (cxg)', '', { min: 0, max: 2, step: 0.05 });
    num(c, 'liquidCell', 'Liquid cell size', 'm', { min: 0.01, max: 0.15, step: 0.005, digits: 3 });
    num(c, 'liquidScale', 'Liquid swirl size', 'm', { min: 0.5, max: 8, step: 0.1 });
    p.check(s, 'Cesar x Garcia on the windscreens', { get: () => c.logo, set: (v) => (c.logo = v) });
    num(c, 'nameSize', 'Name height, of the windscreen', '', { min: 0.1, max: 0.8, step: 0.01 });
    num(c, 'nameWash', 'Name strength', '', { min: 0, max: 1, step: 0.01 });
    num(c, 'nameWashBack', 'Name strength, back wall', '', { min: 0, max: 1, step: 0.01 });
    col(c, 'grass', 'Grass beyond the fence');
    num(c, 'trees', 'Trees', '', { min: 0, max: 600, step: 10, digits: 0 });
    p.check(s, 'Scanned trees (Poly Haven)', { get: () => c.real, set: (v) => (c.real = v) });
    num(c, 'treeline', 'Far treeline', '', { min: 0, max: 1000, step: 20, digits: 0 });
    num(c, 'pineShare', 'Share of umbrella pines', '', { min: 0, max: 1, step: 0.05 });
    num(c, 'treeNear', 'Trees from the fence', 'm', { min: 0, max: 30, step: 0.5 });
    num(c, 'treeFar', 'Tree band depth', 'm', { min: 5, max: 120, step: 1 });
    col(c, 'pines', 'Pines'); col(c, 'leaves', 'Other trees');
    p.check(s, 'Light poles', { get: () => c.poles, set: (v) => (c.poles = v) });
    num(c, 'poleH', 'Pole height', 'm', { min: 4, max: 20, step: 0.5 });
  } else if (UI.sel === 'net') {
    const n = P.net;
    col(n, 'mesh', 'Mesh'); col(n, 'tape', 'Tape and strap'); col(n, 'posts', 'Posts');
    num(n, 'cell', 'Mesh square', 'm', { min: 0.03, max: 0.08, step: 0.0025, digits: 4 });
    num(n, 'strand', 'Strand thickness', 'px of 64', { min: 2, max: 16, step: 1, digits: 0 });
  } else if (UI.sel === 'ball') {
    const b = P.ball;
    col(b, 'felt', 'Felt'); col(b, 'ink', 'Logo');
    num(b, 'fuzz', 'Fuzz (glow of the felt at the edges)', '', { min: 0, max: 1, step: 0.05 });
    num(b, 'nap', 'Felt depth', '', { min: 0, max: 4, step: 0.1 });
    num(b, 'seamW', 'Seam width', 'mm', { min: 2, max: 8, step: 0.5 });
    num(b, 'groove', 'Seam groove depth', 'mm', { min: 0, max: 3, step: 0.1 });
    num(b, 'hair', 'Nap length', 'mm', { min: 0, max: 4, step: 0.1 });
    num(b, 'fibres', 'Fibres', '', { min: 10000, max: 300000, step: 10000, digits: 0 });
    num(b, 'lean', 'Fibres lean over', '°', { min: 0, max: 85, step: 1, digits: 0 });
    num(b, 'curl', 'Fibres curl', '°', { min: 0, max: 180, step: 5, digits: 0 });
    num(b, 'worn', 'Logo worn', '', { min: 0, max: 1, step: 0.05 });
    num(b, 'bleed', 'Ink soaked into the felt', '', { min: 0, max: 1, step: 0.05 });
  } else if (UI.sel === 'racket') {
    const r = P.racket;
    p.check(s, 'Show the racket', { get: () => r.show, set: (v) => (r.show = v) });
    p.note(s, 'Head Speed MP Legend 2025, to spec: 686 mm, 100 in² head, 23 mm beam, 16 x 19.');
    col(r, 'frame', 'Frame paint'); num(r, 'gloss', 'Gloss (lower = glossier)', '', { min: 0, max: 0.6, step: 0.01 });
    col(r, 'accent', 'Grommet strip'); col(r, 'strings', 'Strings'); col(r, 'grip', 'Overgrip'); col(r, 'tape', 'Finishing tape');
  } else if (UI.sel === 'opp') {
    const o = P.opp;
    p.check(s, 'Show the opponent', { get: () => o.show, set: (v) => (o.show = v) });
    p.note(s, 'The same man across the net, in other colours, with a red Wilson. He keeps to a line behind the baseline the bird’s-eye never sees: recovering from his left as the loop opens, a split step as the near player hits, then a low sprint to his right for where the ball will cross his line. He doesn’t get there.');
    col(o, 'shirt', 'T-shirt'); col(o, 'shorts', 'Shorts'); col(o, 'shoes', 'Shoes');
    col(o, 'frame', 'Racket frame'); col(o, 'accent', 'Racket accents'); col(o, 'grip', 'Grip');
    num(o, 'x', 'Across at the start', 'm', { min: -3, max: 5, step: 0.05 });
    num(o, 'z', 'His line behind the baseline', 'm', { min: -16, max: -12, step: 0.05 });
    num(o, 'recover', 'Recovering speed', 'm/s', { min: 0, max: 2, step: 0.05 });
    num(o, 'start', 'Sprints from', 's', { min: -0.5, max: 3, step: 0.05 });
    num(o, 'speed', 'Sprint speed', 'm/s', { min: 0.5, max: 4, step: 0.05 });
    num(o, 'reach', 'Reaches for the ball at', 's', { min: 2.5, max: 4, step: 0.05 });
  } else if (UI.sel === 'player') {
    const o = P.player;
    p.check(s, 'Show the player', { get: () => o.show, set: (v) => (o.show = v) });
    p.seg(s, 'Character', [['makehuman', 'MakeHuman (locked)'], ['humanoit', 'Humanoit (new)']], { get: () => o.model, set: (v) => { o.model = v; useModel(); } });
    p.num(s, 'Cloth swing', { get: () => o.sway ?? 1, set: (v) => (o.sway = v), min: 0, max: 2, step: 0.05 });
    p.note(s, 'MakeHuman: a generic man (free, CC0 and CC-BY). Humanoit: a MetaHuman body under Epic’s licence; loads the first time you pick it.');
    col(o, 'shirt', 'T-shirt'); col(o, 'shorts', 'Shorts'); col(o, 'shoes', 'Shoes');
    p.note(s, 'A professional forehand from motion capture (3DTennisDS), placed so the racket head meets the ball at contact.');
    num(o, 'x', 'Move across', 'm', { min: -1, max: 1, step: 0.01 });
    num(o, 'z', 'Move back', 'm', { min: -1, max: 1, step: 0.01 });
    num(o, 'yaw', 'Turn', '°', { min: -45, max: 45, step: 1, digits: 0 });
    num(o, 'speed', 'Swing speed', '×', { min: 0.5, max: 1.5, step: 0.01 });
    num(o, 'shift', 'Swing earlier / later', 's', { min: -0.1, max: 0.1, step: 0.005, digits: 3 });
    num(o, 'cap', 'Butt cap past the little finger', 'm', { min: -0.03, max: 0.05, step: 0.001, digits: 3 });
    num(o, 'gripTurn', 'Grip turned on the handle', '°', { min: 0, max: 360, step: 1, digits: 0 });
    num(o, 'tilt', 'Handle tilted toward the knuckles', '°', { min: -40, max: 40, step: 1, digits: 0 });
    num(o, 'tight', 'Fingers looser (+) or tighter (−)', 'm', { min: -0.01, max: 0.02, step: 0.001, digits: 3 });
    num(o, 'roll', 'Forearm rolls with the hand', '', { min: 0, max: 1, step: 0.05 });
  } else if (UI.sel === 'light') {
    const L = P.light;
    p.note(s, 'Noon: the sun high, shadows short and under things.');
    num(L, 'elev', 'Sun height', '°', { min: 2, max: 90, step: 1, digits: 0 });
    num(L, 'azim', 'Sun direction', '°', { min: -180, max: 180, step: 1, digits: 0 });
    num(L, 'sun', 'Sun strength', '', { min: 0, max: 10, step: 0.1 });
    num(L, 'sky', 'Sky light', '', { min: 0, max: 3, step: 0.05 });
    num(L, 'haze', 'Haze', '', { min: 0, max: 20, step: 0.5 });
    p.seg(s, 'Sky', [['cloudy', 'Photo, some clouds'], ['clear', 'Photo, clear'], ['drawn', 'Drawn']], { get: () => L.skyMap, set: (v) => { L.skyMap = v; } });
    num(L, 'clouds', 'Clouds (drawn sky)', '', { min: 0, max: 1, step: 0.05 });
    num(L, 'fog', 'Air (distance haze)', '', { min: 0, max: 0.03, step: 0.001, digits: 3 });
    num(L, 'exposure', 'Exposure', '', { min: 0.1, max: 3, step: 0.05 });
  } else if (UI.sel === 'home') {
    const H = P.home;
    p.check(s, 'Home: the loop lands on the bird\u2019s-eye, then the home happens', { get: () => H.on, set: (v) => { H.on = v; homeBtn.classList.toggle('on', v); if (v) replayHome(); } });
    p.btn(s, 'Play from the start', replayHome); p.btn(s, 'Drop again', dropAgain);
    p.note(s, 'Back court: the bio. The photo on glass falls as the loop lands; the words are cut into the court letter by letter. Hover the back court: the photo floats to its place and the cuts glow; leave, and it falls from the side furthest from where you left.');
    for (const [k, label, rows] of [['name', 'Name', 1], ['bold', 'Bold line', 1], ['body', 'Bio', 6]]) {
      const row = el('label', 'row', s); row.style.display = 'block'; el('span', null, row, label); const ta = el('textarea', null, row); ta.rows = rows; ta.value = H[k]; ta.style.cssText = 'display:block;box-sizing:border-box;width:100%;margin-top:4px;font:inherit;resize:vertical';
      ta.addEventListener('keydown', (e) => e.stopPropagation()); ta.addEventListener('change', () => { H[k] = ta.value.trim(); save(); homeLayout(); }); }
    p.note(s, 'Room and size');
    num(H, 'size', 'Bio size (1 = fills the back court)', '\u00d7', { min: 0.5, max: 1.2, step: 0.01 });
    num(H, 'photo', 'Photo size, against the name', '\u00d7', { min: 0.3, max: 2.5, step: 0.01 });
    num(H, 'top', 'Gap under the baseline', 'm', { min: 0, max: 3, step: 0.05 });
    num(H, 'bottom', 'Gap above the service line', 'm', { min: 0, max: 3, step: 0.05 });
    num(H, 'side', 'In from the singles lines', 'm', { min: -1.4, max: 2, step: 0.05 });
    num(H, 'pad', 'Projects: in from the service box lines', 'm', { min: 0, max: 1, step: 0.05 });
    p.note(s, 'The glass\u2019s fall');
    num(H, 'dropH', 'Drops from', 'm', { min: 0.5, max: 10, step: 0.1 });
    num(H, 'tumble', 'Tilted at the start by up to', '\u00b0', { min: 0, max: 90, step: 1, digits: 0 });
    num(H, 'weight', 'Weight, against real glass', '\u00d7', { min: 0.1, max: 1.5, step: 0.05 });
    num(H, 'bounce', 'Bounce, glass on the court', '', { min: 0, max: 0.8, step: 0.01 });
    num(H, 'grip', 'Grip, glass on the court', '', { min: 0, max: 1.2, step: 0.01 });
    num(H, 'blow', 'Air from its fall, on the clay', '', { min: 0, max: 4, step: 0.05 });
    p.note(s, 'The cut');
    num(H, 'stampAt', 'First letter hits, after landing', 's', { min: 0, max: 3, step: 0.05 });
    num(H, 'nameStep', 'Between the name\u2019s letters', 's', { min: 0.02, max: 0.5, step: 0.005, digits: 3 });
    num(H, 'titleStep', 'Between the letters of a project\u2019s line', 's', { min: 0.005, max: 0.3, step: 0.005, digits: 3 });
    num(H, 'bodyStep', 'Between the bio\u2019s letters', 's', { min: 0.002, max: 0.1, step: 0.001, digits: 3 });
    num(H, 'jitter', 'Uneven rhythm', '', { min: 0, max: 0.9, step: 0.05 });
    num(H, 'depth', 'Depth of the cut', 'cm', { min: 0.2, max: 5, step: 0.1 });
    num(H, 'dark', 'Dark at the bottom of the cut', '', { min: 0, max: 1, step: 0.05 });
    num(H, 'cracks', 'Cracks round the name', '', { min: 0, max: 3, step: 0.1 });
    num(H, 'dust', 'Chips and dust at each hit', '', { min: 0, max: 3, step: 0.1 });
    num(H, 'shake', 'Jolt at each of the name\u2019s hits', '', { min: 0, max: 4, step: 0.1 });
    p.note(s, 'The hover');
    num(H, 'shrink', 'Glass size, against its frame (pulled up, it grows into it)', '\u00d7', { min: 0.4, max: 1, step: 0.01 });
    num(H, 'sep', 'Gap between stacked screens when pulled', 'm', { min: 0, max: 2, step: 0.05 });
    num(H, 'glassBounce', 'Bounce, glass on glass', '', { min: 0, max: 0.9, step: 0.01 });
    num(H, 'spill', 'Screens may lie over the copy and side lines by', 'm', { min: 0, max: 1, step: 0.05 });
    num(H, 'life', 'Drops before a screen dies', '', { min: 2, max: 60, step: 1, digits: 0 });
    num(H, 'snap', 'Snap into place (higher = harder)', '', { min: 3, max: 40, step: 1, digits: 0 });
    num(H, 'hold', 'Field give (1 = no overshoot)', '', { min: 0.3, max: 1.2, step: 0.05 });
    num(H, 'letGo', 'Far side starts to sag before the near side by', 's', { min: 0, max: 1.5, step: 0.05 });
    num(H, 'sag', 'Each point loses the field over', 's', { min: 0, max: 2, step: 0.05 });
  } else if (UI.sel === 'loop') {
    p.note(s, 'The loop is the wireframe tool\u2019s, at this speed, played here as 1\u00d7. Tune the shot itself in the wireframe tool.');
    num(P, 'loopRate', 'Speed of the wireframe loop', '\u00d7', { min: 0.25, max: 4, step: 0.05 });
    p.readout(s, 'Loop length', () => ((T.range()[1] - T.range()[0]) / P.loopRate).toFixed(2) + ' s');
    const m = P.slowmo;
    p.check(s, 'Slow-mo at the net', { get: () => m.on, set: (v) => (m.on = v) });
    p.note(s, 'Times on the loop clock above. The CG faces the camera at the slow-mo\'s centre.');
    num(m, 'start', 'Slow-mo starts', 's', { min: 0, max: 2.5, step: 0.01 });
    num(m, 'end', 'Slow-mo ends', 's', { min: 0, max: 2.5, step: 0.01 });
    num(m, 'slow', 'Speed at its slowest', '\u00d7', { min: 0.002, max: 0.5, step: 0.002, digits: 3 });
    num(m, 'hold', 'Held at its slowest', 's', { min: 0, max: 3, step: 0.05 });
    num(m, 'dist', 'Camera to the ball', 'm', { min: 0.15, max: 3, step: 0.01 });
    num(m, 'out', 'Easing back out, after the centre', 's', { min: 0.15, max: 1.5, step: 0.05 });
    num(P, 'endHold', 'Hold on the fast court, once it is down', 's', { min: 0, max: 4, step: 0.1 });
    p.readout(s, 'Slow-mo on screen', () => slowLen().toFixed(2) + ' s');
    const c = P.cycle;
    p.note(s, 'Surfaces (Cycle in the bar): grass dissolves to clay just before the close-up, clay to fast after the bounce.');
    num(c, 'toClay', 'Grass to clay, ends this long after the zoom starts', 's', { min: -0.5, max: 1, step: 0.005 });
    num(c, 'clayLen', 'Grass to clay dissolve', 's', { min: 0, max: 1.5, step: 0.005 });
    p.check(s, 'Fast court at contact: the splat lands on it', { get: () => c.atContact, set: (v) => (c.atContact = v) });
    num(c, 'contactLen', 'Clay to fast dissolve, at contact', 's', { min: 0, max: 1, step: 0.005 });
    num(c, 'toFast', 'Clay to fast, after the bounce (contact off)', 's', { min: -0.5, max: 1.5, step: 0.005 });
    p.readout(s, 'Clay to fast dissolve (contact off)', () => settleTime().toFixed(2) + ' s on screen, as long as the clay takes to settle');
  }
  p.refresh();
}

let lastLight = '', lastNet = '', lastCourt = '', lastBall = '', lastClub = '';
function applyAll() {
  const k = (o) => JSON.stringify(o);
  if (k(P.light) !== lastLight) { lastLight = k(P.light); applyLight(); }
  if (k(P.net) !== lastNet) { lastNet = k(P.net); buildNet(); }
  if (k(P.court) !== lastCourt) { lastCourt = k(P.court); paintCourt(); }
  showSurface();
  if (k(P.ball) !== lastBall) { lastBall = k(P.ball); paintBall(); }
  if (k(P.club) !== lastClub) { lastClub = k(P.club); club.build(P.club, RW, RL); }
  props.build(P.props, P.club, { RW, post: COURT.post, L: T.racket.L || 0.5, ballTex: skinTex, rackets: [RM, RM2] }); // each bench's racket is that side's player's own (the near player's, then the far one's)
  tintRacket();
  player.colours(P.player); opp.colours(P.opp); tintOpp();
}

// ---------- loop clock ----------
let t = T.range()[0], s = 0; // t: loop time (the wireframe's clock). s: seconds on screen, the video's own clock
let more = null, moreX = null, g = 0; // ?more: the additions tuned on /landing/tune.html (more.js), set at the foot of this file. g: seconds on screen with them in; s stays the loop's own second, which all of the loop's own is set by
function setPlaying(v) { UI.playing = v; keepUI(); playBtn.textContent = v ? 'Pause' : 'Play'; }
playBtn.addEventListener('click', () => setPlaying(!UI.playing));
window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); setPlaying(!UI.playing); } });
scrub.addEventListener('input', () => { if (more) g = more.L * scrub.value / 1000; else s = clock().L * scrub.value / 1000; setPlaying(false); }); // the scrubber is the video: even in screen seconds, the slow-mo and the hold at their true lengths

const EDGE = new URLSearchParams(location.search).has('bare') ? 0 : 24; // ?bare: the picture to the very edge, for a page that shows the loop inside itself (landing/)
function layout() {
  if (HOMEONLY) { const w = stage.clientWidth, h = stage.clientHeight; frame.style.width = w + 'px'; frame.style.height = h + 'px'; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); return; } // the whole width
  const W = stage.clientWidth - EDGE, H = stage.clientHeight - EDGE, w = Math.min(W, H * 16 / 9), h = w * 9 / 16;
  frame.style.width = w + 'px'; frame.style.height = h + 'px';
  renderer.setSize(w, h, false); cam.aspect = 16 / 9; cam.updateProjectionMatrix();
  if (lens) lens.setSize(w, h, renderer.getPixelRatio());
}
// the lens and contact shading on the loop; ?lens=0 all of it, 1 the cheap half, 2 off; none given: the page picks by its own speed
const lensQ = new URLSearchParams(location.search).get('lens');
const lens = HOMEONLY ? null : makeLens(renderer, scene, cam, lensQ == null ? {} : { level: +lensQ });
let lensS = null; window.__paint.lens = lens; if (lens) lens.setGrade(LOOK.grade);
window.__paint.setLook = (o) => { LOOK = { ...LOOK, ...o, grade: { ...LOOK.grade, ...(o.grade || {}) } }; applyLight(); if (lens) lens.setGrade(LOOK.grade); return LOOK; }; // to try a look by hand
new ResizeObserver(layout).observe(stage);

// ---------- the video's clock ----------
// The video plays at one steady speed: s, seconds on screen. Whatever bends time sits inside it, at a fixed place:
// the loop's speed, the slow-mo at the net, the hold on the last frame. This is the map from s to loop time, built once.
const CLK = { key: '', h: 1 / 240, t: null, S1: 0, L: 0 };
function clock() {
  const [a, b] = T.range(), key = JSON.stringify([a, b, P.loopRate, P.slowmo, P.endHold, P.cycle, P.view.surface, P.clay.grains, P.clay.puff, T.S.timing, T.S.ball]);
  if (key === CLK.key) return CLK; CLK.key = key;
  const ts = [a]; for (let q = a; q < b && ts.length < 240 * 120;) { q = Math.min(b, q + CLK.h * P.loopRate * slowAt(q).f); ts.push(q); }
  CLK.t = Float64Array.from(ts); CLK.S1 = (ts.length - 1) * CLK.h; // the action's length on screen
  CLK.L = CLK.S1 + (P.endHold > 0 ? Math.max(0, (fastDone() - b) / P.loopRate) + P.endHold : 0); // then the hold on the last frame
  return CLK;
}
function clockAt(s) { // screen seconds -> loop time (the camera, the ball, the players) and scene time (it runs on through the hold, so the court can finish turning)
  const C = clock(), b = T.range()[1]; if (s >= C.S1) return { t: b, tx: b + (s - C.S1) * P.loopRate };
  const x = Math.max(0, s) / C.h, i = Math.floor(x), q = C.t[i] + (C.t[Math.min(i + 1, C.t.length - 1)] - C.t[i]) * (x - i); return { t: q, tx: q };
}
function clockOf(q) { const C = clock(); let lo = 0, hi = C.t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (C.t[m] <= q) lo = m; else hi = m; } const d = C.t[hi] - C.t[lo]; return (lo + (d > 0 ? Math.min(1, Math.max(0, (q - C.t[lo]) / d)) : 0)) * C.h; } // loop time -> screen seconds
window.__paint.clock = { get L() { return clock().L; }, get S1() { return clock().S1; }, at: clockAt, of: clockOf, get s() { return s; }, set s(v) { s = v; setPlaying(false); }, get over() { return over; }, set over(v) { over = Math.max(0, +v || 0); },
  get playing() { return UI.playing; }, play: (v) => setPlaying(v !== false), again: () => { s = 0; setPlaying(true); }, get bounceS() { return clockOf(bounceInfo().t); } }; // for a page around the loop (landing/): start it, start it again, and when the ball bounces, in screen seconds
Object.defineProperty(window.__paint, 'surface', { get() { return endSurf ? endSurf.b : surfNow[1] && surfNow[2] > 0.5 ? surfNow[1] : surfNow[0]; }, set(k) { endSurf = k ? { a: surfNow[1] && surfNow[2] > 0.5 ? surfNow[1] : surfNow[0], b: k, t0: performance.now() } : null; } }); // grass, clay or fast; null hands the court back to the loop

// ---------- slow-mo at the net ----------
// Scene time slows from the start, eases to its slowest at the centre, holds there, eases back
// by the end. w is how far into it we are (0 to 1); the camera closes on the ball by w.
function slowWin() { const m = P.slowmo, a = T.range()[0], ts = a + m.start * P.loopRate, te = a + Math.max(m.start, m.end) * P.loopRate; return { ts, te, tc: (ts + te) / 2, d: Math.min((te - ts) / 2, m.hold * P.loopRate * m.slow / 2) }; }
function slowAt(t) {
  const m = P.slowmo; if (!m.on) return { f: 1, w: 0 };
  const { ts, te, tc, d } = slowWin(); if (t <= ts || t >= te) return { f: 1, w: 0 };
  const u = t < tc - d ? (t - ts) / Math.max(1e-6, tc - d - ts) : t > tc + d ? (te - t) / Math.max(1e-6, te - tc - d) : 1;
  return { f: 1 - (1 - m.slow) * u * u, w: u * u * (3 - 2 * u) }; // speed holds, then dives to near stop (a short dip); the camera eases
}
function slowLen() { if (!P.slowmo.on) return 0; const { ts, te } = slowWin(); let s = 0; for (let t = ts; t < te;) { const h = 1 / 240 * P.loopRate * slowAt(t).f; t += h; s += 1 / 240; if (s > 60) break; } return s; }
// the ball's spin is turned once, by a fixed amount, so a CG faces the camera at the slow-mo's centre
function phaseSpin() {
  if (!skinCv.cgDirs) return; // the logo isn't painted yet: phase it once it is
  const key = JSON.stringify([P.slowmo, P.loopRate, T.S.ball, T.S.timing, T.S.camera, skinCv.cgDirs]); if (key === spinKey) return; spinKey = key; spinFix.identity();
  if (!P.slowmo.on) return;
  const { tc } = slowWin(); T.setFrame(tc + 1e-4); const q2 = T.ball.quaternion.clone(); T.setFrame(tc);
  const qc = T.ball.quaternion.clone(), b = T.ball.position.clone(), toCam = T.shotCam.position.clone().sub(b).normalize();
  const dq = q2.multiply(qc.clone().invert()), axis = new THREE.Vector3(dq.x, dq.y, dq.z); if (axis.lengthSq() < 1e-12) return; axis.normalize();
  const flat = (v) => v.clone().addScaledVector(axis, -v.dot(axis)).normalize(), tg = flat(toCam);
  let best = null;
  for (const d of skinCv.cgDirs) { const p = flat(new THREE.Vector3(...d).applyQuaternion(qc)), ang = Math.atan2(axis.dot(new THREE.Vector3().crossVectors(p, tg)), p.dot(tg)); if (best === null || Math.abs(ang) < Math.abs(best)) best = ang; }
  spinFix.setFromAxisAngle(axis, best);
  // which way up the CG arrives: its print's up (toward the map's top) against the screen's up
  const d0 = new THREE.Vector3(...skinCv.cgDirs[0]), upL = new THREE.Vector3(0, 1, 0).addScaledVector(d0, -d0.y).normalize();
  const upW = upL.applyQuaternion(qc).applyQuaternion(spinFix), view = toCam.clone().negate();
  const scrUp = new THREE.Vector3(0, 1, 0).addScaledVector(view, -view.y).normalize();
  const flip = upW.addScaledVector(view, -upW.dot(view)).dot(scrUp) < 0;
  if (flip !== logoFlip) { logoFlip = flip; paintBall(); } // repaint it turned over; it sits in the same place
}
const lookM = new THREE.Matrix4(), lookQ = new THREE.Quaternion(), toBall = new THREE.Vector3(), closeP = new THREE.Vector3();

// How far in close on the ball the camera is. In: with the slow-mo. Out: over a longer stretch (P.slowmo.out,
// loop seconds from the slow-mo's centre), so the ball outruns the camera and the gap opens without the
// camera ever backing up.
function closeW(t) {
  const m = P.slowmo; if (!m.on) return 0;
  const { tc } = slowWin(); if (t <= tc) return slowAt(t).w;
  const u = Math.min(1, (t - tc) / Math.max(1e-3, m.out ?? 0.6)); return 1 - u * u * (3 - 2 * u);
}
const watchAim = new THREE.Vector3(); let watchWho = null;
function watchCam(who, off) { // the camera a few metres off the player's front, following his hips (eased, so it doesn't shake with them)
  if (!who || !who.ready || !who.B.pelvis) return;
  const hip = who.B.pelvis.getWorldPosition(new THREE.Vector3()); hip.y = Math.max(0.6, hip.y) + 0.15;
  if (watchWho !== who || watchAim.distanceTo(hip) > 2) watchAim.copy(hip); else watchAim.lerp(hip, 0.25);
  watchWho = who;
  cam.position.set(watchAim.x + off[0], watchAim.y + off[1], watchAim.z + off[2]); cam.lookAt(watchAim);
  if (cam.fov !== 40) { cam.fov = 40; cam.updateProjectionMatrix(); }
}
function camAt(t) { // the scene at loop time t, and the camera on it
  T.setFrame(t);
  const sc = T.shotCam;
  cam.position.copy(sc.position); cam.quaternion.copy(sc.quaternion);
  if (cam.fov !== sc.fov) { cam.fov = sc.fov; cam.updateProjectionMatrix(); }
  ball.position.copy(T.ball.position); ball.quaternion.copy(T.ball.quaternion).premultiply(spinFix); setBall();
  const sw = closeW(t);
  if (sw > 0) { // in close on the ball, looking straight at it
    toBall.copy(ball.position).sub(sc.position).normalize(); closeP.copy(ball.position).addScaledVector(toBall, -P.slowmo.dist);
    cam.position.lerp(closeP, sw);
    lookQ.setFromRotationMatrix(lookM.lookAt(cam.position, ball.position, cam.up)); cam.quaternion.slerp(lookQ, sw);
  }
}
let holdLeft = 0, holdLen = 0;
window.__paintTick = (dt) => {
  const [a, b] = T.range();
  phaseSpin();
  if (HOMEONLY) t = b; // the still bird's-eye: the loop never plays
  const C = clock();
  if (!HOMEONLY) { // the video plays at its one speed; at its end it goes round again, or stays (Loop off)
    if (more) { const Lm = more.L; if (UI.playing) { g += dt; if (g >= Lm) g = UI.loop === false ? Lm : g - Lm; } s = more.sOf(g); } // the additions stretch and carry on the loop's own second
    else if (UI.playing) { s += dt; if (s >= C.L) s = P.home.on || UI.loop === false ? C.L : s - C.L; }
    t = clockAt(s).t;
  }
  if (P.home.on) { // the home: the loop lands on the bird's-eye and stays; boom, everything happens there
    if (t >= b && !homeLanded) { homeLanded = true; homeClock = 0; home.land(); }
    else if (t < b && homeLanded) { homeLanded = false; grOff.fill(0); grVel.fill(0); home.reset(); }
    if (homeLanded) homeClock += dt;
  } else if (homeLanded) { homeLanded = false; home.reset(); }
  homeLayout();
  t = Math.min(b, Math.max(a, t));
  camAt(t); if (more) more.leadCam(g, cam, ball.position); // the camera starts further back along its own first line
  if (endCam) { const x = Math.max(0, Math.min(1, (s - endA) / (endB - endA))), w = x * x * (3 - 2 * x);
    if (w > 0) { cam.position.z += endCam.move * w; cam.rotateX(endCam.tilt * w * Math.PI / 180); cam.translateZ(-endCam.zoom * w); } }
  if (more && more.ball(clockAt(s).tx, ball.position, ball.quaternion)) setBall(); // past its first bounce the ball is the added one: two more strokes, the fence, the roll
  props.update(homeLanded ? C.L + homeClock : s, cam); // the passers-by: where they are is set by the video's own time
  const rk = T.racket, show = P.racket.show && T.S.racket.show;
  racketGroup.visible = show;
  if (show) { if (Math.abs(rk.L - racketL) > 1e-4) buildRacket(rk.L); racketGroup.position.copy(rk.group.position); racketGroup.quaternion.copy(rk.group.quaternion); }
  if (show) { const so = T.sol, n0 = so && so.ok ? new THREE.Vector3(so.ux * so.vs, so.vy, so.uz * so.vs).normalize() : new THREE.Vector3(0, 0, -1); player.update(P.player, racketGroup, new THREE.Vector3(...T.S.ball.contact), n0, t, T.ballAt, R); }
  oppRacket.visible = P.opp.show && opp.ready;
  if (oppRacket.visible) { if (Math.abs(rk.L - oppL) > 1e-4) { oppL = rk.L; oppRacket.clear(); oppRacket.add(buildRacketModel(rk.L, RM2)); } opp.runPose(P.opp, P.player, oppRacket, t, oppPath, T.ballAt); }
  if (!HOMEONLY && UI.watch && UI.watch !== 'loop' && P.view.actors) watchCam(UI.watch === 'near' ? player : opp, UI.watch === 'near' ? [1.8, 0.35, -2.4] : [2.0, 0.4, 2.4]);
  if (home.shake > 0) { cam.rotateX((Math.random() - 0.5) * home.shake); cam.rotateY((Math.random() - 0.5) * home.shake); } // the name's hits jolt the camera
  if (!P.view.actors) { ball.visible = false; racketGroup.visible = false; player.root.visible = false; opp.root.visible = false; oppRacket.visible = false; } else ball.visible = true;
  if (mh) { const fr = s * 60, n = player.root.visible && racketGroup.visible && fr <= mh.last + 0.5, f = opp.root.visible && oppRacket.visible; // the film's players stand in for the two above: same moments on screen, same switches
    player.root.visible = false; opp.root.visible = false; mh.near.root.visible = n; mh.far.root.visible = f;
    if (n) { mh.near.pose(fr); mh.near.racket(fr, racketGroup); } racketGroup.visible = racketGroup.visible && n; // his racket rides his hand as the film has it, and leaves the picture with him
    if (f) { mh.far.pose(fr); mh.far.racket(fr, oppRacket); } }
  over = (more ? g >= more.L - 1e-6 : s >= C.L - 1e-6) ? (UI.playing ? over + dt : over) : 0; // seconds since the loop reached its last frame (Loop off): the people outside the fence walk on
  if (mh && mh.walkers.length === props.walkers.length) { const on = fr2w(s); let seen = 0; for (const W of props.walkers) W.g.visible = false; // and the film's people outside the fence stand in for the page's own
    for (const w of mh.walkers) { w.root.visible = on; if (on) { w.pose((s + over) * 60); w.hip(hipV).project(cam); if (Math.abs(hipV.x) < 1.15 && Math.abs(hipV.y) < 1.15 && hipV.z < 1) seen++; } }
    walkDone = over > 0 && (seen === 0 || over > 40); } // they have all walked out of the picture (or 40 s have gone by)
  else walkDone = over > 0;
  const tx = homeLanded ? b + homeClock * P.loopRate : HOMEONLY ? t : clockAt(s).tx; // the home: time runs on after landing // during the hold on the last frame the camera stays put but time runs on, so the dissolve can finish
  stepClay(dt); placeSurface(tx); upLightNow(); clayBounce(tx);
  if (!HOMEONLY) squashBall(t, s); shadeBall(); soilU.uSoil.value = fibreMat.uniforms.soil.value = (P.ball.soil ?? 0) * clayShare(); fibreMat.uniforms.soilCol.value.copy(soilU.uSoilCol.value); // v2
  { const d = cam.position.distanceTo(ball.getWorldPosition(fibreAt)), px = R / (d * Math.tan(cam.fov * Math.PI / 360)) * renderer.domElement.height / 2; fibres.visible = P.ball.hair > 0 && px > 4; } // a ball under 4 px across: its 220,000 fibres can't be seen, so they aren't drawn
  CU.uScan.value = detailTex.value && scanNor.value ? (P.clay.scan ?? 0) : 0;
  { const k = P.grass.sheen ?? 0; GU.uStripe.value = 0.09 * k * P.grass.stripes; GU.uSheen.value = 0.35 * k; GU.uThatch.value = 0.35 * k * grassShare(); }
  const gs = grassShare(); if (!BLADES) blades.fade(0); else { if (gs > 0) { buildBlades(); blades.at(tx); } else if (blades.built && UI.loop === false && tx > grassEnd()) blades.free(); blades.fade(gs); } // Loop off (as on the site): past the grass the blades are let go for good. Loop on keeps them, so each round doesn't stall half a second rebuilding them
  tRead.textContent = stamp(more ? g : s);
  if (UI.playing) scrub.value = Math.round(more ? g / more.L * 1000 : s / C.L * 1000);
  home.update(homeLanded ? dt : 0, sun.position.clone().sub(sun.target.position).normalize());
  home.backdrop();
  if (lens) { lens.render({ dt, cut: lensS == null || Math.abs(s - lensS) > 0.1, close: closeW(t), focus: cam.position.distanceTo(ball.position) }); lensS = s; }
  else renderer.render(scene, cam);
};

applyAll();
window.__paint.apply = applyAll; // after changing a value in __paint.P by hand
window.__paint.runOn = (pl, rk, t) => pl.runPose({ ...P.opp, show: true }, P.player, rk, t, oppPath, T.ballAt); // the far player's run, at loop time t, on any player (the catalog shows it on the near one)
window.__paint.oppPath = oppPath;
showGroup();
if (new URLSearchParams(location.search).has('more')) { // the loop with the additions in: the values are the ones saved by /landing/tune.html
  const m = makeMore({ T, loopRate: P.loopRate, S1: () => clock().S1, clockOf, slowStart: () => slowWin().ts });
  moreX = { ...MORE_DEFAULTS }; try { const r = await fetch('/landing/more.json', { cache: 'no-store' }); if (r.ok) moreX = { ...moreX, ...(await r.json()) }; } catch {}
  m.set(moreX); g = 0; more = m;
  Object.defineProperties(window.__paint.clock, { L: { get: () => more.L }, S1: { get: () => more.gOf(clock().S1) }, s: { get: () => g, set: (v) => { g = Math.max(0, Math.min(more.L, +v || 0)); setPlaying(false); } },
    bounceS: { get: () => more.gOf(clockOf(bounceInfo().t)) }, fade: { get: () => moreX.fade }, marks: { get: () => more.info.marks } }); // for the page around the loop (landing/): its seconds are the ones with the additions in
  window.__paint.clock.again = () => { g = 0; setPlaying(true); };
  Object.defineProperties(window.__paint, { more: { get: () => moreX, set: (v) => { moreX = { ...MORE_DEFAULTS, ...(v || {}) }; more.set(moreX); } }, moreInfo: { get: () => more.info } });
}
if (ballDressed) await ballDressed;
setPlaying(UI.playing);
layout();
status('ready');
window.__paint.ready = true; // the players may still be on their way: see cast[k].ready
// The viewer has its own page, /catalog/ (viewer.js): it loads the ball, the player and the racket alone, and none of this file.
