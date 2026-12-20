// Speed curves: monotone cubic through draggable points (it never runs backwards).
// Ends are fixed at (0,0) and (1,1). Double-click adds a point; double-click a point
// removes it.

function tangents(p) {
  const n = p.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / Math.max(1e-9, p[i + 1][0] - p[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return m;
}

export function evalCurve(p, x) {
  if (x <= p[0][0]) return p[0][1];
  const n = p.length;
  if (x >= p[n - 1][0]) return p[n - 1][1];
  let i = 0;
  while (i < n - 2 && x > p[i + 1][0]) i++;
  const m = tangents(p), h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * p[i + 1][1] + (t3 - t2) * h * m[i + 1];
}

export const slopeAt = (p, x) => {
  const h = 1e-3, a = Math.max(0, x - h), b = Math.min(1, x + h);
  return (evalCurve(p, b) - evalCurve(p, a)) / (b - a);
};

// x where the curve reaches y
export function invertCurve(p, y) {
  if (y <= 0) return 0;
  if (y >= 1) return 1;
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (evalCurve(p, m) < y) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

export class CurveEditor {
  // o: { title, color, get, set, onLive, onCommit, guides(): {v:[{x,label}], h:[{y,label}]}, playX() }
  constructor(canvas, o) {
    this.c = canvas; this.o = o; this.ctx = canvas.getContext('2d'); this.drag = -1;
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', (e) => this.up(e));
    canvas.addEventListener('dblclick', (e) => this.dbl(e));
  }
  box() {
    const w = this.c.clientWidth, h = this.c.clientHeight, pl = 30, pr = 12, pt = 22, pb = 16;
    return { w, h, X: (x) => pl + x * (w - pl - pr), Y: (y) => h - pb - y * (h - pt - pb), iX: (px) => (px - pl) / (w - pl - pr), iY: (py) => (h - pb - py) / (h - pt - pb) };
  }
  local(e) { const r = this.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  hit(px, py) {
    const b = this.box(), p = this.o.get();
    for (let i = 0; i < p.length; i++) if (Math.hypot(b.X(p[i][0]) - px, b.Y(p[i][1]) - py) < 8) return i;
    return -1;
  }
  down(e) {
    const [px, py] = this.local(e), i = this.hit(px, py);
    if (i > 0 && i < this.o.get().length - 1) { this.drag = i; this.c.setPointerCapture(e.pointerId); }
  }
  move(e) {
    const [px, py] = this.local(e);
    this.c.style.cursor = this.drag > 0 || this.hit(px, py) > 0 ? 'grab' : 'crosshair';
    if (this.drag < 0) return;
    const b = this.box(), p = this.o.get().map((q) => q.slice()), i = this.drag;
    p[i][0] = Math.min(p[i + 1][0] - 0.01, Math.max(p[i - 1][0] + 0.01, b.iX(px)));
    p[i][1] = Math.min(p[i + 1][1], Math.max(p[i - 1][1], b.iY(py)));
    this.o.set(p); this.o.onLive();
  }
  up() { if (this.drag > 0) this.o.onCommit(); this.drag = -1; }
  dbl(e) {
    const [px, py] = this.local(e), p = this.o.get().map((q) => q.slice()), i = this.hit(px, py);
    if (i > 0 && i < p.length - 1) p.splice(i, 1);
    else if (i < 0) {
      const b = this.box(), x = b.iX(px);
      if (x <= 0.01 || x >= 0.99) return;
      let j = 1;
      while (j < p.length && p[j][0] < x) j++;
      if (x - p[j - 1][0] < 0.01 || p[j][0] - x < 0.01) return;
      p.splice(j, 0, [x, Math.min(p[j][1], Math.max(p[j - 1][1], b.iY(py)))]);
    } else return;
    this.o.set(p); this.o.onLive(); this.o.onCommit();
  }
  draw() {
    const c = this.c, dpr = devicePixelRatio, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = this.ctx, b = this.box(), p = this.o.get();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = '10px "IBM Plex Mono", ui-monospace, Menlo, monospace';
    g.strokeStyle = '#252a32'; g.lineWidth = 1;
    for (let k = 0; k <= 4; k++) {
      g.beginPath(); g.moveTo(b.X(k / 4), b.Y(0)); g.lineTo(b.X(k / 4), b.Y(1)); g.stroke();
      g.beginPath(); g.moveTo(b.X(0), b.Y(k / 4)); g.lineTo(b.X(1), b.Y(k / 4)); g.stroke();
    }
    g.setLineDash([3, 4]); g.beginPath(); g.moveTo(b.X(0), b.Y(0)); g.lineTo(b.X(1), b.Y(1)); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#c9ced6'; g.fillText(this.o.title, 8, 13);
    // speed (slope), scaled to fit
    const S = [];
    let mx = 1e-6;
    for (let k = 0; k <= 100; k++) { const s = slopeAt(p, k / 100); S.push(s); mx = Math.max(mx, s); }
    g.strokeStyle = this.o.color + '55'; g.beginPath();
    S.forEach((s, k) => { const x = b.X(k / 100), y = b.Y(0) - (s / mx) * (b.Y(0) - b.Y(1)) * 0.35; k ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
    g.fillStyle = this.o.color + '88'; g.fillText('speed', b.X(1) - 30, b.Y(0) - (S[100] / mx) * (b.Y(0) - b.Y(1)) * 0.35 - 4);
    const gd = this.o.guides ? this.o.guides() : { v: [], h: [] };
    g.setLineDash([2, 3]);
    for (const m of gd.h) { if (m.y == null) continue; g.strokeStyle = m.color || '#8a919c'; g.beginPath(); g.moveTo(b.X(0), b.Y(m.y)); g.lineTo(b.X(1), b.Y(m.y)); g.stroke(); g.fillStyle = m.color || '#8a919c'; g.fillText(m.label, b.X(0) + 3, b.Y(m.y) - 3); }
    for (const m of gd.v) { if (m.x == null || m.x < 0 || m.x > 1) continue; g.strokeStyle = m.color || '#8a919c'; g.beginPath(); g.moveTo(b.X(m.x), b.Y(0)); g.lineTo(b.X(m.x), b.Y(1)); g.stroke(); g.fillStyle = m.color || '#8a919c'; g.fillText(m.label, b.X(m.x) + 3, b.Y(1) + 9); }
    g.setLineDash([]);
    g.strokeStyle = this.o.color; g.lineWidth = 1.6; g.beginPath();
    for (let k = 0; k <= 200; k++) { const x = k / 200, X = b.X(x), Y = b.Y(evalCurve(p, x)); k ? g.lineTo(X, Y) : g.moveTo(X, Y); }
    g.stroke(); g.lineWidth = 1;
    p.forEach((q, i) => { g.fillStyle = i === 0 || i === p.length - 1 ? '#5b626d' : '#f2f4f7'; g.beginPath(); g.arc(b.X(q[0]), b.Y(q[1]), 4, 0, Math.PI * 2); g.fill(); });
    const px = this.o.playX ? this.o.playX() : null;
    if (px != null && px >= 0 && px <= 1) {
      g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(b.X(px), b.Y(0)); g.lineTo(b.X(px), b.Y(1)); g.stroke();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(b.X(px), b.Y(evalCurve(p, px)), 3, 0, Math.PI * 2); g.fill();
    }
  }
}

// Read-only plot of a speed over the sequence, with ticks where the shots sit.
export class SpeedPlot {
  // o: { title, color, range(), speed(t), keys(): [t], guides(): [{t,label,color}], playT() }
  constructor(canvas, o) { this.c = canvas; this.o = o; this.ctx = canvas.getContext('2d'); }
  draw() {
    const c = this.c, dpr = devicePixelRatio, w = c.clientWidth, h = c.clientHeight, o = this.o;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = this.ctx, [a, b] = o.range(), pl = 30, pr = 12, pt = 22, pb = 16;
    const X = (t) => pl + (t - a) / (b - a) * (w - pl - pr);
    const N = 300, vals = [];
    let mx = 1;
    for (let k = 0; k <= N; k++) { const v = o.speed(a + (b - a) * k / N); vals.push(v); mx = Math.max(mx, v); }
    const stepV = mx > 20 ? 10 : 5, top = Math.ceil(mx / stepV) * stepV;
    const Y = (v) => h - pb - v / top * (h - pt - pb);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = '10px "IBM Plex Mono", ui-monospace, Menlo, monospace';
    g.strokeStyle = '#252a32'; g.lineWidth = 1;
    for (let v = 0; v <= top + 1e-9; v += stepV) {
      g.beginPath(); g.moveTo(pl, Y(v)); g.lineTo(w - pr, Y(v)); g.stroke();
      g.fillStyle = '#5b626d'; g.fillText(String(v), 4, Y(v) + 3);
    }
    g.fillStyle = '#c9ced6'; g.fillText(o.title, 8, 13);
    g.setLineDash([2, 3]);
    for (const m of o.guides()) {
      if (m.t == null) continue;
      g.strokeStyle = m.color; g.beginPath(); g.moveTo(X(m.t), Y(0)); g.lineTo(X(m.t), Y(top)); g.stroke();
      g.fillStyle = m.color; g.fillText(m.label, X(m.t) + 3, Y(top) + 9);
    }
    g.setLineDash([]);
    g.strokeStyle = o.color + '66';
    for (const t of o.keys()) { g.beginPath(); g.moveTo(X(t), Y(0)); g.lineTo(X(t), Y(0) - 6); g.stroke(); }
    g.strokeStyle = o.color; g.lineWidth = 1.6; g.beginPath();
    vals.forEach((v, k) => { const x = X(a + (b - a) * k / N); k ? g.lineTo(x, Y(v)) : g.moveTo(x, Y(v)); });
    g.stroke(); g.lineWidth = 1;
    g.fillStyle = o.color;
    for (const t of o.keys()) { const x = X(t), y = Y(o.speed(t)); g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 4, y); g.lineTo(x, y + 4); g.lineTo(x - 4, y); g.fill(); }
    const t = o.playT();
    if (t != null && t >= a && t <= b) {
      const v = o.speed(t);
      g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(X(t), Y(0)); g.lineTo(X(t), Y(top)); g.stroke();
      g.fillStyle = '#ffffff'; g.fillText(v.toFixed(1) + ' m/s', Math.min(X(t) + 4, w - pr - 52), Y(v) - 6);
    }
  }
}
