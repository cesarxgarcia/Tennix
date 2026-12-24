// The club around the court: chain-link fence on posts, windscreens with the No Excuses name,
// grass beyond the fence and trees all round. Built from the looks in paint.json (P.club).
import { NEW, pack, clothGeo, clothLook, surroundings } from './court3.js';
import * as THREE from 'three';
import { Trees, KINDS } from './trees.js';

const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const FONT = new FontFace('TennixInter', "url('assets/fonts/Inter-var.woff2')", { weight: '100 900' }).load().then((f) => { document.fonts.add(f); return true; }).catch(() => false); // Inter, as the CXG home link on cxg
// the name on the windscreens: CESAR (x in a tennis ball) GARCIA, in the CXG home link's style (Inter, capitals, tracked .12em), a touch lighter in weight
function nameLockup(g, cx, cy, cap, fill) {
  const fs = cap / 0.727, tr = 0.12 * fs, D = cap * 1.5, R = D / 2, gap = cap * 0.42; // Inter's capitals are .727 of its size
  g.font = `600 ${fs}px TennixInter, Inter, sans-serif`; g.textBaseline = 'alphabetic';
  const word = (t) => [...t].reduce((a, ch, i) => a + g.measureText(ch).width + (i ? tr : 0), 0);
  const wA = word('CESAR'), wB = word('GARCIA'), total = wA + gap + D + gap + wB; let x = cx - total / 2; const base = cy + cap / 2;
  const put = (t) => { for (const ch of t) { g.fillText(ch, x, base); x += g.measureText(ch).width + tr; } x -= tr; };
  g.fillStyle = fill; g.strokeStyle = fill; put('CESAR'); x += gap;
  const bx = x + R, by = cy, sw = cap * 0.085, tilt = -Math.PI / 2 + 0.25; g.lineWidth = sw; // the ball: an outline dead centre on the x and the line; its two seams, top and bottom, tipped off true, so it looks like it's turning
  g.beginPath(); g.arc(bx, by, R - sw / 2, 0, 7); g.stroke();
  g.save(); g.beginPath(); g.arc(bx, by, R - sw / 2, 0, 7); g.clip();
  for (const sd of [-1, 1]) { const k = sd < 0 ? 1.52 : 1.58; g.beginPath(); g.arc(bx + sd * R * k * Math.cos(tilt), by + sd * R * k * Math.sin(tilt), R * 1.02, 0, 7); g.stroke(); } // top and bottom, the ball's axis tipped, as if it's turning
  g.restore();
  const xf = fs * 0.62; g.font = `600 ${xf}px TennixInter, Inter, sans-serif`; const xw = g.measureText('X').width; g.fillText('X', bx - xw / 2, cy + xf * 0.727 / 2);
  g.font = `600 ${fs}px TennixInter, Inter, sans-serif`; x += D + gap; put('GARCIA');
}
const IMG = Promise.all([loadImg('assets/no-excuses-mark.png'), loadImg('assets/no-excuses-words.png')]);
const texLoad = (src, srgb) => new Promise((res) => new THREE.TextureLoader().load(src, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; res(t); }, undefined, () => res(null)));
// scanned grass (Poly Haven, CC0): its light and shade, its bumps, its shine; the colour stays a picker
const GRASS = Promise.all([texLoad(pack('assets/tex/sparse_grass_detail.jpg'), true), texLoad(pack('assets/tex/sparse_grass_nor_gl.jpg')), texLoad(pack('assets/tex/sparse_grass_rough.jpg'))]);

// The liquid from the cxg Confirmo hero (confirmo-art/field.js, its Live look): a warped noise field drawn as square cells
// in 12 tone steps, here frozen (the paint view is a still) and in the windscreen's own green, darker and lighter.
const LP = new Uint8Array(512); { const a = []; for (let i = 0; i < 256; i++) a[i] = i; let s = 7; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } for (let i = 0; i < 512; i++) LP[i] = a[i & 255]; }
const lh = (i, j) => LP[(LP[i & 255] + j) & 255] / 255;
function n2(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = lh(i, j), b = lh(i + 1, j), c = lh(i, j + 1), d = lh(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
const fbm = (x, y) => n2(x, y) * 0.57 + n2(x * 2.03 + 5.2, y * 2.03 + 1.3) * 0.29 + n2(x * 4.01 + 9.7, y * 4.01 + 3.1) * 0.14;
function liquid(g, W, H, ppm, c, x0) {
  const cell = c.liquidCell, px = cell * ppm, cols = Math.ceil(W / px), rows = Math.ceil(H / px), s = c.liquidScale, w = 96 / 50, lev = 12; // cxg Live: warp 96, 12 levels; one noise unit = liquidScale metres
  const hx = c.screenCol.replace('#', ''), base = [0, 2, 4].map((i) => parseInt(hx.slice(i, i + 2), 16));
  const k = c.liquid, dark = base.map((v) => v * (1 - 0.3 * k)), light = base.map((v) => v + (255 - v) * 0.25 * k); // darker and lighter greens round the screen's own
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const X = (x0 + i * cell) / s, Y = j * cell / s + 3.3, qx = fbm(X, Y), qy = fbm(X + 4.1, Y + 2.7);
    const f = fbm(X + w * 2 * qx, Y + w * 1.4 * qy), v = Math.min(1, Math.max(0, (f - 0.28) / 0.44)), q = Math.floor(v * (lev - 1) + 0.5) / (lev - 1);
    g.fillStyle = `rgb(${dark.map((d, n) => Math.round(d + (light[n] - d) * q)).join(',')})`; g.fillRect(Math.floor(i * px), Math.floor(j * px), Math.ceil(px), Math.ceil(px));
  }
}
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// chain link: a diamond of wire per tile, as alpha
function chainTex() {
  const n = 128, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(n, n); g.moveTo(n, 0); g.lineTo(0, n); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
// clumps of leaves, as a normal map, so crowns read as foliage, not facets
function leafNormal() {
  const n = 512, h = new Float32Array(n * n), r = rng(11);
  for (let k = 0; k < 2600; k++) { const cx = r() * n, cy = r() * n, rad = 3 + r() * 9, a = r() * 3.14, e = 0.45 + r() * 0.3;
    for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { const u = (x * Math.cos(a) + y * Math.sin(a)) / rad, v = (-x * Math.sin(a) + y * Math.cos(a)) / (rad * e), d = u * u + v * v; if (d < 1) { const i = ((Math.round(cy + y) + n) % n) * n + (Math.round(cx + x) + n) % n; h[i] = Math.max(h[i], (1 - d) * (0.5 + r() * 0.5)); } } }
  const cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (h[y * n + (x + 1) % n] - h[y * n + (x - 1 + n) % n]) * 2, dy = (h[((y + 1) % n) * n + x] - h[((y - 1 + n) % n) * n + x]) * 2;
    const l = Math.hypot(dx, dy, 1), o = (y * n + x) * 4; img.data[o] = (-dx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t;
}
function grassTex() {
  const n = 512, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const g = cv.getContext('2d'), img = g.createImageData(n, n), r = rng(7);
  for (let i = 0; i < n * n; i++) { const v = 200 + r() * 55, o = i * 4; img.data[o] = v; img.data[o + 1] = v; img.data[o + 2] = v; img.data[o + 3] = 255; }
  g.putImageData(img, 0, 0);
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,230' : '120,120,100'},${0.05 + r() * 0.08})`; g.beginPath(); g.arc(r() * n, r() * n, 4 + r() * 26, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// a lumpy crown blob
function blobGeo(seed) {
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, r = rng(seed), f = [r() * 6, r() * 6, r() * 6];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = 1 + 0.16 * Math.sin(3.1 * x + f[0]) * Math.sin(2.7 * y + f[1]) + 0.1 * Math.sin(5.3 * z + f[2]) * Math.sin(4.1 * x) + 0.06 * Math.sin(9 * y + 11 * z);
    p.setXYZ(i, x * d, y * d * 0.85, z * d);
  }
  g.computeVertexNormals(); return g;
}

// v2: a windscreen is cloth tied to the fence through eyelets along its hems (every 45 cm here): the hem hangs a little
// between two ties, and the cloth bellies toward the court between two fence posts, each bay by its own amount
function screenGeo(L, H, sag, bays, seed, sgn) {
  if (!(sag > 0)) return new THREE.PlaneGeometry(L, H);
  const nx = Math.max(8, Math.round(L / 0.15)), ny = 8, g = new THREE.PlaneGeometry(L, H, nx, ny), p = g.attributes.position, tie = 0.45, r = rng(seed | 0), amp = [];
  for (let i = 0; i <= bays; i++) amp.push(0.012 + 0.03 * r());
  const ss = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  for (let i = 0; i < p.count; i++) {
    const x = Math.min(L, Math.max(0, p.getX(i) + L / 2)), v = Math.min(1, Math.max(0, p.getY(i) / H + 0.5)), f = x / tie % 1, mid = 4 * f * (1 - f); // mid: 0 at a tie, 1 halfway to the next
    const bay = Math.min(bays - 1, Math.floor(x / L * bays)), u = x / L * bays - bay;
    const d = amp[bay] * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.8) * Math.pow(Math.max(0, Math.sin(Math.PI * v)), 0.7) + 0.006 * mid * Math.pow(Math.abs(2 * v - 1), 3) + 0.003 * Math.sin(x * 9.1 + seed) * Math.sin(v * 7);
    p.setZ(i, sgn * sag * d);
    p.setY(i, p.getY(i) + sag * mid * (0.012 * (1 - ss(0, 0.25, v)) - 0.02 * ss(0.75, 1, v)));
  }
  g.computeVertexNormals(); return g;
}
export class Club {
  constructor(scene, ground) {
    this.scene = scene; this.ground = ground; this.group = new THREE.Group(); scene.add(this.group);
    this.chain = chainTex(); this.grass = grassTex();
    this.fenceMat = new THREE.MeshStandardMaterial({ alphaMap: this.chain, alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 });
    this.postMat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.5 });
    this.leafMat = new THREE.MeshStandardMaterial({ roughness: 0.95, normalMap: leafNormal(), normalScale: new THREE.Vector2(1.6, 1.6) });
    this.barkMat = new THREE.MeshStandardMaterial({ color: '#4a3b2e', roughness: 1 });
    this.blobs = [blobGeo(1), blobGeo(2), blobGeo(3)];
    this.photo = new Trees();
  }
  light(sun, skyCol, skyI) { this.photo.light(sun, skyCol, skyI, new THREE.Color(this.grassCol || '#6f9645')); }
  async build(c, RW, RL) {
    const [[mark, words], [gd, gn, gr]] = await Promise.all([IMG, GRASS, this.photo.ready, FONT]);
    this.group.clear(); this.grassCol = c.grass;
    // grass beyond the fence: one scan tile per 2.5 m
    const gm = this.ground.material, rep = 600 / 2.5;
    for (const t of [gd, gn, gr]) if (t) t.repeat.set(rep, rep);
    Object.assign(gm, { map: gd || this.grass, normalMap: gn, roughnessMap: gr, roughness: 1 }); gm.normalScale.setScalar(1); gm.color.set(c.grass); gm.needsUpdate = true;
    if (c.fence) this.fence(c, RW, RL, mark, words);
    this.trees(c, RW, RL);
  }
  fence(c, RW, RL, mark, words) {
    const H = c.fenceH, sides = [ // [x0, z0, x1, z1, which]
      [-RW, -RL, RW, -RL, 'far'], [RW, RL, -RW, RL, 'near'], [-RW, RL, -RW, -RL, 'side'], [RW, -RL, RW, RL, 'side']];
    this.fenceMat.color.set(c.fenceCol); this.postMat.color.set(c.fenceCol);
    const postGeo = new THREE.CylinderGeometry(0.035, 0.035, H, 10), posts = [];
    for (const [x0, z0, x1, z1, which] of sides) {
      const L = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      // chain link
      const g = new THREE.PlaneGeometry(L, H - 0.05); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 0.06, uv.getY(i) * (H - 0.05) / 0.06);
      const m = new THREE.Mesh(g, this.fenceMat); m.position.set(cx, H / 2, cz); m.rotation.y = -ang; m.castShadow = true; this.group.add(m);
      // top rail
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, L, 8), this.postMat);
      rail.position.set(cx, H, cz); rail.rotation.set(0, -ang, Math.PI / 2); rail.castShadow = true; this.group.add(rail);
      const n = Math.max(1, Math.round(L / 3));
      for (let k = 0; k <= n; k++) posts.push([x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n]);
      // windscreen, just inside the fence, facing the court
      if (c.screenH > 0) {
        const sh = Math.min(c.screenH, H), tex = this.screenTex(c, L, sh, which, mark, words);
        const inward = new THREE.Vector3(-cx, 0, -cz).normalize().multiplyScalar(0.04);
        const s = new THREE.Mesh(NEW ? clothGeo(L, sh, n, sides.findIndex((q) => q[0] === x0 && q[1] === z0), Math.sign(-Math.sin(ang) * inward.x + Math.cos(ang) * inward.z) || 1) : screenGeo(L, sh, c.sag ?? 0, n, L * 3.7, Math.sign(-Math.sin(ang) * inward.x + Math.cos(ang) * inward.z) || 1), new THREE.MeshStandardMaterial({ map: tex, roughness: 1, side: THREE.DoubleSide }));
        // v2: nothing stands between a windscreen and the court, so it gets all the light the court throws back, not the share the players get
        s.material.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
          #if NUM_HEMI_LIGHTS > 0
            irradiance += getHemisphereLightIrradiance(hemisphereLights[0], normal) * ${(1 / 0.35 - 1).toFixed(3)};
          #endif`); };
        if (NEW) clothLook(s.material);
        s.position.set(cx + inward.x, sh / 2 + 0.02, cz + inward.z); s.rotation.y = -ang; s.castShadow = true; s.receiveShadow = true; this.group.add(s);
      }
    }
    const pm = new THREE.InstancedMesh(postGeo, this.postMat, posts.length), M = new THREE.Matrix4();
    posts.forEach(([x, z], i) => pm.setMatrixAt(i, M.makeTranslation(x, H / 2, z)));
    pm.castShadow = true; this.group.add(pm);
  }
  screenTex(c, L, H, which, mark, words) {
    const ppm = Math.min(160, 4096 / L), cv = document.createElement('canvas'); cv.width = Math.round(L * ppm); cv.height = Math.round(H * ppm);
    const g = cv.getContext('2d'), W = cv.width, h = cv.height, r = rng(L * 100 | 0);
    g.fillStyle = c.screenCol; g.fillRect(0, 0, W, h);
    if (c.liquid > 0) liquid(g, W, h, ppm, c, L * 7.3 + (which === 'far' ? 0 : which === 'near' ? 40 : 90)); // the cxg liquid, in the screen's greens
    for (let k = 0; k < W * h / 60; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},0.04)`; g.fillRect(r() * W, r() * h, 2, 2); } // weave
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 0, W, ppm * 0.05); g.fillRect(0, h - ppm * 0.05, W, ppm * 0.05); // hems
    if (c.logo) { // the name, big and quiet: a touch lighter than the screen, at low strength, so the liquid runs through it
      const hx = c.screenCol.replace('#', ''), pale = [0, 2, 4].map((n) => { const v = parseInt(hx.slice(n, n + 2), 16); return Math.round(v + (255 - v) * 0.35); });
      g.globalAlpha = which === 'far' ? c.nameWashBack : c.nameWash; nameLockup(g, W / 2, h / 2, h * c.nameSize, `rgb(${pale.join(',')})`); g.globalAlpha = 1;
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
  }
  trees(c, RW, RL) {
    if (NEW) { const g = new THREE.Group(); this.group.add(g); surroundings(g); this.group.traverse((o) => { o.castShadow = false; }); } // the shade they throw on the court is baked
    if (!c.trees) return;
    // Like Caparica: umbrella (stone) pines, wide flat crowns on tall bare trunks, among rounder trees.
    let nt = 0; const r = rng(42), n = NEW ? 0 : c.trees, photo = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Pv = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    const per = 6, crowns = this.blobs.map((g) => new THREE.InstancedMesh(g, this.leafMat, n * per)), counts = [0, 0, 0];
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.6, 1, 1, 8), this.barkMat, n);
    const base = new THREE.Color(c.leaves), pineCol = new THREE.Color(c.pines);
    const put = (v, p, q, sc, cc) => { crowns[v].setMatrixAt(counts[v], M.compose(p, q, sc)); crowns[v].setColorAt(counts[v], cc); counts[v]++; };
    for (let i = 0; i < n; i++) {
      const far = i > n * 0.6, d = far ? c.treeFar + r() * c.treeFar : c.treeNear + r() * (c.treeFar - c.treeNear);
      const a = r() * Math.PI * 2, ex = RW + d, ez = RL + d, k = 1 / Math.max(Math.abs(Math.cos(a)) / ex, Math.abs(Math.sin(a)) / ez);
      const x = Math.cos(a) * k, z = Math.sin(a) * k, pine = r() < c.pineShare;
      if (!pine && c.real) { // a scanned tree
        const row = r() < 0.55 ? 0 : 1, kd = KINDS[row], h = (far ? 9 : 7) + r() * 7;
        photo.push({ x, z, size: kd.frame * h / kd.height, yaw: r() * 6.283, row, tint: new THREE.Color().setHSL(0, 0, 1).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.12) });
        continue;
      }
      const h = pine ? 10 + r() * 5 : (far ? 8 : 6) + r() * 5, tr = pine ? 0.22 + r() * 0.12 : 0.12 + r() * 0.1;
      const tH = pine ? h * 0.72 : h * 0.4;
      trunk.setMatrixAt(nt++, M.compose(Pv.set(x, tH / 2, z), Q.setFromAxisAngle(S.set(r() - 0.5, 0, r() - 0.5).normalize(), pine ? 0.08 * r() : 0), S.set(tr, tH, tr)));
      if (pine) { // a wide, flat parasol
        const w = h * (0.32 + r() * 0.12);
        for (let b = 0; b < per; b++) {
          const ang = b / per * 6.28 + r(), rr = b === 0 ? 0 : w * (0.35 + r() * 0.35);
          Pv.set(x + Math.cos(ang) * rr, h * (0.8 + r() * 0.08), z + Math.sin(ang) * rr);
          col.copy(pineCol).offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, (r() - 0.5) * 0.08);
          const cr = w * (0.45 + r() * 0.25);
          put((i + b) % 3, Pv, Q.setFromAxisAngle(up, r() * 6.3), S.set(cr, cr * 0.38, cr), col);
        }
      } else { // a round crown
        for (let b = 0; b < 4; b++) {
          const cr = h * (0.22 + r() * 0.14);
          Pv.set(x + (r() - 0.5) * h * 0.35, h * (0.55 + r() * 0.3), z + (r() - 0.5) * h * 0.35);
          col.copy(base).offsetHSL((r() - 0.5) * 0.05, (r() - 0.5) * 0.15, (r() - 0.5) * 0.12);
          put((i + b) % 3, Pv, Q.setFromAxisAngle(up, r() * 6.3), S.set(cr, cr, cr), col);
        }
      }
    }
    crowns.forEach((m) => { m.count = counts[m === crowns[0] ? 0 : m === crowns[1] ? 1 : 2]; m.castShadow = true; m.receiveShadow = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; this.group.add(m); });
    trunk.count = nt; trunk.castShadow = true; this.group.add(trunk);
    if (photo.length) {
      // a far treeline all round, so the horizon is trees, not sky
      for (let i = 0; i < c.treeline; i++) {
        const a = r() * Math.PI * 2, d = c.treeFar * 2 + r() * 60, ex = RW + d, ez = RL + d, k = 1 / Math.max(Math.abs(Math.cos(a)) / ex, Math.abs(Math.sin(a)) / ez);
        const row = r() < 0.5 ? 0 : 1, kd = KINDS[row], h = 10 + r() * 8;
        photo.push({ x: Math.cos(a) * k, z: Math.sin(a) * k, size: kd.frame * h / kd.height, yaw: r() * 6.283, row, tint: new THREE.Color(1, 1, 1).multiplyScalar(0.85 + r() * 0.2) });
      }
      this.group.add(this.photo.mesh(photo));
    }
    // light poles along the sides, like the club's
    if (c.poles) {
      const pg = new THREE.CylinderGeometry(0.07, 0.11, c.poleH, 10), hg = new THREE.BoxGeometry(0.5, 0.25, 0.9);
      for (const sx of [-1, 1]) for (const zz of [-RL * 0.55, 0, RL * 0.55]) {
        const px = sx * (RW + 1.2), pole = new THREE.Mesh(pg, this.postMat); pole.position.set(px, c.poleH / 2, zz); pole.castShadow = !NEW;
        const head = new THREE.Mesh(hg, this.postMat); head.position.set(px - sx * 0.3, c.poleH, zz); head.castShadow = !NEW;
        this.group.add(pole, head);
      }
    }
  }
}
