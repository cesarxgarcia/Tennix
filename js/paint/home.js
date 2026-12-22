// Home: the loop ends on the bird's-eye and the court becomes the page. The court is the background; three boxes
// hold the content (back court: the bio; left service box: Confirmo, to come; right service box: the medley, to come).
// Nothing is pasted on top: type is cut into the court, screens and the photo are glass slabs that fall onto it.
//
// The bio section:
// 1. The photo, on a glass slab (GlassFace, the Penfold hero's settings), drops from above as the loop lands and
//    falls with real dynamics (cannon-es), a little differently every time, kept inside the back court's lines.
//    Its fall pushes air: the clay thrown at the bounce is blown off where it lands, within a short range.
// 2. The words are cut into the court one letter at a time, like stamps hitting pavement: the name heavy (cracks,
//    chips, a jolt), then the bio quick, like a typewriter. A V-cut lit by the sun.
// 3. Hover on the section is an anti-gravity field: the photo lifts to its place in the layout, square and level;
//    the cuts glow from inside. Out of it, the field lets go from the far side first (the points furthest from where
//    the cursor left drop first), so the exit decides how it tips, falls and settles.
import * as THREE from 'three';
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js';
import { GlassFace } from './glassface.js';

export const HOME_DEFAULTS = {
  on: false, // Home: the loop plays once, lands on the bird's-eye, then the home happens there
  top: 0.45, bottom: 0.45, side: 0.45, // m: the bio's room in the back court (under the baseline, above the service line, in from the singles lines)
  size: 1, // the bio's size, 1 = fitted to that room
  photo: 1, // the photo's size, against the name
  name: 'Cesar Garcia',
  bold: 'Founding designer, twice.',
  body: 'I started as a developer, then moved through graphic design and advertising. Now I’ve come full circle, with a decade in product. I work closely with engineering, solving hard problems in elegant, simple ways that humans understand. I’ve shipped to millions across multiple markets.',
  // the drop
  dropH: 3.5, // m above the court the photo lets go from
  spread: 0.6, // m it may start off its place
  tumble: 35, // ° of random tilt at the start
  bounce: 0.25, // glass on the court
  blow: 1, // how hard its fall blows the clay away
  // the cut
  stampAt: 0.15, // s after landing the first letter hits
  nameStep: 0.13, // s between the name's letters
  bodyStep: 0.012, // s between the bio's letters
  jitter: 0.35, // how uneven the rhythm is
  depth: 1.6, // cm, the deepest point of the cut
  dark: 0.45, // how dark the bottom of the cut is
  cracks: 1, // cracks round the name's letters
  dust: 1, // chips and dust thrown up at each hit
  shake: 1, // the jolt at each of the name's hits
  // the hover
  lift: 0.35, // m the photo floats at
  letGo: 0.35, // s the field takes to let go, far side first
  glow: 1, // the cuts' inner glow while hovered
};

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
const CUT_HEAD = `uniform sampler2D tD, tT; uniform vec2 uTex; uniform vec4 uBox; uniform float uT, uTmax, uDur, uDepth, uTexel, uDark, uFlash, uGlow; uniform vec3 uSun, uGlowCol;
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
const GLOW_FRAG = CUT_HEAD + `
  void main() {
    vec2 uv = (vW.xz - uBox.xy) / (uBox.zw - uBox.xy);
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
    float d = dep(uv); if (d < 0.003 || uGlow < 0.001) discard;
    gl_FragColor = vec4(uGlowCol * uGlow * pow(d, 0.6), 1.0); // brightest at the bottom of the cut
  }`;

export class Home {
  // hooks: { blowClay(x, z, range, strength) }
  constructor(renderer, scene, cam, COURT, P, hooks) {
    this.renderer = renderer; this.scene = scene; this.cam = cam; this.C = COURT; this.P = P; this.hooks = hooks;
    this.T = 0; this.active = false; this.fonts = new FontFace('TennixInter', "url('assets/fonts/Inter-var.woff2')", { weight: '100 900' }).load().then((f) => { document.fonts.add(f); }).catch(() => {});

    // physics: the court; the back court's lines hold the photo in with a pull, not walls (nothing to lean on)
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0), allowSleep: true });
    this.world.solver.iterations = 14;
    this.world.addEventListener('preStep', () => this.forces(this.world.dt));
    this.groundMat = new CANNON.Material('court'); this.glassMat = new CANNON.Material('glass');
    this.contact = new CANNON.ContactMaterial(this.groundMat, this.glassMat, { friction: 0.32, restitution: 0.25 });
    this.world.addContactMaterial(this.contact);
    const ground = new CANNON.Body({ mass: 0, material: this.groundMat }); ground.addShape(new CANNON.Plane()); ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); this.world.addBody(ground);

    // the cut
    this.cutU = { tD: { value: null }, tT: { value: null }, uTex: { value: new THREE.Vector2() }, uBox: { value: new THREE.Vector4() }, uT: { value: -1 }, uTmax: { value: 1 }, uDur: { value: 0.05 },
      uDepth: { value: 0.016 }, uTexel: { value: 0.01 / S }, uDark: { value: 0.45 }, uFlash: { value: 0.6 }, uGlow: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uGlowCol: { value: new THREE.Color('#eaf6ff') } };
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    this.cut = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.cutU, vertexShader: CUT_VERT, fragmentShader: CUT_FRAG, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.glowM = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.cutU, vertexShader: CUT_VERT, fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }));
    this.cut.position.y = 0.0006; this.glowM.position.y = 0.0007; this.cut.renderOrder = 1; this.glowM.renderOrder = 2;
    this.cut.visible = this.glowM.visible = false; scene.add(this.cut, this.glowM);

    // chips and dust thrown up at each hit
    const N = this.DN = 4000; this.dP = new Float32Array(N * 3); this.dV = new Float32Array(N * 3); this.dL = new Float32Array(N); this.dA = new Float32Array(N); this.dS = new Float32Array(N); this.dC = new Float32Array(N * 3); this.dI = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.dP, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.dA, 1)); g.setAttribute('s', new THREE.BufferAttribute(this.dS, 1)); g.setAttribute('c', new THREE.BufferAttribute(this.dC, 3));
    this.dustMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { vh: { value: 1000 } },
      vertexShader: 'attribute float a; attribute float s; attribute vec3 c; varying float vA; varying vec3 vC; uniform float vh; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vA = a; vC = c; gl_PointSize = max(1.0, s * projectionMatrix[1][1] * vh * 0.5 / -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vA; varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0 || vA < 0.002) discard; gl_FragColor = vec4(vC, vA * smoothstep(1.0, 0.4, d));\n#include <colorspace_fragment>\n}' });
    this.dust = new THREE.Points(g, this.dustMat); this.dust.frustumCulled = false; this.dust.renderOrder = 4; scene.add(this.dust);

    // the photo on a glass slab (GlassFace with the Penfold hero's values: bezel 16, stone 42, roughness 0.3, milk 0.12, reflections 1.2, no wear, white)
    const st = 0.42;
    this.face = new GlassFace({ width: 375, height: 375, radius: 187.5, bezel: 16, depth: 16, edge: 4.5, tiltX: 0, tiltY: 0, follow: 0, drift: 0,
      roughness: 0.3, milk: 0.12, reflections: 1.2, wear: 0, tint: '#ffffff', jag: st, paneSize: 120 - 95 * st, panes: 400 + 1000 * st, edgeLight: 1, edgeWidth: 2.4 });
    this.face.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    this.face.group.visible = false; scene.add(this.face.group);
    this.bdRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.bdRes = { value: new THREE.Vector2(1, 1) };
    this.face.lip.material = new THREE.ShaderMaterial({
      uniforms: { ...this.face.lipU, uRest: { value: this.face.group.matrixWorld }, tBd: { value: this.bdRT.texture }, uRes: this.bdRes, uK: { value: 1.6 }, uSat: { value: 1.25 }, uShade: { value: 0.15 }, uHi: { value: 0.25 }, uJ: { value: 40 } },
      vertexShader: GROOVE_VERT, fragmentShader: GROOVE_FRAG, transparent: true, toneMapped: false, fog: false });
    this.face.setBackdrop(this.bdRT.texture, 0.39);
    const pc = document.createElement('canvas'); pc.width = pc.height = 750; this.photoTex = new THREE.CanvasTexture(pc);
    const img = new Image(); img.src = 'assets/home/cesar.webp';
    img.onload = () => { const x = pc.getContext('2d'); x.drawImage(img, 0, 0, 750, 750); this.photoTex.needsUpdate = true; };
    this.face.setScreen(this.photoTex, 375, 375);
    this.qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); // the slab's face (+z) up, its top toward the far baseline

    this.hover = false; this.field = 0; this.exit = null; this.release = -1;
    this.events = []; this.ev = 0; this.shakeV = 0;
    this.build();
  }

  // ---------- the bio's layout, cut maps and the photo's place ----------
  room() { const C = this.C, H = this.P.home, lw = this.P.court.lineW; return { x0: -C.Ws / 2 + lw + H.side, x1: C.Ws / 2 - lw - H.side, z0: -C.half + this.P.court.baseW + H.top, z1: -C.svc - lw / 2 - H.bottom }; }
  layout(g, k, W) { // the cxg header, in cm, at k: photo, name, then the bold line and the bio, wrapped to W
    const H = this.P.home, ph = 72 * k * H.photo, ns = 38 * k, bs = 15.5 * k, lh = bs * 1.6;
    const fN = `800 ${ns}px TennixInter`, fB = `700 ${bs}px TennixInter`, fR = `400 ${bs}px TennixInter`;
    const rowH = Math.max(ph, ns * 1.1), out = { ph, rowH, ns, bs, fN, fB, fR, lines: [], k };
    const words = [...H.bold.split(/\s+/).filter(Boolean).map((w) => [w, fB]), ...H.body.split(/\s+/).filter(Boolean).map((w) => [w, fR])];
    let line = [], x = 0;
    for (const [w, f] of words) { g.font = f; const ww = g.measureText(w).width, sp = g.measureText(' ').width;
      if (line.length && x + sp + ww > W) { out.lines.push(line); line = []; x = 0; }
      const at = line.length ? x + sp : 0; line.push({ w, f, x: at }); x = at + ww; }
    if (line.length) out.lines.push(line);
    out.top = rowH + 10 * k; out.lh = lh; out.h = out.top + out.lines.length * lh;
    return out;
  }
  async build() {
    await this.fonts; await document.fonts.ready;
    const H = this.P.home, R = this.room(), W = (R.x1 - R.x0) * 100, Hh = (R.z1 - R.z0) * 100;
    const mc = document.createElement('canvas').getContext('2d');
    let k = 1; for (let i = 0; i < 8; i++) { const L = this.layout(mc, k, W); k *= Math.pow(Hh / L.h, 0.8); }
    for (let i = 0; i < 40 && this.layout(mc, k, W).h > Hh; i++) k *= 0.99;
    k *= H.size; const L = this.layout(mc, k, W); this.L = L; this.R = R;
    // the photo's place: left of the name, as on cxg
    this.slot = { x: R.x0 + L.ph / 200, z: R.z0 + L.rowH / 200, d: L.ph / 100 };
    // maps (cm, S px a cm): the cut's depth (the letters times a blur of themselves: a V, deepest along each stroke), and when each texel arrives
    const w = Math.round(W * S), h = Math.round(Hh * S);
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.scale(S, S); return [c, x]; };
    const [nC, nX] = mk(), [bC, bX] = mk(), [tC, tX] = mk(), [kC, kX] = mk(); // name, bio, times, cracks
    for (const x of [nX, bX, tX, kX]) { x.fillStyle = '#000'; x.fillRect(0, 0, W, Hh); x.textBaseline = 'alphabetic'; }
    const jit = () => 1 + (Math.random() * 2 - 1) * H.jitter;
    const base = (f, lineTop, lhh) => { mc.font = f; const m = mc.measureText('Hg'); const a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent; return lineTop + (lhh - (a + d)) / 2 + a; };
    const ls = (g, v) => { if ('letterSpacing' in g) g.letterSpacing = v + 'px'; };
    // each letter and when it hits: the name heavy and spaced out, then the bio fast, like a typewriter
    let t = H.stampAt; const glyphs = [];
    { const x0 = L.ph + 18 * k, y = base(L.fN, (L.rowH - L.ns * 1.1) / 2, L.ns * 1.1), sp = -0.03 * L.ns;
      mc.font = L.fN; ls(mc, sp);
      for (let i = 0; i < H.name.length; i++) { const ch = H.name[i]; if (ch === ' ') { t += H.nameStep * 0.6; continue; }
        const a = mc.measureText(H.name.slice(0, i)).width, b = mc.measureText(H.name.slice(0, i + 1)).width;
        glyphs.push({ ch, f: L.fN, x: x0 + a, x1: x0 + b, y, size: L.ns, t, heavy: true, ls: sp }); t += H.nameStep * jit(); }
      ls(mc, 0); }
    t += H.nameStep * 1.5;
    L.lines.forEach((ln, li) => { const y = base(L.fR, L.top + li * L.lh, L.lh);
      for (const wd of ln) { mc.font = wd.f;
        for (let i = 0; i < wd.w.length; i++) { const a = mc.measureText(wd.w.slice(0, i)).width, b = mc.measureText(wd.w.slice(0, i + 1)).width;
          glyphs.push({ ch: wd.w[i], f: wd.f, x: wd.x + a, x1: wd.x + b, y, size: L.bs, t, heavy: false, ls: 0 }); t += H.bodyStep * jit(); }
        t += H.bodyStep * 1.5 * jit(); } });
    this.Tmax = t + 0.5;
    const timeCol = (tt) => { const v = Math.round(Math.min(1, tt / this.Tmax) * 65535); return `rgb(${v >> 8},${v & 255},0)`; };
    const ev = [];
    for (const G of glyphs) { // each letter's box in the time map, the letter in its cut map
      tX.fillStyle = timeCol(G.t); tX.fillRect(G.x - 0.5, G.y - G.size * 1.0, G.x1 - G.x + 1, G.size * 1.35);
      const X = G.heavy ? nX : bX; X.font = G.f; ls(X, G.ls); X.fillStyle = '#fff'; X.fillText(G.ch, G.x, G.y);
      ev.push({ t: G.t, x: R.x0 + (G.x + G.x1) / 200, z: R.z0 + (G.y - G.size * 0.35) / 100, w: (G.x1 - G.x) / 100, heavy: G.heavy, size: G.size });
    }
    // cracks round the name's letters: hairline cuts running out from the hit, arriving just after it
    if (H.cracks > 0) for (const G of glyphs.filter((q) => q.heavy)) {
      const n = Math.round(rnd(1, 3.5) * H.cracks);
      for (let c = 0; c < n; c++) {
        let px = rnd(G.x, G.x1), py = Math.random() < 0.5 ? G.y + 1 : G.y - G.size * 0.72, a = (py > G.y ? 1 : -1) * Math.PI / 2 + rnd(-0.9, 0.9), len = rnd(8, 34) * H.cracks, wdt = rnd(0.5, 0.9);
        kX.strokeStyle = '#fff'; tX.strokeStyle = timeCol(G.t + 0.03); kX.lineCap = tX.lineCap = 'round';
        while (len > 0 && wdt > 0.12) { const s = rnd(2, 6), nx = px + Math.cos(a) * s, ny = py + Math.sin(a) * s;
          for (const [X, lw] of [[kX, wdt], [tX, wdt + 1.2]]) { X.lineWidth = lw; X.beginPath(); X.moveTo(px, py); X.lineTo(nx, ny); X.stroke(); }
          px = nx; py = ny; a += rnd(-0.6, 0.6); len -= s; wdt *= 0.9; }
      }
    }
    const blur = (c, r) => { const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.filter = `blur(${r}px)`; x.drawImage(c, 0, 0); return o; };
    const nB = blur(nC, 0.075 * L.ns * S), bB = blur(bC, 0.04 * L.bs * S), kB = blur(kC, 0.6 * S);
    const px = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const [n, nb, b, bb, kk, kb, tt] = [nC, nB, bC, bB, kC, kB, tC].map(px);
    const D = new Uint8Array(w * h * 4), Tm = new Uint8Array(w * h * 4);
    const v = (m, bl) => { const a = m / 255, q = Math.min(1, Math.max(0, (bl / 255 - 0.3) / 0.5)); return a * (0.25 + 0.75 * q); };
    for (let i = 0; i < w * h; i++) { const o = i * 4;
      D[o] = Math.round(255 * Math.min(1, Math.max(v(n[o], nb[o]), v(b[o], bb[o]), 0.55 * v(kk[o], kb[o])))); D[o + 3] = 255;
      Tm[o] = tt[o]; Tm[o + 1] = tt[o + 1]; Tm[o + 3] = 255; }
    const dtx = (arr, filt) => { const x = new THREE.DataTexture(arr, w, h, THREE.RGBAFormat); x.magFilter = x.minFilter = filt; x.needsUpdate = true; return x; };
    this.cutU.tD.value?.dispose(); this.cutU.tT.value?.dispose();
    this.cutU.tD.value = dtx(D, THREE.LinearFilter); this.cutU.tT.value = dtx(Tm, THREE.NearestFilter);
    this.cutU.uTex.value.set(1 / w, 1 / h); this.cutU.uTmax.value = this.Tmax; this.cutU.uBox.value.set(R.x0, R.z0, R.x1, R.z1);
    for (const m of [this.cut, this.glowM]) { m.scale.set(R.x1 - R.x0, 1, R.z1 - R.z0); m.position.x = (R.x0 + R.x1) / 2; m.position.z = (R.z0 + R.z1) / 2; }
    this.events = ev.sort((a, b2) => a.t - b2.t);
    // the slab: sized to the photo's place; the physics body to match
    const s = this.slot.d / 375, D2 = (375 + 32) * s, th = (16 + 3.7) * s;
    this.face.group.scale.setScalar(s); this.slab = { r: D2 / 2, th, s };
    if (this.body) this.world.removeBody(this.body);
    this.body = new CANNON.Body({ mass: 200, material: this.glassMat, linearDamping: 0.04, angularDamping: 0.06, sleepSpeedLimit: 0.04, sleepTimeLimit: 0.6 });
    this.body.addShape(new CANNON.Cylinder(D2 / 2, D2 / 2, th, 32)); this.world.addBody(this.body);
    const C = this.C, lw = this.P.court.lineW, r = D2 / 2; // the back court's lines: the slab's centre is kept a radius inside them
    this.box = { x0: -C.Ws / 2 + lw + r, x1: C.Ws / 2 - lw - r, z0: -C.half + this.P.court.baseW + r, z1: -C.svc - lw / 2 - r };
    const was = this.active; this.ready = true; this.reset(); if (was) this.land();
  }
  rebuild() { this.ready = false; this.build(); }

  // ---------- the sequence ----------
  reset() { // before the loop lands: the photo held up out of sight, nothing cut yet
    this.T = 0; this.active = false; this.ev = 0; this.release = -1; this.field = 0; this.dropped = false; this.hover = false;
    this.dA.fill(0); this.dL.fill(0);
    if (this.body) { this.body.type = CANNON.Body.KINEMATIC; this.body.position.set(0, 40, 0); this.body.velocity.setZero(); this.body.angularVelocity.setZero(); }
  }
  drop() { // let go of the photo from above its place, a little off, tilted, turning
    const H = this.P.home, b = this.body, sl = this.slot; if (!b) return;
    this.contact.restitution = H.bounce;
    b.type = CANNON.Body.DYNAMIC; b.mass = 200; b.updateMassProperties(); b.wakeUp();
    b.position.set(sl.x + rnd(-1, 1) * H.spread, H.dropH + rnd(-0.3, 0.6), sl.z + rnd(-1, 1) * H.spread);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(rnd(-1, 1) * H.tumble), rnd(-0.5, 0.5), THREE.MathUtils.degToRad(rnd(-1, 1) * H.tumble)));
    b.quaternion.set(q.x, q.y, q.z, q.w);
    b.velocity.set(rnd(-0.4, 0.4), rnd(-1, 0), rnd(-0.4, 0.4)); b.angularVelocity.set(rnd(-0.8, 0.8), rnd(-1.5, 1.5), rnd(-0.8, 0.8)); // turning, never enough to land face down
    this.dropped = true;
  }
  land() { this.active = true; this.T = 0; this.ev = 0; this.drop(); } // the loop is on the bird's-eye: boom

  // ---------- the hover: an anti-gravity field over the whole section ----------
  pointer(ndc) { // ndc: {x, y} on the frame, or null when the pointer is off it
    let inside = false;
    if (ndc && this.R) { const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, this.cam); const p = new THREE.Vector3();
      if (rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) {
        const C = this.C, lw = this.P.court.lineW; inside = p.x > -C.Ws / 2 + lw && p.x < C.Ws / 2 - lw && p.z > -C.half && p.z < -C.svc; // the back court
        if (inside) this.last = { x: p.x, z: p.z }; } }
    if (inside && !this.hover && this.active) { this.hover = true; this.release = -1; this.body?.wakeUp(); }
    if (!inside && this.hover) { this.hover = false; this.exit = this.last; this.release = 0; this.body?.wakeUp(); }
  }

  // the field's forces, on every physics step (cannon clears forces after each step)
  forces(h) {
    const H = this.P.home, b = this.body; if (!b || !this.dropped) return;
    const m = b.mass, g = 9.82;
    if (this.hover) { // the field: lift to the photo's place, square and level, bobbing a little
      const sl = this.slot, K = 34, Cd = 9, tgt = new CANNON.Vec3(sl.x, H.lift + this.slab.th / 2 + 0.02 * Math.sin(performance.now() / 600), sl.z);
      const e = tgt.vsub(b.position), f = e.scale(K * m).vsub(b.velocity.scale(Cd * m)); f.y += m * g; b.applyForce(f);
      const qc = b.quaternion, qe = new CANNON.Quaternion(-qc.x, -qc.y, -qc.z, qc.w); // from where it is to level, facing up, square
      if (qe.w < 0) { qe.x = -qe.x; qe.y = -qe.y; qe.z = -qe.z; qe.w = -qe.w; }
      const I = m * this.slab.r * this.slab.r / 4, ang = new CANNON.Vec3(qe.x * 2, qe.y * 2, qe.z * 2);
      b.applyTorque(ang.scale(40 * I).vsub(b.angularVelocity.scale(10 * I)));
    } else if (this.release >= 0 && this.exit) {
      // letting go: each point round the rim keeps the field until its time; the points furthest from where the cursor left go first
      this.release += h; const N = 12, pts = [], E = this.exit;
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, wp = b.quaternion.vmult(new CANNON.Vec3(Math.cos(a) * this.slab.r, 0, Math.sin(a) * this.slab.r)); pts.push([wp, Math.hypot(b.position.x + wp.x - E.x, b.position.z + wp.z - E.z)]); }
      const dmin = Math.min(...pts.map((q) => q[1])), dmax = Math.max(...pts.map((q) => q[1])) + 1e-6;
      let held = 0;
      for (const [wp, d] of pts) { const until = H.letGo * (1 - (d - dmin) / (dmax - dmin)); if (this.release > until) continue; held++;
        const vp = b.velocity.vadd(b.angularVelocity.cross(wp)); b.applyForce(new CANNON.Vec3(-vp.x * m * 0.5 / N, m * g / N - vp.y * m * 3 / N, -vp.z * m * 0.5 / N), wp); }
      if (!held) this.release = -1;
    }
    if (!this.hover) { // the pull of the box lines: past them it's drawn back in, and slowed, so it never slides or bounces out
      const B = this.box, p = b.position, ex = p.x < B.x0 ? p.x - B.x0 : p.x > B.x1 ? p.x - B.x1 : 0, ez = p.z < B.z0 ? p.z - B.z0 : p.z > B.z1 ? p.z - B.z1 : 0;
      if (ex || ez) { b.wakeUp(); b.applyForce(new CANNON.Vec3((-60 * ex - (ex ? 8 * b.velocity.x : 0)) * m, 0, (-60 * ez - (ez ? 8 * b.velocity.z : 0)) * m)); }
    }
  }

  // ---------- each frame ----------
  update(dt, sunDir) {
    if (!this.ready) return;
    const H = this.P.home, u = this.cutU, b = this.body;
    this.cut.visible = this.glowM.visible = this.dust.visible = H.on; this.face.group.visible = H.on && this.dropped;
    if (!H.on) return;
    u.uDepth.value = H.depth / 100; u.uDark.value = H.dark; u.uSun.value.copy(sunDir);
    if (this.active) this.T += dt;
    u.uT.value = this.active ? this.T : -1;
    this.field += ((this.hover ? 1 : 0) - this.field) * Math.min(1, dt * (this.hover ? 5 : 3));
    u.uGlow.value = this.field * 0.35 * H.glow;
    // hits: dust and chips, and a jolt for the name's letters
    while (this.active && this.ev < this.events.length && this.events[this.ev].t <= this.T) this.hit(this.events[this.ev++]);
    this.stepDust(dt);
    this.shakeV *= Math.exp(-dt * 14);
    if (!b || !this.dropped) return;
    this.world.step(1 / 120, Math.min(dt, 1 / 20), 6);
    // the air it pushes as it comes down blows the loose clay away from under it, within a short range
    if (this.hooks.blowClay && b.velocity.y < -0.2) {
      let low = 1e9; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, wp = b.quaternion.vmult(new CANNON.Vec3(Math.cos(a) * this.slab.r, 0, Math.sin(a) * this.slab.r)); low = Math.min(low, b.position.y + wp.y); }
      const near = Math.max(0, 1 - low / 0.6); if (near > 0) this.hooks.blowClay(b.position.x, b.position.z, this.slab.r * 1.9, -b.velocity.y * near * near * H.blow * dt * 9);
    }
    const q = new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w).multiply(this.qFlat);
    this.face.group.position.set(b.position.x, b.position.y, b.position.z); this.face.group.quaternion.copy(q);
  }
  get shake() { return this.shakeV * this.P.home.shake; } // the jolt to add to the camera, radians
  hit(e) {
    const H = this.P.home, n = Math.round((e.heavy ? 70 : 5) * H.dust);
    const chalk = new THREE.Color('#e9f0f6'), chip = new THREE.Color(this.P.court.inside).multiplyScalar(0.8);
    for (let i = 0; i < n; i++) { const j = this.dI = (this.dI + 1) % this.DN, a = Math.random() * Math.PI * 2, sp = e.heavy ? rnd(0.6, 3.2) : rnd(0.2, 0.9), up = e.heavy ? rnd(0.5, 2.6) : rnd(0.2, 0.8);
      this.dP[j * 3] = e.x + rnd(-0.5, 0.5) * e.w; this.dP[j * 3 + 1] = 0.01; this.dP[j * 3 + 2] = e.z + rnd(-0.2, 0.2) * e.size / 100;
      this.dV[j * 3] = Math.cos(a) * sp; this.dV[j * 3 + 1] = up; this.dV[j * 3 + 2] = Math.sin(a) * sp;
      const isChip = Math.random() < 0.35, c = isChip ? chip : chalk; this.dC[j * 3] = c.r; this.dC[j * 3 + 1] = c.g; this.dC[j * 3 + 2] = c.b;
      this.dL[j] = isChip ? rnd(2, 5) : rnd(0.5, 1.4); this.dS[j] = isChip ? rnd(0.006, 0.014) : rnd(0.016, 0.04) * (e.heavy ? 1.6 : 1); this.dA[j] = isChip ? 1 : 0.55; }
    if (e.heavy) this.shakeV = Math.min(0.004, this.shakeV + 0.0022);
  }
  stepDust(dt) {
    for (let j = 0; j < this.DN; j++) { if (this.dL[j] <= 0) { this.dA[j] = 0; continue; }
      const o = j * 3, dusty = this.dS[j] > 0.015; this.dL[j] -= dt; this.dV[o + 1] -= (dusty ? 2.5 : 9.8) * dt;
      const drag = Math.exp(-dt * (dusty ? 3 : 0.4)); this.dV[o] *= drag; this.dV[o + 2] *= drag;
      this.dP[o] += this.dV[o] * dt; this.dP[o + 1] += this.dV[o + 1] * dt; this.dP[o + 2] += this.dV[o + 2] * dt;
      if (this.dP[o + 1] < 0.003) { this.dP[o + 1] = 0.003; this.dV[o + 1] *= -0.25; this.dV[o] *= 0.5; this.dV[o + 2] *= 0.5; }
      if (dusty) this.dA[j] = Math.min(0.55, this.dL[j]); // dust thins out; chips stay till their time is up
    }
    const g = this.dust.geometry.attributes; g.position.needsUpdate = g.a.needsUpdate = g.s.needsUpdate = g.c.needsUpdate = true;
    this.dustMat.uniforms.vh.value = this.renderer.domElement.height;
  }
  // the glass needs the scene behind it: drawn without the slab, at half size, before the frame
  backdrop() {
    if (!this.face.group.visible) return;
    const r = this.renderer, sz = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(4, sz.x >> 1), h = Math.max(4, sz.y >> 1);
    if (this.bdRT.width !== w || this.bdRT.height !== h) this.bdRT.setSize(w, h);
    this.bdRes.value.set(w, h);
    this.face.group.visible = false; r.setRenderTarget(this.bdRT); r.render(this.scene, this.cam); r.setRenderTarget(null); this.face.group.visible = true;
  }
}
