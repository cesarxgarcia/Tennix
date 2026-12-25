# Italian cypress, 11 m. Not a cone: a fluted flame (ridges and dark grooves running up it) with a ragged skin of upright sprays.
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
from mathutils import noise
reset(); rng = np.random.default_rng(11); KEY = 'cypress'; H = 11.0

# ---- 1. the sprays, modelled: an upright plume of scale-leaf branchlets
def plume(seed, lean=0., thin=1.):
    r = np.random.default_rng(seed); f = Flat(); base = np.array([.25, .02]); top = np.array([.25 + lean, .97])
    ts = np.linspace(0, 1, 9); spine = base[None] + (top - base)[None] * ts[:, None] + np.stack([.02 * np.sin(ts * 5 + seed), 0 * ts], 1); f.stem(spine, .012, .003, (.10, .075, .05))
    for i in range(int(46 * thin)):
        t = r.uniform(.03, .93); sd = 1 if i % 2 else -1; o = base + (top - base) * t; a = math.pi / 2 - sd * r.uniform(.16, .50) * (1 - .4 * t); L = r.uniform(.16, .34) * (1 - .55 * t) + .05
        tw = [o + np.array([math.cos(a), math.sin(a)]) * L * s + np.array([sd * .015 * math.sin(s * 3), 0]) for s in np.linspace(0, 1, 5)]; f.stem(tw, .006, .002, (.09, .08, .045))
        for j in range(34):
            s = r.uniform(.05, 1); p = o + np.array([math.cos(a), math.sin(a)]) * L * s; aa = a + r.uniform(-.55, .55); g = r.uniform(.75, 1.25); tip = s > .7
            col = np.array([.050, .092, .036]) * g * (np.array([1.25, 1.2, .9]) if tip else 1); f.leaf(p, aa, r.uniform(.032, .058), r.uniform(.012, .020), col, z=r.uniform(0, .02), fold=.5, shape=(.8, .7), n=3, rng=r)
    return f
A = Atlas(1024); tiles = []
for k, (sd, lean, thin) in enumerate(((1, .0, 1.), (2, .05, .85), (3, -.06, 1.1), (4, .02, .7))):
    t = render_tile(plume(sd * 7, lean, thin), (.5, 1.), (256, 512), 'cyp%d' % k, gain_to=hexc('#4a5236')); tiles.append(t); A.put('s%d' % k, t, 256 * k, 512)
A.put('dense', dense(tiles, 512, 512, rng, n=90, back=(.012, .02, .010), dark=.22, scale=(.5, .9)), 0, 0)
A.put('bark', bark(512, 256, rng, base=(.20, .15, .11), fiss=7), 512, 0)
A.put('s4', render_tile(plume(55, -.03, .55), (.5, 1.), (256, 512), 'cyp4', gain_to=hexc('#565e3c')), 768, 0)
A.save(OUT + 'atlas_cypress.png')

def tree(KEY, H, seed, NC, SH, SHT, NS, NR, CS, BC):
    reset(); rng = np.random.default_rng(seed)
    # ---- 2. the big shape: a flame, fluted
    def prof(t): t = np.asarray(t, float); return 1.02 * np.clip((t - .03) / .14, 0, 1) ** .65 * np.clip(1 - t, 0, 1) ** .58 * (1 - .12 * t) * (1 + SH * np.exp(-((t - SHT) / .11) ** 2)) + .03 * (t < .995)
    ph = rng.uniform(0, 6.28, 4)
    def flute(th, z):  # ridges and grooves: they run up the tree and wander only slowly
        return .5 * np.cos(3 * (th - ph[0] - .05 * z)) + .5 * np.cos(5 * (th - ph[1] + .035 * z)) + .35 * np.cos(8 * (th - ph[2] - .02 * z)) + .25 * np.cos(13 * (th - ph[3]))
    def lumpn(th, z): return np.array([noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, b * .55))) for a, b in zip(np.ravel(th), np.ravel(z))]).reshape(np.shape(th))
    def radius(th, z): t = z / H; return prof(t) * (1 + .13 * flute(th, z) + .22 * lumpn(th, z))
    G = Geo()
    # trunk: a short clear stem, then lost in the foliage
    G.tube([(0, 0, -.1), (0.01, 0, .25), (.0, .01, .7), (0, 0, 1.6)], [.17, .13, .11, .07], 8, A.rect('bark'), (.8, .76, .7), vlen=1.2)
    # the dark core: what you see between the sprays
    ns, nr = NS, NR; zz = .32 + (H - .9) * np.linspace(0, 1, nr) ** .9; V = []; Fq = []
    for i, z in enumerate(zz):
        for j in range(ns): th = 2 * math.pi * j / ns; r = float(radius(np.array([th]), np.array([z]))[0]) * .80; V.append((r * math.cos(th), r * math.sin(th), z))
    for i in range(nr - 1):
        for j in range(ns): a = i * ns + j; b = i * ns + (j + 1) % ns; Fq += [(a, b, b + ns), (a, b + ns, a + ns)]
    V.append((0, 0, zz[-1] + .25)); Fq += [((nr - 1) * ns + j, (nr - 1) * ns + (j + 1) % ns, len(V) - 1) for j in range(ns)]
    V.append((0, 0, zz[0] - .05)); Fq += [((j + 1) % ns, j, len(V) - 1) for j in range(ns)]
    def core_col(P):
        th = np.arctan2(P[:, 1], P[:, 0]); fl = flute(th, P[:, 2]); b = .50 + .40 * smooth(-.8, 1., fl); b *= .70 + .22 * smooth(0, H, P[:, 2]) + .5 * smooth(.6 * H, H, P[:, 2]); return b[:, None] * np.array([.80, .92, .78])[None, :]
    G.hull(V, Fq, A.rect('dense'), core_col, tile_m=1.6)
    # the skin: upright sprays, thick on the ridges, thin in the grooves; some face out, some stand edge-on (those make the ragged outline)
    n = 0; names = ['s0', 's1', 's2', 's3', 's4']
    while n < NC:
        th = rng.uniform(0, 2 * math.pi); t = rng.uniform(.035, .985); z = t * H
        if rng.random() > prof(t) / 1.0 + .25: continue
        fl = float(flute(np.array([th]), np.array([z]))[0])
        if rng.random() > .30 + .70 * smooth(-.9, .6, fl): continue
        r = float(radius(np.array([th]), np.array([z]))[0]); out = np.array([math.cos(th), math.sin(th), 0.]); tang = np.array([-math.sin(th), math.cos(th), 0.])
        L = rng.uniform(.40, .75) * (1 - .30 * t) * CS; W = L * .42; c = out * r * rng.uniform(.80, .99) + np.array([0, 0, z])
        X = np.array([0, 0, 1.]) + out * rng.uniform(.12, .50) * (1 - .5 * t) + tang * rng.normal(0, .10)
        mix = rng.uniform(0, 1); Y = tang * math.cos(mix * 1.5) + out * math.sin(mix * 1.5) * (1 if rng.random() < .5 else -1) if rng.random() < .45 else tang
        b = (.46 + .54 * smooth(-.9, .9, fl)) * rng.uniform(.78, 1.) * (.80 + .20 * t); tint = np.array([1., 1., .92]) * np.array([rng.uniform(.9, 1.), 1., rng.uniform(.85, 1.)])
        G.card(c, X, Y, L, W, A.rect(names[rng.integers(5)]), b * tint, nb=nrm(out + np.array([0, 0, .35])), flip=rng.random() < .5); n += 1
    # the tip: two or three leaders, never one clean point
    for k in range(5):
        a = rng.uniform(0, 6.28); o = np.array([.12 * math.cos(a) * (k > 0), .12 * math.sin(a) * (k > 0), H - .85 - .28 * k]); out = np.array([math.cos(a), math.sin(a), 0.])
        G.card(o, np.array([0, 0, 1.]) + out * .06, np.cross(out, [0, 0, 1.]), 1.5 - .12 * k, .62, A.rect(names[k]), (.95, 1., .9), nb=nrm(out + np.array([0, 0, .5])), pivot=.25)
    finish(KEY, G, OUT + 'atlas_cypress.png', {'species': 'Italian cypress (Cupressus sempervirens, fastigiate)', 'budget_class': BC, 'front': 'none: reads the same all round; rotate and scale 0.75 to 1.25 for variety', 'origin': 'centre of the trunk at ground level'}, rough=.85)
tree('cypress', 11.0, 11, 1900, 0., .4, 14, 20, 1., 'repeated tree (<= 4000 triangles)')
tree('cypress_b', 9.6, 12, 900, .22, .30, 10, 14, 1.3, 'repeated tree, cheaper: a shoulder low down, other grooves')
tree('cypress_far', 11.0, 13, 340, -.16, .55, 8, 10, 1.7, 'far tree (about 700 triangles): a waist above the middle')
