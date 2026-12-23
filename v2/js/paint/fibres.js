// The felt's nap as real fibres: each one a short strand rooted in the ball, leaning with the
// tufts around it and curling as it goes, coloured by what is printed under its root (so the CG
// sits on the fibres) and darker at the root, where its neighbours shade it. Lit as hair is:
// light wraps round the strand, and a thin highlight runs along it (Kajiya-Kay).
import * as THREE from 'three';
import { feltAt } from './ballfelt.js';

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function vn(x, y, z) { // smooth value noise
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = x - xi, v = y - yi, w = z - zi;
  const s = (t) => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t, U = s(u), Vv = s(v), Wv = s(w);
  const c = (i, j, k) => h3(xi + i, yi + j, zi + k);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), U), l(c(0, 1, 0), c(1, 1, 0), U), Vv), l(l(c(0, 0, 1), c(1, 0, 1), U), l(c(0, 1, 1), c(1, 1, 1), U), Vv), Wv);
}
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };

// o: { count, len (mm), lean (deg), curl (deg), seamW (mm) }; R: ball radius (m)
// With o.depth (the seam's depth, mm): the nap follows the groove. The ball's surface slopes down into the seam over the last
// 1.2 mm of felt (ballfelt.js presses it in). Fibres there are rooted on that slope, not out at the ball's radius, where they hung
// in the air over the groove as a stiff fringe. Beside the seam the felt is worn: over the last 3 mm the nap gets shorter (to
// half its length at the rubber) and lies flat, about twice as thick as elsewhere, never pointing at the seam, and none
// works loose. No fibre reaches over the rubber: one that would is cut where it gets there, so the whole seam shows as one clean line.
export function buildFibres(o, R) {
  seed = 7;
  const n = o.count, SEG = 4, // v2: four pieces a strand, so it can curl
    v2 = o.flat != null, verts = n * SEG * 2;
  const pos = new Float32Array(verts * 3), col = new Float32Array(verts * 3), nrm = new Float32Array(verts * 3), tng = new Float32Array(verts * 3), hh = new Float32Array(verts);
  const half = o.seamW / 2 / (R * 1000), V = THREE.Vector3;
  const d = new V(), t = new V(), b = new V(), f = new V(), p = new V(), q = new V(), flow = new V(), up = new V(), gr = new V(), ua = new V(), wa = new V(), Yx = new V(0, 1, 0), Xx = new V(1, 0, 0), mm = R * 1000;
  let k = 0;
  for (let i = 0; i < n; i++) {
    // a root anywhere on the felt (none on the rubber seam)
    const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
    d.set(r * Math.cos(a), z, r * Math.sin(a));
    let s = feltAt([d.x, d.y, d.z]), sv = -1;
    if (s.seam < half + 0.0002 / R) {
      if (!(v2 && o.depth != null)) continue;
      // v2: a root that lands on the rubber goes to the felt beside it instead (0.2 to 2.2 mm in from the rubber's edge), so the nap
      // there, lying short and flat, is about twice as thick and the ball under it does not show through as a dark edge
      ua.crossVectors(d, Math.abs(d.y) < 0.9 ? Yx : Xx).normalize(); wa.crossVectors(d, ua);
      const at = (v) => { q.copy(d).addScaledVector(v, 0.02).normalize(); return feltAt([q.x, q.y, q.z]).seam; };
      gr.copy(ua).multiplyScalar(at(ua) - s.seam).addScaledVector(wa, at(wa) - s.seam); // away from the seam's middle
      if (gr.lengthSq() < 1e-10) continue;
      d.addScaledVector(gr.normalize(), half - s.seam + (0.2 + 2 * h3(d.x * 73, d.y * 73, d.z * 73)) / mm).normalize();
      s = feltAt([d.x, d.y, d.z]); if (s.seam < half + 0.0002 / R) continue;
      sv = seed; // it draws its chances without using up the next fibre's: the rest of the felt stays fibre for fibre what it was
    }
    // the tuft's direction here: a slow field over the ball, so neighbours comb the same way
    // combed: one gentle sweep round the ball, bent a little by patches about 1 cm across (no whorls)
    const fx = d.x * 6, fy = d.y * 6, fz = d.z * 6;
    flow.set(-d.z, 0.35, d.x).multiplyScalar(1.4).add(new V(vn(fx, fy, fz) - 0.5, vn(fx + 31, fy, fz) - 0.5, vn(fx, fy + 57, fz) - 0.5));
    flow.addScaledVector(d, -flow.dot(d)); if (flow.lengthSq() < 1e-6) flow.set(1, 0, 0).addScaledVector(d, -d.x);
    t.copy(flow).normalize().applyAxisAngle(d, (rnd() - 0.5) * (o.tangle ?? 0.7)); // each fibre strays a little off the comb
    // the last 2 mm of felt before the rubber: near is 1 at the rubber's edge, 0 from 2 mm in
    const eMm = (s.seam - half) * mm; let zone = v2 && o.depth != null && eMm < 3.5, near = zone ? Math.max(0, 1 - eMm / 2) : 0, rootR = R - 0.0002; up.copy(d);
    const wz = Math.min(1, Math.max(0, eMm / 3)), worn = zone ? 1 - wz * wz * (3 - 2 * wz) : 0; // how worn: 1 at the rubber, 0 from 3 mm in
    if (zone) {
      ua.crossVectors(d, Math.abs(d.y) < 0.9 ? Yx : Xx).normalize(); wa.crossVectors(d, ua);
      const at = (v) => { q.copy(d).addScaledVector(v, 0.02).normalize(); return feltAt([q.x, q.y, q.z]).seam; };
      gr.copy(ua).multiplyScalar(s.seam - at(ua)).addScaledVector(wa, s.seam - at(wa)); // toward the seam
      if (gr.lengthSq() < 1e-10) { near = 0; zone = false; }
      else { gr.normalize();
        const gd = Math.max(0, 1 - s.seam / (half + 1.2 / mm)), gv = Math.sin(gd * Math.PI / 2); // the groove's own shape, as ballfelt.js presses it
        rootR = R - o.depth / 1000 * (1 - 0.9 * (1 - gv)) + 0.00015 * Math.min(1, gd * 4); // on the slope, 0.15 mm clear of it: the ball's mesh is coarser than the groove, and a fibre under it is hidden
        if (gd > 0) up.addScaledVector(gr, 0.9 * o.depth * Math.cos(gd * Math.PI / 2) * (Math.PI / 2) / (half * mm + 1.2)).normalize(); // square to the slope
        t.addScaledVector(up, -t.dot(up)).normalize();
        const ts = t.dot(gr); if (ts > 0) t.addScaledVector(gr, -2 * ts).normalize(); } // one that would lie toward the seam lies away from it instead: the mat stays as tangled, and as closed, as everywhere else
    }
    const stray0 = rnd() < (o.stray ?? 0), stray = stray0 && !zone && !(v2 && s.ink > 0.3); // none works loose by the seam, nor out of the print: the ink holds the nap down
    const len = o.len / 1000 * (stray0 ? 0.8 + rnd() * 0.8 : 0.6 + rnd() * 0.8) * (v2 && o.depth != null ? (1 - 0.5 * worn) : Math.min(1, 0.5 + eMm / 2)) * (1 - s.ink * (v2 ? 0.5 : 0.65 - o.bleed * 0.4)); // inked fibres lie flatter
    // v2: felt is a mat. Its fibres lie against the ball, each a little curl, pointing every which way; the few that work loose are curled wisps, not spikes
    let lean = THREE.MathUtils.degToRad(v2 ? (stray0 ? 55 + rnd() * 30 : o.flat * (0.92 + rnd() * 0.12)) : o.lean * (0.6 + rnd() * 0.8));
    const curl = THREE.MathUtils.degToRad(v2 ? (rnd() < 0.5 ? -1 : 1) * (stray0 ? 120 + rnd() * 160 : o.curl2 * (0.4 + rnd() * 0.6)) : o.curl * (rnd() * 2 - 1)) * (stray0 && !stray ? 0.3 : 1 - 0.7 * Math.max(near, worn * 0.6)), hk = stray0 ? rnd() : 0, hook = stray ? THREE.MathUtils.degToRad(90 + hk * 150) : 0;
    f.copy(up).multiplyScalar(Math.cos(lean)).addScaledVector(t, Math.sin(lean)).normalize();
    b.crossVectors(up, t).normalize();
    // the print: stamped on the combed felt, then the felt is played with. Each fibre has since shifted a little from where it was
    // stamped (up to 0.3 mm; 3% of them 0.3 to 0.9 mm), so the mark's edge is ragged fibre by fibre, a few dark fibres lie just outside
    // it and a few yellow ones across it; and each took the ink a little differently (80 to 100%), so the felt still shows in the mark
    const jh = h3(d.x * 211, d.y * 211, d.z * 211), ja = h3(d.x * 131, d.y * 131, d.z * 131) * 6.2832, jm = (jh < 0.03 ? 0.3 + 0.6 * jh / 0.03 : 0.3 * (jh - 0.03) / 0.97) / mm;
    const jx = (t.x * Math.cos(ja) + b.x * Math.sin(ja)) * jm, jy = (t.y * Math.cos(ja) + b.y * Math.sin(ja)) * jm, jz = (t.z * Math.cos(ja) + b.z * Math.sin(ja)) * jm, tk = 0.8 + 0.2 * h3(d.x * 47, d.y * 47, d.z * 47);
    p.copy(d).multiplyScalar(rootR); // rooted just under the surface
    const c = s.rgb.map(lin), cf = s.felt.map(lin), dark = 0.95 + rnd() * 0.1, seep = s.ink * o.bleed * 0.8; // toward its tip an inked fibre shows its own felt through the ink
    // v2: the mark is stamped onto the felt after it is combed, so a fibre is inked wherever it lies under the stamp, not by where it is rooted
    const inkC = v2 && o.ink ? [1, 3, 5].map((i) => parseInt(o.ink.slice(i, i + 2), 16) / 255) : null, base = s.ink > 0.3 || (zone && eMm < 1.6) ? s.felt : s.rgb; /* at the seam's edge the painted map is shaded and mixed with the rubber: a fibre there is plain felt, or the edge reads as a dark band */ // the ink darkens the felt's own colour, as on the felt under it
    // printed fibres are glued down by the ink: they lie short and flat, so the CG stays crisp
    let cut = false;
    for (let j = 0; j < SEG; j++) {
      q.copy(p).addScaledVector(f, cut ? 0 : len / SEG);
      if (zone && !cut) { const ql = q.length(); if (feltAt([q.x / ql, q.y / ql, q.z / ql]).seam < half + 0.15 / mm) { cut = true; q.copy(p); } } // it would reach over the rubber: it ends here
      for (const [P, h] of [[p, j / SEG], [q, (j + 1) / SEG]]) {
        pos[k * 3] = P.x; pos[k * 3 + 1] = P.y; pos[k * 3 + 2] = P.z;
        if (inkC) { const pl = Math.hypot(P.x, P.y, P.z), iv = Math.min(1, feltAt([P.x / pl + jx, P.y / pl + jy, P.z / pl + jz]).ink * 1.15) * tk;
          for (let a = 0; a < 3; a++) col[k * 3 + a] = lin(base[a] * (1 - iv * (1 - inkC[a]))) * dark; }
        else { const m = seep * h; col[k * 3] = (c[0] + (cf[0] - c[0]) * m) * dark; col[k * 3 + 1] = (c[1] + (cf[1] - c[1]) * m) * dark; col[k * 3 + 2] = (c[2] + (cf[2] - c[2]) * m) * dark; }
        nrm[k * 3] = d.x; nrm[k * 3 + 1] = d.y; nrm[k * 3 + 2] = d.z; // lit as the felt around it is, not as the slope it lies on: no shaded band beside the seam
        tng[k * 3] = f.x; tng[k * 3 + 1] = f.y; tng[k * 3 + 2] = f.z; hh[k] = h; k++;
      }
      // the strand droops further over and curls sideways as it goes
      if (v2) { f.applyAxisAngle(up, curl / SEG); if (stray) f.applyAxisAngle(b, hook / SEG); else f.addScaledVector(up, -0.1); f.normalize(); // round in a curl; a loose one hooks back over toward the ball
        const lo = stray ? -0.6 : 0.02; if (f.dot(up) < lo) f.addScaledVector(up, lo - f.dot(up)).normalize(); }
      else { f.addScaledVector(t, 0.35 * Math.sin(lean)).applyAxisAngle(d, curl / SEG).normalize();
        if (f.dot(d) < 0.08) f.addScaledVector(d, 0.08 - f.dot(d)).normalize(); } // never into the ball
      p.copy(q);
    }
    if (sv >= 0) seed = sv;
  }
  const g = new THREE.BufferGeometry(), cut = (a, w) => new THREE.BufferAttribute(a.subarray(0, k * w), w);
  g.setAttribute('position', cut(pos, 3)); g.setAttribute('color', cut(col, 3)); g.setAttribute('nrm', cut(nrm, 3)); g.setAttribute('tng', cut(tng, 3)); g.setAttribute('h', cut(hh, 1));
  return g;
}

export function fibreMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 1, 1) }, amb: { value: new THREE.Color(0.3, 0.32, 0.36) }, shine: { value: 0.25 }, soilCol: { value: new THREE.Color(1, 1, 1) }, soil: { value: 0 }, cover: { value: 1 } }, alphaToCoverage: true, // v2: a fibre thinner than a pixel fills only its share of it (cover), so from further off the nap is a soft edge, not specks
    vertexShader: `
      attribute vec3 color; attribute vec3 nrm; attribute vec3 tng; attribute float h;
      varying vec3 vC; varying vec3 vN; varying vec3 vT; varying vec3 vW; varying float vH;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * nrm); vT = normalize(mat3(modelMatrix) * tng); vC = color; vH = h;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 amb; uniform float shine; uniform vec3 soilCol; uniform float soil; uniform float cover;
      varying vec3 vC; varying vec3 vN; varying vec3 vT; varying vec3 vW; varying float vH;
      void main() {
        vec3 V = normalize(cameraPosition - vW), Hh = normalize(sunDir + V);
        float lit = smoothstep(-0.25, 0.35, dot(vN, sunDir));          // the ball's own shadow side
        float wrap = clamp(dot(vT, sunDir) * 0.0 + 0.55 + 0.45 * sqrt(max(0.0, 1.0 - pow(dot(vT, sunDir), 2.0))), 0.0, 1.0);
        float th = dot(vT, Hh), spec = pow(sqrt(max(0.0, 1.0 - th * th)), 80.0) * lit;
        float far = smoothstep(0.5, 2.0, length(cameraPosition - vW));  // past a metre or two a strand is under a pixel: show the felt's even tone, not specks
        float ao = mix(mix(0.72, 1.0, vH), 0.95, far);                   // a little shaded at the root by its neighbours
        vec3 c = mix(vC, soilCol, soil * 0.6 * smoothstep(0.02, 0.2, max(vC.r, vC.g))) * mix(1.0, 0.98, far) /* dust shows on the felt, hardly on the ink */ * ao * (amb + sunCol * wrap * lit * 0.318) + sunCol * spec * shine * 0.06 * vH * (1.0 - far);
        gl_FragColor = vec4(c, cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
