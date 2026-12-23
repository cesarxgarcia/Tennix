# One court line as a deep cut in the marble, after the split in the Doomsday globe, modelled at 1.5 mm so the breaking is
# real shapes. The stone is solid gold under a thin white skin, and the cut broke it open: one dark rift runs along
# it, wandering and gaping, and the gold cleaves down to it in uneven steps, each face tipped its own way; bits of the
# white skin are left along the edges.
# The line's own edges are ruled straight; everything broken is inside them.
# The image holds the line alone, edge to edge, so the page lays it on the slab with no seam.
# Run: ~/Applications/Blender.app/Contents/MacOS/Blender -b -P site/marble/line.py -- <out.png> <length m> <width m> [px a metre] [seed] [from m] [to m]
import bpy, sys, math
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
OUT, LEN, WID = a[0], float(a[1]), float(a[2]); PPM = float(a[3]) if len(a) > 3 else 400; SEED = int(a[4]) if len(a) > 4 else 1
FROM = float(a[5]) if len(a) > 5 else 0.0; TO = float(a[6]) if len(a) > 6 else LEN
RES, PAD = 0.0015, 0.03  # the slab's top carries on 3 cm either side, for its shadow and its bounce
L0, L1 = max(-PAD, FROM - 0.1), min(LEN + PAD, TO + 0.1)
nu, nv = int((L1 - L0) / RES) + 1, int((WID + 2 * PAD) / RES) + 1
u = L0 + np.arange(nu) * RES; v = -PAD + np.arange(nv) * RES
U, V = np.meshgrid(u, v)  # rows = across, columns = along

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

DEPTH = 0.085 if WID > 0.07 else 0.05
CRUST = 0.006  # white marble is only a skin over the gold: whatever broke off lower than this shows gold
inside = (V > 0) & (V < WID) & (U > 0) & (U < LEN)
k0 = (WID / 0.1) ** 0.5
def broken(size, seed, tilt, long=1.25):  # solid gold cleaved into chunks: each a flat face tipped its own way, dropped its own amount
    e, i, x, y = cells(size, seed, long); g = (i * 7.0 % 1) * 6.283; t = tilt * (0.35 + 0.65 * (i * 13.0 % 1))
    return e, i, x, y, t * (np.cos(g) * (U - x) + np.sin(g) * (V - y))
# one rift runs along the line, wandering side to side, gaping here and closing to a hairline there
mid = lambda x: WID * (0.5 + 0.42 * (noise(3.3, 41, x, x * 0) - 0.5) * 2 * 0.8 + 0.16 * (noise(17, 42, x, x * 0) - 0.5) + 0.06 * (noise(55, 43, x, x * 0) - 0.5))
gape = lambda x: WID * 0.24 * np.clip((noise(2.1, 44, x, x * 0) * 0.7 + noise(9, 47, x, x * 0) * 0.3 - 0.33) / 0.35, 0, 1) ** 1.3
e1, i1, x1, y1, f1 = broken(0.050 * k0, 11, 0.55, 1.9)  # the big breaks, long with the line
e2, i2, x2, y2, f2 = broken(0.021 * k0, 12, 0.70, 1.3)  # most broken again
e3, i3, x3, y3, f3 = broken(0.008 * k0, 13, 0.50)  # and chipped in places
sub, chip = i1 > 0.30, noise(18, 48) > 0.52
r1, r2 = np.abs(y1 - mid(x1)) / WID, np.abs(y2 - mid(x2)) / WID  # how far each chunk stands from the rift
r = np.where(sub, r2, r1); step = np.where(sub, 0.6 * i2 + 0.4 * i1, i1)
drop = DEPTH * (0.80 * np.exp(-r / 0.16) + 0.42 * (step - 0.30) * np.exp(-r / 0.5))  # chunks step down toward it, unevenly
H = -np.clip(drop, 0.001, DEPTH) + f1 * 0.8 + np.where(sub, f2, 0) + np.where(chip, f3 + DEPTH * 0.07 * (i3 - 0.5), 0)
H = H - DEPTH * 0.45 * (e1 < 0.022) * (noise(13, 49) > 0.5)  # a few cracks carry on between the big ones
dr = np.abs(V - mid(U)) - gape(U) * (0.6 + 0.8 * np.where(sub, i2, i1))
H = np.where(dr < 0, np.minimum(H, -DEPTH * 1.15 + 0.004 * noise(60, 50)), H)  # the rift itself, down into the dark
H = np.clip(H, -DEPTH * 1.25, -0.0015); d2 = np.clip(np.minimum(y2, WID - y2), 0, WID / 2) / (WID / 2)
skin = inside & (H > -CRUST * (0.6 + 0.8 * noise(60, 46))) & (d2 < 0.34)
H = np.where(inside, H, 0.0)
gold = inside & ~skin

# ---- mesh ----
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
me = bpy.data.meshes.new('line'); idx = np.arange(nu * nv).reshape(nv, nu)
quads = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)[:, ::1]
me.vertices.add(nu * nv); me.vertices.foreach_set('co', np.stack([U, -V, H], -1).astype(np.float32).ravel())
me.loops.add(quads.size); me.loops.foreach_set('vertex_index', quads.ravel().astype(np.int32))
me.polygons.add(len(quads)); me.polygons.foreach_set('loop_start', np.arange(0, quads.size, 4, dtype=np.int32))
me.update(calc_edges=True)
for nm, arr in (('gold', gold), ('deep', np.clip((-H / DEPTH - 0.85) / 0.25, 0, 1) * inside), ('side', np.clip(-H / DEPTH, 0, 1))):
    me.attributes.new(nm, 'FLOAT', 'POINT').data.foreach_set('value', arr.astype(np.float32).ravel())
ob = bpy.data.objects.new('line', me); sc.collection.objects.link(ob)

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
mb = n('ShaderNodeBsdfPrincipled', Roughness=0.75, Specular_IOR_Level=0.2, Subsurface_Weight=0.2, Subsurface_Scale=0.004); Lk(stone.outputs['Result'], mb.inputs['Base Color'])
nz = n('ShaderNodeTexNoise', Scale=420.0, Detail=3.0); Lk(geo, nz.inputs['Vector']); bp = n('ShaderNodeBump', Strength=0.35, Distance=0.002); Lk(nz.outputs['Fac'], bp.inputs['Height'])
gb = n('ShaderNodeBsdfPrincipled', Metallic=1.0, Roughness=0.26); Lk(bp.outputs['Normal'], gb.inputs['Normal'])
gc = n('ShaderNodeMix', {'data_type': 'RGBA'}); Lk(at('deep'), gc.inputs['Factor']); gc.inputs['A'].default_value = hexc('#f3c260'); gc.inputs['B'].default_value = hexc('#4a2a0c'); Lk(gc.outputs['Result'], gb.inputs['Base Color'])
mx = n('ShaderNodeMixShader'); Lk(at('gold'), mx.inputs['Fac']); Lk(mb.outputs['BSDF'], mx.inputs[1]); Lk(gb.outputs['BSDF'], mx.inputs[2])
o = n('ShaderNodeOutputMaterial'); Lk(mx.outputs['Shader'], o.inputs['Surface']); me.materials.append(mat)

# ---- light: the slab's sun, and long panels with dark between them, for the leaf to mirror from white to amber ----
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = hexc('#cdb9a4'); bg.inputs['Strength'].default_value = 0.35
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 2.6; sun.angle = math.radians(2); so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(32), 0, math.radians(-12))
for (y, z, rx, en) in ((-1.6, 1.6, 45, 90), (1.4, 0.9, -57, 26)):
    l = bpy.data.lights.new('p', 'AREA'); l.shape = 'RECTANGLE'; l.size = LEN + 4; l.size_y = 0.7; l.energy = en * (LEN + 4) / 15
    lo = bpy.data.objects.new('p', l); sc.collection.objects.link(lo); lo.location = (LEN / 2, y, z); lo.rotation_euler = (math.radians(rx), 0, 0); lo.visible_camera = False
# ---- camera: straight down, the line edge to edge ----
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(TO - FROM, WID); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); co.location = ((FROM + TO) / 2, -WID / 2, 3); sc.camera = co
sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 8
sc.render.resolution_x = round((TO - FROM) * PPM); sc.render.resolution_y = round(WID * PPM); sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
for d in p.devices: d.use = True
sc.cycles.device = 'GPU'; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = OUT
bpy.ops.render.render(write_still=True); print('WROTE', OUT, sc.render.resolution_x, sc.render.resolution_y, len(quads))
