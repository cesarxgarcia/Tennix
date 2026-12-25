# Stand-in dream world, to prove the road from Blender to the page: grey terrace with the court's hole, lake, far shore,
# a see-through fence on slim posts, blob trees in two levels of detail, a scalloped hedge. Not a design: shapes only.
# Blender -b --factory-startup --python-exit-code 1 --python standin.py
import bpy, sys, math, random, json, os
import numpy as np
from mathutils import Vector, Matrix, noise
LIVE = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/'; sys.path.insert(0, LIVE + 'tools'); import export
OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else LIVE + 'out/standin/'; os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection; rnd = random.Random(7)
RW, RL = 9.145, 18.285; LAKE = -5.0
B = lambda x, y, z: Vector((x, -z, y))  # page -> Blender
def mat(name, c, rough=.85, metal=0, **dream):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in dream.items(): m['dream' if k == 'kind' else 'dream_' + k] = v
    return m
def mesh(name, v, f, m, smooth=True, colors=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v], [], f); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); me.materials.append(m)
    if colors is not None: a = me.color_attributes.new('shade', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([np.asarray(colors, np.float32), np.ones((len(v), 1), np.float32)]).ravel())
    o = bpy.data.objects.new(name, me); col.objects.link(o); return o
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
# ---- terrace: flat round the court, a drop to the lake in front (-z) and on the right (+x), a rock rise on the left (-x)
def height(x, z):
    n = noise.noise(Vector((x * .05, z * .05, 1))) * .6 + noise.noise(Vector((x * .17, z * .17, 4))) * .15
    drop = max(ss(14, 22, x + 1.5 * n), ss(22, 31, -z + 2 * n)); rise = ss(15, 24, -x + 2 * n) * (1 - ss(20, 40, -z))
    h = -0.002 + .05 * n * (1 - ss(0, 3, 13 - max(abs(x) - RW, abs(z) - RL)))
    h = h * (1 - drop) + (LAKE - 3) * drop + rise * (7 + 3 * n)
    return h
xs = sorted(set([-RW, RW] + [round(v, 3) for v in np.concatenate([np.linspace(-70, -RW, 41), np.linspace(-RW, RW, 13), np.linspace(RW, 80, 48)])])); zs = sorted(set([-RL, RL] + [round(v, 3) for v in np.concatenate([np.linspace(-95, -RL, 52), np.linspace(-RL, RL, 25), np.linspace(RL, 60, 28)])]))
V = []; idx = {}
for j, z in enumerate(zs):
    for i, x in enumerate(xs): idx[(i, j)] = len(V); V.append(B(x, height(x, z), z))
F = [(idx[(i, j)], idx[(i + 1, j)], idx[(i + 1, j + 1)], idx[(i, j + 1)]) for j in range(len(zs) - 1) for i in range(len(xs) - 1) if not (abs((xs[i] + xs[i + 1]) / 2) < RW and abs((zs[j] + zs[j + 1]) / 2) < RL)]  # the court's own rectangle is left open
F = [f[::-1] for f in F]
ter = mesh('terrace', V, F, mat('stone', (.42, .41, .38), .92))
me = ter.data; nrm = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', nrm); up = nrm.reshape(-1, 3)[:, 2]
shade = np.clip(.45 + .55 * up, 0, 1)[:, None] * np.array([[1, 1, 1]]); a = me.color_attributes.new('shade', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([shade, np.ones((len(V), 1))]).astype(np.float32).ravel())  # steep = darker: stands for a baked shade
# ---- lake and the far shore
lake = mesh('lake', [B(-2400, LAKE, -2400), B(2400, LAKE, -2400), B(2400, LAKE, 2400), B(-2400, LAKE, 2400)], [(0, 3, 2, 1)], mat('water', (.02, .08, .09), .05, kind='water'), False)
SV = []; SF = []; na, nr = 96, 14
for k in range(na + 1):
    a = math.radians(-135 + 225 * k / na)  # from the left, round the front, to the right
    for r in range(nr + 1):
        d = 620 + 1500 * (r / nr) ** 1.2; x, z = math.sin(a) * d, -math.cos(a) * d; t = r / nr
        h = LAKE - 2 + ss(0, .25, t) * (60 + 520 * ss(.1, 1, t) * (.55 + .45 * noise.noise(Vector((x * .0016, z * .0016, 3)))) + 60 * noise.noise(Vector((x * .006, z * .006, 9)))); SV.append(B(x, h, z))
for k in range(na):
    for r in range(nr): q = k * (nr + 1) + r; SF.append((q, q + 1, q + nr + 2, q + nr + 1))
shore = mesh('shore', SV, [f[::-1] for f in SF], mat('hills', (.10, .16, .09), .95))
# ---- fence: one flat bay of wire, one slim post with its share of top rail; copies round the fence line
H = 3.2; BAY = 3.0475
bay = mesh('bay', [(-BAY / 2, 0, .04), (BAY / 2, 0, .04), (BAY / 2, 0, H), (-BAY / 2, 0, H)], [(0, 1, 2, 3)], mat('wire', (.03, .06, .04), .5, .3, kind='chain', pitch=.05, wire=.003), False)
bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=.03, radius2=.024, depth=H + .05, location=(0, 0, (H + .05) / 2)); post = bpy.context.object; post.name = 'post'; steel = mat('steel', (.03, .06, .04), .45, .4); post.data.materials.append(steel); bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=.019, depth=BAY, location=(BAY / 2, 0, H), rotation=(0, math.pi / 2, 0)); rail = bpy.context.object; rail.data.materials.append(steel); bpy.ops.object.shade_smooth()
bays = []; posts = []
for x0, z0, x1, z1 in ((-RW, -RL, RW, -RL), (RW, -RL, RW, RL), (RW, RL, -RW, RL), (-RW, RL, -RW, -RL)):
    L = math.hypot(x1 - x0, z1 - z0); n = round(L / BAY); hd = math.degrees(math.atan2(-(z1 - z0), x1 - x0))
    for k in range(n): t = (k + .5) / n; bays.append([round(x0 + (x1 - x0) * t, 3), 0, round(z0 + (z1 - z0) * t, 3), round(hd, 1), 1, 1, 1]); bays[-1][4] = round(L / n / BAY, 4); posts.append([round(x0 + (x1 - x0) * k / n, 3), 0, round(z0 + (z1 - z0) * k / n, 3), round(hd, 1), round(L / n / BAY, 4), 1, 1])
# ---- blob trees, near and far make; a scalloped hedge along the right side
def blob(name, sub, seed):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1); o = bpy.context.object; o.name = name
    for v in o.data.vertices:
        p = v.co.copy(); d = 1 + .22 * noise.noise(p * 1.7 + Vector((seed, 0, 0))) + .1 * noise.noise(p * 4.1 + Vector((0, seed, 0))); v.co = Vector((p.x * d * 2.3, p.y * d * 2.3, p.z * d * 2.0 + 4.3))
    o.data.materials.append(mat(name + '_leaf', (.07, .14, .05), .9)); bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_cone_add(vertices=8 if sub > 1 else 5, radius1=.24, radius2=.13, depth=3.2, location=(0, 0, 1.6)); t = bpy.context.object; t.data.materials.append(mat(name + '_bark', (.12, .09, .07), .95)); bpy.ops.object.shade_smooth(); return [o, t]
near = blob('tree_a', 3, 1); far = blob('tree_b', 1, 1)
trees = [[-RW - 1.3, -.1, -6.0, 40, 1.5], [RW + 1.2, -.1, 8.5, 200, 1.35]]  # two that lean over the fence: their shade must lie on the court
while len(trees) < 90:
    x, z = rnd.uniform(-60, 34), rnd.uniform(-48, 56)
    if abs(x) < RW + 2.2 and abs(z) < RL + 2.2: continue
    if 9.6 < abs(x) < 11.6 and abs(z) < RL + 4: continue  # the walkers' paths stay clear
    h = height(x, z)
    if h < -1.5: continue
    trees.append([round(x, 2), round(h - .1, 2), round(z, 2), round(rnd.uniform(0, 360)), round(rnd.uniform(.75, 1.5), 2)])
HV = []; HF = []; n = 220; prof = [(-.45, 0), (-.5, .9), (-.36, 1.25), (0, 1.42), (.36, 1.25), (.5, .9), (.45, 0)]
for k in range(n + 1):
    z = -RL - 3 + (2 * RL + 6) * k / n; top = .82 + .18 * abs(math.sin(z * math.pi / 2.4)) + .03 * noise.noise(Vector((z * 2, 0, 0)))
    for px, py in prof: HV.append(B(12.2 + px * (1 + .08 * noise.noise(Vector((z * 1.3, py, 2)))), py * top, z))
for k in range(n):
    for j in range(len(prof) - 1): q = k * len(prof) + j; HF.append((q, q + len(prof), q + len(prof) + 1, q + 1))
hedge = mesh('hedge', HV, HF, mat('hedge_leaf', (.05, .12, .04), .9))
# ---- out
I = {}; I['terrace'] = export.pack('terrace', [ter], OUT); I['lake'] = export.pack('lake', [lake], OUT); I['shore'] = export.pack('shore', [shore], OUT)
I['bay'] = export.pack('bay', [bay], OUT); I['post'] = export.pack('post', [post, rail], OUT); I['tree_a'] = export.pack('tree_a', near, OUT, glb=True); I['tree_b'] = export.pack('tree_b', far, OUT); I['hedge'] = export.pack('hedge', [hedge], OUT)
# ---- the same shapes with their light baked into the vertex colours (stand-in for a Blender bake: sun at 75/30 plus sky), drawn with no live lighting
SUN = Vector((math.cos(math.radians(75)) * math.sin(math.radians(30)), -math.cos(math.radians(75)) * math.cos(math.radians(30)), math.sin(math.radians(75))))
def baked(objs, name):
    out = []
    for o in objs:
        c = o.copy(); c.data = o.data.copy(); col.objects.link(c); me = c.data; m = me.materials[0].copy(); m['dream'] = 'baked'; me.materials[0] = m
        nrm = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', nrm); nrm = nrm.reshape(-1, 3); L = np.clip(.30 + .12 * nrm[:, 2] + .58 * np.clip(nrm @ np.array(SUN), 0, 1), 0, 1)
        for a in list(me.color_attributes): me.color_attributes.remove(a)
        a = me.color_attributes.new('light', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([np.repeat(L[:, None], 3, 1), np.ones((len(L), 1))]).astype(np.float32).ravel()); out.append(c)
    r = export.pack(name, out, OUT)
    for c in out: bpy.data.objects.remove(c)
    return r
I['tree_a_bk'] = baked(near, 'tree_a_bk'); I['tree_b_bk'] = baked(far, 'tree_b_bk'); I['hedge_bk'] = baked([hedge], 'hedge_bk'); I['shore_bk'] = baked([shore], 'shore_bk'); I['terrace_bk'] = baked([ter], 'terrace_bk')
# the court's shade from what stands near it: trees as placed, the hedge, the posts (the wire's own shade is too faint to matter here)
casters = [hedge]
for x, y, z, hd, s in trees:
    if abs(x) < 34 and abs(z) < 44:
        for src in near: o = bpy.data.objects.new('t', src.data); o.matrix_world = Matrix.Translation(B(x, y, z)) @ Matrix.Rotation(math.radians(hd), 4, 'Z') @ Matrix.Scale(s, 4) @ src.matrix_world; col.objects.link(o); casters.append(o)
for x, y, z, hd, s, _, _ in posts:
    o = bpy.data.objects.new('p', post.data); o.matrix_world = Matrix.Translation(B(x, y, z)) @ post.matrix_world; col.objects.link(o); casters.append(o)
I['shade'] = dict(bytes=export.shade(OUT + 'shade.webp', casters, res=512, spp=32))
man = dict(far=2600, haze=dict(D=900, k=1), shade='shade.webp',
    backdrop=[dict(file='../court/far.webp', az=[-75, 75], el=[-3, 23], centre=[0, 1.7, 5], reflect=True)] if '--backdrop' in sys.argv else [],
    assets=[dict(id='terrace', file='terrace.dpk', phase=0, receive=True), dict(id='lake', file='lake.dpk', phase=0), dict(id='shore', file='shore.dpk', phase=0, far=True),
            dict(id='fence', file='bay.dpk', phase=0, instances=bays), dict(id='posts', file='post.dpk', phase=0, cast=True, instances=posts),
            dict(id='hedge', file='hedge.dpk', phase=0, cast=True), dict(id='trees', lod=[dict(file='tree_a.dpk', to=30), dict(file='tree_b.dpk')], phase=1, cast=True, split=True, instances=trees)])
json.dump(man, open(OUT + 'manifest.json', 'w'), separators=(',', ':'))
import copy
def variant(f, fn):
    v = copy.deepcopy(man); fn(v); json.dump(v, open(OUT + f, 'w'), separators=(',', ':'))
A = lambda v, i: next(a for a in v['assets'] if a['id'] == i)
def noreceive(v):
    for a in v['assets']:
        if a['id'] != 'terrace': a['receive'] = False
def bk(v):
    A(v, 'trees')['lod'] = [dict(file='tree_a_bk.dpk', to=30), dict(file='tree_b_bk.dpk')]; A(v, 'trees')['cast'] = False; A(v, 'hedge')['file'] = 'hedge_bk.dpk'; A(v, 'hedge')['cast'] = False; A(v, 'shore')['file'] = 'shore_bk.dpk'
def bk_all(v): bk(v); A(v, 'terrace')['file'] = 'terrace_bk.dpk'; A(v, 'posts')['cast'] = False
def drop(*ids):
    def f(v): bk(v); v['assets'] = [a for a in v['assets'] if a['id'] not in ids]
    return f
variant('v_noreceive.json', noreceive); variant('v_baked.json', bk); variant('v_baked_all.json', bk_all); variant('v_baked_nolake.json', drop('lake')); variant('v_baked_nofence.json', drop('fence')); variant('v_baked_noterrace.json', drop('terrace'))
json.dump(I, open(OUT + 'numbers.json', 'w'), indent=1)
print('MANIFEST', os.path.getsize(OUT + 'manifest.json'), 'bytes;', len(bays), 'bays', len(posts), 'posts', len(trees), 'trees; total', sum(os.path.getsize(OUT + f) for f in os.listdir(OUT) if f.endswith(('.dpk', '.webp')) ) + os.path.getsize(OUT + 'manifest.json'), 'bytes')
