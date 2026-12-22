// Camera from shots. Each shot is a framing (position, pan, tilt, roll, lens) at a moment.
// The route is a smooth line through the shot positions that never swings past one; the camera reaches each one at
// its shot's moment. Distance along the route and every aim value run on a monotone cubic
// through the shots, so speed flows through them with no overshoot. A shot's ease (0..1)
// slows the camera into and out of it: 0 flows straight through, 1 comes to rest there.
import * as THREE from 'three';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const wrap180 = (a) => ((a + 180) % 360 + 360) % 360 - 180;

// Fritsch-Carlson slopes for knots (x, y), scaled by (1 - ease) at each knot.
function slopes(x, y, ease) {
  const n = x.length, d = [], m = new Array(n).fill(0);
  if (n < 2) return m;
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
    const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  for (let i = 0; i < n; i++) m[i] *= 1 - clamp01(ease[i] || 0);
  return m;
}
// Smoother slopes for a rising series (distance along the line): the three-point slope,
// held inside the monotone limits, so speed flows across a shot instead of rippling.
function riseSlopes(x, y, ease) {
  const n = x.length, d = [], m = new Array(n).fill(0);
  if (n < 2) return m;
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    const h0 = x[i] - x[i - 1], h1 = x[i + 1] - x[i];
    m[i] = Math.max(0, Math.min((h1 * d[i - 1] + h0 * d[i]) / (h0 + h1), 3 * Math.min(d[i - 1], d[i])));
  }
  for (let i = 0; i < n; i++) m[i] *= 1 - clamp01(ease[i] || 0);
  return m;
}
function herm(x0, x1, y0, y1, m0, m1, t) {
  const h = x1 - x0, s = (t - x0) / h, s2 = s * s, s3 = s2 * s;
  return (2 * s3 - 3 * s2 + 1) * y0 + (s3 - 2 * s2 + s) * h * m0 + (-2 * s3 + 3 * s2) * y1 + (s3 - s2) * h * m1;
}
function hermD(x0, x1, y0, y1, m0, m1, t) {
  const h = x1 - x0, s = (t - x0) / h, s2 = s * s;
  return ((6 * s2 - 6 * s) * y0 + (3 * s2 - 4 * s + 1) * h * m0 + (-6 * s2 + 6 * s) * y1 + (3 * s2 - 2 * s) * h * m1) / h;
}

// The route through the shot positions: each axis runs on a monotone cubic over distance
// between shots, so the line never swings past a shot or bulges out between two of them.
class Route extends THREE.Curve {
  constructor(pts) {
    super();
    const u = [0];
    for (let i = 1; i < pts.length; i++) u.push(u[i - 1] + Math.max(1e-4, pts[i].distanceTo(pts[i - 1])));
    this.u = u; this.U = u[u.length - 1];
    const z = pts.map(() => 0);
    this.ax = ['x', 'y', 'z'].map((k) => { const y = pts.map((p) => p[k]); return { y, m: slopes(u, y, z) }; });
  }
  getPoint(t, out = new THREE.Vector3()) {
    const u = this.u, n = u.length, s = Math.min(1, Math.max(0, t)) * this.U;
    let i = 0;
    while (i < n - 2 && s > u[i + 1]) i++;
    const v = this.ax.map((a) => herm(u[i], u[i + 1], a.y[i], a.y[i + 1], a.m[i], a.m[i + 1], s));
    return out.set(v[0], v[1], v[2]);
  }
}

export class ShotRig {
  // keys: [{ t, p:[x,y,z], yaw, pitch, roll, fov, ease }], sorted, t strictly rising
  rebuild(keys) {
    this.keys = keys;
    const n = keys.length;
    this.ts = keys.map((k) => k.t);
    const pts = [];
    for (const k of keys) {
      const v = new THREE.Vector3(...k.p);
      if (pts.length && v.distanceTo(pts[pts.length - 1]) < 1e-4) v.x += 1e-4; // a spline needs distinct points
      pts.push(v);
    }
    this.pts = pts;
    this.L = new Array(n).fill(0);
    this.curve = null;
    if (n >= 2) {
      this.curve = new Route(pts);
      this.curve.arcLengthDivisions = 240 * (n - 1);
      this.curve.updateArcLengths();
      const lens = this.curve.getLengths(), D = lens.length - 1;
      for (let i = 0; i < n; i++) { const f = this.curve.u[i] / this.curve.U * D, k = Math.min(D - 1, Math.floor(f)); this.L[i] = lens[k] + (lens[k + 1] - lens[k]) * (f - k); }
    }
    this.Ltot = this.L[n - 1] || 0;
    // unwrap pan so it turns the short way between shots
    const yaw = [];
    keys.forEach((k, i) => yaw.push(i ? yaw[i - 1] + wrap180(k.yaw - yaw[i - 1]) : k.yaw));
    const ease = keys.map((k) => k.ease || 0), ch = (y) => ({ y, m: slopes(this.ts, y, ease) });
    this.ch = {
      L: { y: this.L, m: riseSlopes(this.ts, this.L, ease) },
      yaw: ch(yaw),
      pitch: ch(keys.map((k) => k.pitch)),
      roll: ch(keys.map((k) => k.roll || 0)),
      fov: ch(keys.map((k) => k.fov)),
    };
  }
  seg(t) {
    const ts = this.ts, n = ts.length;
    if (n < 2 || t <= ts[0]) return { i: 0, hold: true, at: 0 };
    if (t >= ts[n - 1]) return { i: n - 2, hold: true, at: n - 1 };
    let i = 0;
    while (i < n - 2 && t > ts[i + 1]) i++;
    return { i, hold: false };
  }
  val(name, t, s) {
    const c = this.ch[name];
    if (s.hold) return c.y[s.at];
    const i = s.i;
    return herm(this.ts[i], this.ts[i + 1], c.y[i], c.y[i + 1], c.m[i], c.m[i + 1], t);
  }
  // pose at sequence time t; before the first shot and after the last, the camera holds
  at(t, out) {
    const s = this.seg(t);
    const L = this.val('L', t, s);
    if (!this.curve || this.Ltot < 1e-6) out.pos.copy(this.pts[s.hold ? s.at : s.i]);
    else this.curve.getPointAt(clamp01(L / this.Ltot), out.pos);
    out.yaw = this.val('yaw', t, s);
    out.pitch = this.val('pitch', t, s);
    out.roll = this.val('roll', t, s);
    out.fov = this.val('fov', t, s);
    return out;
  }
  // camera speed along its route, m/s
  speed(t) {
    const s = this.seg(t);
    if (s.hold) return 0;
    const c = this.ch.L, i = s.i;
    return Math.max(0, hermD(this.ts[i], this.ts[i + 1], c.y[i], c.y[i + 1], c.m[i], c.m[i + 1], t));
  }
  // first moment the camera crosses the net plane (z = 0), going away from the near end
  netT() {
    const n = this.ts.length;
    if (n < 2) return null;
    const a = this.ts[0], b = this.ts[n - 1], o = { pos: new THREE.Vector3() };
    let prevT = a, prev = this.at(a, o).pos.z;
    for (let k = 1; k <= 800; k++) {
      const t = a + (b - a) * k / 800, z = this.at(t, o).pos.z;
      if (prev > 0 && z <= 0) return prevT + (t - prevT) * prev / (prev - z);
      prev = z; prevT = t;
    }
    return null;
  }
}

// A smooth curve through rows of values at times ts (monotone cubic per column); it holds
// the first and last rows outside them.
// Fewest turns: the closest fit to y (weights w) that changes direction at most once.
// Weighted pool-adjacent-violators for each split, rising then falling or falling then rising.
function pava(y, w, up) {
  const B = [];
  for (let i = 0; i < y.length; i++) {
    B.push({ v: y[i], w: w[i], n: 1 });
    while (B.length > 1) {
      const a = B[B.length - 2], b = B[B.length - 1];
      if (up ? a.v <= b.v : a.v >= b.v) break;
      const ww = a.w + b.w;
      B.splice(-2, 2, { v: (a.v * a.w + b.v * b.w) / ww, w: ww, n: a.n + b.n });
    }
  }
  const out = [];
  for (const b of B) for (let k = 0; k < b.n; k++) out.push(b.v);
  return out;
}
// The closest fit to y (weights w) that changes direction exactly `turns` times or fewer:
// alternating rising and falling runs, the best split found by trying them all (n is small).
export function fewTurns(y, w, turns) {
  const n = y.length;
  let best = y.slice(), bestE = Infinity;
  const err = (f) => { let e = 0; for (let i = 0; i < n; i++) e += w[i] * (f[i] - y[i]) ** 2; return e; };
  const go = (start, up, left, acc) => {
    if (start >= n) { const e = err(acc); if (e < bestE - 1e-12) { bestE = e; best = acc; } return; }
    const ends = left ? Array.from({ length: n - start }, (_, k) => start + 1 + k) : [n];
    for (const end of ends) go(end, !up, left - 1, acc.concat(pava(y.slice(start, end), w.slice(start, end), up)));
  };
  for (const up of [true, false]) go(0, up, turns, []);
  return best;
}
// how many times a row of values changes direction
export function turnsIn(v) {
  let n = 0, dir = 0;
  for (let i = 1; i < v.length; i++) {
    const d = Math.sign(v[i] - v[i - 1]);
    if (!d || Math.abs(v[i] - v[i - 1]) < 1e-6) continue;
    if (dir && d !== dir) n++;
    dir = d;
  }
  return n;
}

// A monotone cubic through (x, y) with ease per knot; at(x) and its inverse inv(y).
export function monotone(x, y, ease) {
  const m = slopes(x, y, ease || x.map(() => 0)), n = x.length;
  const at = (t) => {
    if (t <= x[0]) return y[0];
    if (t >= x[n - 1]) return y[n - 1];
    let i = 0; while (i < n - 2 && t > x[i + 1]) i++;
    return herm(x[i], x[i + 1], y[i], y[i + 1], m[i], m[i + 1], t);
  };
  const inv = (v) => { let a = x[0], b = x[n - 1]; for (let k = 0; k < 60; k++) { const c = (a + b) / 2; if (at(c) < v) a = c; else b = c; } return (a + b) / 2; };
  return { at, inv };
}

export function smoothSeries(ts, rows) {
  const n = ts.length, cols = n ? rows[0].length : 0, zero = new Array(n).fill(0);
  const m = [];
  for (let c = 0; c < cols; c++) m.push(slopes(ts, rows.map((r) => r[c]), zero));
  return (t) => {
    if (!n) return [];
    if (n === 1 || t <= ts[0]) return rows[0].slice();
    if (t >= ts[n - 1]) return rows[n - 1].slice();
    let i = 0;
    while (i < n - 2 && t > ts[i + 1]) i++;
    const out = [];
    for (let c = 0; c < cols; c++) out.push(herm(ts[i], ts[i + 1], rows[i][c], rows[i + 1][c], m[c][i], m[c][i + 1], t));
    return out;
  };
}

// Aim from pan (yaw, + turns right) and tilt (pitch, + looks down), in degrees.
export function forwardOf(yaw, pitch, out = new THREE.Vector3()) {
  const y = yaw * Math.PI / 180, p = pitch * Math.PI / 180;
  return out.set(Math.sin(y) * Math.cos(p), -Math.sin(p), -Math.cos(y) * Math.cos(p));
}
export function rightOf(yaw, out = new THREE.Vector3()) {
  const y = yaw * Math.PI / 180;
  return out.set(Math.cos(y), 0, Math.sin(y));
}

// The first camera model (a path ridden by a speed curve, looking at the ball and a target),
// kept only to turn older setups into shots.
export class LegacyRig {
  rebuild(points) {
    this.points = points;
    this.curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p.p)), false, 'centripetal');
    this.curve.arcLengthDivisions = 600;
    this.curve.updateArcLengths();
  }
  at(u, out) {
    const t = this.curve.getUtoTmapping(clamp01(u));
    this.curve.getPoint(t, out.pos);
    const n = this.points.length - 1;
    const f = Math.min(n - 1e-9, t * n), i = Math.floor(f), s0 = f - i, s = s0 * s0 * (3 - 2 * s0);
    const A = this.points[i], B = this.points[i + 1], mix = (k) => (A[k] || 0) + ((B[k] || 0) - (A[k] || 0)) * s;
    out.follow = mix('follow'); out.fov = mix('fov'); out.roll = mix('roll'); out.tilt = mix('tilt'); out.pan = mix('pan');
    return out;
  }
}

// Smooth, repeatable wobble for the handheld shake (sum of sines).
export function wobble(ph, seed) {
  return 0.5 * Math.sin(ph + seed * 1.3) + 0.3 * Math.sin(ph * 2.13 + seed * 2.1) + 0.2 * Math.sin(ph * 4.71 + seed * 3.7);
}
