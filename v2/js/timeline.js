import { C } from './theme.js';
// Timeline: scrub anywhere; drag a bar's end to move that time, drag its middle to move it.
// Diamonds on a bar are keys (camera shots): drag one to move it. Shift snaps to 0.05 s.

export class Timeline {
  // api: { range(), tracks(): [{label,a,b,color,setA,setB}], markers(): [{t,label,color}], getT(), setT(t), onCommit() }
  constructor(canvas, api) {
    this.c = canvas; this.api = api; this.ctx = canvas.getContext('2d'); this.drag = null;
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', () => this.up());
    canvas.addEventListener('pointercancel', () => this.up());
  }
  geom() {
    const w = this.c.clientWidth, h = this.c.clientHeight, [a, b] = this.api.range(), L = 74, R = 14;
    return { w, h, a, b, X: (t) => L + (t - a) / (b - a) * (w - L - R), T: (x) => a + (x - L) / (w - L - R) * (b - a) };
  }
  rowY(i) { return 26 + i * 19; }
  local(e) { const r = this.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  find(x, y) {
    const g = this.geom(), tr = this.api.tracks();
    for (let i = 0; i < tr.length; i++) {
      const ty = this.rowY(i);
      if (y < ty - 3 || y > ty + 15) continue;
      if (tr.keys) for (let j = 0; j < tr.keys.length; j++) if (Math.abs(x - g.X(tr.keys[j].t)) < 5) return { k: 'key', i, j };
      const xa = g.X(tr[i].a), xb = g.X(tr[i].b);
      if (tr[i].setA && Math.abs(x - xa) < 6) return { k: 'a', i };
      if (tr[i].setB && Math.abs(x - xb) < 6) return { k: 'b', i };
      if (tr[i].setA && tr[i].setB && x > xa && x < xb) return { k: 'm', i };
    }
    return null;
  }
  down(e) {
    const [x, y] = this.local(e), g = this.geom();
    this.c.setPointerCapture(e.pointerId);
    const f = this.find(x, y);
    if (f) {
      const tr = this.api.tracks()[f.i];
      if (f.k === 'key' && tr.pickKey) tr.pickKey(f.j);
      this.drag = { ...f, t0: g.T(x), a0: tr.a, b0: tr.b, moved: false };
      return;
    }
    this.drag = { k: 'scrub' };
    this.api.setT(Math.min(g.b, Math.max(g.a, g.T(x))));
  }
  move(e) {
    const [x, y] = this.local(e), g = this.geom();
    if (!this.drag) { const f = this.find(x, y); this.c.style.cursor = f ? (f.k === 'm' || f.k === 'key' ? 'grab' : 'ew-resize') : 'pointer'; return; }
    let t = g.T(x);
    const snap = (v) => (e.shiftKey ? Math.round(v / 0.05) * 0.05 : v);
    if (this.drag.k === 'scrub') { this.api.setT(Math.min(g.b, Math.max(g.a, t))); return; }
    const tr = this.api.tracks()[this.drag.i];
    this.drag.moved = true;
    if (this.drag.k === 'key') tr.setKey(this.drag.j, snap(t));
    else if (this.drag.k === 'a') tr.setA(snap(t));
    else if (this.drag.k === 'b') tr.setB(snap(t));
    else { const d = snap(t - this.drag.t0); tr.setA(this.drag.a0 + d); this.api.tracks()[this.drag.i].setB(this.drag.b0 + d); }
  }
  up() { if (this.drag && this.drag.k !== 'scrub' && this.drag.moved) this.api.onCommit(); this.drag = null; }
  draw() {
    const c = this.c, dpr = devicePixelRatio, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = this.ctx, G = this.geom();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.font = '10px "IBM Plex Mono", ui-monospace, Menlo, monospace';
    for (let t = Math.ceil(G.a * 10) / 10; t <= G.b + 1e-9; t += 0.1) {
      const X = G.X(t), major = Math.abs(t * 2 - Math.round(t * 2)) < 1e-6;
      g.strokeStyle = major ? C.tlMajor : C.tlMinor;
      g.beginPath(); g.moveTo(X, major ? 4 : 10); g.lineTo(X, h); g.stroke();
      if (major) { g.fillStyle = C.tlNum; g.fillText(t.toFixed(1), X + 3, 12); }
    }
    this.api.tracks().forEach((tr, i) => {
      const y = this.rowY(i), xa = G.X(tr.a), xb = G.X(tr.b);
      g.fillStyle = C.tlLab; g.fillText(tr.label, 8, y + 10);
      g.fillStyle = tr.color + '40'; g.fillRect(xa, y, xb - xa, 12);
      if (tr.setA) { g.fillStyle = tr.color; g.fillRect(xa, y, 3, 12); g.fillRect(xb - 3, y, 3, 12); }
      if (tr.keys) for (const k of tr.keys) {
        const X = G.X(k.t);
        g.beginPath(); g.moveTo(X, y); g.lineTo(X + 5, y + 6); g.lineTo(X, y + 12); g.lineTo(X - 5, y + 6); g.closePath();
        if (k.auto && !k.on) { g.fillStyle = C.hollow; g.fill(); g.strokeStyle = tr.color; g.stroke(); } // a shot Smooth made
        else { g.fillStyle = k.on ? C.keyOn : tr.color; g.fill(); }
      }
    });
    for (const m of this.api.markers()) {
      if (m.t == null) continue;
      const X = G.X(m.t);
      g.strokeStyle = m.color; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(X, 16); g.lineTo(X, h); g.stroke(); g.setLineDash([]);
      g.fillStyle = m.color; g.fillText(m.label, X + 3, h - 4 - (m.row || 0) * 11);
    }
    const X = G.X(this.api.getT());
    g.strokeStyle = C.play; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, h); g.stroke(); g.lineWidth = 1;
  }
}
