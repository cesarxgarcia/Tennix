// Real trees as cut-outs: each Poly Haven tree was rendered from 8 sides (colour and surface
// direction), see assets/CREDITS.md. Every tree here is a fixed card that faces the court and shows
// the side seen from the court, and is lit by the scene's sun and sky, so moving the sun moves its light.
import * as THREE from 'three';
import { NEW } from './court3.js';

export const KINDS = [ // one row each in the atlas; frame = size of one picture, in metres
  { name: 'Island tree', frame: 6.905, height: 5.03 },
  { name: 'Small tree', frame: 5.293, height: 4.56 },
];
const N = 8, ROWS = KINDS.length;

const load = (src, srgb) => new Promise((res) => new THREE.TextureLoader().load(src, (t) => {
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; res(t); }, undefined, () => res(null)));
const TEX = NEW ? Promise.resolve([null, null]) : Promise.all([load('assets/trees/albedo.png', true), load('assets/trees/normal.png', false)]); // the rebuilt court has its own trees

const vert = /* glsl */`
attribute vec3 iPos; attribute float iSize; attribute float iYaw; attribute float iRow; attribute vec3 iTint;
uniform float uN, uRows;
varying vec2 vUv; varying float vPhi; varying vec3 vTint; varying float vH;
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
void main() {
  vec2 d = -iPos.xz; float phi = atan(d.x, d.y); // faces the court, fixed: no turning, no swapping sides as the camera moves
  vec3 right = vec3(cos(phi), 0.0, -sin(phi));
  vec3 wp = iPos + right * position.x * iSize + vec3(0.0, position.y * iSize, 0.0);
  float k = mod(floor((phi - iYaw) / (6.2831853 / uN) + 0.5), uN);
  vec2 inset = vec2(0.5 / 512.0);
  vec2 uv2 = clamp(uv, inset, 1.0 - inset);
  vUv = vec2((k + uv2.x) / uN, (uRows - 1.0 - iRow + uv2.y) / uRows);
  vPhi = phi; vTint = iTint; vH = position.y;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}`;
const frag = /* glsl */`
uniform sampler2D tA, tN; uniform vec3 uSunDir, uSun, uSky, uGround;
varying vec2 vUv; varying float vPhi; varying vec3 vTint; varying float vH;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec4 a = texture2D(tA, vUv);
  if (a.a < 0.5) discard;
  vec3 n = texture2D(tN, vUv).xyz * 2.0 - 1.0;
  float c = cos(vPhi), s = sin(vPhi);
  vec3 nw = normalize(vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z));
  float ndl = dot(nw, uSunDir);
  // leaves: lit side, plus light that comes through from behind
  vec3 direct = uSun * (max(ndl, 0.0) + 0.45 * max(-ndl, 0.0));
  vec3 amb = mix(uGround, uSky, nw.y * 0.5 + 0.5) * (0.55 + 0.45 * smoothstep(0.0, 0.7, vH)); // darker low in the crown
  vec3 col = a.rgb * vTint * (direct + amb);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

export class Trees {
  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        tA: { value: null }, tN: { value: null }, uN: { value: N }, uRows: { value: ROWS },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSun: { value: new THREE.Color(1, 1, 1) },
        uSky: { value: new THREE.Color(0.5, 0.6, 0.75) }, uGround: { value: new THREE.Color(0.18, 0.2, 0.12) },
      }]),
      vertexShader: vert, fragmentShader: frag, fog: true, side: THREE.DoubleSide,
    });
    this.ready = TEX.then(([a, n]) => { this.mat.uniforms.tA.value = a; this.mat.uniforms.tN.value = n; });
  }
  // light it like the rest of the scene (MeshStandard's Lambert: colour x intensity / pi)
  light(sun, skyCol, skyI, grassCol) {
    const u = this.mat.uniforms;
    u.uSunDir.value.copy(sun.position).sub(sun.target.position).normalize();
    u.uSun.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI);
    u.uSky.value.copy(skyCol).multiplyScalar(skyI);
    u.uGround.value.copy(grassCol).multiplyScalar(skyI * 0.35);
  }
  // list: [{x, z, size (frame metres), yaw, row, tint: Color}]
  mesh(list) {
    const base = new THREE.PlaneGeometry(1, 1); base.translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index;
    g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
    const n = list.length, P = new Float32Array(n * 3), S = new Float32Array(n), Y = new Float32Array(n), R = new Float32Array(n), T = new Float32Array(n * 3);
    list.forEach((t, i) => { P.set([t.x, 0, t.z], i * 3); S[i] = t.size; Y[i] = t.yaw; R[i] = t.row; T.set([t.tint.r, t.tint.g, t.tint.b], i * 3); });
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(P, 3)); g.setAttribute('iSize', new THREE.InstancedBufferAttribute(S, 1));
    g.setAttribute('iYaw', new THREE.InstancedBufferAttribute(Y, 1)); g.setAttribute('iRow', new THREE.InstancedBufferAttribute(R, 1));
    g.setAttribute('iTint', new THREE.InstancedBufferAttribute(T, 3));
    g.instanceCount = n;
    const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; return m;
  }
}
