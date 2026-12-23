# The ground of /site/ as one slab of white marble, made in Blender and rendered to an image the page lays under the view.
# The slab runs edge to edge of what the bird's-eye camera sees (35 x 13.6 m), with no difference between the court and
# outside it. A few small fractures pepper it ('pepper'). The court's lines are not in it: each is made on its own, far
# finer, by line.py, and the page lays it on top.
# Run: ~/Applications/Blender.app/Contents/MacOS/Blender -b -P site/marble/marble.py -- <out.png> [px a metre] [m between vertices] [pepper] [test]
import bpy, sys, math
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else '/tmp/ground.png'
PPM = float(argv[1]) if len(argv) > 1 else 150
RES = float(argv[2]) if len(argv) > 2 else 0.01
TEST = 'test' in argv  # render only a corner of the court, to judge the look fast
X0, X1, Z0, Z1 = -17.5, 17.5, -12.8, 0.8  # the slab, in court metres (x across, z along; the far baseline at z = -11.885)
SW, SL = X1 - X0, Z1 - Z0
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
nx, ny = round(SW / RES), round(SL / RES)
bpy.ops.mesh.primitive_grid_add(x_subdivisions=nx, y_subdivisions=ny, size=1)
pl = bpy.context.object; me = pl.data
co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
XA = X0 + (co[:, 0] + 0.5) * SW; ZA = Z1 - (co[:, 1] + 0.5) * SL  # Blender y up the image is the court's -z: far end at the top
rng = np.random.default_rng(5)

def vnoise(f, amp, seed, X, Z):  # smooth value noise over the slab, f per metre
    g = np.random.default_rng(seed).random((int(SW * f) + 3, int(SL * f) + 3)); u = (X - X0) * f; v = (Z - Z0) * f
    i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; a, b = a * a * (3 - 2 * a), b * b * (3 - 2 * b)
    return amp * ((g[i, j] * (1 - a) + g[i + 1, j] * a) * (1 - b) + (g[i, j + 1] * (1 - a) + g[i + 1, j + 1] * a) * b - 0.5) * 2

def voronoi(size, seed, X, Z, warp=0.0):  # cells about `size` m: distance to the nearest edge (m) and a random value per cell
    nu, nv = int(SW / size) + 4, int(SL / size) + 4; g = np.random.default_rng(seed); jx, jz, val = g.random((nu, nv)), g.random((nu, nv)), g.random((nu, nv))
    u = (X - X0 + (vnoise(1.6, warp, seed + 1, X, Z) if warp else 0)) / size + 1; v = (Z - Z0 + (vnoise(1.6, warp, seed + 2, X, Z) if warp else 0)) / size + 1
    iu, iv = np.floor(u).astype(int), np.floor(v).astype(int); f1 = np.full(u.shape, 9.0); f2 = np.full(u.shape, 9.0); idv = np.zeros(u.shape)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            a, b = np.clip(iu + di, 0, nu - 1), np.clip(iv + dj, 0, nv - 1); d = np.hypot(a + jx[a, b] - u, b + jz[a, b] - v)
            nearer = d < f1; f2 = np.where(nearer, f1, np.minimum(f2, d)); idv = np.where(nearer, val[a, b], idv); f1 = np.minimum(f1, d)
    return (f2 - f1) * 0.5 * size, idv

H = np.zeros_like(XA); GOLD = np.zeros_like(XA); DEEP = np.zeros_like(XA); TRACE = np.zeros_like(XA)

def cut(m, dist, half, depth, heap, wallw):
    """A cut in the slab, as the globe's split, over the vertices m. dist: distance to the cut's middle line (m); half: its
    half width. The walls break in blocky steps (each 2 cm chunk dropped its own amount); gold leaf heaps in it and climbs
    its walls; where the heap is low the cut shows its dark depth."""
    X, Z = XA[m], ZA[m]; h, gd, dp = H[m], GOLD[m], DEEP[m]
    _, cid = voronoi(0.02, 31, X, Z); crinkle = vnoise(300, 1, 8, X, Z) * 0.5 + 0.5
    e = dist - half
    inside = e < 0
    wall = (e >= 0) & (e < wallw)
    h[wall] = np.minimum(h[wall], -depth * (0.12 + 0.55 * cid[wall]) * (1 - e[wall] / (wallw[wall] + 1e-6)) ** 0.6)  # stepped, broken lip
    floor = -depth * (0.65 + 0.35 * np.floor(cid * 3) / 2)  # blocky floor
    level = -depth * (1.0 - 0.85 * heap) + 0.004 * crinkle  # the gold's top, crinkled, heaped up out of the cut in places
    g = inside & (heap > 0.2)
    h[inside] = np.minimum(h[inside], np.where(g[inside], level[inside], floor[inside]))
    gd[g] = 1; dp[inside & ~g] = np.maximum(dp[inside & ~g], 0.85)
    climb = wall & (heap > 0.45) & (cid < 0.55)  # gold leaf climbing the broken walls
    gd[climb] = 1; h[climb] = np.maximum(h[climb], -depth * 0.35 + 0.004 * crinkle[climb])
    H[m], GOLD[m], DEEP[m] = h, gd, dp

if 'pepper' in argv:
    # the globe's fine fractures, scattered: only some plate edges cracked, each rounding down a little, a gold-tan trace
    e1, id1 = voronoi(0.9, 21, XA, ZA, warp=0.14)
    show = vnoise(1.4, 1, 23, XA, ZA) > 0.8  # only here and there: a light pepper
    cw = 0.009 * (0.7 + 0.6 * (vnoise(9, 0.5, 24, XA, ZA) + 0.5))  # wider than the mesh's 1 cm, or it breaks into dots
    crack = show & (e1 < cw)
    H = np.minimum(H, np.where(show, -0.006 * (1 - np.clip(e1 / 0.022, 0, 1)) ** 2, 0)); H[crack] = np.minimum(H[crack], -0.012)
    TRACE = np.maximum(TRACE, np.where(show, np.clip(1 - e1 / (cw * 1.8), 0, 1), 0))
    # and a few small splits, gold heaped in them
    for k in range(4):
        cx, cz = rng.uniform(X0 + 1, X1 - 1), rng.uniform(Z0 + 0.6, Z1 - 0.6)
        while abs(cx) < 7: cx = rng.uniform(X0 + 1, X1 - 1)  # clear of the court's rooms, where the copy sits
        a = rng.uniform(0, math.pi); ln = rng.uniform(0.5, 1.4)
        P = [(cx, cz)]
        for i in range(24): a += rng.normal(0, 0.25); P.append((P[-1][0] + math.cos(a) * ln / 24, P[-1][1] + math.sin(a) * ln / 24))
        P = np.array(P); lo, hi = P.min(0) - 0.1, P.max(0) + 0.1
        m = (XA > lo[0]) & (XA < hi[0]) & (ZA > lo[1]) & (ZA < hi[1]); x, z = XA[m], ZA[m]
        best = np.full(x.shape, 9.0); tp = np.zeros_like(x)
        for i in range(len(P) - 1):
            ax, az = P[i]; bx, bz = P[i + 1]; dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz
            u = np.clip(((x - ax) * dx + (z - az) * dz) / L2, 0, 1); d = np.hypot(x - ax - u * dx, z - az - u * dz)
            bt = d < best; best[bt] = d[bt]; tp[bt] = (i + u[bt]) / (len(P) - 1)
        half = 0.003 + 0.022 * np.sin(np.pi * tp) ** 0.8
        cut(m, best, half, 0.05, np.clip(0.3 + 0.6 * np.sin(tp * 7 + k), 0, 1), np.full(x.shape, 0.012))

co[:, 2] = H; me.vertices.foreach_set('co', co.ravel()); me.update()
pl.scale = (SW, SL, 1)
for nm, arr in (('gold', GOLD), ('deep', DEEP), ('trace', TRACE)):
    at = me.attributes.new(nm, 'FLOAT', 'POINT'); at.data.foreach_set('value', arr.astype(np.float32))
bpy.ops.object.shade_smooth()

# ---- materials ----
mat = bpy.data.materials.new('marble'); mat.use_nodes = True; nt = mat.node_tree; N = nt.nodes; Lk = nt.links; N.clear()
def n(t, **kw):
    x = N.new(t)
    for k, v in kw.items():
        if k in x.inputs: x.inputs[k].default_value = v
        else: setattr(x, k, v)
    return x
def hexc(h, a=1): return (*(pow(int(h[i:i + 2], 16) / 255, 2.2) for i in (1, 3, 5)), a)
tc = n('ShaderNodeTexCoord')
warp = n('ShaderNodeTexNoise', **{'Scale': 0.35, 'Detail': 6.0, 'Roughness': 0.55}); Lk.new(tc.outputs['Object'], warp.inputs['Vector'])
mapw = n('ShaderNodeVectorMath', operation='MULTIPLY_ADD'); mapw.inputs[1].default_value = (1.6, 1.6, 1.6)
Lk.new(warp.outputs['Color'], mapw.inputs[0]); Lk.new(tc.outputs['Object'], mapw.inputs[2])
scale = n('ShaderNodeMapping'); scale.inputs['Scale'].default_value = (SW, SL, 1); Lk.new(mapw.outputs['Vector'], scale.inputs['Vector'])
wave = n('ShaderNodeTexWave', wave_type='BANDS', bands_direction='DIAGONAL', **{'Scale': 0.05, 'Distortion': 5.5, 'Detail': 4.0, 'Detail Scale': 0.8, 'Detail Roughness': 0.5})
Lk.new(scale.outputs['Vector'], wave.inputs['Vector'])
rv = n('ShaderNodeValToRGB'); e = rv.color_ramp.elements
e[0].position, e[0].color = 0.0, (1, 1, 1, 1); e[1].position, e[1].color = 1.0, (1, 1, 1, 1)
for p, v in ((0.42, 1), (0.47, 0.9), (0.494, 0.72), (0.5, 0.55), (0.506, 0.72), (0.53, 0.9), (0.58, 1)): x = e.new(p); x.color = (v, v, v, 1)
Lk.new(wave.outputs['Fac'], rv.inputs['Fac'])
vor = n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE', **{'Scale': 0.16, 'Randomness': 1.0}); Lk.new(scale.outputs['Vector'], vor.inputs['Vector'])
rf = n('ShaderNodeValToRGB'); f = rf.color_ramp.elements
f[0].position, f[0].color = 0.0, (0.85, 0.85, 0.85, 1); f[1].position, f[1].color = 0.035, (1, 1, 1, 1)
Lk.new(vor.outputs['Distance'], rf.inputs['Fac'])
cl = n('ShaderNodeTexNoise', **{'Scale': 0.08, 'Detail': 5.0, 'Roughness': 0.5}); Lk.new(scale.outputs['Vector'], cl.inputs['Vector'])
rc = n('ShaderNodeValToRGB'); g = rc.color_ramp.elements
g[0].position, g[0].color = 0.35, hexc('#ece6e0'); g[1].position, g[1].color = 0.65, hexc('#f8f5f2')
Lk.new(cl.outputs['Fac'], rc.inputs['Fac'])
veinc = hexc('#b4a89e')
def tint(ramp):
    mx = n('ShaderNodeMix', data_type='RGBA'); mx.inputs['A'].default_value = veinc; mx.inputs['B'].default_value = (1, 1, 1, 1)
    Lk.new(ramp.outputs['Color'], mx.inputs['Factor']); return mx
t1, t2 = tint(rv), tint(rf)
mul1 = n('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); mul1.inputs['Factor'].default_value = 1.0
Lk.new(rc.outputs['Color'], mul1.inputs['A']); Lk.new(t1.outputs['Result'], mul1.inputs['B'])
mul2 = n('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); mul2.inputs['Factor'].default_value = 0.55
Lk.new(mul1.outputs['Result'], mul2.inputs['A']); Lk.new(t2.outputs['Result'], mul2.inputs['B'])
trc = n('ShaderNodeAttribute', attribute_name='trace')  # the fractures' warm gold-tan trace
tm = n('ShaderNodeMix', data_type='RGBA'); tm.inputs['B'].default_value = hexc('#9c7a48'); Lk.new(mul2.outputs['Result'], tm.inputs['A']); Lk.new(trc.outputs['Fac'], tm.inputs['Factor'])
dk = n('ShaderNodeAttribute', attribute_name='deep')
dmx = n('ShaderNodeMix', data_type='RGBA'); dmx.inputs['B'].default_value = hexc('#17120e'); Lk.new(tm.outputs['Result'], dmx.inputs['A']); Lk.new(dk.outputs['Fac'], dmx.inputs['Factor'])  # smoky depth
mb = n('ShaderNodeBsdfPrincipled', **{'Roughness': 0.38, 'Subsurface Weight': 0.25, 'Subsurface Scale': 0.003}); Lk.new(dmx.outputs['Result'], mb.inputs['Base Color'])
# gold leaf: crinkled flakes, each face tilted its own way, mirror-bright
vc = n('ShaderNodeTexVoronoi', feature='F1', **{'Scale': 170.0, 'Randomness': 1.0}); Lk.new(scale.outputs['Vector'], vc.inputs['Vector'])
fn = n('ShaderNodeVectorMath', operation='MULTIPLY_ADD'); fn.inputs[1].default_value = (2.2, 2.2, 0.0); fn.inputs[2].default_value = (-1.1, -1.1, 1.0)
Lk.new(vc.outputs['Color'], fn.inputs[0]); nn = n('ShaderNodeVectorMath', operation='NORMALIZE'); Lk.new(fn.outputs['Vector'], nn.inputs[0])
sep = n('ShaderNodeSeparateColor'); Lk.new(vc.outputs['Color'], sep.inputs['Color'])
gr = n('ShaderNodeMapRange'); gr.inputs['To Min'].default_value = 0.03; gr.inputs['To Max'].default_value = 0.16; Lk.new(sep.outputs['Blue'], gr.inputs['Value'])
gc = n('ShaderNodeValToRGB'); h = gc.color_ramp.elements; h[0].position, h[0].color = 0.0, hexc('#c48a16'); h[1].position, h[1].color = 1.0, hexc('#ffd86a')
Lk.new(sep.outputs['Green'], gc.inputs['Fac'])
gb = n('ShaderNodeBsdfPrincipled', **{'Metallic': 1.0}); Lk.new(gc.outputs['Color'], gb.inputs['Base Color']); Lk.new(gr.outputs['Result'], gb.inputs['Roughness']); Lk.new(nn.outputs['Vector'], gb.inputs['Normal'])
ga = n('ShaderNodeAttribute', attribute_name='gold')
mix = n('ShaderNodeMixShader'); Lk.new(ga.outputs['Fac'], mix.inputs['Fac']); Lk.new(mb.outputs['BSDF'], mix.inputs[1]); Lk.new(gb.outputs['BSDF'], mix.inputs[2])
out = n('ShaderNodeOutputMaterial'); Lk.new(mix.outputs['Shader'], out.inputs['Surface'])
pl.data.materials.append(mat)

# ---- camera and light ----
cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = max(SW, SL)
cobj = bpy.data.objects.new('cam', cam); sc.collection.objects.link(cobj); cobj.location = (0, 0, 10); sc.camera = cobj
sc.render.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = True
sc.render.resolution_x = round(SW * PPM); sc.render.resolution_y = round(SL * PPM); sc.render.resolution_percentage = 100
if TEST:  # the far left corner of the court: baseline, both side lines, a stretch of the alley
    sc.render.use_border = True; sc.render.use_crop_to_border = True
    bx0, bx1, bz0, bz1 = -6.2, -3.2, -12.4, -9.6
    sc.render.border_min_x, sc.render.border_max_x = (bx0 - X0) / SW, (bx1 - X0) / SW
    sc.render.border_min_y, sc.render.border_max_y = (Z1 - bz1) / SL, (Z1 - bz0) / SL
sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.15
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 1.8; sun.angle = math.radians(3)
so = bpy.data.objects.new('sun', sun); sc.collection.objects.link(so); so.rotation_euler = (math.radians(15), 0, math.radians(-12))  # 75 up, from the near end, a little left
ar = bpy.data.lights.new('panel', 'AREA'); ar.shape = 'RECTANGLE'; ar.size = 44.0; ar.size_y = 20.0; ar.energy = 1350
ao = bpy.data.objects.new('panel', ar); sc.collection.objects.link(ao); ao.location = (0, 0, 7.0); ao.visible_camera = False  # what the gold mirrors: wider than the slab, so the light is even
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as ex: print('cpu only', ex)
sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('WROTE', OUT, sc.render.resolution_x, sc.render.resolution_y)
