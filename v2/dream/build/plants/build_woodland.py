# Broadleaf woodland. Two assets from the same crown builder:
#  woodland_far : a billowing canopy mass (several crowns grown into one) for slopes and the backdrop, at most 1500 triangles
#  broadleaf_near: one tree with a trunk and limbs you can see between its lobes
# A crown = overlapping lumps of dark foliage (the depth and the crevices) + leaf sprays on and beyond their surface (the soft edge).
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
import broadleaf
from mathutils import noise
reset(); A = broadleaf.get(); TW = [A.rect('tw0'), A.rect('tw1')]; BG = A.rect('bough'); DR = A.rect('dense'); BK = A.rect('bark'); up = np.array([0, 0, 1.])
HUES = np.array([(.60, .70, .52), (.82, .86, .50), (.48, .60, .48), (.92, .93, .60), (.66, .76, .42), (.55, .68, .58)])
def crown(G, lumps, rng, ncards, size, tile_m, zfloor, big=.35, sub=1):
    """lumps: list of (centre, radii, hue index, light 0..1)."""
    C = np.array([l[0] for l in lumps], float); R = np.array([l[1] for l in lumps], float); zmin = (C[:, 2] - R[:, 2]).min(); zmax = (C[:, 2] + R[:, 2]).max(); meshes = []
    def inside(p, skip): d = ((p[None] - C) / (R * .93)) ** 2; d = d.sum(1); d[skip] = 9; return (d < 1).any()
    for i, (c, r, hu, li) in enumerate(lumps):
        V, F = lump(c, r, rng, sub=sub, amp=.20 if sub < 2 else .26, freq=1.5 if sub < 2 else 2.0); meshes.append((V, F))
        def hc(P, c=np.asarray(c, float), r=np.asarray(r, float), hu=hu, li=li):
            n = (P - c) / r; b = .46 + .46 * smooth(-.7, .9, n[:, 2]); b *= .70 + .30 * smooth(zmin, zmax, P[:, 2]); return (b * li)[:, None] * HUES[hu][None, :]
        G.hull(V, F, DR, hc, tile_m=tile_m, kind='lump')
    area = np.array([r[0] * r[1] + r[1] * r[2] + r[0] * r[2] for r in R]); pick = area / area.sum(); n = 0; tries = 0
    while n < ncards and tries < ncards * 30:
        tries += 1; i = rng.choice(len(lumps), p=pick); V, F = meshes[i]; f = F[rng.integers(len(F))]; w = rng.dirichlet([1, 1, 1]); p = (V[f] * w[:, None]).sum(0); c, r, hu, li = lumps[i]; c = np.asarray(c, float); r = np.asarray(r, float)
        nn = nrm((p - c) / r ** 2)
        if nn[2] < -.45 and rng.random() < .35: continue  # the undersides get sprays too: a bare faceted belly is the first thing that reads as a model
        if p[2] < zfloor or inside(p, i): continue
        isbig = rng.random() < big; sz = rng.uniform(*size) * (1.5 if isbig else 1.); t1 = nrm(np.cross(nn, up) + 1e-6); t2 = np.cross(t1, nn); a = rng.uniform(-.9, .9); X = t2 * math.cos(a) + t1 * math.sin(a)
        tilt = rng.uniform(.12, .55); Xc = nrm(X * math.cos(tilt) + nn * math.sin(tilt)); Yc = np.cross(nn, X) + nn * rng.uniform(-.4, .4)
        b = (.55 + .45 * smooth(-.6, .8, nn[2])) * (.72 + .28 * smooth(zmin, zmax, p[2])) * rng.uniform(.78, 1.) * li; hue = HUES[hu] * np.array([rng.uniform(.9, 1.1), 1., rng.uniform(.85, 1.1)])
        G.card(p - nn * sz * .08, Xc, Yc, sz * (1.5 if isbig else 1.), sz * (.75 if isbig else 1.), BG if isbig else TW[rng.integers(2)], np.clip(hue * b, 0, 1), nb=nrm(nn + up * .3), flip=rng.random() < .5, pivot=.3); n += 1
N = {'species': 'mixed broadleaf woodland (lime, hornbeam, holm oak look)', 'atlas_shared_with': 'hedge, climbers'}
# ---- far mass: 16 m wide, 10 m tall, five crowns grown together; trunks only hinted in the dark under them
rng = np.random.default_rng(61); G = Geo(); lumps = []
for k, (x, y, h, w, hu, li) in enumerate(((-5.6, .4, 8.4, 3.3, 0, 1.), (-2.2, -.8, 10.2, 3.6, 1, 1.), (1.4, .9, 9.0, 3.2, 2, .9), (4.3, -.6, 10.8, 3.4, 4, 1.), (7.0, .8, 7.8, 2.9, 5, .95))):
    lumps.append(((x, y, h - w * .85), (w, w * .95, w * .85), hu, li))
    if k in (0, 2, 4): a = rng.uniform(0, 6.28); lumps.append(((x + math.cos(a) * w * .7, y - abs(math.sin(a)) * w * .6 - 1.2, h - w * rng.uniform(1.3, 1.7)), (w * .62, w * .62, w * .55), hu, li * .92))
for x, y, w in ((-5.0, -.6, 3.4), (-.4, -1.0, 3.8), (4.6, -.4, 3.6), (1.0, 1.6, 4.4)):  # the understorey: the mass meets the ground in shade, no bare trunks in a row
    lumps.append(((x, y, 1.5), (w, w * .8, 2.6), 2, .62))
crown(G, lumps, rng, 268, (1.5, 2.3), 4.5, .5, big=.4)
finish('woodland_far', G, broadleaf.PNG, dict(N, budget_class='far mass (<= 1500 triangles)', front='-y (Blender) = +z (glTF); it is dressed all round and from above', origin='ground under the middle of the mass', use='60 m and further, on slopes: sink it 1 to 2 m and overlap copies turned and scaled 0.8 to 1.3; each copy is one draw call unless instanced'), rough=.8, res=(480, 600))
# ---- near tree: 11 m
reset(); rng = np.random.default_rng(62); G = Geo(); lumps = []
tz = [-.15, .1, 1.2, 2.6, 3.6]; G.tube([(0, 0, z) for z in tz], [.42, .34, .27, .25, .22], 9, BK, (.8, .78, .74), vlen=1.4, cap=False)
ga = 2.39996
for k in range(6):
    a = k * ga + rng.uniform(-.3, .3); out = rng.uniform(2.0, 3.5) if k < 5 else .4; top = rng.uniform(6.2, 8.2) if k < 5 else 9.4; d = np.array([math.cos(a), math.sin(a), 0.])
    P = np.array([(0, 0, 3.3 + .1 * k), tuple(d * out * .45 + up * (3.3 + (top - 3.3) * .5)), tuple(d * out + up * top)]); ts = np.linspace(0, 1, 6); Pm = np.array([[np.interp(t, [0, .5, 1], P[:, j]) for j in range(3)] for t in ts]); Pm[:, 2] += .5 * np.sin(np.pi * ts)
    G.tube(Pm, .17 * (1 - ts * .75), 6, BK, (.62, .6, .57), vlen=1.4, kind='limb'); r = rng.uniform(1.9, 2.5)
    lumps.append((tuple(Pm[-1] + up * r * .25), (r, r, r * .82), k % 6, rng.uniform(.9, 1.)))
    a2 = a + rng.uniform(-1, 1); lumps.append((tuple(Pm[-1] + np.array([math.cos(a2) * r * .9, math.sin(a2) * r * .9, -r * rng.uniform(.3, .8)])), (r * .7, r * .7, r * .6), k % 6, .9))
crown(G, lumps, rng, 1250, (.85, 1.3), 2.2, 2.6, big=.25)
finish('broadleaf_near', G, broadleaf.PNG, dict(N, budget_class='repeated tree, near (<= 6000 triangles here; drop cards to reach 4000)', front='any side', origin='centre of the trunk at ground level'), rough=.8, res=(480, 600))

# ---- round 2. Bed trees: a short stem that forks at 1.8 m into limbs you can follow into a crown of uneven masses with gaps. Two shapes.
def bed(key, seed, nl, H):
    global lumps
    reset(); rng = np.random.default_rng(seed); G = Geo(); lumps = []; lean = np.array([rng.uniform(-.12, .12), rng.uniform(-.12, .12), 0.])
    G.tube([lean * (z / 1.8) ** 1.5 + up * z for z in (-.1, .05, .5, 1.1, 1.8)], [.24, .19, .16, .15, .14], 7, BK, (.8, .78, .74), vlen=1.2, cap=False)
    for k in range(nl):
        a = k * ga + rng.uniform(-.4, .4); d = np.array([math.cos(a), math.sin(a), 0.]); out = rng.uniform(1.0, 1.9); top = rng.uniform(H * .52, H * .72); ts = np.linspace(0, 1, 6)
        Pm = np.array([lean + d * out * t ** 1.25 + up * (1.75 + (top - 1.75) * t ** .8) + np.cross(d, up) * .12 * math.sin(t * 5 + k) for t in ts]); G.tube(Pm, .11 * (1 - ts * .68), 5, BK, (.66, .64, .6), vlen=1.2, kind='limb')
        r = rng.uniform(.85, 1.5); lumps.append((tuple(Pm[-1] + up * r * .3), (r, r * rng.uniform(.8, 1.), r * rng.uniform(.62, .8)), (1, 4, 0, 3, 2)[k % 5], rng.uniform(.9, 1.)))
    lumps.append((tuple(lean + up * (H - 1.0)), (1.25, 1.15, .9), 4, 1.))
    crown(G, lumps, rng, 430, (.40, .60), 1.6, 2.2, big=0., sub=2)
    finish(key, G, broadleaf.PNG, dict(N, species='small multi-stemmed tree (bay / holm oak standard)', budget_class='repeated tree, small (about 1500 triangles)', front='any side; turn and scale 0.9 to 1.2', origin='centre of the stem at ground level', layout='bed_trees: three in the left bed, the two shapes mixed'), rough=.8, res=(480, 600))
bed('bed_tree', 63, 4, 5.8); bed('bed_tree_b', 64, 3, 5.2)
# ---- round 2. Masses for the wooded bank: rounded olive masses that sink into the slope and overlap into one wood. A solid shell that carries the leaf picture, with a fringe of small sprays seated on it.
def mass(key, spec, ncards, seed, use, sub=3):
    reset(); rng = np.random.default_rng(seed); G = Geo(); C = np.array([q[:3] for q in spec], float); R = np.array([q[3:6] for q in spec], float); hu = [q[6] for q in spec]
    # one skin over all the lumps (no hidden insides, no facets): from a point inside the biggest lump, each ray runs out to the last lump it leaves
    o = C[R.prod(1).argmax()].copy(); D, F = icosphere(sub); D = np.asarray(D); F = np.asarray(F); off = Vector(rng.uniform(-50, 50, 3).tolist()); T = np.zeros(len(D))
    for k, d in enumerate(D):
        aa = ((d[None] / R) ** 2).sum(1); bb = 2 * (((o[None] - C) / R) * (d[None] / R)).sum(1); cc = (((o[None] - C) / R) ** 2).sum(1) - 1; disc = bb * bb - 4 * aa * cc
        t = np.where(disc >= 0, (-bb + np.sqrt(np.maximum(disc, 0))) / (2 * aa), 0.); T[k] = max(t.max(), .3) * (1 + .16 * noise.noise(Vector((d * 2.4).tolist()) + off) + .08 * noise.noise(Vector((d * 6.).tolist()) + off))
    nb = [set() for _ in D]
    for a, b, c in F: nb[a] |= {b, c}; nb[b] |= {a, c}; nb[c] |= {a, b}
    Ts = np.array([np.mean([T[j] for j in n]) for n in nb]); crease = np.clip((Ts - T) / np.maximum(Ts, .1) * 5, 0, 1); T = T * .7 + Ts * .3; V = o[None] + D * T[:, None]
    keep = np.array([V[list(f), 2].max() > -.55 for f in F]); F = F[keep]; fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); Nv = np.zeros_like(V)
    for j in range(3): np.add.at(Nv, F[:, j], fn)
    Nv = nrm(Nv); zmax = V[:, 2].max(); near = np.array([np.argmin((((v[None] - C) / R) ** 2).sum(1)) for v in V])
    def tone(P, nz, cr): return (.50 + .44 * smooth(-.5, .8, nz)) * (.78 + .22 * smooth(0, zmax, P[:, 2])) * (1 - .30 * cr)
    def hc(P):  # P comes back triangle by triangle
        idx = F.reshape(-1); return tone(P, Nv[idx, 2], crease[idx])[:, None] * HUES[np.array(hu)[near[idx]]]
    G.hull(V, F, DR, hc, tile_m=2.2, kind='shell', N=Nv)
    ar = np.linalg.norm(fn, axis=1); pick = ar / ar.sum(); n = 0; tries = 0
    while n < ncards and tries < ncards * 30:  # the fringe: small sprays seated on the skin, more of them on top and along the outline
        tries += 1; fi = rng.choice(len(F), p=pick); f = F[fi]; w = rng.dirichlet([1, 1, 1]); p = (V[f] * w[:, None]).sum(0); nn = nrm((Nv[f] * w[:, None]).sum(0))
        if nn[2] < -.2 or p[2] < -.2: continue
        sz = rng.uniform(.5, .8); t1 = nrm(np.cross(nn, up) + 1e-6); t2 = np.cross(t1, nn); a = rng.uniform(-.9, .9); X = t2 * math.cos(a) + t1 * math.sin(a); tilt = rng.uniform(.15, .7)
        b = float(tone(p[None], np.array([nn[2]]), np.array([crease[f].mean()]))[0]) * rng.uniform(.9, 1.08); hue = HUES[hu[near[f[0]]]] * np.array([rng.uniform(.93, 1.07), 1., rng.uniform(.9, 1.06)])
        G.card(p + nn * sz * .04, nrm(X * math.cos(tilt) + nn * math.sin(tilt)), np.cross(nn, X) + nn * rng.uniform(-.4, .4), sz, sz, TW[rng.integers(2)], np.clip(hue * b, 0, 1), nb=nrm(nn + up * .3), flip=rng.random() < .5, pivot=.3); n += 1
    finish(key, G, broadleaf.PNG, dict(N, species='shrub and small-tree mass for a wooded slope', budget_class='far mass (one baked shell with a card fringe)', front='any side; turn, scale 0.8 to 1.3 and overlap', origin='ground under the middle; the shell reaches 0.5 m below it and is open underneath: sink it 0.3 to 1 m into a slope', use=use), rough=.8, res=(480, 600))
mass('bank_mass_a', [(-.8, 0, .35, 1.25, 1.05, .95, 2, .95), (.7, .2, .5, 1.35, 1.15, 1.05, 0, 1.), (.1, -.7, .2, .95, .85, .75, 5, .9)], 110, 81, 'low shrub mound 3.5 m wide, 1.5 m tall: the front row and the gaps', sub=2)
mass('bank_mass_b', [(0, 0, 1.6, 2.2, 2.0, 1.9, 4, 1.), (-1.6, .5, 1.0, 1.5, 1.4, 1.3, 0, .95), (1.5, -.4, 1.1, 1.6, 1.4, 1.4, 1, 1.), (.3, 1.3, .8, 1.3, 1.2, 1.1, 2, .9), (-.3, -1.4, .9, 1.3, 1.2, 1.2, 5, .92)], 210, 82, 'round crown 5.5 m wide, 3.5 m tall')
mass('bank_mass_c', [(-1.8, 0, 2.6, 2.7, 2.5, 2.4, 0, 1.), (2.0, .4, 3.0, 2.6, 2.4, 2.5, 4, 1.), (0, -1.6, 1.6, 2.2, 2.0, 1.8, 2, .92), (-3.6, .8, 1.3, 1.7, 1.6, 1.5, 5, .9), (3.9, -.5, 1.5, 1.8, 1.6, 1.6, 1, .95), (.4, 1.9, 1.7, 2.0, 1.8, 1.7, 3, .95), (.2, .2, 4.3, 1.7, 1.6, 1.3, 0, 1.)], 320, 83, 'two crowns grown together, 9.5 m wide, 5.6 m tall')
mass('bank_mass_d', [(0, 0, 3.6, 1.9, 1.8, 2.6, 2, 1.), (.1, .1, .9, 2.3, 2.2, 1.7, 5, .92), (-.9, .5, 1.7, 1.6, 1.5, 1.7, 0, .93), (1.0, -.3, 2.0, 1.6, 1.5, 1.9, 4, .97), (.2, .1, 5.6, 1.2, 1.1, 1.2, 2, 1.)], 200, 84, 'an upright crown 4.5 m wide, 6.8 m tall: the taller trees of the skyline')
