# Tennix · dream · make a .dpk smaller with nothing lost (format v 2, read by v2/js/paint/dream.js and dpk.py):
#   - corners are put in the order the triangles first use them, so the triangle list becomes small numbers ("ih": how far back from the newest corner, 0 = the next new one)
#   - places are kept as steps from the corner before, low and high bytes apart ("pz"; picture places "uz" the same way)
#   - a mesh whose material is "baked" (light already in its colours, drawn unlit) drops its normals: the page never reads them
#   The triangles, their order, every place and every colour come out bit for bit as they went in.
#   python3 slim.py file.dpk [file.dpk ...]      (in place; a file already at v 2 is left alone)       import slim; slim.slim(path)
import gzip, struct, json, sys, os
import numpy as np
def planes16(a):   # int16 column -> wrapped steps, zigzag, low bytes then high bytes
    d = np.diff(a.astype(np.int16), prepend=np.int16(0)).astype(np.int16).astype(np.int32); z = ((d << 1) ^ (d >> 15)) & 0xFFFF
    return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()
def read(path):
    b = gzip.decompress(open(path, 'rb').read()); n = struct.unpack('<I', b[:4])[0]; return json.loads(b[4:4 + n]), b[4 + n:]
def slim(path, out=None, check=True):
    head, blob = read(path)
    if head.get('v', 1) >= 2: return None
    DT = dict(p=(np.int16, 3), n=(np.int8, 3), u=(np.uint16, 2), col=(np.uint8, 3)); new = bytearray(); was = os.path.getsize(path)
    def put(raw, align=1):
        while len(new) % align: new.append(0)
        o = len(new); new.extend(raw); return o
    for q in head['meshes']:
        a = {k: np.frombuffer(blob, DT[k][0], q[k][1], q[k][0]).reshape(-1, DT[k][1]) for k in DT if k in q}
        I = np.frombuffer(blob, np.uint32 if q.get('i32') else np.uint16, q['i'][1], q['i'][0]).astype(np.int64); V = len(a['p'])
        _, first = np.unique(I, return_index=True); used = I[np.sort(first)]; rest = np.setdiff1d(np.arange(V), used); perm = np.concatenate([used, rest]); inv = np.empty(V, np.int64); inv[perm] = np.arange(V); J = inv[I]
        cm = np.maximum.accumulate(J); nxt = np.concatenate([[0], cm[:-1] + 1]); code = nxt - J; assert code.min() >= 0
        if check:   # read it back the way the page does
            m = 0; back = np.empty(len(code), np.int64); c0 = (code == 0); m_at = np.concatenate([[0], np.cumsum(c0)[:-1]]); back = m_at - code; assert (back == J).all()
            for k in a: assert (a[k][perm][J] == a[k][I]).all()
        w = 1 if code.max() < 256 else 2 if code.max() < 65536 else 4; baked = head['mats'][q['mat']].get('kind') == 'baked'
        for k in ('p', 'n', 'u', 'col', 'i', 'i32'): q.pop(k, None)
        P = a['p'][perm]; q['verts'] = int(V); q['pz'] = put(b''.join(planes16(P[:, c]) for c in range(3)))
        if 'n' in a and not baked: q['n'] = [put(a['n'][perm].tobytes()), int(V * 3)]
        if 'u' in a: q['uz'] = put(b''.join(planes16(a['u'][perm][:, c].astype(np.int16)) for c in range(2)))
        if 'col' in a: q['col'] = [put(a['col'][perm].tobytes()), int(V * 3)]   # as they are: steps made them larger (measured)
        q['iw'] = w; q['ih'] = [put(code.astype({1: np.uint8, 2: np.uint16, 4: np.uint32}[w]).tobytes(), w), int(len(code))]
    head['v'] = 2; h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    z = gzip.compress(struct.pack('<I', len(h)) + h + bytes(new), 9); open(out or path, 'wb').write(z); return was, len(z)
if __name__ == '__main__':
    t0 = t1 = 0
    for f in sys.argv[1:]:
        r = slim(f)
        if r: t0 += r[0]; t1 += r[1]; print('%9d -> %9d  %s' % (r[0], r[1], f))
    print('total %.2f MB -> %.2f MB' % (t0 / 1e6, t1 / 1e6))
