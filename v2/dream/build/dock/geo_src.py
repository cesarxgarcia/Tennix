class G:
    def __init__(s, name): s.name = name; s.v = []; s.f = []; s.mi = []; s.mats = []; s.uv = []; s.X = None
    def push(s, ox, oy, oz, deg=0.):
        a = math.radians(deg); c, n = math.cos(a), math.sin(a); s.X = lambda p: (ox + p[0] * c + p[2] * n, oy + p[1], oz - p[0] * n + p[2] * c)
    def pop(s): s.X = None
    def face(s, pts, m, hint=None, uv=None):
        pts = [tuple(map(float, p)) for p in pts]
        if hint is not None:
            a, b, c = np.array(pts[0]), np.array(pts[1]), np.array(pts[-1])
            if np.dot(np.cross(b - a, c - a), hint) < 0: pts = pts[::-1]; uv = uv[::-1] if uv else None
        if s.X: pts = [s.X(p) for p in pts]
        if m not in s.mats: s.mats.append(m)
        n = len(s.v); s.v += pts; s.f.append(list(range(n, n + len(pts)))); s.mi.append(s.mats.index(m)); s.uv += (uv or [(0, 0)] * len(pts))
    def obox(s, c, ax, h, m, seg=0., skip=()):   # centre, three unit axes, three half sizes
        c = np.array(c, float); ax = [np.array(a, float) for a in ax]; L = int(np.argmax(h)); n = max(1, int(math.ceil(2 * h[L] / seg))) if seg else 1
        for a in range(3):
            b, d = [i for i in range(3) if i != a]
            for sg in (-1, 1):
                if (('-', '', '+')[sg + 1] + 'xyz'[a]) in skip: continue
                P = lambda u, w: c + ax[a] * h[a] * sg + ax[b] * u + ax[d] * w
                if a == L or n == 1: s.face([P(-h[b], -h[d]), P(h[b], -h[d]), P(h[b], h[d]), P(-h[b], h[d])], m, ax[a] * sg)
                else:
                    for k in range(n):
                        t0 = -h[L] + 2 * h[L] * k / n; t1 = -h[L] + 2 * h[L] * (k + 1) / n
                        if b == L: s.face([P(t0, -h[d]), P(t1, -h[d]), P(t1, h[d]), P(t0, h[d])], m, ax[a] * sg)
                        else: s.face([P(-h[b], t0), P(h[b], t0), P(h[b], t1), P(-h[b], t1)], m, ax[a] * sg)
    def box(s, x0, x1, y0, y1, z0, z1, m, seg=0., skip=()):
        s.obox(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (abs(x1 - x0) / 2, abs(y1 - y0) / 2, abs(z1 - z0) / 2), m, seg, skip)
    def bar(s, p0, p1, w, t, m, seg=0., up=(0, 1, 0)):   # a straight member from p0 to p1: w wide (sideways), t deep (toward "up")
        p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; L = np.linalg.norm(d); d /= L; side = np.cross(d, up); side /= np.linalg.norm(side); u2 = np.cross(side, d); s.obox((p0 + p1) / 2, (d, u2, side), (L / 2, t / 2, w / 2), m, seg)
    def cyl(s, p0, p1, r, n, m, seg=0., caps=True, a0=0., a1=2 * math.pi):
        p0, p1 = np.array(p0, float), np.array(p1, float); d = p1 - p0; L = np.linalg.norm(d); d /= L; e = np.array((0, 1, 0.)) if abs(d[1]) < .9 else np.array((1., 0, 0)); u = np.cross(d, e); u /= np.linalg.norm(u); w = np.cross(d, u)
        k = max(1, int(math.ceil(L / seg))) if seg else 1; ring = lambda t: [p0 + d * L * t + r * (math.cos(a) * u + math.sin(a) * w) for a in np.linspace(a0, a1, n + 1)]
        for j in range(k):
            A_, B_ = ring(j / k), ring((j + 1) / k)
            for i in range(n): mid = (A_[i] + A_[i + 1]) / 2 - (p0 + d * L * j / k); s.face([A_[i], A_[i + 1], B_[i + 1], B_[i]], m, mid - d * np.dot(mid, d))
        if caps and a1 - a0 > 6:
            for t_, dd in ((0, -d), (1, d)):
                rg = ring(t_); cen = p0 + d * L * t_
                for i in range(n): s.face([cen, rg[i], rg[i + 1]], m, dd)
    def obj(s, smooth=False):
        me = bpy.data.meshes.new(s.name); me.from_pydata([(p[0], -p[2], p[1]) for p in s.v], [], s.f); me.update()
        for m in s.mats: me.materials.append(MT[m])
        me.polygons.foreach_set('material_index', np.array(s.mi, np.int32)); lay = me.uv_layers.new(name='UVMap'); lay.data.foreach_set('uv', np.array(s.uv, np.float32).ravel())
        o = bpy.data.objects.new(s.name, me); sc.collection.objects.link(o); return o
