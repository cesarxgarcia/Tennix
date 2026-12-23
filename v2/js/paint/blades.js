// Real blades of grass on the near half (net to the back fence): a short, mown rye lawn that leans one way
// then the other in the mowing bands, catches the sun, and thins to the earth where it's worn.
// Blades go where the camera sees them during the grass part of the loop: dense close to it, sparse far off
// (and wider there, so they still cover); the painted court carries the colour between them.
import * as THREE from 'three';
import { lawnAt } from './grass.js';

const VS = [[-1, 0], [1, 0], [-1, 0.45], [1, 0.45], [-1, 0.8], [1, 0.8], [0, 1]]; // one blade: two sides up its length, to a tip
const IX = [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6];

export function makeBlades(scene, GU) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(VS.length * 3), 3));
  geo.setAttribute('bl', new THREE.Float32BufferAttribute(VS.flat(), 2));
  geo.setIndex(IX);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide });
  const U = { uFade: { value: 1 } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = U.uFade; if (GU) { sh.uniforms.uStripe = GU.uStripe; sh.uniforms.uSheen = GU.uSheen; }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 bl; attribute vec4 ip; attribute vec4 iq; attribute vec3 ic;
        varying vec3 vIc; varying float vV; varying float vR; varying vec3 vBp; varying vec2 vLean;
        vec3 bladeP; vec3 bladeN;`)
      .replace('#include <beginnormal_vertex>', `
        { float v = bl.y, h = ip.w, ln = iq.y, w = iq.x * pow(1.0 - v, 0.6) * (v > 0.99 ? 0.0 : 1.0);
          vec2 d = vec2(sin(ip.z), cos(ip.z)), sd = vec2(cos(iq.w), -sin(iq.w));
          float a = ln * v; // bends over more toward the tip
          float up = h * (sin(ln) > 1e-3 ? (sin(a + 1e-4) / (ln + 1e-4)) : v), fw = h * (1.0 - cos(a)) / max(ln, 1e-3);
          bladeP = vec3(ip.x + d.x * fw + sd.x * bl.x * w, up, ip.y + d.y * fw + sd.y * bl.x * w);
          vec3 tg = normalize(vec3(d.x * sin(a), cos(a), d.y * sin(a))), sv = vec3(sd.x, 0.0, sd.y);
          vec3 fn = normalize(cross(sv, tg)); if (fn.y < 0.0) fn = -fn;
          bladeN = normalize(mix(fn, vec3(0.0, 1.0, 0.0), mix(0.5, 0.93, smoothstep(1.2, 5.0, distance(cameraPosition, bladeP))))); // lit mostly like the lawn it's part of, far off entirely
          vIc = pow(ic, vec3(2.2)); vBp = bladeP; vLean = d; vV = v; vR = fract(sin(dot(ip.xy, vec2(12.9898, 78.233))) * 43758.5453); }
        vec3 objectNormal = bladeN;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bladeP;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uFade; uniform float uStripe; uniform float uSheen; varying vec3 vIc; varying float vV; varying float vR; varying vec3 vBp; varying vec2 vLean;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vR > uFade) discard; // the dissolve: blades go one by one`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float far = smoothstep(1.2, 5.0, distance(cameraPosition, vBp)), k = mix(smoothstep(0.0, 0.9, vV), 0.80, far), on = step(1e-4, uSheen); // far off a root is one dark pixel, and the lawn read as pepper: there the whole blade takes the lawn's own tone // dark in the thatch, light at the tip; v2: the thatch is in shade (bluer), the tip has the sun through it (yellower)
          diffuseColor.rgb *= vIc * mix(vec3(mix(0.45, 1.12, k)), mix(vec3(0.36, 0.42, 0.46), vec3(1.2, 1.14, 0.9), k), on);
          vec3 Vw = normalize(cameraPosition - vBp); float gz = 1.0 - Vw.y, away = dot(vLean, -normalize(Vw.xz + 1e-5)); // the same stripes as the lawn under them
          diffuseColor.rgb *= 1.0 + uStripe * away * smoothstep(0.15, 0.9, gz); }`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; scene.add(mesh);

  // cams: [{ pos: Vector3, pv: Matrix4 }] over the grass part of the loop; img: the painted court's pixels; M: canvas mapping
  function build({ cams, img, M, worn, bare, corner, o, C }) {
    let seed = 9091; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const cell = 0.2, nx = Math.ceil(2 * M.RW / cell), nz = Math.ceil(M.RL / cell), f = new Float32Array(nx * nz), dm = new Float32Array(nx * nz);
    const v = new THREE.Vector4(), last = new Int32Array(nx * nz).fill(-1); let sum = 0; // last: the last camera moment that sees the cell
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = -M.RW + (i + 0.5) * cell, z = (j + 0.5) * cell; let d = 1e9;
      const k = j * nx + i;
      cams.forEach((c, ci) => { v.set(x, 0, z, 1).applyMatrix4(c.pv); if (v.w <= 0) return; const px = v.x / v.w, py = v.y / v.w; if (Math.abs(px) > 1.25 || Math.abs(py) > 1.25) return; d = Math.min(d, c.pos.distanceTo({ x, y: 0, z })); last[k] = ci; });
      dm[k] = d; if (d < 1e8) { f[k] = 1 / Math.max(0.4, d) ** 2; sum += f[k]; }
    }
    const N = Math.round(o.blades), cap = 40000 * cell * cell; // at most a blade every 5 mm
    const ip = new Float32Array(N * 4), iq = new Float32Array(N * 4), ic = new Uint8Array(N * 3), il = new Int32Array(N); let n = 0;
    for (let k = 0; k < f.length && n < N; k++) {
      if (!f[k]) continue; const i = k % nx, j = (k / nx) | 0; let m = f[k] / sum * N; m = Math.min(cap, m); m = Math.floor(m) + (r() < m % 1 ? 1 : 0);
      const wide = Math.min(4, Math.max(1, dm[k] / 2.2)); // far off a blade is a few pixels at most: draw it wider so the lawn stays covered
      for (let q = 0; q < m && n < N; q++) {
        const x = -M.RW + (i + r()) * cell, z = (j + r()) * cell, w = worn(x, z), b = bare(x, z), cn = corner ? corner(x, z) : 0; // cn: the unkempt corners
        if (r() < b * 0.88) continue; // bare earth, the odd tuft left
        const L = lawnAt(x, z, o);
        if (r() < (1 - L.clump) * 0.45 * (1 - cn)) continue; // thick in the clumps, thinner between them
        const swirl = (L.patch - 0.5) * 1.4, yaw = (w > 0.5 || r() < cn ? r() * 6.283 : (L.band ? (GU ? Math.PI : 0) : (GU ? 0 : Math.PI)) + swirl) + (r() - 0.5) * 1.3; // mown one way, then back; each patch lies its own way (v2: the lighter band is the one leaning away from the opening camera, as the painted stripes have it)
        ip[n * 4] = x; ip[n * 4 + 1] = z; ip[n * 4 + 2] = yaw; ip[n * 4 + 3] = o.bladeH / 1000 * (0.55 + 0.9 * r()) * (0.6 + 0.8 * L.clump) * (0.8 + 0.4 * L.patch) * (1 - 0.55 * w) * (1 + 1.6 * cn * (0.5 + r()));
        iq[n * 4] = o.bladeW / 1000 * (0.6 + 0.8 * r()) * wide / 2; iq[n * 4 + 1] = o.lean * (0.4 + 1.2 * r()) * (0.6 + 0.8 * L.patch) * (1 - 0.4 * w) * (1 + 0.8 * cn); iq[n * 4 + 2] = 0; iq[n * 4 + 3] = yaw + Math.PI / 2 + (r() - 0.5) * 1.2;
        const pi = ((Math.min(M.Hpx - 1, Math.max(0, M.Z(z) | 0))) * M.Wpx + Math.min(M.Wpx - 1, Math.max(0, M.X(x) | 0))) * 4, s = (0.75 + 0.5 * r()) * (0.88 + 0.24 * L.clump) * (1 - 0.15 * cn * r()), y = r() < 0.05 + 0.15 * cn ? 1 : 0;
        for (let c = 0; c < 3; c++) ic[n * 3 + c] = Math.min(255, img[pi + c] * s * (y ? [1.25, 1.12, 0.8][c] : 1));
        il[n] = last[k]; n++;
      }
    }
    // in the order the camera leaves them behind: the blades seen longest first, so at any moment the ones still to be
    // seen are the first few and the rest are never drawn again
    const ord = Array.from({ length: n }, (_, i) => i).sort((a, b) => il[b] - il[a]);
    const ip2 = new Float32Array(n * 4), iq2 = new Float32Array(n * 4), ic2 = new Uint8Array(n * 3);
    ord.forEach((o, i) => { ip2.set(ip.subarray(o * 4, o * 4 + 4), i * 4); iq2.set(iq.subarray(o * 4, o * 4 + 4), i * 4); ic2.set(ic.subarray(o * 3, o * 3 + 3), i * 3); });
    keep = new Int32Array(cams.length); { let m = n; for (let ci = 0; ci < cams.length; ci++) { while (m > 0 && il[ord[m - 1]] < ci) m--; keep[ci] = m; } } // keep[ci]: blades the camera still sees from moment ci on
    t0 = cams[0].t; step = cams.length > 1 ? cams[1].t - cams[0].t : 1;
    free();
    geo.setAttribute('ip', new THREE.InstancedBufferAttribute(ip2, 4));
    geo.setAttribute('iq', new THREE.InstancedBufferAttribute(iq2, 4));
    geo.setAttribute('ic', new THREE.InstancedBufferAttribute(ic2, 3, true));
    geo.instanceCount = n; built = true;
    return n;
  }
  let keep = null, t0 = 0, step = 1, built = false;
  // gone for good: the blades' data off the graphics card and out of memory
  function free() { for (const k of ['ip', 'iq', 'ic']) if (geo.attributes[k]) geo.deleteAttribute(k); geo.dispose(); geo.instanceCount = 0; built = false; }
  // at loop time t, draw only the blades the camera still sees now or later
  function at(t) { if (!built || !keep) return; const ci = Math.max(0, Math.min(keep.length - 1, Math.floor((t - t0) / step))); geo.instanceCount = keep[ci]; }
  return { mesh, build, free, at, get built() { return built; }, fade: (w) => { U.uFade.value = w; mesh.visible = w > 0 && built; } };
}
