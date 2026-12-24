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

// ---------- trees: three kinds, every leaf its own small folded shape with the light Blender gave each of its sides
// (v2/court/trees3.py). A tree further off draws fewer, larger leaves.
const vsLeaf = `attribute vec3 iPos; attribute vec4 iRot; attribute vec2 iSize; attribute vec3 iFront; attribute vec3 iBack; uniform float uS, uL; varying vec3 vF; varying vec3 vB;
void main() { vec4 r = normalize(iRot); vec3 p = vec3(position.xy * iSize * uL, position.z * iSize.y * uL); p += 2.0 * cross(r.xyz, cross(r.xyz, p) + r.w * p); vF = iFront; vB = iBack; gl_Position = projectionMatrix * modelViewMatrix * vec4(iPos * uS + p, 1.0); }`;
const fsLeaf = `uniform vec3 uTint; uniform vec3 uLift; varying vec3 vF; varying vec3 vB; vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() { gl_FragColor = vec4(lin(gl_FrontFacing ? vF : vB) * uTint + uLift, 1.0);
  #include <colorspace_fragment>
}`;
const vsWood = `attribute vec3 iCol; uniform float uS; varying vec3 vC; varying vec3 vP; void main() { vC = iCol; vP = position * uS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * uS, 1.0); }`;
const fsWood = `uniform float uK; uniform vec3 uLift; varying vec3 vC; varying vec3 vP; vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { float b = n(vec2((vP.x + vP.z * 1.3) * 38.0, vP.y * 7.0)) * 0.6 + n(vec2((vP.x - vP.z) * 80.0, vP.y * 19.0)) * 0.4; gl_FragColor = vec4(lin(vC) * (1.15 + 1.5 * b) * uK + uLift, 1.0); // bark: upright furrows
  #include <colorspace_fragment>
}`;
async function treeFile(f = 'trees.bin') { const r = await fetch(D + f), b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true);
  return { ...JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, at: 4 + n }; }
const around = NEW ? Promise.all([treeFile().catch((e) => { console.warn('trees', e); return null; }), load('far.webp', true)]) : null; // asked for at once, so the trees stand there on the first frame
// the umpire's chair, the bench and the racket bag, modelled in Blender (v2/court/props3.py): shape, contact shade and wear
export const kit = NEW ? treeFile('props.bin').then((T) => { const at = (A, [o, n]) => new A(T.b, T.at + o, n), out = {};
  for (const t in T.parts) out[t] = T.parts[t].map((q) => { const g = new THREE.BufferGeometry(), raw = at(Int16Array, q.p), p = new Float32Array(raw.length), uv = at(Int16Array, q.u), c = at(Uint8Array, q.c);
    for (let i = 0; i < p.length; i++) p[i] = raw[i] / 32767 * T.S; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(at(Int8Array, q.n), 3, true));
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uv, (v) => v / 3276.7), 2)); g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(c, (v) => v / 170), 3)); g.setIndex(new THREE.BufferAttribute(at(Uint16Array, q.i), 1)); return [q.m, g]; });
  return out; }).catch((e) => { console.warn('props', e); return null; }) : null;
// the cypresses stood near black and solid, and behind the ball in the close-up they pulled the eye: their sprays are lighter,
// a share of them is left out so the sky shows through, and the core behind them is lighter too
const CY = { light: 4.5, share: 0.4, core: 4.5, lift: 0.035 }; // sprays and core 4.5 times lighter plus a small even green, 40% of the sprays drawn
export async function surroundings(group) {
  const [T, far] = await around;
  if (far) { // the dome's piece the loop can see: 150° wide, from 3° below the horizon to 23° above it
    const g = new THREE.SphereGeometry(260, 48, 12, 0, 1, 0, 1), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const a = (uv.getX(i) - 0.5) * 150 * Math.PI / 180, e = (-3 + uv.getY(i) * 26) * Math.PI / 180; p.setXYZ(i, 260 * Math.sin(a) * Math.cos(e), 1.7 + 260 * Math.sin(e), 5 - 260 * Math.cos(a) * Math.cos(e)); }
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: far, transparent: true, toneMapped: false, fog: false, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = -2; m.frustumCulled = false; group.add(m);
  }
  if (!T) return;
  const kinds = T.kinds.map((k, ki) => { const at = (A, [o, n]) => new A(T.b, T.at + o, n), I = (A, f, w, nm = true) => new THREE.InstancedBufferAttribute(at(A, f), w, nm), wood = new THREE.BufferGeometry();
    wood.setAttribute('position', new THREE.BufferAttribute(at(Int16Array, k.wv), 3, true)); wood.setAttribute('iCol', new THREE.BufferAttribute(at(Uint8Array, k.wc), 3, true)); wood.setIndex(new THREE.BufferAttribute(at(Uint16Array, k.wi), 1)); wood.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, k.h / 2, 0), Math.hypot(k.h / 2, k.r));
    return { ...k, wood, at: { iPos: I(Int16Array, k.pos, 3), iRot: I(Int8Array, k.rot, 4), iSize: I(Uint8Array, k.size, 2), iFront: I(Uint8Array, k.front, 3), iBack: I(Uint8Array, k.back, 3) }, bark: new THREE.ShaderMaterial({ uniforms: { uS: { value: k.S }, uK: { value: ki === 2 ? CY.core : 1 }, uLift: { value: new THREE.Vector3(0.7, 1, 0.42).multiplyScalar(ki === 2 ? CY.lift : 0) } }, vertexShader: vsWood, fragmentShader: fsWood, toneMapped: false, side: THREE.DoubleSide }) }; });
  const leaf = new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, -0.06, 0.5, 0.12, 0.5, 0, 0, -0.06, -0.5, 0.12]), 3), idx = new THREE.BufferAttribute(new Uint16Array([0, 2, 1, 0, 3, 2]), 1);
  for (const [x, z, s, yaw, kind, tint] of T.trees) { const k = kinds[kind], d = Math.hypot(x, z - Math.min(14, Math.max(0, z))), part = Math.min(1, Math.max(0.16, Math.pow(15 / d, 1.25)));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', leaf); g.setIndex(idx); for (const q in k.at) g.setAttribute(q, k.at[q]); const cy = kind === 2, lt = cy ? CY.light : 1; g.instanceCount = Math.round(k.n * part * (cy ? CY.share : 1)); g.boundingSphere = k.wood.boundingSphere;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uS: { value: k.S }, uL: { value: k.Lm / Math.sqrt(part) }, uTint: { value: new THREE.Vector3(1.22 * tint * lt, 1.2 * tint * lt, 1.25 * tint * lt) }, uLift: { value: new THREE.Vector3(0.7, 1, 0.42).multiplyScalar(cy ? CY.lift : 0) } }, vertexShader: vsLeaf, fragmentShader: fsLeaf, toneMapped: false, side: THREE.DoubleSide })), w = new THREE.Mesh(k.wood, k.bark);
    for (const o of [m, w]) { o.position.set(x, -0.1, z); o.rotation.y = yaw; o.scale.setScalar(s); group.add(o); } }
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
