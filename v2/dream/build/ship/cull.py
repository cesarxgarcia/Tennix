# Cuts from the dream world's packs every triangle the loop never shows (seen.mjs makes the map), into packs beside the full ones:
#   trees/vines.dpk -> trees/vines.seen.dpk, and manifest_r5.json -> manifest_r5_seen.json (the same world, pointing at the cut packs).
# The full packs stay: the tool page (/v2/dreamy.html) and anything with a free camera use them; only the landing, whose camera is fixed, takes the cut ones.
#   python3 cull.py map.json [more maps.json …]      (maps are added together)     python3 cull.py --check other_map.json   (is everything in that map kept?)
# Kept: a triangle on show from the camera at any moment; for a mesh that casts shade, also the ones the sun's shadow map is made of; and every triangle
# that touches a kept one (one ring: slivers smaller than a pixel of the map). Kept whole: see-through and cut-out meshes (water, chain fence, olive
# leaves) and one-sided meshes that cast (their shade is drawn from their back faces). Places, colours and picture places are copied as they are, bit for bit.
import sys, os, json, base64
import numpy as np
T = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; sys.path.insert(0, T + 'build/page/tools')
from dpk import Dpk
import slim
MAN = 'manifest_r5.json'; KEEPF = T + 'build/ship/kept_r5.npz'
def load(paths):   # each map numbers the triangles in the order its page happened to load the files: read per mesh, then add the maps together
    keys = {}; S = {}; U = {}
    for p in paths:
        j = json.load(open(p)); s = np.frombuffer(base64.b64decode(j['seen']), np.uint8) > 0; u = np.frombuffer(base64.b64decode(j['sun']), np.uint8) > 0
        for key, K in j['keys'].items():
            a, b = K['base'], K['base'] + K['tris']
            if key not in keys: keys[key] = dict(K); S[key] = s[a:b].copy(); U[key] = u[a:b].copy()
            else:
                O = keys[key]; assert (O['tris'], O['solid'], O['two']) == (K['tris'], K['solid'], K['two']), 'maps of different worlds: ' + key; O['cast'] = O['cast'] or K['cast']; S[key] |= s[a:b]; U[key] |= u[a:b]
    return keys, S, U
def ring(I, P, keep):   # triangles touching a kept one (corners welded by place)
    _, w = np.unique(P.reshape(-1, 3), axis=0, return_inverse=True); W = w.ravel()[I]; hot = np.zeros(W.max() + 1, bool); hot[W[keep].ravel()] = True; return hot[W].any(axis=1)
def masks(keys, seen, sun):
    out = {}
    for key, K in keys.items():
        if not K['solid'] or (K['cast'] and not K['two']): out[key] = None; continue
        out[key] = seen[key] | sun[key] if K['cast'] else seen[key].copy()
    return out
if sys.argv[1] == '--check':
    keys, seen, sun = load(sys.argv[2:]); kept = np.load(KEEPF); bad = 0; worst = []; j = json.load(open(sys.argv[2]))
    PX = np.frombuffer(base64.b64decode(j['pixels']), np.uint32) if 'pixels' in j and len(sys.argv) == 3 else None; FR = np.frombuffer(base64.b64decode(j['frames']), np.uint32) if PX is not None else None
    for key, m in masks(keys, seen, sun).items():
        if m is None: continue
        miss = int((m & ~kept[key]).sum()); bad += miss
        if miss: print('  NOT KEPT', key, miss, 'of', int(m.sum()))
        if miss and PX is not None: K = keys[key]; w = np.where(m & ~kept[key])[0] + K['base']; worst.extend(zip(PX[w].tolist(), FR[w].tolist()))
    print('triangles in this map that the cut packs lack:', bad)
    if worst: worst.sort(reverse=True); print('  the map is %d px wide, %d moments; of the lacking ones, pixels in all / moments on show, largest first:' % (j['W'], j['samples']), worst[:8], '; median', worst[len(worst) // 2])
    sys.exit(1 if bad else 0)
keys, seen, sun = load(sys.argv[1:]); M = masks(keys, seen, sun); man = json.load(open(T + MAN)); files = sorted(set(a['file'] for a in man['assets'])); kept = {}; rows = []; tb = ta = 0
for f in files:
    d = Dpk(T + f); t0 = t1 = 0
    for j, (q, A) in enumerate(zip(d.head['meshes'], d.A)):
        key = f + '#' + str(j); I = A['i'].reshape(-1, 3).astype(np.int64); n = len(I); t0 += n
        assert key in keys and keys[key]['tris'] == n, key
        m = M[key]
        if m is None: kept[key] = np.ones(n, bool); t1 += n; continue
        k = m | ring(I, A['p'], m) if m.any() else m.copy()
        if not k.any(): k[0] = True   # a mesh never on show keeps one triangle, so nothing downstream meets an empty shape
        kept[key] = k; t1 += int(k.sum()); J = I[k]; order = J.ravel(); _, first = np.unique(order, return_index=True); used = order[np.sort(first)]; re = np.full(A['p'].size // 3, -1, np.int64); re[used] = np.arange(len(used))
        for name, w in (('p', 3), ('n', 3), ('u', 2), ('col', 3)):
            if name in A: A[name] = A[name].reshape(-1, w)[used].reshape(-1).copy()
        A['i'] = re[J].reshape(-1)
        # the proof that nothing moved: every kept triangle has the same corners as before
        P0 = Dpk(T + f).A[j]['p'].reshape(-1, 3); assert (P0[I[k]] == A['p'].reshape(-1, 3)[A['i'].reshape(-1, 3)]).all()
    out = T + f.replace('.dpk', '.seen.dpk'); d.save(out); slim.slim(out); b0, b1 = os.path.getsize(T + f), os.path.getsize(out); tb += b0; ta += b1
    rows.append((f, t0, t1, b0, b1))
for a in man['assets']: a['file'] = a['file'].replace('.dpk', '.seen.dpk')
man['note'] = 'The world of ' + MAN + ' with every triangle the loop never shows cut away (build/ship/seen.mjs, cull.py). For the landing only: its camera is fixed. ' + str(man.get('note', ''))
json.dump(man, open(T + MAN.replace('.json', '_seen.json'), 'w'), separators=(',', ':')); np.savez_compressed(KEEPF, **kept)
pl = json.load(open(T + 'preload_r5.json')); pl['dream'] = [x.replace('.dpk', '.seen.dpk') if x in files else x for x in pl['dream']]; pl['note'] = 'preload_r5.json for the cut world (manifest_r5_seen.json); written by build/ship/cull.py'
json.dump(pl, open(T + 'preload_r5_seen.json', 'w'), indent=1)
for f, t0, t1, b0, b1 in sorted(rows, key=lambda r: r[3] - r[4], reverse=True): print('%-32s triangles %7d -> %7d (%3d%%)   %7.0f -> %7.0f KB' % (f, t0, t1, 100 * t1 / max(t0, 1), b0 / 1e3, b1 / 1e3))
print('ALL packs %.2f -> %.2f MB' % (tb / 1e6, ta / 1e6))
