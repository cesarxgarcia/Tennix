# Clipped hedge with a scalloped top: the element the plan gives most care. Built as a lumpy loaf of dark foliage (the mass) under a skin of small
# leaf sprays that stand off it at many angles, unclipped shoots along the top and low sprays at the foot, so no edge is ruled.
# Baked into the vertex colours: a dark foot, a mid face, a light top (the page's sun is 75 degrees up; depth comes from lit top over dark face).
#   hedge_run     the layout's whole lake-side hedge as ONE asset: 36.57 m, 12 scallops, every one different, dips at the fence posts
#   hedge_low_a/b the same hedge as 6.095 m modules (2 scallops) for instancing: cheaper, but it repeats
#   hedge_tall_a/b the 2.6 m hedge of r2, 5 m modules (not in the layout; kept for the land side or the back)
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
import broadleaf
from mathutils import noise
reset(); A = broadleaf.get(); TW = [A.rect('tw0'), A.rect('tw1')]; DR = A.rect('dense'); SH = A.rect('shoot')
TINT = np.array([1., .97, .88])  # the atlas is the fresh green of the climbers; r2's hedge is an olive green (palette.json hedge: sun #959a63, shade #222511)
def build(key, L, dips, crests, depth, seed, notes, jit=.15, dens=15, back=1., size=(.30, .50), step=.25, res=(480, 600), dipvar=(.94, 1.08), widths=None, amp=.07, RC=.42, sh=(.22, .42), hullk=.8):
    reset(); rng = np.random.default_rng(seed); G = Geo(); nsc = len(crests); wid = np.array(widths, float) if widths is not None else rng.uniform(1 - jit, 1 + jit, nsc); wid = wid / wid.sum() * L; edges = np.concatenate([[0], np.cumsum(wid)]); peak = rng.uniform(.38, .62, nsc); powr = rng.uniform(.55, .85, nsc)
    dipz = [dips] + list(dips * rng.uniform(*dipvar, nsc - 1)) + [dips]; cmax = max(crests)
    def top(s):
        s = np.clip(s, 0, L - 1e-6); k = int(np.searchsorted(edges, s, side='right') - 1); t = (s - edges[k]) / wid[k]; tt = t / peak[k] * .5 if t < peak[k] else .5 + (t - peak[k]) / (1 - peak[k]) * .5
        base = dipz[k] + (dipz[k + 1] - dipz[k]) * t; return base + (crests[k] - base) * math.sin(math.pi * tt) ** powr[k]
    off = rng.uniform(0, 50)
    def bump(s, u, amp=amp): w = min(1, s / .35, (L - s) / .35); return amp * w * (noise.noise(Vector((s * 1.1 + off, u * 3.2, 0))) + .5 * noise.noise(Vector((s * 3.1, u * 7, off))))
    def half(s): return depth / 2 * (1 + .09 * math.sin(s * 1.7 + off) + .07 * math.sin(s * .61 + off * 2.3)) + .05 * (top(s) - dips) / max(cmax - dips, .01)  # the plan waves, and bulges at each crest
    def surf(s, u):  # u 0..1 from the front foot, over the top, to the back foot. Returns point and outward normal. Front is -y.
        h = top(s); rc = min(RC, depth * .42, h * .45); hw = half(s)
        if u < .36: t = u / .36; p = np.array([s, -hw * (1.10 - .16 * t), t * (h - rc)]); n = np.array([0, -1., .08])
        elif u > .64: t = (1 - u) / .36; p = np.array([s, hw * (1.10 - .16 * t), t * (h - rc)]); n = np.array([0, 1., .08])
        else: a = (u - .36) / .28 * math.pi; p = np.array([s, -math.cos(a) * hw, h - rc + math.sin(a) * rc]); n = np.array([0, -math.cos(a), math.sin(a) * 1.2])
        n = nrm(n); return p + n * bump(s, u), n
    def shade(t): return .44 + .10 * smooth(.0, .5, t) + .46 * smooth(.78, .97, t)  # t = height / hedge height there
    ns = int(round(L / step)); nu = 12; V = []; Fq = []
    for i in range(ns + 1):
        for j in range(nu + 1): V.append(surf(L * i / ns, j / nu)[0] - np.array([L / 2, 0, 0]))
    for i in range(ns):
        for j in range(nu): a = i * (nu + 1) + j; Fq += [(a, a + nu + 1, a + nu + 2), (a, a + nu + 2, a + 1)]
    def hc(P):
        s = P[:, 0] + L / 2; h = np.array([top(x) for x in s]); b = hullk * shade(P[:, 2] / h); pt = np.array([noise.noise(Vector((x * .8 + off, y, z * .9))) for x, y, z in P]); return (b * (1 + .22 * pt))[:, None] * TINT[None, :]
    for e, i in ((0, 0), (1, ns)):  # closed ends: hidden inside the next module in a run, a leafy end where the run stops
        V.append(np.array([L * e - L / 2 + (.12 if e == 0 else -.12), 0, dips * .5])); c_ = len(V) - 1
        for j in range(nu): a = i * (nu + 1) + j; Fq.append((a, a + 1, c_) if e == 0 else (a + 1, a, c_))
    G.hull(V, Fq, DR, hc, tile_m=1.1)
    for e in (0, 1):
        for _ in range(14):
            y = rng.uniform(-depth * .45, depth * .45); z = rng.uniform(.1, dips * .95); sz = rng.uniform(*size); nx = np.array([-1. if e == 0 else 1., 0, 0])
            G.card(np.array([L * e - L / 2 - nx[0] * .08, y, z]), nrm(np.array([nx[0] * rng.uniform(.2, .7), rng.normal(0, .3), 1.])), np.array([0, 1., 0]), sz, sz, TW[rng.integers(2)], TINT * rng.uniform(.6, .9) * shade(z / dips * .6), nb=nrm(nx + np.array([0, 0, .25])), pivot=.35, kind='end')
    n = int(L * (2 * np.mean(crests) + depth) * dens)
    for _ in range(n):
        s = rng.uniform(0, L); u = rng.uniform(.02, .98)
        if u > .64 and rng.random() > back: continue  # the face turned from the court is seen only from above: thinner
        p, nn = surf(s, u); h = top(s); sz = rng.uniform(*size)
        t1 = nrm(np.cross(nn, [1., 0, 0])); t1 = t1 if t1[2] > 0 or abs(nn[2]) > .9 else -t1; t2 = np.array([1., 0, 0]); a = rng.uniform(-.7, .7); X = t1 * math.cos(a) + t2 * math.sin(a)
        tilt = rng.uniform(.10, .45); Xc = nrm(X * math.cos(tilt) + nn * math.sin(tilt)); Yc = np.cross(nn, X) + nn * rng.uniform(-.3, .3)
        patch = noise.noise(Vector((s * .8 + off, p[1], p[2] * .9))); b = shade(p[2] / h) * (1 + .22 * patch) * rng.uniform(.8, 1.); young = rng.random() < .10
        col = TINT * b * (np.array([1.25, 1.3, .9]) if young else np.array([rng.uniform(.9, 1.08), 1., rng.uniform(.85, 1.05)]))
        G.card(p - np.array([L / 2, 0, 0]) + nn * rng.uniform(.0, .05), Xc, Yc, sz, sz, TW[rng.integers(2)], np.clip(col, 0, 1), nb=nrm(nn + np.array([0, 0, .25])), flip=rng.random() < .5, pivot=.35)
    hs = min(1., np.mean(crests) / 2.6 + .3)
    for _ in range(int(L * (7 if amp > .05 else 6))):  # this year's shoots the shears missed, along the top
        s = rng.uniform(.05, L - .05); u = rng.uniform(.40, .60); p, nn = surf(s, u); hgt = rng.uniform(*sh) * hs; a = rng.uniform(0, 3.14)
        G.card(p - np.array([L / 2, 0, 0]) - nn * .04, nrm(nn + np.array([rng.normal(0, .25), rng.normal(0, .25), 0])), np.array([math.cos(a), math.sin(a), 0]), hgt, hgt * .55, TW[rng.integers(2)], np.clip(TINT * np.array([1.25, 1.3, .9]) * rng.uniform(.8, 1.), 0, 1), nb=nrm(nn + np.array([0, 0, .5])), pivot=.2, kind='shoot')
    for _ in range(int(L * 5)):  # the foot: low dark sprays leaning out over the ground, so the hedge does not end in a ruled line
        s = rng.uniform(.05, L - .05); side = -1. if rng.random() < 1 / (1 + back) else 1.; sz = rng.uniform(.20, .30); out = np.array([0, side, 0.])
        p = np.array([s - L / 2, side * (half(s) * 1.04 + rng.uniform(-.03, .05)), rng.uniform(.01, .12)])
        G.card(p, nrm(out * rng.uniform(.3, .9) + np.array([rng.normal(0, .3), 0, rng.uniform(.3, .8)])), np.array([1., 0, 0]), sz, sz, TW[rng.integers(2)], np.clip(TINT * rng.uniform(.26, .42), 0, 1), nb=nrm(out + np.array([0, 0, .4])), flip=rng.random() < .5, pivot=.3, kind='foot')
    notes = dict(notes); notes.update({'module_length_m': L, 'crests_m': [round(c, 2) for c in crests], 'dips_m': [round(float(d), 2) for d in dipz], 'scallop_lengths_m': [round(float(w), 2) for w in wid], 'front': '-y (Blender) = +z (glTF) faces the court; the other face has %d%% of the sprays' % round(back * 100), 'origin': 'ground, middle of the length, middle of the depth'})
    return finish(key, G, broadleaf.PNG, notes, rough=.7, fit=1.25, res=res)
N = {'species': 'clipped evergreen hedge (privet / hornbeam look)', 'budget_class': 'repeated module', 'atlas_shared_with': 'climbers, woodland, bed tree'}
build('hedge_run', 36.57, .55, [1.08, 1.12, 1.00, 1.15, 1.05, 1.10, .98, 1.13, 1.06, 1.11, 1.02, 1.09], 1.0, 5, dict(N, budget_class='one-off: the whole lake-side hedge', layout='hedge: x 11.65..12.65, z -15.2375..21.3325. Place at page (12.15, 0, 3.0475) turned so its front looks toward -x; length runs along z', tiles='does not tile: both ends are closed and leafy'), dens=2, back=.4, size=(.14, .22), step=.30, res=(1200, 380), dipvar=(.9, 1.2), widths=[3.27, 2.68, 3.45, 2.60, 3.43, 2.62, 3.50, 2.73, 3.45, 2.57, 3.40, 2.90], amp=.03, RC=.24, sh=(.07, .14), hullk=1.)
LOW = dict(N, layout='the layout hedge as modules: 6.095 m = two fence bays, dips 0.55 m at both ends', tiles='end to end along x; alternate A and B and mirror (scale x by -1): the pattern still repeats every 12 to 24 m')
build('hedge_low_a', 6.095, .55, [1.10, 1.03], 1.0, 3, LOW, jit=.12, dens=2, back=.5, size=(.14, .22), amp=.03, RC=.24, sh=(.07, .14), hullk=1.)
build('hedge_low_b', 6.095, .55, [1.05, 1.13], 1.0, 4, LOW, jit=.12, dens=2, back=.5, size=(.14, .22), amp=.03, RC=.24, sh=(.07, .14), hullk=1.)
TALL = dict(N, layout='not in layout.json: the 2.1 to 2.6 m hedge of r2', tiles='end to end along x; alternate A and B and mirror')
build('hedge_tall_a', 5.0, 1.95, [2.62, 2.78, 2.55], 1.15, 1, TALL)
build('hedge_tall_b', 5.0, 1.95, [2.74, 2.52, 2.68], 1.15, 2, TALL)
