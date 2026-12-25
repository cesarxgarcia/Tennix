# Clubhouse: cut the old left-hand terraces, walls and plants out of the clubhouse's footprint (exact, triangle by triangle), and take its plants off the manifest.
import sys, json, numpy as np
sys.path.insert(0, '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools'); from dpk import Dpk, parts
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'
# page metres: (x0, x1, z0, z1, y0): everything above y0 inside goes
BOX = [(-20.2, -12.9, -28.5, -7.0, 2.40), (-26.2, -20.2, -27.0, -12.0, 2.40)]
def split(poly, ax, v, sign):  # the part with sign*(p[ax]-v) > 0 ("in"), and the rest
    i_, o_ = [], []
    for k in range(len(poly)):
        a, b = poly[k], poly[(k + 1) % len(poly)]; da, db = sign * (a[ax] - v), sign * (b[ax] - v)
        (i_ if da > 0 else o_).append(a)
        if (da > 0) != (db > 0): m = a + (b - a) * (da / (da - db)); i_.append(m); o_.append(m)
    return (i_ if len(i_) > 2 else None), (o_ if len(o_) > 2 else None)
def cut(src, dst):
    d = Dpk(V + src); n0 = n1 = 0
    for j, q in enumerate(d.head['meshes']):
        A = d.A[j]; ks = [k for k in ('p', 'n', 'u', 'col') if k in A]; dim = dict(p=3, n=3, u=2, col=3)
        X = np.hstack([A[k].reshape(-1, dim[k]).astype(np.float64) for k in ks]); I = A['i'].reshape(-1, 3); c, s = np.array(q['c']), q['s']; raw = lambda ax, v: (v - c[ax]) / s * 32767
        out = []; keep = []
        for t in I:
            T = X[t]; rest = [T]; done = []
            for (x0, x1, z0, z1, y0) in BOX:
                nxt = []
                for poly in rest:
                    P = np.array(poly)
                    if P[:, 0].max() <= raw(0, x0) or P[:, 0].min() >= raw(0, x1) or P[:, 2].max() <= raw(2, z0) or P[:, 2].min() >= raw(2, z1) or P[:, 1].max() <= raw(1, y0): nxt.append(poly); continue
                    cur = list(poly)
                    for ax, v, sg in ((0, x0, 1), (0, x1, -1), (2, z0, 1), (2, z1, -1), (1, y0, 1)):
                        inn, outp = split(cur, ax, raw(ax, v), sg)
                        if outp: nxt.append(outp)
                        cur = inn
                        if not cur: break
                rest = nxt
            if len(rest) == 1 and len(rest[0]) == 3 and rest[0] is T: keep.append(t); continue
            for poly in rest:
                for k in range(1, len(poly) - 1): out.append([poly[0], poly[k], poly[k + 1]])
        n0 += len(I); nv = len(X); extra = np.array(out).reshape(-1, X.shape[1]) if out else np.zeros((0, X.shape[1])); X2 = np.vstack([X, extra]); I2 = np.vstack([np.array(keep).reshape(-1, 3), nv + np.arange(len(extra)).reshape(-1, 3)]); n1 += len(I2)
        used, inv = np.unique(I2, return_inverse=True); X2 = X2[used]; I2 = inv.reshape(-1, 3); o = 0
        for k in ks:
            w = dim[k]; a = np.round(X2[:, o:o + w]); o += w
            d.A[j][k] = (np.clip(a, -32767, 32767).astype(np.int16) if k == 'p' else np.clip(a, -127, 127).astype(np.int8) if k == 'n' else np.clip(a, 0, 65535).astype(np.uint16) if k == 'u' else np.clip(a, 0, 255).astype(np.uint8)).ravel()
        d.A[j]['i'] = I2.ravel()
    d.save(V + dst); print('cut %-24s %6d -> %6d triangles' % (src, n0, n1))
def inbox(p): return any(x0 < p[0] < x1 and z0 < p[2] < z1 and p[1] > y0 - .6 for (x0, x1, z0, z1, y0) in BOX)
def plants(src, dst):  # whole plants go, never half of one
    d = Dpk(V + src); n0 = n1 = 0
    for j in range(len(d.A)):
        P = d.pos(j); I = d.A[j]['i'].reshape(-1, 3); pc = parts(P, I); keep = np.ones(len(I), bool)
        for k in np.unique(pc):
            s = pc == k; cen = P[I[s]].reshape(-1, 3).mean(0)
            if inbox(cen): keep[s] = False
        n0 += len(I); n1 += int(keep.sum()); d.A[j]['i'] = I[keep].ravel()
    d.save(V + dst); print('plants %-21s %6d -> %6d triangles' % (src, n0, n1))
if __name__ == '__main__':
    cut('r2/hillside.dpk', 'r2/hillside_club.dpk'); cut('r2/wall_left.dpk', 'r2/wall_left_club.dpk'); cut('r3p/garden_left.dpk', 'r3p/garden_left_club.dpk')
    d = Dpk(V + 'r2/wall_left.dpk'); P = d.pos(0); q = d.head['meshes'][0]; U = d.A[0]['u'].reshape(-1, 2) / 65535 * np.array(q['ub'][2:]) + np.array(q['ub'][:2]); I = d.A[0]['i'].reshape(-1, 3)
    s = (P[:, 0] > -14.4) & (abs(P[:, 2] + 14) < 6) & (P[:, 1] < 2.9); print('wall uv: z', np.polyfit(P[s, 2], U[s, 0], 1), 'y', np.polyfit(P[s, 1], U[s, 1], 1), 'u range', U[:, 0].min(), U[:, 0].max(), 'v', U[:, 1].min(), U[:, 1].max())
    # the first wall's own face line, for the terrace edge
    for z in np.arange(-29, -6.4, 1.0):
        s = (abs(P[:, 2] - z) < .8) & (P[:, 1] > 1.2) & (P[:, 1] < 2.45) & (P[:, 0] > -17); print('face z %5.1f x %.2f' % (z, P[s, 0].max()) if s.any() else ('face z %5.1f none' % z))
