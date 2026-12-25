# build_r3.py (round 3, the user's calls): vine_corner (green on the fence and posts at the far right corner, shrubs at its foot), garden_left (the terraced
# garden on land's three shelves: clipped hedge lines, ground cover, the slope's cover, the holm-oak canopy on the crest; built in place), olive (silver-green, shelf 1).
# vine_corner and garden_left are built where they stand (page metres; Blender = (x, -z, y)). Same leaf picture and shading as the hedge.
import sys, os, math, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
import plantlib, broadleaf
from mathutils import noise
plantlib.VFLOOR = .16   # the page's leaf shader now keeps its own floor (0.35): the file may go darker, which is what gives depth
H0 = os.path.dirname(os.path.abspath(__file__)); up = np.array([0, 0, 1.]); TINT = np.array([1., .97, .88])
def nz(x, y=0., z=0.): return noise.noise(Vector((float(x), float(y), float(z))))
def B(P): P = np.asarray(P, float); return np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)
def sheet(G, V, F, N, Cv, rect, tile_m, kind):  # V, N in page metres; Cv one brightness a vertex
    Vb = B(V); Nb = nrm(B(N)); F = np.array(F, np.int64); fn = np.cross(Vb[F[:, 1]] - Vb[F[:, 0]], Vb[F[:, 2]] - Vb[F[:, 0]]); flip = (fn * Nb[F].mean(1)).sum(1) < 0; F[flip] = F[flip][:, ::-1]
    G.hull(Vb, F, rect, lambda P: np.clip(Cv[F.reshape(-1)], 0, 1)[:, None] * TINT[None], tile_m=tile_m, kind=kind, N=Nb)
def grid(ni, nj, keep=None):
    F = []
    for i in range(ni - 1):
        for j in range(nj - 1):
            if keep is None or keep[i, j]: a = i * nj + j; F += [(a, a + nj, a + nj + 1), (a, a + nj + 1, a + 1)]
    return F
def pcard(G, p, X, Y, sz, rect, col, nb, rng, kind='card'): G.card(B(p), B(X), B(Y), sz, sz, rect, np.clip(TINT * col, 0, 1), nb=nrm(B(nb)), flip=rng.random() < .5, pivot=.3, kind=kind)
# ------------------------------------------------------------------ vine_corner
def vines():
    # Fifth go (the coordinator's call: the earlier ones made shelves and cloud topiary along the wire). A climber grows from the ground up:
    # 1. a bushy leaf body 1.2 to 2.2 m high against the outside of the mesh, right third of the far fence and round the corner for under 3 bays, ragged top, two dips a side for the lake;
    # 2. an uneven column up each of the 3 posts nearest the corner on each fence (thick on the corner post, the others thinner and stopping short), short tufts and loose hanging trails of sprays;
    # 3. patches of leaf sprays on the mesh above the body, with holes. Nothing solid on the wire, nothing horizontal, no up-facing normals (so no pale plateau).
    reset(); A = broadleaf.get(); TW = [A.rect('tw0'), A.rect('tw1')]; DR = A.rect('dense'); rng = np.random.default_rng(97); G = Geo(); BAY = 3.0475; yup = np.array([0, 1., 0]); o = np.array([9.145, 0, -18.285]); cnt = dict(cards=0)
    FEN = ((6.6, [3.12, 2.95, 2.4], [(1.6, .7), (4.6, .6)], np.array([-1., 0, 0]), np.array([0, 0, 1.]), .58), (8.4, [3.12, 3.05, 2.6], [(4.6, .7), (7.2, .6)], np.array([0, 0, 1.]), np.array([-1., 0, 0]), .42))
    for fi, (L, tops, dips, sv, dv, dmax) in enumerate(FEN):
        seed = 3. + 6. * fi; ov = -dv
        def fr(p, X, c, sz=None, sd=None, dv=dv, ov=ov):
            sd = sd if sd is not None else (1. if rng.random() < .7 else -1.)
            Y = np.cross(X, dv) + dv * rng.uniform(-.45, .45); pcard(G, p, X, Y, sz or rng.uniform(.24, .38), TW[rng.integers(2)], float(np.clip(c * .78, .17, .47)) * rng.uniform(.88, 1.1), ov * sd + nrm(X) * .4 + yup * .25, rng, 'fringe'); cnt['cards'] += 1
        def hgt(s, L=L, dips=dips, seed=seed):
            h = 1.25 + .95 * float(np.clip(.5 + 1.3 * nz(s * .42 + seed, 2.2), 0, 1)) + .16 * nz(s * 2.1, seed) + .07 * nz(s * 6., seed + 4.) + .25 * (1 - float(smooth(0., 2.5, abs(s))))
            for d0, wd in dips: h -= (h - .38) * (1 - float(smooth(wd * .45, wd, abs(s - d0))))
            return max(.12, h * float(smooth(-.55, .3, s)) * (1 - float(smooth(L - 1.5, L, s))))
        ss = np.arange(-.5, L + .01, .16); V = []; N = []; C = []
        for s in ss:
            h = hgt(s); wb = dmax * (.62 + .38 * float(np.clip(.5 + nz(s * .8 + seed, 9.), 0, 1))) * min(1., .35 + h / 1.6); wt = .11 + .05 * nz(s * 1.7, seed + 2.)
            prof = ((.025, -.04, .30, -ov), (.025, h * .5, .38, -ov + yup * .15), (.03, h * .88, .46, -ov + yup * .3), (wt * .5 + .03, h, .55, yup * .5 + ov * .15), (wt + (wb - wt) * .25, h * .86, .48, ov + yup * .4), (wt + (wb - wt) * .6, h * .55, .40, ov + yup * .2), (wb, h * .22, .32, ov), (wb * .92, -.04, .26, ov - yup * .1))
            for pi, (e, y, c, n) in enumerate(prof):
                bn = nz(s * 2.3 + seed, y * 2.3, pi * .4); e2 = e * (1 + .25 * bn) if pi > 3 else e
                V.append(o + s * sv + y * yup + e2 * ov); N.append(n); C.append(float(np.clip((c + .14 * bn) * .80, .17, .48)))
            if h > .3:
                if rng.random() < .85: fr(o + s * sv + (h - .10) * yup + ov * wt * .5, yup * rng.uniform(.25, .9) + sv * rng.normal(0, .8), .50, sz=rng.uniform(.22, .34))
                if rng.random() < .55: yy = rng.uniform(.15, .9) * h; fr(o + s * sv + yy * yup - ov * .02, yup * rng.uniform(.2, 1.) + sv * rng.normal(0, .6), .32 + .16 * yy / h, sd=-1.)
                if rng.random() < .5: yy = rng.uniform(.3, .9) * h; fr(o + s * sv + yy * yup + ov * (wt + (wb - wt) * (1 - yy / h) + .03), yup * rng.uniform(.2, 1.) + sv * rng.normal(0, .6), .34 + .16 * yy / h, sd=1.)
        sheet(G, np.array(V), grid(len(ss), 8), np.array(N), np.array(C), DR, 1.5, 'body')
        for k, top in enumerate(tops):
            ak = (1., .7, .45)[k]; sp = k * BAY; ks = seed + k * 7.3; ys = list(np.arange(-.05, top - .05, .19)) + [top]; nt = 11; V = []; N = []; C = []
            for y in ys:
                f = y / top; tip = 1 - .93 * float(smooth(.84, 1., f))
                ws = ((.17 + .15 * ak) * (1 - .25 * f) * (1 + .35 * nz(y * 1.7, ks)) + .22 * ak * (1 - float(smooth(0., 1.3, y)))) * tip; rd = (.09 + .07 * ak) * (1 + .3 * nz(y * 2.3, ks + 3.)) * tip; cs = sp + .07 * nz(y * .9, ks + 7.)
                for q in range(nt):
                    th = 2 * math.pi * q / (nt - 1); bn = nz(math.cos(th) * 1.4 + ks, y * 2.6, math.sin(th) * 1.4); bump = 1 + .24 * bn
                    V.append(o + (cs + math.cos(th) * ws * bump) * sv + y * yup + (math.sin(th) * rd * bump) * dv); N.append(math.cos(th) * sv * .5 + math.sin(th) * dv + yup * .25)
                    C.append(float(np.clip((.24 + .26 * bn + .08 * f) * (.75 + .25 * float(smooth(0., .7, y))), .17, .48)))
                if .3 < y < top - .2:
                    for sd in (-1., 1.):
                        if rng.random() < .7: fr(o + (cs + sd * ws * .9) * sv + y * yup + dv * rng.uniform(-1, 1) * rd * .6, sd * sv * .8 + yup * rng.uniform(.3, 1.) + sv * rng.normal(0, .3), .32 + .14 * f)
            sheet(G, np.array(V), grid(len(ys), nt), np.array(N), np.array(C), DR, 1.4, 'column')
            if top > 2.7:   # short tufts beside the post's top and loose trails hanging back down: sprays only
                for sd in ((1.,) if k == 0 else (-1., 1.)):
                    for t in range(rng.integers(3, 6)): fr(o + (sp + sd * rng.uniform(.12, .40)) * sv + (top - rng.uniform(.02, .28)) * yup, sd * sv * rng.uniform(.3, 1.) + yup * rng.uniform(-.5, .8), .40)
                    for t in range(rng.integers(1, 3)):
                        s0 = sp + sd * rng.uniform(.16, .45); y0 = top - rng.uniform(.05, .3); ln = rng.uniform(.6, 1.4) * (.6 + .4 * ak); ph = rng.uniform(0, 6.28); d = 0.
                        while d < ln: fr(o + (s0 + .07 * math.sin(ph + d * 4.)) * sv + (y0 - d) * yup + ov * rng.uniform(-.03, .05), -yup + sv * rng.normal(0, .35), .36 - .08 * d / ln, sz=rng.uniform(.20, .30) * (1 - .35 * d / ln)); d += rng.uniform(.11, .17)
            for q in range(int(round(8 * ak))):   # patches of sprays on the mesh above the body, holes between them; none above 2.3 m
                cs = sp + rng.choice([-1., 1.]) * rng.uniform(.3, 1.35)
                if cs < .1 or cs > L - .6: continue
                cy = min(hgt(cs) + rng.uniform(-.05, .95), 2.1)
                for t in range(rng.integers(9, 16)):
                    ang = rng.uniform(0, 6.28); fr(o + (cs + rng.normal(0, .33)) * sv + min(cy + rng.normal(0, .2), 2.3) * yup + ov * rng.uniform(-.02, .05), math.cos(ang) * sv + (math.sin(ang) * .6 + .5) * yup, .30 + .10 * rng.random())
    finish('vine_corner', G, broadleaf.PNG, dict(species='climber on a fence, grown from the ground up (star jasmine / ivy look): a bushy body at the foot, columns up the posts, loose trails', budget_class='one of a kind, built in place', front='both sides',
                  origin='page origin: built where it stands, far right corner of the fence at (9.145, 0, -18.285); 6.6 m along the far fence, 8.4 m along the right fence', sprays=cnt['cards'], atlas_shared_with='hedge'), rough=.8, res=(960, 540), person=False)
# ------------------------------------------------------------------ garden_left
def garden():
    reset(); A = broadleaf.get(); TW = [A.rect('tw0'), A.rect('tw1')]; DR = A.rect('dense'); rng = np.random.default_rng(93); G = Geo(); AN = json.load(open(H0 + '/../land/bank_anchors.json')); I0, I1, SUB = 4, 27, 4
    def line(pts):
        P = np.array(pts[I0:I1], float); out = [a + (b - a) * q / SUB for a, b in zip(P[:-1], P[1:]) for q in range(SUB)] + [P[-1]]; return np.array(out)
    def uvec(L): T = np.gradient(L[:, [0, 2]], axis=0); U = np.stack([np.abs(T[:, 1]), np.zeros(len(T)), -T[:, 0] * np.sign(T[:, 1] + 1e-9)], 1); return nrm(U)   # across the line, toward the court (+x)
    yv = np.array([0, 1., 0]); S3 = None
    for si, sh in enumerate(AN['shelves']):
        L = line(sh['centre_line']); U = uvec(L); w = sh['width_m']; n = len(L); Hh = np.array([(.95, 1.10, 1.0)[si] + .05 * nz(p[2] * .3, si * 5.) for p in L]); Cc = L + U * (w / 2 - .5)
        prof = [(.43, None, -.9, .22, (1, 0)), (.41, .45, 0, .30, (1, .1)), (.36, 1., -.15, .46, (.8, .6)), (.22, 1., 0, .82, (.2, 1)), (-.22, 1., 0, .82, (-.2, 1)), (-.36, 1., -.15, .42, (-.8, .6)), (-.41, .45, 0, .28, (-1, .1)), (-.43, None, -.25, .22, (-1, 0))]
        V = []; N = []; C = []
        for i in range(n):
            for (uu, hf, dy, cc, nn) in prof: V.append(Cc[i] + U[i] * uu + yv * ((Hh[i] * hf if hf is not None else 0.) + dy)); N.append(U[i] * nn[0] + yv * nn[1]); C.append(cc * (.9 + .2 * nz(L[i, 2] * .5, uu * 3, si)))
        sheet(G, np.array(V), grid(n, len(prof)), np.array(N), np.array(C), DR, 1.6, 'hedge')
        back = -(w - .5) - .15; us = np.linspace(-.43, back, 5); V = []; N = []; C = []   # dark low ground cover on the shelf, from the hedge back to the next wall
        for i in range(n):
            for q, uu in enumerate(us):
                p = Cc[i] + U[i] * uu; hgt = .10 if q == 0 else (.22 + .42 * max(0., .5 + nz(p[0] * .9, p[2] * .9, 3.)) + (.25 if q == 4 else 0.)); V.append(p + yv * hgt); N.append(yv + U[i] * .25); C.append(.20 + .50 * smooth(.2, .75, hgt))
        sheet(G, np.array(V), grid(n, 5), np.array(N), np.array(C), DR, 1.6, 'cover')
        if si == 2: S3 = L - U * (w / 2 + .1) + yv * .1
    rows = [S3, line(AN['slope']['lower_third']), line(AN['slope']['upper_third']), line(AN['crest'])]; R = []
    for a, b in zip(rows[:-1], rows[1:]): R += [a + (b - a) * q / 3 for q in range(3)]
    R.append(rows[-1]); R.append(rows[-1] - uvec(rows[-1]) * 1.6 + yv * 1.3); R = np.array(R); nr, n = R.shape[:2]; V = []; N = []; C = []   # the slope: dark low cover, no bare ground
    for i in range(n):
        for r in range(nr):
            p = R[r, i]; b = max(0., .5 + nz(p[0] * .45, p[2] * .45, 6.) + .4 * nz(p[0] * 1.3, p[2] * 1.3, 2.)); V.append(p + yv * (.45 + .7 * b)); N.append(np.array([.55, .83, 0.]) + np.array([nz(p[0], p[2], 1.), 0, nz(p[0], p[2], 4.)]) * .35); C.append(.18 + .50 * smooth(.15, .95, b))
    sheet(G, np.array(V), grid(n, nr), np.array(N), np.array(C), DR, 2.0, 'slope')
    Cr = line(AN['crest']); U = uvec(Cr); n = len(Cr); TH = np.radians(np.linspace(-38, 196, 13)); V = []; N = []; C = []; nodes = []   # the holm-oak canopy along the crest: one dark mass with an irregular top
    for i in range(n):
        z = Cr[i, 2]; ry = 4.6 + 2.4 * nz(z * .11, 3.) + 1.0 * nz(z * .37, 8.); rx = 4.2 + .8 * nz(z * .2, 5.); c0 = Cr[i] - U[i] * 2.6 - yv * .6
        for th in TH:
            big = nz(th * 1.25 + 11, z * .21, 1.); k = 1 + .26 * big + .11 * nz(th * 3.6, z * .7, 4.); d = U[i] * math.cos(th) * rx + yv * math.sin(th) * ry; p = c0 + d * k
            nn = nrm(U[i] * math.cos(th) / rx + yv * math.sin(th) / ry); cc = (.20 + .58 * smooth(.05, .9, math.sin(th))) * (1 - .45 * float(np.clip(-big * 2.6, 0, 1))); V.append(p); N.append(nn + yv * .2); C.append(cc); nodes.append((p, nn, cc, math.sin(th)))
    sheet(G, np.array(V), grid(n, len(TH)), np.array(N), np.array(C), DR, 3.0, 'canopy')
    for k in rng.permutation(len(nodes))[:760]:
        p, nn, cc, sn = nodes[k]
        if sn < .05: continue
        X = nn + yv * rng.uniform(.1, .9) + rng.normal(0, .35, 3); Y = np.cross(X, rng.normal(0, 1, 3)); pcard(G, p + nn * .1, X, Y, rng.uniform(.65, 1.0), TW[rng.integers(2)], cc * rng.uniform(.85, 1.12), nn + yv * .3, rng, 'fringe')
    finish('garden_left', G, OUT + 'atlas_broadleaf_dark.png', dict(species='terraced garden: clipped hedge lines (bay / holm oak), low ground cover, holm-oak canopy on the crest', budget_class='one of a kind, built in place', front='faces the court (+x)',
                  origin='page origin: built where it stands on land\'s shelves (bank_anchors.json), z %.0f to %.0f' % (AN['crest'][I1 - 1][2], AN['crest'][I0][2]), atlas_shared_with='hedge'), rough=.85, res=(960, 540), person=False)
# ------------------------------------------------------------------ olive
def olive_atlas():
    rng = np.random.default_rng(17); A = Atlas(512); gt = hexc('#606b52'); tiles = []
    def sprig(seed, ext=.4):
        r = np.random.default_rng(seed); f = Flat()
        for k in range(3):
            a0 = math.pi / 2 + (k - 1) * r.uniform(.45, .7); ts = np.linspace(0, 1, 12); Ls = ext * r.uniform(.62, .8); P = np.stack([ext / 2 + Ls * ts * math.cos(a0) + .02 * np.sin(ts * 6 + k), .02 + Ls * ts * math.sin(a0)], 1); f.stem(P, .006, .003, (.16, .14, .10))
            for i in range(26):
                s = (i // 2 + r.uniform(.2, .8)) / 13; j = min(10, int(s * 11)); p = P[j] + (P[j + 1] - P[j]) * (s * 11 - j); sd = 1 if i % 2 else -1; silver = r.random() < .32
                f.leaf(p, a0 + sd * r.uniform(.45, .95), r.uniform(.045, .065), r.uniform(.011, .015), (np.array([.19, .23, .18]) if silver else np.array([.075, .105, .055])) * r.uniform(.85, 1.15), z=r.uniform(0, .02), fold=.2, shape=(.9, .9), n=4, curl=r.uniform(-.1, .1), rng=r)
        return f
    for k in range(2): t = render_tile(sprig(31 + 7 * k), (.4, .4), (256, 256), 'oli%d' % k, gain_to=gt, thick=2.4); tiles.append(t); A.put('s%d' % k, t, 256 * k, 256)
    A.put('dense', dense(tiles, 256, 256, rng, n=110, back=(.03, .04, .025), dark=.55, scale=(.5, .9)), 0, 0); A.put('bark', bark(256, 256, rng, base=(.15, .135, .115), fiss=5, plates=4, contrast=1.3), 256, 0); A.save(OUT + 'atlas_olive.png'); return A
def olive(AO, key, seed, Ht):
    reset(); rng = np.random.default_rng(seed); G = Geo(); BK = AO.rect('bark'); DR = AO.rect('dense'); SP = [AO.rect('s0'), AO.rect('s1')]; lean = rng.normal(0, .10, 2)
    def tw(z): return np.array([lean[0] * z + .07 * math.sin(z * 5 + seed), lean[1] * z + .07 * math.cos(z * 4 + seed), z])
    G.tube([tw(z) for z in (-.1, 0, .15, .4, .75, 1.1)], [.31, .25, .19, .17, .16, .15], 8, BK, (.9, .88, .84), vlen=1.0, cap=False)
    def limb(p0, d0, p1, d1, ra, rb, sides):
        L = np.linalg.norm(p1 - p0); ts = np.linspace(0, 1, 5); b1 = p0 + nrm(d0) * L * .38; b2 = p1 - nrm(d1) * L * .3; Pm = np.array([(1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * b1 + 3 * (1 - t) * t * t * b2 + t ** 3 * p1 for t in ts]); G.tube(Pm, ra + (rb - ra) * ts, sides, BK, (.78, .76, .72), vlen=.8, cap=False, kind='limb')
    cl = []; fork = tw(1.05)
    for k in range(3):
        a = k * 2.1 + rng.uniform(-.3, .3); d = np.array([math.cos(a), math.sin(a), 0.]); mid = fork + d * rng.uniform(.35, .6) + up * rng.uniform(.6, .9); limb(fork, up + d * .8, mid, d * .6 + up, .115, .07, 6)
        for q in range(3):
            a2 = a + (q - 1) * rng.uniform(.7, 1.0); d2 = np.array([math.cos(a2), math.sin(a2), 0.]); r = rng.uniform(.75, 1.05); c = mid + d2 * rng.uniform(.4, .8) + up * rng.uniform(.4, 1.3); limb(mid, d * .5 + up, c - up * r * .3, d2 * .4 + up, .06, .032, 4); cl.append((c, np.array([r, r * rng.uniform(.85, 1.1), r * .72])))
    cl.append((fork + up * 1.9, np.array([1.05, 1.0, .8])))
    Cc = np.array([c for c, r in cl]); Rr = np.array([r for c, r in cl])
    for c, r in cl:
        V, F = lump(c, r * .6, rng, sub=1, amp=.2, freq=1.8); G.hull(V, F, DR, lambda P, c=c, r=r: np.repeat((.15 + .25 * smooth(-.6, .7, (P[:, 2] - c[2]) / (r[2] * .6)))[:, None], 3, 1), tile_m=1.2, kind='core')
        for _ in range(62):
            uz = rng.uniform(-.55, 1.); hz = math.sqrt(1 - uz * uz); f = rng.uniform(0, 6.28); u = np.array([hz * math.cos(f), hz * math.sin(f), uz]); q = c + r * u * rng.uniform(.8, 1.); dd = ((q[None] - Cc) / (Rr * .8)); ins = (dd ** 2).sum(1) < 1
            if ins.sum() > 1: continue
            over = ((((q[None] - Cc)[:, :2] / Rr[:, :2]) ** 2).sum(1) < .8) & (Cc[:, 2] > q[2] + .5); o = nrm(np.array([u[0], u[1], 0.]) + 1e-6)
            X = nrm(o * rng.uniform(.3, 1.) + up * (rng.uniform(-.5, .1) if uz < -.15 else rng.uniform(.15, 1.1) * (.4 + uz)) + rng.normal(0, .3, 3)); Y = nrm(np.cross(X, rng.normal(0, 1, 3))); sz = rng.uniform(.34, .50)
            b = (.20 + .42 * smooth(-.4, .5, uz)) * (.68 if over.any() else 1.) * rng.uniform(.9, 1.); G.card(q, X, Y, sz, sz, SP[rng.integers(2)], np.full(3, b), nb=nrm(u + up * .3), flip=rng.random() < .5, pivot=.38)
    finish(key, G, OUT + 'atlas_olive.png', dict(species='olive (Olea europaea)', budget_class='repeated small tree', front='any side; turn and scale 0.85 to 1.15', origin='centre of the trunk at ground level', layout='a few on the lowest shelf of the left garden'), rough=.75, tex_px=512, res=(480, 600))
what = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['vines', 'garden', 'olive']
if 'vines' in what: vines()
if 'garden' in what: garden()
if 'olive' in what: AO = olive_atlas(); olive(AO, 'olive', 51, 4.6); olive(AO, 'olive_b', 57, 4.0)
