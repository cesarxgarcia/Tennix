# Read, change and write a .dpk outside Blender (the make of live/tools/export.py): for the assembly (shared pictures, cuts) and for checks.
#   d = Dpk(path); d.head (names, mats, meshes); d.A[j] = the arrays of mesh j (p int16 x3, n int8 x3, u uint16 x2, col uint8, i); d.pos(j) in metres; d.save(path)
import gzip, struct, json
import numpy as np
DT = dict(p=np.int16, n=np.int8, u=np.uint16, col=np.uint8)
class Dpk:
    def __init__(self, path):
        b = gzip.decompress(open(path, 'rb').read()); n = struct.unpack('<I', b[:4])[0]; self.head = json.loads(b[4:4 + n]); blob = b[4 + n:]; self.A = []
        def steps(o, V, k):   # a v 2 file (slim.py): steps from the corner before, low bytes then high
            B = np.frombuffer(blob, np.uint8, 2 * k * V, o).reshape(k, 2, V).astype(np.int32); z = B[:, 0] | (B[:, 1] << 8); d = (z >> 1) ^ -(z & 1); return np.cumsum(d, axis=1).astype(np.int16).T.reshape(-1).copy()
        for q in self.head['meshes']:
            a = {k: np.frombuffer(blob, (np.uint32 if q.get('i32') else np.uint16) if k == 'i' else DT[k], q[k][1], q[k][0]).copy() for k in ('p', 'n', 'u', 'col', 'i') if k in q}
            if 'pz' in q:
                V = q['verts']; a['p'] = steps(q['pz'], V, 3)
                if 'uz' in q: a['u'] = steps(q['uz'], V, 2).view(np.uint16)
                C = np.frombuffer(blob, {1: np.uint8, 2: np.uint16, 4: np.uint32}[q['iw']], q['ih'][1], q['ih'][0]).astype(np.int64); a['i'] = (np.concatenate([[0], np.cumsum(C == 0)[:-1]]) - C).astype(np.uint32 if V > 65535 else np.uint16)
                for k in ('pz', 'uz', 'ih', 'iw'): q.pop(k, None)   # held, and saved again, as plain arrays (slim it afterwards)
                self.head['v'] = 1
            self.A.append(a)
    def pos(self, j): q = self.head['meshes'][j]; return np.array(q['c']) + self.A[j]['p'].reshape(-1, 3).astype(np.float64) / 32767 * q['s']
    def quant(self, j, P): q = self.head['meshes'][j]; return np.clip(np.round((np.asarray(P) - np.array(q['c'])) / q['s'] * 32767), -32767, 32767).astype(np.int16)
    def save(self, path):
        blob = bytearray()
        for q, a in zip(self.head['meshes'], self.A):
            nv = a['p'].size // 3; q['verts'] = nv; q['tris'] = a['i'].size // 3; big = nv > 65535; q['i32'] = big; a['i'] = a['i'].astype(np.uint32 if big else np.uint16)
            for k, v in a.items():
                while len(blob) % 4: blob.append(0)
                q[k] = [len(blob), int(v.size)]; blob.extend(np.ascontiguousarray(v).tobytes())
        h = json.dumps(self.head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
        open(path, 'wb').write(gzip.compress(struct.pack('<I', len(h)) + h + bytes(blob), 9)); return len(blob)
def parts(P, I):
    """Which connected piece each triangle belongs to (vertices welded at 0.5 mm)."""
    _, inv = np.unique(np.round(P * 2000).astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel(); par = np.arange(inv.max() + 1)
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in inv[I]: a = f(t[0]); par[f(t[1])] = a; par[f(t[2])] = a
    return np.array([f(a) for a in inv[I[:, 0]]])
