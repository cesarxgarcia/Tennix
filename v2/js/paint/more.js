// The loop's additions (his asks, 2026-12-25), worked out in one place so the wireframe page and the painted loop can share them:
// 1. Lead-in: the camera starts further back on its own first line, and the screen gets extra seconds before contact. There are no
//    player frames before the loop's first one, so nothing new is played: the loop's own first stretch (up to contact) plays slow
//    through the added time and comes up to speed at contact.
// 2. Beat: extra seconds between contact and the net. Scene time runs slower there (ball, camera and players together).
// 3. Two more strokes after the bounce: far contact, near bounce, near contact, far bounce. Each flight is solved like the first
//    (same spin, drag, launch speed, same slow motion).
// 4. The last ball runs on to the far fence, drops, and rolls back onto the court to rest.
// Nothing here draws. Times: s = the loop's own seconds on screen (as before), g = seconds on screen with the additions, t = loop time.
import * as THREE from 'three';
import { solve, R } from '../ball.js';
import { COURT } from '../state.js';

export const MORE_DEFAULTS = {
  back: 0,       // m the camera starts further back, on its first line
  t1: null,      // s on screen: the camera coming in from the back, until it starts to turn; null: as the loop has it
  t2: null,      // s on screen: the turn, up to the racket meeting the ball
  t3: null,      // s on screen: from the contact to where the slow-mo at the net begins
  fade: 0.5,     // s the dissolve from black takes, over the scene already moving
  strokes: true, // the two more strokes, the fence and the roll
  farC: null,    // far contact [x, y, z]; null: on the ball's own path after its bounce, 1.5 m behind the far baseline
  nearB: null,   // near bounce [x, z]; null: the first bounce mirrored
  nearC: null,   // near contact [x, y, z]; null: on that ball's own path after its bounce, 1.2 m behind the near baseline
  farB: null,    // far bounce [x, z], the winner
  dur2: null,    // s on screen the far-to-near flight takes, contact to bounce; null: as long as the loop's own first flight, contact to bounce
  dur3: null,    // and near to far
  net2: null,    // ball centre height over the net, far to near; null: as the first shot
  net3: null,    // and near to far
  fence: null,   // where it meets the far fence [x, y]; null: straight on, at the height its bounces give
  rest: null,    // where it stops [x, z]; null: 0.6 m inside the far baseline
  roll: 4,       // s on screen from the fence to rest
  ease: 2.4,     // how gently the roll comes to its stop: 2 is where it began (he found it a hair abrupt, 12-25); higher creeps longer into the stop
};
export const RW = COURT.W / 2 + 3.66, RL = COURT.half + 6.4; // the fence
const G = 9.81, V3 = THREE.Vector3, UP = new V3(0, 1, 0);
const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const H = 1 / 240;

// B: the loop as it is: { T (the wireframe tool: ballAt, setFrame, shotCam, S, sol, range), loopRate, S1() (the action's length, s),
// clockOf(t) -> s, slowStart() -> t where the slow-mo at the net begins }
export function makeMore(B) {
  let X = { ...MORE_DEFAULTS }, tab = new Float64Array(2), sTop = 0, gTop = 0, S0 = 0, Sn = 0, Sa = 0, St = 0, segs = [], tFirst = Infinity, tRest = 0, info = {};
  const backDir = new V3(), p0 = new V3();

  // ---- the two stretches of time: g <-> s ----
  // Three stretches of the loop's start, each given the seconds it takes on screen (his UI of 12-25, /landing/start.html):
  //   1  the camera coming in from the back, until it starts to turn      [0, St]
  //   2  the turn, up to the racket meeting the ball                      [St, S0]
  //   3  from the contact to where the slow-mo at the net begins          [S0, Sn]
  // null: as long as the loop has it. Each stretch plays at one even speed; the speeds meet over a few hundredths of a second.
  function turnStart() { // loop time at which the camera has turned 1 degree off the line it came in on
    const T = B.T, a = T.range()[0], v = new V3(), yaw = (t) => { T.setFrame(t); T.shotCam.getWorldDirection(v); return Math.atan2(v.x, -v.z); }, y0 = yaw(a);
    for (let i = 1; i <= 240; i++) { const t = a + (0 - a) * i / 240; let d = yaw(t) - y0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > Math.PI / 180) return t; }
    return a / 2;
  }
  function warp() {
    S0 = B.clockOf(0); Sn = B.clockOf(B.slowStart()); Sa = S0; St = Math.min(S0 - 0.02, Math.max(0.02, B.clockOf(turnStart())));
    const e2 = 0.15, cut = [0, St, S0, Sn], nat = [St, S0 - St, Sn - S0], want = [X.t1, X.t2, X.t3].map((v, i) => Math.max(nat[i], v == null ? nat[i] : +v || 0)); // never quicker than the loop
    const sum = (f, a, b) => { const n = Math.max(8, Math.ceil((b - a) / (H / 4))), d = (b - a) / n; let q = 0; for (let i = 0; i < n; i++) q += d / f(a + (i + 0.5) * d); return q; };
    const r = nat.map((v, i) => v / want[i]), eb = (i) => Math.min(0.02, nat[i - 1] / 3, nat[i] / 3); // r: each stretch's speed, 1 = the loop's
    const f = (s) => { if (s >= Sn) return r[2] + (1 - r[2]) * sm((s - Sn) / e2); // handed back to the loop's own speed inside the slow-mo
      const i = s < St ? 0 : s < S0 ? 1 : 2; let v = r[i];
      if (i > 0 && s - cut[i] < eb(i)) v = (r[i - 1] + r[i]) / 2 + (r[i] - r[i - 1]) / 2 * sm((s - cut[i]) / eb(i)) ; // easing out of the stretch before
      if (i < 2 && cut[i + 1] - s < eb(i + 1)) v = (r[i] + r[i + 1]) / 2 - (r[i + 1] - r[i]) / 2 * sm((cut[i + 1] - s) / eb(i + 1)); // and into the one after
      return v; };
    for (let it = 0; it < 14; it++) for (let i = 0; i < 3; i++) r[i] = Math.min(1, Math.max(1e-3, r[i] * sum(f, cut[i], cut[i + 1]) / want[i])); // so each stretch takes exactly its seconds, the easing included
    const N = Math.ceil((Sn + e2) / H) + 1; tab = new Float64Array(N + 1);
    for (let k = 0; k < N; k++) tab[k + 1] = tab[k] + sum(f, k * H, (k + 1) * H);
    sTop = N * H; gTop = tab[N];
    info.seg = { nat, speed: r.slice() }; info.leadSpeed = r[0]; info.contactSpeed = r[1]; info.beatSpeed = r[2];
  }
  const gOf = (s) => { if (s <= 0) return 0; if (s >= sTop) return gTop + s - sTop; const x = s / H, i = Math.floor(x); return tab[i] + (tab[i + 1] - tab[i]) * (x - i); };
  const sOf = (g) => { if (g <= 0) return 0; if (g >= gTop) return sTop + g - gTop; let lo = 0, hi = tab.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m] <= g) lo = m; else hi = m; } const d = tab[hi] - tab[lo]; return (lo + (d > 0 ? (g - tab[lo]) / d : 0)) * H; };
  const sOfT = (t) => { const b = B.T.range()[1]; return t <= b ? B.clockOf(t) : B.S1() + (t - b) / B.loopRate; }; // past the camera's last frame the scene's time runs on at the loop's speed

  // ---- the camera's first line, carried back ----
  function line() {
    const T = B.T, a = T.range()[0]; T.setFrame(a + 0.02); const p1 = T.shotCam.position.clone(); T.setFrame(a); p0.copy(T.shotCam.position);
    backDir.copy(p0).sub(p1); if (backDir.lengthSq() < 1e-10) backDir.set(0, 0, 1); backDir.normalize();
    let room = 30; // as far as the fence (35 cm short of it), and never under 30 cm off the ground
    if (backDir.z > 1e-4) room = Math.min(room, (RL - 0.35 - p0.z) / backDir.z); if (backDir.z < -1e-4) room = Math.min(room, (-RL + 0.35 - p0.z) / backDir.z);
    if (backDir.x > 1e-4) room = Math.min(room, (RW - 0.35 - p0.x) / backDir.x); if (backDir.x < -1e-4) room = Math.min(room, (-RW + 0.35 - p0.x) / backDir.x);
    if (backDir.y < -1e-4) room = Math.min(room, (0.3 - p0.y) / backDir.y);
    info.line = [p0.x, p0.z, backDir.x, backDir.z]; // from above: where the camera starts in the loop, and which way is back
    info.backMax = Math.max(0, room); info.camSpeed = p0.distanceTo(p1) / 0.02 * B.loopRate; // m, and m/s on screen at the loop's first frame
  }
  const aimA = new V3(), aimB = new V3(), aimT = new V3(), aimQ = new THREE.Quaternion();
  function leadCam(g, cam, ballPos) { // after the camera is set for this moment: back along its first line, still looking at what it looked at
    const back = Math.min(X.back, info.backMax || 0), g0 = gOf(S0); if (!(back > 0) || g >= g0) return;
    const e = back * Math.pow(1 - g / g0, 1.3);
    cam.getWorldDirection(aimA); aimT.copy(cam.position).addScaledVector(aimA, Math.max(1, cam.position.distanceTo(ballPos)));
    cam.position.addScaledVector(backDir, e);
    aimB.copy(aimT).sub(cam.position).normalize(); cam.quaternion.premultiply(aimQ.setFromUnitVectors(aimA, aimB));
  }

  // ---- the ball after its first bounce ----
  const arcSeg = (k, t0, P0, P1, durReal, slow) => { // a free arc under gravity from P0 to P1
    const vy = (P1.y - P0.y + 0.5 * G * durReal * durReal) / durReal, d = new V3(P1.x - P0.x, 0, P1.z - P0.z), len = d.length(); d.normalize();
    return { k, t0, t1: t0 + durReal * slow, dir: d, at: (t, o) => { const q = Math.min(durReal, Math.max(0, (t - t0) / slow)), u = q / durReal; return o.set(P0.x + (P1.x - P0.x) * u, P0.y + vy * q - 0.5 * G * q * q, P0.z + (P1.z - P0.z) * u); }, turn: (t) => S().ball.rpm * Math.PI / 30 * Math.max(0, (t - t0) / slow), len };
  };
  const S = () => B.T.S;
  function flight(from, to, netY, flip) { // a stroke: contact [x, y, z] to bounce [x, z]; far to near is solved turned round
    const k = flip ? -1 : 1, ball = { ...S().ball, contact: [k * from.x, from.y, k * from.z], bounce: [k * to[0], k * to[1]], netY, post: null, after: 2.5 };
    let s = solve(ball); if (!s.ok && ball.apexOn) { const s2 = solve({ ...ball, apexOn: false }); if (s2.ok) s = s2; }
    if (!s.ok) return { ok: false, err: s.err };
    return { ok: true, s, tLand: s.tLand, tEnd: s.tEnd, clear: s.clearance, kmh: s.speed * 3.6, pos: (q, o) => { s.posAt(q, o); o.x *= k; o.z *= k; return o; } };
  }
  const hop = (q, vy) => { for (let i = 0; i < 40; i++) { const tf = 2 * vy / G; if (q < tf) return R + vy * q - 0.5 * G * q * q; q -= tf; vy *= 0.75; if (vy < 0.15) break; } return R; };
  function ballPlan() {
    const T = B.T, tm = S().timing, sol = T.sol; segs = []; tFirst = Infinity; info.err = null; info.marks3 = {}; info.paths = [];
    const tB = tm.ballBounce, b = T.range()[1]; tRest = b;
    if (!X.strokes || !sol || !sol.ok) return;
    const slow = Math.max(0.05, (tm.ballBounce - tm.ballStart) / sol.tLand), v = () => new V3(), M = info.marks3;
    const nat = (t) => T.ballAt(t, v()), PB = nat(tB); M.bounce1 = [PB.x, PB.z];
    const speed = (f, a) => { const p = f(a + 0.02), q = f(a + 0.06); return Math.hypot(q.x - p.x, q.z - p.z) / 0.04; };
    const D0 = B.clockOf(tB) - B.clockOf(0); info.flight0 = D0; info.clear0 = sol.clearance; // the loop's own first flight on screen, contact to bounce: what the two new flights take unless set
    const tAfter = (t0, secs) => { const s0 = sOfT(t0); let lo = t0, hi = t0 + 0.5; while (sOfT(hi) - s0 < secs && hi - t0 < 600) hi = t0 + (hi - t0) * 2; for (let i = 0; i < 50; i++) { const md = (lo + hi) / 2; if (sOfT(md) - s0 < secs) lo = md; else hi = md; } return hi; }; // the loop time that is secs on screen after t0
    const fail = (e) => { info.err = e; tRest = segs.length ? segs[segs.length - 1].t1 : b; };
    // A: on from the first bounce to the far contact
    let tFC, FC; const d1 = nat(tB + 0.1).sub(PB).setY(0).normalize(); info.line1 = [PB.x, PB.z, d1.x, d1.z];
    if (X.farC) { FC = new V3(...X.farC); { const u = Math.max(0.5, (FC.x - PB.x) * d1.x + (FC.z - PB.z) * d1.z); FC.x = PB.x + d1.x * u; FC.z = PB.z + d1.z * u; } /* a bounce never turns the ball: the far contact is on the first ball's own line */ const durL = Math.max(0.05, Math.hypot(FC.x - PB.x, FC.z - PB.z) / Math.max(0.5, speed(nat, tB))); segs.push(arcSeg('A', tB, PB, FC, durL / slow, slow)); tFC = tB + durL; }
    else { const tMax = tB + (S().ball.after || 0.8) * slow; tFC = tMax; for (let t = tB + 0.05; t <= tMax; t += 0.005) if (nat(t).z <= -(COURT.half + 1.5)) { tFC = t; break; }
      FC = nat(tFC); const d = nat(tB + 0.1).sub(PB).setY(0).normalize(); segs.push({ k: 'A', t0: tB, t1: tFC, dir: d, at: (t, o) => T.ballAt(Math.min(t, tFC), o), turn: (t) => S().ball.rpm * Math.PI / 30 * (t - tB) / slow }); }
    tFirst = tB; M.farC = FC.toArray();
    // B: far to near, cross court
    const NB = X.nearB || [-PB.x, -PB.z]; M.nearB = NB;
    const f2 = flight(FC, NB, X.net2 ?? S().ball.netY, true); if (!f2.ok) return fail('Far to near: ' + f2.err);
    const fl = (k, t0, f, secs) => { const a = f.pos(0, v()), c = f.pos(f.tLand, v()), d = c.sub(a).setY(0).normalize(), t1 = tAfter(t0, Math.max(0.2, secs)), sl = (t1 - t0) / f.tLand; // sl: loop time for one second of this ball's own flight; what follows its bounce keeps that pace
      return { k, t0, t1, sl, dir: d, at: (t, o) => f.pos(Math.min(f.tLand, Math.max(0, (t - t0) / sl)), o), turn: (t) => S().ball.rpm * Math.PI / 30 * (t - t0) / sl }; };
    const sB = fl('B', tFC, f2, X.dur2 ?? D0), slow2 = sB.sl; segs.push(sB); info.f2 = { clear: f2.clear, kmh: f2.kmh, secs: sOfT(sB.t1) - sOfT(sB.t0) };
    // C: on from the near bounce to the near contact
    const after = (f) => (q) => f.pos(f.tLand + q, v()), n2 = after(f2), PN = n2(0); let NC, sC;
    if (X.nearC) { NC = new V3(...X.nearC); NC.x = FC.x + (PN.x - FC.x) * (NC.z - FC.z) / (PN.z - FC.z); /* and the near contact is on the line from the far contact through the near bounce */ sC = arcSeg('C', sB.t1, PN, NC, Math.max(0.03, Math.hypot(NC.x - PN.x, NC.z - PN.z) / Math.max(0.5, speed(n2, 0))), slow2); }
    else { let qC = 2.4; for (let q = 0.03; q <= 2.4; q += 0.004) if (n2(q).z >= COURT.half + 1.2) { qC = q; break; }
      NC = n2(qC); sC = { k: 'C', t0: sB.t1, t1: sB.t1 + qC * slow2, dir: sB.dir, at: (t, o) => f2.pos(f2.tLand + Math.min(qC, Math.max(0, (t - sB.t1) / slow2)), o), turn: (t) => S().ball.rpm * Math.PI / 30 * (t - sB.t1) / slow2 }; }
    segs.push(sC); M.nearC = NC.toArray();
    // D: near to far, down the line: the winner
    const FB = X.farB || [3.3, -10.4]; M.farB = FB;
    const f3 = flight(NC, FB, X.net3 ?? S().ball.netY, false); if (!f3.ok) return fail('Near to far: ' + f3.err);
    const sD = fl('D', sC.t1, f3, X.dur3 ?? D0), slow3 = sD.sl; segs.push(sD); info.f3 = { clear: f3.clear, kmh: f3.kmh, secs: sOfT(sD.t1) - sOfT(sD.t0) };
    // E: it runs on, bouncing, to the far fence
    const n3 = after(f3), PF = n3(0), zf = -(RL - 0.12);
    const xf = Math.max(-RW + 0.3, Math.min(RW - 0.3, PF.x + sD.dir.x / Math.min(-1e-3, sD.dir.z) * (zf - PF.z))); // straight on from the far bounce, always
    const dE = Math.hypot(xf - PF.x, zf - PF.z), durE = dE / Math.max(0.5, speed(n3, 0)), vy0 = Math.max(0.5, (n3(0.012).y - PF.y) / 0.012 + 0.5 * G * 0.012);
    let kY = 1; if (X.fence && X.fence[1] != null) { let best = 1e9; for (let i = 0; i <= 600; i++) { const k = 0.2 * Math.pow(25, i / 600), c = Math.abs(hop(durE, k * vy0) - X.fence[1]) + 0.004 * Math.abs(Math.log(k)); if (c < best) { best = c; kY = k; } } }
    const dirE = new V3(xf - PF.x, 0, zf - PF.z).normalize();
    const sE = { k: 'E', t0: sD.t1, t1: sD.t1 + durE * slow3, dir: dirE, at: (t, o) => { const q = Math.min(durE, Math.max(0, (t - sD.t1) / slow3)), u = q / durE; return o.set(PF.x + (xf - PF.x) * u, hop(q, kY * vy0), PF.z + (zf - PF.z) * u); }, turn: (t) => Math.min(1, Math.max(0, (t - sD.t1) / (durE * slow3))) * dE / R };
    segs.push(sE); const yf = hop(durE, kY * vy0); M.fence = [xf, yf];
    // F: off the fence, down, and a slow roll back onto the court to rest
    const RS = X.rest || [xf * 0.92, -(COURT.half - 0.6)]; M.rest = RS;
    const durF = Math.max(0.3, X.roll) * B.loopRate, dF = Math.hypot(RS[0] - xf, RS[1] - zf), dirF = new V3(RS[0] - xf, 0, RS[1] - zf).normalize();
    const drop = (q) => { const h = Math.max(0, yf - R), t1 = Math.sqrt(2 * h / G); if (q < t1) return yf - 0.5 * G * q * q; return hop(q - t1, 0.5 * Math.sqrt(2 * G * h)); }; // it comes off the ground at half the speed it met it
    const eN = Math.max(1, Math.min(6, +X.ease || 2));
    const sF = { k: 'F', t0: sE.t1, t1: sE.t1 + durF, dir: dirF, at: (t, o) => { const u = Math.min(1, Math.max(0, (t - sE.t1) / durF)), p = 1 - Math.pow(1 - u, eN); return o.set(xf + (RS[0] - xf) * p, drop(Math.max(0, t - sE.t1) / slow3), zf + (RS[1] - zf) * p); }, turn: (t) => { const u = Math.min(1, Math.max(0, (t - sE.t1) / durF)); return (1 - Math.pow(1 - u, eN)) * dF / R; } };
    segs.push(sF); tRest = sF.t1;
  }
  const axis = new V3();
  function ball(t, pos, quat) { // where the ball is, and how it is turned, at loop time t; false before the first bounce (the loop's own ball)
    if (!segs.length || t <= tFirst) return false;
    let g = segs[segs.length - 1]; for (const q of segs) if (t < q.t1) { g = q; break; }
    g.at(Math.min(t, g.t1), pos); axis.crossVectors(UP, g.dir); if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0);
    quat.setFromAxisAngle(axis.normalize(), g.turn(Math.min(t, g.t1))); return true;
  }

  function build() {
    info = {}; line(); warp(); ballPlan();
    const T = B.T, b = T.range()[1], tm = S().timing, o = new V3();
    for (const g of segs) { const pts = [], n = g.k === 'F' ? 120 : 60; for (let i = 0; i <= n; i++) { g.at(g.t0 + (g.t1 - g.t0) * i / n, o); pts.push(o.x, o.y, o.z); } info.paths.push({ k: g.k, pts }); }
    const at = (t) => gOf(sOfT(t)), mk = [[gOf(S0), 'contact'], [gOf(Sn), 'net'], [at(tm.ballBounce), 'bounce']];
    const names = { A: 'far contact', B: 'near bounce', C: 'near contact', D: 'far bounce', E: 'fence', F: 'rest' };
    for (const g of segs) mk.push([at(g.t1), names[g.k]]);
    info.marks = mk; info.contactToNet = gOf(Sn) - gOf(S0); info.contactToNet0 = Sn - S0; info.contact = gOf(S0);
    info.seg.at = [0, gOf(St), gOf(S0), gOf(Sn)]; info.seg.now = [gOf(St), gOf(S0) - gOf(St), gOf(Sn) - gOf(S0)]; mk.push([gOf(St), 'turn']); mk.sort((a, b) => a[0] - b[0]);
    info.sEnd = segs.length ? sOfT(tRest) + 0.6 : B.S1() + 1; info.L = gOf(info.sEnd); info.back = Math.min(X.back, info.backMax);
  }
  return { set(v) { X = { ...MORE_DEFAULTS, ...(v || {}) }; build(); }, get X() { return X; }, get info() { return info; }, get L() { return info.L; }, build, gOf, sOf, sOfT, leadCam, ball };
}
