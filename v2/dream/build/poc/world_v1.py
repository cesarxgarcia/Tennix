# POC: the far world built the video's way (noise terrain, real tree instances, real water, air and mist as volumes), one Cycles still
# from the loop's frame-0 camera. Blender axes: (x, y, z) = page (x, -z, y). Run: Blender -b --factory-startup --python world.py -- W H SPP OUT
import bpy, bmesh, sys, os, math, time, numpy as np
sys.path.insert(0, '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land')
from common import reset, light, cycles, shot, M, mesh_np
from mathutils import Vector, Matrix, noise as mnoise
A = sys.argv[sys.argv.index('--') + 1:]; W, HH, SPP, OUT = int(A[0]), int(A[1]), int(A[2]), A[3]
t0 = time.time(); sc = reset(); col = sc.collection
L = -3.0                                    # lake surface, metres under the court
CAM = (-1.26913, -16.21966, 1.63183)
rng = np.random.default_rng(7)
perm = rng.permutation(256); perm = np.r_[perm, perm]; ang = rng.random(256) * 2 * np.pi
def mr(M_, v, a, b, lo=0., hi=1.):
    n = M_.n('ShaderNodeMapRange'); n.inputs[1].default_value = a; n.inputs[2].default_value = b; n.inputs[3].default_value = lo; n.inputs[4].default_value = hi; M_.l(v, n.inputs[0]); return n.outputs[0]
def sm(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)
def perlin(x, y):
    xi = np.floor(x).astype(np.int64); yi = np.floor(y).astype(np.int64); xf = x - xi; yf = y - yi
    u = xf * xf * xf * (xf * (xf * 6 - 15) + 10); v = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
    def g(ix, iy, dx, dy): a = ang[perm[perm[ix & 255] + (iy & 255)]]; return np.cos(a) * dx + np.sin(a) * dy
    return ((g(xi, yi, xf, yf) * (1 - u) + g(xi + 1, yi, xf - 1, yf) * u) * (1 - v) + (g(xi, yi + 1, xf, yf - 1) * (1 - u) + g(xi + 1, yi + 1, xf - 1, yf - 1) * u) * v) * 1.41
def fbm(x, y, o=5):
    s = 0; a = .5
    for i in range(o): s = s + a * perlin(x + 17.3 * i, y - 9.1 * i); x = x * 2.03; y = y * 2.03; a *= .5
    return s
def ridged(x, y, o=7):
    s = 0; a = .5; w = 1
    for i in range(o):
        n = 1 - np.abs(perlin(x + 31.7 * i, y + 13.9 * i)); n = n * n * w; w = np.clip(n * 2, 0, 1); s = s + n * a; x = x * 2.07; y = y * 2.07; a *= .5
    return s
D = np.array([math.sin(math.radians(32)), math.cos(math.radians(32))]); N = np.array([D[1], -D[0]]); A0 = 732 * D; LEN = 6200.
PEAKS = [(11500, -700, 3150, 4300), (8200, 2300, 1250, 1900), (11500, -4200, 1900, 2600), (16500, 5200, 1700, 4200), (15500, -7500, 1500, 3800)]   # along, across(+right), height, size
WF = None
def height(x, y):
    wx = x + 280 * perlin(x / 1900 + 3.1, y / 1900 + 7.7); wy = y + 280 * perlin(x / 1900 + 11.3, y / 1900 + 1.9)
    px = x - A0[0]; py = y - A0[1]; s = px * D[0] + py * D[1]; v = px * N[0] + py * N[1]; sc_ = np.clip(s, 0, LEN)
    r = np.hypot(px - sc_ * D[0], py - sc_ * D[1]); rad = np.hypot(x, y)
    g = r - (700 - 260 * sm(sc_ / 3200) + (80 * perlin(x / 420, y / 420) + 20 * perlin(x / 95 + 5, y / 95)) * sm((rad - 70) / 350))   # metres inland from the shore
    left = sm((-v + 400) / 800); Hr = (560 + 200 * sm(s / 5000)) * left + (400 + 260 * sm(s / 5000)) * (1 - left)
    env = (Hr * sm(g / 1300) ** 1.15) ** 3
    for (al, ac, hp, sz) in PEAKS:
        cx = A0[0] + al * D[0] + ac * N[0]; cy = A0[1] + al * D[1] + ac * N[1]; env = env + (hp * np.exp(-(np.hypot(wx - cx, wy - cy) / sz) ** 1.7) * sm(g / 3600)) ** 3
    env = np.cbrt(env); R = ridged(wx / 3000, wy / 3000)
    land = L + 1.3 * (1 - np.exp(-np.maximum(g, 0) / 12)) + env * (.52 + .50 * R) + 9 * fbm(x / 150, y / 150, 4) * sm(env / 160)
    if WF is not None:                                                             # a cliff band for the waterfall: altitudes 1330..1670 squeezed into a wall
        wg = np.exp(-((x - WF[0]) ** 2 + (y - WF[1]) ** 2) / 650. ** 2); a_ = (land - L - 1330) / 340; land = land + wg * (np.where((a_ > 0) & (a_ < 1), L + 1330 + 340 * sm(sm(a_)), land) - land)
    land = land * (1 - (1 - sm((rad - 26) / 20)))                                  # the court's flat terrace
    return np.where(g > 0, land, L - np.minimum(-g * .10, 25)), g
def field(x, y):
    h, g = height(x, y); hx = height(x + 6, y)[0]; hy = height(x, y + 6)[0]; nz = 1 / np.sqrt(1 + ((hx - h) / 6) ** 2 + ((hy - h) / 6) ** 2); return h, g, nz
def forest(x, y, h, g, nz):
    alt = h - L
    return (g > 0) * sm((alt - 1.5) / 3) * (1 - sm((alt + 180 * perlin(x / 700, y / 700) - 1150) / 250)) * sm((nz - .62) / .12) * sm((np.hypot(x, y) - 55) / 25) * sm((perlin(x / 380 + 9, y / 380 + 4) + .55) / .15)
# ---- the waterfall's place: on the big mountain's face, a little right of the summit line (bearing 30.2, summit 28.8)
WAZ = math.radians(30.2); rr_ = np.arange(7000., 13000., 15.); hh_ = height(CAM[0] + rr_ * math.sin(WAZ), CAM[1] + rr_ * math.cos(WAZ))[0] - L
i_ = int(np.argmax(hh_ > 1500)); WF = (CAM[0] + rr_[i_] * math.sin(WAZ), CAM[1] + rr_[i_] * math.cos(WAZ)); print('waterfall at', WF, 'range', rr_[i_])
# ---- land: a fan of ground as the camera sees it (fine near, coarse far)
NT, NR = 1300, 1500; th = math.radians(32.5) + np.linspace(-math.radians(44), math.radians(44), NT); rho = 2.0 * (23000 / 2.0) ** np.linspace(0, 1, NR)
TT, RR = np.meshgrid(th, rho); X = CAM[0] + RR * np.sin(TT); Y = CAM[1] + RR * np.cos(TT); Hh, G, NZ = field(X, Y); F = forest(X, Y, Hh, G, NZ)
lawn = (G > 0) * (1 - sm((np.hypot(X, Y) - 34) / 14))
idx = np.arange(NR * NT).reshape(NR, NT); q = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], 2).reshape(-1, 4)
m = M('land'); pos = m.n('ShaderNodeNewGeometry').outputs['Position']; nrm = m.n('ShaderNodeNewGeometry').outputs['Normal']; f = m.attr('forest'); lw = m.attr('lawn')
sp = m.n('ShaderNodeSeparateXYZ'); m.l(pos, sp.inputs[0]); z = sp.outputs['Z']; x_ = sp.outputs['X']; sn = m.n('ShaderNodeSeparateXYZ'); m.l(nrm, sn.inputs[0]); nz = sn.outputs['Z']
nb = m.noise(1 / 900, 4, pos); nm = m.noise(1 / 120, 5, pos); nf = m.noise(1 / 9, 5, pos, .7); nt = m.noise(1 / 2.2, 3, pos, .7)
fc = m.mix(m.ramp(nf, .3, .75), (.016, .034, .012, 1), (.042, .075, .022, 1)); fc = m.mix(m.ramp(nb, .35, .7), fc, m.mix(.5, fc, (.05, .06, .018, 1)))
mead = m.mix(m.ramp(nm, .3, .75), (.042, .072, .020, 1), (.070, .090, .030, 1)); ground = m.mix(f, mead, fc)
strat = m.noise(1 / 40, 6, m.mapping(pos, (1, 1, 9)), .65); rk = m.mix(m.ramp(strat, .3, .72), (.045, .043, .042, 1), (.125, .118, .110, 1)); rk = m.mix(m.ramp(nf, .3, .8), rk, (.085, .075, .065, 1))
alt = m.math('ADD', z, m.math('MULTIPLY', m.math('SUBTRACT', nm, .5), 420)); alt = m.math('ADD', alt, m.math('MULTIPLY', m.math('SUBTRACT', nb, .5), 380))
rockm = m.math('MAXIMUM', m.ramp(nz, .60, .80, (1, 1, 1, 1), (0, 0, 0, 1)), mr(m, alt, 1350, 1800)); ground = m.mix(rockm, ground, rk)
snowm = m.math('MULTIPLY', m.ramp(m.math('ADD', mr(m, alt, 1700, 2450), m.math('MULTIPLY', m.math('SUBTRACT', m.noise(1 / 70, 4, pos), .5), .9)), .42, .58), m.ramp(m.math('ADD', nz, m.math('MULTIPLY', m.math('SUBTRACT', nf, .5), .45)), .30, .55)); ground = m.mix(snowm, ground, (.83, .86, .90, 1))
ground = m.mix(mr(m, z, L + .1, L + .75, 1., 0.), ground, m.mix(m.ramp(nt, .3, .7), (.060, .054, .045, 1), (.115, .105, .088, 1)))   # shore pebbles
stripe = m.math('GREATER_THAN', m.math('SINE', m.math('MULTIPLY', x_, math.pi / 1.6)), 0); lc = m.mix(stripe, (.046, .080, .020, 1), (.064, .102, .028, 1)); lc = m.mix(m.ramp(nt, .25, .8), lc, m.mix(.35, lc, (.10, .10, .035, 1))); lc = m.mix(m.ramp(m.noise(1 / 6., 4, pos), .45, .75), lc, m.mix(.3, lc, (.11, .10, .045, 1)))
ground = m.mix(lw, ground, lc); m.l(ground, m.b.inputs['Base Color']); m.b.inputs['Roughness'].default_value = .85; m.b.inputs['Specular IOR Level'].default_value = .2
m.l(m.bump(nf, .5, 1.5, m.bump(nm, .35, 4.)), m.b.inputs['Normal'])
mesh_np('land', np.stack([X, Y, Hh], 2).reshape(-1, 3), q, m.m, attrs=dict(forest=F.ravel(), lawn=lawn.ravel()))
print('land', NR * NT, 'verts  max height', float(Hh.max()), round(time.time() - t0, 1), 's'); sys.stdout.flush()
# ---- trees: real crowns, a copy for every tree
def tree_mesh(name, kind, seed):
    bm = bmesh.new(); r = np.random.default_rng(seed)
    def blob(c, rad, squash=1., sub=3):
        vs = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.)['verts']; c = Vector(c)
        for v in vs:
            d = v.co.normalized(); k = 1 + .32 * mnoise.noise(d * 2.3 + Vector((seed * 7.1, c.x * 9, c.z * 5))) + .16 * mnoise.noise(d * 5.6 + Vector((c.y * 11, seed * 3.3, 0))) + .07 * mnoise.noise(d * 13 + c * 20)
            v.co = c + Vector((d.x * rad * k, d.y * rad * k, d.z * rad * k * squash))
    if kind == 'broad':
        blob((0, 0, .66), .30, .95)
        for i in range(int(r.integers(6, 9))):
            a = r.random() * 6.283; rr = .14 + .14 * r.random(); blob((rr * math.cos(a) * 1.25, rr * math.sin(a) * 1.25, .46 + .36 * r.random()), .15 + .10 * r.random(), .85)
        bmesh.ops.create_cone(bm, cap_ends=False, segments=7, radius1=.035, radius2=.022, depth=.5, matrix=Matrix.Translation((0, 0, .25)))
    elif kind == 'conifer':
        for i in range(6):
            t = i / 5; blob((.02 * r.standard_normal(), .02 * r.standard_normal(), .22 + .68 * t), .17 * (1 - t) + .035, 1.5, 2)
        bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=.025, radius2=.015, depth=.3, matrix=Matrix.Translation((0, 0, .15)))
    else:
        blob((0, 0, .52), .085, 5.6, 3)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return me
def leafmat(name, ca, cb, cc):
    t = M(name); oi = t.n('ShaderNodeObjectInfo'); oc = t.n('ShaderNodeTexCoord').outputs['Object']
    c = t.mix(t.ramp(oi.outputs['Random'], .1, .9), ca, cb); c = t.mix(t.ramp(t.noise(1 / 500, 3, oi.outputs['Location']), .42, .66), c, cc)
    lf = t.noise(22, 4, oc, .75); c = t.mix(t.ramp(lf, .3, .72), t.mix(.55, c, (.004, .010, .004, 1)), c)
    s = t.n('ShaderNodeSeparateXYZ'); t.l(oc, s.inputs[0]); c = t.mix(t.ramp(s.outputs['Z'], .25, .8), t.mix(.45, c, (.004, .010, .004, 1)), c)
    t.l(c, t.b.inputs['Base Color']); t.b.inputs['Roughness'].default_value = .5; t.b.inputs['Specular IOR Level'].default_value = .25; t.l(t.bump(lf, 1., .035), t.b.inputs['Normal']); return t.m
MB = leafmat('broad', (.030, .066, .014, 1), (.058, .100, .022, 1), (.070, .082, .026, 1)); MC = leafmat('conif', (.011, .030, .014, 1), (.020, .046, .020, 1), (.016, .034, .018, 1))
KINDS = [(tree_mesh('b1', 'broad', 1), MB), (tree_mesh('b2', 'broad', 2), MB), (tree_mesh('b3', 'broad', 3), MB), (tree_mesh('c1', 'conifer', 4), MC), (tree_mesh('c2', 'conifer', 5), MC), (tree_mesh('cy', 'cyp', 6), MC)]
for me, mt in KINDS: me.materials.append(mt)
NC = 1500000; tt = math.radians(32.5) + (rng.random(NC) * 2 - 1) * math.radians(43); rr = np.sqrt(rng.random(NC) * (7800 ** 2 - 60 ** 2) + 60 ** 2)
tx = CAM[0] + rr * np.sin(tt); ty = CAM[1] + rr * np.cos(tt); th_, tg, tnz = field(tx, ty); keep = rng.random(NC) < forest(tx, ty, th_, tg, tnz) * np.minimum(1, (4200 / rr) ** 1.4)
tx, ty, th_, rr = tx[keep], ty[keep], th_[keep], rr[keep]; n = len(tx); alt = th_ - L; u = rng.random(n)
pc = sm((alt - 500) / 600) * .75 + .05; kind = np.where(u < pc, 3 + (rng.random(n) < .5), rng.integers(0, 3, n)); kind = np.where((alt < 60) & (rng.random(n) < .06), 5, kind)
size = np.where(kind >= 3, 17 + 11 * rng.random(n), 13 + 11 * rng.random(n)); size = np.where(kind == 5, 13 + 8 * rng.random(n), size); rot = rng.random(n) * 6.283; a3 = np.array([0, 2.0944, 4.18879])
for ki, (me, mt) in enumerate(KINDS):
    s = kind == ki; k = int(s.sum())
    if not k: continue
    R = .8774 * size[s][:, None]; a = rot[s][:, None] + a3[None, :]; V = np.stack([tx[s][:, None] + R * np.cos(a), ty[s][:, None] + R * np.sin(a), np.repeat((th_[s] - .3)[:, None], 3, 1)], 2).reshape(-1, 3)
    par = mesh_np('trees%d' % ki, V, np.arange(3 * k).reshape(k, 3), None, smooth=False); ch = bpy.data.objects.new('tree%d' % ki, me); col.objects.link(ch); ch.parent = par
    par.instance_type = 'FACES'; par.use_instance_faces_scale = True; par.instance_faces_scale = 1.0; par.show_instancer_for_render = False
print('trees', n, round(time.time() - t0, 1), 's'); sys.stdout.flush()
# ---- the waterfall: a ribbon of white water down the cliff, spray at its foot
hh_ = height(CAM[0] + rr_ * math.sin(WAZ), CAM[1] + rr_ * math.cos(WAZ))[0] - L; i_ = int(np.argmax(hh_ > 1690)); px_, py_ = CAM[0] + rr_[i_] * math.sin(WAZ), CAM[1] + rr_[i_] * math.cos(WAZ); PTS = []
for k in range(500):
    xa = np.array([px_, px_ + 5, px_]); ya = np.array([py_, py_, py_ + 5]); h3 = height(xa, ya)[0]; gx_, gy_ = (h3[1] - h3[0]) / 5, (h3[2] - h3[0]) / 5; gl = math.hypot(gx_, gy_) + 1e-6; PTS.append((px_, py_, float(h3[0]), -gx_ / gl, -gy_ / gl))
    if h3[0] - L < 1270: break
    px_ -= 5 * gx_ / gl; py_ -= 5 * gy_ / gl
PTS = np.array(PTS); nP = len(PTS); tpar = np.linspace(0, 1, nP); wid = 6 + 13 * tpar; print('waterfall', nP, 'points, drop', PTS[0, 2] - PTS[-1, 2])
toc = np.array([CAM[0] - PTS[:, 0], CAM[1] - PTS[:, 1]]).T; toc /= np.linalg.norm(toc, axis=1)[:, None]; sx, sy = -toc[:, 1], toc[:, 0]
WV = np.concatenate([np.stack([PTS[:, 0] - sx * wid + toc[:, 0] * 6, PTS[:, 1] - sy * wid + toc[:, 1] * 6, PTS[:, 2] + 3], 1), np.stack([PTS[:, 0] + sx * wid + toc[:, 0] * 6, PTS[:, 1] + sy * wid + toc[:, 1] * 6, PTS[:, 2] + 3], 1)])
WQ = [[k, k + 1, nP + k + 1, nP + k] for k in range(nP - 1)]; WUV = np.concatenate([np.stack([np.zeros(nP), tpar], 1), np.stack([np.ones(nP), tpar], 1)])
fm = M('fall'); uv = fm.n('ShaderNodeTexCoord').outputs['UV']; su = fm.n('ShaderNodeSeparateXYZ'); fm.l(uv, su.inputs[0]); st_ = fm.noise(1, 4, fm.mapping(uv, (9, 1.4, 1)), .7)
edge = fm.math('SUBTRACT', 1, fm.math('POWER', fm.math('ABSOLUTE', fm.math('SUBTRACT', fm.math('MULTIPLY', su.outputs['X'], 2), 1)), 2.5)); ends = fm.math('MULTIPLY', mr(fm, su.outputs['Y'], 0, .06), mr(fm, su.outputs['Y'], .9, 1, 1., .25))
fm.l(fm.math('MULTIPLY', fm.math('MULTIPLY', fm.ramp(st_, .30, .62), edge), ends), fm.b.inputs['Alpha']); fm.b.inputs['Base Color'].default_value = (.9, .93, .95, 1); fm.b.inputs['Roughness'].default_value = 1; fm.b.inputs['Emission Color'].default_value = (.9, .95, 1, 1); fm.b.inputs['Emission Strength'].default_value = .35
mesh_np('fall', WV, WQ, fm.m, smooth=True, uv=WUV)
# ---- water: real refraction over the lake bed, calm lanes and ruffled lanes
w = M('water'); t = w.t; pos = w.n('ShaderNodeNewGeometry').outputs['Position']; b = w.b
b.inputs['Base Color'].default_value = (1, 1, 1, 1); b.inputs['Transmission Weight'].default_value = 1; b.inputs['IOR'].default_value = 1.333
lanes = w.ramp(w.noise(1, 3, w.mapping(pos, (1 / 900, 1 / 160, 1)), .5), .42, .62); w.l(w.math('MULTIPLY', lanes, .07), b.inputs['Roughness'])
vd = w.n('ShaderNodeCameraData').outputs['View Distance']; nearf = mr(w, vd, 40, 500, 1., 0.); rip = w.noise(1, 3, w.mapping(pos, (1 / .9, 1 / .35, 1)), .6)
bp = w.n('ShaderNodeBump'); bp.inputs['Distance'].default_value = .004; w.l(rip, bp.inputs['Height']); w.l(w.math('MULTIPLY', nearf, w.math('ADD', .12, lanes)), bp.inputs['Strength']); w.l(bp.outputs[0], b.inputs['Normal'])
lp = w.n('ShaderNodeLightPath'); tr = w.n('ShaderNodeBsdfTransparent'); mx = w.n('ShaderNodeMixShader'); w.l(lp.outputs['Is Shadow Ray'], mx.inputs[0]); w.l(b.outputs[0], mx.inputs[1]); w.l(tr.outputs[0], mx.inputs[2]); w.l(mx.outputs[0], w.o.inputs[0])
va = w.n('ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value = (.30, .62, .58, 1); va.inputs['Density'].default_value = .35; w.l(va.outputs[0], w.o.inputs['Volume'])
S = 40000.; mesh_np('water', [(-S, -S, L), (S, -S, L), (S, S, L), (-S, S, L)], [[0, 1, 2, 3]], w.m, smooth=False)
# ---- air: thinner with height; mist lying on the far water
def box(name, lo, hi, mat):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name; o.scale = [hi[i] - lo[i] for i in range(3)]; o.location = [(hi[i] + lo[i]) / 2 for i in range(3)]; o.data.materials.append(mat); return o
def volmat(name, build):
    mt = bpy.data.materials.new(name); mt.use_nodes = True; t = mt.node_tree
    for nd in list(t.nodes): t.nodes.remove(nd)
    o = t.nodes.new('ShaderNodeOutputMaterial'); vs = t.nodes.new('ShaderNodeVolumeScatter'); t.links.new(vs.outputs[0], o.inputs['Volume']); build(t, vs); return mt
def air(t, vs):
    g = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'], s.inputs[0])
    a = t.nodes.new('ShaderNodeMath'); a.operation = 'DIVIDE'; a.inputs[1].default_value = -1500.; t.links.new(s.outputs['Z'], a.inputs[0]); e = t.nodes.new('ShaderNodeMath'); e.operation = 'EXPONENT'; t.links.new(a.outputs[0], e.inputs[0])
    d = t.nodes.new('ShaderNodeMath'); d.operation = 'MULTIPLY'; d.inputs[1].default_value = 8e-5; t.links.new(e.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], vs.inputs['Density'])
    vs.inputs['Color'].default_value = (.62, .78, 1, 1); vs.inputs['Anisotropy'].default_value = .3
def mist(t, vs):
    g = t.nodes.new('ShaderNodeNewGeometry'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / 520, 1 / 520, 1 / 30); t.links.new(g.outputs['Position'], mp.inputs['Vector'])
    nz_ = t.nodes.new('ShaderNodeTexNoise'); nz_.inputs['Scale'].default_value = 1; nz_.inputs['Detail'].default_value = 4; t.links.new(mp.outputs[0], nz_.inputs['Vector'])
    r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .50; r.color_ramp.elements[1].position = .72; t.links.new(nz_.outputs[0], r.inputs[0])
    s = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Position'], s.inputs[0]); hr = t.nodes.new('ShaderNodeMapRange'); hr.inputs[1].default_value = L; hr.inputs[2].default_value = L + 38; hr.inputs[3].default_value = 1; hr.inputs[4].default_value = 0; t.links.new(s.outputs['Z'], hr.inputs[0])
    ln = t.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; t.links.new(g.outputs['Position'], ln.inputs[0]); dr = t.nodes.new('ShaderNodeMapRange'); dr.inputs[1].default_value = 600; dr.inputs[2].default_value = 1700; t.links.new(ln.outputs['Value'], dr.inputs[0])
    a = t.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; t.links.new(r.outputs[0], a.inputs[0]); t.links.new(hr.outputs[0], a.inputs[1]); c = t.nodes.new('ShaderNodeMath'); c.operation = 'MULTIPLY'; t.links.new(a.outputs[0], c.inputs[0]); t.links.new(dr.outputs[0], c.inputs[1])
    d = t.nodes.new('ShaderNodeMath'); d.operation = 'MULTIPLY'; d.inputs[1].default_value = .0022; t.links.new(c.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], vs.inputs['Density']); vs.inputs['Color'].default_value = (1, 1, 1, 1); vs.inputs['Anisotropy'].default_value = .4
def spray(t, vs):
    tc = t.nodes.new('ShaderNodeTexCoord'); ln = t.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; t.links.new(tc.outputs['Object'], ln.inputs[0]); r_ = t.nodes.new('ShaderNodeMapRange'); r_.inputs[1].default_value = .1; r_.inputs[2].default_value = .5; r_.inputs[3].default_value = .0035; r_.inputs[4].default_value = 0; t.links.new(ln.outputs['Value'], r_.inputs[0]); t.links.new(r_.outputs[0], vs.inputs['Density']); vs.inputs['Color'].default_value = (1, 1, 1, 1)
fx, fy, fz = PTS[-1, 0], PTS[-1, 1], PTS[-1, 2]; box('spray', (fx - 190, fy - 190, fz - 50), (fx + 190, fy + 190, fz + 110), volmat('spray', spray))
box('air', (-14000, -3000, L - 30), (20000, 26000, 7000), volmat('air', air)); box('mist', (-6000, -500, L + .3), (9000, 12000, L + 38), volmat('mist', mist))
# ---- cloud shadows drifting over the slopes (the page's sky is part cloud), never over the court
cm = bpy.data.materials.new('cloudshadow'); cm.use_nodes = True; t = cm.node_tree; o = next(nd for nd in t.nodes if nd.type == 'OUTPUT_MATERIAL')
g = t.nodes.new('ShaderNodeNewGeometry'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / 2600, 1 / 2600, 1); t.links.new(g.outputs['Position'], mp.inputs['Vector']); nn = t.nodes.new('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value = 1; nn.inputs['Detail'].default_value = 5; t.links.new(mp.outputs[0], nn.inputs['Vector'])
r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .52; r.color_ramp.elements[1].position = .64; t.links.new(nn.outputs[0], r.inputs[0])
ln = t.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; t.links.new(g.outputs['Position'], ln.inputs[0]); dr = t.nodes.new('ShaderNodeMapRange'); dr.inputs[1].default_value = 4200; dr.inputs[2].default_value = 5200; t.links.new(ln.outputs['Value'], dr.inputs[0])
a = t.nodes.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; a.inputs[1].default_value = .8; t.links.new(r.outputs[0], a.inputs[0]); a2 = t.nodes.new('ShaderNodeMath'); a2.operation = 'MULTIPLY'; t.links.new(a.outputs[0], a2.inputs[0]); t.links.new(dr.outputs[0], a2.inputs[1])
df = t.nodes.new('ShaderNodeBsdfDiffuse'); df.inputs[0].default_value = (0, 0, 0, 1); tr = t.nodes.new('ShaderNodeBsdfTransparent'); mx = t.nodes.new('ShaderNodeMixShader'); t.links.new(a2.outputs[0], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(df.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0])
cs = mesh_np('cloudshadow', [(-S, -S, 3800), (S, -S, 3800), (S, S, 3800), (-S, S, 3800)], [[0, 1, 2, 3]], cm, smooth=False)
for k in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter'): setattr(cs, k, False)
# ---- the court as a stand-in: lines and net only
wl = M('line'); wl.b.inputs['Base Color'].default_value = (.82, .82, .80, 1); LV = []; LQ = []
def rect(x0, y0, x1, y1): k = len(LV); LV.extend([(x0, y0, .006), (x1, y0, .006), (x1, y1, .006), (x0, y1, .006)]); LQ.append([k, k + 1, k + 2, k + 3])
for y in (-11.885, 11.885): rect(-5.485, y - .05, 5.485, y + .05)
for x in (-5.485, 5.485, -4.115, 4.115): rect(x - .025, -11.885, x + .025, 11.885)
for y in (-6.4, 6.4): rect(-4.115, y - .025, 4.115, y + .025)
rect(-.025, -6.4, .025, 6.4); mesh_np('lines', LV, LQ, wl.m, smooth=False)
nm_ = M('net'); oc = nm_.n('ShaderNodeNewGeometry').outputs['Position']; s = nm_.n('ShaderNodeSeparateXYZ'); nm_.l(oc, s.inputs[0])
def wire(v): return nm_.math('LESS_THAN', nm_.math('FRACT', nm_.math('DIVIDE', v, .045)), .13)
al = nm_.math('MAXIMUM', nm_.math('MAXIMUM', wire(s.outputs['X']), wire(s.outputs['Z'])), nm_.math('GREATER_THAN', s.outputs['Z'], .93)); nm_.l(al, nm_.b.inputs['Alpha'])
nm_.l(nm_.mix(nm_.math('GREATER_THAN', s.outputs['Z'], .93), (.012, .012, .014, 1), (.85, .85, .83, 1)), nm_.b.inputs['Base Color']); mesh_np('net', [(-6.4, 0, 0), (6.4, 0, 0), (6.4, 0, .99), (-6.4, 0, .99)], [[0, 1, 2, 3]], nm_.m, smooth=False)
# ---- light as the page has it, the loop's frame-0 camera, render
light(sc); cycles(sc, SPP, W, HH); sc.cycles.volume_bounces = 1; sc.cycles.max_bounces = 8; sc.cycles.transmission_bounces = 8; sc.cycles.caustics_refractive = False; sc.cycles.caustics_reflective = False
cd = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cd); col.objects.link(co); sc.camera = co; cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(50); cd.clip_start = .1; cd.clip_end = 60000
co.matrix_world = Matrix(((0.842838, -0.038631, -0.536779, CAM[0]), (-0.536656, 0.014368, -0.843679, CAM[1]), (0.040305, 0.99915, -0.008622, CAM[2]), (0, 0, 0, 1)))
print('built', round(time.time() - t0, 1), 's'); sys.stdout.flush(); t1 = time.time(); shot(sc, OUT); print('render', round(time.time() - t1, 1), 's')
