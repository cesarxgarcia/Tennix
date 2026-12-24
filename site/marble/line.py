# One court line as a deep cut in the marble, after the split in the Doomsday globe, modelled at 1.5 mm so the breaking is
# real shapes. Under a thin white skin it is mostly brown earth and rock, with whole chunks of solid gold among it.
# The cut broke it open: one dark rift runs along it, wandering and gaping, and the rock cleaves down to it in uneven steps, each face tipped its own way; bits of the
# white skin are left along the edges.
# The line's edges follow the rule but are worn: a few millimetres of give, a chip here and there, and a rounded lip in the marble (his
# call 12-23: ruled ones looked like vectors). It is a hole and lit as one: a single sun from the lower left of the page, so the near
# and left rims fall into shadow and throw it into the cut, and the far and right rims catch the light. TURN=1 for the lines that
# run away from the camera, whose picture is turned; ENDS=both|end for a line with a free end. The picture carries MAR of marble
# around the line (cutout.py turns that into the rim's light and shade over the slab).
# The image holds the line alone, edge to edge, so the page lays it on the slab with no seam.
# Run: ~/Applications/Blender.app/Contents/MacOS/Blender -b -P site/marble/line.py -- <out.png> <length m> <width m> [px a metre] [seed] [from m] [to m]
# How much gold shows depends on the light, so first render the line with every chunk gold (LIT=make, 500 px a metre), then
# hand that picture to the real render (LIT=<that png>), which takes chunks until what shows is the amount he picked.
# The court's lines (length, width, seed), BARE=1, 600 px a metre, 0.0007 between vertices, through cutout.py to line-<name>.webp:
# baseline 10.97 0.10 1 ENDS=both, service 8.16 0.05 5; and TURN=1 (cutout "turn"): side-l 12.6 0.05 2, single-l 12.6 0.05 3,
# single-r 12.6 0.05 4, side-r 12.6 0.05 6, centre 7.165 0.05 7, mark 0.115 0.05 8 ENDS=end.
import bpy, sys, math, os
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
OUT, LEN, WID = a[0], float(a[1]), float(a[2]); PPM = float(a[3]) if len(a) > 3 else 400; SEED = int(a[4]) if len(a) > 4 else 1
FROM = float(a[5]) if len(a) > 5 else 0.0; TO = float(a[6]) if len(a) > 6 else LEN
PAD = 0.02  # the slab's top carries on 2 cm either side, for its shadow and its bounce
FINE = float(a[7]) if len(a) > 7 and a[7] != 'dry' else 0.0011  # m between vertices: 0.0003 for a close-up or a final tile
LIT, TURN, ENDS = os.environ.get('LIT', ''), os.environ.get('TURN'), os.environ.get('ENDS', '')
MAR = 0.0 if LIT == 'make' else 0.010; M0, M1 = (MAR if ENDS == 'both' else 0.0), (MAR if ENDS else 0.0)
def lit():  # 1 where gold in that spot catches enough light to show, from the all-gold render
    im = bpy.data.images.load(os.path.abspath(LIT)); im.colorspace_settings.name = 'sRGB'; w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1, :, :3] * 255
    c = a[np.clip((V / WID * h).astype(int), 0, h - 1), np.clip((U / LEN * w).astype(int), 0, w - 1)]; mx = c.max(-1); return ((mx > 110) & ((mx - c.min(-1)) > 0.30 * mx)).astype(float)
def window(l0, l1, res):
    global U, V, nu, nv
    nu, nv = int((l1 - l0) / res) + 1, int((WID + 2 * PAD) / res) + 1
    U, V = np.meshgrid(l0 + np.arange(nu) * res, -PAD + np.arange(nv) * res)  # rows = across, columns = along

def noise(f, seed, X=None, Y=None):  # smooth value noise 0..1, f a metre
    X = U if X is None else X; Y = V if Y is None else Y
    g = np.random.default_rng(seed * 97 + SEED).random((int((LEN + 2) * f) + 4, int(2 * f) + 4)); p, q = (X + 0.5) * f, (Y + 0.5) * f
    i, j = p.astype(int), q.astype(int); s, t = p - i, q - j; s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t)
    return (g[i, j] * (1 - s) + g[i + 1, j] * s) * (1 - t) + (g[i, j + 1] * (1 - s) + g[i + 1, j + 1] * s) * t
def cells(size, seed, stretch=1.0):  # Voronoi: distance to the nearest edge (in cells), each cell's value and its centre across
    r = np.random.default_rng(seed * 97 + SEED); A, B = int((LEN + 1) / (size * stretch)) + 6, int(1.0 / size) + 6
    jx, jy, val = r.random((A, B)), r.random((A, B)), r.random((A, B)); wob = 0.07
    p = (U + 0.3) / (size * stretch) + 2 + wob * (noise(60, seed + 5) - 0.5); q = (V + 0.3) / size + 2 + wob * (noise(60, seed + 6) - 0.5)
    ip, iq = p.astype(int), q.astype(int); f1 = np.full(U.shape, 9.0); f2 = f1.copy(); idv = np.zeros(U.shape); cy = np.zeros(U.shape); cx = np.zeros(U.shape)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            m, n = ip + di, iq + dj; x, y = m + jx[m, n], n + jy[m, n]; d = np.hypot(x - p, y - q); k = d < f1
            f2 = np.where(k, f1, np.minimum(f2, d)); f1 = np.where(k, d, f1); idv = np.where(k, val[m, n], idv); cy = np.where(k, (y - 2) * size - 0.3, cy); cx = np.where(k, (x - 2) * size * stretch - 0.3, cx)
    return (f2 - f1) * 0.5, idv, cx, cy

DEPTH = 0.17 * (WID / 0.1) ** 0.8  # deeper than it is wide, so what lies low only gets a hint of light
CRUST = 0.006  # white marble is only a skin over the gold: whatever broke off lower than this shows gold
def build(ks=None):
    kw = (WID / 0.1) ** 0.4
    def worn(sd, p):  # how far in (+) or out (-) an edge stands from the rule, along p: a slow drift, a grain, some chips out and a few spurs in
        q = lambda f, k: noise(f, sd * 10 + k, p, p * 0) - 0.5
        return kw * (0.0050 * q(13, 1) + 0.0042 * q(41, 2) + 0.0026 * q(120, 3) + 0.0014 * q(330, 4) - 0.0085 * np.clip((q(17, 5) - 0.17) / 0.2, 0, 1) * (0.7 + q(75, 6)) + 0.0050 * np.clip((q(21, 7) - 0.24) / 0.2, 0, 1))
    away = np.minimum(V - worn(61, U), WID - worn(62, U) - V)  # m from the nearest edge, + inside
    if ENDS: away = np.minimum(away, LEN - worn(63, V + 0.3) - U)
    if ENDS == 'both': away = np.minimum(away, U - worn(64, V + 0.3))
    inside = away > 0
    k0 = (WID / 0.1) ** 0.5
    def broken(size, seed, tilt, long=1.25):  # solid gold cleaved into chunks: each a flat face tipped its own way, dropped its own amount
        e, i, x, y = cells(size, seed, long); g = (i * 7.0 % 1) * 6.283; t = tilt * (0.35 + 0.65 * (i * 13.0 % 1))
        return e, i, x, y, t * (np.cos(g) * (U - x) / long + np.sin(g) * (V - y))
    # one rift runs along the line, wandering side to side, gaping here and closing to a hairline there
    mid = lambda x: WID * (0.5 + 0.42 * (noise(3.3, 41, x, x * 0) - 0.5) * 2 * 0.8 + 0.16 * (noise(17, 42, x, x * 0) - 0.5) + 0.06 * (noise(55, 43, x, x * 0) - 0.5))
    gape = lambda x: WID * 0.43 * np.clip((noise(2.1, 44, x, x * 0) * 0.7 + noise(9, 47, x, x * 0) * 0.3 - 0.29) / 0.35, 0, 1) ** 1.2
    e1, i1, x1, y1, f1 = broken(0.056 * k0, 11, 0.60, 2.9)  # the big breaks, long with the line
    e2, i2, x2, y2, f2 = broken(0.030 * k0, 12, 0.62, 3.0)  # most broken again
    e3, i3, x3, y3, f3 = broken(0.013 * k0, 13, 0.45, 3.0)  # and chipped in places
    sub, chip = i1 > 0.40, noise(11, 48) > 0.68  # long cuts, few pieces; chipped only here and there
    r1, r2 = np.abs(y1 - mid(x1)) / WID, np.abs(y2 - mid(x2)) / WID  # how far each chunk stands from the rift
    r = np.where(sub, r2, r1); step = np.where(sub, 0.6 * i2 + 0.4 * i1, i1)
    drop = DEPTH * (0.62 * np.exp(-r / 0.17) * (0.45 + 1.1 * step) + 0.46 * (step - 0.32) * np.exp(-r / 0.6))  # chunks step down toward it, unevenly
    H = -np.clip(drop, 0.001, DEPTH) + f1 * 0.8 + np.where(sub, f2, 0) + np.where(chip, f3 + DEPTH * 0.07 * (i3 - 0.5), 0)
    # what the faces have instead of facets: a grain along the cut, as stone splits, a slow swell and a fine tooth
    lay = lambda f, sd, st: noise(f, sd, U / st, V + 0.06 * (noise(5, 121) - 0.5)) - 0.5
    H = H + 0.007 * (noise(19, 125) - 0.5)
    grain = 0.0085 * lay(75, 122, 7) + 0.0045 * lay(190, 123, 9) + 0.0022 * lay(430, 124, 8) + 0.0010 * (noise(700, 126) - 0.5)  # laid on the earth only
    crease = 0.010 * np.abs(lay(34, 127, 4.5)) + 0.0035 * np.abs(lay(85, 128, 5))  # gold tears smooth, with a few long soft creases
    opened = (e1 < 0.026 * np.clip(1.7 * noise(24, 49) - 0.45, 0, 1) + 0.010 * (noise(210, 53) - 0.5)) & (noise(13, 54) > 0.45)  # a few of the seams between the big breaks opened into cracks
    H = H - 0.22 * opened
    dr = np.abs(V - mid(U)) - gape(U) * (0.6 + 0.8 * np.where(sub, i2, i1))
    # the rift goes down a metre in three more broken levels, each set further in and darker, to a floor of plain dark
    e4, i4, x4, y4, f4 = broken(0.015 * k0, 14, 0.8, 4.5)
    t = np.clip(-dr / (0.80 * gape(U) + 0.003), 0, 1); lev = np.where(dr < 0, 1 + np.floor(np.clip(t + 0.34 * (i4 - 0.5), 0, 0.999) * 4), 0).astype(int)
    LEVEL = np.array([0, 0.15, 0.27, 0.42, 1.0])
    H = np.where(dr < 0, np.minimum(H, -LEVEL[lev] * (0.88 + 0.24 * i4) + f4 + 0.006 * (noise(60, 50) - 0.5)), H)
    H = np.clip(H, -1.1, -0.0015); d2 = np.clip(np.minimum(y2, WID - y2), 0, WID / 2) / (WID / 2)
    skin = inside & (H > -CRUST * (0.6 + 0.8 * noise(60, 46))) & (d2 < 0.27)
    if os.environ.get('BARE'):  # for the page: there the white bits melt into the slab and the edge looks nibbled, so they are broken off a little lower
        H = np.where(skin, np.minimum(H, -0.012) - 0.010 * noise(14, 151), H); skin = skin & False; H = np.minimum(H, -0.018 - 0.010 * noise(19, 152))  # nothing in it stands level with the marble: it is a hole, and its rim throws a shadow in
        # the marble's own cut face, sloping down inside the edge: broad here, gone there; the sun finds it on the far side and misses it on the near one
        face = kw * 0.0098 * np.clip(0.25 + 1.5 * (noise(9, 154) * 0.6 + noise(48, 155) * 0.4 - 0.18), 0, 1.35) + 0.0012 * (noise(260, 156) - 0.5)
        skin = inside & (away < face) & ~opened; H = np.where(skin, -0.003 - 0.026 * np.clip(away / np.maximum(face, 1e-4), 0, 1) ** 1.2 - 0.004 * noise(150, 157), H)
    H = np.where(inside, H, -0.0045 * (0.45 + 1.1 * noise(26, 153)) * np.exp(np.minimum(away, 0) / 0.0036))  # the lip, worn round
    # what the break shows is mostly earth: brown rock and soil. Gold is in it as whole chunks, solid through, among the
    # earth ones: some of the big breaks, and some of the smaller pieces of the others; a little denser here than there
    hash1, hash2 = (i1 * 57.31) % 1, (i2 * 91.73) % 1
    rich = 0.75 + 0.75 * np.clip((noise(1.5, 101, x1, y1 * 0) - 0.30) / 0.4, 0, 1)
    wall1, wall2 = np.exp(-(r1 / 0.20) ** 2), np.exp(-(r2 / 0.17) ** 2)  # it gathers along the rift's walls, as on the globe
    lean = np.clip(drop / DEPTH / 0.34, 0.22, 1.0)  # rarer near the top: most of it lies down in the cut, a few pieces come up into the light
    onwall = inside & ~skin & (lev > 0) & (lev < 4) & ((i4 * 37.7) % 1 < 0.40 * np.clip(0.4 + 1.6 * (noise(4, 131) - 0.3), 0.3, 1.3))  # gold in the walls themselves, seen only edge-on and in shadow
    run = np.clip((noise(5.5, 141) * 0.6 + noise(21, 142) * 0.4 - 0.36) / 0.30, 0, 1); fray = 0.45 + 1.1 * noise(160, 143)
    trail = ((e1 < 0.030 * run * fray) | (sub & (e2 < 0.040 * run * fray)) | ((lev > 0) & (lev < 4) & (e4 < 0.045 * run * fray)))
    # His pick (12-23): midway between two stretches he compared. What counts is the gold that shows, not all there is:
    # measured on the renders, most of it shows near the top and next to none below 12 cm. Whole chunks are taken or left,
    # likeliest first, so that what shows stays level at SHOW all along the line.
    SHOW = 0.112; can = inside & ~skin & (dr > 0); odds1, odds2 = (0.05 + 0.62 * wall1) * rich * lean, (0.10 + 0.62 * wall2) * rich * lean
    if not ks and LIT == 'make': return {0: np.unique(i1), 1: np.unique(i2)}
    if not ks:
        seen = lit() if LIT else np.interp(-H, [0, 0.03, 0.045, 0.065, 0.095, 0.13, 0.20], [0.68, 0.66, 0.58, 0.30, 0.07, 0.05, 0]); fixed = (onwall | trail) & inside & ~skin & ~opened
        seen = np.where(trail, 0.5 * seen, seen)  # a trail between two dark rocks catches about half of what it does among gold
        cm = np.clip(((U + PAD) / 0.02).astype(int), 0, None); n = cm.max() + 1; full = np.maximum(np.bincount(cm[inside], minlength=n), 1)
        x = np.arange(n) * 0.02; G = np.exp(-((x[:, None] - x[None]) / 0.22) ** 2 / 2); G /= G.sum(1, keepdims=True)
        level = G @ (np.bincount(cm[fixed], seen[fixed], minlength=n) / full) - SHOW; pieces = []
        for kind, ident, hsh, odds, where in ((0, i1, hash1, odds1, can), (1, i2, hash2, odds2, can & sub)):
            ids, inv = np.unique(ident[where], return_inverse=True)
            like = np.bincount(inv, (hsh / np.maximum(odds, 1e-6))[where]) / np.bincount(inv); order = np.argsort(inv, kind='stable'); ends = np.cumsum(np.bincount(inv)); sw = (seen * ~fixed)[where][order]; sc_ = cm[where][order]
            for q, v in enumerate(ids):
                a0, a1 = (0 if q == 0 else ends[q - 1]), ends[q]
                pieces.append((like[q], kind, v, G @ (np.bincount(sc_[a0:a1], sw[a0:a1], minlength=n) / full)))
        pieces.sort(key=lambda c: c[0]); taken = set()
        for turn in range(4):
            for q, (like, kind, v, add) in enumerate(pieces):
                sgn = -1 if q in taken else 1; gain = (level ** 2).sum() - ((level + sgn * add) ** 2).sum()
                if gain > 1e-6 * min(like, 50) * sgn: level = level + sgn * add; taken ^= {q}
        print('LEVEL of gold that shows, every 60 cm:', ' '.join('%.1f' % (100 * (level[k] + SHOW)) for k in range(16, n, 30)))
        return {kind: np.array([pieces[q][2] for q in taken if pieces[q][1] == kind]) for kind in (0, 1)}
    gold = can & (np.isin(i1, ks[0]) | (sub & np.isin(i2, ks[1])))
    gold |= onwall
    # trails: where two rock faces meet and the seam didn't open, gold runs in it, thin, thickening and dying out
    by = gold.copy()
    for _ in range(int(0.004 / (U[0, 1] - U[0, 0]))): b = by.copy(); b[1:] |= by[:-1]; b[:-1] |= by[1:]; b[:, 1:] |= by[:, :-1]; b[:, :-1] |= by[:, 1:]; by = b
    trail &= inside & ~skin & ~by & ~opened
    gold |= trail; H = H + trail * (0.0012 + 0.0015 * (noise(210, 144) - 0.5))
    earth = inside & ~skin & ~gold
    def clods(size, seed):  # rounded lumps, each its own height
        e, i, _, _ = cells(size, seed, 1.0); return size * (np.sqrt(np.clip(e / 0.35, 0, 1)) * (0.35 + 0.65 * i) - 0.5)
    loose = np.clip((noise(8, 111) - 0.30) / 0.35, 0, 1)  # crumbled soil in places, firmer broken rock in others
    H = H + earth * (0.010 * (noise(36, 107) - 0.5) + 0.005 * (noise(95, 106) - 0.5) + 0.0035 * (noise(230, 112) - 0.5) + 0.0018 * (noise(480, 115) - 0.5) + 0.0010 * (noise(900, 116) - 0.5) + loose * (0.55 * clods(0.0125, 113) + 0.50 * clods(0.0058, 114) + 0.40 * clods(0.0026, 117)))
    H = H + earth * grain - gold * crease
    print('GOLD %.0f%% of the line, earth %.0f%%, white skin %.0f%%' % tuple(100 * m.sum() / inside.sum() for m in (gold, earth, skin)))
    print('GOLD: faces near the top %.0f%%, lower ledges %.0f%%, in the levels below %.0f%%, trails %.0f%% | line: levels 1-3 %.0f%%, black floor %.0f%%' % (*(100 * (gold & m).sum() / gold.sum() for m in (~trail & (lev == 0) & (H > -0.035), ~trail & (lev == 0) & (H <= -0.035), ~trail & (lev > 0), trail)), 100 * ((lev > 0) & (lev < 4) & inside).sum() / inside.sum(), 100 * ((lev == 4) & inside).sum() / inside.sum())) if ks else None
    print('GOLD every half metre:', ' '.join('%.0f' % (100 * gold[:, (U[0] >= t) & (U[0] < t + 0.5)].sum() / max(1, inside[:, (U[0] >= t) & (U[0] < t + 0.5)].sum())) for t in np.arange(max(0, FROM), TO - 0.4, 0.5)))
    return dict(away=away, lev=lev, t=t, onwall=onwall, H=H, gold=gold, earth=earth, skin=skin, inside=inside, dr=dr, sub=sub, i1=i1, i2=i2)

window(-PAD, LEN + PAD, 0.0015); share = build()  # the whole line first, coarse, for how much of each stretch is gold
window(max(-PAD, FROM - 0.03), min(LEN + PAD, TO + 0.03), FINE); globals().update(build(share))

# ---- mesh ----
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
me = bpy.data.meshes.new('line'); idx = np.arange(nu * nv).reshape(nv, nu)
quads = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)[:, ::1]
me.vertices.add(nu * nv); me.vertices.foreach_set('co', np.stack([U, -V, H], -1).astype(np.float32).ravel())
me.loops.add(quads.size); me.loops.foreach_set('vertex_index', quads.ravel().astype(np.int32))
me.polygons.add(len(quads)); me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
me.update(calc_edges=True)
for nm, arr in (('gold', gold), ('fade', np.exp(-np.maximum(0, -H - 0.07) / 0.26)), ('earth', earth), ('tone', np.clip(0.55 * np.where(sub, i2, i1) + 0.45 * noise(26, 108), 0, 1)), ('deep', np.clip((-H - 0.30) / 0.4, 0, 1) * inside), ('side', np.clip(-H / DEPTH, 0, 1))):
    me.attributes.new(nm, 'FLOAT', 'POINT').data.foreach_set('value', arr.astype(np.float32).ravel())
ob = bpy.data.objects.new('line', me); sc.collection.objects.link(ob)
low_q = (lev.ravel()[quads] > 0).all(1); deep_only = bpy.data.collections.new('deep')
me.materials.append(None); me.materials.append(None); me.polygons.foreach_set('material_index', low_q.astype(np.int32))

# ---- materials ----
mat = bpy.data.materials.new('m'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); Lk = nt.links.new
def n(t, props={}, **inp):
    x = nt.nodes.new(t)
    for k, val in props.items(): setattr(x, k, val)
    for k, val in inp.items(): x.inputs[k.replace('_', ' ')].default_value = val
    return x
def hexc(h): return (*(pow(int(h[i:i + 2], 16) / 255, 2.2) for i in (1, 3, 5)), 1)
at = lambda k: n('ShaderNodeAttribute', {'attribute_name': k}).outputs['Fac']
geo = n('ShaderNodeNewGeometry').outputs['Position']
side = n('ShaderNodeValToRGB'); e = side.color_ramp.elements; e[0].position, e[0].color = 0.05, hexc('#cbb9a8'); e[1].position, e[1].color = 0.8, hexc('#86684d'); Lk(at('side'), side.inputs['Fac'])
stone = n('ShaderNodeMix', {'data_type': 'RGBA'}); Lk(at('deep'), stone.inputs['Factor']); Lk(side.outputs['Color'], stone.inputs['A']); stone.inputs['B'].default_value = hexc('#4a2e16')
# earth: near-black umber to dry brown, mottled at every scale, with grit in it; damp (darker, a faint sheen) in patches
def tex(scale, detail, rough=0.6): t = n('ShaderNodeTexNoise', Scale=scale, Detail=detail, Roughness=rough); Lk(geo, t.inputs['Vector']); return t.outputs['Fac']
def math2(op, x, y):
    m = n('ShaderNodeMath', {'operation': op})
    for k, val in enumerate((x, y)):
        if isinstance(val, (int, float)): m.inputs[k].default_value = val
        else: Lk(val, m.inputs[k])
    return m.outputs[0]
mott = math2('ADD', math2('MULTIPLY', tex(45, 12, 0.72), 0.75), math2('MULTIPLY', at('tone'), 0.25))
er = n('ShaderNodeValToRGB'); q = er.color_ramp.elements; q[0].position, q[0].color = 0.34, hexc('#1b0f08'); q[1].position, q[1].color = 0.70, hexc('#a0764a')
for ps, cl in ((0.46, '#3d2713'), (0.56, '#59391f')): z = q.new(ps); z.color = hexc(cl)
Lk(mott, er.inputs['Fac'])
grit = n('ShaderNodeTexVoronoi', Scale=300.0); Lk(geo, grit.inputs['Vector']); gs = n('ShaderNodeSeparateColor'); Lk(grit.outputs['Color'], gs.inputs['Color'])
stonebit = math2('MULTIPLY', math2('GREATER_THAN', gs.outputs['Red'], 0.90), math2('LESS_THAN', grit.outputs['Distance'], 0.42))
eg = n('ShaderNodeMix', {'data_type': 'RGBA'}); Lk(math2('MULTIPLY', stonebit, math2('MULTIPLY', gs.outputs['Green'], 0.6)), eg.inputs['Factor']); Lk(er.outputs['Color'], eg.inputs['A']); eg.inputs['B'].default_value = hexc('#5e4a35')
ed = n('ShaderNodeMix', {'data_type': 'RGBA'}); Lk(at('deep'), ed.inputs['Factor']); Lk(eg.outputs['Result'], ed.inputs['A']); ed.inputs['B'].default_value = hexc('#0f0905')
sm = n('ShaderNodeMix', {'data_type': 'RGBA'}); Lk(math2('ADD', at('earth'), at('gold')), sm.inputs['Factor']); Lk(stone.outputs['Result'], sm.inputs['A']); Lk(ed.outputs['Result'], sm.inputs['B'])
mb = n('ShaderNodeBsdfPrincipled', Roughness=0.85, Specular_IOR_Level=0.15, Subsurface_Weight=0.2, Subsurface_Scale=0.004); fd = n('ShaderNodeMix', {'data_type': 'RGBA'}); Lk(at('fade'), fd.inputs['Factor']); fd.inputs['A'].default_value = (0, 0, 0, 1); Lk(sm.outputs['Result'], fd.inputs['B']); Lk(fd.outputs['Result'], mb.inputs['Base Color'])
# the earth's own fine relief: crumbs and grit, down to under a millimetre
hgt = math2('ADD', math2('MULTIPLY', tex(260, 10, 0.7), 1.0), math2('MULTIPLY', grit.outputs['Distance'], -0.45))
eb = n('ShaderNodeBump', Distance=0.007); Lk(hgt, eb.inputs['Height']); Lk(math2('ADD', at('earth'), at('gold')), eb.inputs['Strength']); Lk(eb.outputs['Normal'], mb.inputs['Normal'])
damp = n('ShaderNodeMapRange'); Lk(tex(9, 3), damp.inputs['Value'])
for k, val in (('From Min', 0.42), ('From Max', 0.62), ('To Min', 0.62), ('To Max', 0.96)): damp.inputs[k].default_value = val
Lk(damp.outputs['Result'], mb.inputs['Roughness'])
al = n('ShaderNodeMapping'); al.inputs['Scale'].default_value = (0.45, 1, 1); Lk(geo, al.inputs['Vector']); nz = n('ShaderNodeTexNoise', Scale=150.0, Detail=9.0, Roughness=0.55); Lk(al.outputs['Vector'], nz.inputs['Vector']); bp = n('ShaderNodeBump', Strength=0.55, Distance=0.004); Lk(nz.outputs['Fac'], bp.inputs['Height'])
gb = n('ShaderNodeBsdfPrincipled', Metallic=1.0, Roughness=0.26); Lk(bp.outputs['Normal'], gb.inputs['Normal'])
gc = n('ShaderNodeMix', {'data_type': 'RGBA'}); Lk(at('deep'), gc.inputs['Factor']); gc.inputs['A'].default_value = hexc('#f3c260'); gc.inputs['B'].default_value = hexc('#4a2a0c'); gf = n('ShaderNodeMix', {'data_type': 'RGBA'}); Lk(at('fade'), gf.inputs['Factor']); gf.inputs['A'].default_value = (0, 0, 0, 1); Lk(gc.outputs['Result'], gf.inputs['B']); Lk(gf.outputs['Result'], gb.inputs['Base Color'])
low = math2('POWER', at('side'), 1.3)
dust = n('ShaderNodeMapRange'); Lk(math2('ADD', tex(28, 9, 0.68), math2('MULTIPLY', low, 0.20)), dust.inputs['Value'])
for k, val in (('From Min', 0.56), ('From Max', 0.66), ('To Min', 0.0), ('To Max', 1.0)): dust.inputs[k].default_value = val
gc.inputs['Factor'].default_value = 0; [nt.links.remove(l) for l in list(gc.inputs['Factor'].links)]; Lk(math2('MULTIPLY', low, 0.85), gc.inputs['Factor']); gc.inputs['B'].default_value = hexc('#7a4a18')
Lk(math2('ADD', 0.24, math2('MULTIPLY', low, 0.30)), gb.inputs['Roughness'])
mx = n('ShaderNodeMixShader'); Lk(math2('MULTIPLY', at('gold'), math2('SUBTRACT', 1.0, dust.outputs['Result'])), mx.inputs['Fac']); Lk(mb.outputs['BSDF'], mx.inputs[1]); Lk(gb.outputs['BSDF'], mx.inputs[2])
o = n('ShaderNodeOutputMaterial'); Lk(mx.outputs['Shader'], o.inputs['Surface']); me.materials[0] = mat; me.materials[1] = mat
bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
def height(x): c = np.empty(len(x.data.vertices) * 3, np.float32); x.data.vertices.foreach_get('co', c); return c[2::3].mean()
parts = sorted((x for x in sc.objects if x.type == 'MESH'), key=height); assert len(parts) == 2, 'the deep levels did not come apart from the rest'
deep_only.objects.link(parts[0])
print('PARTS', len([x for x in sc.objects if x.type == 'MESH']), 'deep', len(deep_only.objects))

# ---- light: the slab's sun, and long panels with dark between them, for the leaf to mirror from white to amber ----
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = hexc('#cdb9a4'); bg.inputs['Strength'].default_value = 0.20
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.2; sun.angle = math.radians(2); so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(42), 0, math.radians(45 if TURN else -45))
s2 = bpy.data.lights.new('down', 'SUN'); s2.energy = 7.0; s2.angle = math.radians(30); s2o = bpy.data.objects.new('down', s2); sc.collection.objects.link(s2o); s2o.rotation_euler = (math.radians(7), math.radians(5), 0); s2o.light_linking.receiver_collection = deep_only  # a little light straight down the cut, so the levels show before the dark takes them
for (y, z, rx, en) in ((-1.6, 1.6, 45, 84), (1.4, 0.9, -57, 15)):
    l = bpy.data.lights.new('p', 'AREA'); l.shape = 'RECTANGLE'; l.size = LEN + 4; l.size_y = 0.7; l.energy = en * (LEN + 4) / 15
    lo = bpy.data.objects.new('p', l); sc.collection.objects.link(lo); lo.location = (LEN / 2, y, z); lo.rotation_euler = (math.radians(rx), 0, 0); lo.visible_camera = False
# ---- camera: straight down, the line edge to edge ----
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(TO - FROM + M0 + M1, WID + 2 * MAR); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = ((FROM + TO + M1 - M0) / 2, -WID / 2, 3); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 144 if FINE < 0.0006 else 64; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 8
sc.render.resolution_x = round((TO - FROM + M0 + M1) * PPM); sc.render.resolution_y = round((WID + 2 * MAR) * PPM); sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
for d in p.devices: d.use = True
sc.cycles.device = 'GPU'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = OUT
if 'dry' in a: sys.exit()
bpy.ops.render.render(write_still=True); 
if MAR:  # which pixels are the hole
    x = np.clip(((FROM - M0 + (np.arange(sc.render.resolution_x) + 0.5) / PPM - U[0, 0]) / FINE).round().astype(int), 0, nu - 1); y = np.clip(((-MAR + (np.arange(sc.render.resolution_y) + 0.5) / PPM + PAD) / FINE).round().astype(int), 0, nv - 1)
    np.save(OUT.replace('.png', '-hole.npy'), inside[np.ix_(y, x)])
print('WROTE', OUT, sc.render.resolution_x, sc.render.resolution_y, len(quads))
