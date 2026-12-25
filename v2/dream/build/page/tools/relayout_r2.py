#!/usr/bin/env python3
# Round 2, part 1: round 1's assembled files (v2/dream/r1/, already cut and shared) placed by dream/layout/layout_r2.json -> v2/dream/r2/ + manifest.json.
# The builders' own folders are being rebuilt while this runs, so nothing is read from them. Changes: the pine's place and height, one climber,
# the fence's wires as their own "thin" mesh, the pine's shade moved, scaled and lighter.            python3 relayout_r2.py
import sys, os, json, shutil, math, copy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from dpk import Dpk, parts
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; SRC = V + 'r1/'; OUT = V + 'r2/'; os.makedirs(OUT, exist_ok=True); LOG = []
log = lambda *a: (LOG.append(' '.join(str(x) for x in a)), print(*a)); R = lambda v: round(float(v), 3)
L = {e['id']: e for e in json.load(open(D + 'layout/layout_r2.json'))['elements']}; man = json.load(open(D + 'page/out/manifest_r1.json'))
def wires_apart(d):
    jp = next((j for j, q in enumerate(d.head['meshes']) if d.head['mats'][q['mat']]['kind'] == 'std' and not d.head['mats'][q['mat']].get('thin')), None)
    if jp is None: return None
    A = d.A[jp]; P = d.pos(jp); I = A['i'].reshape(-1, 3).astype(np.int64); r = parts(P, I); wire = np.zeros(len(I), bool); rad = []
    for c in np.unique(r):
        m = r == c; Vv = P[np.unique(I[m].ravel())]; Q = Vv - Vv.mean(0); w, ax = np.linalg.eigh(Q.T @ Q); e = sorted((np.ptp(Q @ ax[:, k]) for k in range(3)), reverse=True)   # its size along its own three axes: a rod at any slant
        ext = Vv.max(0) - Vv.min(0)                                                       # a wire that hangs a little is found by its level run instead
        if e[0] > 0.5 and (e[1] < 0.03 or (min(ext[0], ext[2]) < 0.02 and ext[1] < 0.25)): wire[m] = True; rad.append(e[2] / 2)
    if not wire.any(): return None
    nv = len(P); nper = {k: A[k].size // nv for k in ('p', 'n', 'u', 'col') if k in A}; full = {k: A[k].reshape(nv, nper[k]) for k in nper}; dt = {k: A[k].dtype for k in nper}
    def pack(T): used = np.unique(T); re = np.full(nv, -1); re[used] = np.arange(len(used)); o = {k: full[k][used].ravel().astype(dt[k]) for k in nper}; o['i'] = re[T].ravel(); return o
    d.A[jp] = pack(I[~wire]); m = copy.deepcopy(d.head['mats'][d.head['meshes'][jp]['mat']]); m.update(name='wire', thin=round(float(np.median(rad)), 4)); d.head['mats'].append(m)
    q = copy.deepcopy(d.head['meshes'][jp]); q['mat'] = len(d.head['mats']) - 1; d.head['meshes'].append(q); d.A.append(pack(I[wire]))
    if not (~wire).any(): del d.head['meshes'][jp]; del d.A[jp]                         # nothing but wire was in it
    return '%d wire tris apart (radius %.4f m), %d left' % (int(wire.sum()), m['thin'], int((~wire).sum()))
for f in sorted(os.listdir(SRC)):
    if f.startswith('fence') and f.endswith('.dpk'):
        d = Dpk(SRC + f); w = wires_apart(d)
        if w: d.save(OUT + f); log(f, w); continue
    shutil.copyfile(SRC + f, OUT + f)
def inside(poly, x, z):
    n = False
    for (x0, z0), (x1, z1) in zip(poly, poly[1:] + poly[:1]):
        if (z0 > z) != (z1 > z) and x < x0 + (z - z0) / (z1 - z0) * (x1 - x0): n = not n
    return n
def cut(poly, k, lim, less):                                                          # a polygon cut by one straight side of a box
    out = []
    for a, b in zip(poly, poly[1:] + poly[:1]):
        ia = (a[k] <= lim) if less else (a[k] >= lim); ib = (b[k] <= lim) if less else (b[k] >= lim)
        if ia: out.append(a)
        if ia != ib: t = (lim - a[k]) / (b[k] - a[k]); out.append([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
    return out
for a in man['assets']:
    a['file'] = a['file'].replace('r1/', 'r2/')
    if a['id'] == 'cedar': old = a['items'][0]; c0, h0 = old['at'], old['h']; c1, h1 = L['cedar']['at'], L['cedar']['h']; a['items'] = [dict(at=c1, h=h1, heading=old['heading'])]; log('pine', c0, h0, '->', c1, h1)
    if a['id'] == 'climber_post': n = len(a['instances']); a['instances'] = [[q['post'][0], 0, q['post'][1], 0, 1] for q in L['fence']['climbers']]; log('climbers on posts', n, '->', len(a['instances']), a['instances'])
for b in man['backdrop']: b['file'] = b['file'].replace('r1/', 'r2/')
dc = man['decals'][0]; k = h1 / h0; mid = [c1[0] + (dc['at'][0] - c0[0]) * k, c1[2] + (dc['at'][2] - c0[2]) * k]; size = dc['size'] * k; half = size * 0.7072   # the square, turned: its bounding box
clip = [list(p) for p in L['terrace']['poly']]
for kk, lim, less in ((0, mid[0] - half, False), (0, mid[0] + half, True), (1, mid[1] - half, False), (1, mid[1] + half, True)): clip = cut(clip, kk, lim, less)
man['decals'] = [dict(file='r2/cedar_shade.webp', at=[R(mid[0]), dc['at'][1], R(mid[1])], size=R(size), heading=dc['heading'], dark=0.45, clip=[[R(x), R(z)] for x, z in clip])]
log('pine shade: middle', [R(v) for v in mid], 'size', R(size), 'outline points', len(clip), '(round 1\'s picture, scaled: the crown is to be baked again by plants)')
man['note'] = 'Round 2, part 1 of the dream world: round 1\'s land, plants and fence placed by dream/layout/layout_r2.json (live/tools/relayout_r2.py).'
json.dump(man, open(V + 'manifest.json', 'w'), separators=(',', ':'))
tot = sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) + os.path.getsize(V + 'manifest.json'); log('r2/: %d files, %d bytes with the manifest; %d assets, %d copies' % (len(os.listdir(OUT)), tot, len(man['assets']), sum(len(a.get('instances') or a.get('items') or a.get('at') or [0]) for a in man['assets'])))
open(D + 'page/out/relayout_r2.log', 'w').write('\n'.join(LOG) + '\n')
