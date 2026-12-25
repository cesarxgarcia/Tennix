# A feather palm (Canary date palm look), 8 m. Fronds are arcs: each leaves the crown at its own angle, bends over and droops,
# its two rows of leaflets set in a V near the base and hanging near the tip. Trunk with the diamond scars of old leaf bases,
# a swollen crown base with boots, and a skirt of dead brown fronds.
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
reset(); rng = np.random.default_rng(33); KEY = 'palm'
def frond(seed, ext, n=84, dead=False):
    r = np.random.default_rng(seed); f = Flat(); L = ext[0] - .1; yc = ext[1] / 2; x0 = .05
    col = np.array([.07, .125, .035]) if not dead else np.array([.16, .10, .045]); rib = (.16, .15, .06) if not dead else (.15, .10, .05)
    f.stem([(x0 + L * t, yc + .01 * math.sin(t * 5)) for t in np.linspace(0, 1, 12)], .04, .007, rib, z=.02)
    for i in range(n):
        t = .10 + .90 * (i + r.uniform(0, .6)) / n
        for sd in (1, -1):
            if dead and r.random() < .35: continue
            ang = sd * math.radians(72 - 36 * t + r.uniform(-7, 7)); ln = ext[1] * .47 * math.sin(math.pi * (.10 + .86 * t)) ** .55 * (1 - .25 * t) * r.uniform(.86, 1.05) / max(.5, abs(math.sin(ang)))
            ln = min(ln, (ext[1] / 2 - .03) / abs(math.sin(ang)))
            f.leaf(np.array([x0 + L * t, yc]), ang, ln, r.uniform(.034, .046) * (1.2 if dead else 1), col * r.uniform(.72, 1.25) * np.array([r.uniform(.9, 1.2), 1., r.uniform(.8, 1.1)]), z=r.uniform(0, .015), fold=.45, shape=(.5, .55), n=3, curl=sd * r.uniform(-.03, .06), rng=r)
    return f
def trunk_tex(h, w, rng):
    y, x = np.mgrid[0:h, 0:w].astype(float); pw, ph = w / 2., h / 9.; a = (x / pw + y / ph) % 1; b = (x / pw - y / ph) % 1; n1 = fbm(h, w, 14, 6, 3, rng); n2 = fbm(h, w, 40, 40, 2, rng)
    groove = np.minimum(np.minimum(a, 1 - a), np.minimum(b, 1 - b)); v = .50 + .5 * smooth(0, .16, groove) + .25 * (a * (1 - b)) - .15; v *= .75 + .5 * n1; v *= .85 + .3 * n2
    out = np.ones((h, w, 4)); out[..., :3] = lin2srgb(np.array([.17, .13, .095])[None, None, :] * v[..., None] * (1 + .3 * (n1[..., None] - .5) * np.array([1, .3, -.5]))); return out
def fibre_tex(h, w, rng):
    n1 = fbm(h, w, 3, 40, 3, rng); n2 = fbm(h, w, 6, 6, 2, rng); v = (.5 + .9 * n1) * (.7 + .6 * n2); out = np.ones((h, w, 4)); out[..., :3] = lin2srgb(np.array([.15, .10, .06])[None, None, :] * v[..., None]); return out
A = Atlas(1024)
A.put('f0', render_tile(frond(1, (3.4, 1.275)), (3.4, 1.275), (1024, 384), 'palm0', gain_to=hexc('#5f7d3a')), 0, 640)
A.put('f1', render_tile(frond(2, (2.55, 1.275), n=66), (2.55, 1.275), (768, 384), 'palm1', gain_to=hexc('#6a8a3e')), 256, 256)
A.put('dead', render_tile(frond(3, (3.4, 1.7), n=46, dead=True), (3.4, 1.7), (512, 256), 'palmd', gain_to=hexc('#8a6a3e')), 512, 0)
A.put('trunk', trunk_tex(640, 256, rng), 0, 0); A.put('fibre', fibre_tex(256, 256, rng), 256, 0); A.save(OUT + 'atlas_palm.png')
G = Geo(); up = np.array([0, 0, 1.]); TH = 5.3
tz = np.array([-.15, .0, .3, 1.2, 2.5, 3.8, 4.7, 5.0, 5.3, 5.6]); tr = np.array([.40, .36, .30, .255, .24, .235, .25, .33, .36, .22]); lean = np.stack([.10 * np.sin(np.maximum(tz, 0) * .45), .035 * np.maximum(tz, 0) ** 1.3 * .3, tz], 1)
def tcol(P): return np.array([1., .98, .95]) * (.92 - .30 * smooth(4.2, 5.4, np.asarray(P)[2]))
G.tube(lean, tr, 12, A.rect('trunk'), (1, 1, 1), vlen=1.6, col_fn=tcol)
top = lean[-2].copy(); FB = A.rect('fibre')
for k in range(30):  # boots: the cut bases of old fronds round the crown base
    a = k * 2.39996; z = 4.75 + .028 * k + rng.uniform(-.04, .04); d = np.array([math.cos(a), math.sin(a), 0.]); o = np.array([np.interp(z, tz, lean[:, 0]), np.interp(z, tz, lean[:, 1]), z]) + d * float(np.interp(z, tz, tr)) * .92
    G.card(o, nrm(d * .7 + up * .8), np.cross(up, d), rng.uniform(.32, .5), rng.uniform(.11, .15), FB, np.array([.9, .85, .8]) * rng.uniform(.6, 1.), nb=nrm(d + up * .3), pivot=.1, seg=2, bend=-.06, kind='boot')
def add_frond(az, e0, droop, Lf, rect, tint, twist=0., aspect=1.275 / 3.4, nseg=8, vee=(28, -40), o=None):
    d = np.array([math.cos(az), math.sin(az), 0.]); S = np.array([-math.sin(az), math.cos(az), 0.]); p = (top if o is None else o) + d * .12; u0, v0, u1, v1 = rect; hw = Lf * aspect / 2; P = []; N = []; UV = []; C = []
    for i in range(nseg + 1):
        t = i / nseg; e = math.radians(e0 - droop * t ** 1.35); T = d * math.cos(e) + up * math.sin(e); Nn = np.cross(S, T) * -1; Nn = Nn if Nn[2] > 0 or e < -1.2 else Nn
        if i: p = p + T * Lf / nseg
        tw = twist * t; S2 = S * math.cos(tw) + Nn * math.sin(tw); N2 = Nn * math.cos(tw) - S * math.sin(tw); b = math.radians(vee[0] + (vee[1] - vee[0]) * t ** .8)
        for sd, vv in ((-1, (0., .25)), (1, (1., .75))):
            w1 = S2 * sd * math.cos(b) + N2 * math.sin(b); b2 = b - math.radians(26); w2 = S2 * sd * math.cos(b2) + N2 * math.sin(b2); m = p + w1 * hw * .5; edge = m + w2 * hw * .5
            n1 = nrm(np.cross(T, w1) * sd + up * .25); n2 = nrm(np.cross(T, w2) * sd + up * .25)
            P += [edge, m]; N += [n2, n1]; UV += [(u0 + (u1 - u0) * t, v0 + (v1 - v0) * vv[0]), (u0 + (u1 - u0) * t, v0 + (v1 - v0) * vv[1])]
        P.append(p); N.append(nrm(N2 + up * .2)); UV.append((u0 + (u1 - u0) * t, (v0 + v1) / 2)); sh = tint * (.80 + .20 * t)
        C += [sh] * 5
    F = []
    for i in range(nseg):
        a = i * 5; b_ = a + 5  # per row: [edgeL, midL, edgeR, midR, rachis]
        for q0, q1 in ((0, 1), (1, 4)): F += [(a + q0, a + q1, b_ + q1), (a + q0, b_ + q1, b_ + q0)]
        for q0, q1 in ((4, 3), (3, 2)): F += [(a + q0, a + q1, b_ + q1), (a + q0, b_ + q1, b_ + q0)]
    G.add(P, N, C, UV, F, 'frond')
NF = 40
for i in range(NF):
    t = i / (NF - 1); az = i * 2.39996 + rng.uniform(-.2, .2); e0 = 84 - 92 * t ** 1.05 + rng.uniform(-6, 6); droop = 42 + 62 * t + rng.uniform(-8, 8); Lf = (2.5 + 1.2 * math.sin(math.pi * min(1, t * 1.25 + .12))) * rng.uniform(.92, 1.06)
    young = t < .2; tint = np.array([1., 1., .9]) * (1. if young else .92 - .22 * t) * rng.uniform(.9, 1.)
    add_frond(az, e0, droop, Lf, A.rect('f1') if young or rng.random() < .3 else A.rect('f0'), tint, twist=rng.uniform(-.5, .5), vee=(34 - 14 * t, -30 - 22 * t))
for i in range(6):  # the skirt of dead fronds against the trunk
    az = i * 1.05 + rng.uniform(-.3, .3); add_frond(az, rng.uniform(-28, -12), rng.uniform(48, 62), rng.uniform(2.4, 3.0), A.rect('dead'), np.array([.95, .9, .85]) * rng.uniform(.6, .85), twist=rng.uniform(-.6, .6), aspect=.5, nseg=6, vee=(10, -55), o=top - up * .35)
finish(KEY, G, OUT + 'atlas_palm.png', {'species': 'feather palm (Phoenix canariensis look); r3 shows this kind, r2 shows fan palms', 'budget_class': 'repeated tree (<= 4000 triangles)', 'front': 'any side; vary by turning and by scale 0.8 to 1.15', 'origin': 'centre of the trunk at ground level'}, rough=.6, res=(480, 600))
