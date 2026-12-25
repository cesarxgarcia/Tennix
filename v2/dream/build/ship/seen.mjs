// Which triangles of the dream world the loop's camera ever shows, and which ones shape the shade the sun's map holds.
// The loop never changes, so this is a fixed set: everything else can be left out of what the landing downloads (cull.py).
//   node seen.mjs <out.json> [STEP=1/120 s] [W=7680] [OFF=0]     (env: URL, PORT, STEP, W, OFF)
// How: the landing is opened as it is, and at every STEP of its playhead the world's solid meshes are drawn again from the loop's own camera into a
// picture where each triangle has its own colour; every colour that lands on a pixel is a triangle on show. Nothing of the loop is in that picture, so
// nothing of the loop hides anything (players and ball move: what they hide at one moment they show at another). See-through and cut-out meshes
// (water, chain fence, olive leaves) are not drawn, so they hide nothing either, and cull.py keeps them whole.
// The shade: meshes that cast are drawn once more from the sun's own shadow camera, at the map's own size and at twice it; the nearest triangles there
// are the ones the shadow map is made of.
import { open, sleep } from '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools/cdp.mjs';
import { writeFileSync } from 'node:fs';
const E = process.env, OUT = process.argv[2], STEP = +(E.STEP || 1 / 120), W = +(E.W || 7680), OFF = +(E.OFF || 0);
const inPage = `(async () => { const T = await import('three'), P = window.__paint, L = parent.__landing, R = P.renderer;
  const man = await (await fetch('/v2/dream/' + (new URLSearchParams(location.search).get('dream') || 'manifest_r5.json'))).json(), fileOf = {}, castOf = {}; for (const a of man.assets) { fileOf[a.id] = a.file; castOf[a.id] = !!a.cast; }
  const keys = {}, idScene = new T.Scene(), sunScene = new T.Scene(); let next = 1; const skipped = [];
  const BIAS = { value: 0 }, mk = (two) => new T.ShaderMaterial({ side: two ? T.DoubleSide : T.FrontSide, blending: T.NoBlending, uniforms: { uBias: BIAS },
    vertexShader: 'attribute vec3 tid; uniform float uBias; flat varying vec3 vT; void main() { vT = tid; vec4 p = vec4(position, 1.0);\\n#ifdef USE_INSTANCING\\n p = instanceMatrix * p;\\n#endif\\n gl_Position = projectionMatrix * modelViewMatrix * p; gl_Position.z -= uBias * gl_Position.w; }',
    fragmentShader: 'flat varying vec3 vT; void main() { gl_FragColor = vec4(vT, 1.0); }' });
  const m1 = mk(false), m2 = mk(true), geos = {};
  P.scene.traverse((h) => { const id = h.name && h.name.startsWith('dream:') ? h.name.slice(6) : null; if (!id || !fileOf[id]) return;
    h.children.forEach((o, k) => { if (!o.isMesh) return; const key = fileOf[id] + '#' + k, mat = o.material, solid = !mat.transparent && !(mat.alphaTest > 0) && mat.depthWrite !== false;
      const tris = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      if (!keys[key]) { keys[key] = { base: next, tris, solid, two: mat.side === T.DoubleSide, cast: false, uses: 0 }; next += tris; }
      const K = keys[key]; K.uses++; if (o.castShadow) K.cast = true; if (K.tris !== tris) throw new Error('two shapes under ' + key);
      if (!solid) { skipped.push(key); return; }
      if (!geos[key]) { const g = new T.BufferGeometry(), src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; g.setAttribute('position', src.attributes.position);
        const c = new Uint8Array(tris * 9); for (let t = 0; t < tris; t++) { const v = K.base + t; for (let j = 0; j < 3; j++) { c[t * 9 + j * 3] = v & 255; c[t * 9 + j * 3 + 1] = (v >> 8) & 255; c[t * 9 + j * 3 + 2] = (v >> 16) & 255; } }
        g.setAttribute('tid', new T.BufferAttribute(c, 3, true)); geos[key] = g; }
      const make = () => { let n; if (o.isInstancedMesh) { n = new T.InstancedMesh(geos[key], K.two ? m2 : m1, o.count); n.instanceMatrix = o.instanceMatrix; } else n = new T.Mesh(geos[key], K.two ? m2 : m1);
        o.updateWorldMatrix(true, false); n.matrixAutoUpdate = false; n.matrix.copy(o.matrixWorld); n.frustumCulled = false; return n; };
      idScene.add(make()); if (o.castShadow) { const s = make(); s.material = m2; sunScene.add(s); } }); });
  const seen = new Uint8Array(next), sun = new Uint8Array(next), pixels = new Uint32Array(next) /* how many pixels each triangle took, over all moments */, frames = new Uint32Array(next) /* at how many moments it was on show */, stamp = new Int32Array(next).fill(-1); let n = 0, cover = 0, pic = null;
  const pass = (scene, cam, w, h, into) => { const rt = pass.rt && pass.rt.width === w && pass.rt.height === h ? pass.rt : (pass.rt && pass.rt.dispose(), pass.rt = new T.WebGLRenderTarget(w, h, { depthBuffer: true, generateMipmaps: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter, colorSpace: T.NoColorSpace }));
    if (!pass.buf || pass.buf.length !== w * h * 4) { pass.buf = new Uint8Array(w * h * 4); pass.u32 = new Uint32Array(pass.buf.buffer); }
    const keep = { rt: R.getRenderTarget(), col: R.getClearColor(new T.Color()), a: R.getClearAlpha(), auto: R.autoClear, sh: R.shadowMap.autoUpdate, tm: R.toneMapping }; R.shadowMap.autoUpdate = false; R.toneMapping = T.NoToneMapping;
    R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.autoClear = true; R.clear();
    BIAS.value = 0; m1.wireframe = m2.wireframe = false; R.render(scene, cam);   // the faces, exactly where they are
    // then every triangle's outline over them (WIRE=0 leaves this out): a sliver thinner than a pixel falls between the pixel centres as a face, but not as a line.
    // The lines come a hair nearer (2e-6 of the depth range) so a triangle's own face does not hide its outline; that also lets in what lies a hair behind.
    if (${E.WIRE === '0' ? 'false' : 'true'}) { R.autoClear = false; BIAS.value = 2e-6; m1.wireframe = m2.wireframe = true; R.render(scene, cam); m1.wireframe = m2.wireframe = false; BIAS.value = 0; }
    R.readRenderTargetPixels(rt, 0, 0, w, h, pass.buf);
    R.setRenderTarget(keep.rt); R.setClearColor(keep.col, keep.a); R.autoClear = keep.auto; R.shadowMap.autoUpdate = keep.sh; R.toneMapping = keep.tm;
    const u = pass.u32, px = into === seen ? pixels : null; let last = 0, hit = 0; for (let i = 0; i < u.length; i++) { const v = u[i] & 0xFFFFFF; if (v !== last) { last = v; if (v) { into[v] = 1; if (px && stamp[v] !== n) { stamp[v] = n; frames[v]++; } } } if (v) { hit++; if (px) px[v]++; } } return hit; };
  const raf = (w) => new Promise((r) => w.requestAnimationFrame(r)), W = ${W}, H = Math.round(W * 9 / 16), total = L.total, step = ${STEP}, cams = [], PIC = ${E.PIC ?? 'null'};
  window.__seenAt = 0;
  for (let t = ${OFF}; t <= total + 1e-6; t += step) { L.seek(Math.min(t, total)); await raf(parent); for (let q = 0; q < ${+(E.WAIT || 2)}; q++) await raf(window);
    P.cam.updateMatrixWorld(true); cover += pass(idScene, P.cam, W, H, seen); n++; window.__seenAt = t;
    if (PIC != null && pic == null && t >= PIC) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H), u = pass.u32;
      for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const v = u[(H - 1 - y) * W + xx] & 0xFFFFFF, o = (y * W + xx) * 4; im.data[o] = v ? 60 + (v * 97) % 196 : 12; im.data[o + 1] = v ? 60 + (v * 57) % 196 : 12; im.data[o + 2] = v ? 60 + (v * 17) % 196 : 16; im.data[o + 3] = 255; } x.putImageData(im, 0, 0); pic = cv.toDataURL('image/jpeg', 0.85); }
    if (n % 100 === 1) cams.push([+t.toFixed(3), P.cam.fov, P.cam.aspect, ...P.cam.position.toArray().map((v) => +v.toFixed(2))]); }
  // the shade
  const sc = P.sun && P.sun.shadow, sunInfo = sc ? { map: [sc.mapSize.x, sc.mapSize.y], cast: P.sun.castShadow, cam: [sc.camera.left, sc.camera.right, sc.camera.top, sc.camera.bottom, sc.camera.near, sc.camera.far], auto: R.shadowMap.autoUpdate, on: R.shadowMap.enabled } : null, sunCams = [];
  if (sc && sunScene.children.length) { const snap = () => sc.camera.matrixWorld.elements.map((v) => +v.toFixed(4)).join(',') + '|' + sc.camera.projectionMatrix.elements.map((v) => +v.toFixed(5)).join(',');
    for (let t = 0; t <= total + 1e-6; t += 0.25) { L.seek(Math.min(t, total)); await raf(parent); for (let q = 0; q < ${+(E.WAIT || 2)}; q++) await raf(window); sc.camera.updateMatrixWorld(true); const s = snap();
      if (!sunCams.includes(s)) { sunCams.push(s); for (const k of [1, 2]) pass(sunScene, sc.camera, sc.mapSize.x * k, sc.mapSize.y * k, sun); } } }
  const b64 = (a) => { let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); }, cnt = (a) => { let c = 0; for (let i = 1; i < a.length; i++) c += a[i]; return c; };
  return JSON.stringify({ keys, total: next - 1, samples: n, step, W, H, cover: cover / n / (W * H), seenCount: cnt(seen), sunCount: cnt(sun), sunInfo, sunCams: sunCams.length, cams, skipped: [...new Set(skipped)], pic, seen: b64(seen), sun: b64(sun), pixels: b64(new Uint8Array(pixels.buffer)), frames: b64(new Uint8Array(frames.buffer)) }); })()`;
const c = await open({ port: +(E.PORT || 9585), w: 1600, h: 900 });
try {
  await c.send('Page.navigate', { url: E.URL || 'http://localhost:4195/landing/dreamy.html?tune&world=full' }); await sleep(3000);
  console.log('landing', await c.ev(`(async()=>{for(let i=0;i<600;i++){const L=window.__landing,P=L&&L.paint&&L.paint();if(L&&L.clock&&P&&P.dream&&P.dream.state==='in'&&P.mhState==='in')break;await new Promise(r=>setTimeout(r,50));}
    const L=window.__landing,P=L&&L.paint&&L.paint();await new Promise(r=>setTimeout(r,1500));return JSON.stringify({total:L&&L.total,dream:P&&P.dream&&P.dream.state,mh:P&&P.mhState})})()`));
  const t0 = Date.now(), tick = setInterval(async () => { try { console.log('  at', await c.ev(`document.getElementById('court').contentWindow.__seenAt`), 's,', Math.round((Date.now() - t0) / 1000), 's in'); } catch {} }, 60000);
  const r = await c.ev(`(async () => await document.getElementById('court').contentWindow.eval(${JSON.stringify(inPage)}))()`); clearInterval(tick);
  if (typeof r !== 'string' || r.startsWith('ERR')) { console.log('FAILED', String(r).slice(0, 1500)); } else { writeFileSync(OUT, r); const j = JSON.parse(r); if (j.pic) writeFileSync(OUT.replace(/\.json$/, '') + '.pic.jpg', Buffer.from(j.pic.split(',')[1], 'base64')); delete j.pic; delete j.seen; delete j.sun; delete j.keys; delete j.pixels; delete j.frames; console.log(JSON.stringify(j)); }
  console.log('errors', c.errs.slice(0, 6), Math.round((Date.now() - t0) / 1000), 's');
} finally { c.close(); process.exit(0); }
