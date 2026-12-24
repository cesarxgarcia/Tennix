// The film's player in the catalog: the far player as Unreal draws him (body, face, shirt and shorts on one skeleton), in his run,
// with his racket and the ball, so the turn and lean of his torso and head can be set by hand.
// His files (mh/player.glb, mh/run.bin, mh/run.json) are on this Mac only: they are not in the public repo.
// run.bin: for each of the loop's 267 frames and each bone, how the bone has moved from the bind pose (place, then turn), in the page's metres.
// The sliders: one pose for the whole run. The hips turn the whole body as one piece, legs too, about the point between the hip joints (lean forward: about the line through both hips). The torso's angles are shared out evenly over the five spine bones, the head's over the two
// neck bones and the head. Turn is about straight up; the two leans are about his own chest (forward, and to his left), read from his hips.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { R } from '../ball.js';

const D2R = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), el = (t, p = {}) => Object.assign(document.createElement(t), p);
const ROWS = { hips: [['turn', 'Turn to his left'], ['lean', 'Lean forward'], ['side', 'Lean to his left']], torso: [['turn', 'Turn to his left'], ['lean', 'Lean forward'], ['side', 'Lean to his left']], head: [['turn', 'Turn to his left'], ['lean', 'Nod down'], ['side', 'Tilt to his left']] };
const CHAIN = { hips: ['pelvis'], torso: ['spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05'], head: ['neck_01', 'neck_02', 'head'] };
const zero = () => ({ v: 1, f: 120, hips: { turn: 0, lean: 0, side: 0 }, torso: { turn: 0, lean: 0, side: 0 }, head: { turn: 0, lean: 0, side: 0 } });

export async function makeFilm({ scene, frame, st, racket, changed }) {
  const alt = new URLSearchParams(location.search).get('mh'), url = (n) => new URL('../../mh/' + (alt && n !== 'player.glb' ? alt.replace(/[^a-z0-9]/gi, '') + '/' : '') + n, import.meta.url).href; // ?mh=name: another run's files, from mh/name/
  const [gltf, J, buf] = await Promise.all([new GLTFLoader().loadAsync(url('player.glb')), fetch(url('run.json'), { cache: 'no-store' }).then((r) => r.json()), fetch(url('run.bin'), { cache: 'no-store' }).then((r) => r.arrayBuffer())]);
  const g = gltf.scene, run = new Float32Array(buf), NB = J.names.length, B = {}; scene.add(g); g.visible = false;
  const HIDE = /saliva|eyeshell|eyelashes|eyeEdge|cartilage|LOD/, KIT = { outfit_short: '#1f2b45', outfit_shirt: '#efefea' }; // the far player's kit: navy shirt, white shorts (the file's two names are the wrong way round)
  g.traverse((o) => { if (o.isBone) B[o.name] = o;
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      for (const m of [].concat(o.material)) { if (HIDE.test(m.name)) m.visible = false; if (KIT[m.name]) { m.color.set(KIT[m.name]); m.roughness = 0.85; } m.metalness = 0; } } });
  g.updateMatrixWorld(true);
  const bones = J.names.map((n) => B[n] || null), rest = bones.map((b) => (b ? b.matrixWorld.clone() : null)), ix = Object.fromEntries(J.names.map((n, i) => [n, i]));
  const kids = (n) => { const out = []; if (B[n]) B[n].traverse((o) => { if (o.isBone && ix[o.name] != null) out.push(ix[o.name]); }); return out; }; // the bone and everything it carries
  const CARRY = {}; for (const c of [...CHAIN.torso, ...CHAIN.head]) CARRY[c] = kids(c);
  CARRY.pelvis = kids('pelvis'); // the hips carry the whole body, legs and all, round the point between the two hip joints
  const W = bones.map(() => new THREE.Matrix4()), m = new THREE.Matrix4(), m2 = new THREE.Matrix4(), p = V(), q = new THREE.Quaternion(), one = V(1, 1, 1), UP = V(0, 1, 0);
  // the ball, and a thin line from between his eyes to it: where he should be looking
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), new THREE.MeshStandardMaterial({ color: '#d9ef3b', roughness: 0.9 })); ball.castShadow = true; ball.visible = false; scene.add(ball);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V()]), new THREE.LineBasicMaterial({ color: '#e9f25a', transparent: true, opacity: 0.6 })); line.frustumCulled = false; line.visible = false; scene.add(line);
  if (!st.film || st.film.v !== 1) st.film = zero();
  st.film.hips = st.film.hips || { turn: 0, lean: 0, side: 0 };
  const S = st.film, hand0 = new THREE.Matrix4(), rk = new THREE.Matrix4(), centre = V(0, 0.95, 0);

  function pose() {
    const f = Math.max(0, Math.min(J.n - 1, Math.round(S.f))), o = f * NB * 7;
    for (let i = 0; i < NB; i++) { if (!bones[i]) continue; const k = o + i * 7; m.compose(p.set(run[k], run[k + 1], run[k + 2]), q.set(run[k + 3], run[k + 4], run[k + 5], run[k + 6]), one); W[i].multiplyMatrices(m, rest[i]); }
    hand0.copy(W[ix.hand_r]);
    // his own chest's directions, from the hips (they are not turned by the sliders)
    const k = o + ix.pelvis * 7, fwd = V(0, 0, 1).applyQuaternion(q.set(run[k + 3], run[k + 4], run[k + 5], run[k + 6])); fwd.y = 0; fwd.normalize();
    const leanAx = V().crossVectors(UP, fwd).normalize(), sideAx = fwd.clone().negate();
    for (const part of ['hips', 'torso', 'head']) { const a = S[part], n = CHAIN[part].length;
      if (!a.turn && !a.lean && !a.side) continue;
      const r = new THREE.Quaternion().setFromAxisAngle(UP, a.turn / n * D2R).multiply(new THREE.Quaternion().setFromAxisAngle(leanAx, a.lean / n * D2R)).multiply(new THREE.Quaternion().setFromAxisAngle(sideAx, a.side / n * D2R));
      for (const c of CHAIN[part]) { const piv = part === 'hips' ? p.setFromMatrixPosition(W[ix.thigh_l]).add(V().setFromMatrixPosition(W[ix.thigh_r])).multiplyScalar(0.5) : p.setFromMatrixPosition(W[ix[c]]); /* the hips turn about the point between the two hip joints */ m.makeRotationFromQuaternion(r).setPosition(piv.clone().sub(piv.clone().applyQuaternion(r))); for (const i of CARRY[c]) W[i].premultiply(m); } }
    for (let i = 0; i < NB; i++) { const b = bones[i]; if (!b) continue; const par = b.parent, pw = par.isBone && ix[par.name] != null ? W[ix[par.name]] : par.matrixWorld;
      m.copy(pw).invert().multiply(W[i]).decompose(b.position, b.quaternion, b.scale); }
    g.updateMatrixWorld(true);
    // his racket: where the film has it, carried along by the hand
    const r = J.racket[f]; rk.compose(p.set(r[0], r[1], r[2]), q.set(r[3], r[4], r[5], r[6]), one); m.copy(hand0).invert(); m2.multiplyMatrices(W[ix.hand_r], m).multiply(rk);
    racket.scale.setScalar(1); m2.decompose(racket.position, racket.quaternion, p); racket.scale.setScalar(1); racket.updateMatrixWorld(true);
    ball.position.fromArray(J.ball[f]); const eyes = V().setFromMatrixPosition(W[ix.head]).add(V(0, 0.09, 0)); line.geometry.setFromPoints([eyes, ball.position.clone()]);
    centre.fromArray(J.pelvis[f]);
  }

  // the panel: the moment of the run, then the two sets of three
  const hp = el('div'), ins = {};
  hp.style.cssText = 'position:absolute;top:10px;right:10px;width:300px;z-index:6;padding:8px 10px;background:rgba(21,23,26,.84);color:#fff;font:12px/1.2 system-ui,sans-serif;border-radius:6px;display:none';
  const top = el('div'); top.style.cssText = 'display:flex;gap:6px;margin-bottom:6px';
  const reset = el('button', { textContent: 'Start again', title: 'Every angle back to 0: the run as the film has it' }), copy = el('button', { textContent: 'Copy pose', title: 'Every value here, as text' });
  top.append(reset, copy); hp.appendChild(top);
  const row = (id, label, min, max, unit, get, set) => { const r = el('label'), inp = el('input', { type: 'range', min, max, step: 1 }), out = el('span');
    r.style.cssText = 'display:grid;grid-template-columns:118px 1fr 50px;gap:6px;align-items:center;height:20px'; out.style.cssText = 'font-family:ui-monospace,Menlo,monospace;text-align:right'; inp.style.width = '100%';
    inp.addEventListener('input', () => { set(+inp.value); out.textContent = inp.value + unit; changed(); }); r.append(el('span', { textContent: label }), inp, out); hp.appendChild(r); ins[id] = [inp, out, unit, get]; };
  const head = (t) => { const h = el('div', { textContent: t }); h.style.cssText = 'margin:9px 0 3px;font-weight:600'; hp.appendChild(h); };
  head('Moment of the run'); row('f', 'Frame', 0, J.n - 1, '', () => S.f, (v) => { S.f = v; });
  for (const part of ['hips', 'torso', 'head']) { head(part === 'hips' ? 'Hips: the whole body, legs too, about his hips' : part === 'torso' ? 'Torso' : 'Head'); for (const [k, label] of ROWS[part]) row(part + '.' + k, label, -70, 70, '°', () => S[part][k], (v) => { S[part][k] = v; }); }
  const fill = () => { for (const [inp, out, unit, get] of Object.values(ins)) { inp.value = get(); out.textContent = get() + unit; } };
  reset.addEventListener('click', () => { const f = S.f; Object.assign(S, zero(), { f }); fill(); changed(); });
  copy.addEventListener('click', () => { const t = JSON.stringify({ v: 1, frame: S.f, hips: S.hips, torso: S.torso, head: S.head }); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { copy.textContent = 'Copied'; }, () => { window.prompt('The pose', t); }); setTimeout(() => { copy.textContent = 'Copy pose'; }, 1200); });
  frame.appendChild(hp); fill();
  return { pose, panel: hp, centre: () => centre, show(on) { g.visible = on; ball.visible = on; line.visible = on; }, g, B, J };
}
