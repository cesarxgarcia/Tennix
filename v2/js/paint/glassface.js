// GlassFace: a glass slab that carries a flat screen on its face.
// The screen is unlit and never refracted, so the UI stays pixel-true.
// Only the rim (bezel + edge) is glass: you see the scene behind it, bent and colour-split.
// The faces are drawn after the glass and kept out of its refraction, so the rim shows the
// backdrop and never a smear of the UI's own colours.
// Units are design pixels: a 390 x 844 frame is 390 x 844 units. The host scales the group to fit.

import * as THREE from 'three'; // the paint view's three (GlassFace, from ~/Claude/Portfolio/Aux/GlassFace)

const rad = (d) => (d * Math.PI) / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Starting values only. Every one of these is a knob in the playground.
export const DEFAULTS = {
  // His values, read off his playground on 2026-12-07. Change them only on his word.
  width: 390, height: 844, radius: 24,   // screen frame, design px
  bezel: 12, depth: 16, edge: 4.5,       // glass rim width, slab thickness, edge rounding
  bump: 1.5,                             // how far the UI sheet stands proud of the glass (px); 0 = flush
  roughness: 0.45, milk: 0.27, refraction: 160, dispersion: 4, iridescence: 0.55, reflections: 2.15,
  panes: 420, paneSize: 274, paneGain: 2.55, jag: 0.05, // the backdrop is reproduced through 4 uneven panes inside the slab:
                                         // panes = how far each one smears it (px), paneSize = size of the unevenness,
                                         // paneGain = brightness of the reproduction, so a thin rim still reads on a dark set,
                                         // jag = how much each pane is broken into facets that each look somewhere else
  frame: 0,                              // optional smooth, milkier band around the outer edge
  wear: 0.81, tint: '#b4bcd6', backPlate: 0, // wear: film grain only, the shape stays smooth. backPlate 0: the back is glass too
  edgeLight: 0.46,                       // line of spectrum light where the screen meets the glass
  edgeWidth: 1.75, edgeChroma: 1, edgeTurns: 1, edgeShift: 1.85, // its width (px); white (0) to full spectrum (1); how many times the
                                         // spectrum runs round the screen; how far the colours slide as the slab turns
  tiltY: -50, tiltX: -30, drift: 0, follow: 0, // still: motion made him dizzy while proofing (2026-11-27)
};

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Chromatic gradient cut by black and white bars: the back plate of the slab.
export function chromaTexture(w = 512, h = 1024, seed = 7) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return canvasTexture(w, h, (g) => {
    const lg = g.createLinearGradient(0, 0, w, h);
    [['#16e0ff', 0], ['#2b5bff', 0.22], ['#b12bff', 0.42], ['#ff2bb1', 0.6], ['#ff7a1a', 0.8], ['#ffe14a', 1]]
      .forEach(([c, o]) => lg.addColorStop(o, c));
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
    // displaced gradient bands
    for (let i = 0; i < 5; i++) {
      const y = rnd() * h, bh = 30 + rnd() * 90, dx = (rnd() - 0.5) * w * 0.7;
      g.drawImage(g.canvas, 0, y, w, bh, dx, y, w, bh);
    }
    // bar fields
    for (let i = 0; i < 3; i++) {
      const x0 = rnd() * w * 0.6, y0 = rnd() * h * 0.8, bw = w * (0.25 + rnd() * 0.4), bh = 40 + rnd() * 160;
      const step = 6 + Math.floor(rnd() * 14);
      for (let x = 0; x < bw; x += step) {
        g.fillStyle = (x / step) % 2 < 1 ? '#f6f6f6' : '#0a0a0a';
        g.fillRect(x0 + x, y0, step, bh);
      }
    }
  });
}

// step > 0 cuts the straight sides into short pieces, so the edge has vertices to chip.
// Every outline of the face goes through OUTLINE: the plain rounded rect, or (set by a GlassFace with bites) the same
// outline with its chips taken out, so glass, screen, back, lip and wall all lose the same piece.
let OUTLINE = null;
function outline(w, h, r) { return OUTLINE ? OUTLINE(w, h, r) : rrShape(w, h, r); }
function rrShape(w, h, r, step = 0) {
  r = clamp(r, 0.01, Math.min(w, h) / 2);
  const x = -w / 2, y = -h / 2, s = new THREE.Shape(), P = Math.PI;
  let cx = x + r, cy = y;
  const line = (tx, ty) => {
    const n = step > 0 ? Math.max(1, Math.round(Math.hypot(tx - cx, ty - cy) / step)) : 1;
    for (let i = 1; i <= n; i++) s.lineTo(cx + ((tx - cx) * i) / n, cy + ((ty - cy) * i) / n);
    cx = tx; cy = ty;
  };
  s.moveTo(cx, cy);
  line(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -P / 2, 0, false); cx = x + w; cy = y + r;
  line(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, P / 2, false); cx = x + w - r; cy = y + h;
  line(x + r, y + h);
  s.absarc(x + r, y + h - r, r, P / 2, P, false); cx = x; cy = y + h - r;
  line(x, y + r);
  s.absarc(x + r, y + r, r, P, P * 1.5, false);
  return s;
}

// Height map for a sandblasted surface: fine grain and small pits only. Nothing large or
// directional: broad lumps and scratches make glossy glass read as crumpled plastic.
export function wearTexture(size = 512, seed = 5) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const t = canvasTexture(size, size, (g) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, size, size);
    const img = g.getImageData(0, 0, size, size), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 60; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 160; i++) {
      const x = rnd() * size, y = rnd() * size, r = 0.8 + rnd() * rnd() * 3;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(0,0,0,0.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  return t;
}

// Flat rounded face with 0..1 UVs across the frame.
function faceGeometry(w, h, r) {
  const g = new THREE.ShapeGeometry(outline(w, h, r), 28);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return g;
}

// The cut edge of the UI sheet: a band round the screen outline, 1 unit tall (scaled to the bump).
// Each point takes the UI's own colour at that spot on the outline, so the sheet reads as solid.
function wallGeometry(w, h, r) {
  const pts = outline(w, h, r).getPoints(28), n = pts.length;
  const pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), index = [];
  for (let i = 0; i < n; i++) {
    const { x, y } = pts[i];
    pos.set([x, y, 0, x, y, 1], i * 6);
    const u = clamp(x / w + 0.5, 0.004, 0.996), v = clamp(y / h + 0.5, 0.004, 0.996);
    uv.set([u, v, u, v], i * 4);
    const a = i * 2, b = ((i + 1) % n) * 2;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

// Weld vertices and recompute normals so the rounded edge shades as one smooth surface.
function smooth(src) {
  const pos = src.attributes.position, map = new Map(), verts = [], index = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = `${Math.round(x * 500)}_${Math.round(y * 500)}_${Math.round(z * 500)}`;
    let id = map.get(k);
    if (id === undefined) { id = verts.length / 3; verts.push(x, y, z); map.set(k, id); }
    index.push(id);
  }
  src.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Line of light around the screen, where the UI meets the glass. The ring is cut wide (LIP_MAX)
// and the shader draws only the part the Edge width knob asks for, so width changes cost nothing.
const SPECTRUM = ['#16e6ff', '#3b5bff', '#b12bff', '#ff1f8e', '#ff8a1a', '#fce21a', '#16e6ff'].map((c) => new THREE.Color(c));
const LIP_MAX = 16;
function lipGeometry(w, h, r) {
  const outer = outline(w + 2 * LIP_MAX, h + 2 * LIP_MAX, r + LIP_MAX);
  outer.holes.push(outline(w, h, r));
  return new THREE.ShapeGeometry(outer, 28);
}
const LIP_VERT = `
  varying vec2 vP; varying vec3 vView;
  void main() {
    vP = position.xy;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vView = (cameraPosition - wp.xyz) * mat3(modelMatrix); // towards the eye, in the slab's own axes
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const LIP_FRAG = `
  uniform vec2 uHalf; uniform float uRad, uW, uOpacity, uChroma, uTurns, uShift; uniform vec3 uSpec[7];
  varying vec2 vP; varying vec3 vView;
  void main() {
    vec2 q = abs(vP) - uHalf + uRad;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRad; // px out from the screen's edge
    float x = d / max(uW, 0.001);
    float fw = fwidth(d);
    float a = 1.0 - smoothstep(min(0.8, 1.0 - fw / max(uW, 0.001)), 1.0, x); // solid line, soft only on its outer fifth
    if (a <= 0.001) discard;
    float ang = atan(vP.y / uHalf.y, vP.x / uHalf.x);
    vec2 n = vec2(cos(ang), sin(ang));
    vec3 v = normalize(vView);
    // each stretch of the rim slides through the spectrum by how far it is turned towards the eye,
    // so opposite sides move opposite ways, the way a real glass edge splits light
    float hue = fract((ang / 6.2831853 + 1.125) * uTurns + uShift * dot(v.xy, n));
    float f = hue * 6.0; int k = int(floor(f));
    vec3 col = mix(uSpec[k], uSpec[min(k + 1, 6)], f - float(k));
    col = mix(vec3(1.0), col, uChroma);
    gl_FragColor = vec4(col, a * uOpacity);
    #include <colorspace_fragment>
  }`;

function slabGeometry(w, h, r, depth, edge) {
  const e = clamp(edge, 0, depth / 2 - 0.25);
  const d = Math.max(depth - 2 * e, 0.5);
  const raw = new THREE.ExtrudeGeometry(outline(w, h, r), {
    depth: d, curveSegments: 28,
    bevelEnabled: e > 0.05, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 10,
  });
  raw.translate(0, 0, -d / 2);
  const g = smooth(raw);
  // planar UVs for the grain map; z is folded in so the side walls are not one smeared texel row
  const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + pos.getZ(i) * 0.6) / 300;
    uv[i * 2 + 1] = (pos.getY(i) + pos.getZ(i) * 0.6) / 300;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// Glass shader, added to three's physical material.
// The slab does not use three's own transmission. It reads the backdrop texture directly, four
// times, as if through four uneven panes stacked inside the slab: each pane sits at its own depth
// (so they slide over each other as the slab turns) and bends the view by its own slow noise field.
// Averaged, that gives the diffuse, painterly reproduction of what is behind the slab.
const GLASS_VERT_HEAD = 'varying vec3 vGfPos;\nvarying vec3 vGfWorld;\n';
const GLASS_FRAG_HEAD = `
varying vec3 vGfPos;
varying vec3 vGfWorld;
uniform float uGrain, uPanes, uPaneScale, uFrost, uRefr, uSplit, uSee, uFrame, uGfRad, uBackdropK, uGain, uJag;
uniform vec2 uGfHalf;
uniform mat4 uGfProj, uGfModel;
uniform sampler2D uGfBackdrop;
uniform sampler2D uGfUi;
uniform float uUiOn, uUiLod, uGfScreenRad, uGfDepth;
uniform vec2 uGfScreenHalf;
float gfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gfHash(i), gfHash(i + vec2(1.0, 0.0)), u.x), mix(gfHash(i + vec2(0.0, 1.0)), gfHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float gfFbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 3; i++) { s += a * gfNoise(p); p = p * 2.03 + 7.1; a *= 0.5; }
  return s / 0.875;
}
vec2 gfWarp(vec2 q) {
  vec2 q2 = q + 1.8 * vec2(gfFbm(q + 1.7), gfFbm(q + 9.2));
  return vec2(gfFbm(q2 + 3.3), gfFbm(q2 + 5.2)) - 0.5;
}
vec2 gfHash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
// Facets: the pane is broken into irregular cells, and each cell is tilted its own way.
// Returns the tilt (-0.5..0.5) of the cell this point falls in. It jumps at cell borders,
// which is the point: neighbouring facets do not look at neighbouring bits of the backdrop.
vec2 gfShard(vec2 p) {
  vec2 i = floor(p), f = fract(p), id = i, id2 = i;
  float best = 9.0, best2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + gfHash2(i + g) - f;
    float d = dot(r, r);
    if (d < best) { best2 = best; id2 = id; best = d; id = i + g; }
    else if (d < best2) { best2 = d; id2 = i + g; }
  }
  vec2 a = gfHash2(id + 71.3) - 0.5, b = gfHash2(id2 + 71.3) - 0.5;
  // a short ramp across each border, so facets meet in a soft crease instead of a cut line
  return mix((a + b) * 0.5, a, smoothstep(0.0, 0.22, sqrt(best2) - sqrt(best)));
}
vec3 gfTap(vec2 uv, float lod) { return textureLod(uGfBackdrop, clamp(uv, 0.002, 0.998), lod).rgb; }
`;
const GLASS_FRAG_BODY = `
{
  vec3 gfV = normalize(cameraPosition - vGfWorld);
  // The panes are flat sheets inside the slab, so they bend the view by the slab's face, not by
  // the rounded edge: the rounded edge then carries the same picture as the rest of the rim,
  // instead of turning into a separate band. A little of the real curve is kept.
  vec3 gfFace = normalize(mat3(uGfModel) * vec3(0.0, 0.0, vGfPos.z >= 0.0 ? 1.0 : -1.0));
  vec3 gfN = normalize(mix(gfFace, inverseTransformDirection(normal, viewMatrix), 0.22));
  if (dot(gfN, gfV) < 0.0) gfN = -gfN;
  vec3 gfR = refract(-gfV, gfN, 1.0 / 1.5);
  float gfS = length(uGfModel[0].xyz);
  mat4 gfVP = uGfProj * viewMatrix;
  vec4 gfC0 = gfVP * vec4(vGfWorld, 1.0);
  vec2 gfUv0 = gfC0.xy / gfC0.w * 0.5 + 0.5;
  // The UI is a sheet on the front face. Seen from behind, it is what the glass shows inside the
  // screen's outline: the same sheet, read through the panes and blurred right down.
  float gfFromBack = step(dot(normalize(mat3(uGfModel) * vec3(0.0, 0.0, 1.0)), gfV), 0.0) * uUiOn;
  vec3 gfRl = normalize(gfR * mat3(uGfModel)); // the bent view direction in the slab's own axes
  vec2 gfSlide = gfRl.xy / max(abs(gfRl.z), 0.25) * uGfDepth;
  vec3 gfAcc = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 gfQ0 = vGfPos.xy * uPaneScale * (1.0 + fi * 0.6) + vec2(fi * 17.3, fi * -9.1);
    vec2 gfSm = gfWarp(gfQ0);                                  // the slow, smooth unevenness
    vec2 gfSh = gfShard(gfQ0 * 1.5 + gfSm * 1.2);              // facets, with wobbly borders
    vec2 gfW = mix(gfSm, gfSh * 1.6, uJag);
    vec3 gfP = vGfWorld + gfR * uRefr * gfS * (0.35 + fi * 0.3) + mat3(uGfModel) * vec3(gfW * uPanes * (0.7 + fi * 0.3), 0.0);
    vec4 gfC = gfVP * vec4(gfP, 1.0);
    vec2 gfD = gfC.xy / gfC.w * 0.5 + 0.5 - gfUv0;
    float gfLod = uFrost * 5.0 + fi * 0.5;
    vec3 gfCol;
    if (uSplit > 0.001) {
      float gfK = uSplit * 0.02;
      gfCol = vec3(gfTap(gfUv0 + gfD * (1.0 + gfK), gfLod).r, gfTap(gfUv0 + gfD, gfLod).g, gfTap(gfUv0 + gfD * (1.0 - gfK), gfLod).b);
    } else {
      gfCol = gfTap(gfUv0 + gfD, gfLod);
    }
    gfCol *= uBackdropK * uGain;
    if (gfFromBack > 0.5) {
      vec2 gfU = vGfPos.xy + gfSlide * (0.4 + fi * 0.2) + gfW * uPanes * 0.35 * (0.7 + fi * 0.3);
      vec2 gfUq = abs(gfU) - uGfScreenHalf + uGfScreenRad;
      float gfUd = length(max(gfUq, 0.0)) + min(max(gfUq.x, gfUq.y), 0.0) - uGfScreenRad;
      vec3 gfUi = textureLod(uGfUi, clamp(gfU / (2.0 * uGfScreenHalf) + 0.5, 0.01, 0.99), uUiLod + fi * 0.35).rgb;
      gfCol = mix(gfCol, gfUi, 1.0 - smoothstep(-8.0, 8.0, gfUd));
    }
    gfAcc += gfCol;
  }
  gfAcc *= 0.25;
  // smooth frame: a band along the outer edge, milkier than the pane, with a soft groove inside it
  vec2 gfQ = abs(vGfPos.xy) - uGfHalf + uGfRad;
  float gfSd = length(max(gfQ, 0.0)) + min(max(gfQ.x, gfQ.y), 0.0) - uGfRad;
  float gfBand = uFrame > 0.01 ? smoothstep(-uFrame - 0.75, -uFrame + 0.75, gfSd) : 0.0;
  float gfGroove = uFrame > 0.01 ? exp(-pow((gfSd + uFrame) / 1.2, 2.0)) : 0.0;
  totalDiffuse = mix(totalDiffuse, gfAcc * diffuseColor.rgb, uSee * (1.0 - 0.45 * gfBand));
  totalDiffuse *= 1.0 - 0.14 * gfGroove;
}
`;

export class GlassFace {
  constructor(params = {}) {
    this.p = { ...DEFAULTS, ...params };
    this.group = new THREE.Group(); // host: position and fit scale
    this.body = new THREE.Group();  // this class: rotation and bob
    this.body.rotation.order = 'YXZ';
    this.group.add(this.body);

    this.glassMat = new THREE.MeshPhysicalMaterial({
      metalness: 0, ior: 1.5, specularIntensity: 1,
      clearcoat: 1, clearcoatRoughness: 0.04,
      iridescenceIOR: 1.35, iridescenceThicknessRange: [120, 620],
      fog: false,
    });
    const U = (value) => ({ value });
    this.u = {
      uGrain: U(0), uPanes: U(0), uPaneScale: U(0.006), uFrost: U(0), uRefr: U(0), uSplit: U(0), uSee: U(1),
      uFrame: U(0), uGfRad: U(1), uBackdropK: U(1), uGain: U(1), uJag: U(0), uGfHalf: U(new THREE.Vector2(1, 1)),
      uGfProj: U(new THREE.Matrix4()), uGfModel: U(new THREE.Matrix4()), uGfBackdrop: U(null),
      uGfUi: U(null), uUiOn: U(0), uUiLod: U(4), uGfScreenRad: U(1), uGfDepth: U(1), uGfScreenHalf: U(new THREE.Vector2(1, 1)),
    };
    this.glassMat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.u);
      shader.vertexShader = GLASS_VERT_HEAD + shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGfPos = position;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vGfWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = GLASS_FRAG_HEAD + shader.fragmentShader
        .replace('#include <transmission_fragment>', GLASS_FRAG_BODY)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        // film grain on the glass only, fixed to the screen like grain on a photograph
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * uGrain;`);
    };
    // transparent: true only moves the faces to the pass after the glass; they stay fully opaque
    this.screenMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false, transparent: true });
    this.backMat = new THREE.MeshPhysicalMaterial({
      map: chromaTexture(), metalness: 0.55, roughness: 0.22,
      iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1, clearcoatRoughness: 0.08, fog: false, transparent: true,
    });

    this.lipU = {
      uHalf: { value: new THREE.Vector2(1, 1) }, uRad: { value: 0 }, uW: { value: 3 }, uOpacity: { value: 1 },
      uChroma: { value: 1 }, uTurns: { value: 1 }, uShift: { value: 0 }, uSpec: { value: SPECTRUM },
    };
    this.lipMat = new THREE.ShaderMaterial({ uniforms: this.lipU, vertexShader: LIP_VERT, fragmentShader: LIP_FRAG, transparent: true, toneMapped: false, fog: false });
    this.lip = new THREE.Mesh(new THREE.BufferGeometry(), this.lipMat);
    this.glass = new THREE.Mesh(new THREE.BufferGeometry(), this.glassMat);
    this.glass.onBeforeRender = (renderer, scene, camera) => {
      this.u.uGfProj.value.copy(camera.projectionMatrix);
      this.u.uGfModel.value.copy(this.glass.matrixWorld);
    };
    this.screen = new THREE.Mesh(new THREE.BufferGeometry(), this.screenMat);
    // a touch darker than the face, so the sheet's edge reads as an edge
    this.wallMat = new THREE.MeshBasicMaterial({ color: 0xd0d0d0, toneMapped: false, fog: false, side: THREE.DoubleSide });
    this.wall = new THREE.Mesh(new THREE.BufferGeometry(), this.wallMat);
    this.back = new THREE.Mesh(new THREE.BufferGeometry(), this.backMat);
    this.back.rotation.y = Math.PI;
    this.body.add(this.glass, this.screen, this.back, this.lip, this.wall);

    // motion state
    // baseX / baseY is the pose the slab rests in. A drag moves it, and it stays where it is left.
    const bx = rad(this.p.tiltX), by = rad(this.p.tiltY);
    this.m = { rx: bx, ry: by, vx: 0, vy: 0, baseX: bx, baseY: by, read: false, calm: 1, dragging: false };

    this.rebuild();
    this.applyMaterial();
  }

  get outerWidth() { return this.p.width + 2 * this.p.bezel; }
  get outerHeight() { return this.p.height + 2 * this.p.bezel; }

  set(patch) {
    const geoKeys = ['width', 'height', 'radius', 'bezel', 'depth', 'edge'];
    const geo = geoKeys.some((k) => k in patch && patch[k] !== this.p[k]);
    // the Turn and Lean knobs set the resting pose, on whichever side is showing
    if ('tiltY' in patch && patch.tiltY !== this.p.tiltY) this.m.baseY = Math.round(this.m.baseY / Math.PI) * Math.PI + rad(patch.tiltY);
    if ('tiltX' in patch && patch.tiltX !== this.p.tiltX) this.m.baseX = rad(patch.tiltX);
    Object.assign(this.p, patch);
    if (geo) this.rebuild();
    this.applyMaterial();
  }

  _setMap(texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 16;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.needsUpdate = true;
    if (this.screenMat.map && this.screenMat.map !== texture) this.screenMat.map.dispose();
    this.screenMat.map = texture;
    this.screenMat.needsUpdate = true;
    this._setUi(texture);
  }

  // The picture of the UI that the glass shows from behind. Blurred until it is about 20 texels
  // wide, so only the screen's broad colours come through.
  _setUi(texture) {
    this.u.uGfUi.value = texture;
    if (this.wallMat.map !== texture) { this.wallMat.map = texture || null; this.wallMat.needsUpdate = true; }
    this.u.uUiOn.value = texture ? 1 : 0;
    if (texture) this.u.uUiLod.value = Math.max(0, Math.log2((texture.image.width || 512) / 20));
  }

  // No drawn screen: something else (a ScreenLayer) shows the UI on this face.
  // proxy: an optional draw(ctx, k) that paints a stand-in of that UI. It is never shown sharp:
  // it is only what the glass shows, diffused, when the slab is seen from behind.
  setScreenHidden(w, h, proxy = null) {
    this.src = null;
    this.screen.visible = false;
    this.set({ width: w, height: h });
    if (this.proxyTex) { this.proxyTex.dispose(); this.proxyTex = null; }
    if (proxy) {
      const k = 512 / w, c = document.createElement('canvas');
      c.width = 512; c.height = Math.round(h * k);
      const g = c.getContext('2d');
      g.scale(k, c.height / h);
      proxy(g, k);
      const t = this.proxyTex = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    }
    this._setUi(this.proxyTex);
  }

  // Bitmap screen. texture: any THREE.Texture. w, h: the frame size in design px.
  // A bitmap is only as sharp as its pixels; prefer setScreenSource.
  setScreen(texture, w, h) {
    this.src = null;
    this.screen.visible = true;
    this._setMap(texture);
    this.set({ width: w, height: h });
  }

  // Vector screen. draw(ctx, k) paints the frame in design px (k = pixels per design px, for
  // effects that do not scale with the transform, such as shadow blur). It is repainted at the
  // pixel size the slab has on screen, so the UI is sharp at every size.
  setScreenSource(draw, w, h) {
    this.src = draw;
    this.screen.visible = true;
    this.set({ width: w, height: h });
    this._raster(true);
  }

  // ppu: pixels the host wants per design px (on-screen scale x device pixel ratio x 2).
  // At 2x, the slab facing you reads the texture's half-size level, which is exactly screen
  // resolution and already antialiased; a tilt or zoom still has the full level to draw on.
  setResolution(ppu) {
    this.ppu = ppu;
    this._raster(false);
  }

  _raster(force) {
    if (!this.src) return;
    const { width: w, height: h } = this.p;
    const k = Math.max(0.25, Math.min(this.ppu || 2, 4096 / Math.max(w, h)));
    if (!force && this.rasterK && Math.abs(k / this.rasterK - 1) < 0.06) return;
    this.rasterK = k;
    const c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext('2d');
    g.scale(c.width / w, c.height / h);
    this.src(g, k);
    this._setMap(new THREE.CanvasTexture(c));
  }

  // What is behind the slab: a texture of the scene as the camera sees it, sharp, with mip levels.
  // The glass reproduces it through its panes. k: brightness, to match the visible backdrop.
  setBackdrop(texture, k = 1) {
    this.u.uGfBackdrop.value = texture;
    this.u.uBackdropK.value = k;
  }

  // Reflection map for the glass and the back plate (a PMREM texture).
  setEnvironment(tex) {
    this.glassMat.envMap = this.backMat.envMap = tex;
    this.glassMat.needsUpdate = this.backMat.needsUpdate = true;
  }

  // Chips out of the edge: each bite is a jagged scoop out of the outline at (x, y), outward normal (nx, ny), depth deep and
  // width across, in the face's own units (centre 0, y up). Every outline (glass, screen, back, lip, wall) loses it.
  bite(x, y, nx, ny, depth, width) { (this.bites ||= []).push({ x, y, nx, ny, depth, width, seed: Math.random() * 100 }); this.rebuild(); }
  unbite() { if (!this.bites?.length) return; this.bites = []; this.rebuild(); }
  bitten(w, h, r) {
    const step = this.p.outlineStep || 0, pts = rrShape(w, h, r, step).getPoints(28).filter((p, i, A) => !i || p.distanceTo(A[i - 1]) > 1e-4);
    for (const b of this.bites) {
      const R = (b.width * b.width / 4 + b.depth * b.depth) / (2 * b.depth), cx = b.x + b.nx * (R - b.depth), cy = b.y + b.ny * (R - b.depth); // the circle through the bite's ends and its deepest point
      for (const p of pts) { const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy); if (d < 1e-6) continue;
        const ang = Math.atan2(dy, dx), Rj = R * (1 + 0.1 * Math.sin(ang * 9 + b.seed) + 0.06 * Math.sin(ang * 23 + b.seed * 3)); // broken, not a clean scoop
        if (d < Rj) { p.x = cx + dx / d * Rj; p.y = cy + dy / d * Rj; } } }
    if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) pts.pop();
    return new THREE.Shape(pts);
  }

  rebuild() {
    OUTLINE = this.bites?.length ? (w2, h2, r2) => this.bitten(w2, h2, r2) : null;
    try { this._rebuild(); } finally { OUTLINE = null; }
  }
  _rebuild() {
    const { width: w, height: h, radius: r, bezel: b, depth: d, edge } = this.p;
    for (const m of [this.glass, this.screen, this.back, this.lip, this.wall]) m.geometry.dispose();
    this.glass.geometry = slabGeometry(w + 2 * b, h + 2 * b, r + b, d, edge);
    this.u.uGfHalf.value.set(w / 2 + b, h / 2 + b);
    this.u.uGfRad.value = Math.min(r + b, w / 2 + b, h / 2 + b);
    this.u.uGfScreenHalf.value.set(w / 2, h / 2);
    this.u.uGfScreenRad.value = Math.min(Math.max(r, 0.01), w / 2, h / 2);
    this.u.uGfDepth.value = d;
    const lift = d / 2 + 0.35; // faces sit just proud of the glass, so glass never covers the UI
    this.screen.geometry = faceGeometry(w, h, r);
    this.screen.position.z = lift;
    this.back.geometry = faceGeometry(w, h, r);
    this.back.position.z = -lift;
    this.lip.geometry = lipGeometry(w, h, r);
    this.wall.geometry = wallGeometry(w, h, r);
    this.lipU.uHalf.value.set(w / 2, h / 2);
    this.lipU.uRad.value = Math.min(Math.max(r, 0.01), w / 2, h / 2);
    this.lip.position.z = lift;
  }

  applyMaterial() {
    const p = this.p, g = this.glassMat;
    g.roughness = p.roughness;
    g.iridescence = p.iridescence;
    g.color.set(p.tint);
    const worn = p.wear > 0.01;
    if (worn !== !!g.bumpMap) { g.bumpMap = worn ? (this.wearMap ||= wearTexture()) : null; g.needsUpdate = true; }
    g.bumpScale = p.wear * 1.2;
    // A mirror-sharp top coat over a rough body is what reads as plastic wrap: polished glass
    // keeps the coat, frosted glass has none.
    g.clearcoat = clamp(1 - (p.roughness - 0.1) / 0.2, 0, 1);
    g.specularIntensity = 1 - 0.6 * clamp((p.roughness - 0.2) / 0.4, 0, 1);
    const u = this.u;
    u.uGrain.value = p.wear * 0.09;
    u.uSee.value = 1 - p.milk;       // milk: how much of the glass is lit body instead of see-through
    u.uFrost.value = p.roughness;    // frost: how soft the reproduced backdrop is
    u.uRefr.value = p.refraction;
    u.uSplit.value = p.dispersion;
    u.uPanes.value = p.panes;
    u.uGain.value = p.paneGain;
    u.uJag.value = p.jag;
    u.uPaneScale.value = 1 / Math.max(10, p.paneSize);
    u.uFrame.value = p.frame;
    g.envMapIntensity = p.reflections;
    this.backMat.envMapIntensity = p.reflections;
    this.backMat.opacity = p.backPlate;
    this.back.visible = p.backPlate > 0.01;
    // the UI sheet stands on the glass by the bump; its cut edge fills the gap
    const base = p.depth / 2 + 0.35, bump = Math.max(0, p.bump);
    this.screen.position.z = base + bump;
    this.wall.position.z = base;
    this.wall.scale.z = Math.max(bump, 0.001);
    this.wall.visible = bump > 0.05;
    const L = this.lipU;
    L.uOpacity.value = p.edgeLight;
    L.uW.value = clamp(p.edgeWidth, 0.25, LIP_MAX);
    L.uChroma.value = p.edgeChroma;
    L.uTurns.value = p.edgeTurns;
    L.uShift.value = p.edgeShift;
    this.lip.visible = p.edgeLight > 0.01;
  }

  // --- interaction -----------------------------------------------------------
  setRead(on) { this.m.read = !!on; }
  toggleRead() { this.m.read = !this.m.read; return this.m.read; }
  flip() { this.m.baseY += Math.PI; }
  get pose() { return { x: this.m.baseX, y: this.m.baseY }; }
  setPose(x, y, jump = false) {
    const m = this.m;
    m.baseX = x; m.baseY = y;
    if (jump) { m.rx = x; m.ry = y; m.vx = m.vy = 0; }
  }
  // back to the Turn / Lean knobs, front side, by the shortest way round
  resetPose() {
    const m = this.m;
    m.baseX = rad(this.p.tiltX);
    m.baseY = Math.round(m.baseY / (2 * Math.PI)) * 2 * Math.PI + rad(this.p.tiltY);
  }
  dragStart() { this.m.dragging = true; this.m.read = false; this.m.vx = this.m.vy = 0; } // a grab always takes over
  dragMove(dx, dy, dt) {
    const m = this.m, ay = dx * 0.008, ax = dy * 0.006;
    m.ry += ay;
    m.rx = clamp(m.rx + ax, -1.45, 1.45);
    if (dt > 0) { m.vy = ay / dt; m.vx = ax / dt; }
  }
  // Let go and it stays there: the release pose becomes the resting pose, plus a short glide.
  dragEnd() {
    const m = this.m;
    m.dragging = false;
    m.vy = clamp(m.vy, -14, 14); m.vx = clamp(m.vx, -8, 8);
    m.baseY = m.ry + m.vy * 0.16;
    m.baseX = clamp(m.rx + m.vx * 0.1, -1.45, 1.45);
  }

  // ptr: { x, y } in -1..1, y up. t in seconds.
  update(dt, t, ptr = { x: 0, y: 0 }) {
    const p = this.p, m = this.m;
    m.calm += ((m.read ? 0 : 1) - m.calm) * Math.min(1, dt * 7);
    const drift = p.drift * m.calm;
    const faceY = Math.round(m.baseY / Math.PI) * Math.PI; // "face me" squares up the side that is showing
    const tgtY = faceY + m.calm * (m.baseY - faceY + p.follow * ptr.x * rad(9)) + drift * rad(3) * Math.sin(t * 0.41);
    const tgtX = m.calm * (m.baseX - p.follow * ptr.y * rad(6)) + drift * rad(2) * Math.sin(t * 0.53 + 1.3);
    if (!m.dragging) {
      const K = 52, C = 10.5;
      m.vy += ((tgtY - m.ry) * K - m.vy * C) * dt; m.ry += m.vy * dt;
      m.vx += ((tgtX - m.rx) * K - m.vx * C) * dt; m.rx += m.vx * dt;
    }
    this.body.rotation.set(m.rx, m.ry, drift * rad(0.8) * Math.sin(t * 0.33));
    this.body.position.y = drift * 9 * Math.sin(t * 0.7);
  }
}
