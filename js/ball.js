// Ball flight. The shot is set by three marks: the contact point, the height at which the
// ball crosses the net, and the bounce mark. With gravity and drag fixed, those three fix
// the launch speed and angle, so speed is solved, not set. Editing the speed instead
// moves the net crossing height.
import { netHeightAt } from './state.js';

export const G = 9.81, R = 0.0335, M = 0.0577, RHO = 1.21, CD = 0.55;
export const K_REAL = 0.5 * RHO * CD * Math.PI * R * R / M; // quadratic drag, ~0.02 /m
// After-bounce placeholders (vertical restitution, horizontal speed kept). The paint
// phase gives each surface its own.
export const BOUNCE = { e: 0.75, keep: 0.65 };
const DT = 0.002;

// Topspin lift (Magnus): pushes the ball at right angles to its flight, downward for topspin,
// so it dips. Lift coefficient 1 / (2 + v / (R w)), a standard fit for tennis balls.
export const K_LIFT = 0.5 * RHO * Math.PI * R * R / M;
let SPIN = 0; // R * w, m/s at the ball's surface, set from the ball's rpm by each solve
const spinOf = (ball) => R * (ball.rpm || 0) * Math.PI * 2 / 60;
// state: [s, y, vs, vy] with s = distance along the ground line from contact to bounce
function deriv(st, k) {
  const v = Math.hypot(st[2], st[3]);
  let ms = 0, my = 0;
  if (SPIN && v > 0.1) { const cl = 1 / (2 + v / Math.abs(SPIN)), a = Math.sign(SPIN) * K_LIFT * cl * v; ms = a * st[3]; my = -a * st[2]; }
  return [st[2], st[3], -k * v * st[2] + ms, -G - k * v * st[3] + my];
}
function step(st, k, h) {
  const a = deriv(st, k);
  const b = deriv(st.map((x, i) => x + a[i] * h / 2), k);
  const c = deriv(st.map((x, i) => x + b[i] * h / 2), k);
  const d = deriv(st.map((x, i) => x + c[i] * h), k);
  return st.map((x, i) => x + h / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i]));
}

// Fly until the ball centre comes down to R (touching the ground).
function fly(st, k, sNet, rec, t0 = 0) {
  let t = t0, yNet = null, tNet = null;
  for (let i = 0; i < 6000; i++) {
    const nx = step(st, k, DT);
    if (yNet === null && st[0] <= sNet && nx[0] >= sNet) {
      const f = (sNet - st[0]) / (nx[0] - st[0]);
      yNet = st[1] + f * (nx[1] - st[1]);
      tNet = t + f * DT;
    }
    if (nx[1] <= R && nx[3] < 0) {
      const f = (st[1] - R) / (st[1] - nx[1]);
      const land = st.map((x, j) => x + f * (nx[j] - x));
      t += f * DT;
      if (rec) rec.push([t, ...land]);
      return { yNet, tNet, land, t };
    }
    st = nx; t += DT;
    if (rec) rec.push([t, ...st]);
  }
  return { yNet, tNet, land: st, t, fail: true };
}

function afterBounce(land, tLand, k, dur, rec, keep = BOUNCE.keep) {
  let st = [land[0], R, land[2] * keep, -land[3] * BOUNCE.e];
  let t = tLand;
  const tEnd = tLand + dur;
  while (t < tEnd) {
    if (st[3] < 0.3) { // too low to bounce again: roll
      while (t < tEnd) { st = [st[0] + st[2] * DT, R, st[2] * 0.995, 0]; t += DT; rec.push([t, ...st]); }
      break;
    }
    let landed = false;
    while (t < tEnd) {
      const nx = step(st, k, DT);
      if (nx[1] <= R && nx[3] < 0) {
        const f = (st[1] - R) / (st[1] - nx[1]);
        const l = st.map((x, j) => x + f * (nx[j] - x));
        t += f * DT; rec.push([t, ...l]);
        st = [l[0], R, l[2] * keep, -l[3] * BOUNCE.e];
        landed = true; break;
      }
      st = nx; t += DT; rec.push([t, ...st]);
    }
    if (!landed) break;
  }
  return t;
}

export function geometry(ball) {
  const [cx, cy, cz] = ball.contact, [bx, bz] = ball.bounce;
  const dx = bx - cx, dz = bz - cz, D = Math.hypot(dx, dz) || 1e-6;
  const ux = dx / D, uz = dz / D;
  const crosses = cz > 0 && bz < 0;
  const sNet = crosses ? cz / (cz - bz) * D : D / 2;
  return { cx, cy, cz, ux, uz, D, sNet, netX: cx + ux * sNet, crosses };
}

// Set apex: the arc is drawn, not simulated. Two half-parabolas meet flat at the apex you
// place (metres past the net, in court depth), the Net crossing sets its height, and drag
// only paces the ball along the ground (it pops off the racket and slows), so it can't move
// the apex. Spin turns the ball and shapes the bounce, as before.
function solveApex(ball, g, k) {
  const fail = (err) => ({ ...g, ok: false, err });
  const D = g.D, sNet = g.sNet, y0 = g.cy, yN = ball.netY;
  const sA = (-ball.apexAt - g.cz) / g.uz; // along the ground line, where court depth is apexAt past the net
  if (!(sA > 0.5 && sA < D - 0.5)) return fail('Apex must sit between the contact and the bounce.');
  let yA;
  if (Math.abs(sA - sNet) < 1e-6) yA = yN;
  else if (sA > sNet) { const q = (1 - sNet / sA) ** 2; yA = (yN - y0 * q) / (1 - q); } // net on the climb
  else { const q = ((sNet - sA) / (D - sA)) ** 2; yA = (yN - R * q) / (1 - q); }        // net on the fall
  if (!(yA > y0 && yA > R) || (sA > sNet && yN <= y0)) return fail('Net crossing too low for this apex.');
  const yAt = (x) => x <= sA ? yA - (yA - y0) * (1 - x / sA) ** 2 : yA - (yA - R) * ((x - sA) / (D - sA)) ** 2;
  const slopeAt = (x) => x <= sA ? 2 * (yA - y0) * (1 - x / sA) / sA : -2 * (yA - R) * (x - sA) / ((D - sA) ** 2);
  const s0 = slopeAt(0), v0 = Math.max(1, (ball.launch || 140) / 3.6) / Math.hypot(1, s0); // ground speed off the racket
  // Ground pace. Drag sets how much speed is left at the bounce (r, as real drag would over
  // this distance); Hold sets when it goes: 1 = like real drag (most lost right off the
  // racket), higher = it keeps its speed longer and loses it late. Speed always falls.
  const r = Math.exp(-k * D), p = Math.max(0.2, ball.hold ?? 1);
  const vAt = (x) => v0 * Math.pow(r, Math.pow(x / D, p));
  const N = 2400, rec = [];
  let t = 0, tNet = 0;
  for (let i = 0; i <= N; i++) {
    const x = D * i / N, v = vAt(x);
    if (i) { const xp = D * (i - 1) / N; t += (x - xp) * 0.5 * (1 / vAt(xp) + 1 / v); }
    if (x <= sNet) tNet = t + (sNet - x) / v;
    rec.push([t, x, yAt(x), v, slopeAt(x) * v]);
  }
  const tLand = t, land = rec[N].slice(1);
  land[1] = R;
  // No spin kick off the bounce here: the drawn arc never sped up from spin, so the bounce mustn't either.
  const spin = SPIN; SPIN = 0;
  const tEnd = afterBounce(land, tLand, k * (ball.brake ?? 1), ball.after, rec, ball.keep ?? BOUNCE.keep);
  SPIN = spin;
  const n = rec.length, T = new Float64Array(n), P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const [t, x, y] = rec[i]; T[i] = t; P[i * 3] = g.cx + g.ux * x; P[i * 3 + 1] = y; P[i * 3 + 2] = g.cz + g.uz * x; }
  return {
    ...g, ok: true, err: null, vs: v0, vy: s0 * v0, speed: v0 * Math.hypot(1, s0), angle: Math.atan(s0) * 180 / Math.PI,
    tNet, tLand, tEnd, yNet: yN, clearance: yN - R - netHeightAt(g.netX), apex: yA, apexS: sA, T, P, posAt: posAtOf(T, P),
  };
}
const posAtOf = (T, P) => { const n = T.length; return (tau, out) => {
  if (tau <= 0) return out.set(P[0], P[1], P[2]);
  if (tau >= T[n - 1]) return out.set(P[n * 3 - 3], P[n * 3 - 2], P[n * 3 - 1]);
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= tau) lo = mid; else hi = mid; }
  const u = (tau - T[lo]) / (T[hi] - T[lo] || 1);
  return out.set(P[lo * 3] + (P[hi * 3] - P[lo * 3]) * u, P[lo * 3 + 1] + (P[hi * 3 + 1] - P[lo * 3 + 1]) * u, P[lo * 3 + 2] + (P[hi * 3 + 2] - P[lo * 3 + 2]) * u);
}; };

export function solve(ball) {
  SPIN = spinOf(ball);
  const g = geometry(ball);
  if (ball.apexOn && g.crosses) return solveApex(ball, g, K_REAL * ball.drag);
  const k = K_REAL * ball.drag;
  const fail = (err) => ({ ...g, ok: false, err });
  if (!g.crosses) return fail('Contact and bounce must be on opposite sides of the net.');
  const y0 = g.cy, yN = ball.netY;

  // No-drag start: y = y0 + a*s - b*s^2 through the net point and the bounce.
  const C1 = yN - y0, C2 = R - y0, s = g.sNet, D = g.D;
  const det = s * D * (s - D);
  const a = (-C1 * D * D + s * s * C2) / det;
  const b = (s * C2 - D * C1) / det;
  if (!(b > 0)) return fail('Net crossing too low for this contact and bounce.');
  let v = [Math.sqrt(G / (2 * b)), a * Math.sqrt(G / (2 * b))];

  const res = (vs, vy) => {
    const f = fly([0, y0, vs, vy], k, s, null);
    const yNet = f.yNet ?? (R - (s - f.land[0]) * 0.5); // lands short: keep it continuous
    return [yNet - yN, f.land[0] - D];
  };
  let r = res(...v);
  for (let it = 0; it < 40 && (Math.abs(r[0]) > 2e-4 || Math.abs(r[1]) > 2e-3); it++) {
    const h = 1e-3;
    const ra = res(v[0] + h, v[1]), rb = res(v[0], v[1] + h);
    const J = [[(ra[0] - r[0]) / h, (rb[0] - r[0]) / h], [(ra[1] - r[1]) / h, (rb[1] - r[1]) / h]];
    const dj = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    if (Math.abs(dj) < 1e-12) break;
    const d0 = (J[1][1] * r[0] - J[0][1] * r[1]) / dj;
    const d1 = (-J[1][0] * r[0] + J[0][0] * r[1]) / dj;
    const m = Math.max(Math.abs(d0), Math.abs(d1));
    const lam = m > 5 ? 5 / m : 1;
    v = [Math.max(1, v[0] - lam * d0), v[1] - lam * d1];
    r = res(...v);
  }
  if (Math.abs(r[0]) > 1e-3 || Math.abs(r[1]) > 1e-2) return fail('No clean flight for these marks. Try a higher net crossing.');

  const rec = [[0, 0, y0, v[0], v[1]]];
  const f = fly([0, y0, v[0], v[1]], k, s, rec);
  const tEnd = afterBounce(f.land, f.t, k, ball.after, rec, ball.keep ?? BOUNCE.keep);

  const n = rec.length, T = new Float64Array(n), P = new Float32Array(n * 3);
  let apex = 0;
  for (let i = 0; i < n; i++) {
    const [t, ss, y] = rec[i];
    T[i] = t; P[i * 3] = g.cx + g.ux * ss; P[i * 3 + 1] = y; P[i * 3 + 2] = g.cz + g.uz * ss;
    if (t <= f.t) apex = Math.max(apex, y);
  }
  const posAt = (tau, out) => {
    if (tau <= 0) return out.set(P[0], P[1], P[2]);
    if (tau >= T[n - 1]) return out.set(P[n * 3 - 3], P[n * 3 - 2], P[n * 3 - 1]);
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] <= tau) lo = mid; else hi = mid; }
    const u = (tau - T[lo]) / (T[hi] - T[lo] || 1);
    return out.set(P[lo * 3] + (P[hi * 3] - P[lo * 3]) * u, P[lo * 3 + 1] + (P[hi * 3 + 1] - P[lo * 3 + 1]) * u, P[lo * 3 + 2] + (P[hi * 3 + 2] - P[lo * 3 + 2]) * u);
  };
  return {
    ...g, ok: true, err: null, vs: v[0], vy: v[1],
    speed: Math.hypot(v[0], v[1]), angle: Math.atan2(v[1], v[0]) * 180 / Math.PI,
    tNet: f.tNet, tLand: f.t, tEnd, yNet: f.yNet,
    clearance: f.yNet - R - netHeightAt(g.netX), apex, T, P, posAt,
  };
}

// Net crossing height that a given launch speed gives (flat solution, not the lob).
export function netYForSpeed(ball, kmh) {
  SPIN = spinOf(ball);
  const g = geometry(ball);
  if (!g.crosses) return null;
  const k = K_REAL * ball.drag, V = kmh / 3.6;
  const shot = (th) => fly([0, g.cy, V * Math.cos(th), V * Math.sin(th)], k, g.sNet, null);
  let best = -1, thp = 0;
  for (let d = -10; d <= 60; d++) {
    const r = shot(d * Math.PI / 180).land[0];
    if (r > best) { best = r; thp = d * Math.PI / 180; }
  }
  if (best < g.D) return null;
  let lo = -20 * Math.PI / 180, hi = thp;
  if (shot(lo).land[0] > g.D) return null;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (shot(m).land[0] < g.D) lo = m; else hi = m; }
  return shot((lo + hi) / 2).yNet;
}
