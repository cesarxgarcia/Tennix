# Tennix · dream · the dock behind the far fence: an L of weathered timber on piles, tall mooring poles, three rowing boats, and the
# sheet of water brought up to it (the "cove"). Built in Blender the video's way, light baked in Cycles, for the page.
#   Blender -b --factory-startup --python build.py -- still <out.png> px,py,pz ax,ay,az [fov]    one Cycles picture (page metres)
#   Blender -b --factory-startup --python build.py -- bake [spp]                                   writes v2/dream/dock/dock.dpk and cove.dpk
# Written in PAGE metres (x, y up, z); Blender = (x, -z, y).
import bpy, bmesh, sys, os, math, numpy as np
S = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build'; sys.path.insert(0, S + '/land'); sys.path.insert(0, S + '/page/tools')
from common import reset, light, cycles, shot, M
from mathutils import Matrix
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'
A = sys.argv[sys.argv.index('--') + 1:]; MODE = A[0]
sc = reset(); rng = np.random.default_rng(7)
# ---------------- the numbers ----------------
WL = -0.40                      # the water, 0.4 m under the court's ground
DK = 0.03                       # the deck's top: level with the terrace, a wooden path leading out
ZW = -19.45                     # the far wall's face
SX0, SX1, SZ1 = -8.92, -7.12, -59.7   # the path: along the left quay wall, from the far wall straight out (his sketch)
# ---------------- materials ----------------
def timber(name, lo, hi, along, wet=True, bleach=0.):
    m = M(name); pos = m.n('ShaderNodeNewGeometry').outputs['Position']; st = (1, 12, 12) if along == 'x' else ((12, 1, 12) if along == 'z' else (12, 12, 1))   # the grain: noise drawn out along the board (Blender axes)
    g = m.noise(3.0, 4, m.mapping(pos, st)); c = m.mix(m.ramp(g, .30, .72), lo + (1,), hi + (1,))
    k = m.ramp(m.noise(1.1, 3, pos), .45, .75); c = m.mix(m.math('MULTIPLY', k, .35), c, (.20, .19, .16, 1))                       # slow grey patches
    z = m.n('ShaderNodeSeparateXYZ'); m.l(pos, z.inputs[0])
    if wet: c = m.mix(m.ramp(z.outputs[2], WL + .10, WL + .42, (1, 1, 1, 1), (0, 0, 0, 1)), c, (.045, .050, .032, 1))               # dark and green where the water reaches
    if bleach: c = m.mix(m.math('MULTIPLY', m.ramp(z.outputs[2], .2, 1.6), bleach), c, (.38, .34, .28, 1))                          # sun-bleached toward the top
    m.l(c, m.b.inputs['Base Color']); m.l(m.bump(g, .5, .004), m.b.inputs['Normal']); m.b.inputs['Roughness'].default_value = .9; return m.m
def paint(name, rgb, rough=.55, dirt=.25):
    m = M(name); pos = m.n('ShaderNodeNewGeometry').outputs['Position']; st = m.ramp(m.noise(2.4, 3, m.mapping(pos, (1, 1, .12))), .5, .8)
    c = m.mix(m.math('MULTIPLY', st, dirt), tuple(rgb) + (1,), tuple(x * .45 for x in rgb) + (1,)); m.l(c, m.b.inputs['Base Color']); m.b.inputs['Roughness'].default_value = rough; return m.m
def flat(name, rgb, rough=.8):
    m = M(name); m.b.inputs['Base Color'].default_value = tuple(rgb) + (1,); m.b.inputs['Roughness'].default_value = rough; return m.m
MT = {}
for k, (lo, hi) in enumerate((((.15, .125, .095), (.29, .255, .20)), ((.18, .15, .115), (.33, .29, .235)), ((.13, .11, .085), (.26, .23, .185)), ((.20, .17, .13), (.36, .32, .26)))):
    MT['dx%d' % k] = timber('dx%d' % k, lo, hi, 'x', wet=False); MT['dz%d' % k] = timber('dz%d' % k, lo, hi, 'y', wet=False)   # Blender y = page z
MT.update(beamx=timber('beamx', (.13, .11, .09), (.24, .21, .17), 'x'), beamz=timber('beamz', (.13, .11, .09), (.24, .21, .17), 'y'),
          pile=timber('pile', (.12, .10, .08), (.25, .22, .18), 'up'), pole=timber('pole', (.11, .09, .07), (.23, .195, .15), 'up', bleach=.4),
          rope=flat('rope', (.50, .43, .30), .95), iron=flat('iron', (.05, .05, .05), .6),
          varn=paint('varn', (.165, .072, .03), .35, .15), varn2=paint('varn2', (.10, .044, .02), .35, .15), oar=paint('oar', (.30, .20, .10), .45, .1),
          white=paint('white', (.74, .72, .65), .5), sage=paint('sage', (.19, .29, .22), .5), cream=paint('cream', (.68, .62, .48), .5), grey=paint('grey', (.50, .48, .42), .6),
          foul=paint('foul', (.07, .05, .045), .7, .1), ctx=flat('ctx_water', (.03, .05, .05), .25), ctxw=flat('ctx_wall', (.30, .29, .26), .9), ctxg=flat('ctx_ground', (.17, .18, .15), .9))
exec(open(S + '/dock/geo_src.py').read())
D, CX = G('dock'), G('ctx')
# ---------------- the dock ----------------
def run(x0, x1, z0, z1, along):   # a stretch of deck; "along" = the way people walk it; the boards lie across
    bw, gap = .145, .012; L = (z0 - z1) if along == 'z' else (x1 - x0); n = int(L / (bw + gap)); pre = 'dx' if along == 'z' else 'dz'   # boards across a z-run lie along x
    for i in range(n):
        a = i * (bw + gap); t = .032; dy = float(rng.normal(0, .0025)); ov = float(rng.uniform(.03, .055)); m = pre + str(int(rng.integers(0, 4)))
        if along == 'z': D.box(x0 - ov, x1 + float(rng.uniform(.03, .055)), DK - t + dy, DK + dy, z0 - a - bw, z0 - a, m)
        else: D.box(x0 + a, x0 + a + bw, DK - t + dy, DK + dy, z1 - ov, z0 + float(rng.uniform(.03, .055)), m)
    bm_ = 'beamz' if along == 'z' else 'beamx'
    if along == 'z':
        for xb in (x0 + .08, x1 - .24, (x0 + x1) / 2 - .04): D.box(xb, xb + .08, DK - .032 - .17, DK - .032, z1, z0, bm_)
    else:
        for zb in (z0 - .08, z1 + .24, (z0 + z1) / 2 + .04): D.box(x0, x1, DK - .032 - .17, DK - .032, zb - .08, zb, bm_)
def piles(x, z, cap=None):
    lean = rng.normal(0, .012, 2); D.cyl((x + lean[0] * 1.5, WL - 1.5, z + lean[1] * 1.5), (x, DK - .032 - .17, z), .09, 10, 'pile', caps=False)
def pole(x, z, top):
    lean = rng.normal(0, .02, 2); p1 = (x + lean[0] * (top - WL), top, z + lean[1] * (top - WL)); D.cyl((x - lean[0] * 1.5, WL - 1.5, z - lean[1] * 1.5), p1, .105, 12, 'pole')
    D.cyl(p1, (p1[0], p1[1] + .035, p1[2]), .075, 12, 'pole')   # the worn, rounded head
run(SX0, SX1, ZW + .02, SZ1, 'z')
for z in np.arange(ZW - .9, SZ1 + .2, -2.6):   # piles: the water side ones stand a little proud of the deck, as posts to tie to
    piles(SX0 + .14, z); D.box(SX0 - .02, SX1 + .02, DK - .032 - .17 - .10, DK - .032 - .17, z - .06, z + .06, 'beamx')
    lean = rng.normal(0, .012, 2); top = DK + float(rng.uniform(.30, .42)); D.cyl((SX1 + .11 + lean[0], WL - 1.5, z + lean[1]), (SX1 + .11, top, z), .085, 10, 'pile'); D.cyl((SX1 + .11, top, z), (SX1 + .11, top + .025, z), .06, 10, 'pile')
def cleat(x, z, deg):
    D.push(x, DK, z, deg); D.box(-.03, .03, 0, .05, -.02, .02, 'iron'); D.box(-.11, .11, .05, .075, -.018, .018, 'iron'); D.pop()
for (x, z, deg) in ((SX1 - .12, -25.95, 90), (SX1 - .14, -55.5, 90), (SX1 - .12, -57.1, 90)): cleat(x, z, deg)
def coil(x, z, r=.21):
    for k in range(3):
        rr = r - k * .012; n = 18
        for i in range(n):
            a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; D.cyl((x + rr * math.cos(a0), DK + .016 + k * .028, z + rr * math.sin(a0)), (x + rr * math.cos(a1), DK + .016 + k * .028, z + rr * math.sin(a1)), .015, 5, 'rope', caps=False)
coil(SX0 + .45, -30.2); coil(SX0 + .5, -58.6, .19)
# the life ring on its post, on the quay beside the path's far end
def lifering(x, z, face):
    fx, fz = math.sin(math.radians(face)), math.cos(math.radians(face)); rx, rz = fz, -fx; P_ = lambda u, y, d: (x + rx * u + fx * d, y, z + rz * u + fz * d)
    D.cyl(P_(0, .03, 0), P_(0, 1.42, 0), .05, 8, 'pile'); c = np.array(P_(0, 1.08, .075))   # no backboard (his word: it hid the ring)
    R_, r_, NU, NV = .31, .06, 24, 8; N = np.array((fx, 0, fz)); U = np.array((rx, 0, rz)); Y = np.array((0, 1., 0))
    pt = lambda i, j: c + (R_ + r_ * math.cos(2 * math.pi * j / NV)) * (math.cos(2 * math.pi * i / NU) * U + math.sin(2 * math.pi * i / NU) * Y) + r_ * math.sin(2 * math.pi * j / NV) * N
    for i in range(NU):
        m = 'lbwhite' if ((i + 1) % 6) < 2 else 'lbred'
        if i % 6 == 0:   # the grab rope, looped between four lashings
            for k in range(6): t0, t1 = k / 6, (k + 1) / 6; q = lambda t: c + (R_ + r_ + .012 + .05 * math.sin(math.pi * t)) * (math.cos(2 * math.pi * (i + 6 * t) / NU) * U + math.sin(2 * math.pi * (i + 6 * t) / NU) * Y) + .01 * N; D.cyl(q(t0), q(t1), .008, 4, 'rope', caps=False)
        for j in range(NV): mid = (pt(i, j) + pt(i + 1, j + 1)) / 2; cen = c + R_ * (math.cos(2 * math.pi * (i + .5) / NU) * U + math.sin(2 * math.pi * (i + .5) / NU) * Y); D.face([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], m, mid - cen)
GRAB = True
MT['lbred'] = paint('lbred', (.50, .07, .035), .6, .2); MT['lbwhite'] = paint('lbwhite', (.74, .71, .62), .6, .2); MT['creamh'] = paint('creamh', (.66, .60, .46), .5)
# the boats' colours come from the scene (his word: merge with the surroundings): the clubhouse's ochre render, its shutter green sun-faded, its roof timber, and bare weathered wood like the dock
MT['och'] = paint('och', (.50, .39, .24), .6, .3); MT['grn'] = paint('grn', (.075, .15, .10), .6, .3); MT['tim'] = paint('tim', (.22, .155, .095), .7, .3); MT['bare'] = paint('bare', (.31, .26, .20), .8, .35)
lifering(-9.55, -59.2, 40)
def rope(p0, p1, sag, r=.012, n=10):
    p0, p1 = np.array(p0, float), np.array(p1, float); P = [p0 + (p1 - p0) * t - np.array((0, sag * 4 * t * (1 - t), 0)) for t in np.linspace(0, 1, n + 1)]
    for a, b in zip(P[:-1], P[1:]): D.cyl(a, b, r, 5, 'rope', caps=False)
# ---------------- a rowing boat ----------------
def boat(cx, cz, yaw, hull, strake, inside, trim, roll=0., pitch=0., L=3.6, B=1.36, DP=.46, oars=True):
    NU, NV, T = 26, 9, .022; ya, ro, pi_ = math.radians(yaw), math.radians(roll), math.radians(pitch)
    Ry = np.array([[math.cos(ya), 0, math.sin(ya)], [0, 1, 0], [-math.sin(ya), 0, math.cos(ya)]]); Rx = np.array([[1, 0, 0], [0, math.cos(ro), -math.sin(ro)], [0, math.sin(ro), math.cos(ro)]]); Rz = np.array([[math.cos(pi_), -math.sin(pi_), 0], [math.sin(pi_), math.cos(pi_), 0], [0, 0, 1]])
    R = Ry @ Rz @ Rx; O = np.array((cx, WL - .13, cz))
    X = lambda p: tuple(O + R @ np.array(p, float))      # local: x along the boat (bow at +), y up from the keel, z across
    f = lambda u: (.60 + .40 * math.sin(u / .42 * math.pi / 2)) if u <= .42 else max(0., math.cos((u - .42) / .58 * math.pi / 2)) ** .8
    yk = lambda u: .05 * ((.45 - u) / .45) ** 2 if u < .45 else .13 * ((u - .45) / .55) ** 2.4
    ys = lambda u: DP * (1 + .05 * ((.4 - u) / .4) ** 2) if u < .4 else DP * (1 + .30 * ((u - .4) / .6) ** 2)
    def sect(u, inner=0.):
        w = max(B / 2 * f(u) - inner, .004); k = yk(u) + inner; s_ = ys(u); pts = []
        for j in range(-NV, NV + 1):
            q = abs(j) / NV; a = q * math.pi / 2; pts.append(((u - .5) * L, k + (s_ - k) * (1 - math.cos(a)) ** 1.15, math.copysign(w * math.sin(a) ** .8, j) if j else 0.))
        return pts
    US = [i / NU for i in range(NU + 1)]; OUT = [sect(u) for u in US]; INN = [sect(min(u, .985), T) for u in US]
    cen = np.array((0, DP * .6, 0))
    for i in range(NU):
        for j in range(2 * NV):
            q = max(abs(j - NV), abs(j + 1 - NV)); m = strake if q == NV else (foul if False else hull)
            a, b, c, d = OUT[i][j], OUT[i + 1][j], OUT[i + 1][j + 1], OUT[i][j + 1]; mid = (np.array(a) + np.array(c)) / 2
            D.face([X(a), X(b), X(c), X(d)], 'foul' if mid[1] < .10 and q < NV - 1 else m, R @ (mid - cen) * (1, 1, 1))
            a, b, c, d = INN[i][j], INN[i + 1][j], INN[i + 1][j + 1], INN[i][j + 1]; mid = (np.array(a) + np.array(c)) / 2
            D.face([X(a), X(b), X(c), X(d)], inside, R @ (cen + (0, .6, 0) - mid))
        for j in (0, 2 * NV):   # the gunwale: a cap over the planking and a rail outside it
            a, b = np.array(OUT[i][j]), np.array(OUT[i + 1][j]); c, d = np.array(INN[i + 1][j]), np.array(INN[i][j]); sg = -1 if j == 0 else 1; up = np.array((0, .012, 0)); o_ = np.array((0, 0, sg * .022)); dn = np.array((0, -.045, 0))
            D.face([X(a + up + o_), X(b + up + o_), X(c + up - o_ * .6), X(d + up - o_ * .6)], trim, R @ np.array((0, 1, 0)))
            D.face([X(a + up + o_), X(b + up + o_), X(b + dn + o_), X(a + dn + o_)], trim, R @ np.array((0, 0, sg))); D.face([X(c + up - o_ * .6), X(d + up - o_ * .6), X(d + dn - o_ * .6), X(c + dn - o_ * .6)], trim, R @ np.array((0, 0, -sg)))
    o0, i0 = OUT[0], INN[0]; tc = np.array(o0[NV]) + (0, .2, 0)   # the transom
    for j in range(2 * NV):
        D.face([X(o0[j]), X(o0[j + 1]), X(tc)], strake, R @ np.array((-1, 0, 0))); a, b = np.array(i0[j]) + (T, 0, 0), np.array(i0[j + 1]) + (T, 0, 0); D.face([X(a), X(b), X(tc + (T, 0, 0))], inside, R @ np.array((1, 0, 0)))
    D.face([X(o0[0]), X(tc), X(o0[2 * NV])], strake, R @ np.array((-1, 0, 0))); D.face([X(np.array(i0[0]) + (T, 0, 0)), X(tc + (T, 0, 0)), X(np.array(i0[2 * NV]) + (T, 0, 0))], inside, R @ np.array((1, 0, 0)))
    D.face([X(np.array(o0[0]) + (-.004, .014, 0)), X(np.array(o0[2 * NV]) + (-.004, .014, 0)), X(np.array(o0[2 * NV]) + (T + .01, .014, 0)), X(np.array(o0[0]) + (T + .01, .014, 0))], trim, R @ np.array((0, 1, 0)))
    def lbox(x0, x1, y0, y1, z0, z1, m):   # a box in the boat's own frame
        c = O + R @ np.array(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); D.obox(c, (R[:, 0], R[:, 1], R[:, 2]), ((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), m)
    for u in (.20, .47, .72):                                           # three thwarts
        w = B / 2 * f(u) * math.sin(math.acos(max(0., 1 - ((ys(u) - .15 - yk(u)) / (ys(u) - yk(u))) ** (1 / 1.15)))) ** .8 - T; lbox((u - .5) * L - .11, (u - .5) * L + .11, ys(u) - .15, ys(u) - .125, -w, w, trim)
    for k in range(-2, 3): lbox(-.34 * L, .22 * L, yk(.45) + .055, yk(.45) + .07, k * .105 - .045, k * .105 + .045, 'grey' if inside != 'grey' else 'varn')   # the bottom boards
    lbox(.40 * L, .47 * L, ys(.9) - .10, ys(.9) - .08, -.10, .10, trim)                                               # the breasthook at the bow
    if oars:
        for sg in (-1, 1):
            a = np.array((-.30 * L, ys(.2) - .118, sg * .17)); b = np.array((.34 * L, ys(.72) - .10, sg * .12)); D.cyl(X(a), X(b), .019, 7, 'oar')
            d = (b - a) / np.linalg.norm(b - a); c = O + R @ (a - d * .22); D.obox(c, (R @ d, R[:, 1], R @ np.cross(d, (0, 1, 0))), (.27, .008, .065), 'oar')
    return X(((.5 - .012) * L, ys(.99) - .03, 0)), X((-.5 * L, ys(0) - .03, 0))      # where the painter ties on at the bow, and the stern
# three, each tied by the bow to the path and lying parallel to the baseline, side-on to the court (his word: otherwise hard to read as boats)
bA, sA = boat(-5.12, -26.00, 183, 'och', 'grn', 'grey', 'tim', roll=1.5)      # the loner, nearer the court (no nearer: the terrace edge hides the water up to about z -25)
bB, sB = boat(-5.10, -55.55, 178, 'grn', 'och', 'grey', 'tim', roll=-1.2, pitch=.4)   # two together at the far end, side by side
bC, sC = boat(-5.02, -57.15, 183, 'bare', 'tim', 'grey', 'tim', roll=1.0)
rope(bA, (SX1 - .12, DK + .07, -25.95), .05); rope(bB, (SX1 - .14, DK + .07, -55.5), .05); rope(bC, (SX1 - .12, DK + .07, -57.1), .05); rope(sB, sC, .03)
# ---------------- what stands round it, for the light only ----------------
CX.box(-300, 300, WL - .02, WL, -400, ZW, 'ctx'); CX.box(-9, 8, -6, .05, ZW, ZW + .4, 'ctxw'); CX.box(-9, 8, -.02, 0, ZW, 40, 'ctxg'); CX.box(-11.6, -9.0, -6, .05, -60, ZW, 'ctxw')
od, oc = D.obj(), CX.obj()
bm = bmesh.new(); bm.from_mesh(od.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004); bm.to_mesh(od.data); bm.free()
od.data.polygons.foreach_set('use_smooth', np.ones(len(od.data.polygons), bool)); od.data.set_sharp_from_angle(angle=math.radians(38)); od.data.update()
print('TRIS dock', sum(len(p.vertices) - 2 for p in od.data.polygons))
so = light(sc)
if MODE == 'still':
    p = np.array([float(v) for v in A[2].split(',')]); at = np.array([float(v) for v in A[3].split(',')]); f_ = at - p; f_ /= np.linalg.norm(f_); r = np.cross(f_, (0, 1, 0)); r /= np.linalg.norm(r); u = np.cross(r, f_)
    mw = np.eye(4); mw[:3, 0] = r; mw[:3, 1] = u; mw[:3, 2] = -f_; mw[:3, 3] = p; C = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])
    cd = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cd); sc.collection.objects.link(co); sc.camera = co; cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(float(A[4]) if len(A) > 4 else 30); cd.clip_start = .1; cd.clip_end = 5000
    co.matrix_world = Matrix((C @ mw).tolist()); cycles(sc, 64, 1400, 788); shot(sc, A[1])
if MODE == 'bake':
    import export
    cycles(sc, int(A[1]) if len(A) > 1 else 192, 64, 64); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; sc.render.bake.margin = 6
    def pick(o):
        for x in sc.objects: x.select_set(False)
        o.select_set(True); bpy.context.view_layer.objects.active = o
    MT['wref'] = flat('wref', (1, 1, 1), 1.); Rf = G('ref'); Rf.face([(300, 80, 300), (302, 80, 300), (302, 80, 302), (300, 80, 302)], 'wref', (0, 1, 0)); ro = Rf.obj()
    a = ro.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); ro.data.color_attributes.active_color = a; pick(ro); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    c = np.empty(len(a.data) * 4, np.float32); ro.data.color_attributes['Col'].data.foreach_get('color', c); Wl = c.reshape(-1, 4)[:, :3].mean(0); print('WHITE LEVEL', Wl)
    pick(od); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.002); bpy.ops.object.mode_set(mode='OBJECT')
    RES = 2048; img = bpy.data.images.new('dock_atlas', RES, RES, float_buffer=True, alpha=False)
    for m in od.data.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n; n.select = True
    pick(od); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR', 'DIRECT', 'INDIRECT'}, target='IMAGE_TEXTURES')
    px = np.empty(RES * RES * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4); used = float((px[:, :3].sum(1) > 0).mean()); print('ATLAS used %.0f%%  mean lit %.3f' % (used * 100, float((px[:, :3] / Wl).mean() / max(used, 1e-6))))
    px[:, :3] = np.clip(px[:, :3] / Wl * .5, 0, 1); px[:, 3] = 1; img.pixels.foreach_set(px.ravel()); img.pack()
    t = M('dock_t'); n = t.n('ShaderNodeTexImage'); n.image = img; t.l(n.outputs[0], t.b.inputs['Base Color']); t.m['dream'] = 'baked'; t.m['dream_gain'] = 4.0; t.m['dream_twoSided'] = 1
    me = od.data; me.materials.clear(); me.materials.append(t.m); me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32)); me.update()
    export.pack('dock', [od], V + 'dock/', tex=2048, q=84)
    # the cove: the lake's sheet brought up behind the far wall, out to where the far picture's own water takes over
    w = M('water'); w.b.inputs['Base Color'].default_value = (.012, .035, .045, 1); w.b.inputs['Roughness'].default_value = .05; w.m['dream'] = 'water'; w.m['dream_deep'] = [.012, .035, .045]; w.m['dream_shallow'] = [.04, .1, .09]; w.m['dream_ripple'] = .02
    MT['water'] = w.m; Wg = G('cove')
    def sheet(x0, x1, z0, z1, n=6):
        for i in range(n):
            for j in range(n):
                xa, xb = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; za, zb = z0 + (z1 - z0) * j / n, z0 + (z1 - z0) * (j + 1) / n; Wg.face([(xa, WL, za), (xb, WL, za), (xb, WL, zb), (xa, WL, zb)], 'water', (0, 1, 0))
    sheet(-9.0, 141.0, ZW, -61.0); sheet(-159.0, 141.0, -61.0, -211.0)
    ow = Wg.obj()
    while ow.data.uv_layers: ow.data.uv_layers.remove(ow.data.uv_layers[0])
    export.pack('cove', [ow], V + 'dock/', tex=64, q=80)
    bpy.ops.wm.save_as_mainfile(filepath=S + '/dock/dock.blend')
