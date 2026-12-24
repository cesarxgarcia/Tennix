// The lens and the contact shading: what a game engine adds after the scene is drawn. Built to cost little, and to
// leave the picture itself alone: the scene is drawn into its own picture exactly as it is drawn to the screen (same
// film curve, same colours, same blends, so every dissolve looks as it does without the lens), with its depth. Then:
//   air: shading where things meet (three's GTAO, worked out at half size), then either the close-up's focus fall-off
//        or a little motion blur from the camera's own move (never both: in the close-up the camera barely moves)
//   grade: a faint glow off the brightest things (worked out at a quarter size, three small steps), contrast, colour,
//          darker corners and grain
// Three levels: 0 all of it, 1 no contact shading and no bloom, 2 off (drawn straight to the screen).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

const AIR = { uniforms: { tScene: { value: null }, tDepth: { value: null }, tAO: { value: null }, uPx: { value: new THREE.Vector2(0.25, 0.25) },
    uAO: { value: 0 }, uLo: { value: 0.3 }, uHi: { value: 0.8 }, uShow: { value: 0 }, // contact shading: how much, and the range of three's value that counts (its flat-ground grey is left out)
    uRe: { value: new THREE.Matrix4() }, uBlur: { value: 0 }, uMax: { value: 0.012 }, // motion blur: the share of one frame's move, and the longest smear
    uNear: { value: 0.05 }, uFar: { value: 600 }, uFocus: { value: 1 }, uSoft: { value: 0 }, uAspect: { value: 16 / 9 } }, // focus: metres to the ball, and how far into the close-up
  vertexShader: VS, fragmentShader: `
    #include <packing>
    uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D tAO; uniform vec2 uPx; uniform float uAO; uniform float uLo; uniform float uHi; uniform float uShow;
    uniform mat4 uRe; uniform float uBlur; uniform float uMax; uniform float uNear; uniform float uFar; uniform float uFocus; uniform float uSoft; uniform float uAspect; varying vec2 vUv;
    float zAt(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, uNear, uFar); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float softAt(vec2 uv) { float z = zAt(uv); return min(0.012, abs(z - uFocus) / max(z, 0.01) * 0.02) * uSoft; }
    void main() {
      vec4 c = texture2D(tScene, vUv); vec3 s = c.rgb; float d = texture2D(tDepth, vUv).x, aSoft = -1.0, aMix = 0.0; /* the contact shade, blurred with the picture where the picture is out of focus */
      if (uSoft > 0.01) { // focus: sharp at the ball, softer the further from it in depth
        // v2: the depth has one value a pixel, so a pixel half on the ball's edge counted as background and was blurred away: the ball's outline came out in steps. A pixel beside something sharp now stays sharp
        float r = min(softAt(vUv), min(min(softAt(vUv + vec2(uPx.x, 0.0)), softAt(vUv - vec2(uPx.x, 0.0))), min(softAt(vUv + vec2(0.0, uPx.y)), softAt(vUv - vec2(0.0, uPx.y)))));
        if (r > 0.0006) { float a0 = hash(gl_FragCoord.xy) * 6.2832, n = 1.0, as = texture2D(tAO, vUv).r;
          for (int i = 0; i < 12; i++) { float f = (float(i) + 0.5) / 12.0, a = a0 + float(i) * 2.39996; vec2 o = vec2(cos(a) / uAspect, sin(a)) * sqrt(f) * r;
            float zs = zAt(vUv + o), k = smoothstep(0.0, r, min(0.012, abs(zs - uFocus) / max(zs, 0.01) * 0.02) * uSoft) + 0.03; // a sharp thing doesn't spread: the ball doesn't bleed into the blur behind it
            s += texture2D(tScene, vUv + o).rgb * k; as += texture2D(tAO, vUv + o).r * k; n += k; }
          s /= n; aSoft = as / n; aMix = smoothstep(0.0006, 0.003, r); }
      } else if (uBlur > 0.0) { // the camera's own move, smeared along each pixel's path since the last frame
        vec4 p = uRe * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); // where this point was on screen a frame ago (one matrix, worked out outside in full precision: a still camera gives no smear at all, the sky included)
        if (p.w > 0.0) { vec2 v = (vUv - (p.xy / p.w * 0.5 + 0.5)) * uBlur; float l = length(v);
          if (l > 0.0006) { v *= min(1.0, uMax / l); float j = hash(gl_FragCoord.xy) - 0.5; s = vec3(0.0); // each pixel starts its taps a little apart, so there are no steps
            for (int i = 0; i < 6; i++) s += texture2D(tScene, vUv + v * ((float(i) + 0.5 + j) / 6.0 - 0.5)).rgb; s /= 6.0; } }
      }
      float k = 1.0;
      if (uAO > 0.0) { vec2 e = uPx * 1.5; // five taps: the grass blades' specks melt into a soft tone
        float a = (texture2D(tAO, vUv).r * 2.0 + texture2D(tAO, vUv + e).r + texture2D(tAO, vUv - e).r + texture2D(tAO, vUv + vec2(e.x, -e.y)).r + texture2D(tAO, vUv + vec2(-e.x, e.y)).r) / 6.0;
        if (aSoft >= 0.0) a = mix(a, aSoft, aMix); // the shade was laid sharp over a blurred picture: leaves' specks stood out as black dots
        k = mix(1.0, smoothstep(uLo, uHi, a), uAO); }
      gl_FragColor = uShow > 0.5 ? vec4(vec3(k), 1.0) : vec4(s * k, c.a);
    }` };

// the grade, in the picture's own tones: contrast, colour, warm lights and cool shades, darker corners, grain
const GRADE = { uniforms: { tDiffuse: { value: null }, tGlow: { value: null }, uGlow: { value: 0 }, uT: { value: 0 }, uContrast: { value: 1 }, uSat: { value: 1 }, uSplit: { value: 0 }, uVig: { value: 0 }, uGrain: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: 0 } },
  vertexShader: VS, fragmentShader: `
    uniform sampler2D tDiffuse; uniform sampler2D tGlow; uniform float uGlow; uniform float uT; uniform float uContrast; uniform float uSat; uniform float uSplit; uniform float uVig; uniform float uGrain; uniform vec3 uTint; uniform float uLift; varying vec2 vUv;
    void main() { vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb;
        if (uGlow > 0.0) c += texture2D(tGlow, vUv).rgb * uGlow;
        c *= uTint; // the film's white balance
        c = (c - 0.5) * uContrast + 0.5;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, uSat);
        c += mix(vec3(-0.6, 0.0, 1.0), vec3(1.0, 0.5, -0.6), smoothstep(0.15, 0.85, l)) * uSplit;
        vec2 q = vUv - 0.5; c *= 1.0 - uVig * smoothstep(0.35, 0.95, length(q * vec2(1.0, 0.8)) * 1.4);
        float g = fract(sin(dot(gl_FragCoord.xy + fract(uT) * vec2(37.0, 91.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        c += g * uGrain * (1.0 - 0.6 * l);
        c = uLift + c * (1.0 - uLift); // faded blacks: the darkest tone is never ink
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), t.a); }` };
// the glow: only what is nearly white (the lines, the clouds, a shirt in the sun), at a quarter size, then spread sideways and up-down
const BRIGHT = { uniforms: { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2() }, uCut: { value: 0.88 } }, vertexShader: VS, fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uCut; varying vec2 vUv;
    void main() { vec3 c = (texture2D(tDiffuse, vUv + uPx * vec2(-1.0, -1.0)).rgb + texture2D(tDiffuse, vUv + uPx * vec2(1.0, -1.0)).rgb + texture2D(tDiffuse, vUv + uPx * vec2(-1.0, 1.0)).rgb + texture2D(tDiffuse, vUv + uPx).rgb) * 0.25;
      gl_FragColor = vec4(c * smoothstep(uCut, 1.0, dot(c, vec3(0.2126, 0.7152, 0.0722))), 1.0); }` };
const SPREAD = { uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
    void main() { vec3 c = texture2D(tDiffuse, vUv).rgb * 0.2270;
      c += (texture2D(tDiffuse, vUv + uDir * 1.3846).rgb + texture2D(tDiffuse, vUv - uDir * 1.3846).rgb) * 0.3162;
      c += (texture2D(tDiffuse, vUv + uDir * 3.2308).rgb + texture2D(tDiffuse, vUv - uDir * 3.2308).rgb) * 0.0703;
      gl_FragColor = vec4(c, 1.0); }` };
export const GRADES = { // each a whole look; none is the default until he picks
  plain: { uContrast: 1, uSat: 1, uSplit: 0, uVig: 0, uGrain: 0 },
  soft: { uContrast: 1.06, uSat: 1.08, uSplit: 0.012, uVig: 0.22, uGrain: 0.02 },
};

// A look is the whole picture's treatment: the film curve, how the picture is exposed, how much the sky fills the
// shade, how bright the sky itself is drawn, and the grade. 'now' is the picture as it was; the page takes ?look=<name>.
export const LOOKS = {
  // court: the film curve the approved Blender still was made with (v2/court/still-1.jpg)
  court: { curve: 'agx', exp: 1.12, sky: 1.05, bg: 1, grade: { ...GRADES.soft, uContrast: 1.24, uSat: 1.16, uTint: [1, 1, 1], uLift: 0, glow: 0.12 } },
  now: { curve: 'aces', exp: 1, sky: 1, bg: 1, grade: { ...GRADES.soft, uTint: [1, 1, 1], uLift: 0, glow: 0.2 } },
  // true: each court drawn at its own set colour in the sun (measured: grass 59 104 43, clay 192 87 41, fast court 61 138 211 against 63 115 48, 189 93 54, 61 134 198), the shade lifted from black to dark green
  true: { curve: 'neutral', exp: 0.44, sky: 2.5, bg: 3.3, grade: { uContrast: 1.06, uSat: 1, uSplit: 0.006, uVig: 0.2, uGrain: 0.015, uTint: [1, 1, 1], uLift: 0, glow: 0.2 } },
  // film: a cinema negative's curve, then more contrast and colour, cool shades against warm lights, darker corners, more grain
  film: { curve: 'agx', exp: 0.27, sky: 3.4, bg: 3.6, grade: { uContrast: 1.15, uSat: 1.3, uSplit: 0.045, uVig: 0.32, uGrain: 0.035, uTint: [1, 1, 1], uLift: 0.02, glow: 0.3 } },
  // cali: warm late-morning sun on faded stock: a golden white balance, the blacks lifted a little
  cali: { curve: 'aces', exp: 0.3, sky: 3, bg: 3.4, grade: { uContrast: 1, uSat: 1.1, uSplit: 0.02, uVig: 0.24, uGrain: 0.02, uTint: [1.04, 1, 0.94], uLift: 0.03, glow: 0.25 } },
};
export function makeLens(renderer, scene, cam, o = {}) {
  const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); depth.format = THREE.DepthFormat;
  const shot = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthTexture: depth }); // the scene, its edges smoothed as on screen
  shot.texture.colorSpace = THREE.SRGBColorSpace; shot.texture.internalFormat = 'RGBA8'; shot.isXRRenderTarget = true;
  // ^ three's switch for 'draw into this as you draw to the screen': film curve and screen colours in the materials. The format is named so the smoothed copy and the picture match.
  const mid = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), g1 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), g2 = g1.clone();
  // three's pass wants its own normals picture even when it is given the depth; it reads it once, so it gets a stand-in
  class AO extends GTAOPass {} AO.prototype.normalRenderTarget = { depthTexture: depth, setSize() {}, dispose() {} };
  const ao = new AO(scene, cam, 4, 4, { depthTexture: depth }, { radius: o.aoRadius ?? 0.7, distanceExponent: 1.5, thickness: 1.2, scale: 1, samples: 8, screenSpaceRadius: false });
  ao.output = GTAOPass.OUTPUT.Off; // it only works the shading out; the air pass lays it on
  const mat = (d) => new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(d.uniforms), vertexShader: d.vertexShader, fragmentShader: d.fragmentShader, depthTest: false, depthWrite: false });
  const air = mat(AIR), bright = mat(BRIGHT), spread = mat(SPREAD), grade = mat(GRADE), quad = new FullScreenQuad(air);
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); quad.render(renderer); };
  const U = air.uniforms, G = grade.uniforms; U.tScene.value = shot.texture; U.tDepth.value = depth; U.tAO.value = ao.pdRenderTarget.texture; U.uMax.value = o.blurMax ?? 0.005; // the longest smear: 0.5% of the picture (it was 1.2%: the net's cords came out as rows of streaks when the camera crosses it)
  G.tDiffuse.value = mid.texture; G.tGlow.value = g1.texture; for (const k in GRADES.soft) G[k].value = GRADES.soft[k];
  const shutter = o.shutter ?? 0.12; // of the move in one frame (it was 0.3: the net came out smudged as the camera passes over it)
  const aoAmt = o.aoAmount ?? 0.5; let glow = o.glow ?? 0.2;
  const vp = new THREE.Matrix4(), prev = new THREE.Matrix4(), inv = new THREE.Matrix4(); let have = false, level = o.level ?? 0, W = 4, H = 4, clock = 0;
  const times = []; let auto = o.level == null;
  function setSize(w, h, pr) {
    W = Math.round(w * pr); H = Math.round(h * pr);
    shot.setSize(W, H); mid.setSize(W, H); g1.setSize(W >> 2, H >> 2); g2.setSize(W >> 2, H >> 2); ao.setSize(W >> 1, H >> 1); // contact shading at half size, the glow at a quarter
    U.uAspect.value = W / H; U.uPx.value.set(1 / W, 1 / H); bright.uniforms.uPx.value.set(1 / W, 1 / H);
  }
  function setLevel(n) { level = n; }
  function setGrade(g) { for (const k in g) { if (k === 'glow') glow = g[k]; else if (k === 'uTint') G.uTint.value.fromArray(g[k]); else if (G[k]) G[k].value = g[k]; } }
  // i: { dt, cut (the picture jumped: no smear this frame), close (0..1, how far into the close-up), focus (metres to the ball) }
  function render(i) {
    if (auto && i.dt > 0) { // the page's own speed, over 2 seconds once it has settled: a slow machine drops a level, it never stutters
      times.push(i.dt); if (times.length === 180) { const m = times.slice(60).reduce((a, b) => a + b, 0) / 120; if (m > 0.045) setLevel(2); else if (m > 0.028) setLevel(Math.max(level, 1)); if (m <= 0.028 || level === 2) auto = false; else times.length = 0; }
    }
    if (level === 2) { renderer.setRenderTarget(null); renderer.render(scene, cam); return; }
    cam.updateMatrixWorld(); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const still = prev.equals(vp); U.uRe.value.multiplyMatrices(prev, inv.copy(vp).invert()); U.uBlur.value = have && !i.cut && !still ? shutter : 0; prev.copy(vp); have = true;
    U.uNear.value = cam.near; U.uFar.value = cam.far; U.uFocus.value = i.focus || 1; U.uSoft.value = i.close || 0;
    clock += i.dt || 0; G.uT.value = clock;
    renderer.setRenderTarget(shot); renderer.render(scene, cam);
    U.uAO.value = level === 0 ? aoAmt : 0; if (level === 0) ao.render(renderer, null, null);
    pass(air, mid);
    if (level === 0) { // the glow
      bright.uniforms.tDiffuse.value = mid.texture; pass(bright, g1);
      spread.uniforms.tDiffuse.value = g1.texture; spread.uniforms.uDir.value.set(4 / W, 0); pass(spread, g2);
      spread.uniforms.tDiffuse.value = g2.texture; spread.uniforms.uDir.value.set(0, 4 / H); pass(spread, g1);
    }
    G.uGlow.value = level === 0 ? glow : 0;
    pass(grade, null);
  }
  setLevel(level);
  return { render, setSize, setLevel, setGrade, get level() { return level; }, mats: { air, bright, spread, grade }, ao, shot };
}
