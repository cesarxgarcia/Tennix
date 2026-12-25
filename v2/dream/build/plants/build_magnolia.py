# A magnolia bough for the foreground of the starting shot (r2, right edge). Real leaves, not cards: each leaf is a cupped, arched blade
# with its own outline; glossy dark top; about one leaf in eight is turned to show the rust-brown felt underside. Leaves stand in whorls at the twig ends. Opaque: no alpha test at all.
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
reset(); rng = np.random.default_rng(88); KEY = 'magnolia_spray'; S = 512
def leaf_tex(h, w, rng, base, rib, vein=.12, mott=.25):
    y, x = np.mgrid[0:h, 0:w].astype(float); u = x / w; v = y / h - .5; n1 = fbm(h, w, 5, 14, 3, rng); n2 = fbm(h, w, 30, 60, 2, rng)
    val = 1 + mott * (n1 - .5) + .12 * (n2 - .5); d = (u * 9 - np.abs(v) * 7) % 1; val *= 1 - vein * np.exp(-((d - .5) / .07) ** 2) * (np.abs(v) > .02)
    val *= .86 + .28 * smooth(-.5, .5, v)  # one half a little lighter: the blade is folded at the rib
    col = np.asarray(base)[None, None, :] * val[..., None]; r = np.exp(-(v / .022) ** 2)[..., None]; col = col * (1 - r) + np.asarray(rib)[None, None, :] * r
    edge = smooth(.5, .44, np.abs(v))[..., None]; col = col * (.82 + .18 * edge); out = np.ones((h, w, 4)); out[..., :3] = lin2srgb(col); return out
A = Atlas(S)
A.put('top', leaf_tex(128, 512, rng, (.030, .075, .028), (.16, .22, .07)), 0, 384)
A.put('young', leaf_tex(128, 512, rng, (.075, .15, .035), (.22, .28, .09)), 0, 256)
A.put('under', leaf_tex(128, 512, rng, (.20, .105, .045), (.30, .22, .11), vein=.2, mott=.4), 0, 128)
A.put('bark', bark(128, 512, rng, base=(.055, .05, .045), fiss=14, contrast=.7), 0, 0)
A.save(OUT + 'atlas_magnolia.png')
G = Geo(); up = np.array([0, 0, 1.]); BK = A.rect('bark')
def leaf(o, d, n_up, L, W, rect_top, tint, arch=.18, cup=.22, seg=2):
    d = nrm(d); s = nrm(np.cross(d, n_up)); nu = np.cross(s, d); ts = np.linspace(0, 1, seg + 1); u0, v0, u1, v1 = rect_top; ur = A.rect('under'); P = []; UVt = []; UVu = []; Nn = []
    for t in ts:
        w = W / 2 * math.sin(math.pi * min(1, t ** .8 * .97 + .015)) ** .8; mid = o + d * L * t - nu * arch * L * t * t
        for sd in (-1, 0, 1):
            p = mid + s * sd * w + nu * abs(sd) * w * cup; P.append(p); vv = .5 + .5 * sd * (w / (W / 2)); UVt.append((u0 + (u1 - u0) * t, v0 + (v1 - v0) * vv)); UVu.append((ur[0] + (ur[2] - ur[0]) * t, ur[1] + (ur[3] - ur[1]) * vv))
            Nn.append(nrm(nu + d * (2 * arch * t) - s * sd * cup * 1.2))
    F = []
    for i in range(seg):
        a = i * 3; b = a + 3
        for q in (0, 1): F += [(a + q, a + q + 1, b + q + 1), (a + q, b + q + 1, b + q)]
    F = np.array(F); c = np.cross(np.array(P)[F[0][1]] - np.array(P)[F[0][0]], np.array(P)[F[0][2]] - np.array(P)[F[0][0]])
    if np.dot(c, nu) < 0: F = F[:, ::-1]
    if rng.random() < .13: G.add(P, Nn, np.array([.9, .85, .8]) * float(np.mean(tint)), UVu, F, 'leaf_turned')  # a leaf turned over: the rust felt side
    else: G.add(P, Nn, tint, UVt, F, 'leaf')
def whorl(o, axis, n, Lr, tint_fn):
    axis = nrm(axis); a0 = rng.uniform(0, 6.28); t1 = nrm(np.cross(axis, up) + 1e-6); t2 = np.cross(axis, t1)
    for k in range(n):
        a = a0 + k * 2.39996; spread = rng.uniform(.55, 1.25) * (.5 + .5 * k / n); rad = t1 * math.cos(a) + t2 * math.sin(a); d = axis * math.cos(spread) + rad * math.sin(spread); d = nrm(d - up * rng.uniform(0, .25))
        nup = nrm(axis * math.sin(spread) - rad * math.cos(spread) + up * .35); young = k < 2 and rng.random() < .5
        leaf(o + axis * .01 * k, d, nup, Lr * rng.uniform(.8, 1.15), Lr * rng.uniform(.36, .44), A.rect('young') if young else A.rect('top'), tint_fn(), arch=rng.uniform(.05, .3), cup=rng.uniform(.12, .3))
tint = lambda: np.array([rng.uniform(.8, 1.), 1., rng.uniform(.8, 1.)]) * rng.uniform(.72, 1.)
# the bough: leaves the origin along +x, 2.8 m, rising a little then sagging under its leaves
ts = np.linspace(0, 1, 9); main = np.stack([2.8 * ts, .25 * np.sin(ts * 3.), .45 * np.sin(ts * 2.2) - .55 * ts ** 2], 1); G.tube(main, .045 * (1 - ts * .8), 6, BK, (.8, .78, .75), vlen=.6, kind='wood')
whorl(main[-1], main[-1] - main[-2], 12, .24, tint)
for i in range(17):
    t = .10 + .86 * i / 16; j = t * 8; a = int(j); o = main[a] + (main[min(a + 1, 8)] - main[a]) * (j - a); sd = 1 if i % 2 else -1; fw = nrm(main[min(a + 1, 8)] - main[a])
    d = nrm(fw * .7 + np.array([0, sd * rng.uniform(.6, 1.), rng.uniform(-.25, .45)])); Lt = rng.uniform(.45, .95) * (1.15 - .5 * t); tt = np.linspace(0, 1, 5); P = o[None] + d[None] * (Lt * tt)[:, None]; P[:, 2] += .12 * Lt * np.sin(np.pi * tt * .9) - .10 * Lt * tt ** 2
    G.tube(P, .018 * (1 - tt * .7), 4, BK, (.75, .72, .68), vlen=.5, kind='wood'); whorl(P[-1], P[-1] - P[-2], rng.integers(10, 14), rng.uniform(.20, .26), tint)
    if Lt > .4: q = P[2]; d2 = nrm(d + np.array([rng.uniform(-.6, .6), rng.uniform(-.6, .6), .3])); P2 = np.array([q, q + d2 * .2, q + d2 * .36]); G.tube(P2, [.01, .008, .005], 3, BK, (.7, .68, .64), kind='wood', cap=False); whorl(P2[-1], d2, rng.integers(8, 12), rng.uniform(.18, .24), tint)
    for m in range(7): q = P[0] + (P[-1] - P[0]) * rng.uniform(.15, .9); leaf(q, nrm(d * .5 + np.array([rng.normal(0, .6), rng.normal(0, .6), rng.uniform(-.2, .5)])), up, rng.uniform(.18, .25), .09, A.rect('top'), tint())
finish(KEY, G, OUT + 'atlas_magnolia.png', {'species': 'southern magnolia bough (Magnolia grandiflora)', 'budget_class': 'foreground piece (<= 4000 triangles), one copy', 'front': 'the bough runs from the origin (its cut end, to be hidden outside the frame) along +x, sagging; leaves reach about 0.5 m round it', 'origin': 'the cut end of the bough', 'note': 'opaque, double-sided: no alpha test, so it mips cleanly even when it fills the frame edge'}, rough=.32, opaque=True, double=True, tex_px=512, fit=.75, person=False, ground=-2.5)
