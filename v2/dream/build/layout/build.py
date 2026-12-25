# Blender blockout of the dream world, built from layout.json: grey big shapes only, through the loop's own cameras (cams.json).
# /Volumes/Blender/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python build.py -- [frames, comma separated] [plan]
import bpy, bmesh, json, math, sys, os, random
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)) + '/'
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
FRAMES = [int(v) for v in A[0].split(',')] if A and A[0] else [0, 10, 17, 40, 120, 166, 205, 266]
L = json.load(open(HERE + 'layout.json')); C = json.load(open(HERE + 'cams.json')); OUT = HERE + 'blockout/'; os.makedirs(OUT, exist_ok=True)
rnd = random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
B = lambda x, y, z: Vector((x, -z, y))                      # page metres -> Blender
RW, RL = L['court']['fence_x'], L['court']['fence_z']; LAKE = L['lake_y']
# ---- materials: flat greys with a little tint so water, plants and stone can be told apart; air mixes them toward the sky with distance
MATS = {}
def mat(name, rgb, air=16000.0):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N = t.nodes.new; Lk = t.links.new
    b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); o = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = 1.0
    if 'Specular IOR Level' in b.inputs: b.inputs['Specular IOR Level'].default_value = 0.0
    cam = N('ShaderNodeCameraData'); d = N('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = -air; e = N('ShaderNodeMath'); e.operation = 'EXPONENT'; f = N('ShaderNodeMath'); f.operation = 'SUBTRACT'; f.inputs[0].default_value = 1
    em = N('ShaderNodeEmission'); em.inputs[0].default_value = (0.62, 0.72, 0.84, 1); em.inputs[1].default_value = 0.55; mx = N('ShaderNodeMixShader')
    Lk(cam.outputs['View Distance'], d.inputs[0]); Lk(d.outputs[0], e.inputs[0]); Lk(e.outputs[0], f.inputs[1]); Lk(f.outputs[0], mx.inputs[0]); Lk(b.outputs[0], mx.inputs[1]); Lk(em.outputs[0], mx.inputs[2]); Lk(mx.outputs[0], o.inputs[0])
    MATS[name] = m; return m
G = dict(ground=(0.42, 0.44, 0.38), stone=(0.55, 0.53, 0.50), path=(0.70, 0.68, 0.62), plant=(0.22, 0.30, 0.20), dark=(0.12, 0.17, 0.12), water=(0.20, 0.33, 0.42), rock=(0.50, 0.48, 0.46), roof=(0.60, 0.40, 0.30), court=(0.36, 0.40, 0.34), white=(0.9, 0.9, 0.9),
         steel=(0.10, 0.14, 0.11), body=(0.75, 0.72, 0.68), ball=(0.85, 0.9, 0.1), ridgeA=(0.10, 0.17, 0.12), ridgeB=(0.11, 0.18, 0.14), ridgeC=(0.16, 0.20, 0.24), ridgeD=(0.13, 0.18, 0.18), wood=(0.5, 0.36, 0.22), pale=(0.86, 0.84, 0.80), orange=(0.85, 0.5, 0.2))
def mesh(name, verts, faces, m, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.materials.append(mat(m, G[m]))
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me); col.objects.link(o); return o
def box(name, mn, mx, m):
    x0, y0, z0 = mn; x1, y1, z1 = mx; v = [B(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    return mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m)
def prism(name, poly, y0, y1, m):
    n = len(poly); v = [B(x, y1, z) for x, z in poly] + [B(x, y0, z) for x, z in poly]; f = [tuple(range(n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; return mesh(name, v, f, m)
def lathe(name, at, prof, m, seg=20):      # prof: [(r, y)] from bottom to top, round the upright through `at`
    v = []; f = []
    for r, y in prof:
        for k in range(seg): a = 2 * math.pi * k / seg; v.append(B(at[0] + r * math.cos(a), at[1] + y, at[2] + r * math.sin(a)))
    for j in range(len(prof) - 1):
        for k in range(seg): f.append((j * seg + k, j * seg + (k + 1) % seg, (j + 1) * seg + (k + 1) % seg, (j + 1) * seg + k))
    f.append(tuple(range(seg))); f.append(tuple(range((len(prof) - 1) * seg, len(prof) * seg))); return mesh(name, v, f, m, True)
def blob(name, at, r, h, m, y0=0.0):       # a soft rounded mass, r wide and h tall, its underside at y0 above `at`
    return lathe(name, at, [(r * math.sin(math.pi * t) ** 0.7 + 0.01, y0 + h * (1 - math.cos(math.pi * t)) / 2) for t in [k / 10 for k in range(11)]], m)
def tube(name, a, b, r, m, seg=6):
    a, b = Vector(a), Vector(b); d = (b - a); q = d.to_track_quat('Z', 'Y'); v = []
    for p in (a, b):
        for k in range(seg): an = 2 * math.pi * k / seg; v.append(p + q @ Vector((r * math.cos(an), r * math.sin(an), 0)))
    return v, [(k, (k + 1) % seg, seg + (k + 1) % seg, seg + k) for k in range(seg)]
def tubes(name, segs, r, m, seg=6):
    V = []; Fc = []
    for a, b in segs:
        v, f = tube('', a, b, r, m, seg); n = len(V); V += v; Fc += [tuple(i + n for i in q) for q in f]
    return mesh(name, V, Fc, m)
# ---- the court and what stays on it
box('court', (-RW, -0.2, -RL), (RW, 0, RL), 'court')
cw, cs, cb, sv = L['court']['doubles_x'], L['court']['singles_x'], L['court']['baseline_z'], L['court']['service_z']; ln = []
for x in (-cw, -cs, cs, cw): ln.append((x - .025, -cb, x + .025, cb))
for z in (-cb, cb): ln.append((-cw, z - .05, cw, z + .05))
for z in (-sv, sv): ln.append((-cs, z - .025, cs, z + .025))
ln.append((-.025, -sv, .025, sv)); V = []; Fc = []
for x0, z0, x1, z1 in ln: n = len(V); V += [B(x0, .004, z0), B(x1, .004, z0), B(x1, .004, z1), B(x0, .004, z1)]; Fc.append((n, n + 1, n + 2, n + 3))
mesh('lines', V, Fc, 'white')
box('net_tape', (-6.4, 0.86, -0.01), (6.4, 0.93, 0.01), 'white'); tubes('net', [(B(x, 0, 0), B(x, 0.9, 0)) for x in [k * 0.4 - 6.4 for k in range(33)]] + [(B(-6.4, y, 0), B(6.4, y, 0)) for y in (0.2, 0.45, 0.7)], 0.006, 'steel', 4)
tubes('net_posts', [(B(s * 6.44, 0, 0), B(s * 6.44, 1.07, 0)) for s in (-1, 1)], 0.04, 'steel', 8)
box('chair', (-8.4, 0, -0.45), (-7.3, 1.9, 0.45), 'steel'); box('chair_seat', (-8.2, 1.9, -0.3), (-7.6, 2.5, 0.3), 'pale')
for z in (-3.4, 3.4): box('bench', (-8.9, 0, z - 0.9), (-8.0, 0.45, z + 0.9), 'wood'); box('bench_back', (-8.9, 0.45, z - 0.9), (-8.8, 0.88, z + 0.9), 'wood')
def person(name, m='body'): return lathe(name, (0, 0, 0), [(0.10, -0.92), (0.16, -0.5), (0.19, 0.0), (0.22, 0.45), (0.10, 0.6), (0.11, 0.72), (0.09, 0.86), (0.01, 0.9)], m, 10)   # round the hips
near, farp = person('near'), person('far', 'steel'); ballo = blob('ball', (0, 0, 0), 0.05, 0.10, 'ball', -0.05); walkers = [person('w%d' % i) for i in range(3)]
# ---- the dream world
def el_fence(e):
    h = e['h']; segs = []; rails = []; wires = []
    for side, P in e['posts'].items():
        for i, (x, z) in enumerate(P): segs.append((B(x, 0, z), B(x, h + 0.03, z)))
        (x0, z0), (x1, z1) = P[0], P[-1]; rails.append((B(x0, h, z0), B(x1, h, z1))); rails.append((B(x0, 0.05, z0), B(x1, 0.05, z1)))
        Ls = math.hypot(x1 - x0, z1 - z0); dx, dz = (x1 - x0) / Ls, (z1 - z0) / Ls; p = 0.30                # a coarse stand-in for the 50 mm mesh: wires every 30 cm, both diagonals
        for k in range(int((Ls + h) / p) + 1):
            s = k * p
            for sg in (1, -1):
                a0 = max(0.0, s - h); a1 = min(Ls, s); ya0 = s - a0; ya1 = s - a1
                if sg < 0: a0, a1 = Ls - a0, Ls - a1
                wires.append((B(x0 + dx * a0, min(h, ya0), z0 + dz * a0), B(x0 + dx * a1, max(0, ya1), z0 + dz * a1)))
    tubes('fence_posts', segs, e['post_d'] / 2, 'steel', 8); tubes('fence_rails', rails, e['top_rail_d'] / 2, 'steel', 6); tubes('fence_mesh', wires, 0.004, 'steel', 3)
    for c in e.get('climbers', []): blob('climber', (c['post'][0], 0, c['post'][1]), c['w'] / 2, c['h'], 'plant')
    for g in e['gates']:
        x = RW if g['side'] == 'right' else -RW; tubes(g['id'], [(B(x, 0, g['z'][0]), B(x, g['h'], g['z'][0])), (B(x, 0, g['z'][1]), B(x, g['h'], g['z'][1])), (B(x, g['h'], g['z'][0]), B(x, g['h'], g['z'][1]))], 0.035, 'steel', 8)
def el_hedge(e):
    x0, x1 = e['x']; z0, z1 = e['z']; d = e['dips_at_z']; bay = d[1] - d[0]; n = int((z1 - z0) / 0.12); V = []; Fc = []
    for i in range(n + 1):
        z = z0 + (z1 - z0) * i / n; fr = ((z - d[0]) / bay) % 1; h = e['dip'] + (e['crest'] - e['dip']) * math.sin(math.pi * fr) ** 0.8
        V += [B(x0, 0, z), B(x0 - 0.0, h * 0.82, z), B(x0 + 0.22, h, z), B(x1 - 0.22, h, z), B(x1, h * 0.82, z), B(x1, 0, z)]
        if i: a = (i - 1) * 6; Fc += [(a + k, a + k + 1, a + 6 + k + 1, a + 6 + k) for k in range(5)]
    Fc += [(0, 1, 2, 3, 4, 5), tuple(range(n * 6, n * 6 + 6))]; mesh(e['id'], V, Fc, 'plant', True)
def el_cliff(e):
    F_ = e['foot']; T = e['top_h']; Bs = e.get('base', [0] * len(F_)); V = []; Fc = []
    for i, (x, z) in enumerate(F_):
        V += [B(x, Bs[i] - 8, z), B(x, Bs[i], z), B(x - e['lean'] * 0.35, Bs[i] + (T[i] - Bs[i]) * 0.55, z), B(x - e['lean'], T[i], z), B(x - e['depth'], T[i] + 2, z), B(x - e['depth'], Bs[i] - 8, z)]
        if i: a = (i - 1) * 6; Fc += [(a + k, a + k + 1, a + 6 + k + 1, a + 6 + k) for k in range(5)]
    Fc += [(5, 4, 3, 2, 1, 0), tuple(range((len(F_) - 1) * 6, len(F_) * 6))]; mesh(e['id'], V, Fc, 'rock')
def el_skirt(e):
    I, O = e['inner'], e['outer']; n = len(I); V = [B(x, e['y_in'], z) for x, z in I] + [B(x, e['y_out'] - 0.5, z) for x, z in O]; mesh(e['id'], V, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], 'ground')
def el_roof(e):
    (x0, z0), (x1, z1) = e['min'], e['max']; box(e['id'] + '_walls', (x0 + 0.4, e['floor'], z0 + 0.4), (x1 - 0.4, e['eaves'], z1 - 0.4), 'pale'); hz = (z1 - z0) / 2; zc = (z0 + z1) / 2
    V = [B(x0, e['eaves'], z0), B(x1, e['eaves'], z0), B(x1, e['eaves'], z1), B(x0, e['eaves'], z1), B(x0 + hz, e['ridge'], zc), B(x1 - hz, e['ridge'], zc)]; mesh(e['id'], V, [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)], 'roof')
def el_cedar(e):
    x, y, z = e['at']; h = e['h']; lathe('cedar_trunk', e['at'], [(e['trunk_d'] / 2 * 1.3, 0), (e['trunk_d'] / 2, 2), (e['trunk_d'] / 2 * 0.6, h * 0.7), (0.05, h * 0.95)], 'wood', 10)
    tiers = [(e['clear_trunk'], 0.86), (e['clear_trunk'] + 3.0, 1.0), (e['clear_trunk'] + 6.2, 0.9), (e['clear_trunk'] + 9.2, 0.72), (e['clear_trunk'] + 11.8, 0.5), (e['clear_trunk'] + 13.9, 0.28)]
    for i, (yy, k) in enumerate(tiers):   # flat layered pads, each a little off centre, sky between them
        a = i * 2.4; blob('cedar_tier', (x + 0.9 * math.cos(a) * k, yy, z + 0.9 * math.sin(a) * k), e['crown_r'] * k, 1.9, 'dark')
def build(e):
    k = e['kind']
    if k == 'prism': prism(e['id'], e['poly'], e['y0'], e['y1'], 'ground')
    elif k == 'box': box(e['id'], e['min'], e['max'], 'path' if 'path' in e['id'] and 'shelf' not in e['id'] else 'plant' if e['id'] in ('bed_left', 'hedge_back') else 'stone' if e['by'] == 'hard' or 'retaining' in e['id'] or 'wall' in e['id'] or 'edge' in e['id'] else 'ground')
    elif k == 'skirt': el_skirt(e)
    elif k == 'disc': lathe(e['id'], e['at'], [(0.0, 0), (e['r'], 0)], 'water', 96)
    elif k == 'fence': el_fence(e)
    elif k == 'hedge': el_hedge(e)
    elif k == 'pots':
        for x, z in e['at']: lathe('pot', (x, 0, z), [(e['d'] * 0.3, 0), (e['d'] / 2, e['h'])], 'roof', 10); blob('pot_plant', (x, e['h'], z), e['d'] * 0.7, e['plant_h'], 'plant')
    elif k == 'cones':
        for it in e['items']: lathe(e['id'], it['at'], [(it['r'] * 0.5, 0.3), (it['r'], it['h'] * 0.3), (it['r'] * 0.8, it['h'] * 0.6), (it['r'] * 0.35, it['h'] * 0.9), (0.02, it['h'])], 'dark', 10)
    elif k == 'roof': el_roof(e)
    elif k == 'umbrellas':
        for x, z in e['at']: lathe('umbrella', (x, e['y'], z), [(0.03, 0), (0.03, e['h'] - 0.35), (e['r'], e['h'] - 0.35), (0.02, e['h'])], 'orange', 12)
        for x, z in e['loungers']: box('lounger', (x - 0.35, e['y'], z - 0.95), (x + 0.35, e['y'] + 0.35, z + 0.95), 'white')
    elif k == 'cedar': el_cedar(e)
    elif k == 'cliff': el_cliff(e)
    elif k == 'pine':
        lathe('pine_trunk', e['at'], [(e['trunk_d'] / 2 * 1.3, 0), (e['trunk_d'] / 2, 1.5), (e['trunk_d'] / 2 * 0.7, e['canopy_y'][0] + 1)], 'wood', 8); blob('pine_canopy', e['at'], e['canopy_r'], e['canopy_y'][1] - e['canopy_y'][0], 'dark', e['canopy_y'][0])
    elif k == 'pines':
        for it in e['items']: lathe('pine_trunk', it['at'], [(0.25, -3), (0.16, it['h'] * 0.6)], 'wood', 8); blob('pine_canopy', it['at'], it['r'], it['h'] * 0.5, 'dark', it['h'] * 0.5)
    elif k == 'palms':
        for it in e['items']: lathe('palm_trunk', it['at'], [(0.22, 0), (0.15, it['h'])], 'wood', 8); blob('palm_crown', (it['at'][0], it['at'][1] + it['h'] - 0.9, it['at'][2]), it['r'], 2.2, 'plant')
for e in L['elements'] + (L.get('options', []) if os.environ.get('OPT') else []): build(e)
# far field: each ridge a slope from the lake up to its crest line, at its real distance
eye = L['far']['eye']
for r in L['far']['ridges']:
    P = r['profile_bearing_elev']; V = []; Fc = []; b0, b1 = P[0][0], P[-1][0]; n = int(b1 - b0)
    for i in range(n + 1):
        b = b0 + i; j = max(k for k in range(len(P)) if P[k][0] <= b); j = min(j, len(P) - 2); t = (b - P[j][0]) / (P[j + 1][0] - P[j][0]); el = P[j][1] + (P[j + 1][1] - P[j][1]) * t
        d = r['dist'][0] + (r['dist'][1] - r['dist'][0]) * i / max(1, n); yc = eye[1] + d * math.tan(math.radians(el)); w = max(250.0, (yc - LAKE) * 1.7); s, c = math.sin(math.radians(b)), math.cos(math.radians(b))
        V += [B((d - w) * s, LAKE - 1, -(d - w) * c), B((d - w * 0.45) * s, LAKE + (yc - LAKE) * 0.62, -(d - w * 0.45) * c), B(d * s, yc, -d * c), B((d + w) * s, LAKE - 1, -(d + w) * c)]
        if i: a = (i - 1) * 4; Fc += [(a + k, a + 4 + k, a + 4 + k + 1, a + k + 1) for k in range(3)]
    mesh('ridge ' + r['id'], V, Fc, 'ridge' + r['id'][0])
for m_ in L['far']['marks']:
    if m_['id'] in ('village', 'hamlet'):
        V = []; Fc = []
        for k in range(46 if m_['id'] == 'village' else 14):
            b = math.radians(m_['bearing'] + rnd.uniform(-.5, .5) * m_['width_deg']); d = m_['dist'] + rnd.uniform(0, 160); y = LAKE + 3 + (d - m_['dist']) * 0.5; x, z = d * math.sin(b), -d * math.cos(b); s = rnd.uniform(7, 13); n = len(V)
            V += [B(x + dx, y + dy, z + dz) for dx in (-s, s) for dy in (0, 9) for dz in (-s * .7, s * .7)]; Fc += [tuple(n + i for i in q) for q in [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]]
        mesh(m_['id'], V, Fc, 'pale')
# ---- light: the page's sun, a plain sky
D = L['sun']['dir_to_sun']; sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = 2.2; sl.angle = 0.02; so = bpy.data.objects.new('sun', sl); so.rotation_euler = B(*D).to_track_quat('Z', 'Y').to_euler(); col.objects.link(so)
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.62, 0.72, 0.84, 1); bg.inputs[1].default_value = 0.55
cd = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cd); col.objects.link(co); sc.camera = co; cd.sensor_fit = 'VERTICAL'; cd.clip_start = 0.2; cd.clip_end = 40000
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = 960; sc.render.resolution_y = 540; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 90
try: sc.view_settings.view_transform = 'Standard'
except Exception as ex: print('view transform kept:', sc.view_settings.view_transform, ex)
try: sc.eevee.taa_render_samples = 16
except Exception as ex: print('samples kept', ex)
CB = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))     # page -> Blender, as a matrix
def place(o, p): o.location = B(*p)
def at_frame(f):
    fr = C['frames'][f]; m = Matrix([fr['mw'][i::4] for i in range(4)]); co.matrix_world = CB @ m; cd.angle_y = math.radians(fr['fov']); cd.type = 'PERSP'
    place(near, fr['near']); near.hide_render = not fr['nearVis']; place(farp, fr['far']); place(ballo, fr['ball'])
    for i, w in enumerate(C['walkers']):
        q = [p for p in w['hip_path_f_x_y_z'] if p[0] == f]; walkers[i].hide_render = f < 118 or not q
        if q: place(walkers[i], q[0][1:])
if len(A) > 1 and A[1] == 'plan':   # from straight above: 110 m across, and the whole lake side
    at_frame(266)
    for nm, sz in (('plan_110', 110.0), ('plan_400', 400.0)):
        cd.type = 'ORTHO'; cd.ortho_scale = sz * 16 / 9 if False else sz; cd.sensor_fit = 'VERTICAL'; co.matrix_world = Matrix.Translation((0, 0, 3000)); cd.clip_end = 40000; sc.render.resolution_x = 1200; sc.render.resolution_y = 1200; sc.render.filepath = OUT + nm + '.jpg'; bpy.ops.render.render(write_still=True)
    for nm, key in (('E1', 'E1_whole_court'), ('E2', 'E2_whole_fence'), ('E3', 'E3_with_lake')):   # the last shot pulled back: straight down, the far baseline at the top
        p = L['end_views'][key]['pos']; cd.type = 'PERSP'; cd.angle_y = math.radians(32); co.matrix_world = Matrix.Translation(B(*p)); sc.render.resolution_x = 960; sc.render.resolution_y = 540; sc.render.filepath = OUT + nm + '.jpg'; bpy.ops.render.render(write_still=True)
else:
    for f in FRAMES: at_frame(f); sc.render.filepath = OUT + 'B%03d.jpg' % f; bpy.ops.render.render(write_still=True); print('RENDERED', f)
print('TRIS', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
