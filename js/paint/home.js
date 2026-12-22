// The home on the last frame: the loop held still on the fast court from above, with
// 1. the cxg home header (photo, name, bio) under the far baseline, fitted to the back court;
// 2. the Confirmo card from the cxg home (its two coded screens, company, role, title) in the left service box.
// Each sits on a flat sheet laid onto the court plane with the camera's own perspective (the bio's sheet:
// 1 px = 1 cm of court). The bio's words are multiplied into the court; the photo is a decal on the court
// itself, so the clay thrown at the bounce lands on it; the card is a card. Click any words to edit them;
// they save to paint.json.
import * as THREE from 'three';
import { el } from '../ui.js';

export const HOME_DEFAULTS = {
  on: false, // the loop held on its last frame, the home on the court
  ink: '#0d2a4f', // the court's deep navy, darker
  lead: '#0a1f3b',
  painted: 0.85, // how much of the court shows through the bio's words (multiply), 0 = flat ink on top
  top: 0.45, // m from the inside of the far baseline to the top of the bio
  bottom: 0.45, // m the bio keeps clear of the service line
  side: 0.45, // m in from each singles sideline
  size: 1, // the bio's size, 1 = fitted to the back court
  photo: 1, // the photo's size, against the name
  name: 'Cesar Garcia',
  bold: 'Founding designer, twice.',
  body: 'I started as a developer, then moved through graphic design and advertising. Now I’ve come full circle, with a decade in product. I work closely with engineering, solving hard problems in elegant, simple ways that humans understand. I’ve shipped to millions across multiple markets.',
  card: true, // the Confirmo card in the left service box
  cardIn: 0.3, // m in from the service box's lines
  cardNet: 0.5, // m it keeps clear of the net
  cfCo: 'Confirmo',
  cfRole: 'Principal Product Designer',
  cfT1: '3x payment success.',
  cfT2: '$135M recovered.',
};

// the projective map from a w x h sheet onto four screen points (top-left, top-right, bottom-right, bottom-left)
function sheetMatrix(w, h, p) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${hh / h},0,0,1,0,${x0},${y0},0,1)`;
}
const CARD_W = 349; // the cxg home card's width, px

export class Home {
  constructor(frame, cam, scene, COURT, P, save) {
    this.frame = frame; this.cam = cam; this.C = COURT; this.P = P; this.save = save;
    for (const fam of ['TennixInter', 'CX Inter']) new FontFace(fam, "url('assets/fonts/Inter-var.woff2')", { weight: '100 900' }).load().then((f) => { document.fonts.add(f); this.key = ''; }).catch(() => {});
    this.root = el('div', 'phome', frame);

    // the bio
    this.sheet = el('div', 'psheet words', this.root);
    this.box = el('div', 'pbio', this.sheet);
    const row = el('div', 'hrow', this.box);
    this.ph = el('div', 'me', row); // the photo's place; the photo itself is on the court
    const h1 = el('h1', null, row); h1.dataset.k = 'name';
    const p = el('p', null, this.box);
    el('b', null, p).dataset.k = 'bold'; p.append(' '); el('span', null, p).dataset.k = 'body';

    // the Confirmo card, as on the cxg home
    this.card = el('div', 'pcard', this.root);
    const stage = el('div', 'cstage', this.card); this.set = el('div', 'set', stage);
    fetch('assets/home/confirmo-screens.html').then((r) => r.text()).then((t) => { this.set.setHTMLUnsafe(t); this.key = ''; });
    const txt = el('div', 'txt', this.card), who = el('p', 'who', txt);
    el('span', 'rr co', who).dataset.k = 'cfCo'; el('span', 'rr', who).dataset.k = 'cfRole';
    const h2 = el('h2', null, txt); el('span', null, h2).dataset.k = 'cfT1'; h2.append(' '); el('em', null, h2).dataset.k = 'cfT2';

    for (const node of this.root.querySelectorAll('[data-k]')) {
      const k = node.dataset.k;
      node.contentEditable = 'plaintext-only'; node.spellcheck = false; node.textContent = P.home[k];
      node.addEventListener('input', () => { P.home[k] = node.textContent.trim(); this.save(); });
      node.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); node.blur(); } });
    }

    // the photo, printed on the court: drawn under the clay that lands on it
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    this.photoTex = new THREE.CanvasTexture(cv); this.photoTex.colorSpace = THREE.SRGBColorSpace; this.photoTex.anisotropy = 8;
    const img = new Image(); img.src = 'assets/home/cesar.webp';
    img.onload = () => { const g = cv.getContext('2d'); g.beginPath(); g.arc(256, 256, 256, 0, 7); g.clip(); g.drawImage(img, 0, 0, 512, 512); this.photoTex.needsUpdate = true; };
    this.photo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.photoTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.photo.rotation.x = -Math.PI / 2; this.photo.position.y = 0.0015; this.photo.renderOrder = 1; this.photo.visible = false; scene.add(this.photo);

    this.v = new THREE.Vector3(); this.key = '';
  }
  // where a court point lands in the frame, in CSS px
  px(x, z) { this.v.set(x, 0, z).project(this.cam); return [(this.v.x + 1) / 2 * this.frame.clientWidth, (1 - this.v.y) / 2 * this.frame.clientHeight]; }
  rect(x0, z0, x1, z1) { return [this.px(x0, z0), this.px(x1, z0), this.px(x1, z1), this.px(x0, z1)]; }
  update() {
    const H = this.P.home, C = this.C, lw = this.P.court.lineW;
    this.root.style.display = H.on ? '' : 'none'; this.photo.visible = H.on && H.photo > 0; if (!H.on) return;
    const key = [this.frame.clientWidth, this.frame.clientHeight, this.cam.position.toArray(), this.cam.quaternion.toArray(), this.cam.fov, JSON.stringify(H), lw, this.P.court.baseW].join('|');
    if (key === this.key) return; this.key = key;
    this.cam.updateMatrixWorld(); // the camera was just placed; its matrices only update at render

    // the bio: the back court between the singles lines, under the baseline to short of the service line
    const xl = -C.Ws / 2 + lw + H.side, xr = -xl, zt = -C.half + this.P.court.baseW + H.top, zb = -C.svc - lw / 2 - H.bottom;
    const w = Math.round((xr - xl) * 100), h = Math.round((zb - zt) * 100), s = this.sheet.style;
    s.width = w + 'px'; s.height = h + 'px'; s.transform = sheetMatrix(w, h, this.rect(xl, zt, xr, zb));
    s.setProperty('--ink', H.ink); s.setProperty('--lead', H.lead); s.setProperty('--ph', H.photo);
    s.mixBlendMode = H.painted > 0 ? 'multiply' : 'normal'; s.opacity = 1 - 0.35 * H.painted; // the words soak into the court
    // fitted: the biggest size at which the bio fills the back court's height, then the Copy size on top
    let k = 1; for (let i = 0; i < 6; i++) { s.setProperty('--k', k); const ch = this.box.offsetHeight; if (!ch) break; k *= Math.pow(h / ch, 0.8); }
    for (let i = 0; i < 20 && this.box.offsetHeight > h; i++) { k *= 0.985; s.setProperty('--k', k); }
    s.setProperty('--k', k * H.size);
    const d = this.ph.offsetWidth / 100; // the photo on the court where its place is
    this.photo.scale.set(d, d, 1); this.photo.position.x = xl + this.ph.offsetLeft / 100 + d / 2; this.photo.position.z = zt + (this.ph.offsetTop + this.box.offsetTop) / 100 + d / 2;

    // the card: the left service box, inside its lines, clear of the net; the card at its own proportions, centred
    this.card.style.display = H.card ? '' : 'none';
    if (H.card) {
      const c = this.card.style; c.width = CARD_W + 'px'; c.transform = 'none';
      for (const ph of this.set.querySelectorAll('.cph')) { const ci = ph.querySelector('.cs-in'); if (ci) ci.style.transform = `scale(${ph.offsetWidth / 402})`; }
      const ch = this.card.offsetHeight, a = CARD_W / ch;
      const bx0 = -C.Ws / 2 + lw + H.cardIn, bx1 = -lw / 2 - H.cardIn, bz0 = -C.svc + lw / 2 + H.cardIn, bz1 = -H.cardNet;
      let cw = bx1 - bx0, chm = bz1 - bz0; if (cw / chm > a) cw = chm * a; else chm = cw / a;
      const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
      c.transform = sheetMatrix(CARD_W, ch, this.rect(cx - cw / 2, cz - chm / 2, cx + cw / 2, cz + chm / 2));
    }
  }
}
