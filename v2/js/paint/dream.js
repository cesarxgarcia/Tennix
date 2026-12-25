// Tennix · v2 · the dream world round the court (?dream): terrace, lake, plants, see-through fence, paths.
// Built in Blender by code, packed by dream/live/tools/export.py, listed in v2/dream/manifest.json, drawn here.
//
// ONE CALL:   const dream = await makeDream(ctx)      (it returns as soon as the list is read; nothing waits for files)
//   ctx = {
//     scene, renderer, cam, sun,   REQUIRED. The page's own THREE.Scene, WebGLRenderer, PerspectiveCamera and the sun
//                                  (DirectionalLight; its direction is read every frame, never changed).
//     THREE,                       optional: the page's three (the import below is the same copy, through the import map).
//     club,                        optional: Club.group of club.js (today's fence, windscreens, posts, light poles, trees,
//                                  far dome). Hidden whole while the dream is on. Not given: found by its shape.
//     ground,                      optional: the 600 m lawn (paint.js `ground`). Hidden while the dream is on. Not given: found.
//     time,                        optional: () => seconds on the loop's own clock (ripples then stand still on a paused
//                                  frame, so stills repeat). Not given: the wall clock.
//     base,                        optional: folder of the dream files, default 'dream/' (v2/dream/).
//     manifest,                    optional: a file name inside base (default 'manifest.json') or the list itself, as an object.
//   }
//   dream = { group, state ('loading' | 'first' | 'in'), ready0 (promise: all of phase 0 is in the picture),
//             ready (promise: everything is), stats(), seen(), off(), on() }
//   off() puts today's world back exactly (fence, trees, lawn, baked shade, camera far); on() switches the dream on again.
//
// The hook in paint.js (one line, after `window.__paint = {…}`; the director arranges it):
//   if (new URLSearchParams(location.search).has('dream')) import('./dream.js').then((M) => M.makeDream({ THREE, scene, renderer, cam, sun, club: club.group, ground, time: () => s })).then((d) => { window.__paint.dream = d; });
//
// What it does not touch: the court and its three surfaces, lines, net, chair, benches, bags, players, ball, walkers,
// the sky picture, the sun, the lens. It reads the sky picture (scene.background) for the haze and the water.
//
// THE LIST (v2/dream/manifest.json), all lengths in metres, page axes (y up, x across the court, z along it):
//   { "far": 2500,                     camera far plane while the dream is on (the page's is 600; the lake needs more)
//     "haze": { "D": 900, "k": 1 },    air: a thing D metres off is 63% the sky's colour at the horizon in that direction
//     "water": { "body": "#354755", "mirror": 0.35, "lanes": 0.16, "flecks": 0.5, "ripple": 0.03, "sky": 0.4, "skyTint": [0.75, 1, 1.3] },   the lake: its own colour as it should reach the screen before the lens's grade, how much of the far picture it mirrors, wind lanes, flecks from above
//     "leaf": { "fill": 0.8, "floor": 0.35, "thru": 0.5, "sheen": 0.03 },   sky light on leaves (fill x the sky's mean colour), least baked shade, sun through the leaf, a sheen that is not the leaf's colour
//     "fill": 0.5,                     the same sky light on the dream's lit ground, stone and paint (their shade would be black on screen without it)
//     "shade": "shade.webp",           the court's baked shade (replaces court/light.webp: same frame, see pipeline.md);
//                                      left out = no baked shade on the court at all (today's trees are gone)
//     "backdrop": [{ "file": "far.webp", "az": [-75, 75], "el": [-3, 23], "centre": [0, 1.7, 5], "reflect": true }],
//     "decals": [{ "file": "shade.webp", "at": [x, y, z], "size": 21, "heading": 0, "dark": 0.6, "clip": [[x, z], …] }],   ground shade pictures laid flat, one draw each; "clip": only inside this outline
//                                      a picture on a piece of a dome, behind everything: az degrees from -z toward +x
//     "assets": [{ "id": "hedge",      one packed file (.dpk, see export.py) or a .glb
//                  "file": "hedge.dpk",
//                  "lod": [{ "file": "tree_a.dpk", "to": 45 }, { "file": "tree_b.dpk" }],   instead of "file": chosen ONCE,
//                                      by each copy's distance from the court's fence line (the cameras never leave it): no popping
//                  "phase": 0,         0 = in the picture on the first frame; 1 = may land later (it dissolves in over 0.5 s)
//                  "cast": false,      throws real-time shade (drawn again into the sun's map every frame; only within 24 m of the middle)
//                  "receive": true,    takes the players' and walkers' real-time shade
//                  "far": false,       true for anything further than about 200 m (mountains, the far shore): drawn behind the solid
//                                      world without writing depth, so the lens's contact shading leaves it alone
//                  "order": -1,        far things only: who is drawn first (lowest first). Left out: a far lake -3, the backdrop picture -2, far land -1
//                  "split": false,     many copies: one draw per quarter of the compass, so the quarters behind the camera are skipped
//                  "fade": [70, 170],  water only: the sheet thins out between these distances from the camera (a near cove under the far picture's painted lake)
//                  "fog": true,        false = no air added by the page (far layers arrive with their haze painted in); otherwise the page's own
//                                      fog, as the court takes it. "haze": { "D": 900, "k": 1 } on the manifest or on one asset swaps the page's fog
//                                      for haze towards the sky's own colour at the horizon in that direction (for far geometry with no haze painted in)
//                  "instances": [[x, y, z, headingDeg, scale(, sy, sz)], …] }] }     heading: turn about y, anticlockwise from above
// The copies can also be written in the layout's own words (dream/layout/layout.json), under the same names, pasted as they are:
//   "items": [{ "at": [x, y, z], "h": 15, "r": 1 }, …]   each copy scaled so the file's height is h and its half width r
//   "at": [[x, z], …], "y": -6                           copies at the file's own size;   or one "at": [x, y, z] with "h" and "r"
// An asset with none of them stands once at the origin (things built in place: terrace, rock, the lake). The asset's "id" is the layout element's id.
// A material's kind decides how it is drawn: "std" (lit live: colour, roughness, normal, vertex colour as baked shade), "baked"
// (the cheapest: colour x the light Blender baked into the vertex colours, nothing worked out per pixel but the air), "leaf"
// (cut-out that keeps its cover with distance), "chain" (see-through wire mesh worked out per pixel, never a texture),
// "water" (ripples, the sky and the backdrop mirrored, fresnel). All of them get the same air.
import * as THREE3 from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const Q = new URLSearchParams(location.search), BASE = new URL('../../dream/', import.meta.url).href;
const RW = 9.145, RL = 18.285; // the fence line: the court plus its run-off (paint.js RW, RL)
const early = Q.has('dream') ? fetch(BASE + 'manifest.json').then((r) => r.ok ? r.json() : null).catch(() => null) : null; // asked for the moment this file is read

// ---------- the air and the dissolve, added to every dream material
const HAZE_PARS = `varying vec3 vDw; uniform sampler2D tHorizon; uniform mat3 uSkyRot; uniform float uSkyI, uHazeD, uHazeK, uEase;
float dHash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;
const HAZE = `{ vec3 hv = vDw - cameraPosition; float hd = length(hv), hf = uHazeK * (1.0 - exp(-hd / uHazeD)); vec3 hr = uSkyRot * (hv / hd);
  vec3 hz = texture2D(tHorizon, vec2(atan(hr.z, hr.x) * 0.15915494 + 0.5, 0.5)).rgb * uSkyI; // the sky picture where it meets the land, in this direction
  gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(hz, 1.0)).rgb, hf); }`;
const EASE = 'if (uEase < 1.0 && dHash(gl_FragCoord.xy) >= uEase) discard; // a late file dissolves in';
const VPOS = `#include <project_vertex>
  { vec4 dwp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    dwp = instanceMatrix * dwp;
  #endif
  vDw = (modelMatrix * dwp).xyz; }`;
// air: 'scene' = the page's own fog, as the court takes it (the default for near things); 'own' = haze towards the sky's own
// horizon colour in that direction (manifest or asset "haze"); 'none' = no air added at all ("fog": false: far layers whose haze is painted in)
function dress(mat, U, key, more, air = 'scene') {
  const before = mat.onBeforeCompile; mat.fog = air === 'scene';
  mat.onBeforeCompile = (sh, r) => { if (before) before.call(mat, sh, r); Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDw;').replace('#include <project_vertex>', VPOS);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HAZE_PARS).replace('void main() {', 'void main() {\n' + EASE);
    if (air !== 'scene') sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', air === 'own' ? HAZE : '');
    if (more) more(sh); };
  mat.customProgramCacheKey = () => 'dream-' + key + '-' + air; return mat;
}

// ---------- chain link: two families of wire at 45°, each a row of pulses. The share of a pixel a wire covers is
// worked out exactly (the pulse row summed over the pixel's own width), so a wire thinner than a pixel is a faint even
// tone, never a row of dots that crawls, and far off the mesh settles at its true cover (about 11%) instead of vanishing.
const CHAIN_PARS = `varying vec3 vCo; varying vec3 vCn; uniform float uPitch, uWire;
float cPulse(float x, float w) { return floor(x) * w + min(fract(x), w); }
float cBand(float x, float w) { float f = max(fwidth(x), 1e-5); x += 0.5 * w; return (cPulse(x + 0.5 * f, w) - cPulse(x - 0.5 * f, w)) / f; }`;
const CHAIN = `#include <map_fragment>
  { vec3 cn = normalize(vCn), ct = abs(cn.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), cn)); // along the panel, whichever way it stands
    vec2 cq = vec2(dot(vCo, ct), abs(cn.y) > 0.95 ? vCo.z : vCo.y) * 0.70710678 / uPitch; float cw = uWire / uPitch;
    float ca = cBand(cq.x + cq.y, cw), cb = cBand(cq.x - cq.y, cw); diffuseColor.a *= 1.0 - (1.0 - ca) * (1.0 - cb); }`;

// ---------- water: an opaque sheet (it writes depth, so the lens treats it like any surface). Ripples are two layers of
// one small normal picture made here, sliding across each other; the mirror image is the sky picture itself, looked up
// in the mirrored direction (and the backdrop picture, where there is one); how much mirror is fresnel.
const WATER_VS = `varying vec3 vDw; varying vec3 vCol;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vDw = w.xyz; vCol = vec3(0.0);
  #ifdef USE_COLOR
    vCol = color;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w; }`;
const WATER_FS = `${HAZE_PARS}
varying vec3 vCol; uniform sampler2D tSky, tRip, tBack; uniform float uTime, uLod, uF0, uRip, uBackOn; uniform vec4 uBack; uniform vec2 uSize; uniform vec2 uDrift;
uniform vec3 uDeep, uShallow, uSunDir, uSunCol, uAmb, uBody, uTint; uniform float uBodyOn, uMirror, uLane, uRipShade; uniform vec3 uSkyK; uniform vec2 uLook; uniform vec2 uFade;
vec2 skyUv(vec3 d) { return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); }
void main() { ${EASE}
  vec3 V = cameraPosition - vDw; float dist = length(V); V /= dist;
  vec2 p = vDw.xz; float t = uTime;
  float calm = smoothstep(25.0, 420.0, dist); // far off a pixel holds many ripples: they are taken from the picture's smaller copies and flattened, or the sheet sparkles
  vec3 a = texture2D(tRip, p / uSize.x + uDrift * t, calm * 2.5).xyz * 2.0 - 1.0, b = texture2D(tRip, p.yx / uSize.y - uDrift.yx * t * 1.31 + 0.37, calm * 2.5).xyz * 2.0 - 1.0;
  vec3 c = texture2D(tRip, p / (uSize.x * 9.0) + uDrift * t * 0.2).xyz * 2.0 - 1.0; // gusts: where the wind roughens the sheet and where it lies smooth
  float gust = 0.55 + 0.9 * smoothstep(-0.25, 0.35, c.x + c.y);
  float rip = uRip * gust * mix(1.0, 0.3, calm);
  vec3 N = normalize(vec3((a.x + b.x) * rip, 1.0, (a.y + b.y) * rip));
  vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.002; R = normalize(R);
  float F = uF0 + (1.0 - uF0) * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  // what the sheet mirrors: the sky as it is on screen, smeared upward (three looks, two above the true one: a rippled sheet mirrors higher, darker sky than a flat one), at "sky" of its strength and tinted (measured in the page against the land's join colours: the sky's horizon band is pale grey, real water under it is not)
  vec3 Ru = normalize(vec3(R.x, R.y * 1.5 + 0.02, R.z)), Rd = normalize(vec3(R.x, R.y * 2.2 + 0.05, R.z)); float sl = uLod + 1.0 + 2.0 * calm;
  vec3 sky = (textureLod(tSky, skyUv(uSkyRot * R), sl).rgb * 0.5 + textureLod(tSky, skyUv(uSkyRot * Ru), sl).rgb * 0.3 + textureLod(tSky, skyUv(uSkyRot * Rd), sl).rgb * 0.2) * uSkyI * uSkyK;
  if (uBackOn > 0.5) { vec2 bu = vec2((atan(R.x, -R.z) - uBack.x) / (uBack.y - uBack.x), (asin(normalize(vec3(R.x, R.y * uLook.x + uLook.y, R.z)).y) - uBack.z) / (uBack.w - uBack.z)); // uLook (manifest water.look, [1.5, 0.02] = as Ru): how far up the far picture the mirror reads per unit of depth, and its lift // the far shore and the mountains, upside down: weak, tinted, read above the horizon only (below it the far picture holds painted water)
    float e0 = -uBack.z / (uBack.w - uBack.z);
    if (bu.x > 0.0 && bu.x < 1.0 && bu.y > e0 && bu.y < 1.0) { vec4 bk = texture2D(tBack, bu, 2.0); sky = mix(sky, bk.rgb * 0.7 * uTint, bk.a * uMirror * smoothstep(e0, e0 + 0.03, bu.y)); } }
  vec3 body = mix(uDeep, uShallow, vCol.r) * (uAmb + uSunCol * max(uSunDir.y, 0.0) * 0.318); // the water's own colour, lit from above
  #ifdef TONE_MAPPING
    body = toneMapping(body);
  #endif
  if (uBodyOn > 0.5) body = uBody; // or the colour the manifest names, as it should come out on screen before the lens's grade
  float near = 1.0 - smoothstep(60.0, 300.0, dist);
  body *= 1.0 + uRipShade * near * (a.x + b.y + 0.6 * (a.y - b.x)); // seen from above the ripples show as light and dark flecks, to 300 m
  vec2 lp = vec2(p.x * 0.966 + p.y * 0.259, p.y * 0.966 - p.x * 0.259); vec3 ln = texture2D(tRip, lp / vec2(830.0, 96.0) + 0.21).xyz * 2.0 - 1.0, ln2 = texture2D(tRip, lp / vec2(2300.0, 210.0) + 0.63).xyz * 2.0 - 1.0;
  float lane = 1.0 + uLane * clamp((ln.x + ln.y) * 1.6 + (ln2.x - ln2.y) * 1.2, -1.0, 1.0); // wind lanes: long streaks, 10 to 50 m deep, hundreds of metres long
  vec3 col = mix(body, sky, F) * lane;
  col += uSunCol * 0.02 * pow(max(dot(R, uSunDir), 0.0), 900.0) * 40.0; // the sun's glitter on the ripples
  gl_FragColor = linearToOutputTexel(vec4(col, 1.0));
  ${HAZE}
  if (uFade.y > 0.0) gl_FragColor.a = 1.0 - smoothstep(uFade.x, uFade.y, dist); // a near sheet (asset "fade": [from, to] metres) thins out into the far picture's own water
}`;
// ripples that tile: 22 small waves, each a whole number of turns across the tile
function rippleTex(T) { const n = 256, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4); let s = 9;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let k = 0; k < 22; k++) { const f = 2 + Math.floor(r() * 9), an = (r() - 0.5) * 2.4, kx = Math.round(f * Math.cos(an)), ky = Math.round(f * Math.sin(an)), ph = r() * 6.283, am = 1 / Math.hypot(kx, ky, 1) ** 1.15;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = (kx * x + ky * y) / n * 6.2831853 + ph; h[y * n + x] += am * (Math.sin(q) + 0.35 * Math.sin(2 * q + 1.3)); } } // the second term sharpens the crests
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    d[i * 4] = Math.max(0, Math.min(255, 127.5 - dx * 300)); d[i * 4 + 1] = Math.max(0, Math.min(255, 127.5 - dy * 300)); d[i * 4 + 2] = 255; d[i * 4 + 3] = 255; }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; }

// ---------- a packed file: gzip of [head length][head, JSON][numbers], the way court/trees.bin and props.bin are made
// A file is asked for once, however many things use it. The page that shows the loop (landing/court-dreamy.html) may have asked for the world's files
// already, before any of the loop's code was in: what it started is in window.__dreamPre, by address, and is taken from there.
const got = new Map();
function grab(url, tally) { if (!got.has(url)) got.set(url, (async () => { const pre = window.__dreamPre && window.__dreamPre[url]; let b = pre ? await pre : null; if (pre) delete window.__dreamPre[url];
  if (!b) { const r = await fetch(url); if (!r.ok) throw new Error(url.split('/').pop() + ' ' + r.status); b = await r.arrayBuffer(); } tally.bytes += b.byteLength; tally.files.push([url.split('/').pop(), b.byteLength]); return b; })());
  return got.get(url); }
async function unpack(buf) { const b = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true);
  return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, at: 4 + n }; }

export async function makeDream(ctx) {
  const T = ctx.THREE || THREE3, { scene, renderer, cam, sun } = ctx, base = ctx.base ? new URL(ctx.base, location.href).href : BASE;
  const tally = { bytes: 0, files: [], tris: 0, draws: 0, textures: [], t0: performance.now(), first: null, all: null };
  const preM = typeof ctx.manifest === 'string' && window.__dreamPre && window.__dreamPre['@' + base + ctx.manifest], man = ctx.manifest && typeof ctx.manifest === 'object' ? ctx.manifest : (preM && await preM) || await (ctx.manifest || !early ? fetch(base + (ctx.manifest || 'manifest.json')).then((r) => r.json()) : early);
  if (!man) throw new Error('dream: no manifest');
  const group = new T.Group(); group.name = 'dream'; scene.add(group);

  // ----- shared numbers every dream material reads
  const one = new T.DataTexture(new Uint8Array([200, 213, 224, 255]), 1, 1); one.colorSpace = T.SRGBColorSpace; one.needsUpdate = true; // until the sky is in: the page's own fog colour
  const SH = { tHorizon: { value: one }, uSkyRot: { value: new T.Matrix3() }, uSkyI: { value: 1 }, uHazeD: { value: man.haze?.D ?? 900 }, uHazeK: { value: man.haze?.k ?? 1 } };
  const airOf = (a) => a.fog === false ? 'none' : (a.haze || man.haze) ? 'own' : 'scene';
  // leaves: sky light on every face (the page's own sky colour, more on faces that look up), a floor under the shade baked into the vertex
  // colours, and sun that comes round the edge of a crown a little, yellow-green. manifest "leaf": { fill, floor, thru, sheen, sky: [r, g, b] }
  // fill 0.8 = four fifths of the sky's mean colour, measured in the page with round 2's leaf pictures (under 2% of any crown pure black, shade #152413 to #223320).
  // The page's film curve and grade send anything under 1.5% of white to black: that is why leaves need this and a sheen at all
  const LF = { uLeafSky: { value: new T.Vector3(0.1, 0.13, 0.17) }, uLeafFloor: { value: man.leaf?.floor ?? 0.35 }, uLeafThru: { value: man.leaf?.thru ?? 0.5 }, uLeafSheen: { value: man.leaf?.sheen ?? 0.03 } }, TH = { uViewH: { value: 800 } }, SF = { uStdSky: { value: new T.Vector3() } }, V2 = new T.Vector2(), skyMean = new T.Vector3(0.24, 0.3, 0.4), leaf = { fill: man.leaf?.fill ?? 0.8, ground: man.fill ?? 0.5, u: LF };
  const W = { tSky: { value: one }, tRip: { value: null }, tBack: { value: one }, uBackOn: { value: 0 }, uBack: { value: new T.Vector4() }, uTime: { value: 0 }, uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Vector3(1, 1, 1) }, uAmb: { value: new T.Vector3(0.3, 0.35, 0.4) } };
  const eases = []; // [uniform, seconds left to wait]

  // ----- today's world out of the picture (and back again with off())
  const find = { club: () => ctx.club || scene.children.find((o) => o.isGroup && o !== group && o.children.some((k) => k.isInstancedMesh) && o.children.some((k) => k.isMesh && k.material && k.material.alphaMap && k.geometry.type === 'PlaneGeometry')),
    ground: () => ctx.ground || scene.children.find((o) => o.isMesh && o.geometry.type === 'ShapeGeometry') };
  const old = { club: null, ground: null, LU: null, tBaked: null, far: cam.far }; let on = false, shade = null;
  function bakedUniforms() { // court3.js keeps the court's baked shade in two numbers all three courts share; they are reachable once a court has been drawn
    let u = null; scene.traverse((o) => { if (u || !o.isMesh || !o.material || Array.isArray(o.material)) return; const p = renderer.properties.get(o.material); if (p && p.uniforms && p.uniforms.tBaked && p.uniforms.uIn) u = p.uniforms; }); return u; }
  function hold() { // every frame: cheap, and it wins over files of today's world that land late
    if (!on) return;
    if (!old.club) old.club = find.club(); if (old.club && old.club.visible) old.club.visible = false;
    if (!old.ground) old.ground = find.ground(); if (old.ground && old.ground.visible) old.ground.visible = false;
    if (!old.LU) { const u = bakedUniforms(); if (u) old.LU = { tBaked: u.tBaked, uIn: u.uIn }; }
    if (old.LU) { const L = old.LU; if (L.tBaked.value !== shade) { old.tBaked = L.tBaked.value; if (shade) L.tBaked.value = shade; } // court/light.webp may land after this: it is put aside again
      const want = shade ? 1 : 0; if (L.uIn.value !== want) L.uIn.value = want; }
    if (man.far && cam.far !== man.far) { cam.far = man.far; cam.updateProjectionMatrix(); }
  }
  function off() { on = false; group.visible = false; if (old.club) old.club.visible = true; if (old.ground) old.ground.visible = true;
    if (old.LU && old.tBaked) { old.LU.tBaked.value = old.tBaked; old.LU.uIn.value = old.tBaked.image && old.tBaked.image.width > 1 ? 1 : 0; }
    if (cam.far !== old.far) { cam.far = old.far; cam.updateProjectionMatrix(); } }
  function turnOn() { on = true; group.visible = true; hold(); }

  // ----- the sky picture: its horizon as a strip (for the air), itself (for the water)
  let lastBg = null;
  function readSky() { const bg = scene.background; if (!bg || !bg.isTexture || !bg.image || bg === lastBg) return; lastBg = bg;
    try { const cv = document.createElement('canvas'), w = 256, h = 128; cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(bg.image, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h).data, row = new Uint8Array(w * 4), y0 = Math.round(h / 2 - 5), y1 = Math.round(h / 2 - 1); // 1.4° to 7° above the horizon
      for (let x = 0; x < w; x++) { let r = 0, gg = 0, b = 0, n = 0; for (let dx = -3; dx <= 3; dx++) for (let y = y0; y <= y1; y++) { const i = (y * w + (x + dx + w) % w) * 4; r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++; } row.set([r / n, gg / n, b / n, 255], x * 4); }
      if (!man.leaf?.sky) { const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; let r = 0, gg = 0, b = 0, n = 0;
        for (let y = 2; y < h / 2 - 2; y++) { const k = Math.cos((0.5 - (y + 0.5) / h) * Math.PI); for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; r += lin(px[i]) * k; gg += lin(px[i + 1]) * k; b += lin(px[i + 2]) * k; n += k; } } skyMean.set(r / n, gg / n, b / n); }
      const t = new T.DataTexture(row, w, 1, T.RGBAFormat); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; SH.tHorizon.value = t; W.tSky.value = bg;
    } catch (e) { console.warn('dream sky', e); } }

  // ----- one thing drawn every frame keeps the numbers current (no hook into the page's loop is needed)
  const E = new T.Euler(), M4 = new T.Matrix4(); let last = performance.now();
  const pulse = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  pulse.frustumCulled = false; pulse.name = 'dream-pulse'; scene.add(pulse); let stamp = -1;
  pulse.onBeforeRender = () => { const f = renderer.info.render.frame; if (f === stamp) return; stamp = f; const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    hold(); readSky();
    TH.uViewH.value = renderer.getDrawingBufferSize(V2).y; if (man.leaf?.sky) skyMean.set(...man.leaf.sky); LF.uLeafSky.value.copy(skyMean).multiplyScalar(leaf.fill * (scene.backgroundIntensity ?? 1)); SF.uStdSky.value.copy(skyMean).multiplyScalar(leaf.ground * (scene.backgroundIntensity ?? 1));
    E.copy(scene.backgroundRotation); E.x *= -1; E.y *= -1; E.z *= -1; SH.uSkyRot.value.setFromMatrix4(M4.makeRotationFromEuler(E)); SH.uSkyI.value = scene.backgroundIntensity ?? 1; // the turn three gives the sky picture
    W.uTime.value = ctx.time ? ctx.time() : now / 1000; W.uSunDir.value.copy(sun.position).sub(sun.target.position).normalize();
    W.uSunCol.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sun.intensity); W.uAmb.value.setScalar(0.42 * (scene.environmentIntensity ?? 1) * 1.7);
    for (let i = eases.length - 1; i >= 0; i--) { const e = eases[i]; e.u.value = Math.min(1, e.u.value + dt / 0.5); if (e.u.value >= 1) { e.done(); eases.splice(i, 1); } } };

  // ----- textures: decoded off the page's thread, sent to the card when they land (not on the frame that first shows them)
  const texes = new Map();
  const tex = (file, srgb, repeat = true) => { const k = file + srgb; if (!texes.has(k)) texes.set(k, (async () => { const buf = await grab(base + file, tally), bm = await createImageBitmap(new Blob([buf]), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const t = new T.Texture(bm); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; renderer.initTexture(t); tally.textures.push([file, bm.width, bm.height]); return t; })()); return texes.get(k); };

  // ----- materials
  async function material(m, U, tag, air) {
    const col = new T.Color().setRGB(...(m.color || [0.5, 0.5, 0.5]), T.LinearSRGBColorSpace), side = m.twoSided ? T.DoubleSide : T.FrontSide;
    if (m.kind === 'water') { if (!W.tRip.value) W.tRip.value = rippleTex(T); const wt = man.water || {}; // "water": { body '#rrggbb', mirror, lanes, flecks, ripple, tint } in the manifest overrides the pack's own
      if (wt.ripple != null) m = { ...m, ripple: wt.ripple };
      const mat = new T.ShaderMaterial({ uniforms: { ...SH, ...W, uEase: U.uEase, uHazeD: U.uHazeD, uHazeK: air === 'own' ? U.uHazeK : { value: 0 } /* water never takes the scene fog: it mirrors the far picture, whose haze is painted in */, uLod: { value: m.lod ?? 2.5 }, uF0: { value: wt.f0 ?? m.f0 ?? 0.02 } /* manifest water.f0: how much the sheet mirrors looked at straight down */, uRip: { value: m.ripple ?? 0.055 }, uSize: { value: new T.Vector2(...(m.size || [3.1, 7.3])) }, uDrift: { value: new T.Vector2(...(m.drift || [0.021, 0.013])) },
        uDeep: { value: new T.Vector3(...(m.deep || [0.012, 0.045, 0.05])) }, uShallow: { value: new T.Vector3(...(m.shallow || [0.05, 0.16, 0.14])) },
        uBodyOn: { value: wt.body ? 1 : 0 }, uBody: { value: new T.Color(wt.body || '#354755') }, uTint: { value: new T.Vector3(...(wt.tint || [0.72, 1.0, 1.08])) }, uMirror: { value: wt.mirror ?? 0.35 }, uLook: { value: new T.Vector2(...(wt.look || [1.5, 0.02])) }, uLane: { value: wt.lanes ?? 0.16 }, uRipShade: { value: wt.flecks ?? 0.5 }, uSkyK: { value: new T.Vector3(...(wt.skyTint || [0.75, 1, 1.3])).multiplyScalar(wt.sky ?? 0.4) }, uFade: { value: new T.Vector2(0, 0) } }, vertexShader: WATER_VS, fragmentShader: WATER_FS, vertexColors: !!m.vcol, side });
      return mat; }
    const o = { color: col, roughness: m.rough ?? 0.8, metalness: m.metal ?? 0, side, vertexColors: !!m.vcol };
    const [map, nrm, orm] = await Promise.all([m.map ? tex(m.map, true) : null, m.normalMap ? tex(m.normalMap, false) : null, m.ormMap ? tex(m.ormMap, false) : null]);
    if (map) o.map = map; if (nrm) { o.normalMap = nrm; o.normalScale = new T.Vector2(m.normalScale ?? 1, m.normalScale ?? 1); } if (orm) { o.roughnessMap = orm; o.metalnessMap = orm; o.roughness = 1; o.metalness = m.metal ? 1 : 0; }
    if (m.kind === 'baked') { // its light was worked out in Blender and lies in the vertex colours (1 = full sun and sky): no lamp, no shade map, no sky lookup per pixel
      const bo = { color: col.multiplyScalar(m.gain ?? 2), side, vertexColors: !!m.vcol, toneMapped: !m.display }; if (map) bo.map = map; return dress(new T.MeshBasicMaterial(bo), U, 'baked', null, air); }
    // "thin": a wire's radius in metres. It is never drawn thinner than 2 px: what it would lose in width it loses in cover instead, so a far wire is a faint whole line, not dashes
    if (m.thin) { const mat = new T.MeshStandardMaterial({ ...o, transparent: true, depthWrite: false });
      return dress(mat, { ...U, uThin: { value: m.thin }, uViewH: TH.uViewH }, 'thin', (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uThin, uViewH; varying float vThin;').replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec4 tp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            tp = instanceMatrix * tp;
          #endif
          float px = -(modelViewMatrix * tp).z * 2.0 / (projectionMatrix[1][1] * uViewH), k = max(uThin, 1.0 * px); transformed += normalize(objectNormal) * (k - uThin); vThin = uThin / k; }`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vThin;'); }, air); }
    if (m.kind === 'chain') { const mat = new T.MeshStandardMaterial({ ...o, roughness: m.rough ?? 0.9, metalness: 0, envMapIntensity: 0.4, side: T.DoubleSide, transparent: true, depthWrite: false }), CU = { uPitch: { value: m.pitch ?? 0.05 }, uWire: { value: m.wire ?? 0.003 } };
      return dress(mat, { ...U, ...CU }, 'chain', (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCo; varying vec3 vCn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCo = position; vCn = normal;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CHAIN_PARS).replace('#include <map_fragment>', CHAIN); }, air); }
    if (m.kind === 'leaf' || m.alpha === 'test') { const mat = new T.MeshStandardMaterial({ ...o, side: T.DoubleSide, alphaTest: m.cutoff ?? 0.5, alphaToCoverage: true });
      // a cut-out's small copies lose cover (a far hedge thins out, then goes): each step down adds a quarter back
      return dress(mat, { ...U, ...LF }, 'leaf', (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLeafSky; uniform float uLeafFloor, uLeafThru, uLeafSheen;')
        .replace('#include <color_fragment>', `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
          { vec3 vc = vColor.rgb; float vl = dot(vc, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb *= vc * (sqrt(vl * vl + uLeafFloor * uLeafFloor) / max(vl, 1e-3)); } // baked shade never under the floor
        #endif`)
        // the normals of leaf cards are bent toward the outside of the crown: a card seen from behind keeps that normal (three turns it round)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection;\n#endif')
        .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.split('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );').join(`RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          { float ln = dot(geometryNormal, directLight.direction); reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor) * vec3(0.8, 1.0, 0.35) * uLeafThru * (clamp((ln + 0.6) / 1.6, 0.0, 1.0) - clamp(ln, 0.0, 1.0)); }`))
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          reflectedLight.indirectDiffuse += (material.diffuseColor + uLeafSheen) * uLeafSky * (0.75 + 0.25 * inverseTransformDirection(normal, viewMatrix).y); // the sheen: sky off the leaf's skin, which keeps deep shade blue-green, not black`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
          { vec2 lt = vMapUv * vec2(textureSize(map, 0)); vec2 lx = dFdx(lt), ly = dFdy(lt); diffuseColor.a *= 1.0 + 0.25 * max(0.0, 0.5 * log2(max(dot(lx, lx), dot(ly, ly)))); }
        #endif`); }, air); }
    // lit ground, stone, paint, pots: a little of the sky's mean colour on top of the page's own light. Without it a dark thing in shade (soil under a tree) falls under the film curve's 1.5% and draws black
    return dress(new T.MeshStandardMaterial(o), { ...U, uStdSky: SF.uStdSky }, 'std' + (tag || ''), (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uStdSky;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += (material.diffuseColor + 0.012) * uStdSky;'); }, air);
  }

  // ----- one asset: its file(s), its copies
  const M = new T.Matrix4(), Pv = new T.Vector3(), Qv = new T.Quaternion(), Sv = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const matOf = (i) => { const [x, y, z, h = 0, s = 1, sy, sz] = i; return M.compose(Pv.set(x, y, z), Qv.setFromAxisAngle(UP, h * Math.PI / 180), Sv.set(s, sy ?? s, sz ?? s)).clone(); };
  async function parts(file, U, air) { // -> [{ geo, mat, tris }], with .size = the file's own box [wide, high, deep]
    const buf = await grab(base + file, tally);
    if (/\.glb$/i.test(file)) { const L = new GLTFLoader(); L.setMeshoptDecoder((await import('three/addons/libs/meshopt_decoder.module.js')).MeshoptDecoder); const g = await L.parseAsync(buf, base), out = []; g.scene.updateMatrixWorld(true);
      const done = new Set();
      g.scene.traverse((o) => { if (!o.isMesh) return; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); if (!done.has(o.material)) { done.add(o.material); dress(o.material, U, 'glb', null, air); } out.push({ geo, mat: o.material, tris: (geo.index ? geo.index.count : geo.attributes.position.count) / 3 }); }); return out; }
    const { head, b, at } = await unpack(buf), A = (C, [o, n]) => new C(b, at + o, n), dir = file.includes('/') ? file.slice(0, file.lastIndexOf('/') + 1) : '' /* a file's pictures lie beside it */, mats = await Promise.all(head.mats.map((m) => material(dir ? { ...m, map: m.map && dir + m.map, normalMap: m.normalMap && dir + m.normalMap, ormMap: m.ormMap && dir + m.ormMap } : m, U, '', air)));
    // a file made smaller by build/page/tools/slim.py (v 2), nothing lost: places and picture places as steps from the corner before (low bytes, then high), the triangle list as
    // "how far back from the newest corner" (0 = the next new one), and no normals where the material is drawn unlit (baked)
    const steps = (o, V, k) => { const B = new Uint8Array(b, at + o, 2 * k * V), raw = new Int16Array(k * V); for (let c = 0; c < k; c++) { let acc = 0; const lo = c * 2 * V, hi = lo + V; for (let j = 0; j < V; j++) { const z = B[lo + j] | (B[hi + j] << 8); acc = (acc + ((z >>> 1) ^ -(z & 1))) | 0; raw[k * j + c] = acc; } } return raw; };
    const out = head.meshes.map((q) => { const geo = new T.BufferGeometry(), raw = q.pz != null ? steps(q.pz, q.verts, 3) : A(Int16Array, q.p), p = new Float32Array(raw.length);
      for (let i = 0; i < p.length; i++) p[i] = q.c[i % 3] + raw[i] / 32767 * q.s; geo.setAttribute('position', new T.BufferAttribute(p, 3)); if (q.n) geo.setAttribute('normal', new T.BufferAttribute(A(Int8Array, q.n), 3, true));
      if (q.u || q.uz != null) { const u = q.uz != null ? new Uint16Array(steps(q.uz, q.verts, 2).buffer) : A(Uint16Array, q.u), f = new Float32Array(u.length); for (let i = 0; i < f.length; i++) f[i] = q.ub[i % 2] + u[i] / 65535 * q.ub[2 + i % 2]; geo.setAttribute('uv', new T.BufferAttribute(f, 2)); }
      if (q.col) geo.setAttribute('color', new T.BufferAttribute(A(Uint8Array, q.col), 3, true));
      if (q.ih) { const C = A(q.iw === 1 ? Uint8Array : q.iw === 2 ? Uint16Array : Uint32Array, q.ih), I = new (q.verts > 65535 ? Uint32Array : Uint16Array)(C.length); let m = 0; for (let j = 0; j < C.length; j++) { const c = C[j]; I[j] = m - c; if (!c) m++; } geo.setIndex(new T.BufferAttribute(I, 1)); }
      else geo.setIndex(new T.BufferAttribute(A(q.i32 ? Uint32Array : Uint16Array, q.i), 1));
      geo.boundingSphere = new T.Sphere(new T.Vector3(...q.bs), q.bs[3]); return { geo, mat: mats[q.mat], tris: q.tris, kind: head.mats[q.mat].kind, thin: !!head.mats[q.mat].thin }; });
    out.size = head.size; return out;
  }
  const assets = {}; // id -> { objects, phase }
  async function asset(a) {
    const U = { ...SH, uEase: { value: a.phase ? 0 : 1 } }, air = airOf(a), holder = new T.Group(); holder.name = 'dream:' + a.id; if (a.haze) { U.uHazeD = { value: a.haze.D ?? 900 }; U.uHazeK = { value: a.haze.k ?? 1 }; }
    const levels = a.lod || [{ file: a.file }], got = levels.map(() => null), load = (li) => got[li] || (got[li] = parts(levels[li].file, U, air));
    // where its copies stand: rows [x, y, z, heading, scale(, sy, sz)], or the layout's own words under the same names: "items": [{ "at": [x, y, z], "h", "r" }]
    // (a copy is scaled so the file's height becomes h and its half width r), "at": [[x, z], …] with "y", or one "at": [x, y, z] with "h", "r"
    let inst = a.instances;
    if (!inst || !inst.length) { const list = a.items || (a.at ? (Array.isArray(a.at[0]) ? a.at.map((q) => ({ at: q })) : [{ at: a.at, h: a.h, r: a.r ?? a.crown_r }]) : []), fit = list.some((q) => q.h || q.r), size = fit ? (await load(0)).size : null;
      inst = list.map((q) => { const at = q.at, sy = q.h && size ? q.h / size[1] : (q.scale ?? 1), sr = q.r && size ? q.r / (Math.max(size[0], size[2]) / 2) : sy; return [at[0], at.length > 2 ? at[1] : (q.y ?? a.y ?? 0), at[at.length - 1], q.heading ?? a.heading ?? 0, sr, sy, sr]; });
      if (!inst.length) inst = [[0, 0, 0, 0, 1]]; }
    const dist = (i) => Math.hypot(Math.max(Math.abs(i[0]) - RW, 0), Math.max(Math.abs(i[2]) - RL, 0)), bins = levels.map(() => []);
    for (const i of inst) { const d = dist(i); bins[Math.max(0, levels.findIndex((l) => l.to == null || d <= l.to))].push(i); }
    await Promise.all(levels.map(async (lv, li) => { if (!bins[li].length) return; const P = await load(li);
      const sets = a.split && bins[li].length > 8 ? [0, 1, 2, 3].map((k) => bins[li].filter((i) => (i[0] >= 0 ? 1 : 0) + (i[2] >= 0 ? 2 : 0) === k)).filter((s) => s.length) : [bins[li]];
      for (const set of sets) for (const p of P) { let o;
        if (set.length === 1) { o = new T.Mesh(p.geo, p.mat); o.matrixAutoUpdate = false; o.matrix.copy(matOf(set[0])); }
        else { o = new T.InstancedMesh(p.geo, p.mat, set.length); set.forEach((i, k) => o.setMatrixAt(k, matOf(i))); o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); o.matrixAutoUpdate = false; }
        const flat = p.kind === 'chain' || p.kind === 'water' || a.far || p.thin; o.castShadow = !!a.cast && !flat; o.receiveShadow = a.receive !== false && p.kind !== 'water' && !a.far; if (p.kind === 'chain') o.renderOrder = 1; if (p.thin) o.renderOrder = 2;
        if (a.fade && p.kind === 'water') { // a near sheet of water that fades out with distance: drawn after the far picture (-2) and before the fence, writing depth
          if (!p.fadeMat) { p.fadeMat = p.mat.clone(); p.fadeMat.uniforms = { ...p.mat.uniforms, uFade: { value: new T.Vector2(a.fade[0], a.fade[1]) }, uMirror: { value: a.mirror ?? p.mat.uniforms.uMirror.value } }; /* "mirror": how much of the far picture this sheet mirrors, where it differs from the lake's */ p.fadeMat.transparent = true; p.fadeMat.depthWrite = true; }
          o.material = p.fadeMat; o.renderOrder = a.order ?? -0.5; }
        if (a.far) { // beyond about 200 m the depth picture is too coarse for the lens's contact shading (it draws dark streaks on far slopes): a far thing is
          // drawn like the dome, after the solid world and without writing depth, its triangles put in order once, furthest first (the cameras stay near the court)
          if (!p.farMat) { p.farMat = p.mat.clone(); p.farMat.onBeforeCompile = p.mat.onBeforeCompile; p.farMat.customProgramCacheKey = p.mat.customProgramCacheKey; p.farMat.transparent = true; p.farMat.depthWrite = false; if (p.mat.isShaderMaterial) p.farMat.uniforms = p.mat.uniforms; /* the water's copy keeps reading the same sky, time and ripples */ }
          o.material = p.farMat; o.renderOrder = a.order ?? (p.kind === 'water' ? -3 : -1); // far things write no depth, so their order is said: the lake first, then the far picture (-2), then far land
          if (set.length === 1) { const g = p.geo.clone(), ix = g.index.array, pos = g.attributes.position, m4 = matOf(set[0]), n = ix.length / 3, key = new Float32Array(n), ord = new Uint32Array(n), v = new T.Vector3();
            for (let t = 0; t < n; t++) { let d = 0; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, ix[t * 3 + k]).applyMatrix4(m4); d += v.x * v.x + v.z * v.z; } key[t] = d; ord[t] = t; }
            ord.sort((x, y) => key[y] - key[x]); const out = new ix.constructor(ix.length); for (let t = 0; t < n; t++) { out[t * 3] = ix[ord[t] * 3]; out[t * 3 + 1] = ix[ord[t] * 3 + 1]; out[t * 3 + 2] = ix[ord[t] * 3 + 2]; }
            g.setIndex(new T.BufferAttribute(out, 1)); o.geometry = g; } }
        o.userData.tris = p.tris * set.length; tally.tris += o.userData.tris; tally.draws++; holder.add(o); } }));
    holder.updateMatrixWorld(true);
    if (a.phase) { try { await renderer.compileAsync(holder, cam, scene); } catch (e) {} // its programs are built before it is shown: no stall on the frame it appears
      const cast = []; holder.traverse((o) => { if (o.castShadow) { cast.push(o); o.castShadow = false; } }); eases.push({ u: U.uEase, done: () => cast.forEach((o) => { o.castShadow = true; }) }); }
    group.add(holder); assets[a.id] = { holder, phase: a.phase || 0 }; return holder;
  }
  // ----- the far picture on its piece of a dome
  async function backdrop(bd, k) { const t = await tex(bd.file, true, false), R = bd.radius ?? 0.85 * (man.far || cam.far) /* far off, so it does not slide against the land as the camera moves */, c = bd.centre || [0, 1.7, 5], [a0, a1] = bd.az.map((v) => v * Math.PI / 180), [e0, e1] = bd.el.map((v) => v * Math.PI / 180);
    const g = new T.SphereGeometry(R, 64, 12, 0, 1, 0, 1), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const a = a0 + uv.getX(i) * (a1 - a0), e = e0 + uv.getY(i) * (e1 - e0); p.setXYZ(i, c[0] + R * Math.sin(a) * Math.cos(e), c[1] + R * Math.sin(e), c[2] - R * Math.cos(a) * Math.cos(e)); }
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, fog: false, depthWrite: false, side: T.DoubleSide })); m.renderOrder = -2; m.frustumCulled = false; m.name = 'dream:backdrop' + k; group.add(m); tally.draws++; tally.tris += 64 * 12 * 2;
    if (bd.reflect) { W.tBack.value = t; W.uBack.value.set(a0, a1, e0, e1); W.uBackOn.value = 1; } }

  // a ground shade picture (black, alpha = the share of the sun stopped) laid flat: for a tree that stands outside the page's shadow box.
  // Picture up = -z, right = +x at heading 0. "dark": how much of the light full shade takes away.
  async function decal(dc, k) { const t = await tex(dc.file, true, false), h = (dc.heading || 0) * Math.PI / 180; let g;
    if (dc.clip) { g = new T.ShapeGeometry(new T.Shape(dc.clip.map(([x, z]) => new T.Vector2(x, z)))); const p = g.attributes.position, uv = g.attributes.uv, c = Math.cos(h), s = Math.sin(h); // only where this ground is: "clip" is its outline [[x, z], …]
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i), dx = x - dc.at[0], dz = z - dc.at[2]; uv.setXY(i, 0.5 + (dx * c - dz * s) / dc.size, 0.5 - (dx * s + dz * c) / dc.size); p.setXYZ(i, x, dc.at[1], z); } }
    else { g = new T.PlaneGeometry(dc.size, dc.size); g.rotateX(-Math.PI / 2); g.rotateY(h); g.translate(...dc.at); }
    // shade multiplies what is under it by a blue-grey (the sky still lights a shaded ground): "tint" is what full shade leaves of each channel, "dark" how much of it
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { map: { value: t }, uTint: { value: new T.Vector3(...(dc.tint || [0.30, 0.36, 0.50])) }, uDark: { value: dc.dark ?? 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 uTint; uniform float uDark; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(vec3(1.0), uTint, texture2D(map, vUv).a * uDark), 1.0); }',
      transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      depthWrite: false, fog: false, toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.name = 'dream:decal' + k; group.add(m); tally.draws++; tally.tris += g.index ? g.index.count / 3 : 2; }

  // ----- go: everything is asked for at once; phase 0 is shown together, phase 1 as each lands
  turnOn();
  const d = { group, state: 'loading', off, on: turnOn, assets, leaf,
    stats: () => ({ bytes: tally.bytes, files: tally.files, tris: Math.round(tally.tris), draws: tally.draws, textures: tally.textures, msFirst: tally.first, msAll: tally.all }),
    // which frames of the loop each asset is inside the camera's view (for choosing phases): call with the frames' camera matrices already applied
    seen: () => { const F = new T.Frustum().setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), out = {}, S = new T.Sphere();
      for (const id in assets) { let v = false; assets[id].holder.traverse((o) => { if (v || !o.isMesh) return; if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); S.copy(o.boundingSphere).applyMatrix4(o.matrixWorld); } else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); S.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); } v = F.intersectsSphere(S); }); out[id] = v; } return out; } };
  const list = man.assets || [], p0 = [], p1 = [];
  if (man.shade) p0.push(tex(man.shade, false, false).then((t) => { t.anisotropy = 8; shade = t; }));
  (man.backdrop || []).forEach((b, k) => p0.push(backdrop(b, k)));
  (man.decals || []).forEach((b, k) => p0.push(decal(b, k)));
  for (const a of list) (a.phase ? p1 : p0).push(asset(a).catch((e) => { console.error('dream asset ' + a.id, e); }));
  group.visible = false; // phase 0 comes in whole, never piece by piece
  d.ready0 = Promise.all(p0).then(() => { group.visible = on; tally.first = Math.round(performance.now() - tally.t0); d.state = 'first'; });
  d.ready = Promise.all([d.ready0, ...p1]).then(() => { tally.all = Math.round(performance.now() - tally.t0); d.state = 'in'; return d; });
  return d;
}
