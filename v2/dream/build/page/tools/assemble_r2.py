#!/usr/bin/env python3
# Tennix · dream world · round 2 · the builders' round-2 files -> v2/dream/r2/ + v2/dream/manifest.json.        python3 assemble_r2.py
# Reads (never writes) dream/land, dream/plants, dream/hard, dream/layout. Places: layout/layout_r2.json, layout/pine_r2.json, land/bank_anchors.json.
# The wooded hillside is planted here (plants' plan was for the old bank): rows of bank masses on the three shelves and the slope, pines on the crest.
import sys, os, json, shutil, math, hashlib, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from dpk import Dpk
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; OUT = V + 'r2/'; R2 = D + 'rounds/r2/'
os.makedirs(OUT, exist_ok=True); os.makedirs(R2, exist_ok=True); LOG = []; log = lambda *a: (LOG.append(' '.join(str(x) for x in a)), print(*a)); R = lambda v: round(float(v), 3)
L = {e['id']: e for e in json.load(open(D + 'layout/layout_r2.json'))['elements']}; PINE = json.load(open(D + 'layout/pine_r2.json')); BA = json.load(open(D + 'land/bank_anchors.json'))
md5 = lambda p: hashlib.md5(open(p, 'rb').read()).hexdigest(); shared = {}
def bring(src_dir, f, as_name=None, alias=None):
    """One .dpk into r2/: its pictures under a name every asset shares (same bytes = one file)."""
    d = Dpk(src_dir + f); name = d.head['name']
    for m in d.head['mats']:
        for k in ('map', 'normalMap'):
            t = m.get(k)
            if not t: continue
            if alias and t in alias: m[k] = alias[t]; continue
            short = t[len(name) + 1:] if t.startswith(name + '_') else t; h = md5(src_dir + t)
            if shared.get(short, h) != h: short = t
            if short not in shared: shared[short] = h; shutil.copyfile(src_dir + t, OUT + short)
            m[k] = short
    o = as_name or f; d.save(OUT + o); log('dpk', o.ljust(22), str(os.path.getsize(OUT + o)).rjust(7), 'bytes', str(sum(q['tris'] for q in d.head['meshes'])).rjust(6), 'tris'); return d
A = []
def put(id, file, **k): a = dict(id=id, file='r2/' + file, **k); A.append(a); return a

# ---------- land (built where it stands; faces fixed at source this round)
LAND = D + 'land/out/'; land = {}; RL = json.load(open(D + 'land/recipe_land.json'))
for a in RL['assets']:
    d = land[a['id']] = bring(LAND, a['file'])
    for j, q in enumerate(d.head['meshes']):
        P = d.pos(j); I = d.A[j]['i'].reshape(-1, 3); n = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); ar = np.linalg.norm(n, axis=1); dn = float(ar[n[:, 1] < -1e-6 * ar.max()].sum() / max(ar.sum(), 1e-9))
        if dn > .02: log('   CHECK', a['id'], 'mesh', j, '%.0f%% of its area faces down' % (100 * dn))
    if a['kind'] == 'water': put(a['id'], a['file'], phase=0, far=True, fog=False)
    else: put(a['id'], a['file'], phase=0, cast=False, receive=a['kind'] == 'std')
shutil.copyfile(D + 'land/far/backdrop.webp', OUT + 'backdrop.webp'); B = json.load(open(D + 'land/far/backdrop.json'))
def tri_height(ids):
    T = []
    for i in ids:
        d = land[i]
        for j in range(len(d.A)): P = d.pos(j); T.append(P[d.A[j]['i'].reshape(-1, 3)])
    T = np.concatenate(T); a, b, c = T[:, 0], T[:, 1], T[:, 2]
    def h(x, z):
        d0 = (b[:, 2] - c[:, 2]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 2] - c[:, 2]); ok = np.abs(d0) > 1e-9; d1 = np.where(ok, d0, 1)
        u = ((b[:, 2] - c[:, 2]) * (x - c[:, 0]) + (c[:, 0] - b[:, 0]) * (z - c[:, 2])) / d1; v = ((c[:, 2] - a[:, 2]) * (x - c[:, 0]) + (a[:, 0] - c[:, 0]) * (z - c[:, 2])) / d1; w = 1 - u - v
        m = ok & (u >= -1e-6) & (v >= -1e-6) & (w >= -1e-6); return float((u * a[:, 1] + v * b[:, 1] + w * c[:, 1])[m].max()) if m.any() else None
    return h
hill = tri_height(['hillside', 'upper_land']); wall = tri_height(['wall_left'])

# ---------- fence, paths, pots, the lake lawn's furniture (hard, round 2)
HARD = D + 'hard/out/r2/'; RH = json.load(open(HARD + 'recipe_hard.json'))
for a in RH['assets']:
    src, f = (D + 'hard/out/dpk/', 'bench_stone.dpk') if a['file'].startswith('../') else (HARD, a['file'])
    bring(src, f, alias={'hard_wall_atlas_color.webp': 'wall_atlas_color.webp', 'hard_wall_atlas_normal.webp': 'wall_atlas_normal.webp'} if 'bench' in f else None)
    k = {q: a[q] for q in ('phase', 'cast', 'receive', 'instances') if q in a}; put(a['id'], f, **k)

# ---------- plants
PL = D + 'plants/out/dpk/'; plants = {}
for f in ('hedge', 'cedar', 'cypress_pair', 'sentinel', 'cypress_far', 'bed_trees', 'bed_tree_b', 'pines_top', 'pine_small_b', 'climber_corner', 'climber_wall', 'bank_mass_a', 'bank_mass_b', 'bank_mass_c', 'bank_mass_d'): plants[f] = bring(PL, f + '.dpk')
put('hedge', 'hedge.dpk', phase=0, cast=True, instances=[[0, 0, 0, 0, 1]])
px, pz = PINE['at_page_xz']; PH = PINE['height_m']; put('cedar', 'cedar.dpk', phase=0, cast=False, items=[dict(at=[px, PINE['ground_y'], pz], h=PH, heading=PINE['heading_deg'])])   # outside the page's shadow box: its shade is the decal
it = L['cypress_pair']['items']; st = L['sentinel']['items']
put('cypress_pair', 'cypress_pair.dpk', phase=0, cast=True, items=[dict(at=it[0]['at'], h=it[0]['h'], heading=70)])
put('sentinel', 'sentinel.dpk', phase=0, cast=True, items=[dict(at=it[1]['at'], h=it[1]['h'], heading=70), dict(at=st[0]['at'], h=st[0]['h'], heading=190)])
bt = L['bed_trees']['items']; put('bed_trees', 'bed_trees.dpk', phase=0, cast=True, items=[dict(at=bt[0]['at'], h=bt[0]['h'], heading=0), dict(at=bt[2]['at'], h=bt[2]['h'], heading=230)])
put('bed_tree_b', 'bed_tree_b.dpk', phase=0, cast=True, items=[dict(at=bt[1]['at'], h=bt[1]['h'], heading=115)])
put('climber_corner', 'climber_corner.dpk', phase=0, cast=False, instances=[[q['post'][0], 0, q['post'][1], 0, 1] for q in L['fence']['climbers']])
w1 = np.array(BA['wall_tops']['wall_1']); wy = lambda z: float(np.interp(z, w1[::-1, 2], w1[::-1, 1])); wx = lambda z: float(np.interp(z, w1[::-1, 2], w1[::-1, 0]))
put('climber_wall', 'climber_wall.dpk', phase=0, cast=False, instances=[[R(wx(z) + .12), R(wy(z) + .02), z, 90, s] for z, s in ((-16.0, 1.0), (-7.9, 1.15), (2.2, 0.95), (10.3, 1.1))])

# the wooded hillside. Lines from land's anchors (x and y along z); every plant is set on the ground mesh itself and sunk
rnd = random.Random(7); line = lambda pts: (lambda z, a=np.array(pts): (float(np.interp(z, a[::-1, 2], a[::-1, 0])), float(np.interp(z, a[::-1, 2], a[::-1, 1]))))
S1, S2, S3 = (line(s['centre_line']) for s in BA['shelves']); LO, UP, CR = line(BA['slope']['lower_third']), line(BA['slope']['upper_third']), line(BA['crest'])
bank = {k: [] for k in 'abcd'}; rowlog = []
def row(name, ln, dx, kinds, scale, step, z0, z1, sink, far_step=1.5):
    z = z0 + rnd.uniform(0, step * .6); n = 0
    while z > z1:
        x, y0 = ln(z); x += dx + rnd.uniform(-.35, .35); k = rnd.choice(kinds); s = rnd.uniform(*scale) * (0.92 if k == 'c' else 1); g = hill(x, z); y = (g if g is not None else y0) - sink * s
        bank[k].append([R(x), R(y), R(z), rnd.randrange(0, 360), R(s)]); n += 1; z -= step * rnd.uniform(.8, 1.2) * (far_step if (z > 16 or z < -34) else 1)
    rowlog.append('%s %d' % (name, n))
row('shelf 1', S1, -0.15, 'aab', (0.85, 1.15), 3.4, 34, -46, 0.35)
row('shelf 2', S2, -0.1, 'bbd', (0.9, 1.15), 4.6, 33, -45, 0.5)
row('shelf 3', S3, 0.0, 'cdb', (0.95, 1.2), 5.2, 34, -44, 0.6)
row('slope low', LO, -0.3, 'cdc', (1.1, 1.35), 5.6, 33, -44, 0.8)
row('slope high', UP, -0.9, 'dcb', (1.15, 1.4), 6.2, 32, -42, 0.9)
row('crest', CR, -1.2, 'cd', (1.2, 1.45), 7.5, 30, -40, 1.0)
for k in 'abcd': put('bank_mass_' + k, 'bank_mass_%s.dpk' % k, phase=0, cast=False, instances=bank[k])
log('hillside:', ', '.join(rowlog), '| a b c d:', [len(bank[k]) for k in 'abcd'], '=', sum(len(v) for v in bank.values()), 'masses,', sum(len(bank[k]) * sum(q['tris'] for q in plants['bank_mass_' + k].head['meshes']) for k in 'abcd'), 'triangles')
pa, pb = [], []
for i, (z, dx, h) in enumerate(((-3.5, -0.6, 7.5), (-10.8, 1.2, 8.5), (-17.2, 0.8, 7.0), (5.2, -0.4, 7.5), (-24.6, 0.6, 8.5), (-31.5, 0.3, 7.0), (14.5, -0.5, 6.5))):
    x, y0 = CR(z); x += dx; g = hill(x, z); (pa, pb)[i % 2].append(dict(at=[R(x), R((g if g is not None else y0) - .3), z], h=h, heading=i * 77))
put('pines_top', 'pines_top.dpk', phase=0, cast=False, items=pa); put('pine_small_b', 'pine_small_b.dpk', phase=0, cast=False, items=pb)
sp = [dict(at=st[1]['at'], h=st[1]['h'], heading=190)]                                 # the layout's second sentinel, then the spires on the shelves
for ln, z, dx, h in ((S2, -13.4, 0.2, 7.5), (S2, -11.8, -0.5, 9.0), (S3, 3.4, 0.1, 8.5), (S2, -27.2, 0.0, 8.0), (S3, -21.6, -0.2, 9.5), (S1, -33.0, -0.3, 7.0)):
    x, y0 = ln(z); x += dx; g = hill(x, z); sp.append(dict(at=[R(x), R((g if g is not None else y0) - .15), z], h=h, heading=int(z * 31) % 360))
put('cypress_far', 'cypress_far.dpk', phase=0, cast=False, items=sp); log('pines on the crest', len(pa) + len(pb), '| cypress spires', len(sp) - 1)

# ---------- ground shade pictures: the pine's (plants), the fence's and the lake lawn furniture's (hard)
def cut(poly, k, lim, less):
    out = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        ia = (a[k] <= lim) if less else (a[k] >= lim); ib = (b[k] <= lim) if less else (b[k] >= lim)
        if ia: out.append(a)
        if ia != ib: t = (lim - a[k]) / (b[k] - a[k]); out.append([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
    return out
dj = json.load(open(D + 'plants/out/decal/pine_hero_h0.json')); shutil.copyfile(D + 'plants/out/decal/' + dj['file'], OUT + 'cedar_shade.webp'); FH = plants['cedar'].head['size'][1]; s = PH / FH; th = math.radians(PINE['heading_deg'])
el, az = math.radians(75), math.radians(30); lift = 0.62 * FH / math.tan(el); Dx, Dz = -math.sin(az) * lift, -math.cos(az) * lift; ox, oz = dj['centre_from_the_trunk_page_xz'][0] - Dx, dj['centre_from_the_trunk_page_xz'][1] - Dz
cx, cz = Dx + math.cos(th) * ox + math.sin(th) * oz, Dz - math.sin(th) * ox + math.cos(th) * oz; dc = [px + s * cx, pz + s * cz]; size = dj['size_m'] * s; half = size / 2 * (abs(math.cos(th)) + abs(math.sin(th))); clip = [list(p) for p in L['terrace']['poly']]
for k, lim, less in ((0, dc[0] - half, False), (0, dc[0] + half, True), (1, dc[1] - half, False), (1, dc[1] + half, True)): clip = cut(clip, k, lim, less)
DARK = dict(pine=0.45, fence=0.8, shelf=0.5)
decals = [dict(file='r2/cedar_shade.webp', at=[R(dc[0]), 0.012, R(dc[1])], size=R(size), heading=PINE['heading_deg'], dark=DARK['pine'], clip=[[R(x), R(z)] for x, z in clip])]
for q in RH['decals']: shutil.copyfile(HARD + q['file'], OUT + q['file']); decals.append(dict(file='r2/' + q['file'], at=q['at'], size=q['size'], heading=q['heading'], dark=DARK['fence' if 'fence' in q['file'] else 'shelf']))
log('pine shade: middle', [R(v) for v in dc], 'size', R(size), 'outline points', len(clip), '| decals', [q['file'] for q in decals])

man = dict(note='Round 2 of the dream world: land, plants and fence as the builders delivered them for round 2, put together by live/tools/assemble_r2.py. Places from dream/layout/layout_r2.json, pine_r2.json and land/bank_anchors.json.', far=30000,
           backdrop=[dict(file='r2/backdrop.webp', az=B['bearing_deg'], el=B['elev_deg'], centre=B['eye_page'], radius=2970, reflect=True)], decals=decals, assets=A)
if os.path.exists(D + 'page/out/manifest_extra_r2.json'): man.update(json.load(open(D + 'page/out/manifest_extra_r2.json')))   # settings found by measuring in the page (leaf light, water)
json.dump(man, open(V + 'manifest.json', 'w'), separators=(',', ':'))
tot = sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) + os.path.getsize(V + 'manifest.json'); copies = sum(len(a.get('instances') or a.get('items') or a.get('at') or [0]) for a in A)
log('r2/: %d files, %d bytes with the manifest; %d assets, %d copies' % (len(os.listdir(OUT)), tot, len(A), copies))
for f in sorted(os.listdir(OUT)):
    if f.endswith('.webp'): log('picture', f.ljust(28), os.path.getsize(OUT + f))
open(R2 + 'assembly.log', 'w').write('\n'.join(LOG) + '\n')
