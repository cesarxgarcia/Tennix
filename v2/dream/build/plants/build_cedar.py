# Cedar of Lebanon / Atlas cedar, 22 m. A heavy trunk and big limbs you can see, carrying flat plates of foliage in tiers:
# each plate is a dark lens (the mass) under a skin of flat sprays that overhang its rim, with a hanging fringe and upright shoots.
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
from mathutils import noise
reset(); rng = np.random.default_rng(22); KEY = 'cedar'; H = 22.0

# ---- 1. the sprays, modelled: a flat fan of twigs set with needle tufts
def needle(f, p, a, L, W, col, z):
    d = np.array([math.cos(a), math.sin(a)]); q = np.array([-d[1], d[0]]) * W / 2
    f.poly([(*(p - q), z), (*(p + d * L), z + .004), (*(p + q), z)], col)
def tufts(f, r, pts, dens, col0, zb=0.):
    pts = np.asarray(pts); seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); tot = seg.sum(); n = max(2, int(tot * dens))
    for s in np.linspace(.04, 1, n):
        d = s * tot; i = 0
        while i < len(seg) - 1 and d > seg[i]: d -= seg[i]; i += 1
        p = pts[i] + (pts[i + 1] - pts[i]) * (d / seg[i]); dr = math.atan2(*(pts[i + 1] - pts[i])[::-1]); g = r.uniform(.7, 1.3); tip = s > .75
        for k in range(11): needle(f, p + r.normal(0, .004, 2), dr + r.uniform(-1.9, 1.9), r.uniform(.028, .05), r.uniform(.007, .011), col0 * g * (np.array([1.2, 1.25, 1.0]) if tip else 1) * r.uniform(.8, 1.2), zb + r.uniform(0, .02))
def fan(seed, hang=False, ext=(1., 1.)):
    r = np.random.default_rng(seed); f = Flat(); col0 = np.array([.042, .075, .052]); wood = (.07, .05, .035)
    base = np.array([ext[0] / 2, .02 if not hang else ext[1] - .02]); sgn = -1 if hang else 1; Lm = (ext[1] - .08)
    ts = np.linspace(0, 1, 9); spine = base[None] + np.stack([.05 * ext[0] * np.sin(ts * 3 + seed), sgn * Lm * ts], 1); f.stem(spine, .014, .004, wood); tufts(f, r, spine, 46, col0)
    nside = 22 if not hang else 15
    for i in range(nside):
        t = (i + .6) / nside * .9; sd = 1 if i % 2 else -1; o = base + np.array([.05 * ext[0] * math.sin(t * 3 + seed), sgn * Lm * t])
        a0 = (math.pi / 2 - sd * r.uniform(.75, 1.15)) if not hang else (-math.pi / 2 - sd * r.uniform(.25, .6)); L = (.46 if not hang else .5) * ext[0] * (1 - t) ** .75 + .07
        tw = np.array([o + np.array([math.cos(a0 + sd * .25 * s * (0 if hang else 1)), math.sin(a0 + sd * .25 * s * (0 if hang else 1))]) * L * s for s in np.linspace(0, 1, 6)]); f.stem(tw, .008, .003, wood); tufts(f, r, tw, 46, col0)
        for j in range(int(L / .04)):
            s = r.uniform(.15, .95); so = tw[0] + (tw[-1] - tw[0]) * s; a1 = a0 + (1 if j % 2 else -1) * r.uniform(.5, .9); l2 = r.uniform(.05, .13) * (1.2 - s)
            t2 = np.array([so, so + np.array([math.cos(a1), math.sin(a1)]) * l2]); f.stem(t2, .004, .002, wood); tufts(f, r, t2, 55, col0)
    return f
A = Atlas(1024); tiles = []; gt = hexc('#38523a')
for k in range(2): t = render_tile(fan(31 + k * 5), (1., 1.), (512, 512), 'ced%d' % k, gain_to=gt); tiles.append(t); A.put('s%d' % k, t, 512 * k, 512)
A.put('dense', dense(tiles, 512, 512, rng, n=110, back=(.010, .016, .012), dark=.20, scale=(.45, .8)), 0, 0)
A.put('bark', bark(512, 256, rng, base=(.105, .082, .068), fiss=8, contrast=1.3), 512, 0)
A.put('hang', render_tile(fan(77, hang=True, ext=(.5, 1.)), (.5, 1.), (256, 512), 'cedh', gain_to=gt * .92), 768, 0)
A.save(OUT + 'atlas_cedar.png')

# ---- 2. big shapes: trunk, leaders, limbs in tiers; plates on the limbs
G = Geo(); BR = A.rect('bark'); up = np.array([0, 0, 1.])
def shade_wood(P): z = np.asarray(P)[2]; return np.array([1., .97, .93]) * (.95 - .42 * smooth(4.5, 11, z))
def curve(p0, p1, sag, n=6, wob=.15, sd=0):
    p0 = np.asarray(p0, float); p1 = np.asarray(p1, float); ts = np.linspace(0, 1, n); P = p0[None] + (p1 - p0)[None] * ts[:, None]
    P[:, 2] += sag * np.sin(np.pi * ts) ; d = nrm(np.cross(p1 - p0, up)); P += d[None] * (wob * np.sin(ts * 4.2 + sd) * ts)[:, None]; return P
# trunk: flared foot, a slight lean, visible through the crown to about 18 m
tz = np.array([-.15, .0, .35, 1.2, 3., 5.5, 8., 10.5, 13., 15.5, 17.5, 19.]); tr = np.array([1.05, .92, .74, .62, .56, .50, .44, .37, .29, .21, .13, .06])
tzp = np.maximum(tz, 0); trunk = np.stack([.012 * tzp ** 1.5 * np.cos(tz * .21), .22 * np.sin(tzp * .17) + .008 * tzp ** 1.4, tz], 1)
G.tube(trunk, tr, 12, BR, (1, 1, 1), vlen=2.2, col_fn=shade_wood)
def trunk_at(z): return np.array([np.interp(z, tz, trunk[:, 0]), np.interp(z, tz, trunk[:, 1]), z])
def trunk_r(z): return float(np.interp(z, tz, tr))
plates = []  # (centre, radius, outward dir, tier weight)
limbs = []
def limb(z0, az, L, rise, r0, plates_n, top=False):
    o = trunk_at(z0); d = np.array([math.cos(az), math.sin(az), 0.]); p1 = o + d * L + up * rise; P = curve(o + d * trunk_r(z0) * .5, p1, sag=.10 * L * (1 if not top else .3), wob=.05 * L, sd=az * 3)
    rr = r0 * (1 - np.linspace(0, 1, len(P)) ** 1.2 * .82); G.tube(P, rr, 5, BR, (1, 1, 1), vlen=1.8, col_fn=shade_wood, kind='limb')
    for k in range(plates_n):
        s = (.30 + .70 * (k + rng.uniform(.6, 1.)) / plates_n) if plates_n > 1 else 1.; i = s * (len(P) - 1); a = int(min(i, len(P) - 2)); c = P[a] + (P[a + 1] - P[a]) * (i - a)
        side = nrm(np.cross(d, up)) * rng.uniform(-.34, .34) * L * s; R = rng.uniform(.75, 1.15) * (1.15 + .21 * L) * (.72 + .28 * s)
        plates.append((c + side + up * rng.uniform(.1, .45), R, d, z0 / H)); 
        if abs(np.linalg.norm(side)) > .6: G.tube(curve(c, c + side, .1, n=4), [.05, .04, .03, .015], 4, BR, (.6, .58, .55), kind='limb', cap=False)
ga = 2.39996; az = rng.uniform(0, 6.28); z = 5.6
tier = 0
while z < 17.6:
    t = (z - 5.6) / 12.; L = (8.6 - 5.2 * t ** 1.5) * rng.uniform(.82, 1.12); limb(z, az, L, rise=rng.uniform(.10, .30) * L * (.6 + t), r0=.21 - .10 * t, plates_n=6 if L > 6.5 else 4 if L > 4.2 else 3)
    az += ga + rng.uniform(-.35, .35); z += rng.uniform(.5, .85); tier += 1
# two leaders that leave the trunk and climb: the candelabra of an old cedar; each carries its own short tiers
for (z0, a, out, top) in ((9.2, 1.1, 3.4, 19.6), (11.4, 3.9, 2.6, 20.6)):
    o = trunk_at(z0); d = np.array([math.cos(a), math.sin(a), 0.]); pts = np.array([o, o + d * out * .55 + up * (top - z0) * .22, o + d * out * .9 + up * (top - z0) * .6, o + d * out + up * (top - z0)])
    ts = np.linspace(0, 1, 9); Pm = np.array([np.array([np.interp(t_, [0, .33, .66, 1], pts[:, k]) for k in range(3)]) for t_ in ts]); G.tube(Pm, .26 * (1 - ts * .85), 8, BR, (1, 1, 1), vlen=2., col_fn=shade_wood, kind='limb')
    for s in (.45, .62, .78, .92, 1.0):
        c = np.array([np.interp(s, ts, Pm[:, k]) for k in range(3)]); aa = rng.uniform(0, 6.28)
        for q in range(2 if s < 1 else 1):
            dd = np.array([math.cos(aa + q * 2.6), math.sin(aa + q * 2.6), 0.]); Lq = rng.uniform(2.2, 3.6) * (1.1 - .5 * s); pl = c + dd * Lq * (0 if s == 1 else 1) + up * .3
            if s < 1: G.tube(curve(c, pl, .15, n=5), [.09, .075, .06, .045, .02], 5, BR, (.62, .6, .56), kind='limb', cap=False)
            plates.append((pl, rng.uniform(1.5, 2.2), dd if s < 1 else d, .9))
# the flat top
for k in range(7):
    a = k * ga; rr = 0 if k == 0 else rng.uniform(1.2, 2.8); c = trunk_at(18.6) + np.array([math.cos(a) * rr, math.sin(a) * rr, rng.uniform(.6, 1.9) + (1.0 if k == 0 else 0)])
    if k: G.tube(curve(trunk_at(17.6 - .2 * k), c - up * .2, .2, n=4), [.07, .055, .04, .02], 4, BR, (.6, .58, .55), kind='limb', cap=False)
    plates.append((c, rng.uniform(1.4, 2.1), np.array([math.cos(a), math.sin(a), 0.]), 1.))
# dead stubs low on the trunk
for k in range(5):
    z0 = rng.uniform(2.6, 5.4); a = rng.uniform(0, 6.28); d = np.array([math.cos(a), math.sin(a), rng.uniform(-.1, .3)]); o = trunk_at(z0); G.tube([o, o + d * .5, o + d * rng.uniform(.8, 1.5)], [.07, .05, .03], 5, BR, (.75, .72, .68), kind='limb')
log('plates', len(plates))
# ---- 3. the plates
SR = [A.rect('s0'), A.rect('s1')]; HR = A.rect('hang'); DR = A.rect('dense')
for (c, R, dout, tw) in plates:
    c = np.asarray(c, float); nr = 9; ph = rng.uniform(0, 6.28); rim = []; th = .16 * R + .12
    rad = [R * (.78 + .30 * noise.noise(Vector((math.cos(j / nr * 6.283) * 1.7 + c[0], math.sin(j / nr * 6.283) * 1.7 + c[1], c[2])))) for j in range(nr)]
    V = [c + up * th] + [c + np.array([math.cos(ph + j / nr * 6.283) * rad[j], math.sin(ph + j / nr * 6.283) * rad[j], -th * .55 + rng.uniform(-.08, .08)]) for j in range(nr)] + [c - up * th * 1.5]
    Fq = [(0, 1 + j, 1 + (j + 1) % nr) for j in range(nr)] + [(nr + 1, 1 + (j + 1) % nr, 1 + j) for j in range(nr)]
    lit = .62 + .38 * tw
    def pc(P, c=c, th=th, lit=lit): top = smooth(-.1 * th, .9 * th, P[:, 2] - c[2]); b = (.07 + .55 * top) * lit; return b[:, None] * np.array([.85, .95, .9])[None, :]
    G.hull(V, Fq, DR, pc, tile_m=2.2, kind='plate')
    nb_up = nrm(up + dout * .35)
    ntop = int(np.clip(round(R * 4.2), 6, 10))
    for j in range(ntop):  # flat sprays, out past the rim, dipping like an umbrella
        a = ph + (j + rng.uniform(-.3, .3)) / ntop * 6.283; d = np.array([math.cos(a), math.sin(a), 0.]); L = R * rng.uniform(1.0, 1.4); X = d - up * rng.uniform(.10, .38); Y = np.cross(up, d) + up * rng.uniform(-.25, .25)
        G.card(c + d * R * rng.uniform(.30, .52) + up * (th * .55 + rng.uniform(0, .12)), X, Y, L, L * rng.uniform(.8, 1.), SR[rng.integers(2)], np.array([.96, 1., .95]) * rng.uniform(.78, 1.) * lit, nb=nrm(nb_up + d * .35), flip=rng.random() < .5, kind='spray')
    for j in range(int(np.clip(round(R * 2.2), 3, 5))):  # sprays hanging under the belly, so the underside is foliage and never a smooth disc
        a = rng.uniform(0, 6.283); d = np.array([math.cos(a), math.sin(a), 0.]); rr_ = R * rng.uniform(.1, .6); hgt = rng.uniform(.7, 1.1) * (.5 + .22 * R)
        G.card(c + d * rr_ - up * (hgt * .5 + th * .3), up + d * rng.uniform(-.2, .2), np.array([math.cos(a + 1.3), math.sin(a + 1.3), rng.uniform(-.3, .3)]), hgt, hgt * rng.uniform(1.1, 1.5), HR, np.array([.9, 1., .95]) * rng.uniform(.30, .5) * lit, nb=nrm(d * .6 - up * .4), flip=rng.random() < .5, kind='under')
    for j in range(int(np.clip(round(R * 3.4), 4, 8))):  # the hanging fringe: gives the plate a soft, thick edge when seen from the side or below
        a = ph + rng.uniform(0, 6.283); d = np.array([math.cos(a), math.sin(a), 0.]); tg = np.cross(up, d); hgt = rng.uniform(.7, 1.25) * (.5 + .25 * R)
        G.card(c + d * R * rng.uniform(.62, .98) - up * (hgt * .5 - th * .2), up + d * rng.uniform(-.25, .1), tg + d * rng.uniform(-.5, .5), hgt, hgt * rng.uniform(.9, 1.4), HR, np.array([.9, 1., .95]) * rng.uniform(.55, .8) * lit, nb=nrm(d + up * .5), flip=rng.random() < .5, kind='fringe')
    for j in range(2):  # upright shoots through the middle: the plate never goes to a line when seen edge-on
        a = ph + j * 1.57 + rng.uniform(-.4, .4); d = np.array([math.cos(a), math.sin(a), 0.]); L = R * 1.5
        G.card(c + up * (th * .2), d, up + np.cross(up, d) * rng.uniform(-.2, .2), L, rng.uniform(.75, 1.1) * (.4 + .2 * R), SR[j], np.array([.92, 1., .95]) * rng.uniform(.6, .8) * lit, nb=nrm(up + np.cross(up, d) * .6 * (1 if rng.random() < .5 else -1)), kind='upright')
finish(KEY, G, OUT + 'atlas_cedar.png', {'species': 'cedar of Lebanon / Atlas cedar (Cedrus libani / atlantica), old tree', 'budget_class': 'hero tree (<= 12000 triangles)', 'front': 'any side; the two leaders stand at azimuth 63 and 223 degrees from +x (Blender), so the widest view is across them', 'origin': 'centre of the trunk at ground level; the foot flare goes 0.15 m below ground for slopes'}, rough=.88, res=(480, 600))
