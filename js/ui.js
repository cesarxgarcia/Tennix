// Panel helpers. Number fields: type a value, use ↑/↓ (Shift ×10, Alt ×0.1), or drag the
// label sideways to scrub.

export function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

export class Panel {
  constructor(root, { onLive, onCommit }) { this.root = root; this.items = []; this.onLive = onLive; this.onCommit = onCommit; }
  section(title, parent = this.root) { const s = el('section', 'sec', parent); el('h3', null, s, title); return s; }
  num(parent, label, o) {
    const row = el('div', 'row', parent), lab = el('span', 'lab scrub', row, label);
    const inp = el('input', 'num', row);
    inp.type = 'text'; inp.inputMode = 'decimal'; inp.spellcheck = false;
    el('span', 'unit', row, o.unit || '');
    const d = o.digits ?? 2, step = o.step ?? 0.01;
    const show = () => { const v = o.get(); inp.value = v == null || !isFinite(v) ? '–' : v.toFixed(d); };
    const setV = (v) => {
      if (!isFinite(v)) return;
      if (o.min != null) v = Math.max(o.min, v);
      if (o.max != null) v = Math.min(o.max, v);
      o.set(v); this.onLive();
    };
    inp.addEventListener('change', () => { setV(parseFloat(inp.value)); this.onCommit(); show(); });
    inp.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const m = e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
        setV(o.get() + (e.key === 'ArrowUp' ? 1 : -1) * step * m); show(); this.onCommit();
      }
      if (e.key === 'Enter') inp.blur();
    });
    lab.addEventListener('pointerdown', (e) => {
      lab.setPointerCapture(e.pointerId);
      const x0 = e.clientX, v0 = o.get();
      const mv = (ev) => { const m = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1; setV(v0 + (ev.clientX - x0) * step * m); show(); };
      const up = () => { lab.removeEventListener('pointermove', mv); lab.removeEventListener('pointerup', up); this.onCommit(); };
      lab.addEventListener('pointermove', mv); lab.addEventListener('pointerup', up);
    });
    this.items.push(() => { if (document.activeElement !== inp) show(); });
    show();
    return row;
  }
  readout(parent, label, fn) {
    const row = el('div', 'row ro', parent);
    el('span', 'lab', row, label);
    const v = el('span', 'val', row);
    this.items.push(() => { const r = fn(); v.textContent = r.text ?? r; v.className = 'val' + (r.warn ? ' warn' : ''); });
    return row;
  }
  check(parent, label, o) {
    const row = el('label', 'row chk', parent), inp = el('input', null, row);
    inp.type = 'checkbox';
    el('span', 'lab', row, label);
    inp.addEventListener('change', () => { o.set(inp.checked); this.onLive(); this.onCommit(); });
    this.items.push(() => { inp.checked = !!o.get(); });
    return row;
  }
  color(parent, label, o) {
    const row = el('label', 'row col', parent);
    el('span', 'lab', row, label);
    const inp = el('input', null, row), hex = el('span', 'unit hex', row);
    inp.type = 'color';
    inp.addEventListener('input', () => { o.set(inp.value); hex.textContent = inp.value; this.onLive(); });
    inp.addEventListener('change', () => this.onCommit());
    this.items.push(() => { inp.value = o.get(); hex.textContent = o.get(); });
    return row;
  }
  seg(parent, label, opts, o) { // one of a few choices
    const row = el('div', 'row', parent); el('span', 'lab', row, label);
    const g = el('span', 'seg', row), bs = opts.map(([v, t]) => { const b = el('button', null, g, t); b.addEventListener('click', () => { o.set(v); this.onLive(); this.onCommit(); this.refresh(); }); return [v, b]; });
    this.items.push(() => { for (const [v, b] of bs) b.classList.toggle('on', o.get() === v); });
    return row;
  }
  btn(parent, label, fn, cls = '') { const b = el('button', 'btn ' + cls, parent, label); b.addEventListener('click', fn); return b; }
  note(parent, text) { return el('p', 'note', parent, text); }
  refresh() { for (const f of this.items) f(); }
}
