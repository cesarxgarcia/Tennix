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
// The marble looks (JOB-41, from his two references as noted in the ticket): marble ground, gold lines and net.
// civ: cream marble, warm beige veins, polished gold inlay. doom: white marble inside the court on a flat pale pink-cream,
// rough gold filling cracks. mix: cream marble everywhere, polished gold, a few gold-filled cracks.
// Gold, measured off his two pictures: Doomsday's letters (champagne) and Civ VII's ring (warmer, coppery).
const GOLD = [[0, '#5e4428'], [.16, '#9b785a'], [.3, '#d9bf92'], [.44, '#7a5c3c'], [.6, '#b4926f'], [.76, '#6b4f32'], [.9, '#a8865f'], [1, '#6f5336']];
const COPPER = [[0, '#4a2e0c'], [.16, '#9a7038'], [.28, '#e8c58a'], [.42, '#755210'], [.6, '#b9825a'], [.78, '#664612'], [1, '#a5804a']];
const CRYSTAL = ['#5e3a0c', '#834e0a', '#ac7220', '#c58c3b', '#dab95a', '#ecdbad']; // the gold in the sphere's crack
const PINK = '#f0e5e3'; // Doomsday's flat background
const LOOKS = {
  // doom: white crackled marble inside the court, the flat pale pink-cream out to the edges, rough gold in two fissures
  doom: { base: '#f8f3f0', vein: '#c2afa2', out: PINK, gold: GOLD, rough: true, crackle: 1, fissures: [[[3.7, -5.6], [2.8, -3.6], [1.6, -1.2], [0.9, 0.2]], [[-4.75, -10.4], [-4.6, -8.6], [-4.75, -6.9]]], veins: 0, cracks: 0 },
  // civ: Civ VII's whiter marble everywhere (soft pink-grey clouds, faint warm veins), polished coppery gold, no cracks
  civ: { base: '#f6f2ef', vein: '#c9b6a8', cloud: '#d8cac2', out: null, gold: COPPER, crackle: 0, fissures: [], veins: 6, cracks: 0 },
  // mix: Civ's marble everywhere, Doomsday's crackle (lighter) and one fissure, champagne gold
  mix: { base: '#f7f2ef', vein: '#c9b6a8', cloud: '#d8cac2', out: null, gold: GOLD, crackle: 0.55, fissures: [[[3.7, -5.6], [2.8, -3.6], [1.6, -1.2], [0.9, 0.2]]], veins: 4, cracks: 0 },
};
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
function defs(lk) {
  const g = lk.gold.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('');
  return `<linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}">${g}</linearGradient>
    <filter id="rough" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 .55 0 0 0 0 .55 0 0 0 0 .55 1.1 0 0 0 0" result="k"/>
      <feComposite in="d" in2="k" operator="arithmetic" k1="0" k2="1" k3="0.18" k4="-0.09" result="s"/><feComposite in="s" in2="d" operator="in"/></filter>`;
}
function ground(lk) { // the marble on a canvas under the lines: clouds, faint veins, the crackle, then the gold fissures
  const cv = document.getElementById('marble'), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  if (!lk) return;
  const r = rng(7), L = COURT.half, w = COURT.W / 2; // the marble is the court itself: its edge is the outside of the lines
  const rgb = (h, a) => { const v = hex(h).map((x) => Math.round(x * 255)); return `rgba(${v[0]},${v[1]},${v[2]},${a})`; };
  if (lk.out) { c.fillStyle = lk.out; c.fillRect(0, 0, W, H); c.save(); c.beginPath(); [proj(-w, 0, -L), proj(w, 0, -L), proj(w, 0, 3), proj(-w, 0, 3)].forEach((q, k) => k ? c.lineTo(...q) : c.moveTo(...q)); c.clip(); }
  c.fillStyle = lk.base; c.fillRect(0, 0, W, H);
  const layer = () => { const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const x = o.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.lineCap = 'round'; x.lineJoin = 'round'; return x; };
  const paste = (x, f) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.filter = f; c.drawImage(x.canvas, 0, 0); c.restore(); }; // one filter for the whole layer, never per stroke
  const halo = layer(), sharp = layer();
  for (let i = 0; i < 22; i++) { const x = r() * W, y = r() * H, rr = (0.15 + r() * 0.35) * W, g = c.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, rgb(lk.cloud || lk.vein, 0.025 + r() * 0.045)); g.addColorStop(1, rgb(lk.cloud || lk.vein, 0)); c.fillStyle = g; c.fillRect(0, 0, W, H); } // soft clouds
  const vein = (x, y, a, len, wd, al, depth) => { // a faint vein that wanders and tapers, with a soft halo
    const ph = [r() * 6.3, r() * 6.3, r() * 6.3], st = 5, P = [];
    for (let d = 0; d < len; d += st) { const u = d / W; a += Math.sin(u * 9 + ph[0]) * 0.03 + Math.sin(u * 23 + ph[1]) * 0.02 + (r() - 0.5) * 0.06;
      x += Math.cos(a) * st; y += Math.sin(a) * st; P.push([x, y, wd * (0.3 + 0.7 * Math.abs(Math.sin(u * 5 + ph[2]))) * Math.min(1, d / (0.1 * len), (len - d) / (0.25 * len))]);
      if (depth < 2 && r() < 0.015) vein(x, y, a + (r() < .5 ? 1 : -1) * (0.4 + r() * 0.7), len * (0.2 + r() * 0.3), wd * 0.5, al * 0.8, depth + 1); }
    for (const [x, k, aa] of [[halo, 4, al * 0.1], [sharp, 1, al]]) { x.strokeStyle = rgb(lk.vein, aa);
      for (let i = 1; i < P.length; i++) { x.lineWidth = Math.max(0.3, P[i][2] * k); x.beginPath(); x.moveTo(P[i - 1][0], P[i - 1][1]); x.lineTo(P[i][0], P[i][1]); x.stroke(); } }
  };
  for (let i = 0; i < lk.veins; i++) { const t = r(); vein(t < .5 ? -0.05 * W : r() * W, t < .5 ? r() * H : -0.05 * H, 0.35 + r() * 0.5, (0.9 + r() * 0.8) * W, 0.8 + r() * 1.6, 0.35 + r() * 0.3, 0); }
  paste(halo, 'blur(6px)'); paste(sharp, 'blur(0.5px)');
  if (lk.crackle) { // the sphere's crackle: a net of shared, jittered corners; each edge a wobbly hairline with a light lip under it
    const cs = 0.062 * Math.max(W, H), nx = Math.ceil(W / cs) + 2, ny = Math.ceil(H / cs) + 2, V = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V.push([(i - 1 + (r() - .5) * 0.8) * cs, (j - 1 + (r() - .5) * 0.8) * cs]);
    const at = (i, j) => V[j * nx + i], edges = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (i < nx - 1 && r() < 0.82) edges.push([at(i, j), at(i + 1, j)]); if (j < ny - 1 && r() < 0.82) edges.push([at(i, j), at(i, j + 1)]);
      if (i < nx - 1 && j < ny - 1 && r() < 0.22) edges.push(r() < .5 ? [at(i, j), at(i + 1, j + 1)] : [at(i + 1, j), at(i, j + 1)]); }
    const wob = (a, b) => { const P = [a], n = 5, dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
      for (let k = 1; k < n; k++) { const t = k / n, o = (r() - .5) * 0.16 * m; P.push([a[0] + dx * t - dy / m * o, a[1] + dy * t + dx / m * o]); } P.push(b); return P; };
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [a, b] of edges) { const P = wob(a, b), al = (0.06 + r() * 0.2) * lk.crackle, lw = 0.4 + r() * 0.6;
      for (const [dy, col, aa, ww] of [[0.9, '#ffffff', al * 1.4, lw + 0.4], [0, '#8d745d', al, lw]]) { c.strokeStyle = rgb(col, Math.min(1, aa)); c.lineWidth = ww; c.beginPath();
        P.forEach((q, k) => k ? c.lineTo(q[0], q[1] + dy) : c.moveTo(q[0], q[1] + dy)); c.stroke(); } }
  }
  if (lk.fissures?.length) { const gl = layer(); for (const F of lk.fissures) fissure(c, gl, F, r); paste(gl, 'drop-shadow(0 1px 1px rgba(70,45,20,.45))'); }
  if (lk.out) c.restore();
}
function fissure(c, gl, F, r) { // a split in the marble: a dark chasm, rough gold crystals crowding both lips, gold spilling out in places
  const P = []; // the route, in court metres, subdivided and jittered, then on the screen
  for (let k = 0; k < F.length - 1; k++) for (let t = 0; t < 1; t += 0.05) { const a = F[k], b = F[k + 1]; P.push([a[0] + (b[0] - a[0]) * t + (r() - .5) * 0.12, a[1] + (b[1] - a[1]) * t]); }
  P.push(F[F.length - 1]);
  const S = P.map(([x, z]) => proj(x, 0, z)), n = S.length, Lft = [], Rgt = [], Wd = [];
  for (let i = 0; i < n; i++) { const a = S[Math.max(0, i - 1)], b = S[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, t = i / (n - 1);
    const h = (1.2 + 5.5 * Math.sin(Math.PI * t) ** 0.7) * (0.7 + 0.6 * r()); Wd.push(h);
    Lft.push([S[i][0] - dy / m * h, S[i][1] + dx / m * h, -dy / m, dx / m]); Rgt.push([S[i][0] + dy / m * h * (0.6 + 0.5 * r()), S[i][1] - dx / m * h * (0.6 + 0.5 * r()), dy / m, -dx / m]); }
  const g = c.createLinearGradient(S[0][0], S[0][1], S[n - 1][0], S[n - 1][1]); g.addColorStop(0, '#7a6a60'); g.addColorStop(.5, '#9a887c'); g.addColorStop(1, '#6d5e55');
  c.fillStyle = g; c.beginPath(); [...Lft, ...Rgt.slice().reverse()].forEach((q, k) => k ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill(); // the chasm
  const crystal = (x, y, sz) => { // a blocky crystal: a turned box, lit on top
    const a = r() * 1.6, w = sz * (0.7 + 0.6 * r()), h = sz * (0.6 + 0.6 * r()), col = CRYSTAL[Math.floor(r() ** 0.9 * CRYSTAL.length)];
    gl.save(); gl.translate(x, y); gl.rotate(a); gl.fillStyle = col; gl.fillRect(-w / 2, -h / 2, w, h);
    if (r() < 0.5) { gl.fillStyle = 'rgba(255,244,210,.55)'; gl.fillRect(-w / 2, -h / 2, w, h * 0.3); } else { gl.fillStyle = 'rgba(60,35,5,.35)'; gl.fillRect(-w / 2, h * 0.2, w, h * 0.3); }
    gl.restore(); };
  const ph = [r() * 6.3, r() * 6.3];
  for (const [side, dens, pk] of [[Lft, 1, 0], [Rgt, 0.45, 1]]) for (let i = 0; i < n - 1; i++) {
    const t = i / (n - 1), patch = Math.min(1, Math.max(0, 0.35 + Math.sin(t * 9 + ph[pk]) * 0.6 + Math.sin(t * 23 + ph[pk] * 2) * 0.35)); // gold in patches, not all along
    if (patch < 0.05) continue;
    const a = side[i], b = side[i + 1], cnt = Math.round((10 + Wd[i] * 7) * dens * patch);
    gl.strokeStyle = CRYSTAL[2]; gl.lineWidth = Wd[i] * 0.9 * patch * dens; gl.beginPath(); gl.moveTo(a[0] - a[2] * Wd[i] * 0.2, a[1] - a[3] * Wd[i] * 0.2); gl.lineTo(b[0] - b[2] * Wd[i] * 0.2, b[1] - b[3] * Wd[i] * 0.2); gl.stroke(); // the crust under the crystals
    for (let k = 0; k < cnt; k++) { const u = r(), x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, o = (r() ** 1.5) * Wd[i] * 0.8 * (r() < 0.7 ? 1 : -0.4);
      crystal(x - a[2] * o, y - a[3] * o, 1 + r() * 2.4 * Math.min(1, Wd[i] / 4)); } }
}
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function cracks(lk) { // gold-filled cracks (kintsugi) running out from the lines into the marble; each a tapering strip on the court
  if (!lk.cracks) return '';
  const r = rng(23), L = COURT.half, w = COURT.W / 2, s = COURT.Ws / 2, S = COURT.svc, out = [];
  const starts = [() => [r() < .5 ? -s : s, -L + r() * (L - 0.5)], () => [r() < .5 ? -w : w, -L + r() * (L - 0.5)], () => [-w + r() * 2 * w, -L], () => [-s + r() * 2 * s, -S], () => [0, -S + r() * S]];
  const walk = (x, z, a, n, wd) => {
    const P = [[x, z]]; for (let i = 0; i < n; i++) { a += (r() - .5) * 1.1; const l = 0.12 + r() * 0.3; x += Math.cos(a) * l; z += Math.sin(a) * l; P.push([x, z]);
      if (r() < 0.14 && n > 6) walk(x, z, a + (r() < .5 ? 1 : -1) * (0.5 + r() * 0.6), Math.floor(n * 0.4), wd * 0.6); }
    const left = [], right = [];
    for (let i = 0; i < P.length; i++) { const p = P[i], q = P[Math.min(i + 1, P.length - 1)], o = P[Math.max(i - 1, 0)], dx = q[0] - o[0], dz = q[1] - o[1], m = Math.hypot(dx, dz) || 1;
      const h = wd * (1 - i / P.length) * (0.6 + 0.4 * r()) + 0.004; left.push(proj(p[0] - dz / m * h, 0, p[1] + dx / m * h)); right.push(proj(p[0] + dz / m * h, 0, p[1] - dx / m * h)); }
    out.push(poly([...left, ...right.reverse()], 'ck'));
  };
  for (let i = 0; i < lk.cracks; i++) { const [x, z] = starts[i % starts.length](); walk(x, z, r() * Math.PI * 2, 10 + Math.floor(r() * 14), lk.rough ? 0.05 : 0.03); }
  return out.join('');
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
  const lk = LOOKS[look];
  ground(lk);
  svg.innerHTML = lk ? `<defs>${defs(lk)}</defs><g class="ink"${lk.rough ? ' filter="url(#rough)"' : ''}>${cracks(lk)}${lines()}${net()}</g>` : lines() + net();
  const { half: L, Ws, svc: S } = COURT, s = Ws / 2;
  place(document.querySelector('.bio'), -s + LW + ROOM.side, s - LW - ROOM.side, -L + BW + ROOM.top, -S - LW / 2 - ROOM.bottom);
  place(document.querySelector('.pj'), -s + LW + ROOM.pad, -LW / 2 - ROOM.pad, -S + LW + ROOM.pad, -ROOM.pad);
  fitScreens();
}
const root = document.documentElement, KEY = 'tennix.site.theme', LKEY = 'tennix.site.look';
let look = 'bw';
try { look = localStorage.getItem(LKEY) || 'bw'; } catch (e) {}
{ const q = new URLSearchParams(location.search).get('look'); if (q) look = q; }
if (!LOOKS[look]) look = 'bw';
const setLook = (k) => { look = k; root.dataset.look = k; for (const b of document.querySelectorAll('.looks button')) b.classList.toggle('on', b.dataset.k === k);
  try { localStorage.setItem(LKEY, k); } catch (e) {} draw(); };
for (const b of document.querySelectorAll('.looks button')) b.addEventListener('click', () => setLook(b.dataset.k));
root.dataset.look = look; for (const b of document.querySelectorAll('.looks button')) b.classList.toggle('on', b.dataset.k === look);
try { const t = localStorage.getItem(KEY); if (t) root.dataset.theme = t; } catch (e) {}
document.querySelector('.theme').addEventListener('click', () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem(KEY, root.dataset.theme); } catch (e) {} });
addEventListener('resize', draw); document.fonts.ready.then(draw); draw();
