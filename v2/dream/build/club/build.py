# Tennix · dream · the clubhouse on the left terraces, built in Blender the video's way (real geometry, path-traced light), for the page.
#   Blender -b --factory-startup --python build.py -- still <out.png> [frame]     one Cycles picture from the loop's camera at that frame (40)
#   Blender -b --factory-startup --python build.py -- bake                         bake the light and write v2/dream/club/club.dpk
# Written in PAGE metres (x, y up, z); Blender = (x, -z, y).
import bpy, bmesh, sys, os, math, json, numpy as np
S = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build'; sys.path.insert(0, S + '/land'); sys.path.insert(0, S + '/page/tools')
from common import reset, light, cycles, shot, M
from mathutils import Matrix
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'
A = sys.argv[sys.argv.index('--') + 1:]; MODE = A[0]
sc = reset()
# ---------------- the numbers ----------------
FL = 3.15                                   # the terrace floor (the old first wall's highest top is 3.12)
XF, XB, ZN, ZFAR = -20.2, -26.2, -12.0, -27.0   # the house: front and back wall, near and far gable
TZ0, TZ1 = -28.5, -7.0                      # the terrace, far and near end
Y1, YE = FL + 3.45, FL + 6.45               # first floor line, wall top
PIT, OV = math.radians(22), .75             # roof pitch, eaves overhang
BAYS = [-13.5, -16.5, -19.5, -22.5, -25.5]
FOOT = np.array([(-29, -15.40), (-27, -14.87), (-25, -14.33), (-23, -13.80), (-21, -13.72), (-19, -13.64), (-17, -13.56), (-15, -13.48), (-13, -13.40), (-11, -13.40), (-9, -13.53), (-7, -13.65)])   # the old first wall's foot (z, x), measured
def front(z): return float(np.interp(z, FOOT[:, 0], FOOT[:, 1])) + .04
# ---------------- materials (Cycles; the page gets their baked result) ----------------
def flat(name, rgb, rough=.8, var=0., scale=4.):
    m = M(name)
    if var:
        pos = m.n('ShaderNodeNewGeometry').outputs['Position']; f = m.noise(scale, 3, pos); c = m.mix(f, tuple(x * (1 - var) for x in rgb) + (1,), tuple(min(1, x * (1 + var)) for x in rgb) + (1,)); m.l(c, m.b.inputs['Base Color'])
    else: m.b.inputs['Base Color'].default_value = tuple(rgb) + (1,)
    m.b.inputs['Roughness'].default_value = rough; return m.m
def stucco():
    m = M('stucco'); pos = m.n('ShaderNodeNewGeometry').outputs['Position']; base = (.66, .50, .29, 1)
    c = m.mix(m.ramp(m.noise(.55, 4, pos), .35, .68), (.61, .43, .22, 1), (.71, .53, .29, 1))                                  # slow mottling
    st = m.ramp(m.noise(2.6, 3, m.mapping(pos, (1, 1, .05))), .56, .80); c = m.mix(m.math('MULTIPLY', st, .55), c, (.40, .31, .20, 1))   # rain streaks down the wall
    z = m.n('ShaderNodeSeparateXYZ'); m.l(pos, z.inputs[0]); damp = m.math('MULTIPLY', m.ramp(z.outputs[2], FL + .05, FL + 1.1, (1, 1, 1, 1), (0, 0, 0, 1)), m.ramp(m.noise(1.3, 3, pos), .3, .7))
    c = m.mix(m.math('MULTIPLY', damp, .5), c, (.36, .30, .22, 1)); m.l(c, m.b.inputs['Base Color'])                            # damp along the foot
    m.l(m.bump(m.noise(170, 2, pos), .3, .004), m.b.inputs['Normal']); m.b.inputs['Roughness'].default_value = .9; return m.m
def weathered(name, lo, hi, streak, rough=.85):
    m = M(name); pos = m.n('ShaderNodeNewGeometry').outputs['Position']; c = m.mix(m.ramp(m.noise(1.6, 4, pos), .3, .7), lo + (1,), hi + (1,))
    st = m.ramp(m.noise(3.2, 3, m.mapping(pos, (1, 1, .07))), .5, .78); c = m.mix(m.math('MULTIPLY', st, .6), c, streak + (1,)); m.l(c, m.b.inputs['Base Color'])
    m.l(m.bump(m.noise(90, 3, pos), .35, .006), m.b.inputs['Normal']); m.b.inputs['Roughness'].default_value = rough; return m.m
def canvas(name, rgb, tr):
    m = M(name); d = m.n('ShaderNodeBsdfDiffuse'); t = m.n('ShaderNodeBsdfTranslucent'); x = m.n('ShaderNodeMixShader'); d.inputs[0].default_value = t.inputs[0].default_value = tuple(rgb) + (1,); x.inputs[0].default_value = tr
    m.l(d.outputs[0], x.inputs[1]); m.l(t.outputs[0], x.inputs[2]); m.l(x.outputs[0], m.o.inputs[0]); return m.m
def stone_mat():
    m = M('stone'); t = m.n('ShaderNodeTexImage'); t.image = bpy.data.images.load(V + 'r2/wall_atlas_color.webp'); t.image.name = 'wall_atlas_color'; t.image.pack(); m.l(t.outputs[0], m.b.inputs['Base Color']); m.b.inputs['Roughness'].default_value = .9; m.m['dream'] = 'baked'; m.m['dream_gain'] = 4.0; m.m['dream_twoSided'] = 1; return m.m
MT = dict(stucco=stucco(), trim=weathered('trim', (.40, .37, .31), (.50, .47, .40), (.24, .22, .18)), plinth=flat('plinth', (.33, .32, .30), .85, .08, 3.),
          shutter=flat('shutter', (.030, .082, .052), .55, .16, 7.), frame=flat('frame', (.70, .68, .62), .6, .04), timber=flat('timber', (.24, .165, .10), .8, .2, 5.), rafter=flat('rafter', (.20, .13, .075), .8, .2, 5.),
          tile=flat('tile', (.46, .185, .09), .85, .28, 9.), iron=flat('iron', (.030, .034, .034), .5), marble=flat('marble', (.74, .73, .70), .35, .03), slat=flat('slat', (.40, .26, .14), .7, .15, 9.),
          chair=flat('chairframe', (.030, .072, .05), .5), copper=flat('copper', (.27, .15, .085), .45, .2, 3.), paving=flat('paving', (.56, .52, .45), .85, .1, 1.2), dark=flat('dark', (.015, .015, .015), .9),
          cantop=canvas('cantop', (.80, .74, .62), .45), canund=canvas('canund', (.80, .74, .62), .5), stone=stone_mat(), lamp=flat('lamp', (.75, .68, .5), .4),
          ctx=flat('ctx_ground', (.17, .18, .15), .9), ctxw=flat('ctx_wall', (.30, .29, .26), .9), ctxs=flat('ctx_stucco', (.66, .50, .29), .9))
gl = M('club_glass'); gl.b.inputs['Base Color'].default_value = (.12, .15, .17, 1); gl.b.inputs['Metallic'].default_value = 1; gl.b.inputs['Roughness'].default_value = .06; gl.m['dream'] = 'std'; MT['glass'] = gl.m
# ---------------- geometry helpers ----------------
class G:
    def __init__(s, name): s.name = name; s.v = []; s.f = []; s.mi = []; s.mats = []; s.uv = []; s.X = None
    def push(s, ox, oy, oz, deg=0.):
        a = math.radians(deg); c, n = math.cos(a), math.sin(a); s.X = lambda p: (ox + p[0] * c + p[2] * n, oy + p[1], oz - p[0] * n + p[2] * c)
    def pop(s): s.X = None
    def face(s, pts, m, hint=None, uv=None):
        pts = [tuple(map(float, p)) for p in pts]
        if hint is not None:
            a, b, c = np.array(pts[0]), np.array(pts[1]), np.array(pts[-1])
            if np.dot(np.cross(b - a, c - a), hint) < 0: pts = pts[::-1]; uv = uv[::-1] if uv else None
        if s.X: pts = [s.X(p) for p in pts]
        if m not in s.mats: s.mats.append(m)
        n = len(s.v); s.v += pts; s.f.append(list(range(n, n + len(pts)))); s.mi.append(s.mats.index(m)); s.uv += (uv or [(0, 0)] * len(pts))
    def obox(s, c, ax, h, m, seg=0., skip=()):   # centre, three unit axes, three half sizes
        c = np.array(c, float); ax = [np.array(a, float) for a in ax]; L = int(np.argmax(h)); n = max(1, int(math.ceil(2 * h[L] / seg))) if seg else 1
        for a in range(3):
            b, d = [i for i in range(3) if i != a]
            for sg in (-1, 1):
                if (('-', '', '+')[sg + 1] + 'xyz'[a]) in skip: continue
                P = lambda u, w: c + ax[a] * h[a] * sg + ax[b] * u + ax[d] * w
                if a == L or n == 1: s.face([P(-h[b], -h[d]), P(h[b], -h[d]), P(h[b], h[d]), P(-h[b], h[d])], m, ax[a] * sg)
                else:
                    for k in range(n):
                        t0 = -h[L] + 2 * h[L] * k / n; t1 = -h[L] + 2 * h[L] * (k + 1) / n
                        if b == L: s.face([P(t0, -h[d]), P(t1, -h[d]), P(t1, h[d]), P(t0, h[d])], m, ax[a] * sg)
                        else: s.face([P(-h[b], t0), P(h[b], t0), P(h[b], t1), P(-h[b], t1)], m, ax[a] * sg)
    def box(s, x0, x1, y0, y1, z0, z1, m, seg=0., skip=()):
        s.obox(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (abs(x1 - x0) / 2, abs(y1 - y0) / 2, abs(z1 - z0) / 2), m, seg, skip)
    def bar(s, p0, p1, w, t, m, seg=0., up=(0, 1, 0)):   # a straight member from p0 to p1: w wide (sideways), t deep (toward "up")
        p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; L = np.linalg.norm(d); d /= L; side = np.cross(d, up); side /= np.linalg.norm(side); u2 = np.cross(side, d); s.obox((p0 + p1) / 2, (d, u2, side), (L / 2, t / 2, w / 2), m, seg)
    def cyl(s, p0, p1, r, n, m, seg=0., caps=True, a0=0., a1=2 * math.pi):
        p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; L = np.linalg.norm(d); d /= L; e = np.array((0, 1, 0.)) if abs(d[1]) < .9 else np.array((1., 0, 0)); u = np.cross(d, e); u /= np.linalg.norm(u); w = np.cross(d, u)
        k = max(1, int(math.ceil(L / seg))) if seg else 1; ring = lambda t: [p0 + d * L * t + r * (math.cos(a) * u + math.sin(a) * w) for a in np.linspace(a0, a1, n + 1)]
        for j in range(k):
            A_, B_ = ring(j / k), ring((j + 1) / k)
            for i in range(n): mid = (A_[i] + A_[i + 1]) / 2 - (p0 + d * L * j / k); s.face([A_[i], A_[i + 1], B_[i + 1], B_[i]], m, mid - d * np.dot(mid, d))
        if caps and a1 - a0 > 6:
            for t_, dd in ((0, -d), (1, d)):
                rg = ring(t_); cen = p0 + d * L * t_
                for i in range(n): s.face([cen, rg[i], rg[i + 1]], m, dd)
    def obj(s, smooth=False):
        me = bpy.data.meshes.new(s.name); me.from_pydata([(p[0], -p[2], p[1]) for p in s.v], [], s.f); me.update()
        for m in s.mats: me.materials.append(MT[m])
        me.polygons.foreach_set('material_index', np.array(s.mi, np.int32)); lay = me.uv_layers.new(name='UVMap'); lay.data.foreach_set('uv', np.array(s.uv, np.float32).ravel())
        o = bpy.data.objects.new(s.name, me); sc.collection.objects.link(o); return o
class Wall:   # a wall plane: u runs along it, d is out from it
    def __init__(s, ax, c, sg): s.ax = ax; s.c = c; s.sg = sg; s.n = np.array((sg, 0, 0) if ax == 'x' else (0, 0, sg), float)
    def p(s, u, y, d=0.): return (s.c + s.sg * d, y, u) if s.ax == 'x' else (u, y, s.c + s.sg * d)
    def box(s, g, u0, u1, y0, y1, d0, d1, m, seg=0.): a = s.p(u0, y0, d0); b = s.p(u1, y1, d1); g.box(a[0], b[0], a[1], b[1], a[2], b[2], m, seg)
    def rect(s, g, u0, u1, y0, y1, m, d=0.): g.face([s.p(u0, y0, d), s.p(u1, y0, d), s.p(u1, y1, d), s.p(u0, y1, d)], m, s.n)
AT, VC, ST, GL, CX = G('club_atlas'), G('club_vcol'), G('club_stone'), G('club_glass'), G('club_context')
# ---------------- the house ----------------
def arch_bay(W, uc, hb, r, ys, ytop, lantern=True):
    y0 = FL; D = .24; N = 14; arc = [(uc + r * math.cos(t), ys + r * math.sin(t)) for t in np.linspace(0, math.pi, N + 1)]
    for sg in (-1, 1):                                                                                                   # the wall round the arch
        W.rect(AT, uc + sg * hb, uc + sg * r, y0 + .55, ys, 'stucco'); W.box(AT, uc + sg * hb, uc + sg * (r + .14), y0, y0 + .55, 0, .04, 'plinth'); W.rect(AT, uc + sg * (r + .14), uc + sg * r, y0, y0 + .55, 'stucco')
        half = arc[:N // 2 + 1] if sg > 0 else arc[N // 2:][::-1]; cor = (uc + sg * hb, ytop)
        poly = [(uc + sg * hb, ys)] + half + [(uc, ytop)]
        for k in range(len(poly) - 1): AT.face([W.p(*cor), W.p(*poly[k]), W.p(*poly[k + 1])], 'stucco', W.n)
        W.rect(AT, uc + sg * r, uc + sg * (r + .14), y0, ys, 'trim', .03)                                                 # stone jambs, then the reveal
        AT.face([W.p(uc + sg * r, y0, 0), W.p(uc + sg * r, ys, 0), W.p(uc + sg * r, ys, -D), W.p(uc + sg * r, y0, -D)], 'trim', np.array(W.p(-sg, 0, 0)) - np.array(W.p(0, 0, 0)))
        W.box(AT, uc + sg * (r + .18), uc + sg * (r - .02), ys - .10, ys + .04, 0, .06, 'trim')                           # impost
    for k in range(N):
        (u0, v0), (u1, v1) = arc[k], arc[k + 1]; o0 = (uc + (r + .14) * (u0 - uc) / r, ys + (r + .14) * (v0 - ys) / r); o1 = (uc + (r + .14) * (u1 - uc) / r, ys + (r + .14) * (v1 - ys) / r)
        AT.face([W.p(u0, v0, .03), W.p(u1, v1, .03), W.p(*o1, .03), W.p(*o0, .03)], 'trim', W.n)                          # the stone arch
        mid = np.array(W.p(uc, ys)) - np.array(W.p((u0 + u1) / 2, (v0 + v1) / 2)); AT.face([W.p(u0, v0, 0), W.p(u1, v1, 0), W.p(u1, v1, -D), W.p(u0, v0, -D)], 'trim', mid)
        GL.face([W.p(uc, ys, -D - .03), W.p(u0, v0, -D - .03), W.p(u1, v1, -D - .03)], 'glass', W.n)
        f0 = (uc + (r - .07) * (u0 - uc) / r, ys + (r - .07) * (v0 - ys) / r); f1 = (uc + (r - .07) * (u1 - uc) / r, ys + (r - .07) * (v1 - ys) / r); VC.face([W.p(u0, v0, -D), W.p(u1, v1, -D), W.p(*f1, -D), W.p(*f0, -D)], 'frame', W.n)
    W.box(AT, uc - .09, uc + .09, ys + r - .04, ys + r + .24, 0, .07, 'trim')                                             # keystone
    GL.face([W.p(uc - r, y0, -D - .03), W.p(uc + r, y0, -D - .03), W.p(uc + r, ys, -D - .03), W.p(uc - r, ys, -D - .03)], 'glass', W.n)
    for sg in (-1, 1):                                                                                                   # the glazed doors: frame, leaves, bars
        W.box(VC, uc + sg * r, uc + sg * (r - .07), y0, ys, -D - .02, -D + .03, 'frame', .5); W.box(VC, uc + sg * .045, uc, y0, ys, -D - .02, -D + .04, 'frame', .5)
        W.box(VC, uc + sg * (r - .07), uc + sg * .045, y0, y0 + .16, -D - .02, -D + .02, 'frame')
        for k in (1, 2, 3): yb = y0 + .16 + (ys - y0 - .16) * k / 4; W.box(VC, uc + sg * (r - .07), uc + sg * .045, yb - .018, yb + .018, -D - .02, -D + .02, 'frame')
        t = math.radians(90 + sg * 32); VC.bar(W.p(uc, ys, -D + .01), W.p(uc + (r - .06) * math.cos(t), ys + (r - .06) * math.sin(t), -D + .01), .035, .03, 'frame', 0, W.n)
    W.box(VC, uc - r, uc + r, ys - .035, ys + .035, -D - .02, -D + .04, 'frame', .5); VC.bar(W.p(uc, ys, -D + .01), W.p(uc, ys + r - .06, -D + .01), .035, .03, 'frame', 0, W.n)
def win_bay(W, uc, hb, w=1.05, sill=.85, hgt=1.65):
    y0 = Y1; ys = Y1 + sill; yh = ys + hgt; D = .18; a, b = uc - w / 2, uc + w / 2
    for (u0, u1, v0, v1) in ((uc - hb, a, y0, YE), (b, uc + hb, y0, YE), (a, b, y0, ys), (a, b, yh, YE)): W.rect(AT, u0, u1, v0, v1, 'stucco')
    for (u0, u1, v0, v1) in ((a - .10, a, ys, yh + .10), (b, b + .10, ys, yh + .10), (a, b, yh, yh + .10)): W.rect(AT, u0, u1, v0, v1, 'trim', .025)
    W.box(AT, a - .14, b + .14, ys - .08, ys, 0, .10, 'trim'); W.box(AT, a - .06, a + .04, ys - .22, ys - .08, 0, .06, 'trim'); W.box(AT, b - .04, b + .06, ys - .22, ys - .08, 0, .06, 'trim')
    for u, sg in ((a, 1), (b, -1)): AT.face([W.p(u, ys, 0), W.p(u, yh, 0), W.p(u, yh, -D), W.p(u, ys, -D)], 'stucco', np.array(W.p(sg, 0, 0)) - np.array(W.p(0, 0, 0)))
    AT.face([W.p(a, yh, 0), W.p(b, yh, 0), W.p(b, yh, -D), W.p(a, yh, -D)], 'stucco', (0, -1, 0)); AT.face([W.p(a, ys, 0), W.p(b, ys, 0), W.p(b, ys, -D), W.p(a, ys, -D)], 'trim', (0, 1, 0))
    GL.face([W.p(a, ys, -D - .03), W.p(b, ys, -D - .03), W.p(b, yh, -D - .03), W.p(a, yh, -D - .03)], 'glass', W.n)
    for (u0, u1, v0, v1) in ((a, a + .06, ys, yh), (b - .06, b, ys, yh), (uc - .035, uc + .035, ys, yh), (a, b, ys, ys + .07), (a, b, yh - .06, yh), (a, b, ys + hgt * .36 - .015, ys + hgt * .36 + .015), (a, b, ys + hgt * .68 - .015, ys + hgt * .68 + .015)): W.box(VC, u0, u1, v0, v1, -D - .02, -D + .03, 'frame', .5)
    for sg in (-1, 1):                                                                                                   # louvred shutters, folded back on the wall
        e0 = uc + sg * (w / 2 + .02); e1 = e0 + sg * (w / 2 - .01); lo, hi = min(e0, e1), max(e0, e1)
        for (u0, u1, v0, v1) in ((lo, lo + .05, ys, yh), (hi - .05, hi, ys, yh), (lo, hi, ys, ys + .06), (lo, hi, yh - .06, yh), (lo, hi, ys + hgt * .5 - .03, ys + hgt * .5 + .03)): W.box(VC, u0, u1, v0, v1, .03, .07, 'shutter', .5)
        for yy in np.arange(ys + .085, yh - .07, .052):
            if abs(yy - (ys + hgt * .5)) < .045: continue
            VC.face([W.p(lo + .05, yy, .036), W.p(hi - .05, yy, .036), W.p(hi - .05, yy - .036, .066), W.p(lo + .05, yy - .036, .066)], 'shutter', W.n + np.array((0, 1., 0)))
WF, WG = Wall('x', XF, 1), Wall('z', ZN, 1)
for zc in BAYS: arch_bay(WF, zc, 1.5, .75, FL + 2.12, Y1); win_bay(WF, zc, 1.5)
arch_bay(WG, (XF + XB) / 2, 3.0, .95, FL + 2.0, Y1); win_bay(WG, (XF + XB) / 2 - 1.5, 1.5); win_bay(WG, (XF + XB) / 2 + 1.5, 1.5)
for W, u0, u1 in ((WF, ZFAR, ZN + .05), (WG, XB, XF + .05)):                                                              # string course, cornice
    W.box(AT, u0, u1, Y1 - .09, Y1 + .09, 0, .05, 'trim'); W.box(AT, u0, u1, YE - .30, YE - .16, 0, .07, 'trim'); W.box(AT, u0, u1 + .08, YE - .16, YE, 0, .13, 'trim')
k = 0; y = FL + .55                                                                                                       # quoins on the two front corners
while y < YE - .36:
    L = .50 if k % 2 else .28; L2 = .28 if k % 2 else .50
    WF.box(AT, ZN - L, ZN + .025, y + .008, y + .292, 0, .025, 'trim'); WG.box(AT, XF - L2, XF + .025, y + .008, y + .292, 0, .025, 'trim'); WF.box(AT, ZFAR, ZFAR + L, y + .008, y + .292, 0, .025, 'trim'); y += .30; k += 1
for zc in (-15, -18, -21, -24):                                                                                           # wall lanterns between the doors
    VC.bar((XF, FL + 2.72, zc), (XF + .26, FL + 2.72, zc), .025, .025, 'iron'); VC.box(XF + .19, XF + .33, FL + 2.42, FL + 2.68, zc - .07, zc + .07, 'lamp'); VC.box(XF + .17, XF + .35, FL + 2.68, FL + 2.73, zc - .09, zc + .09, 'iron'); VC.box(XF + .18, XF + .34, FL + 2.39, FL + 2.42, zc - .08, zc + .08, 'iron')
CX.box(XB, XF, FL, YE, ZFAR - .01, ZFAR, 'ctxs'); CX.box(XB - .01, XB, FL, YE, ZFAR, ZN, 'ctxs'); CX.box(XB, XF - .3, FL, YE - .1, ZFAR + .3, ZN - .3, 'dark')   # far gable, back wall, the dark inside
# ---------------- the roof: planes, tile ends, rafter tails, gutters ----------------
tp = math.tan(PIT); XM = (XF + XB) / 2; ye = YE - OV * tp; yr = YE + (XF - XM) * tp; e = dict(x0=XB - OV, x1=XF + OV, z0=ZFAR - OV, z1=ZN + OV); rz0, rz1 = ZFAR + (XF - XM), ZN - (XF - XM)
for pts, n in (([(e['x1'], ye, e['z0']), (e['x1'], ye, e['z1']), (XM, yr, rz1), (XM, yr, rz0)], (1, 1, 0)), ([(e['x0'], ye, e['z0']), (e['x0'], ye, e['z1']), (XM, yr, rz1), (XM, yr, rz0)], (-1, 1, 0)),
               ([(e['x0'], ye, e['z1']), (e['x1'], ye, e['z1']), (XM, yr, rz1)], (0, 1, 1)), ([(e['x0'], ye, e['z0']), (e['x1'], ye, e['z0']), (XM, yr, rz0)], (0, 1, -1))): VC.face(pts, 'tile', n)
AT.box(XM - .32, XM + .32, yr - .35, yr + 1.15, -22.1, -21.2, 'stucco'); AT.box(XM - .40, XM + .40, yr + 1.15, yr + 1.23, -22.18, -21.12, 'trim')
for zz in (-22.0, -21.3): VC.box(XM - .34, XM + .34, yr + 1.23, yr + 1.42, zz - .06, zz + .06, 'tile')
VC.face([(XM - .46, yr + 1.42, -22.22), (XM + .46, yr + 1.42, -22.22), (XM + .46, yr + 1.42, -21.08), (XM - .46, yr + 1.42, -21.08)], 'tile', (0, 1, 0)); VC.box(XM - .46, XM + .46, yr + 1.42, yr + 1.47, -22.22, -21.08, 'tile')
def eave(W, u0, u1):                                                                                                      # along one wall: soffit boards, rafter tails, tile ends, gutter
    sl = W.n * math.cos(PIT) + np.array((0, -math.sin(PIT), 0)); up = np.cross(np.cross(sl, (0, 1, 0)), sl); up /= np.linalg.norm(up); t = np.array(W.p(1, 0, 0)) - np.array(W.p(0, 0, 0))
    P = lambda u, d, off=0.: np.array(W.p(u, YE - d * tp, d)) + up * off
    for a in np.arange(u0, u1 - .01, 1.0): b = min(a + 1.0, u1); VC.face([P(a, 0, -.05), P(b, 0, -.05), P(b, OV, -.05), P(a, OV, -.05)], 'timber', -up)
    for u in np.arange(u0 + .3, u1 - .05, .6): VC.bar(P(u, -.02, -.12), P(u, OV - .03, -.12), .08, .13, 'rafter', .3, up)
    VC.bar(P(u0, OV - .02, -.02), P(u1, OV - .02, -.02), .03, .10, 'timber', 1.0, sl)                                       # fascia board
    for u in np.arange(u0 + .11, u1, .215):                                                                               # the cover tiles' open ends
        VC.cyl(P(u, OV + .06, .055), P(u, OV - .42, .055), .08, 6, 'tile', 0, False, math.pi, 2 * math.pi) if False else VC.cyl(P(u, OV - .42, .04), P(u, OV + .06, .04), .08, 6, 'tile', 0, False, 0, math.pi)
    VC.cyl(P(u0, OV + .085, -.10), P(u1, OV + .085, -.10), .07, 6, 'copper', 1.0, False, math.pi, 2 * math.pi)             # half-round gutter
    for u in np.arange(u0 + .5, u1, 1.5): VC.bar(P(u, OV + .0, -.09), P(u, OV + .16, -.09), .02, .02, 'iron', 0, up)
eave(WF, e['z0'], e['z1']); eave(WG, e['x0'], e['x1'])
for zc in (ZN - .22, ZFAR + .22):                                                                                         # downpipes on the front corners
    VC.cyl((XF + OV + .085, ye - .16, zc), (XF + .10, ye - 1.05, zc), .04, 8, 'copper', .4, False); VC.cyl((XF + .10, ye - 1.05, zc), (XF + .10, FL + .05, zc), .04, 8, 'copper', .5, False)
    for yy in (FL + 1.2, FL + 3.4, FL + 5.2): VC.box(XF, XF + .15, yy, yy + .03, zc - .05, zc + .05, 'iron')
# ---------------- the terrace: floor, its stone edge, the walls that hold the hill back ----------------
for z in np.arange(TZ0, TZ1 - .01, .5):
    xs = front((z + .25)); xa = np.arange(XF, xs - .01, .5)
    for x in xa: VC.face([(x, FL, z), (min(x + .5, xs), FL, z), (min(x + .5, xs), FL, z + .5), (x, FL, z + .5)], 'paving', (0, 1, 0))
def stone_run(path, y0, y1, out, v0, u0=0., cope=.0):                                                                     # a rubble wall face along a path of (x, z), in the old walls' own picture (8 m across, 4 m up)
    path = [np.array(p, float) for p in path]; u = u0
    for a, b in zip(path[:-1], path[1:]):
        L = np.linalg.norm(b - a); n = max(1, int(round(L / .4))); m = max(1, int(round((y1 - y0) / .4)))
        for i in range(n):
            p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n; ua, ub = u + L * i / n, u + L * (i + 1) / n
            for j in range(m):
                ya, yb = y0 + (y1 - y0) * j / m, y0 + (y1 - y0) * (j + 1) / m; ST.face([(p[0], ya, p[1]), (q[0], ya, q[1]), (q[0], yb, q[1]), (p[0], yb, p[1])], 'stone', out, [(ua / 8, v0 + (ya - y0) / 4), (ub / 8, v0 + (ya - y0) / 4), (ub / 8, v0 + (yb - y0) / 4), (ua / 8, v0 + (yb - y0) / 4)])
            if cope:   # a coping course in the picture's pale band
                o = np.array(out, float)[[0, 2]] * .06; c0, c1 = (.775, .80)
                ST.face([(p[0] + o[0], y1, p[1] + o[1]), (q[0] + o[0], y1, q[1] + o[1]), (q[0] + o[0], y1 + cope, q[1] + o[1]), (p[0] + o[0], y1 + cope, p[1] + o[1])], 'stone', out, [(ua / 8, c0), (ub / 8, c0), (ub / 8, c1), (ua / 8, c1)])
                ST.face([(p[0] + o[0], y1 + cope, p[1] + o[1]), (q[0] + o[0], y1 + cope, q[1] + o[1]), (q[0] - o[0] * 5, y1 + cope, q[1] - o[1] * 5), (p[0] - o[0] * 5, y1 + cope, p[1] - o[1] * 5)], 'stone', (0, 1, 0), [(ua / 8, c0), (ub / 8, c0), (ub / 8, c1), (ua / 8, c1)])
                ST.face([(p[0] + o[0], y1, p[1] + o[1]), (q[0] + o[0], y1, q[1] + o[1]), (q[0], y1, q[1]), (p[0], y1, p[1])], 'stone', (0, -1, 0), [(ua / 8, c0), (ub / 8, c0), (ub / 8, c1), (ua / 8, c1)])
        u += L
zs = list(np.arange(TZ0, TZ1 + .01, .5)); stone_run([(front(z), z) for z in zs], 2.40, FL - .08, (1, 0, 0), .60, 0., .08)   # the old wall carried up to the terrace floor
stone_run([(front(TZ1), TZ1), (-17.3, TZ1)], 2.40, FL - .08, (0, 0, 1), .60, 3., .08)                                      # the near end, where the terrace stands above the old shelf
stone_run([(-17.3, TZ1), (XF, TZ1)], FL, FL + 1.0, (0, 0, -1), .40, 0., .08); stone_run([(XF, TZ1), (XF, ZN)], FL, FL + 2.83, (1, 0, 0), .02, 2., .09)   # the hill held back: near end, then behind the open terrace
stone_run([(XF, ZFAR), (XF, TZ0)], FL, FL + 1.0, (1, 0, 0), .40, 1., .08); stone_run([(XF, TZ0), (-19.3, TZ0)], FL, FL + 1.0, (0, 0, 1), .40, 4., .08)
# the railing: stone piers, iron panels with a cross in each
def pier(x, z, h=1.02): AT.box(x - .13, x + .13, FL, FL + h, z - .13, z + .13, 'trim'); AT.box(x - .17, x + .17, FL + h, FL + h + .05, z - .17, z + .17, 'trim')
def rail(p, q):
    p, q = np.array(p, float), np.array(q, float); d = q - p; L = np.linalg.norm(d); d /= L; a, b = p + d * .13, q - d * .13; n = max(1, int(round((L - .34) / 1.3))); P3 = lambda w, y: (w[0], FL + y, w[1])
    VC.bar(P3(a, .98), P3(b, .98), .05, .035, 'iron', .5); VC.bar(P3(a, .10), P3(b, .10), .035, .025, 'iron', .5)
    for i in range(n):
        s0, s1 = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
        VC.bar(P3(s0, .11), P3(s1, .965), .022, .022, 'iron', .3, (0, 0, 1) if abs(d[0]) > abs(d[1]) else (1, 0, 0)); VC.bar(P3(s1, .11), P3(s0, .965), .022, .022, 'iron', .3, (0, 0, 1) if abs(d[0]) > abs(d[1]) else (1, 0, 0))
        if i: VC.bar(P3(s0, .10), P3(s0, .98), .022, .022, 'iron', .3, (1, 0, 0))
PZ = [TZ1 - .19, -9.5, -12, -15, -18, -21, -24, -27, TZ0 + .19]; PP = [(front(z) - .23, z) for z in PZ]
for (x, z) in PP: pier(x, z)
for a, b in zip(PP[:-1], PP[1:]): rail(a, b)
pier(-17.3, TZ1 - .19); rail(PP[0], (-17.3, TZ1 - .19)); pier(-19.3, TZ0 + .19); rail(PP[-1], (-19.3, TZ0 + .19))
# ---------------- the pergola in front of the house ----------------
XP = -16.9; PH = 2.62
for z in (-12, -15, -18, -21, -24, -27):
    AT.box(XP - .25, XP + .25, FL, FL + .14, z - .25, z + .25, 'trim'); AT.box(XP - .2, XP + .2, FL + .14, FL + PH - .08, z - .2, z + .2, 'trim'); AT.box(XP - .25, XP + .25, FL + PH - .08, FL + PH, z - .25, z + .25, 'trim')
VC.box(XP - .08, XP + .08, FL + PH, FL + PH + .24, ZFAR - .45, ZN + .45, 'timber', .4); VC.box(XF, XF + .06, FL + PH + .06, FL + PH + .24, ZFAR, ZN, 'timber', .5)
for z in np.arange(ZFAR + .25, ZN, .5): VC.box(XF + .02, XP + .6, FL + PH + .20, FL + PH + .36, z - .035, z + .035, 'timber', .3)
for x in np.arange(XF + .45, XP + .5, .62): VC.box(x - .025, x + .025, FL + PH + .36, FL + PH + .40, ZFAR - .2, ZN + .2, 'timber', .5)
# ---------------- tables, chairs, parasols ----------------
def table(x, z):
    VC.push(x, FL, z); VC.cyl((0, .715, 0), (0, .745, 0), .36, 14, 'marble'); VC.cyl((0, .03, 0), (0, .715, 0), .03, 6, 'iron', .25, False); VC.cyl((0, 0, 0), (0, .03, 0), .21, 10, 'iron'); VC.pop()
def chair(x, z, deg):   # deg: which way the sitter looks, 0 = at the court (+x)
    VC.push(x, FL, z, deg)
    for (a, b) in ((.19, .2), (.19, -.2)): VC.box(a - .012, a + .012, 0, .44, b - .012, b + .012, 'chair', .25)
    for b in (.2, -.2): VC.bar((-.19, 0, b), (-.25, .88, b), .024, .024, 'chair', .25, (0, 0, 1))
    for a in np.linspace(-.17, .19, 6): VC.box(a - .028, a + .028, .44, .458, -.21, .21, 'slat')
    for y in (.60, .72, .84): VC.box(-.25 - (y - .44) * .068 - .008, -.25 - (y - .44) * .068 + .008, y - .04, y + .04, -.2, .2, 'slat')
    VC.box(-.19, .19, .40, .42, .188, .212, 'chair'); VC.box(-.19, .19, .40, .42, -.212, -.188, 'chair'); VC.pop()
def parasol(x, z, R=1.42):
    VC.push(x, FL, z, 22.5); H0, H1 = 2.28, 2.72; VC.cyl((0, .09, 0), (0, H1 + .06, 0), .025, 6, 'timber', .5, False); VC.box(-.27, .27, 0, .09, -.27, .27, 'plinth')
    for k in range(8):
        a0, a1 = k * math.pi / 4, (k + 1) * math.pi / 4; N = 4
        for i in range(N):
            r0, r1 = R * i / N, R * (i + 1) / N; y0, y1 = H1 - (H1 - H0) * i / N, H1 - (H1 - H0) * (i + 1) / N
            q = [(r0 * math.cos(a0), y0, r0 * math.sin(a0)), (r1 * math.cos(a0), y1, r1 * math.sin(a0)), (r1 * math.cos(a1), y1, r1 * math.sin(a1)), (r0 * math.cos(a1), y0, r0 * math.sin(a1))]
            if i == 0: q = q[:3]
            VC.face(q, 'cantop', (0, 1, 0))   # one sheet, drawn from both sides: from below it glows as the sun comes through it
        for i in range(4):                                                                                               # the scalloped valance
            t0, t1 = i / 4, (i + 1) / 4; A_ = np.array((R * math.cos(a0), H0, R * math.sin(a0))); B_ = np.array((R * math.cos(a1), H0, R * math.sin(a1))); p, q = A_ + (B_ - A_) * t0, A_ + (B_ - A_) * t1; m_ = (p + q) / 2
            VC.face([p, q, q - (0, .09, 0), p - (0, .09, 0)], 'cantop', m_ * (1, 0, 1)); VC.face([p - (0, .09, 0), q - (0, .09, 0), m_ - (0, .17, 0)], 'cantop', m_ * (1, 0, 1))
        VC.bar((0, H1 - .03, 0), (R * math.cos(a0), H0 - .02, R * math.sin(a0)), .02, .025, 'timber', .5); VC.bar((0, 1.95, 0), (R * .5 * math.cos(a0), H1 - (H1 - H0) * .5 - .04, R * .5 * math.sin(a0)), .016, .02, 'timber', .5)
    VC.pop()
for zc in BAYS:                                                                                                          # under the pergola: a table a bay
    table(-18.5, zc); chair(-18.5, zc + .62, 80 if zc != -19.5 else 100); chair(-18.5, zc - .62, -80); chair(-19.15, zc + .05, 5) if zc in (-16.5, -22.5) else None
for (zc, par) in ((-13.6, 0), (-16.9, 1), (-20.3, 0), (-23.6, 1), (-26.3, 0)):                                            # along the railing, looking at the court
    tx = front(zc) - 1.25; table(tx, zc); chair(tx - .2, zc + .58, -22); chair(tx - .2, zc - .58, 22)
    if par: parasol(tx - .05, zc)
for (tx, tz) in ((-15.4, -9.4), (-18.3, -9.7)):                                                                           # the open end of the terrace
    table(tx, tz); parasol(tx + .05, tz + .05); chair(tx - .62, tz, 0); chair(tx, tz - .64, 60); chair(tx + .1, tz + .64, -60)
# ---------------- what stands round it, for the light only (not sent to the page) ----------------
CX.box(-200, 200, -.02, 0, -200, 200, 'ctx'); CX.box(-60, -13.62, 0, 2.38, -60, 60, 'ctxw')
for (x1, y1) in ((-13.7, 3.0), (-17.2, 4.5), (-20.4, 5.85)): CX.box(-60, x1, 0, y1, TZ1 + .02, 60, 'ctx'); CX.box(-60, x1, 0, y1, -60, TZ0 - .02, 'ctx')
CX.box(-60, XF - .05, 0, 5.9, ZN + .02, TZ1, 'ctx')
for k in range(12): CX.box(-60, XB - .05 - k * .55, 9.4 + k * .4 - .4, 9.4 + k * .4, -60, 60, 'ctx'); CX.box(-60, -22.6 - k * .55, 5.9 + k * .4 - .4, 5.9 + k * .4, ZN + .02, 60, 'ctx')
OB = {k: g.obj() for k, g in (('atlas', AT), ('vcol', VC), ('stone', ST), ('glass', GL), ('ctx', CX))}
print('TRIS', {k: sum(len(p.vertices) - 2 for p in o.data.polygons) for k, o in OB.items()})
so = light(sc)
import os; sys.path.insert(0, S + '/club'); import people
_tx = front(-13.6) - 1.25; LOOK = (1.0, -6.0)                                                                             # the couple at the first railing table, heads turned to the far half of the court
SEATS = [dict(x=_tx - .2, z=-13.6 + .58, deg=-22, kit=((.80, .78, .72), (.022, .030, .065)), k=1.0, table=1, j=0., look=LOOK),
         dict(x=_tx - .2, z=-13.6 - .58, deg=22, kit=((.05, .17, .40), (.72, .68, .58)), k=.93, table=-1, j=3., look=LOOK)]
PPL = [o for i, st in enumerate(SEATS) for o in people.sitter(sc, st, FL, 'p%d' % (i + 1))] if MODE == 'people' or os.environ.get('PEOPLE') else []
if MODE == 'still':
    fr = int(A[2]) if len(A) > 2 else 40; F = json.load(open(S + '/layout/cams.json'))['frames'][fr]; mw = np.array(F['mw']).reshape(4, 4).T; C = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.]])
    cd = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cd); sc.collection.objects.link(co); sc.camera = co; cd.sensor_fit = 'VERTICAL'; cd.angle_y = math.radians(F['fov']); cd.clip_start = .1; cd.clip_end = 5000
    M4 = C @ mw
    if len(A) > 3:   # a closer look: from x y z, at x y z (page)
        p = np.array([float(v) for v in A[3].split(',')]); at = np.array([float(v) for v in A[4].split(',')]); f = at - p; f /= np.linalg.norm(f); r = np.cross(f, (0, 1, 0)); r /= np.linalg.norm(r); u = np.cross(r, f); mw = np.eye(4); mw[:3, 0] = r; mw[:3, 1] = u; mw[:3, 2] = -f; mw[:3, 3] = p; M4 = C @ mw; cd.angle_y = math.radians(float(A[5]) if len(A) > 5 else 30)
    co.matrix_world = Matrix(M4.tolist()); cycles(sc, 96, 1400, 788); shot(sc, A[1])

if MODE in ('bake', 'people'):
    import export
    cycles(sc, int(A[1]) if len(A) > 1 else 256, 64, 64); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; bk = sc.render.bake; bk.margin = 8
    def pick(o):
        for x in sc.objects: x.select_set(False)
        o.select_set(True); bpy.context.view_layer.objects.active = o
    def vbake(o, passes):
        a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = a; o.data.color_attributes.render_color_index = 0; pick(o); bpy.ops.object.bake(type='COMBINED' if 'COLOR' in passes else 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION'} if 'COLOR' in passes else passes, target='VERTEX_COLORS')
        c = np.empty(len(a.data) * 4, np.float32); o.data.color_attributes['Col'].data.foreach_get('color', c); return c.reshape(-1, 4)
    MT['white'] = flat('white', (1, 1, 1), 1.); R = G('ref'); R.face([(300, 80, 300), (302, 80, 300), (302, 80, 302), (300, 80, 302)], 'white', (0, 1, 0)); ro = R.obj()
    Wl = vbake(ro, {'DIRECT', 'INDIRECT'})[:, :3].mean(0); print('WHITE LEVEL (level ground, full sun and sky)', Wl)
    def store(o, c):
        me = o.data; ls = np.empty(len(me.polygons), np.int32); lt = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_start', ls); me.polygons.foreach_get('loop_total', lt); fid = np.repeat(np.arange(len(ls)), lt)
        lum = c[:, :3].max(1); top = np.zeros(len(ls), np.float32); np.maximum.at(top, fid, lum); arg = np.zeros(len(ls), np.int64); order = np.argsort(lum); arg[fid[order]] = order; low = lum < .5 * top[fid]; c[low, :3] = c[arg[fid[low]], :3] * .5
        c[:, :3] = np.clip(c[:, :3] / Wl * .5, 0, 1); c[:, 3] = 1; o.data.color_attributes['Col'].data.foreach_set('color', c.ravel()); print('LIGHT %-12s mean %.3f max %.3f' % (o.name, c[:, :3].mean() * 2, c[:, :3].max() * 2))
    if MODE == 'people':
        pm = M('people_v'); pm.b.inputs['Base Color'].default_value = (1, 1, 1, 1); pm.m['dream'] = 'baked'; pm.m['dream_gain'] = 4.0; pm.m['dream_twoSided'] = 1
        for o in PPL:
            store(o, vbake(o, {'COLOR', 'DIRECT', 'INDIRECT'})); me = o.data; me.materials.clear(); me.materials.append(pm.m); me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32)); me.update()
            while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        export.pack('people', PPL, V + 'club/', tex=256, q=80); sys.exit(0)
    store(OB['vcol'], vbake(OB['vcol'], {'COLOR', 'DIRECT', 'INDIRECT'})); cs = vbake(OB['stone'], {'DIRECT', 'INDIRECT'}); cs[:, :3] *= (1., .944, .80); store(OB['stone'], cs)   # the old walls' own warm cast
    o = OB['atlas']; pick(o); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005); bm.to_mesh(o.data); bm.free()
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
    RES = 2048; img = bpy.data.images.new('club_atlas', RES, RES, float_buffer=True, alpha=False)
    for m in o.data.materials: n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n; n.select = True
    pick(o); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR', 'DIRECT', 'INDIRECT'}, target='IMAGE_TEXTURES')
    px = np.empty(RES * RES * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4); used = float((px[:, :3].sum(1) > 0).mean()); px[:, :3] = np.clip(px[:, :3] / Wl * .5, 0, 1); px[:, 3] = 1; img.pixels.foreach_set(px.ravel()); img.pack(); print('ATLAS used %.0f%%' % (used * 100))
    t = M('club_t'); n = t.n('ShaderNodeTexImage'); n.image = img; t.l(n.outputs[0], t.b.inputs['Base Color']); v = M('club_v'); v.b.inputs['Base Color'].default_value = (1, 1, 1, 1)
    for m, kind in ((t.m, 'baked'), (v.m, 'baked'), (MT['stone'], 'baked'), (MT['glass'], 'std')):
        m['dream'] = kind
        if kind == 'baked': m['dream_gain'] = 4.0; m['dream_twoSided'] = 1
    for k, m in (('atlas', t.m), ('vcol', v.m)):
        me = OB[k].data; me.materials.clear(); me.materials.append(m); me.polygons.foreach_set('material_index', np.zeros(len(me.polygons), np.int32)); me.update()
    for k in ('vcol', 'glass'):
        me = OB[k].data
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    export.SHARE = True; export.pack('club', [OB[k] for k in ('atlas', 'vcol', 'stone', 'glass')], V + 'club/', tex=2048, q=82)
    bpy.ops.wm.save_as_mainfile(filepath=S + '/club/club.blend')
