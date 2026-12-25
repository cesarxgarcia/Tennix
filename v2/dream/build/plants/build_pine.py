# Stone pine (umbrella pine, Pinus pinea), round 2: the hero by the far right corner (exported as the element `cedar`) and the pines of the wooded bank.
# What the round-1 reviews asked for (T03, DP-03, DP-09): a crown of separate flat PLATES with sky between them, each carried by a branch you can follow back
# through two forks to the trunk; a thick trunk with plated bark, a flare at the root and a lean; needle masses made of many small tufts, no big balls.
#   pine_hero      15 m tall, crown 12.9 m wide, trunk 0.8 m
#   pine_small_a/b 7.5 m and 6.8 m, for the bank (20 m and further)
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
import plantlib
from mathutils import noise
reset(); rng = np.random.default_rng(41); up = np.array([0, 0, 1.])
def needle(f, p, a, L, W, col, z):
    d = np.array([math.cos(a), math.sin(a)]); q = np.array([-d[1], d[0]]) * W / 2
    f.poly([(*(p - q), z), (*(p + d * L), z + .004), (*(p + q), z)], col)
def tuft(seed, ext=.4, depth=1, fan=3, spread=1.5):  # a short forked shoot; a brush of 9 to 15 cm needles at every end. Three tones come from the needles themselves
    r = np.random.default_rng(seed); f = Flat(); wood = (.10, .07, .045); col0 = np.array([.060, .078, .034])
    def burst(p, a, n=150):
        g = r.uniform(.85, 1.15)
        for k in range(n):
            tone = (1.45, 1.38, 1.0) if k % 5 == 0 else ((.72, .74, .70) if k % 5 == 1 else (1., 1., 1.))
            needle(f, p + r.normal(0, .006, 2), a + r.uniform(-spread, spread), r.uniform(.08, .145), r.uniform(.010, .015), col0 * g * r.uniform(.85, 1.15) * np.array(tone), r.uniform(0, .02))
    def grow(p, a, L, d):
        q = p + np.array([math.cos(a), math.sin(a)]) * L; mid = (p + q) / 2 + r.normal(0, .010, 2); f.stem(np.array([p, mid, q]), .007 + .004 * d, .005 + .003 * d, wood)
        if d == 0: burst(q, a); return
        burst(q, a, 70)
        for k in range(fan): grow(q, a + (k - (fan - 1) / 2) * r.uniform(.55, .8) + r.uniform(-.12, .12), L * r.uniform(.8, 1.05), d - 1)
    grow(np.array([ext / 2, .02]), math.pi / 2 + r.uniform(-.1, .1), ext * .20, depth); return f
def plated(h, w, rng, nx=4, ny=5):  # stone-pine bark: long orange-brown and grey plates between dark cracks. u across (mirror-safe), v along the limb
    wig = fbm(h, w, 3, 2, 3, rng); wig2 = fbm(h, w, 2, 3, 3, rng); fine = fbm(h, w, 40, 24, 3, rng)
    X = (np.arange(w)[None, :] / w) * nx + .5 + .7 * (wig - .5) * np.sin(np.pi * np.arange(w)[None, :] / w); strip = np.floor(X); fx = np.abs((X % 1) - .5) * 2
    Y = (np.arange(h)[:, None] / h) * ny + (np.sin(strip * 12.9898) * 43758.5453 % 1) + .5 * (wig2 - .5); cell = np.floor(Y); fy = np.abs((Y % 1) - .5) * 2
    crack = np.maximum(smooth(.86, .99, fx), .7 * smooth(.92, .995, fy)) * (.55 + .45 * fbm(h, w, 6, 4, 2, rng)); tone = (np.sin(strip * 127.1 + cell * 311.7) * 43758.5453) % 1
    warm = np.array([.26, .145, .09]); grey = np.array([.20, .165, .14]); col = warm[None, None] * (1 - tone[..., None] * .7) + grey[None, None] * tone[..., None] * .7
    col = col * (.72 + .5 * fine)[..., None] * (.85 + .3 * tone)[..., None]; col = col * (1 - crack[..., None]) + np.array([.06, .045, .035])[None, None] * crack[..., None]
    out = np.ones((h, w, 4)); out[..., :3] = lin2srgb(np.clip(col, 0, 1)); return out
A = Atlas(512); gt = hexc('#565f3c'); tiles = []
for k, (seed, depth, fan, sp) in enumerate(((5, 1, 3, 2.5), (14, 2, 2, 2.6), (23, 1, 5, 2.3))):
    t = render_tile(tuft(seed, depth=depth, fan=fan, spread=sp), (.4, .4), (256, 256), 'pin%d' % k, gain_to=gt, thick=2.2); tiles.append(t); A.put('t%d' % k, t, (0, 256, 0)[k], (256, 256, 0)[k])
A.put('dense', dense(tiles, 256, 128, rng, n=90, back=(.03, .04, .018), dark=.6, scale=(.5, .9)), 256, 0)
A.put('bark', plated(256, 128, rng), 384, 0)
A.save(OUT + 'atlas_pine.png')
def pine(key, H, R, zf, rings, ncards, size, seed, notes, r0, lean, nprim, hero):
    reset(); rng = np.random.default_rng(seed); G = Geo(); BK = A.rect('bark'); DR = A.rect('dense'); TT = [A.rect('t0'), A.rect('t1'), A.rect('t2')]
    la = rng.uniform(0, 6.28); ld = np.array([math.cos(la), math.sin(la), 0.]); lp = np.array([-ld[1], ld[0], 0.])
    def axis(z): t = min(max(z, 0.) / zf, 1.3); return ld * lean * t ** 1.5 + lp * lean * .22 * math.sin(math.pi * t) + up * z
    # ---- the trunk: a flare with four root buttresses, an uneven section, a lean with a slight S; it thins into the leader
    sides = 16 if hero else 8; zs = zf * np.array([-.03, 0, .02, .05, .10, .20, .36, .55, .75, .92, 1.06]) if hero else zf * np.array([-.03, 0, .06, .2, .5, .8, 1.05]); th0 = rng.uniform(0, 6.28); P = []; N = []; C = []; UV = []; F = []; u0, v0, u1, v1 = BK
    def rad(z): return r0 * (1 + .55 * math.exp(-max(z, 0) / (.7 * r0)) + .14 * math.exp(-max(z, 0) / (3.5 * r0))) * (1 - .30 * max(z, 0) / zf)
    for i, z in enumerate(zs):
        c = axis(z)
        for j in range(sides + 1):
            th = 2 * math.pi * (j % sides) / sides; d = np.array([math.cos(th), math.sin(th), 0.]); lob = (.5 + .5 * math.cos(4 * (th - th0))) ** 2
            r = rad(z) * (1 + .34 * lob * math.exp(-max(z, 0) / (.9 * r0)) + .07 * noise.noise(Vector((math.cos(th) * 1.3, math.sin(th) * 1.3, z * .5 + seed))))
            P.append(c + d * r); N.append(d + up * .25 * math.exp(-max(z, 0) / r0)); uu = 1 - abs(2 * j / sides - 1); vv = z / (5.5 * r0); vv = 1 - abs((vv % 2) - 1); UV.append((u0 + (u1 - u0) * uu, v0 + (v1 - v0) * vv))
            C.append(np.array([.98, .94, .9]) * (.72 + .28 * smooth(0, .5 * r0, z)) * (1 - .22 * smooth(zf * .7, zf, z)))
    for i in range(len(zs) - 1):
        for j in range(sides): p = i * (sides + 1) + j; F += [(p, p + 1, p + sides + 2), (p, p + sides + 2, p + sides + 1)]
    G.add(P, nrm(np.array(N)), C, UV, F, 'trunk')
    # ---- the plates: (ring radius, count, plate radius, drop from the top), all as shares of R / metres
    plates = []
    for ri, (rho, cnt, rf, drop, skip) in enumerate(rings):
        a0 = rng.uniform(0, 6.28)
        for k in range(cnt):
            if k in skip: continue
            a = a0 + 2 * math.pi * k / cnt + rng.uniform(-.12, .12); rr = R * rho * rng.uniform(.93, 1.07); rx = R * rf * rng.uniform(.8, 1.2); ry = rx * (rng.uniform(.95, 1.25) if rho > 0 else 1.); th = (rx + ry) / 2.65
            zt = H - drop - rng.uniform(0, .45) * (1 if ri else 0) * H / 15; c = axis(zf) * np.array([1, 1, 0]) + np.array([math.cos(a) * rr, math.sin(a) * rr, zt - th * .62])
            plates.append(dict(c=c, a=a, r=np.array([rx, ry, th * .62]), rb=th * .38, ring=ri, ex=np.array([math.cos(a), math.sin(a), 0.]), ey=np.array([-math.sin(a), math.cos(a), 0.])))
    def onplate(p, u, k=1.):  # a unit direction u (in the plate's own axes) -> a point on its lens: domed above, flatter below
        return p['c'] + (p['ex'] * u[0] * p['r'][0] + p['ey'] * u[1] * p['r'][1]) * k + up * u[2] * (p['r'][2] if u[2] > 0 else p['rb']) * k
    # ---- limbs: the trunk forks into nprim limbs and a leader; each forks again under its plates; each plate is fed by its own branch and three twigs
    def limb(p0, d0, p1, d1, ra, rb, sides, n, kind='limb', wig=.05):
        L = np.linalg.norm(p1 - p0); ts = np.linspace(0, 1, n); b1 = p0 + nrm(d0) * L * .38; b2 = p1 - nrm(d1) * L * .30
        Pm = np.array([(1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * b1 + 3 * (1 - t) * t * t * b2 + t ** 3 * p1 for t in ts]); side = nrm(np.cross(p1 - p0, up) + 1e-6); Pm += side[None] * (wig * L * np.sin(ts * 6.3 + rng.uniform(0, 6)) * ts * (1 - ts) * 4)[:, None]
        G.tube(Pm, ra + (rb - ra) * ts ** .8, sides, BK, (.80, .76, .72), vlen=max(.7, ra * 7), cap=False, kind=kind); return nrm(Pm[-1] - Pm[-2])
    for p in plates: p['att'] = p['c'] - up * p['rb'] * .55
    pa = [rng.uniform(0, 6.28) + 2 * math.pi * k / nprim + rng.uniform(-.2, .2) for k in range(nprim)]; groups = {k: [] for k in range(nprim)}; lead = []
    for p in plates:
        if p['ring'] == 0: lead.append(p); continue
        k = min(range(nprim), key=lambda k: abs((p['a'] - pa[k] + math.pi) % (2 * math.pi) - math.pi)); groups[k].append(p)
    for k in range(nprim):
        g = groups[k]
        if not g: continue
        cen = np.mean([p['att'] for p in g], 0); base = axis(zf * (1 - .07 * k)); out = (cen - base) * np.array([1, 1, 0]); fork = base + out * .52 + up * ((min(p['att'][2] for p in g) - base[2]) * .58)
        d1 = limb(base - up * .3 * r0, up + nrm(out) * .45, fork, nrm(out) * .55 + up, r0 * .62, r0 * .34, 8 if hero else 5, 8 if hero else 5)
        for p in sorted(g, key=lambda p: -p['ring']):
            e = nrm((p['att'] - fork) * np.array([1, 1, 0]) + 1e-6); p['din'] = limb(fork - d1 * .15, d1 + e * .35, p['att'], e * .8 + up * .7, r0 * (.25 if p['ring'] == 2 else .21), max(.05, r0 * .11), 6 if hero else 4, 6 if hero else 4, kind='branch')
    top = axis(zf * 1.06)
    for p in lead: p['din'] = limb(top - up * .2, up, p['att'], up, r0 * .52, r0 * .16, 7 if hero else 5, 5, kind='branch', wig=.03)
    if hero:
        for p in plates:
            f0 = rng.uniform(0, 6.28)
            for k in range(3):
                q = onplate(p, np.array([.58 * math.cos(f0 + k * 2.1), .58 * math.sin(f0 + k * 2.1), -.55])); s0 = p['att'] - p['din'] * .7
                G.tube(np.array([s0, (s0 + q) / 2 - up * .08, q]), [.05, .04, .03], 4, BK, (.74, .70, .66), vlen=.7, cap=False, kind='twig')
    # ---- each plate: a small dark lens inside, under a skin of many small needle tufts standing out of it like brushes
    V0, F0 = lump(np.zeros(3), np.ones(3), rng, sub=1, amp=.20, freq=1.7); V0 = np.asarray(V0)
    for p in plates:
        V = np.array([onplate(p, v, .76) for v in V0]); cz = p['c'][2]
        G.hull(V, F0, DR, lambda Pp, cz=cz, p=p: np.repeat((.50 + .42 * smooth(-.5, .6, (Pp[:, 2] - cz) / p['r'][2]))[:, None], 3, 1), tile_m=1.6, kind='lens')
    Cc = np.array([p['c'] for p in plates]); Rx = np.array([[p['r'][0], p['r'][1]] for p in plates]); EX = np.array([p['ex'] for p in plates]); EY = np.array([p['ey'] for p in plates])
    def local(q): d = q[None] - Cc; return np.stack([(d * EX).sum(1) / Rx[:, 0], (d * EY).sum(1) / Rx[:, 1], d[:, 2]], 1)
    area = np.array([p['r'][0] * p['r'][1] for p in plates]); pick = area / area.sum(); n = 0; tries = 0
    while n < ncards and tries < ncards * 30:
        tries += 1; i = rng.choice(len(plates), p=pick); p = plates[i]; uz = rng.uniform(-.55, 1.) ** 1 if rng.random() < .82 else rng.uniform(-1, -.3); hz = math.sqrt(max(1 - uz * uz, 0.)); f = rng.uniform(0, 6.28)
        u = np.array([hz * math.cos(f), hz * math.sin(f), uz]); q = onplate(p, u, rng.uniform(.84, 1.0)); l = local(q); hid = (l[:, 0] ** 2 + l[:, 1] ** 2 < .55) & (np.abs(l[:, 2]) < .35); hid[i] = False
        if hid.any(): continue
        o = nrm(p['ex'] * u[0] + p['ey'] * u[1] + 1e-6); nn = nrm(o * hz + up * uz); under = uz < -.15
        X = nrm(o * rng.uniform(.3, 1.) + up * (rng.uniform(-.6, .0) if under else rng.uniform(.15, 1.1) * (.4 + uz)) + rng.normal(0, .3, 3)); Y = nrm(np.cross(X, rng.normal(0, 1, 3)))
        over = ((l[:, 0] ** 2 + l[:, 1] ** 2 < .8) & (l[:, 2] > .5)); over[i] = False; sz = rng.uniform(*size) * (.8 if under else 1.)
        b = (.58 + .42 * smooth(-.4, .45, uz)) * (.76 if over.any() else 1.) * rng.uniform(.9, 1.); hue = np.array([rng.uniform(.93, 1.05), 1., rng.uniform(.88, 1.04)])
        G.card(q, X, Y, sz, sz, TT[rng.integers(3)], np.clip(hue * b, 0, 1), nb=nrm(o * hz + up * (uz + .30)), flip=rng.random() < .5, pivot=.38); n += 1
    return finish(key, G, OUT + 'atlas_pine.png', dict(notes, species='stone pine / umbrella pine (Pinus pinea)', front='any side; turn it for variety', origin='centre of the trunk at ground level', plates=len(plates), trunk_m=round(2 * rad(.5), 2),
                  clear_under_crown_m=round(float(min(p['c'][2] - p['rb'] for p in plates)), 2), crown_width_m=round(float(2 * max(np.linalg.norm((p['c'] - axis(zf))[:2]) + max(p['r'][:2]) for p in plates)), 1), atlas_shared_with='the other pines'), rough=.8, tex_px=512, res=(480, 600))
pine('pine_hero', 15.0, 6.0, 6.6, [(0, 1, .29, 0., ()), (.42, 5, .24, .60, ()), (.78, 8, .26, 1.6, (5,))], 3350, (.40, .60), 41,
     {'budget_class': 'hero tree (<= 12000 triangles)', 'layout': 'exported as the element `cedar`; the director moves it to about page (22, 0, -21); built 15 m, scale 0.93 to 1.07 for 14 to 16 m'}, .40, 1.0, 4, True)
SM = {'budget_class': 'repeated tree, far (about 1750 triangles)', 'layout': 'pines_top: on the top of the wooded bank, 20 m and further; scale 0.85 to 1.15'}
pine('pine_small_a', 7.5, 3.3, 3.5, [(0, 1, .34, 0., ()), (.64, 5, .33, .85, ())], 450, (.46, .70), 42, SM, .17, .55, 3, False)
pine('pine_small_b', 6.8, 3.1, 2.9, [(0, 1, .30, 0., ()), (.60, 6, .30, .80, (2,))], 450, (.46, .70), 47, SM, .16, .7, 3, False)
