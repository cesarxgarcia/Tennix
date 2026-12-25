// The ball's skin: its colour, a thick white seam (the real ball's curve) and a CG logo,
// painted on an equirectangular canvas so the spin reads. Shared by the wireframe and paint views.
// The seam: a closed curve on the sphere, turned so the clear patch for the logo sits on the
// equator. Returns its points (unit vectors) and the logo's place (u, v in 0..1 of the
// equirectangular map, as three.js lays a sphere out).
let MODEL = null;
export function seamModel() {
  if (MODEL) return MODEL;
  const seamPts = (swap) => { const b = 0.25, a = 1 - b, z = 2 * Math.sqrt(a * b), p = [];
    for (let i = 0; i < 240; i++) { const t = i / 240 * Math.PI * 2, v = [a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), z * Math.sin(2 * t)];
      const n = Math.hypot(...v); p.push((swap ? [v[0], v[2], v[1]] : v).map((x) => x / n)); } return p; };
  const dirOf = (px, py, ww, hh) => { const th = (py + 0.5) / hh * Math.PI, ph = (px + 0.5) / ww * Math.PI * 2;
    return [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]; };
  const near = (pts, d) => { let m = -2; for (const q of pts) { const c = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; if (c > m) m = c; } return Math.acos(Math.min(1, m)); };
  let best = null;
  for (const swap of [false, true]) { const pts = seamPts(swap); let far = { d: -1 };
    for (let py = 4; py < 64; py += 4) for (let px = 0; px < 128; px += 4) { const d = near(pts, dirOf(px, py, 128, 64)); if (d > far.d) far = { d, px, py }; }
    const lat = Math.abs(far.py / 64 - 0.5); if (!best || lat < best.lat) best = { pts, far, lat }; }
  return (MODEL = { pts: best.pts, u: best.far.px / 128, v: best.far.py / 64 });
}

export function paintSkin(cv, hex, ink = '#16181d') {
  const W = 1024, H = 512, w = 512, h = 256, SEAM = 0.1; // seam half-width, radians
  // the seam: a closed curve on the sphere; turned so the clear patch for the logo sits on the equator
  const seamPts = (swap) => { const b = 0.25, a = 1 - b, z = 2 * Math.sqrt(a * b), p = [];
    for (let i = 0; i < 240; i++) { const t = i / 240 * Math.PI * 2, v = [a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), z * Math.sin(2 * t)];
      p.push(swap ? [v[0], v[2], v[1]] : v); } return p; };
  const dirOf = (px, py, ww, hh) => { const th = (py + 0.5) / hh * Math.PI, ph = (px + 0.5) / ww * Math.PI * 2;
    return [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]; };
  const near = (pts, d) => { let m = -2; for (const q of pts) { const c = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; if (c > m) m = c; } return Math.acos(Math.min(1, m)); };
  let best = null;
  for (const swap of [false, true]) { const pts = seamPts(swap); let far = { d: -1 };
    for (let py = 4; py < 64; py += 4) for (let px = 0; px < 128; px += 4) { const d = near(pts, dirOf(px, py, 128, 64)); if (d > far.d) far = { d, px, py }; }
    const lat = Math.abs(far.py / 64 - 0.5); if (!best || lat < best.lat) best = { pts, far, lat }; }
  const small = document.createElement('canvas'); small.width = w; small.height = h;
  const sg = small.getContext('2d'), img = sg.createImageData(w, h);
  const hx = parseInt(hex.slice(1), 16), yb = [hx >> 16 & 255, hx >> 8 & 255, hx & 255];
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const d = near(best.pts, dirOf(px, py, w, h)), k = Math.min(1, Math.max(0, (SEAM - d) / 0.02 + 0.5)), o = (py * w + px) * 4; // soft edge
    for (let c = 0; c < 3; c++) img.data[o + c] = Math.round(yb[c] + (255 - yb[c]) * k);
    img.data[o + 3] = 255;
  }
  sg.putImageData(img, 0, 0);
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(small, 0, 0, W, H);
  // the logo, on the clear patch (and its twin on the far side)
  g.fillStyle = ink; g.font = '800 72px Geist, Inter, Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lx = best.far.px / 128 * W, ly = best.far.py / 64 * H;
  for (const x of [lx, (lx + W / 2) % W]) g.fillText('CXG', x, ly);
  // where the two logos sit on the ball (unit directions in the ball's own frame, as three.js maps a sphere)
  cv.cgDirs = [lx, (lx + W / 2) % W].map((x) => { const ph = x / W * Math.PI * 2, th = ly / H * Math.PI; return [-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]; });
  return cv;
}
