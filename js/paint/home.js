// The home on the last frame: the loop held still on the fast court from above, and his bio laid on the
// court under the far baseline (the cxg home's header: photo, name, the bio). The copy sits on a flat
// sheet the size of the back court (1 px = 1 cm), set onto the court plane with the camera's own
// perspective, so it lies on the court like paint. Click the words to edit them; they save to paint.json.
import * as THREE from 'three';
import { el } from '../ui.js';

export const HOME_DEFAULTS = {
  on: false, // the loop held on its last frame, the bio on the court
  ink: '#0d2a4f', // the court's deep navy, darker
  lead: '#0a1f3b',
  painted: 0.85, // how much of the court shows through the ink (multiply), 0 = flat ink on top
  top: 0.45, // m from the inside of the far baseline to the top of the copy
  side: 0.45, // m in from each singles sideline
  size: 1, // the copy's size
  photo: 1, // the photo's size
  name: 'Cesar Garcia',
  bold: 'Founding designer, twice.',
  body: 'I started as a developer, then moved through graphic design and advertising. Now I’ve come full circle, with a decade in product. I work closely with engineering, solving hard problems in elegant, simple ways that humans understand. I’ve shipped to millions across multiple markets.',
};

// the projective map from a w x h sheet onto four screen points (top-left, top-right, bottom-right, bottom-left)
function sheetMatrix(w, h, p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
}

export class Home {
  constructor(frame, cam, COURT, P, save) {
    this.frame = frame; this.cam = cam; this.C = COURT; this.P = P; this.save = save;
    const FONT = new FontFace('TennixInter', "url('assets/fonts/Inter-var.woff2')", { weight: '100 900' });
    FONT.load().then((f) => document.fonts.add(f)).catch(() => {});
    this.root = el('div', 'phome', frame);
    this.sheet = el('div', 'psheet words', this.root);
    this.photo = el('div', 'psheet pic', this.root); // the same sheet again, only the photo showing: a transformed sheet can't multiply its words into the court and keep its photo a photo
    const row = el('div', 'hrow', this.sheet);
    this.img = el('img', 'me', row); this.img.src = 'assets/home/cesar.webp'; this.img.alt = 'Cesar Garcia';
    this.h1 = el('h1', null, row);
    const p = el('p', null, this.sheet);
    this.b = el('b', null, p); p.append(' '); this.body = el('span', null, p);
    for (const [node, k] of [[this.h1, 'name'], [this.b, 'bold'], [this.body, 'body']]) {
      node.contentEditable = 'plaintext-only'; node.spellcheck = false; node.textContent = P.home[k];
      node.addEventListener('input', () => { P.home[k] = node.textContent.trim(); this.save(); });
      node.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); node.blur(); } });
    }
    this.photo.append(row.cloneNode(true), p.cloneNode(true)); this.photo.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
    this.v = new THREE.Vector3(); this.key = '';
  }
  // where a court point lands in the frame, in CSS px
  px(x, z) { this.v.set(x, 0, z).project(this.cam); return [(this.v.x + 1) / 2 * this.frame.clientWidth, (1 - this.v.y) / 2 * this.frame.clientHeight]; }
  update() {
    const H = this.P.home; this.root.style.display = H.on ? '' : 'none'; if (!H.on) return;
    const C = this.C, bw = this.P.court.baseW, xl = -C.Ws / 2 + this.P.court.lineW + H.side, xr = -xl;
    const zt = -C.half + bw + H.top, zb = -C.svc - this.P.court.lineW / 2 - 0.2; // the copy runs from under the baseline to just short of the service line
    const w = Math.round((xr - xl) * 100), h = Math.round((zb - zt) * 100);
    const m = sheetMatrix(w, h, [this.px(xl, zt), this.px(xr, zt), this.px(xr, zb), this.px(xl, zb)]);
    const key = [m, JSON.stringify(H)].join('|'); if (key === this.key) return; this.key = key;
    for (const sh of [this.sheet, this.photo]) { const s = sh.style;
      s.width = w + 'px'; s.height = h + 'px'; s.transform = m;
      s.setProperty('--ink', H.ink); s.setProperty('--lead', H.lead); s.setProperty('--k', H.size); s.setProperty('--ph', H.photo); }
    this.sheet.style.mixBlendMode = H.painted > 0 ? 'multiply' : 'normal'; this.sheet.style.opacity = 1 - 0.35 * H.painted; // the words soak into the court
    const q = this.photo.querySelectorAll('h1, b, span'); q[0].textContent = H.name; q[1].textContent = H.bold; q[2].textContent = H.body; // the photo's sheet lays out as the words'
  }
}
