#!/usr/bin/env python3
# Tennix · dream world · round 1 · the builders' files -> v2/dream/r1/ + v2/dream/manifest.json.   python3 assemble_r1.py
# Reads (never writes) dream/land, dream/plants, dream/hard, dream/layout. What it changes on the way in is listed in rounds/r1/assembly.log:
#   pictures shared (one copy of each atlas), the fence's top rail taken off and a wire put on the mesh's top edge, floor nuts and weld beads
#   taken off the posts, the second bay kind dropped, paths and pots as one asset each, loungers / cedar bench / umbrellas / far strip left out.
import sys, os, json, shutil, math, hashlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from dpk import Dpk, parts
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; OUT = V + 'r1/'; R1 = D + 'rounds/r1/'
os.makedirs(OUT, exist_ok=True); LOG = []; log = lambda *a: (LOG.append(' '.join(str(x) for x in a)), print(*a))
L = {e['id']: e for e in json.load(open(D + 'layout/layout.json'))['elements']}
md5 = lambda p: hashlib.md5(open(p, 'rb').read()).hexdigest(); shared = {}
def bring(src_dir, f, as_name=None, edit=None, alias=None):
    """One .dpk into r1/: its pictures under a name every asset shares (same bytes = one file)."""
    d = Dpk(src_dir + f); name = d.head['name']
    for m in d.head['mats']:
        for k in ('map', 'normalMap'):
            t = m.get(k)
            if not t: continue
            if alias and t in alias: m[k] = alias[t]; continue
            short = t[len(name) + 1:] if t.startswith(name + '_') else t; h = md5(src_dir + t)
            if shared.get(short, h) != h: short = t                                     # the same short name with other bytes: keep its own name
            if short not in shared: shared[short] = h; shutil.copyfile(src_dir + t, OUT + short)
            m[k] = short
    note = edit(d) if edit else ''; o = as_name or f; d.save(OUT + o); log('dpk', o.ljust(22), str(os.path.getsize(OUT + o)).rjust(7), 'bytes', str(sum(q['tris'] for q in d.head['meshes'])).rjust(6), 'tris', note); return d

# ---------- land (built where it stands)
LAND = D + 'land/out/'; land = {}
def land_fix(d):
    """The land's flat ground was built facing down (terrace, lower_terrace, most of slope; parts of the retaining wall): from above the page drew nothing.
    Lit meshes are turned over (faces and normals); meshes with baked light are drawn from both sides, which looks the same from either."""
    out = []
    for j, q in enumerate(d.head['meshes']):
        m = d.head['mats'][q['mat']]; P = d.pos(j); I = d.A[j]['i'].reshape(-1, 3); n = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); a = np.linalg.norm(n, axis=1) / 2; down = float(a[n[:, 1] < -1e-6 * a.max()].sum() / max(a.sum(), 1e-9))
        if m['kind'] == 'baked':
            m['twoSided'] = True; out.append('both sides (%.0f%% of its area faces down)' % (100 * down))
            if down > .1:                                                                     # built inside out: its baked light was worked out for faces looking down (black). Light them again the right way up, by the land builder's own formula
                dn = n[:, 1] < 0; nv = len(P); acc = np.zeros((nv, 3)); np.add.at(acc, I[dn].ravel(), np.repeat(-n[dn], 3, 0)); only = np.ones(nv, bool); only[I[~dn].ravel()] = False; only &= np.linalg.norm(acc, axis=1) > 0
                u = acc[only] / np.linalg.norm(acc[only], axis=1)[:, None]; el, az = math.radians(75), math.radians(30); sun = np.array([math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)])
                lit = .70 * np.clip(u @ sun, 0, 1) + .30 * (1 + u[:, 1]) / 2; c = d.A[j]['col'].reshape(nv, -1); c[only] = np.round(np.clip(lit, 0, 1) * 255)[:, None]; d.A[j]['col'] = c.ravel()
                I[dn] = I[dn][:, ::-1]; d.A[j]['i'] = I.ravel().copy(); out.append('%d vertices of down-facing faces lit again (they were %s)' % (only.sum(), 'black' if down > .99 else 'near black'))
        elif m['kind'] == 'std' and down > .99: d.A[j]['i'] = I[:, ::-1].ravel().copy(); d.A[j]['n'] = (-d.A[j]['n'].astype(np.int16)).astype(np.int8); out.append('turned over (it faced down)')
    return '; '.join(out)
for a in sorted(json.load(open(D + 'land/recipe_land.json'))['assets'], key=lambda a: a['id'] == 'terrace'): land[a['id']] = bring(LAND, a['file'], edit=land_fix)   # the terrace last: its ground picture is its own, the other three share one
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
ground = tri_height(['green_bank', 'upper_land', 'terrace', 'wall_left']); wall = tri_height(['wall_left'])

# ---------- fence, paths, furniture
HARD = D + 'hard/out/dpk/'; RH = {a['id']: a for a in json.load(open(HARD + 'recipe_hard.json'))['assets']}
def fence_cut(d):
    jp = next(j for j, q in enumerate(d.head['meshes']) if d.head['mats'][q['mat']]['kind'] == 'std'); jc = next((j for j, q in enumerate(d.head['meshes']) if d.head['mats'][q['mat']]['kind'] == 'chain'), None)
    A = d.A[jp]; P = d.pos(jp); I = A['i'].reshape(-1, 3).astype(np.int64); r = parts(P, I); keep = np.ones(len(I), bool); rails = []; low = []; n0 = len(I); cut = dict(rail=0, nuts=0, weld=0)
    for c in np.unique(r):
        m = r == c; Vv = P[I[m].ravel()]; lo, hi = Vv.min(0), Vv.max(0); ext = hi - lo; along = max(ext[0], ext[2])
        if lo[1] > 2.9 and along > 0.5 and ext[1] < 0.15: keep[m] = False; rails.append((lo, hi)); cut['rail'] += int(m.sum())
        elif ext.max() < 0.03: keep[m] = False; cut['nuts'] += int(m.sum())
        elif m.sum() == 56 and ext[1] < 0.013 and hi[1] < 0.02: keep[m] = False; cut['weld'] += int(m.sum())
        elif hi[1] < 0.1 and along > 0.5 and ext[1] < 0.03: low.append((c, lo, hi))
    nper = {k: A[k].size // (A['p'].size // 3) for k in ('p', 'n', 'u', 'col') if k in A}; add = {k: [] for k in nper}; addI = []; nv = len(P); wires = 0
    if jc is not None and low:
        Pc = d.pos(jc)
        for lo, hi in rails:                                                              # the top wire: the builder's own foot wire, lifted onto the mesh's top edge (it follows the mesh's hang)
            c, wlo, whi = max(low, key=lambda w: min(w[2][0], hi[0]) - max(w[1][0], lo[0])); T = I[r == c]; ids = np.unique(T); src = P[ids]
            top = Pc[(Pc[:, 1] > 2.9) & (Pc[:, 0] > lo[0] - .03) & (Pc[:, 0] < hi[0] + .03) & (np.abs(Pc[:, 2]) < .12)]; o = np.argsort(top[:, 0]); tx, ty = top[o, 0], top[o, 1]
            x = lo[0] + (src[:, 0] - wlo[0]) / (whi[0] - wlo[0]) * (hi[0] - lo[0]); y = src[:, 1] - (wlo[1] + whi[1]) / 2 + np.interp(x, tx, ty) - .004; Q = np.stack([x, y, src[:, 2]], 1)
            add['p'].append(d.quant(jp, Q).ravel())
            for k in ('n', 'u', 'col'):
                if k in A: add[k].append(A[k].reshape(-1, nper[k])[ids].ravel())
            addI.append(np.searchsorted(ids, T) + nv); nv += len(ids); wires += 1
    I2 = np.concatenate([I[keep]] + addI); full = {k: np.concatenate([A[k]] + add[k]).reshape(-1, nper[k]) for k in nper}; used = np.unique(I2); re = np.full(nv, -1); re[used] = np.arange(len(used))
    for k in nper: A[k] = full[k][used].ravel().astype(A[k].dtype)
    A['i'] = re[I2].ravel()
    return 'paint %d -> %d tris: rail -%d, floor nuts -%d, weld -%d, top wire +%d' % (n0, len(I2), cut['rail'], cut['nuts'], cut['weld'], sum(len(a) for a in addI))
hard = {}
for f in ('fence_bay', 'fence_span', 'fence_post', 'fence_corner', 'fence_gate', 'fence_gate_l'): hard[f] = bring(HARD, f + '.dpk', edit=fence_cut)
for f in ('path_4m', 'pot'): hard[f] = bring(HARD, f + '.dpk')
hard['bench'] = bring(HARD, 'bench_stone.dpk', alias={'hard_wall_atlas_color.webp': 'wall_atlas_color.webp', 'hard_wall_atlas_normal.webp': 'wall_atlas_normal.webp'})

# ---------- plants
PL = D + 'plants/out/dpk/'; plants = {}
for f in ('hedge', 'cedar', 'cypress_pair', 'sentinel', 'cypress_far', 'bed_trees', 'pines_top', 'pine_small_b', 'climber_post', 'climber_wall', 'woodland_far'): plants[f] = bring(PL, f + '.dpk')

# ---------- the manifest
A = []; R = lambda v: round(float(v), 3)
def put(id, file, **k): a = dict(id=id, file='r1/' + file, **k); A.append(a); return a
for i in ('terrace',): put(i, i + '.dpk', phase=0, cast=False, receive=True)
for i in ('retaining_far', 'wall_left', 'green_bank', 'upper_land', 'slope', 'lower_terrace', 'villa_roof'): put(i, i + '.dpk', phase=0, cast=False, receive=False)
put('lake', 'lake.dpk', phase=0, far=True, fog=False)
rows = lambda *ids: [r for i in ids for r in RH[i]['instances']]
put('fence_bay', 'fence_bay.dpk', phase=0, cast=True, instances=rows('fence_bay', 'fence_bay_b'))
for i in ('fence_span', 'fence_post', 'fence_corner', 'fence_gate', 'fence_gate_l'): put(i, i + '.dpk', phase=0, cast=True, instances=rows(i))
put('paths', 'path_4m.dpk', phase=0, cast=False, instances=rows('path_right', 'path_right_to_cedar', 'path_left'))
put('pots', 'pot.dpk', phase=0, cast=True, at=L['pots_right']['at'] + L['pots_left']['at'], y=0)
put('bench_left', 'bench_stone.dpk', phase=1, cast=True, instances=rows('bench_left'))
put('hedge', 'hedge.dpk', phase=0, cast=True, instances=[[0, 0, 0, 0, 1]])
c = L['cedar']['at']; put('cedar', 'cedar.dpk', phase=0, cast=False, items=[dict(at=c, h=18.5, heading=200)])      # the stone pine. Its ground shade is the decal below: it stands across the edge of the page's shadow box
it = L['cypress_pair']['items']; put('cypress_pair', 'cypress_pair.dpk', phase=0, cast=True, items=[dict(at=it[0]['at'], h=it[0]['h'], heading=70)])
st = L['sentinel']['items']; put('sentinel', 'sentinel.dpk', phase=0, cast=True, items=[dict(at=it[1]['at'], h=it[1]['h'], heading=70), dict(at=st[0]['at'], h=st[0]['h'], heading=190)])
put('cypress_far', 'cypress_far.dpk', phase=0, cast=True, items=[dict(at=st[1]['at'], h=st[1]['h'], heading=190)])
put('bed_trees', 'bed_trees.dpk', phase=0, cast=True, items=[dict(at=q['at'], h=q['h'], heading=i * 115) for i, q in enumerate(L['bed_trees']['items'])])
pa, pb = [], []
for i, q in enumerate(L['pines_top']['items']):
    a = q['at']; g = ground(a[0], a[2]); (pa, pb)[i % 2].append(dict(at=[a[0], R((g if g is not None else a[1]) - .3), a[2]], h=q['h'], heading=i * 77)); log('pine', i, 'layout y', a[1], 'ground', g)
put('pines_top', 'pines_top.dpk', phase=0, cast=False, items=pa); put('pine_small_b', 'pine_small_b.dpk', phase=0, cast=False, items=pb)
put('climber_post', 'climber_post.dpk', phase=0, cast=True, instances=[[x, 0, -18.285, 0, 1] for x in (-6.095, 0., 6.095, 9.145)])
cw = []
for z in (-16.8, -10.7, -4.6, 1.5, 10.6):
    prof = [(x, wall(x, z)) for x in np.arange(-15.0, -13.0, .05)]; prof = [(x, h) for x, h in prof if h is not None]; top = max(h for x, h in prof); xf = max(x for x, h in prof if h > top - .15); cw.append([R(xf), R(top), z, 90, 1]); log('climber_wall z', z, 'wall top', R(top), 'front x', R(xf))
put('climber_wall', 'climber_wall.dpk', phase=0, cast=False, instances=cw)
wf = []
for i, (x, z) in enumerate(((-34, -12), (-40, 6), (-31, -30))): g = ground(x, z); wf.append([x, R((g if g is not None else 10) - 1.5), z, 90 + i * 40, 1]); log('woodland', x, z, 'ground', g)
put('woodland_far', 'woodland_far.dpk', phase=1, cast=False, instances=wf)
# the stone pine's ground shade: the builder's picture is for heading 0; for another heading it is turned about the point straight under the crown's middle as the sun sees it
dj = json.load(open(D + 'plants/out/decal/pine_hero_h0.json')); shutil.copyfile(D + 'plants/out/decal/' + dj['file'], OUT + 'cedar_shade.webp'); s = 18.5 / plants['cedar'].head['size'][1]; th = math.radians(200)
el, az = math.radians(75), math.radians(30); lift = 0.62 * plants['cedar'].head['size'][1] / math.tan(el); Dx, Dz = -math.sin(az) * lift, -math.cos(az) * lift; ox, oz = dj['centre_from_the_trunk_page_xz'][0] - Dx, dj['centre_from_the_trunk_page_xz'][1] - Dz
cx, cz = Dx + math.cos(th) * ox + math.sin(th) * oz, Dz - math.sin(th) * ox + math.cos(th) * oz
def cut(poly, k, lim, keep_less):                                                     # a polygon cut by one straight side of a box
    out = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        ia = (a[k] <= lim) == keep_less; ib = (b[k] <= lim) == keep_less
        if ia: out.append(a)
        if ia != ib: t = (lim - a[k]) / (b[k] - a[k]); out.append([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
    return out
dc = [c[0] + s * cx, c[2] + s * cz]; half = dj['size_m'] * s / 2 * (abs(math.cos(th)) + abs(math.sin(th))); clip = [list(p) for p in L['terrace']['poly']]
for k, lim, less in ((0, dc[0] - half, False), (0, dc[0] + half, True), (1, dc[1] - half, False), (1, dc[1] + half, True)): clip = cut(clip, k, lim, less)
decals = [dict(file='r1/cedar_shade.webp', at=[R(dc[0]), 0.012, R(dc[1])], size=R(dj['size_m'] * s), heading=200, dark=0.62, clip=[[R(x), R(z)] for x, z in clip])]   # only on the terrace: past its edge the picture would hang over the lake
log('cedar shade: middle', [R(v) for v in dc], 'size', R(dj['size_m'] * s), 'outline points', len(clip))
man = dict(note='Round 1 of the dream world: land + plants + fence, put together by live/tools/assemble_r1.py from the builders\' files. Places from dream/layout/layout.json.', far=30000,
           backdrop=[dict(file='r1/backdrop.webp', az=B['bearing_deg'], el=B['elev_deg'], centre=B['eye_page'], radius=2970, reflect=True)], decals=decals, assets=A)
json.dump(man, open(V + 'manifest.json', 'w'), separators=(',', ':'))
tot = sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) + os.path.getsize(V + 'manifest.json'); copies = sum(len(a.get('instances') or a.get('items') or a.get('at') or [0]) for a in A)
log('r1/: %d files, %d bytes with the manifest; %d assets, %d copies' % (len(os.listdir(OUT)), tot, len(A), copies))
for f in sorted(os.listdir(OUT)):
    if f.endswith('.webp'): log('picture', f.ljust(28), os.path.getsize(OUT + f))
open(R1 + 'assembly.log', 'w').write('\n'.join(LOG) + '\n')
