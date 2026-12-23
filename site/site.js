// Tennix site: the court seen from the loop's last shot (the still bird's-eye), drawn as plain SVG and HTML. The camera is
// the end shot's own (setup.json: at -0.028, 21.99, -3.486; pan 0, tilt 84° down, lens 32° tall), so on the same window
// every line lands where the loop leaves it. The outer court runs to the edges of the page.
const COURT = { half: 11.885, W: 10.97, Ws: 8.23, svc: 6.40, post: 6.40, netPost: 1.07, netCenter: 0.914 }, LW = 0.05, BW = 0.05;
const ROOM = { top: 0.45, bottom: 0.45, side: 0.45, pad: 0.3 }; // the home's rooms: the bio in from the back court's lines, a project in from its box's
const CAM = { p: [-0.027561340016531766, 21.99059664442298, -3.4863873849569487], yaw: 0, pitch: 84, fov: 32 };
const rad = Math.PI / 180, y = CAM.yaw * rad, pt = CAM.pitch * rad;
const F = [Math.sin(y) * Math.cos(pt), -Math.sin(pt), -Math.cos(y) * Math.cos(pt)], R = [Math.cos(y), 0, Math.sin(y)];
const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]]; // up = right x forward
const netH = (x) => { const u = Math.min(1, Math.abs(x) / COURT.post); return COURT.netCenter + (COURT.netPost - COURT.netCenter) * u * u; };
let W = 0, H = 0, T = 1;
function proj(x, yy, z) { const d = [x - CAM.p[0], yy - CAM.p[1], z - CAM.p[2]], cx = d[0] * R[0] + d[1] * R[1] + d[2] * R[2], cy = d[0] * U[0] + d[1] * U[1] + d[2] * U[2], cz = d[0] * F[0] + d[1] * F[1] + d[2] * F[2];
  return [W / 2 + cx / (cz * T) * H / 2, H / 2 - cy / (cz * T) * H / 2]; }
const poly = (pts, cls) => `<polygon class="${cls}" points="${pts.map((q) => q.map((v) => v.toFixed(2)).join(',')).join(' ')}"/>`;
const rect = (x0, x1, z0, z1, cls = 'ln') => poly([proj(x0, 0, z0), proj(x1, 0, z0), proj(x1, 0, z1), proj(x0, 0, z1)], cls);
function lines() { // every line as its own painted strip, edges on the court's measures, both halves
  const { half: L, W: Wd, Ws, svc: S } = COURT, w = Wd / 2, s = Ws / 2, out = [];
  for (const k of [-1, 1]) { out.push(rect(k * w - (k > 0 ? LW : 0), k * w + (k < 0 ? LW : 0), -L, L), rect(k * s - (k > 0 ? LW : 0), k * s + (k < 0 ? LW : 0), -L, L)); } // doubles and singles side lines
  for (const k of [-1, 1]) out.push(rect(-w, w, k < 0 ? -L : L - BW, k < 0 ? -L + BW : L)); // baselines
  for (const k of [-1, 1]) out.push(rect(-s, s, k < 0 ? -S : S - LW, k < 0 ? -S + LW : S)); // service lines
  out.push(rect(-LW / 2, LW / 2, -S, S)); // centre service line
  for (const k of [-1, 1]) out.push(rect(-LW / 2, LW / 2, k < 0 ? -L + BW : L - BW - 0.1, k < 0 ? -L + BW + 0.1 : L - BW)); // centre marks
  return out.join('');
}
function net() { // the net from above: its mesh down to the court, the white tape along the cord, the posts
  const P = COURT.post, n = 40, top = [], low = [], tape = [];
  for (let i = 0; i <= n; i++) { const x = -P + 2 * P * i / n; top.push(proj(x, netH(x), 0)); low.push(proj(x, 0, 0)); tape.push(proj(x, netH(x) - 0.05, 0)); }
  const post = (k) => { const x = k * P, q = 0.05; return poly([proj(x - q, netH(x) + 0.02, -q), proj(x + q, netH(x) + 0.02, -q), proj(x + q, netH(x) + 0.02, q), proj(x - q, netH(x) + 0.02, q)], 'post'); };
  return poly([...top, ...low.reverse()], 'mesh') + poly([...top, ...tape.reverse()], 'tape') + post(-1) + post(1);
}
function place(el, x0, x1, z0, z1) { // a box on the court, its edges where those court lines land (the narrower of the two ends)
  const a = proj(x0, 0, z0), b = proj(x1, 0, z0), c = proj(x1, 0, z1), d = proj(x0, 0, z1);
  const l = Math.max(a[0], d[0]), r = Math.min(b[0], c[0]), t = Math.max(a[1], b[1]), btm = Math.min(c[1], d[1]);
  Object.assign(el.style, { left: l + 'px', top: t + 'px', width: r - l + 'px', height: btm - t + 'px' });
}
function fitScreens() { for (const c of document.querySelectorAll('.cph')) { const i = c.querySelector('.cs-in'); i.style.transform = `scale(${c.clientWidth / (+c.dataset.w)})`; } }
function draw() {
  W = innerWidth; H = innerHeight; T = Math.tan(CAM.fov / 2 * rad); // the lens is measured tall
  const svg = document.getElementById('court'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = lines() + net();
  const { half: L, Ws, svc: S } = COURT, s = Ws / 2;
  place(document.querySelector('.bio'), -s + LW + ROOM.side, s - LW - ROOM.side, -L + BW + ROOM.top, -S - LW / 2 - ROOM.bottom);
  place(document.querySelector('.pj'), -s + LW + ROOM.pad, -LW / 2 - ROOM.pad, -S + LW + ROOM.pad, -ROOM.pad);
  fitScreens();
}
const root = document.documentElement, KEY = 'tennix.site.theme';
try { const t = localStorage.getItem(KEY); if (t) root.dataset.theme = t; } catch (e) {}
document.querySelector('.theme').addEventListener('click', () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem(KEY, root.dataset.theme); } catch (e) {} });
addEventListener('resize', draw); document.fonts.ready.then(draw); draw();
