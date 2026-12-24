// Tennix · v2 · the court rebuilt in Blender (v2/court/build.py), played live. On with ?court=new.
// Far hills and woods are one picture on a dome; near trees are cards with eight lit sides (and one from above, for the
// bird's-eye); the shade of trees, fence and panels lies in one small picture that all three courts read.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
export const NEW = new URLSearchParams(location.search).get('court') === 'new';
const D = 'court/', tl = new THREE.TextureLoader();
const load = (f, srgb) => new Promise((ok) => tl.load(D + f, (t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; ok(t); }, undefined, () => ok(null)));

// the same scans, packed tighter
export const pack = (p) => NEW && !/track_rough/.test(p) ? p.replace('assets/tex/', D).replace('.jpg', '.webp') : p;

// ---------- baked shade: r the sun that gets through, g the open sky
const white = new THREE.DataTexture(new Uint8Array([230, 230, 230, 255]), 1, 1); white.needsUpdate = true;
const LU = { tBaked: { value: white }, uIn: { value: 0 } };
export function bakedShade(mat) {
  if (!NEW) return; const before = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { before.call(mat, sh, r); Object.assign(sh.uniforms, LU);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform sampler2D tBaked; uniform float uIn;\nvoid main() {')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 bk = mix(vec3(1.0), min(texture2D(tBaked, vMapUv).rgb / 0.9, 1.0), uIn);
          bk.r = mix(0.12, 1.0, bk.r); // leaves let some sun through
          reflectedLight.directDiffuse *= bk.r; reflectedLight.directSpecular *= bk.r; reflectedLight.indirectDiffuse *= bk.g; reflectedLight.indirectSpecular *= bk.g; }`); };
}

// ---------- cloth: tied along its hems, bellied between posts, creased at a slant. Same sums as build.py
const hash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const ns = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = (a, b, t) => a + (b - a) * t; return m(m(hash(i, j, s), hash(i + 1, j, s), u), m(hash(i, j + 1, s), hash(i + 1, j + 1, s), u), v) * 2 - 1; };
export function clothGeo(L, H, bays, si, sgn) {
  const nx = Math.round(L / 0.09), ny = 20, g = new THREE.PlaneGeometry(L, H, nx, ny), p = g.attributes.position, tie = L / Math.round(L / 0.46);
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) + L / 2, v = p.getY(i) / H + 0.5, y = v * H, k = s / tie, f = k % 1, mid = 4 * f * (1 - f), b = s / L * bays, bay = Math.min(bays - 1, Math.floor(b)), q = b - bay;
    const am = 0.012 + 0.048 * hash(bay, 1, si), dr = (0.004 + 0.026 * hash(Math.floor(k), 2, si)) * (hash(Math.floor(k), 3, si) < 0.12 ? 3 : 1) * mid;
    let o = am * Math.pow(Math.sin(Math.PI * q) + 1e-6, 0.8) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, v * 1.02))), 0.7);
    o -= 0.0055 * (Math.exp(-(H - y) / 0.28) + 0.7 * Math.exp(-y / 0.22)) * Math.cos(2 * Math.PI * k);
    o += 0.026 * ns(s * 1.6 + 1.2 * y, y * 0.7, si * 7) * (0.4 + 1.3 * Math.abs(ns(s * 0.5, 0, si + 40))) + 0.006 * ns(s * 9 - 2.2 * y, y * 1.2, si * 3 + 1);
    p.setZ(i, sgn * (0.034 + Math.max(0, o))); p.setY(i, p.getY(i) - dr * v ** 4 + 0.4 * dr * (1 - v) ** 5);
  }
  g.computeVertexNormals(); return g;
}
// bleached in clouds, dirt splashed along the foot
export function clothLook(mat) { const before = mat.onBeforeCompile; mat.roughness = 0.8;
  mat.onBeforeCompile = (sh, r) => { before && before.call(mat, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCw; float ch(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float cn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + vec2(1, 1)), f.x), f.y); }
      float cf(vec2 p) { return cn(p) * 0.5 + cn(p * 2.1 + 7.0) * 0.27 + cn(p * 4.3 + 3.0) * 0.15 + cn(p * 9.1) * 0.08; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 q = vec2(vCw.x + vCw.z, vCw.y); diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.45, 1.35, 1.35), vec3(0.12, 0.20, 0.155), 0.16 * smoothstep(0.35, 0.75, cf(q * 0.55)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.150, 0.150, 0.110), 0.5 * (1.0 - smoothstep(0.0, 0.17, vCw.y / 2.2 + 0.32 * cf(q * 3.1) - 0.17))); }`); }; }

// ---------- trees
const vs = `attribute vec3 iPos; attribute vec2 iSize; attribute vec2 iRow; uniform float uUp; varying vec2 vUv; varying float vA; varying float vT;
void main() { vec2 d = vec2(0.0, clamp(iPos.z + 6.0, 4.0, 14.0)) - iPos.xz; float phi = atan(d.x, d.y); vec3 right = vec3(cos(phi), 0.0, -sin(phi)), wp;
  vec2 u = clamp(uv, 0.002, 0.998);
  if (iRow.y > 0.5) { wp = iPos + vec3(position.x * iSize.x, iSize.y * 0.55, (0.5 - position.y) * iSize.x); vUv = vec2((iRow.x + u.x) / 8.0, u.y / 4.0); vA = uUp; }
  else { wp = iPos + right * position.x * iSize.x + vec3(0.0, position.y * iSize.y, 0.0); float k = mod(floor(phi / 0.785398 + 0.5), 8.0); vUv = vec2((k + u.x) / 8.0, (3.0 - iRow.x + u.y) / 4.0); vA = 1.0 - uUp; }
  if (vA < 0.01) wp = iPos; // not seen from here: drawn as nothing
  vT = fract(iPos.x * 7.31 + iPos.z * 3.17); gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`;
const fs = `uniform sampler2D tA; varying vec2 vUv; varying float vA; varying float vT;
void main() { vec4 a = texture2D(tA, vUv); float e = clamp((a.a - 0.45) / max(fwidth(a.a), 1e-4) + 0.5, 0.0, 1.0) * vA; if (e < 0.02) discard;
  vec3 c = a.rgb * mix(vec3(0.90, 0.92, 0.92), vec3(1.10, 1.05, 0.95), vT); gl_FragColor = vec4(c, e); 
  #include <colorspace_fragment>
}`;
const UP = { value: 0 };
const around = NEW ? Promise.all([fetch(D + 'near.json').then((r) => r.json()), load('trees.webp', true), load('far.webp', true)]) : null; // asked for at once, so the trees stand there on the first frame
export async function surroundings(group) {
  const [list, atlas, far] = await around;
  if (far) { // the dome's piece the loop can see: 150° wide, from 3° below the horizon to 23° above it
    const g = new THREE.SphereGeometry(260, 48, 12, 0, 1, 0, 1), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const a = (uv.getX(i) - 0.5) * 150 * Math.PI / 180, e = (-3 + uv.getY(i) * 26) * Math.PI / 180; p.setXYZ(i, 260 * Math.sin(a) * Math.cos(e), 1.7 + 260 * Math.sin(e), 5 - 260 * Math.cos(a) * Math.cos(e)); }
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: far, transparent: true, toneMapped: false, fog: false, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = -2; m.frustumCulled = false; group.add(m);
  }
  if (!atlas) return;
  const F = 6.905, T = list.filter((t) => t[1] < 16).map(([x, z, s, q], i) => ({ x, z, s, q, row: i % 3, d: Math.hypot(x, z - 4) })).sort((a, b) => b.d - a.d), all = [...T.map((t) => [t, 0]), ...T.map((t) => [t, 1])];
  const b = new THREE.PlaneGeometry(1, 1); b.translate(0, 0.5, 0); const g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv);
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(([t]) => [t.x, -0.1, t.z])), 3));
  g.setAttribute('iSize', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(([t]) => [F * t.s * t.q, F * t.s])), 2));
  g.setAttribute('iRow', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(([t, top]) => [t.row, top])), 2)); g.instanceCount = all.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { tA: { value: atlas }, uUp: UP }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: true, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.renderOrder = -1; group.add(m);
}
export const sky = async () => { const [t, pic, num] = await Promise.all([new RGBELoader().setDataType(THREE.FloatType).loadAsync(D + 'sky.hdr'), load('sky.webp', true), fetch(D + 'sky.json').then((r) => r.json())]);
  t.mapping = pic.mapping = THREE.EquirectangularReflectionMapping; return { t, pic, num }; };
// ---------- start: nothing waits for these; each eases in when it lands
const later = {}, once = (k, f) => later[k] || (later[k] = f());
const KEYS = NEW ? await fetch(D + 'keys.json').then((r) => r.json()).catch(() => ({})) : {};
export const ready = (k, key) => NEW && KEYS[k] === key;
export const flat = new THREE.DataTexture(new Uint8Array([128, 128, 0, 255]), 1, 1); flat.needsUpdate = true;
const sharp = (t) => { if (t) t.anisotropy = 16; return t; };
export const surface = (k) => once(k, () => Promise.all([load(k + '.webp', true).then(sharp), load(k + '_n.webp').then(sharp), k === 'grass' ? load('grass_band.png').then((t) => { if (t) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t; }) : null]));
export const fast = (cb) => once('fast', () => new Promise((ok) => setTimeout(() => load('fast.webp', true).then(sharp).then(ok), 600))).then((t) => { if (t) cb(t); }); // the loop opens on grass: the blue court waits its turn
if (NEW) { surface('grass'); load('light.webp').then((t) => { if (t) { LU.tBaked.value = t; LU.uIn.value = 1; } }); } // asked for before anything else is built
export function frame(cam) { const u = Math.min(1, Math.max(0, (cam.position.y - 5) / 5)); UP.value = u * u * (3 - 2 * u); }
