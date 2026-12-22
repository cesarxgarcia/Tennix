// Home: the court is the page, seen from the still bird's-eye. Three sections, each inside its own lines:
// the back court holds the bio (the photo on glass, the name and bio cut into the court); the left service box
// Confirmo (two of its coded screens on glass, its company and role, and its line from the cxg home, cut into the
// court). The right service box is empty until he says what goes there.
//
// 1. The glass falls for real: each slab is sized from the court (metres), weighs what a slab of glass that size
//    weighs (2,500 kg/m³), and falls under gravity alone (no air brake: at these weights air does nothing). Each load
//    it starts somewhere else in its section, turned and tilted differently, so it lands differently. The section's
//    lines are a fence: a corner that goes over is pushed back in.
// 2. The words are cut into the court one letter at a time: the name heavy (cracks, a jolt), the project lines
//    lighter, the rest quick, like a typewriter. Each letter throws up dust and grains of the court, which land and
//    stay where they fall; the glass blows them about as it comes down.
// 3. Hover on a section is an anti-gravity field over all of it: its glass snaps up to its place, square and level
//    (Confirmo's two screens stacked as on the cxg home card). Out of it, the field dies away point by point, the side
//    furthest from where the cursor left first, each a little earlier or later, with a small twist: gravity eases in, then
//    it falls for real, differently every time.
import * as THREE from 'three';
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js';
import { GlassFace } from './glassface.js';

export const HOME_DEFAULTS = {
  on: false, // Home: the court as the page, from the still bird's-eye
  top: 0.45, bottom: 0.45, side: 0.45, // m: the bio's room in the back court (under the baseline, above the service line, in from the singles lines)
  size: 1, // the bio's size, 1 = fitted to that room
  photo: 1, // the photo's size, against the name
  pad: 0.3, // m: the projects' room, in from a service box's lines
  name: 'Cesar Garcia',
  bold: 'Founding designer, twice.',
  body: 'I started as a developer, then moved through graphic design and advertising. Now I’ve come full circle, with a decade in product. I work closely with engineering, solving hard problems in elegant, simple ways that humans understand. I’ve shipped to millions across multiple markets.',
  // the fall
  dropH: 3.5, // m above the court the glass lets go from
  tumble: 35, // ° of random tilt at the start
  weight: 0.7, // against real glass (1 = 2,500 kg/m³): his 'a bit less' heavy
  bounce: 0.18, // glass on a hard court
  grip: 0.45, // friction, glass on a hard court
  blow: 1, // how hard the falling glass blows the loose clay and grains away
  // the cut
  stampAt: 0.15, // s after the start the first letter hits
  nameStep: 0.13, // s between the name's letters
  titleStep: 0.05, // s between the letters of a project's line
  bodyStep: 0.012, // s between the bio's letters
  jitter: 0.35, // how uneven the rhythm is
  depth: 1.6, // cm, the deepest point of the cut (the old rounded cut; the V-cut's depth comes from bevel)
  under: '#414a5a', // what the cut lays bare under the court's paint: dark rubble, between dark blue and black
  clay: true, // the words dug in clay, as with a stick: a rounded trench, the dug clay heaped along its lips (wins over vcut)
  boom: true, // the words are blown out: a line laid under the clay pops all at once, a puff of clay dust goes up and settles on the words
  boomAt: 0.6, // s after the page lands that it pops
  boomJit: 0.03, // s of spread between the letters' pops, so it crackles rather than clicks
  vcut: true, // letters cut as a V: two flat facets meeting at a sharp spine down each stroke, as in stone
  bevel: 1, // the facets' steepness: depth over half the stroke's width (1 = 45°)
  glass: false, // the devices and the photo coin (off while we work the type)
  boxType: false, // the service boxes' type (off: the bio's type only)
  dark: 0.15, // how dark the bottom of the cut is (low: the V-cut's facets carry the letters, light on one side, shadow on the other)
  cracks: 1, // cracks round the name's letters
  dust: 1, // dust and grains thrown up at each hit
  shake: 1, // the jolt at each of the name's hits and each heavy landing
  // the hover
  shrink: 0.65, // the glass is this much of the size it is framed at: pulled up toward the camera, it grows into its frame
  sep: 0.6, // m between stacked screens when pulled (the front one above), so they knock into each other as they fall
  glassBounce: 0.3, // glass on glass
  photoTilt: null, // degrees the photo, pulled, leans its face toward the camera (null: square to the camera)
  spill: 0.15, // m the screens' glass may lie over its margins (the copy above and below, the box's side lines)
  life: 24, // drops a screen takes before it goes dead; the damage builds drop by drop toward it (the first: a hairline)
  snap: 18, // how hard the field snaps it into place (its natural speed, 1/s): high = a hard snap
  hold: 0.85, // how little the field gives (damping, 1 = none): 0.85 = one small overshoot, then still
  letGo: 0.08, // s between the far side and the near side starting to sag
  sag: 0.18, // s each point takes to lose the field: gravity eases in, like molasses, then it falls for real
};

// the projects, as on the cxg home: company, role, line (the emphasised part after |), two of its coded screens
const BOXES = [
  { id: 'confirmo', side: -1, co: 'Confirmo', role: 'Principal Product Designer', title: '3x payment success.|$135M recovered.', w: 402, h: 874, shots: ['assets/home/confirmo-1.jpg', 'assets/home/confirmo-2.jpg'] },
];
const RHO = 2500; // kg/m³, glass
const G = 9.81;
// the Penfold hero's glass (bezel 16, stone 42, roughness 0.3, milk 0.12, reflections 1.2, no wear, white)
const ST = 0.42;
const GLASS = { outlineStep: 5, bezel: 16, depth: 16, edge: 4.5, tiltX: 0, tiltY: 0, follow: 0, drift: 0, roughness: 0.3, milk: 0.12, reflections: 1.2, wear: 0, tint: '#ffffff',
  jag: ST, paneSize: 120 - 95 * ST, panes: 400 + 1000 * ST, edgeLight: 1, edgeWidth: 2.4 };

const rnd = (a, b) => a + Math.random() * (b - a);
const S = 3; // px per cm of court in the cut's maps

// GlassFace's indent line, from the Penfold hero (glass.js): the backdrop in small facets, concentrated, a shaded wall and a lit lip
const GROOVE_VERT = `uniform mat4 uRest; varying vec2 vP; varying vec4 vRest;
  void main() { vP = position.xy; vRest = projectionMatrix * viewMatrix * uRest * vec4(position.xy, 0.0, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GROOVE_FRAG = `uniform vec2 uHalf, uRes; uniform float uRad, uW, uK, uSat, uShade, uHi, uJ; uniform sampler2D tBd; varying vec2 vP; varying vec4 vRest;
  vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  void main() {
    vec2 q = abs(vP) - uHalf + uRad; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRad;
    float x = d / max(uW, 0.001), fw = fwidth(d) / max(uW, 0.001), a = 1.0 - smoothstep(1.0 - fw, 1.0, x); if (a <= 0.001) discard;
    vec2 cell = floor(vP / 7.0), off = (h2(cell) - 0.5) * uJ;
    vec3 c = textureLod(tBd, vRest.xy / vRest.w * 0.5 + 0.5 + off / uRes, 0.5).rgb;
    c = pow(c, vec3(uK)); float l = dot(c, vec3(0.299, 0.587, 0.114)); c = clamp(mix(vec3(l), c, uSat), 0.0, 1.0);
    float facet = 0.75 + 0.5 * h2(cell + 3.1).x;
    c *= 1.0 - uShade * (1.0 - smoothstep(0.0, 0.45, x));
    c = mix(c, vec3(1.0), uHi * facet * smoothstep(0.6, 0.95, x) * (1.0 - smoothstep(0.95, 1.0, x) * 0.5));
    gl_FragColor = vec4(c, a);
    #include <colorspace_fragment>
  }`;

// the cut: a V-groove from the letters' depth map, each texel arriving at its letter's time; lit by the sun.
// Drawn as 2x multiply over the court (0.5 = no change), so the court's own colour and grain stay in the cut.
const CUT_VERT = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CUT_HEAD = `uniform sampler2D tD, tT; uniform vec2 uTex; uniform vec4 uBox; uniform float uT, uTmax, uDur, uDepth, uTexel, uDark, uFlash, uGlow, uPxD, uBerm; uniform vec3 uSun, uGlowCol, uUnder;
  varying vec3 vW;
  float tOf(vec2 uv) { vec4 e = texture2D(tT, uv); return (e.r * 65280.0 + e.g * 255.0) / 65535.0 * uTmax; }
  float dep(vec2 uv) { float p = clamp((uT - tOf(uv)) / uDur, 0.0, 1.0); return texture2D(tD, uv).r * p; }`;
const CUT_FRAG = CUT_HEAD + `
  void main() {
    vec2 uv = (vW.xz - uBox.xy) / (uBox.zw - uBox.xy);
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
    float e = texture2D(tD, uv).r; if (e < 0.003) discard;
    float age = uT - tOf(uv); if (age <= 0.0) discard;
    float d = e * clamp(age / uDur, 0.0, 1.0);
    float dx = (dep(uv + vec2(uTex.x, 0.0)) - dep(uv - vec2(uTex.x, 0.0))) * uDepth / (2.0 * uTexel);
    float dz = (dep(uv + vec2(0.0, uTex.y)) - dep(uv - vec2(0.0, uTex.y))) * uDepth / (2.0 * uTexel);
    vec3 n = normalize(vec3(dx, 1.0, dz)); // the cut goes down where the map is high
    float lit = max(dot(n, uSun), 0.0) / max(uSun.y, 0.05);
    float shade = (1.0 - uDark * d) * mix(1.0, lit, 0.9);
    shade += uFlash * exp(-age * 9.0) * smoothstep(0.0, 0.3, e); // the hit: chalky for a moment
    gl_FragColor = vec4(vec3(0.5 * clamp(shade, 0.0, 2.0)), 1.0);
  }`;
// distance from each inside pixel to the letter's edge (px), from an anti-aliased mask (RGBA, coverage in red):
// exact Euclidean distance transform (Felzenszwalb) to the nearest outside pixel, then the edge pixel's coverage for a smooth rim
function edt(m, w, h) {
  const INF = 1e20, f = new Float64Array(Math.max(w, h)), d = new Float64Array(Math.max(w, h)), v = new Int32Array(Math.max(w, h)), z = new Float64Array(Math.max(w, h) + 1), g = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = m[i * 4] >= 128 ? INF : 0;
  const pass = (n, get, set) => { for (let q = 0; q < n; q++) f[q] = get(q); let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = ((f[q] + q * q) - (f[r] + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k >= 0); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; } for (let q = 0; q < n; q++) set(q, d[q]); };
  for (let x = 0; x < w; x++) pass(h, (y) => g[y * w + x], (y, val) => { g[y * w + x] = val; });
  for (let y = 0; y < h; y++) pass(w, (x) => g[y * w + x], (x, val) => { g[y * w + x] = val; });
  const out = new Float32Array(w * h); for (let i = 0; i < w * h; i++) if (g[i] > 0) out[i] = Math.max(0, Math.sqrt(g[i]) - 1 + m[i * 4] / 255); return out;
}
// the V-cut: a hole in the court. The paint is gone where it is cut, so what shows is what lies under it (dark concrete),
// lit by the sun on each facet, and the wall on the sun's side throws its shadow across the cut (marched over the depth map)
const CUT_FRAG_V = CUT_HEAD + `
  float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    vec2 sz = uBox.zw - uBox.xy, uv = (vW.xz - uBox.xy) / sz;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
    float e = texture2D(tD, uv).r; if (e < 0.001) discard;
    float age = uT - tOf(uv); if (age <= 0.0) discard;
    float d = e * clamp(age / uDur, 0.0, 1.0);
    float a = clamp(d * uPxD - 1.6 * vn(vW.xz * 260.0) * (1.0 - texture2D(tD, uv).g), 0.0, 1.0); // the cut's edge: broken a pixel or two, as cut ground breaks
    float dx = (dep(uv + vec2(uTex.x, 0.0)) - dep(uv - vec2(uTex.x, 0.0))) * uDepth / (2.0 * uTexel);
    float dz = (dep(uv + vec2(0.0, uTex.y)) - dep(uv - vec2(0.0, uTex.y))) * uDepth / (2.0 * uTexel);
    vec2 g = vec2(vn(vW.xz * 900.0) - vn(vW.xz * 900.0 + 7.3), vn(vW.xz * 900.0 + 3.1) - vn(vW.xz * 900.0 + 9.7)); // chisel grain
    vec3 n = normalize(vec3(dx + 0.25 * g.x, 1.0, dz + 0.25 * g.y));
    // the shadow: from this point toward the sun, does the court (or the cut's other wall) stand above the ray?
    float sh = 1.0, h0 = -d * uDepth; vec2 sxz = uSun.xz; float L = length(sxz);
    if (L > 1e-3 && h0 < -1e-4) { vec2 dir = sxz / L; float sl = uSun.y / L, Lm = -h0 / sl;
      for (int i = 0; i < 20; i++) { float t = Lm * (float(i) + 0.5) / 20.0; vec2 q = uv + dir * t / sz;
        float ter = -dep(q) * uDepth, ray = h0 + t * sl; sh = min(sh, smoothstep(-0.0015, 0.0005, ray - ter)); } }
    float sun = max(dot(n, uSun), 0.0) / max(uSun.y, 0.05) * sh;
    float amb = 0.5 * (1.0 - (0.4 + uDark) * d); // the sky: the walls hide more of it the deeper the point (a 90-degree V sees ~70% at its spine)
    float grit = 0.82 + 0.3 * vn(vW.xz * 350.0) + 0.18 * (hsh(floor(vW.xz * 600.0)) > 0.93 ? 1.0 : 0.0) - 0.1 * vn(vW.xz * 40.0);
    vec3 col = uUnder * grit * (amb + (1.0 - 0.5) * sun);
    col = mix(col, vec3(0.92), uFlash * exp(-age * 9.0) * 0.6); // the hit: dust for a moment
    col *= 1.0 - 0.7 * texture2D(tD, uv).g; // a hairline crack: too narrow for light to reach its bottom
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
// dug clay: the trench (red) and the heaps beside it (blue) as one height field, lit by the sun with the shadows the heaps
// and lips throw; the trench's floor is the damp clay under the dry top, the heaps loose and crumbly. Drawn as a shade on
// the clay court itself (twice the source times what is there), so the court's own grain shows through
const CUT_FRAG_C = CUT_HEAD + `
  float hsh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
  float hC(vec2 uv) { float p = clamp((uT - tOf(uv)) / uDur, 0.0, 1.0); vec4 m = texture2D(tD, uv); return (m.b * uBerm - m.r * uDepth) * p; }
  void main() {
    vec2 sz = uBox.zw - uBox.xy, uv = (vW.xz - uBox.xy) / sz;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
    vec4 m = texture2D(tD, uv); if (m.r < 0.003 && m.b < 0.003 && m.g < 0.01 && m.a < 0.01) discard;
    float age = uT - tOf(uv); if (age <= 0.0) discard;
    float h = hC(uv);
    float dx = (hC(uv + vec2(uTex.x, 0.0)) - hC(uv - vec2(uTex.x, 0.0))) / (2.0 * uTexel);
    float dz = (hC(uv + vec2(0.0, uTex.y)) - hC(uv - vec2(0.0, uTex.y))) / (2.0 * uTexel);
    float loose = smoothstep(0.0, 0.1, m.b); // the heaps: loose clay, lumpy
    vec2 g = vec2(vn(vW.xz * 300.0) - vn(vW.xz * 300.0 + 7.3), vn(vW.xz * 300.0 + 3.1) - vn(vW.xz * 300.0 + 9.7));
    vec2 gc = floor(vW.xz * 450.0); vec2 gr = vec2(hsh(gc), hsh(gc + 17.1)) - 0.5; // grains of clay, ~2 mm, each tilted its own way
    float inCut = max(smoothstep(0.0, 0.05, m.r), max(loose, m.a));
    vec3 n = normalize(vec3(-dx + 0.15 * g.x + 1.1 * inCut * gr.x, 1.0, -dz + 0.15 * g.y + 1.1 * inCut * gr.y));
    float sh = 1.0; vec2 sxz = uSun.xz; float L = length(sxz);
    if (L > 1e-3) { vec2 dir = sxz / L; float sl = uSun.y / L, Lm = max(0.0, uBerm - h) / sl;
      for (int i = 0; i < 20; i++) { float t = Lm * (float(i) + 0.5) / 20.0; vec2 q = uv + dir * t / sz;
        sh = min(sh, smoothstep(-0.001, 0.0004, h + t * sl - hC(q))); } }
    float lit = max(dot(n, uSun), 0.0) / max(uSun.y, 0.05) * sh;
    float amb = 0.4 * (1.0 - 0.35 * m.r); // less sky down in the trench
    float shade = amb + 0.6 * lit;
    vec3 damp = vec3(0.86, 0.80, 0.80);
    vec3 tint = mix(vec3(1.0), damp, smoothstep(0.0, 0.25, m.r) * (0.5 + 0.7 * vn(vW.xz * 22.0))); // the floor: the packed clay under the loose top, a little darker, patchy, dry
    if (m.r > 0.04 && hsh(floor(vW.xz * 380.0)) > 0.86) tint = mix(tint, vec3(1.05), 0.75); // dry crumbs fallen back in
    tint = mix(tint, vec3(0.94), 0.6 * m.a); // the thrown clay: loose and dry
    tint *= 1.0 + inCut * 0.22 * (hsh(gc + 5.3) - 0.5); // each grain its own shade
    tint *= 1.0 + loose * (0.1 * (vn(vW.xz * 520.0) - 0.5) + (hsh(floor(vW.xz * 700.0)) > 0.9 ? 0.12 : 0.0)); // crumbs
    tint *= 1.0 + 0.1 * m.g * (1.0 - m.a); // the dust that settled: a dry film, paler
    gl_FragColor = vec4(0.5 * shade * tint, 1.0);
  }`;
// one section's cut: its own maps over its own room
class Cut {
  constructor(scene) {
    this.u = { tD: { value: null }, tT: { value: null }, uTex: { value: new THREE.Vector2() }, uBox: { value: new THREE.Vector4() }, uT: { value: -1 }, uTmax: { value: 1 }, uDur: { value: 0.05 },
      uDepth: { value: 0.016 }, uTexel: { value: 0.01 / S }, uDark: { value: 0.45 }, uFlash: { value: 0.6 }, uGlow: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uGlowCol: { value: new THREE.Color('#eaf6ff') }, uPxD: { value: 20 }, uUnder: { value: new THREE.Color() }, uBerm: { value: 0 } };
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    this.cut = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: CUT_VERT, fragmentShader: CUT_FRAG, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.cut.position.y = 0.0006; this.cut.renderOrder = 1;
    this.cut.visible = false; scene.add(this.cut);
    this.cutV = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: CUT_VERT, fragmentShader: CUT_FRAG_V, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.cutV.position.y = 0.0006; this.cutV.renderOrder = 1; this.cutV.visible = false; scene.add(this.cutV);
    this.cutC = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: CUT_VERT, fragmentShader: CUT_FRAG_C, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.cutC.position.y = 0.0006; this.cutC.renderOrder = 1; this.cutC.visible = false; scene.add(this.cutC);
  }
  set(D, Tm, w, h, R, Tmax) {
    const dtx = (arr, filt) => { const x = new THREE.DataTexture(arr, w, h, THREE.RGBAFormat); x.magFilter = x.minFilter = filt; x.needsUpdate = true; return x; };
    this.u.tD.value?.dispose(); this.u.tT.value?.dispose();
    this.u.tD.value = dtx(D, THREE.LinearFilter); this.u.tT.value = dtx(Tm, THREE.NearestFilter);
    this.u.uTex.value.set(1 / w, 1 / h); this.u.uTmax.value = Tmax; this.u.uBox.value.set(R.x0, R.z0, R.x1, R.z1);
    for (const m of [this.cut, this.cutV, this.cutC]) { m.scale.set(R.x1 - R.x0, 1, R.z1 - R.z0); m.position.x = (R.x0 + R.x1) / 2; m.position.z = (R.z0 + R.z1) / 2; }
  }
}

export class Home {
  // hooks: { blowClay(x, z, range, strength) }
  constructor(renderer, scene, cam, COURT, P, hooks) {
    this.renderer = renderer; this.scene = scene; this.cam = cam; this.C = COURT; this.P = P; this.hooks = hooks;
    this.T = 0; this.active = false; this.fonts = Promise.all([['TennixInter', 'Inter-var.woff2', '100 900'], ['TennixCinzel', 'Cinzel-var.ttf', '400 900'], ['TennixGeist', 'Geist-Variable.woff2', '100 900']] // Cinzel: Trajan's Column capitals, letters made to be cut in stone
      .map(([n, f, w]) => new FontFace(n, `url('assets/fonts/${f}')`, { weight: w }).load().then((ff) => { document.fonts.add(ff); }).catch(() => {})));

    // physics: the court, and the glass on it. Small steps: thin heavy slabs at 8 m/s must not pass through the court.
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -G, 0), allowSleep: true });
    this.world.solver.iterations = 20;
    this.world.addEventListener('preStep', () => this.forces(this.world.dt));
    this.groundMat = new CANNON.Material('court'); this.glassMat = new CANNON.Material('glass');
    this.contact = new CANNON.ContactMaterial(this.groundMat, this.glassMat, { friction: 0.45, restitution: 0.12, contactEquationStiffness: 1e8, contactEquationRelaxation: 3 });
    this.world.addContactMaterial(this.contact);
    this.world.addContactMaterial(this.glass2 = new CANNON.ContactMaterial(this.glassMat, this.glassMat, { friction: 0.3, restitution: 0.3, contactEquationStiffness: 1e8, contactEquationRelaxation: 3 }));
    const ground = new CANNON.Body({ mass: 0, material: this.groundMat }); ground.addShape(new CANNON.Plane()); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); this.world.addBody(ground);

    // chalk dust at each hit, which thins out
    const N = this.DN = 12000; this.dP = new Float32Array(N * 3); this.dV = new Float32Array(N * 3); this.dL = new Float32Array(N); this.dA = new Float32Array(N); this.dS = new Float32Array(N); this.dC = new Float32Array(N * 3); this.dK = new Uint8Array(N); this.dS0 = new Float32Array(N); this.dL0 = new Float32Array(N); this.dI = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.dP, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.dA, 1)); g.setAttribute('s', new THREE.BufferAttribute(this.dS, 1)); g.setAttribute('c', new THREE.BufferAttribute(this.dC, 3));
    this.dustMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { vh: { value: 1000 } },
      vertexShader: 'attribute float a; attribute float s; attribute vec3 c; varying float vA; varying vec3 vC; uniform float vh; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = a; vC = c; gl_PointSize = max(1.0, s * projectionMatrix[1][1] * vh * 0.5 / -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vA; varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vA < 0.002) discard; gl_FragColor = vec4(vC, min(1.0, vA * 1.6 * pow(1.0 - d, 1.8)));\n#include <colorspace_fragment>\n}' });
    this.dust = new THREE.Points(g, this.dustMat); this.dust.frustumCulled = false; this.dust.renderOrder = 4; scene.add(this.dust);
    // and the grains of court the cut throws out: they land and stay, like the clay's (same look as the clay grains)
    const M = this.GN = 24000; this.gP = new Float32Array(M * 3); this.gV = new Float32Array(M * 3); this.gA = new Float32Array(M); this.gS = new Float32Array(M); this.gC = new Float32Array(M * 3); this.gM = new Uint8Array(M); this.gI = 0;
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(this.gP, 3)); gg.setAttribute('a', new THREE.BufferAttribute(this.gA, 1)); gg.setAttribute('s', new THREE.BufferAttribute(this.gS, 1)); gg.setAttribute('c', new THREE.BufferAttribute(this.gC, 3));
    this.grainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { vh: { value: 1000 } },
      vertexShader: 'attribute float a; attribute float s; attribute vec3 c; varying float vA; varying vec3 vC; uniform float vh; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = a; vC = c; gl_PointSize = max(1.5, s * projectionMatrix[1][1] * vh * 0.5 / -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vA; varying vec3 vC; void main() { vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0 || vA < 0.002) discard; gl_FragColor = vec4(vC * (1.0 - 0.35 * (q.y + 0.5)), vA * smoothstep(1.0, 0.6, d));\n#include <colorspace_fragment>\n}' });
    this.grains = new THREE.Points(gg, this.grainMat); this.grains.frustumCulled = false; this.grains.renderOrder = 3; scene.add(this.grains);
    // bits of glass chipped off: clear glass, no screen in them; splinter shaped, some catch the light; they bounce, then stay
    const NB = this.BN = 4000; this.bP = new Float32Array(NB * 3); this.bV = new Float32Array(NB * 3); this.bA = new Float32Array(NB); this.bS = new Float32Array(NB); this.bR = new Float32Array(NB); this.bM = new Uint8Array(NB); this.bI = 0;
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(this.bP, 3)); bg.setAttribute('a', new THREE.BufferAttribute(this.bA, 1)); bg.setAttribute('s', new THREE.BufferAttribute(this.bS, 1)); bg.setAttribute('r', new THREE.BufferAttribute(this.bR, 1));
    this.bitMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { vh: { value: 1000 } },
      vertexShader: 'attribute float a; attribute float s; attribute float r; varying float vA; varying float vR; uniform float vh; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = a; vR = r; gl_PointSize = max(3.0, s * projectionMatrix[1][1] * vh * 0.5 / -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `varying float vA; varying float vR; void main() {
        vec2 q = (gl_PointCoord - 0.5) * 2.0; float t = vR * 6.2832; q = mat2(cos(t), -sin(t), sin(t), cos(t)) * q;
        vec2 n1 = vec2(0.0, 1.0), n2 = normalize(vec2(0.87 + 0.5 * fract(vR * 7.0), -0.5)), n3 = normalize(vec2(-0.87, -0.5 + 0.6 * fract(vR * 13.0)));
        float d = max(max(dot(q, n1), dot(q, n2)), dot(q, n3)) / (0.35 + 0.3 * fract(vR * 3.0)); if (d > 1.0 || vA < 0.002) discard;
        float edge = smoothstep(0.55, 1.0, d), glint = step(0.7, fract(vR * 31.0)) * smoothstep(0.3, -0.4, dot(q, vec2(0.6, 0.8)));
        gl_FragColor = vec4(mix(vec3(0.82, 0.9, 0.95), vec3(1.0), min(1.0, edge * 0.7 + glint)), vA * min(1.0, 0.45 + 0.55 * edge + 0.8 * glint));
#include <colorspace_fragment>
      }` });
    this.bits = new THREE.Points(bg, this.bitMat); this.bits.frustumCulled = false; this.bits.renderOrder = 3; scene.add(this.bits);

    // the glass: every slab sees the scene drawn without the glass, at half size
    this.bdRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.bdRes = { value: new THREE.Vector2(1, 1) };
    this.qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); // a slab's face (+z) up, its top toward the far baseline
    const pc = document.createElement('canvas'); pc.width = pc.height = 750; const photoTex = new THREE.CanvasTexture(pc);
    const img = new Image(); img.src = 'assets/home/cesar.webp';
    img.onload = () => { pc.getContext('2d').drawImage(img, 0, 0, 750, 750); photoTex.needsUpdate = true; };
    const shot = (src, w, h) => { const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const im = new Image(); im.src = src; im.onload = () => { g.drawImage(im, 0, 0, cv.width, cv.height); t.needsUpdate = true; }; return t; };

    // the sections
    const cl = this.C, lw = P.court.lineW;
    this.secs = [{ id: 'bio', slabs: [this.slab('disc', 375, 375, 187.5, photoTex)], fence: { x0: -cl.Ws / 2 + lw, x1: cl.Ws / 2 - lw, z0: -cl.half + P.court.baseW, z1: -cl.svc - lw / 2 } }];
    for (const B of BOXES) {
      const x0 = B.side < 0 ? -cl.Ws / 2 + lw : lw / 2, x1 = B.side < 0 ? -lw / 2 : cl.Ws / 2 - lw;
      this.secs.push({ id: B.id, B, slabs: B.shots.map((src) => this.slab('rect', B.w, B.h, 0.066 * B.w, shot(src, B.w, B.h))),
        fence: { x0, x1, z0: -cl.svc + lw / 2, z1: -0.02 } });
    }
    for (const s of this.secs) { s.cut = new Cut(scene); s.hover = false; s.field = 0; s.events = []; }
    this.slabs = this.secs.flatMap((s) => s.slabs.map((sl) => Object.assign(sl, { sec: s })));
    this.events = []; this.ev = 0; this.shakeV = 0; this.over = null;
    this.build();
  }

  slab(kind, w, h, radius, tex) { // a glass slab with a screen on it, in design px; sized and weighed in build()
    const face = new GlassFace({ width: w, height: h, radius, ...GLASS });
    face.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    face.group.visible = false; this.scene.add(face.group);
    face.lip.material = new THREE.ShaderMaterial({
      uniforms: { ...face.lipU, uRest: { value: face.group.matrixWorld }, tBd: { value: this.bdRT.texture }, uRes: this.bdRes, uK: { value: 1.6 }, uSat: { value: 1.25 }, uShade: { value: 0.15 }, uHi: { value: 0.25 }, uJ: { value: 40 } },
      vertexShader: GROOVE_VERT, fragmentShader: GROOVE_FRAG, transparent: true, toneMapped: false, fog: false });
    face.setBackdrop(this.bdRT.texture, 0.39);
    face.setScreen(tex, w, h);
    return { kind, w, h, radius, face, tex, body: null, dropped: false, drops: 0, cracks: 0, tips: [] };
  }

  // ---------- sizes from the court, weights from the glass ----------
  size(sl, widthM) { // the slab's screen is widthM wide; the glass round it, its thickness and its weight follow
    const s = widthM / sl.w, b = GLASS.bezel, W2 = (sl.w + 2 * b) * s, H2 = (sl.h + 2 * b) * s, th = (GLASS.depth + 3.7) * s, rc = (sl.radius + b) * s;
    sl.face.group.scale.setScalar(s);
    const area = sl.kind === 'disc' ? Math.PI * (W2 / 2) ** 2 : W2 * H2 - (4 - Math.PI) * rc * rc;
    Object.assign(sl, { s, W2, H2, th, kg: area * th * RHO, hx: W2 / 2, hz: H2 / 2 });
    if (sl.body) this.world.removeBody(sl.body);
    const body = sl.body = new CANNON.Body({ mass: sl.kg * this.P.home.weight, material: this.glassMat, linearDamping: 0.01, angularDamping: 0.02, sleepSpeedLimit: 0.05, sleepTimeLimit: 0.5 });
    body.addShape(sl.kind === 'disc' ? new CANNON.Cylinder(W2 / 2, W2 / 2, th, 40) : new CANNON.Box(new CANNON.Vec3(W2 / 2, th / 2, H2 / 2)));
    body.addEventListener('collide', (e) => this.knock(sl, e)); // a heavy landing jolts the camera, and the glass wears
    this.world.addBody(body);
    // the field holds it by points round its edge
    const N = 12; sl.rim = [];
    if (sl.kind === 'disc') for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; sl.rim.push(new CANNON.Vec3(Math.cos(a) * W2 / 2, 0, Math.sin(a) * W2 / 2)); }
    else for (const [u, v] of [[-1, -1], [-1 / 3, -1], [1 / 3, -1], [1, -1], [1, -1 / 3], [1, 1 / 3], [1, 1], [1 / 3, 1], [-1 / 3, 1], [-1, 1], [-1, 1 / 3], [-1, -1 / 3]]) sl.rim.push(new CANNON.Vec3(u * W2 / 2, 0, v * H2 / 2));
  }

  // ---------- layouts, cut maps and the glass's places ----------
  room() { const C = this.C, H = this.P.home, lw = this.P.court.lineW; return { x0: -C.Ws / 2 + lw + H.side, x1: C.Ws / 2 - lw - H.side, z0: -C.half + this.P.court.baseW + H.top, z1: -C.svc - lw / 2 - H.bottom }; }
  layout(g, k, W) { // the cxg header, in cm, at k: photo, name, then the bold line and the bio, wrapped to W
    const H = this.P.home, ph = 72 * k * H.photo, ns = 38 * k, bs = 15.5 * k, lh = bs * 1.6;
    const fN = `800 ${ns}px TennixGeist`, fB = `800 ${bs}px TennixGeist`, fR = `600 ${bs}px TennixGeist`; // Geist, as on cxg; the bio heavier than cxg's (700/400), so a blast could leave it
    const rowH = Math.max(ph, ns * 1.1), out = { ph, rowH, ns, bs, fN, fB, fR, lines: [], k };
    const words = [...H.bold.split(/\s+/).filter(Boolean).map((w) => [w, fB]), ...H.body.split(/\s+/).filter(Boolean).map((w) => [w, fR])];
    out.lines = this.wrap(g, words, W);
    out.top = rowH + 10 * k; out.lh = lh; out.h = out.top + out.lines.length * lh;
    return out;
  }
  wrap(g, words, W) { // words: [word, font] or [word, font, '\n' before]; lines of {w, f, x}
    const lines = []; let line = [], x = 0;
    for (const [w, f, br] of words) { g.font = f; const ww = g.measureText(w).width, sp = g.measureText(' ').width;
      if (line.length && (br || x + sp + ww > W)) { lines.push(line); line = []; x = 0; }
      const at = line.length ? x + sp : 0; line.push({ w, f, x: at }); x = at + ww; }
    if (line.length) lines.push(line);
    return lines;
  }
  async build() {
    await this.fonts; await document.fonts.ready;
    const H = this.P.home, mc = document.createElement('canvas').getContext('2d'), jit = () => 1 + (Math.random() * 2 - 1) * H.jitter;
    const base = (f, lineTop, lhh) => { mc.font = f; const m = mc.measureText('Hg'); const a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent; return lineTop + (lhh - (a + d)) / 2 + a; };
    const ls = (g, v) => { if ('letterSpacing' in g) g.letterSpacing = v + 'px'; };
    const letters = (glyphs, ln, y, size, kind, t, step, g = mc) => { // a line's letters and when each hits; returns the time after it
      for (const wd of ln) { g.font = wd.f;
        for (let i = 0; i < wd.w.length; i++) { const a = g.measureText(wd.w.slice(0, i)).width, b = g.measureText(wd.w.slice(0, i + 1)).width;
          glyphs.push({ ch: wd.w[i], f: wd.f, x: wd.x + a, x1: wd.x + b, y, size, t, kind, ls: 0 }); t += step * jit(); }
        t += step * 1.5 * jit(); }
      return t;
    };
    this.events = [];
    // the bio: the cxg header, fitted to the back court
    { const R = this.room(), W = (R.x1 - R.x0) * 100, Hh = (R.z1 - R.z0) * 100;
      let k = 1; for (let i = 0; i < 8; i++) { const L = this.layout(mc, k, W); k *= Math.pow(Hh / L.h, 0.8); }
      for (let i = 0; i < 40 && this.layout(mc, k, W).h > Hh; i++) k *= 0.99;
      k *= H.size; const L = this.layout(mc, k, W), sec = this.secs[0], sl = sec.slabs[0];
      this.size(sl, L.ph / 100 * 375 / (375 + 2 * GLASS.bezel) * H.shrink); // the photo's glass: the photo's place, shrunk (it grows into it when pulled)
      sl.slot = { x: R.x0 + L.ph / 200, z: R.z0 + L.rowH / 200 };
      let t = H.stampAt; const glyphs = [];
      { const x0 = L.ph + 18 * k, y = base(L.fN, (L.rowH - L.ns * 1.1) / 2, L.ns * 1.1), sp = -0.03 * L.ns;
        mc.font = L.fN; ls(mc, sp);
        for (let i = 0; i < H.name.length; i++) { const ch = H.name[i]; if (ch === ' ') { t += H.nameStep * 0.6; continue; }
          const a = mc.measureText(H.name.slice(0, i)).width, b = mc.measureText(H.name.slice(0, i + 1)).width;
          glyphs.push({ ch, f: L.fN, x: x0 + a, x1: x0 + b, y, size: L.ns, t, kind: 'name', ls: sp }); t += H.nameStep * jit(); }
        ls(mc, 0); }
      t += H.nameStep * 1.5;
      L.lines.forEach((ln, li) => { t = letters(glyphs, ln, base(L.fR, L.top + li * L.lh, L.lh), L.bs, 'body', t, H.bodyStep); });
      if (H.boom) for (const q of glyphs) q.t = H.boomAt + rnd(0, H.boomJit); // the line under them pops: all at once
      this.cutMaps(sec, R, W, Hh, glyphs);
    }
    // the projects: the cxg home card at its own proportions (349 px wide: screens 58% of its 305 px stage, stacked with the
    // front one 14% left and 4.5% down, the back one 14% right and 4.5% up; the role line 13 px, 600; the line 26 px, 800,
    // line height 1.15, 26 px in from the sides), scaled to the service box; the company and role line above the screens
    this.secs.slice(1).forEach((sec, si) => {
      const B = sec.B, F = sec.fence, R = { x0: F.x0 + H.pad, x1: F.x1 - H.pad, z0: F.z0 + H.pad, z1: F.z1 - H.pad }, W = (R.x1 - R.x0) * 100, Hh = (R.z1 - R.z0) * 100;
      const X = 0.14, Y = 0.045, [ta, tb] = B.title.split('|');
      const plan = (u) => { const ws = 13 * u, ts = 26 * u, fC = `600 ${ws}px TennixGeist`, fT = `800 ${ts}px TennixGeist`;
        const tl = this.wrap(mc, [...ta.split(/\s+/), ...tb.split(/\s+/)].map((w) => [w, fT]), 297 * u);
        const sw = 0.58 * 305 * u, sh = sw * B.h / B.w, whoH = ws * 1.3;
        return { u, ws, ts, fC, tl, sw, sh, whoH, need: whoH + 22 * u + sh * (1 + 2 * Y) + 48 * u + tl.length * ts * 1.15 }; };
      let fit = plan(W / 349); if (fit.need > Hh) fit = plan(fit.u * Hh / fit.need);
      const u = fit.u, cx0 = (W - 349 * u) / 2, y0 = (Hh - fit.need) / 2, gl = [];
      // the who line: the company, then the role, as on the card (8 px apart)
      mc.font = fit.fC; const cw = mc.measureText(B.co).width + 8 * u;
      let t = H.stampAt + 0.25 + 0.2 * si;
      t = letters(gl, [{ w: B.co, f: fit.fC, x: cx0 + 26 * u }, { w: B.role, f: fit.fC, x: cx0 + 26 * u + cw }], base(fit.fC, y0, fit.whoH), fit.ws, 'body', t, H.bodyStep * 2.5);
      // the screens' places: the stack, centred
      const py = y0 + fit.whoH + 22 * u;
      sec.slabs.forEach((sl, i) => { const dx = (i ? X : -X) * fit.sw, dy = (i ? -Y : Y) * fit.sh; this.size(sl, fit.sw / 100 * H.shrink);
        sl.slot = { x: R.x0 + (W / 2 + dx) / 100, z: R.z0 + (py + fit.sh * (0.5 + Y) + dy) / 100, up: i ? 0 : 1 }; }); // the front one floats above the back one
      // the line, after the screens are down
      const ty = py + fit.sh * (1 + 2 * Y) + 48 * u; t = Math.max(t, 1.4 + 0.2 * si);
      fit.tl.forEach((ln, li) => { t = letters(gl, ln.map((q) => ({ ...q, x: q.x + cx0 + 26 * u })), base(ln[0].f, ty + li * fit.ts * 1.15, fit.ts * 1.15), fit.ts, 'title', t, H.titleStep); });
      // where the glass may lie: between the who line and the line below the screens, and between the box's side lines,
      // a little over each (spill): never over all of the bottom copy, never out to the net
      sec.pen = { x0: F.x0 - H.spill, x1: F.x1 + H.spill, z0: R.z0 + (y0 + fit.whoH) / 100 - H.spill, z1: R.z0 + ty / 100 + H.spill };
      this.cutMaps(sec, R, W, Hh, gl);
    });
    { const F = this.secs[0].fence, sp = H.spill; this.secs[0].pen = { x0: F.x0 - sp, x1: F.x1 + sp, z0: F.z0 - sp, z1: F.z1 + sp }; } // the photo: its box's lines (baseline, side lines, service line), a little over each
    this.events.sort((a, b2) => a.t - b2.t);
    this.ready = true; const was = this.active; this.reset(); if (was) this.land();
  }
  // a section's maps (cm, S px a cm): the cut's depth (the letters times a blur of themselves: a V, deepest along each
  // stroke), and when each texel arrives; and its hits
  cutMaps(sec, R, W, Hh, glyphs) {
    const H = this.P.home, w = Math.round(W * S), h = Math.round(Hh * S);
    sec.cut.off = sec.id !== 'bio' && !H.boxType; if (sec.cut.off) return; // the boxes' type, off for now
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.scale(S, S); x.fillStyle = '#000'; x.fillRect(0, 0, W, Hh); x.textBaseline = 'alphabetic'; return [c, x]; };
    const [tC, tX] = mk(), [kC, kX] = mk(), sizes = new Map(); // times, cracks; a map per letter size
    const Tmax = Math.max(...glyphs.map((q) => q.t)) + 0.5;
    const timeCol = (tt) => { const v = Math.round(Math.min(1, tt / Tmax) * 65535); return `rgb(${v >> 8},${v & 255},0)`; };
    if (H.boom) { tX.fillStyle = timeCol(H.boomAt); tX.fillRect(0, 0, W, Hh); } // the heaps round the words come up with them
    const ls = (g, v) => { if ('letterSpacing' in g) g.letterSpacing = v + 'px'; };
    for (const G2 of glyphs) {
      const key = Math.round(G2.size * 10); if (!sizes.has(key)) sizes.set(key, { size: G2.size, cv: mk(), n: 0 }); sizes.get(key).n++;
      tX.fillStyle = timeCol(G2.t); tX.fillRect(G2.x - 0.5, G2.y - G2.size * 1.0, G2.x1 - G2.x + 1, G2.size * 1.35);
      const X = sizes.get(key).cv[1]; X.font = G2.f; ls(X, G2.ls); X.fillStyle = '#fff'; X.fillText(G2.ch, G2.x, G2.y);
      this.events.push({ t: G2.t, x: R.x0 + (G2.x + G2.x1) / 200, z: R.z0 + (G2.y - G2.size * 0.35) / 100, w: (G2.x1 - G2.x) / 100, kind: G2.kind, size: G2.size });
    }
    // cracks round the name's letters: hairline cuts running out from the hit, arriving just after it
    if (H.cracks > 0 && !H.clay) for (const G2 of glyphs.filter((q) => q.kind === 'name')) {
      const n = Math.round(rnd(1, 3.5) * H.cracks);
      for (let c = 0; c < n; c++) {
        let px = rnd(G2.x, G2.x1), py = Math.random() < 0.5 ? G2.y + 1 : G2.y - G2.size * 0.72, a = (py > G2.y ? 1 : -1) * Math.PI / 2 + rnd(-0.9, 0.9), len = rnd(8, 34) * H.cracks, wdt = rnd(0.5, 0.9);
        kX.strokeStyle = '#fff'; tX.strokeStyle = timeCol(G2.t + 0.03); kX.lineCap = tX.lineCap = 'round';
        while (len > 0 && wdt > 0.12) { const s = rnd(2, 6), nx = px + Math.cos(a) * s, ny = py + Math.sin(a) * s;
          for (const [X, lw] of [[kX, wdt], [tX, wdt + 1.2]]) { X.lineWidth = lw; X.beginPath(); X.moveTo(px, py); X.lineTo(nx, ny); X.stroke(); }
          px = nx; py = ny; a += rnd(-0.6, 0.6); len -= s; wdt *= 0.9; }
      }
    }
    const blur = (c, r) => { const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.filter = `blur(${r}px)`; x.drawImage(c, 0, 0); return o; };
    const px = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const v = (m, bl) => { const a = m / 255, q = Math.min(1, Math.max(0, (bl / 255 - 0.3) / 0.5)); return a * (0.25 + 0.75 * q); };
    const tt = px(tC), D = new Uint8Array(w * h * 4), Tm = new Uint8Array(w * h * 4);
    if (H.clay) { // blown out of clay: each letter's outline wanders and crumbles (warped, rounded, eaten unevenly), so clay
      // could hold it; inside, a trench that is deeper in some places than others; outside, a low ragged lip, the clay the
      // blast threw out in streaks on both sides of the line (damp clay from under the top), and a film of settled dust
      const N = w * h, tr = new Float32Array(N), be = new Float32Array(N), film = new Float32Array(N), spC = document.createElement('canvas'); spC.width = w; spC.height = h;
      const sx = spC.getContext('2d'); sx.fillStyle = '#000'; sx.fillRect(0, 0, w, h); sx.globalCompositeOperation = 'lighter'; sx.lineCap = 'round';
      const REF = 1.5; let Dm = 0, Bm = 0;
      const hs = (x, y, s) => { let q = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s, 982451653); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
      const vz = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        return (hs(xi, yi, s) * (1 - u) + hs(xi + 1, yi, s) * u) * (1 - v) + (hs(xi, yi + 1, s) * (1 - u) + hs(xi + 1, yi + 1, s) * u) * v; };
      const seed = Math.floor(Math.random() * 1e6);
      for (const L of sizes.values()) { const sz = L.size * S, m0 = px(L.cv[0]);
        // 1. the outline: pushed about by noise, rounded off, then eaten in and out unevenly
        const A = 0.018 * sz, f = 0.05 * sz, c = new Uint8ClampedArray(N * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const wx = A * (2 * vz(x / f, y / f, seed) - 1 + 0.5 * (2 * vz(x / f * 2.7, y / f * 2.7, seed + 1) - 1)), wy = A * (2 * vz(x / f, y / f, seed + 2) - 1 + 0.5 * (2 * vz(x / f * 2.7, y / f * 2.7, seed + 3) - 1));
          const X = Math.min(w - 2, Math.max(0, x + wx)), Y = Math.min(h - 2, Math.max(0, y + wy)), xi = X | 0, yi = Y | 0, fx = X - xi, fy = Y - yi, o = (yi * w + xi) * 4;
          const v = (m0[o] * (1 - fx) + m0[o + 4] * fx) * (1 - fy) + (m0[o + w * 4] * (1 - fx) + m0[o + w * 4 + 4] * fx) * fy, q = (y * w + x) * 4;
          c[q] = c[q + 1] = c[q + 2] = v; c[q + 3] = 255; }
        const cc = document.createElement('canvas'); cc.width = w; cc.height = h; cc.getContext('2d').putImageData(new ImageData(c, w, h), 0, 0);
        const bl = px(blur(cc, Math.max(0.5, 0.007 * sz))), fl = px(blur(cc, 0.16 * sz)), m = new Uint8Array(N * 4), f2 = 0.022 * sz;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, t = 0.5 + 0.18 * (2 * vz(x / f2, y / f2, seed + 4) - 1) + 0.3 * (hs(x, y, seed + 9) - 0.5); // crumbled grain by grain at the edge
          m[i * 4] = Math.round(255 * Math.min(1, Math.max(0, (bl[i * 4] / 255 - t) / 0.05 + 0.5)));
          film[i] = Math.max(film[i], Math.min(1, fl[i * 4] / 255 * 2.2) * (0.4 + 0.8 * vz(x / (0.2 * sz), y / (0.2 * sz), seed + 5))); }
        const din = edt(m, w, h), inv = new Uint8Array(N * 4); for (let i = 0; i < N; i++) inv[i * 4] = 255 - m[i * 4];
        const dout = edt(inv, w, h), dep = 0.045 * L.size, wW = Math.max(1, 0.06 * sz), bh = 0.22 * dep, wB = Math.max(2, 0.07 * sz);
        Dm = Math.max(Dm, dep * 1.3); Bm = Math.max(Bm, bh * 1.5);
        // 2. the trench, deeper here and shallower there; the lip, low and broken
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x;
          if (din[i] > 0) { const u = Math.min(1, din[i] / wW), dv = 0.55 + 0.75 * vz(x / (0.14 * sz), y / (0.14 * sz), seed + 6); tr[i] = Math.max(tr[i], dep * dv * (1 - (1 - u) * (1 - u))); }
          else if (dout[i] < wB) { const u = dout[i] / wB; be[i] = Math.max(be[i], bh * Math.pow(1 - u, 1.6) * Math.min(1, dout[i] / 0.8 + 0.6) * (0.3 + 1.1 * vz(x / (0.04 * sz), y / (0.04 * sz), seed + 7))); } }
        // 3. the throw: streaks of clay flung out from the edges, mostly across the line (both sides), short ones many, long ones few
        const K = L.n * (L.size >= 30 ? 28 : 5), hv = Math.min(255, 255 * bh * 1.3 / REF);
        for (let k = 0, tries = 0; k < K && tries < K * 300; tries++) { const i = (Math.random() * N) | 0; if (!(din[i] > 0 && din[i] <= 1.5)) continue; k++;
          const x = i % w, y = (i / w) | 0; let nx = -(din[i + 1] - din[i - 1]), ny = -(din[i + w] - din[i - w]); const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
          let a = Math.atan2(ny, nx) + rnd(-0.6, 0.6); const side = Math.sin(a) >= 0 ? 1 : -1; a = Math.atan2(Math.sin(a) * 0.6 + side * 0.4, Math.cos(a) * 0.6);
          const len = sz * (0.03 + 0.22 * Math.random() ** 2), w0 = sz * rnd(0.012, 0.035), nb = 2 + ((Math.random() * 6) | 0); // spatter: a few clods along the throw, big near, small far
          sx.fillStyle = `rgb(${hv | 0},${hv | 0},${hv | 0})`;
          for (let j = 0; j < nb; j++) { const t = Math.random() ** 0.7, r = w0 * (1 - 0.65 * t) * rnd(0.4, 1.1), l = rnd(-0.5, 0.5) * w0 * (1 + 2 * t);
            sx.globalAlpha = 1 - 0.5 * t; sx.beginPath(); sx.ellipse(x + Math.cos(a) * len * t - Math.sin(a) * l, y + Math.sin(a) * len * t + Math.cos(a) * l, r * rnd(1, 1.8), r, a, 0, 6.283); sx.fill(); }
          sx.globalAlpha = 1; }
      }
      const sp = px(spC);
      for (let i = 0; i < N; i++) { const o = i * 4, s = tr[i] > 0 ? 0 : sp[o] / 255; const b = Math.max(be[i], s * REF);
        D[o] = Math.round(255 * tr[i] / Dm); D[o + 1] = Math.round(255 * Math.min(1, film[i])); D[o + 2] = tr[i] > 0 ? 0 : Math.round(255 * Math.min(1, b / Bm)); D[o + 3] = Math.round(255 * Math.min(1, s * 3));
        Tm[o] = tt[o]; Tm[o + 1] = tt[o + 1]; Tm[o + 3] = 255; }
      sec.cut.clayD = Dm; sec.cut.clayB = Bm; sec.cut.dm = 0;
    } else if (H.vcut) { // V-cut: each point is as deep as it is far from the letter's edge, so every stroke is two flat facets meeting
      // at a sharp spine down its middle; wider strokes go deeper, at the same angle, as a chisel cuts stone
      const dist = new Float32Array(w * h);
      for (const L of sizes.values()) { const m = px(L.cv[0]), dd = edt(m, w, h); for (let i = 0; i < w * h; i++) if (dd[i] > dist[i]) dist[i] = dd[i]; }
      let dm = 0; for (let i = 0; i < w * h; i++) if (dist[i] > dm) dm = dist[i];
      const km = px(kC), kb = px(blur(kC, 0.6 * S));
      for (let i = 0; i < w * h; i++) { const o = i * 4; let d = dm ? dist[i] / dm : 0; if (km[o]) { const k = v(km[o], kb[o]); d = Math.max(d, 0.55 * k * 0.25); if (!dist[i]) D[o + 1] = Math.round(255 * Math.min(1, k * 1.5)); }
        D[o] = Math.round(255 * Math.min(1, d)); D[o + 3] = 255; Tm[o] = tt[o]; Tm[o + 1] = tt[o + 1]; Tm[o + 3] = 255; }
      sec.cut.clayD = 0; sec.cut.dm = dm / S; sec.cut.u.uPxD.value = dm; // cm: the deepest spine's distance from its edge; px of it, for the soft edge
    } else {
      const layers = [...sizes.values()].map((L) => { const big = L.size >= 30; return [px(L.cv[0]), px(blur(L.cv[0], (big ? 0.075 : 0.04) * L.size * S)), 1]; });
      layers.push([px(kC), px(blur(kC, 0.6 * S)), 0.55]);
      for (let i = 0; i < w * h; i++) { const o = i * 4; let d = 0;
        for (const [m, bl, k] of layers) { if (m[o]) d = Math.max(d, k * v(m[o], bl[o])); }
        D[o] = Math.round(255 * Math.min(1, d)); D[o + 3] = 255; Tm[o] = tt[o]; Tm[o + 1] = tt[o + 1]; Tm[o + 3] = 255; }
      sec.cut.dm = 0; sec.cut.clayD = 0;
    }
    sec.cut.set(D, Tm, w, h, R, Tmax);
  }
  rebuild() { this.ready = false; this.build(); }

  // ---------- the sequence ----------
  reset() { // nothing down yet: the glass held up out of sight, nothing cut, no grains
    this.T = 0; this.active = false; this.ev = 0; this.over = null;
    this.dA.fill(0); this.dL.fill(0); this.gA.fill(0); this.gM.fill(0); this.bA.fill(0); this.bM.fill(0);
    for (const s of this.secs) { s.hover = false; s.field = 0; }
    for (const sl of this.slabs) { sl.dropped = false; sl.release = -1; sl.face.group.visible = false; if (sl.body) sl.body.collisionResponse = true; sl.drops = 0; if (sl.base) this.mend(sl); sl.face.unbite();
      if (sl.body) { sl.body.type = CANNON.Body.KINEMATIC; sl.body.position.set(0, 60, 0); sl.body.velocity.setZero(); sl.body.angularVelocity.setZero(); } }
  }
  land() { // boom: each slab falls in turn, the photo first, then Confirmo's
    this.active = true; this.T = 0; this.ev = 0;
    this.secs.forEach((s, si) => s.slabs.forEach((sl, i) => { sl.dropAt = si === 0 ? 0 : 0.1 + 0.2 * (si - 1) + i * rnd(0.08, 0.3); sl.order = i; }));
  }
  drop(sl) { // let go from above somewhere in its section, turned and tilted, turning: a different landing every time
    const H = this.P.home, b = sl.body, F = sl.sec.pen || sl.sec.fence;
    this.contact.restitution = H.bounce; this.contact.friction = H.grip; this.glass2.restitution = H.glassBounce;
    b.type = CANNON.Body.DYNAMIC; b.mass = sl.kg * H.weight; b.updateMassProperties(); b.wakeUp();
    const mx = Math.min(sl.hx, sl.hz) * 0.6, n = sl.sec.slabs.length, wd = (F.x1 - F.x0) / n, X0 = F.x0 + sl.order * wd; // two screens: each starts over its own half, so they don't land on each other
    b.position.set(rnd(X0 + mx, X0 + wd - mx), H.dropH + rnd(0, 0.6) + sl.order * 0.5, rnd(F.z0 + mx, F.z1 - mx));
    const tb = THREE.MathUtils.degToRad(H.tumble), coin = sl.kind === 'disc';
    const q = coin ? new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-Math.PI, Math.PI), rnd(-Math.PI, Math.PI), rnd(-Math.PI, Math.PI))) // the photo coin: any way up, flipping
      : new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-1, 1) * tb, rnd(-0.5, 0.5), rnd(-1, 1) * tb));
    b.quaternion.set(q.x, q.y, q.z, q.w);
    b.velocity.set(rnd(-0.5, 0.5), rnd(-1, 0), rnd(-0.5, 0.5));
    if (coin) b.angularVelocity.set(rnd(-6, 6), rnd(-3, 3), rnd(-6, 6)); // fully random: it may land face down
    else b.angularVelocity.set(rnd(-0.8, 0.8), rnd(-1.2, 1.2), rnd(-0.8, 0.8)); // the screens: never enough to land face down
    sl.dropped = true; sl.release = -1;
  }

  // ---------- the hover: an anti-gravity field over a whole section ----------
  pointer(ndc) { // ndc: {x, y} on the frame, or null when the pointer is off it
    let on = null, p = new THREE.Vector3();
    if (ndc && this.ready) { const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.cam);
      if (rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) on = this.secs.find((s) => p.x > s.fence.x0 && p.x < s.fence.x1 && p.z > s.fence.z0 && p.z < s.fence.z1) || null; }
    if (on === this.over) { if (on) this.last = { x: p.x, z: p.z }; return; }
    if (this.over) this.letGo(this.over, this.last);
    this.over = on && this.active ? on : null;
    if (this.over) { this.last = { x: p.x, z: p.z }; this.over.hover = true; for (const sl of this.over.slabs) { sl.release = -1; if (sl.body) { sl.body.wakeUp(); sl.body.collisionResponse = false; } } } // in the field they pass through each other to their places
  }
  letGo(sec, E) { // the field dies away: each point round the edge loses it over 'sag' seconds, the far ones (from the exit) first
    const H = this.P.home; sec.hover = false; if (!E) return;
    for (const sl of sec.slabs) { if (!sl.dropped) continue; const b = sl.body; b.wakeUp(); b.collisionResponse = true;
      const pts = sl.rim.map((lp) => { const wp = b.quaternion.vmult(lp).vadd(b.position); return { lp, d: Math.hypot(wp.x - E.x, wp.z - E.z) }; });
      const dmin = Math.min(...pts.map((q) => q.d)), dmax = Math.max(...pts.map((q) => q.d)) + 1e-6;
      for (const q of pts) q.from = H.letGo * (dmax - q.d) / (dmax - dmin) * rnd(0.6, 1.4); // far: 0, near: letGo, each a little earlier or later
      sl.hold = pts; sl.release = 0; sl.onRay = sl.kind === 'disc'; // the photo falls back down the line it was pulled up
    }
  }

  // the field's and the fence's forces, on every physics step (cannon clears forces after each step)
  forces(h) {
    const H = this.P.home;
    for (const sl of this.slabs) {
      const b = sl.body; if (!b || !sl.dropped) continue;
      const m = b.mass, N = sl.rim.length;
      if (sl.sec.hover) { // the field: lift to its place, square and level, bobbing a little
        // its place: on the camera's line through where it is framed on the court, as high as it takes to look that size
        // (seen from the camera a slab at height y looks cy / (cy - y) times bigger: at its shrink, it fills its frame)
        const c = this.cam.position, y = c.y * (1 - H.shrink) + (sl.slot.up ? H.sep : 0) + 0.02 * Math.sin(performance.now() / 600 + sl.order), fr = y / c.y;
        const w = H.snap, K = w * w, Cd = 2 * H.hold * w, tgt = new CANNON.Vec3(sl.slot.x + (c.x - sl.slot.x) * fr, y, sl.slot.z + (c.z - sl.slot.z) * fr);
        const f = tgt.vsub(b.position).scale(K * m).vsub(b.velocity.scale(Cd * m)); f.y += m * G; b.applyForce(f);
        const qc = b.quaternion; let qe = new CANNON.Quaternion(-qc.x, -qc.y, -qc.z, qc.w);
        if (sl.kind === 'disc') { const tq = this.photoLean(sl); qe = new CANNON.Quaternion(tq.x, tq.y, tq.z, tq.w).mult(qe); } // the photo leans toward you
        if (qe.w < 0) { qe.x = -qe.x; qe.y = -qe.y; qe.z = -qe.z; qe.w = -qe.w; }
        const I = m * (sl.hx * sl.hx + sl.hz * sl.hz) / 4;
        b.applyTorque(new CANNON.Vec3(qe.x * 2, qe.y * 2, qe.z * 2).scale(K * I).vsub(b.angularVelocity.scale(Cd * I)));
        continue;
      }
      if (sl.release >= 0) { // losing the field: each point's share of the weight is held less and less (eased), with a thick drag that thins with it
        sl.release += h; let left = 0;
        for (const q of sl.hold) { const k = Math.min(1, Math.max(0, (sl.release - q.from) / Math.max(0.01, H.sag))), hold = 1 - k * k * (3 - 2 * k); if (hold <= 0) continue; left++;
          const wp = b.quaternion.vmult(q.lp), vp = b.velocity.vadd(b.angularVelocity.cross(wp));
          b.applyForce(new CANNON.Vec3(-vp.x * 2 * m / N * hold, (G - vp.y * 2) * m / N * hold, -vp.z * 2 * m / N * hold), wp); } // a thin drag: it lets go and speeds up
        if (!left && sl.kind === 'disc') { sl.release = -1; b.angularVelocity.vadd(new CANNON.Vec3(rnd(-0.8, 0.8), rnd(-1.2, 1.2), rnd(-0.8, 0.8)), b.angularVelocity); } // the photo: a random turn as it goes, but straight down (no drift)
        else if (!left) { sl.release = -1; // the field is gone: a last twist and drift as it drops, so it lands somewhere else every time
          b.angularVelocity.vadd(new CANNON.Vec3(rnd(-0.6, 0.6), rnd(-1.2, 1.2), rnd(-0.6, 0.6)), b.angularVelocity);
          b.velocity.vadd(new CANNON.Vec3(rnd(-0.6, 0.6), 0, rnd(-0.6, 0.6)), b.velocity); }
      }
      if (sl.onRay) { // let go, the photo falls straight away from you, back down your line of sight onto its place (where it was
        // floating over): as it drops it keeps to that line, turning and tumbling as it likes, until it meets the court
        const c = this.cam.position, p = b.position, v = b.velocity;
        if (sl.sec.hover || p.y < sl.hx + 0.1) sl.onRay = false;
        else { const kx = (c.x - sl.slot.x) / c.y, kz = (c.z - sl.slot.z) / c.y, hx = sl.slot.x + kx * p.y, hz = sl.slot.z + kz * p.y;
          b.applyForce(new CANNON.Vec3(m * (400 * (hx - p.x) + 40 * (kx * v.y - v.x)), 0, m * (400 * (hz - p.z) + 40 * (kz * v.y - v.z)))); } }
      // the screens land face up: if one is going over (knocked by the other), it is turned back before it can land face down (the coin is left to fall as it falls)
      const up = b.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
      if (sl.kind !== 'disc' && up.y < 0.3 && b.position.y < 1.5) { const I = m * (sl.hx * sl.hx + sl.hz * sl.hz) / 4, ax = up.cross(new CANNON.Vec3(0, 1, 0)); b.wakeUp();
        b.applyTorque(ax.scale(60 * I * (0.3 - up.y)).vsub(b.angularVelocity.scale(4 * I))); }
      // the fence: a corner over the section's lines is pushed back in, and slowed, so nothing slides or bounces out
      const F = sl.sec.pen || sl.sec.fence; // the screens: their pen, inside the copy; the photo: the back court
      for (const lp of sl.rim) { const wp = b.quaternion.vmult(lp), p = wp.vadd(b.position);
        const ex = p.x < F.x0 ? p.x - F.x0 : p.x > F.x1 ? p.x - F.x1 : 0, ez = p.z < F.z0 ? p.z - F.z0 : p.z > F.z1 ? p.z - F.z1 : 0;
        if (!ex && !ez) continue;
        b.wakeUp(); // pushed at its centre, so the fence never props it up like a wall; going out, it is stopped dead
        if (ex && Math.sign(b.velocity.x) === Math.sign(ex)) b.velocity.x *= -0.2;
        if (ez && Math.sign(b.velocity.z) === Math.sign(ez)) b.velocity.z *= -0.2;
        b.applyForce(new CANNON.Vec3(ex ? (-400 * ex - 12 * b.velocity.x) * m / N : 0, 0, ez ? (-400 * ez - 12 * b.velocity.z) * m / N : 0)); }
    }
  }

  // ---------- each frame ----------
  update(dt, sunDir) {
    if (!this.ready) return;
    const H = this.P.home, on = H.on;
    this.dust.visible = this.grains.visible = on;
    for (const s of this.secs) { const v = on && !s.cut.off, C = H.clay && !!s.cut.clayD, V = !C && H.vcut && !!s.cut.dm; s.cut.cut.visible = v && !V && !C; s.cut.cutV.visible = v && V; s.cut.cutC.visible = v && C; s.cut.u.uUnder.value.set(H.under); }
    for (const sl of this.slabs) sl.face.group.visible = on && sl.dropped;
    if (!on) return;
    if (this.active) this.T += dt;
    for (const s of this.secs) { const u = s.cut.u;
      u.uDepth.value = H.clay && s.cut.clayD ? s.cut.clayD / 100 : H.vcut && s.cut.dm ? s.cut.dm * H.bevel / 100 : H.depth / 100; u.uBerm.value = H.clay ? (s.cut.clayB || 0) / 100 : 0; u.uDark.value = H.dark; u.uSun.value.copy(sunDir); u.uT.value = this.active ? this.T : -1;
    }
    for (const sl of this.slabs) if (H.glass && this.active && !sl.dropped && this.T >= sl.dropAt) this.drop(sl);
    // hits: dust and grains, and a jolt for the name's letters
    while (this.active && this.ev < this.events.length && this.events[this.ev].t <= this.T) this.hit(this.events[this.ev++]);
    this.stepDust(dt); this.stepGrains(dt); this.stepBits(dt);
    this.dmgT = (this.dmgT || 0) + dt; if (this.dmgT > 1 / 20) { for (const sl of this.slabs) if (sl.base && ((sl.dead && sl.dead.t < 1) || (!sl.dead && (sl.blots.length || sl.cols.length || sl.rows.length)))) this.paintDmg(sl, this.dmgT); this.dmgT = 0; } // the dead display spreads, the stuck columns flicker
    this.shakeV *= Math.exp(-dt * 14);
    if (!this.slabs.some((sl) => sl.dropped)) return;
    this.world.step(1 / 240, Math.min(dt, 1 / 15), 16);
    for (const sl of this.slabs) { if (!sl.dropped) continue; const b = sl.body;
      // the air it pushes as it comes down blows the loose clay and grains away from under it, within a short range
      if (b.velocity.y < -0.2) {
        let low = 1e9; for (const lp of sl.rim) low = Math.min(low, b.position.y + b.quaternion.vmult(lp).y);
        const near = Math.max(0, 1 - low / 0.6), big = Math.sqrt(sl.W2 * sl.H2 / 0.8);
        if (near > 0) { const r = Math.max(sl.hx, sl.hz) * 1.6 + 0.3, f = -b.velocity.y * near * near * H.blow * dt * 9 * Math.min(2.5, big);
          this.hooks.blowClay?.(b.position.x, b.position.z, r, f); this.blowGrains(b.position.x, b.position.z, r, f); } }
      sl.face.group.position.set(b.position.x, b.position.y, b.position.z);
      sl.face.group.quaternion.copy(new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w).multiply(this.qFlat));
    }
  }
  // the photo, pulled: its face turned from straight up toward the camera (pulled, it sits on the camera's line through its place, so that line is the way to the camera), by photoTilt degrees (all the way: square to the camera)
  photoFull(sl) { const c = this.cam.position, p = sl.slot, d = new THREE.Vector3(c.x - p.x, c.y, c.z - p.z).normalize(); return THREE.MathUtils.radToDeg(Math.acos(Math.min(1, d.y))); }
  photoLean(sl) {
    const c = this.cam.position, p = sl.slot, d = new THREE.Vector3(c.x - p.x, c.y, c.z - p.z).normalize(), up = new THREE.Vector3(0, 1, 0);
    const full = Math.acos(Math.min(1, d.y)), t = this.P.home.photoTilt == null ? full : THREE.MathUtils.degToRad(this.P.home.photoTilt);
    const ax = up.clone().cross(d); if (ax.lengthSq() < 1e-9) return new THREE.Quaternion();
    return new THREE.Quaternion().setFromAxisAngle(ax.normalize(), t);
  }

  // ---------- knocks: a jolt, chips, cracks ----------
  knock(sl, e) { // every real drop wears the glass a little more, and the damage compounds toward 'life' drops
    const v = Math.abs(e.contact.getImpactVelocityAlongNormal()), now = this.T; if (!this.active || v < 1.5) return;
    if (now - (sl.lastKnock ?? -9) < 0.25) return; sl.lastKnock = now; // one knock per landing, not one per contact point
    this.shakeV = Math.min(0.004, this.shakeV + 1.5e-6 * sl.body.mass * v);
    if (v < 4) return; // a drop, not a bounce or a nudge
    const H = this.P.home, b = sl.body, r = e.contact.bi === b ? e.contact.ri : e.contact.rj, at = r.vadd(b.position);
    const n = ++sl.drops, s = Math.min(1, n / H.life), lp = b.quaternion.conjugate().vmult(r), px = lp.x / sl.s + sl.w / 2, py = lp.z / sl.s + sl.h / 2;
    if (n >= 2) { this.chips(at, Math.round(1 + 30 * s * s + rnd(0, 2))); this.notch(sl, px, py, s); } // from the second drop the edge chips, more each time
    this.crack(sl, px, py, n);
  }
  chips(at, n) { // bits of glass thrown out from the knock
    for (let i = 0; i < n; i++) { const j = this.bI = (this.bI + 1) % this.BN, a = Math.random() * Math.PI * 2, sp = rnd(0.4, 2.4);
      this.bP[j * 3] = at.x; this.bP[j * 3 + 1] = Math.max(0.01, at.y); this.bP[j * 3 + 2] = at.z;
      this.bV[j * 3] = Math.cos(a) * sp; this.bV[j * 3 + 1] = rnd(1, 3.2); this.bV[j * 3 + 2] = Math.sin(a) * sp;
      this.bS[j] = rnd(0.02, 0.06); this.bR[j] = Math.random(); this.bA[j] = 1; this.bM[j] = 1; } // size in proportion: the glass is ~17x a phone's, so a 1-3 mm chip is 2-6 cm
  }
  stepBits(dt) { // glass bounces off the court a few times, skids, and stays
    let any = false;
    for (let j = 0; j < this.BN; j++) { if (!this.bM[j]) continue; any = true; const o = j * 3;
      this.bV[o + 1] -= G * dt; this.bP[o] += this.bV[o] * dt; this.bP[o + 1] += this.bV[o + 1] * dt; this.bP[o + 2] += this.bV[o + 2] * dt;
      if (this.bP[o + 1] <= 0.003) { this.bP[o + 1] = 0.003;
        if (this.bV[o + 1] < -0.5) { this.bV[o + 1] *= -0.42; this.bV[o] *= 0.75; this.bV[o + 2] *= 0.75; this.bR[j] = (this.bR[j] + rnd(0.1, 0.4)) % 1; } // a bounce, and a turn
        else { this.bV[o + 1] = 0; const fr = Math.exp(-dt * 5); this.bV[o] *= fr; this.bV[o + 2] *= fr; if (Math.hypot(this.bV[o], this.bV[o + 2]) < 0.01) this.bM[j] = 0; } } }
    const g = this.bits.geometry.attributes; if (any) g.position.needsUpdate = true; g.a.needsUpdate = g.s.needsUpdate = g.r.needsUpdate = true;
    this.bitMat.uniforms.vh.value = this.renderer.domElement.height;
  }
  notch(sl, px, py, s) { // where bits came off, the glass's real edge has a bite out of it, as deep as the bits it threw (the screen under it stays)
    const b = GLASS.bezel, lx = px - sl.w / 2, ly = sl.h / 2 - py; let ox, oy, onx, ony; // the nearest point of the glass's outline, in the face's units
    if (sl.kind === 'disc') { const R = sl.w / 2 + b, a = Math.atan2(ly, lx); onx = Math.cos(a); ony = Math.sin(a); ox = onx * R; oy = ony * R; }
    else { const hx = sl.w / 2 + b, hy = sl.h / 2 + b, rr = sl.radius + b, qx = Math.abs(lx) - (hx - rr), qy = Math.abs(ly) - (hy - rr), sx = Math.sign(lx) || 1, sy = Math.sign(ly) || 1;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); onx = sx * qx / l; ony = sy * qy / l; ox = sx * (hx - rr) + onx * rr; oy = sy * (hy - rr) + ony * rr; }
      else if (qx > qy) { onx = sx; ony = 0; ox = sx * hx; oy = Math.max(-hy + rr, Math.min(hy - rr, ly)); }
      else { onx = 0; ony = sy; oy = sy * hy; ox = Math.max(-hx + rr, Math.min(hx - rr, lx)); } }
    const dep = rnd(4, 8) + 32 * s; sl.face.bite(ox, oy, onx, ony, dep, dep * rnd(2, 3.5)); // shallow at first (in the glass's rim), into the screen's edge as it worsens
  }
  // a cracked screen, as a phone's, built up drop by drop: the first drop leaves a hairline; each one after runs the old
  // cracks on and breaks a bigger web where it hit (rays, then rings, then a crushed centre). Under the web each shard sits a
  // little off, more as it gets worse. The display goes in stages: lines first, then dead blots, then smears; at 'life'
  // drops it dies. The photo is paper: its glass cracks, the paper under it stays whole.
  dmgLayers(sl) {
    if (sl.base) return; const cv = sl.tex.image, mk = () => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; return c; };
    sl.base = mk(); sl.base.getContext('2d').drawImage(cv, 0, 0); sl.web = mk(); sl.disp = mk(); sl.blots = []; sl.cols = []; sl.rows = []; sl.smears = []; sl.shards = []; sl.tips = []; sl.dead = null;
  }
  crack(sl, px, py, n) {
    this.dmgLayers(sl);
    const H = this.P.home, s = Math.min(1, n / H.life), D = Math.min(sl.w, sl.h), k = sl.tex.image.width / sl.w, g = sl.web.getContext('2d');
    px = Math.min(sl.w - 4, Math.max(4, px)); py = Math.min(sl.h - 4, Math.max(4, py));
    if (sl.kind === 'disc') { const c = sl.w / 2, d = Math.hypot(px - c, py - c); if (d > c - 4) { px = c + (px - c) * (c - 4) / d; py = c + (py - c) * (c - 4) / d; } }
    g.save(); g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round';
    const stroke = (pts, w, a = 0.9) => { for (const [col, lw, o] of [[`rgba(0,0,0,${0.35 * a})`, w + 0.7, 0.5], [`rgba(255,255,255,${a})`, w, 0]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + o, y + o) : g.moveTo(x + o, y + o))); g.stroke(); } };
    // the old cracks run on
    const run = sl.tips.slice().sort(() => Math.random() - 0.5).slice(0, 3 + Math.round(9 * s)); // some of the old cracks run on
    for (const t of run) { const pts = [[t.x, t.y]], len = D * rnd(0.03, 0.1) * (0.4 + s); let l = 0;
      while (l < len) { const st = rnd(5, 14); t.a += rnd(-0.25, 0.25); t.x += Math.cos(t.a) * st; t.y += Math.sin(t.a) * st; l += st; pts.push([t.x, t.y]); }
      stroke(pts, t.w); t.w = Math.max(0.5, t.w * 0.9); }
    // the new break, bigger as the glass weakens
    const L = D * (0.04 + 0.7 * Math.pow(s, 0.8)), nr = Math.max(1, Math.round(1 + 11 * s + rnd(-1, 1.5))), rays = [];
    const ray = (x, y, a, len, w, depth, keep) => { const pts = [[x, y]]; let l = 0;
      while (l < len) { const st = rnd(4, 14); a += rnd(-0.28, 0.28); x += Math.cos(a) * st; y += Math.sin(a) * st; l += st; pts.push([x, y]);
        if (depth < 2 && n >= 3 && Math.random() < 0.07) ray(x, y, a + rnd(-1, 1), (len - l) * rnd(0.3, 0.7), w * 0.7, depth + 1, false); }
      stroke(pts, w); if (keep) rays.push(pts); sl.tips.push({ x, y, a, w }); if (sl.tips.length > 40) sl.tips.shift(); };
    const a0 = rnd(0, 6.283); for (let i = 0; i < nr; i++) ray(px, py, a0 + i / nr * Math.PI * 2 + rnd(-0.25, 0.25), L * rnd(0.55, 1), rnd(0.6, 1.0) + 0.6 * s, 0, true);
    const at = (pts, r) => { let acc = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc + d >= r) { const t = (r - acc) / d; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]; } acc += d; } return null; };
    const slice = (pts, r0, r1) => { const out = [at(pts, r0)]; let acc = 0; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc > r0 && acc < r1) out.push(pts[i]); } out.push(at(pts, r1)); return out; };
    if (n >= 3 && rays.length >= 3) for (let i = 0; i < rays.length; i++) { // rings, and the shards they cut
      const A = rays[i], B = rays[(i + 1) % rays.length], nring = Math.min(4, 1 + Math.floor(s * 4 + rnd(0, 1.5)));
      let rA0 = 0, rB0 = 0, mid0 = null;
      for (let j = 1; j <= nring; j++) { const r = L * 0.1 * j ** 1.45, rA = r * rnd(0.85, 1.15), rB = r * rnd(0.85, 1.15), a = at(A, rA), b = at(B, rB); if (!a || !b) break;
        const mid = [(a[0] + b[0]) / 2 + rnd(-3, 3), (a[1] + b[1]) / 2 + rnd(-3, 3)]; stroke([a, mid, b], rnd(0.5, 1), 0.75);
        if (sl.kind === 'rect') { const poly = [...slice(A, rA0, rA), mid, ...slice(B, rB0, rB).reverse()]; if (mid0) poly.push(mid0);
          const cx = poly.reduce((q, p) => q + p[0], 0) / poly.length, cy = poly.reduce((q, p) => q + p[1], 0) / poly.length, off = rnd(1.5, 4.5) * (0.3 + 1.2 * s) / Math.sqrt(j), ang = rnd(0, 6.283);
          sl.shards.push({ poly, cx, cy, dx: Math.cos(ang) * off, dy: Math.sin(ang) * off, rot: rnd(-0.008, 0.008) * (0.3 + s), tint: Math.random() < 0.5 ? `rgba(255,255,255,${rnd(0.03, 0.08)})` : `rgba(0,0,0,${rnd(0.005, 0.025)})` }); }
        rA0 = rA; rB0 = rB; mid0 = mid; } }
    if (n >= 3) for (let i = 0; i < 4 + 22 * s; i++) { const a = rnd(0, 6.283), r = rnd(0, 16) * (0.3 + s), x = px + Math.cos(a) * r, y = py + Math.sin(a) * r, sz = rnd(1.5, 5); // the crushed centre
      g.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${rnd(0.15, 0.5)})` : `rgba(0,0,0,${rnd(0.1, 0.35)})`;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-sz, sz), y + rnd(-sz, sz)); g.lineTo(x + rnd(-sz, sz), y + rnd(-sz, sz)); g.closePath(); g.fill(); }
    g.restore(); sl.cracks++;
    if (sl.kind === 'rect' && !sl.dead) { // the display behind it, in stages
      const fr = ['#7a2cff', '#18ff9a', '#ff2bd6', '#2be6ff', '#ffe14a'], pick = () => fr[Math.floor(Math.random() * fr.length)];
      const blot = (x, y, rmax, delay) => sl.blots.push({ x, y, r: 0, rmax, t: -delay, fringe: pick(), h: Array.from({ length: 5 }, (_, i) => [rnd(0, 0.35) / (i + 1), rnd(0, 6.283)]) });
      // a dead line of the panel: one crisp, saturated line, pixel thin, the whole height (or width), apart from the others
      const line = (pos) => ({ pos, w: rnd(1.2, 2.2), col: pick(), flick: rnd(0, 1) });
      if (n >= 5 && Math.random() < 0.3 + 0.6 * s) { const nb = 1 + Math.floor(rnd(0, 1 + 2 * s)); let x = px + rnd(-40, 40); for (let i = 0; i < nb; i++) { sl.cols.push(line(Math.min(sl.w - 3, Math.max(3, x)))); x += rnd(10, 40) * (Math.random() < 0.5 ? 1 : -1); } }
      if (n >= 8 && Math.random() < 0.2 + 0.5 * s) { const nb = 1 + Math.floor(rnd(0, 1 + s)); let y = py + rnd(-60, 60); for (let i = 0; i < nb; i++) { sl.rows.push(line(Math.min(sl.h - 3, Math.max(3, y)))); y += rnd(14, 60) * (Math.random() < 0.5 ? 1 : -1); } }
      if (n >= 6 && Math.random() < 0.25 + 0.5 * s) { blot(px, py, rnd(15, 45) * (0.4 + 1.4 * s), 0); if (n >= 14) for (let i = 0; i < Math.floor(rnd(0, 3)); i++) { const a = rnd(0, 6.283), d = rnd(20, 70); blot(px + Math.cos(a) * d, py + Math.sin(a) * d, rnd(10, 35) * (0.4 + s), rnd(0.4, 2.5)); } }
      if (n >= 10 && Math.random() < 0.5) sl.smears.push({ y: py + rnd(-20, 20), h: rnd(6, 30), dir: Math.random() < 0.5 ? 1 : -1 });
      if (n >= H.life) sl.dead = { t: 0 }; // the phone dies: a last flicker, then black under the broken glass
    }
    this.paintDmg(sl, 0);
  }
  paintDmg(sl, dt) { // the display (picture, dead pixels, lines), then the glass over it in shards, then the web
    const cv = sl.tex.image, k = cv.width / sl.w, d = sl.disp.getContext('2d');
    for (const b of sl.blots) { b.t += dt; if (b.t > 0) b.r += (b.rmax - b.r) * Math.min(1, dt * 0.45); }
    d.drawImage(sl.base, 0, 0);
    d.save(); d.scale(k, k);
    for (const s2 of sl.smears) { const y = Math.max(0, Math.min(sl.h - 1, s2.y)); d.drawImage(sl.base, 0, y * k, cv.width, 1.5 * k, 0, y + (s2.dir > 0 ? 0 : -s2.h), sl.w, s2.h); }
    const now = performance.now();
    for (const [list, vert] of [[sl.cols, true], [sl.rows, false]]) for (const c of list) {
      d.globalAlpha = 0.85 + 0.15 * Math.sin(now / 90 + c.flick * 9); d.fillStyle = c.col;
      if (vert) d.fillRect(c.pos, 0, c.w, sl.h); else d.fillRect(0, c.pos, sl.w, c.w); }
    d.globalAlpha = 1;
    for (const b of sl.blots) { if (b.r < 0.5) continue;
      const shape = (sc) => { d.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; let r = b.r * sc; for (let j = 0; j < b.h.length; j++) r *= 1 + b.h[j][0] * Math.sin((j + 2) * a + b.h[j][1]); const x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r; i ? d.lineTo(x, y) : d.moveTo(x, y); } d.closePath(); };
      d.shadowColor = b.fringe; d.shadowBlur = Math.max(2, b.r * 0.35) * k; d.fillStyle = b.fringe; shape(1.06); d.fill();
      d.shadowColor = 'rgba(0,0,0,0.9)'; d.shadowBlur = 3 * k; d.fillStyle = '#020203'; shape(1); d.fill(); d.shadowBlur = 0; }
    d.restore(); d.shadowBlur = 0;
    if (sl.dead) { sl.dead.t += dt; const a = Math.min(1, sl.dead.t / 0.8), fl = a < 1 && Math.random() < 0.5 ? Math.random() * 0.6 : 0; // dead: it flickers out to black
      d.fillStyle = `rgba(6,7,9,${Math.min(1, a + fl)})`; d.fillRect(0, 0, cv.width, cv.height); }
    const g = cv.getContext('2d'); g.drawImage(sl.disp, 0, 0);
    for (const s2 of sl.shards) { // each shard shows the display a little moved and turned
      g.save(); g.scale(k, k); g.beginPath(); s2.poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
      g.translate(s2.cx + s2.dx, s2.cy + s2.dy); g.rotate(s2.rot); g.translate(-s2.cx, -s2.cy);
      g.drawImage(sl.disp, 0, 0, sl.w, sl.h); g.fillStyle = s2.tint; g.fillRect(-20, -20, sl.w + 40, sl.h + 40); g.restore(); }
    g.drawImage(sl.web, 0, 0); sl.tex.needsUpdate = true;
  }
  mend(sl) { if (!sl.base) return; const g = sl.tex.image.getContext('2d'); g.drawImage(sl.base, 0, 0); sl.tex.needsUpdate = true; sl.cracks = 0; sl.web.getContext('2d').clearRect(0, 0, sl.web.width, sl.web.height); sl.blots = []; sl.cols = []; sl.rows = []; sl.smears = []; sl.shards = []; sl.tips = []; sl.dead = null; } // a new load: new glass

  get shake() { return this.shakeV * this.P.home.shake; } // the jolt to add to the camera, radians
  get stats() { return this.slabs.map((sl) => ({ section: sl.sec.id, w: +sl.W2.toFixed(3), h: +sl.H2.toFixed(3), th: +sl.th.toFixed(4), kg: +sl.kg.toFixed(1) })); }
  pop(e) { // the line under the word goes off: a puff of clay dust goes up and spreads, clods fly and land, then it all settles
    const H = this.P.home, heavy = e.kind === 'name', clay = new THREE.Color(this.P.clay.base), dc = clay.clone().lerp(new THREE.Color('#f2e2d2'), 0.4), c = new THREE.Color();
    // the dust: as the ball's bounce kicks it up, only more of it: fine clay dust thrown out low, across the line both ways
    // more than along it, slowed by the air, drifting up a touch, spreading and thinning out within a second or two
    const n = Math.round((heavy ? 200 : 28) * H.dust), puffCol = new THREE.Color('#eec0a2');
    for (let i = 0; i < n; i++) { const j = this.dI = (this.dI + 1) % this.DN, side = Math.random() < 0.5 ? 1 : -1, a = Math.random() < 0.7 ? side * Math.PI / 2 + rnd(-0.9, 0.9) : Math.random() * Math.PI * 2, sp = rnd(0.3, 1.8) * (heavy ? 1.3 : 0.8);
      this.dP[j * 3] = e.x + rnd(-0.5, 0.5) * e.w; this.dP[j * 3 + 1] = 0.005; this.dP[j * 3 + 2] = e.z + rnd(-0.3, 0.3) * e.size / 100;
      this.dV[j * 3] = Math.cos(a) * sp; this.dV[j * 3 + 1] = 2.5 * (0.04 + Math.random() ** 1.5 * 0.45) * (heavy ? 1.3 : 0.8); this.dV[j * 3 + 2] = Math.sin(a) * sp;
      c.copy(puffCol).multiplyScalar(rnd(0.9, 1.05)); this.dC[j * 3] = c.r; this.dC[j * 3 + 1] = c.g; this.dC[j * 3 + 2] = c.b;
      this.dL[j] = this.dL0[j] = rnd(0.6, 1.8) * (heavy ? 1.25 : 1); this.dS[j] = this.dS0[j] = rnd(0.02, 0.07) * (heavy ? 1.7 : 1.15); this.dA[j] = 0; this.dK[j] = 1; }
    const m = Math.round((heavy ? 120 : 10) * H.dust);
    for (let i = 0; i < m; i++) { const j = this.gI = (this.gI + 1) % this.GN, a = Math.random() * Math.PI * 2, sp = rnd(0.4, 3.5) * (heavy ? 1 : 0.5);
      this.gP[j * 3] = e.x + rnd(-0.5, 0.5) * e.w; this.gP[j * 3 + 1] = 0.005; this.gP[j * 3 + 2] = e.z + rnd(-0.25, 0.25) * e.size / 100;
      this.gV[j * 3] = Math.cos(a) * sp; this.gV[j * 3 + 1] = rnd(1, 3.5) * (heavy ? 1 : 0.6); this.gV[j * 3 + 2] = Math.sin(a) * sp;
      c.copy(clay).multiplyScalar(rnd(0.7, 1.1)); this.gC[j * 3] = c.r; this.gC[j * 3 + 1] = c.g; this.gC[j * 3 + 2] = c.b;
      this.gS[j] = heavy ? rnd(0.008, 0.03) : rnd(0.005, 0.016); this.gA[j] = 1; this.gM[j] = 1; }
    if (heavy) this.shakeV = Math.min(0.006, this.shakeV + 0.003);
  }
  hit(e) {
    if (this.P.home.boom) { this.pop(e); return; }
    const H = this.P.home, heavy = e.kind === 'name', mid = e.kind === 'title';
    // the chalky puff
    const n = Math.round((heavy ? 50 : mid ? 14 : 2) * H.dust), chalk = new THREE.Color(H.under).lerp(new THREE.Color('#ffffff'), 0.55); // concrete dust
    for (let i = 0; i < n; i++) { const j = this.dI = (this.dI + 1) % this.DN, a = Math.random() * Math.PI * 2, sp = heavy ? rnd(0.6, 3) : rnd(0.2, 1);
      this.dP[j * 3] = e.x + rnd(-0.5, 0.5) * e.w; this.dP[j * 3 + 1] = 0.01; this.dP[j * 3 + 2] = e.z + rnd(-0.2, 0.2) * e.size / 100;
      this.dV[j * 3] = Math.cos(a) * sp; this.dV[j * 3 + 1] = heavy ? rnd(0.5, 2.4) : rnd(0.2, 0.9); this.dV[j * 3 + 2] = Math.sin(a) * sp;
      this.dC[j * 3] = chalk.r; this.dC[j * 3 + 1] = chalk.g; this.dC[j * 3 + 2] = chalk.b;
      this.dL[j] = rnd(0.5, 1.4); this.dS[j] = rnd(0.016, 0.04) * (heavy ? 1.6 : 1); this.dA[j] = 0.55; this.dK[j] = 0; }
    // the grains of court the cut throws out: they land and stay where they fall
    const m = Math.round((heavy ? 140 : mid ? 45 : 9) * H.dust), base = new THREE.Color(this.P.court.inside), c = new THREE.Color();
    for (let i = 0; i < m; i++) { const j = this.gI = (this.gI + 1) % this.GN, a = Math.random() * Math.PI * 2, sp = heavy ? rnd(0.3, 2.6) : mid ? rnd(0.2, 1.4) : rnd(0.1, 0.6);
      this.gP[j * 3] = e.x + rnd(-0.5, 0.5) * e.w; this.gP[j * 3 + 1] = 0.005; this.gP[j * 3 + 2] = e.z + rnd(-0.25, 0.25) * e.size / 100;
      this.gV[j * 3] = Math.cos(a) * sp; this.gV[j * 3 + 1] = heavy ? rnd(0.4, 2.2) : mid ? rnd(0.3, 1.3) : rnd(0.1, 0.6); this.gV[j * 3 + 2] = Math.sin(a) * sp;
      if (Math.random() < 0.75) c.set(H.under).multiplyScalar(rnd(0.7, 1.15)); // what the cut digs out: crumbs of the concrete under the court
      else c.copy(base).lerp(new THREE.Color('#ffffff'), rnd(0.05, 0.3)).multiplyScalar(rnd(0.85, 1.1)); // and flakes of its paint
      this.gC[j * 3] = c.r; this.gC[j * 3 + 1] = c.g; this.gC[j * 3 + 2] = c.b;
      this.gS[j] = (heavy ? rnd(0.008, 0.028) : mid ? rnd(0.007, 0.022) : rnd(0.005, 0.016)); this.gA[j] = 1; this.gM[j] = 1; }
    if (heavy) this.shakeV = Math.min(0.004, this.shakeV + 0.0022);
  }
  stepDust(dt) {
    for (let j = 0; j < this.DN; j++) { if (this.dL[j] <= 0) { this.dA[j] = 0; continue; }
      const o = j * 3; this.dL[j] -= dt;
      if (this.dK[j]) { // the puff, as the ball's: slowed by the air (out at 3/s, up at 2.5/s), a slow drift up, growing 4x as it thins
        const dr = Math.exp(-dt * 3); this.dV[o] *= dr; this.dV[o + 2] *= dr; this.dV[o + 1] *= Math.exp(-dt * 2.5);
        this.dP[o] += this.dV[o] * dt; this.dP[o + 1] += (this.dV[o + 1] + 0.03) * dt; this.dP[o + 2] += this.dV[o + 2] * dt;
        const u = this.dL0[j] - this.dL[j], k = Math.min(1, u / this.dL0[j]); this.dS[j] = this.dS0[j] * (1 + k * 3);
        this.dA[j] = Math.min(1, u / 0.03) * (1 - k) ** 1.5 * 0.6; continue; }
      this.dV[o + 1] -= 2.5 * dt;
      const drag = Math.exp(-dt * 3); this.dV[o] *= drag; this.dV[o + 2] *= drag;
      this.dP[o] += this.dV[o] * dt; this.dP[o + 1] += this.dV[o + 1] * dt; this.dP[o + 2] += this.dV[o + 2] * dt;
      if (this.dP[o + 1] < 0.003) { this.dP[o + 1] = 0.003; this.dV[o + 1] *= -0.25; this.dV[o] *= 0.5; this.dV[o + 2] *= 0.5; }
      this.dA[j] = Math.min(0.55, this.dL[j]); }
    const g = this.dust.geometry.attributes; g.position.needsUpdate = g.a.needsUpdate = g.s.needsUpdate = g.c.needsUpdate = true;
    this.dustMat.uniforms.vh.value = this.renderer.domElement.height;
  }
  stepGrains(dt) { // in flight they fall; on the court they slide to a stop and stay
    let any = false;
    for (let j = 0; j < this.GN; j++) { if (!this.gM[j]) continue; any = true; const o = j * 3;
      this.gV[o + 1] -= G * dt; this.gP[o] += this.gV[o] * dt; this.gP[o + 1] += this.gV[o + 1] * dt; this.gP[o + 2] += this.gV[o + 2] * dt;
      if (this.gP[o + 1] <= 0.003) { this.gP[o + 1] = 0.003;
        if (this.gV[o + 1] < -0.8) { this.gV[o + 1] *= -0.2; this.gV[o] *= 0.6; this.gV[o + 2] *= 0.6; } // a little hop
        else { this.gV[o + 1] = 0; const fr = Math.exp(-dt * 9); this.gV[o] *= fr; this.gV[o + 2] *= fr; if (Math.hypot(this.gV[o], this.gV[o + 2]) < 0.01) this.gM[j] = 0; } } }
    const g = this.grains.geometry.attributes; if (any) g.position.needsUpdate = true; g.a.needsUpdate = g.s.needsUpdate = g.c.needsUpdate = true;
    this.grainMat.uniforms.vh.value = this.renderer.domElement.height;
  }
  blowGrains(x, z, range, s) {
    for (let j = 0; j < this.GN; j++) { if (!this.gA[j]) continue; const o = j * 3, dx = this.gP[o] - x, dz = this.gP[o + 2] - z, d = Math.hypot(dx, dz); if (d > range || d < 1e-4) continue;
      const f = s * Math.pow(1 - d / range, 1.5) * (0.6 + 0.8 * Math.random()); this.gV[o] += dx / d * f; this.gV[o + 2] += dz / d * f; this.gV[o + 1] += f * 0.35 * Math.random(); this.gM[j] = 1; }
  }
  // the glass needs the scene behind it: drawn without the glass, at half size, before the frame
  backdrop() {
    const vis = this.slabs.filter((sl) => sl.face.group.visible); if (!vis.length) return;
    const r = this.renderer, sz = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(4, sz.x >> 1), h = Math.max(4, sz.y >> 1);
    if (this.bdRT.width !== w || this.bdRT.height !== h) this.bdRT.setSize(w, h);
    this.bdRes.value.set(w, h);
    for (const sl of vis) sl.face.group.visible = false;
    r.setRenderTarget(this.bdRT); r.render(this.scene, this.cam); r.setRenderTarget(null);
    for (const sl of vis) sl.face.group.visible = true;
  }
}
