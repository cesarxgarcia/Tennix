# The one broadleaf atlas shared by the hedge, the climbers and the woodland (far and near). Built once, kept on disk with its rectangles.
import sys, os, math, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
PNG = OUT + 'atlas_broadleaf.png'; RJ = OUT + 'atlas_broadleaf.json'
LEAF = np.array([.105, .20, .040]); WOOD = (.075, .055, .04)
def twig(f, r, o, a, L, leafL, dens=1., depth=0, z=0.):
    n = 6; ts = np.linspace(0, 1, n); cur = r.uniform(-.5, .5); P = np.array([o + np.array([math.cos(a + cur * t), math.sin(a + cur * t)]) * L * t for t in ts]); f.stem(P, .012 * L + .002, .002, WOOD, z=z - .004)
    k = max(3, int(L / (leafL * .42) * dens))
    for i in range(k):
        s = (i + r.uniform(.2, .8)) / k; j = min(n - 2, int(s * (n - 1))); p = P[j] + (P[j + 1] - P[j]) * (s * (n - 1) - j); dr = math.atan2(*(P[j + 1] - P[j])[::-1]); sd = 1 if i % 2 else -1
        g = r.uniform(.72, 1.22); hue = np.array([r.uniform(.85, 1.25), 1., r.uniform(.7, 1.1)]); young = s > .8 and r.random() < .6
        f.leaf(p, dr + sd * r.uniform(.5, 1.1), leafL * r.uniform(.75, 1.2), leafL * r.uniform(.42, .58), LEAF * g * hue * (np.array([1.25, 1.2, .85]) if young else 1), z=z + r.uniform(0, .03), fold=r.uniform(.15, .45), shape=(.8, .75), n=4, curl=r.uniform(-.12, .12), rng=r)
    f.leaf(P[-1], a + cur, leafL * 1.1, leafL * .5, LEAF * np.array([1.2, 1.2, .9]), z=z + .03, fold=.3, shape=(.8, .75), n=4, rng=r)
    if depth > 0:
        for i in range(r.integers(2, 4)):
            s = r.uniform(.25, .8); j = int(s * (n - 1)); twig(f, r, P[j], a + (1 if i % 2 else -1) * r.uniform(.35, .7), L * r.uniform(.35, .5), leafL, dens, depth - 1, z + .01)
def cluster(seed, ext=(.5, .5), leafL=.062, arms=5, depth=1):
    r = np.random.default_rng(seed); f = Flat(); base = np.array([ext[0] / 2, ext[1] * .10])
    for i in range(arms):
        a = math.pi / 2 + (i - (arms - 1) / 2) * (2.2 / arms) + r.uniform(-.15, .15); Lm = min(ext[1] * r.uniform(.50, .66), (ext[0] / 2 - .075) / max(abs(math.cos(a)), .05) * .8)  # every leaf stays inside the tile: a card must never show a cut edge
        twig(f, r, base, a, Lm, leafL, 1.15, depth)
    return f
def bough(seed, ext=(1., 2.), leafL=.075):
    r = np.random.default_rng(seed); f = Flat(); base = np.array([ext[0] / 2, .04]); ts = np.linspace(0, 1, 8); P = base[None] + np.stack([.08 * np.sin(ts * 4 + seed), ts * ext[1] * .9], 1); f.stem(P, .03, .006, WOOD)
    for i in range(16):
        t = (i + .5) / 16; sd = 1 if i % 2 else -1; o = base + np.array([.08 * math.sin(t * 4 + seed), t * ext[1] * .9]); twig(f, r, o, math.pi / 2 - sd * r.uniform(.6, 1.15), ext[0] * .46 * (1 - .5 * t ** 2) * r.uniform(.8, 1.1), leafL, .9, 1, z=.01 * i)
    return f
def shoot(seed, ext=(.25, 1.), leafL=.06):
    r = np.random.default_rng(seed); f = Flat(); ts = np.linspace(0, 1, 14); P = np.stack([ext[0] / 2 + .05 * np.sin(ts * 7 + seed) * ts, ext[1] * (.98 - .94 * ts)], 1); f.stem(P, .008, .003, (.11, .10, .04))
    for i in range(22):
        s = (i + r.uniform(.2, .8)) / 22; j = min(12, int(s * 13)); p = P[j] + (P[j + 1] - P[j]) * (s * 13 - j); sd = 1 if i % 2 else -1
        f.leaf(p, -math.pi / 2 + sd * r.uniform(.6, 1.3), leafL * r.uniform(.8, 1.3), leafL * r.uniform(.45, .6), LEAF * r.uniform(.8, 1.25) * np.array([r.uniform(.9, 1.3), 1., r.uniform(.7, 1.)]), z=r.uniform(0, .02), fold=.3, shape=(.8, .75), n=4, curl=r.uniform(-.1, .1), rng=r)
    return f
def get():
    A = Atlas(1024)
    if os.path.exists(PNG) and os.path.exists(RJ): A.R = {k: tuple(v) for k, v in json.load(open(RJ)).items()}; return A
    rng = np.random.default_rng(5); gt = hexc('#6a7146'); tiles = []
    for k in range(2): t = render_tile(cluster(40 + k * 3), (.5, .5), (512, 512), 'bl_tw%d' % k, gain_to=gt); tiles.append(t); A.put('tw%d' % k, t, 512 * k, 512)
    A.put('dense', dense(tiles, 512, 512, rng, n=120, back=(.012, .022, .008), dark=.16, scale=(.4, .75)), 0, 0)
    A.put('bough', render_tile(bough(9), (1., 2.), (256, 512), 'bl_bough', gain_to=gt * .95), 512, 0)
    A.put('shoot', render_tile(shoot(3), (.25, 1.), (128, 512), 'bl_shoot', gain_to=gt * 1.1), 768, 0)
    A.put('bark', bark(512, 128, rng, base=(.12, .10, .08), fiss=5, contrast=1.2), 896, 0)
    A.save(PNG); json.dump(A.R, open(RJ, 'w')); return A
