# plantlib: shared tools for the dream-world plants. Blender 5.2, run headless. 1 unit = 1 m, z up while building.
# Each build_<plant>.py: models leaf sprays -> renders them into one 1024 atlas -> builds the mesh from cards, hulls and tubes
# -> writes the GLB itself (y up, quantized normals/uv, vertex colours, alpha test) -> imports that GLB back -> saves the .blend
# -> renders the turnaround, the top view and the 40 m / 120 m views FROM THE IMPORTED GLB, so the stills show the real asset.
import bpy, os, sys, math, json, struct, time, numpy as np
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/out/'; TMP = HERE + '/tmp/'
T0 = time.time()
def log(*a): print('[plant %6.1fs]' % (time.time() - T0), *a, flush=True)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def nrm(v): v = np.asarray(v, np.float64); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def smooth(a, b, x): t = np.clip((np.asarray(x, np.float64) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def srgb2lin(c): c = np.asarray(c, np.float64); return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def lin2srgb(c): c = np.clip(np.asarray(c, np.float64), 0, 1); return np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def hexc(h): return srgb2lin(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.)

# ------------------------------------------------------------------ noise for textures (numpy, seeded)
def _up(g, h, w):
    gh, gw = g.shape; y = np.linspace(0, gh - 1, h); x = np.linspace(0, gw - 1, w)
    y0 = np.floor(y).astype(int).clip(0, gh - 2); x0 = np.floor(x).astype(int).clip(0, gw - 2); fy = (y - y0)[:, None]; fx = (x - x0)[None, :]
    fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
    a = g[y0][:, x0]; b = g[y0][:, x0 + 1]; c = g[y0 + 1][:, x0]; d = g[y0 + 1][:, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
def fbm(h, w, cy, cx, octv, rng, gain=.5):
    out = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(octv):
        out += amp * _up(rng.random((max(2, int(cy * 2 ** o) + 1), max(2, int(cx * 2 ** o) + 1))), h, w); tot += amp; amp *= gain
    return out / tot

# ------------------------------------------------------------------ flat geometry for the atlas tiles (modelled leaves, seen from +z)
class Flat:
    def __init__(s): s.P = []; s.C = []; s.F = []; s.n = 0
    def poly(s, pts, col):  # a fan
        pts = np.asarray(pts, np.float32); k = len(pts); s.P.append(pts); s.C.append(np.broadcast_to(np.asarray(col, np.float32), (k, 3)))
        s.F.append(np.array([[0, i, i + 1] for i in range(1, k - 1)], np.int32) + s.n); s.n += k
    def leaf(s, base, ang, L, W, col, z=0., fold=.25, shape=(1., 1.), n=5, curl=0., rng=None):
        # a leaf blade from base along ang: two halves folded at the midrib (so light shows the rib), widest by shape
        d = np.array([math.cos(ang), math.sin(ang)]); p = np.array([-d[1], d[0]]); t = np.linspace(0, 1, n + 1)
        w = W / 2 * np.sin(np.pi * t ** shape[0]) ** shape[1]; bend = curl * (t ** 2) * L
        mid = base[None, :] + d[None, :] * (t * L)[:, None] + p[None, :] * bend[:, None]
        zt = z + .02 * L * np.sin(np.pi * t) * (rng.uniform(-1, 1) if rng is not None else 0)
        for sg in (1, -1):
            edge = mid + sg * p[None, :] * w[:, None]
            for i in range(n):
                q = [(*mid[i], zt[i]), (*mid[i + 1], zt[i + 1]), (*edge[i + 1], zt[i + 1] + fold * w[i + 1]), (*edge[i], zt[i] + fold * w[i])]
                s.poly(q if sg > 0 else q[::-1], np.asarray(col) * (1. if sg > 0 else .86))
    def stem(s, pts, w0, w1, col, z=-.002):
        pts = np.asarray(pts, np.float64); k = len(pts)
        for i in range(k - 1):
            d = pts[i + 1] - pts[i]; d /= np.linalg.norm(d) + 1e-9; p = np.array([-d[1], d[0]]); a = w0 + (w1 - w0) * i / (k - 1); b = w0 + (w1 - w0) * (i + 1) / (k - 1)
            s.poly([(*(pts[i] - p * a / 2), z), (*(pts[i] + p * a / 2), z), (*(pts[i + 1] + p * b / 2), z), (*(pts[i + 1] - p * b / 2), z)][::-1], col)
    def arrays(s): return np.vstack(s.P), np.vstack(s.C), np.vstack(s.F)

def _cycles(sc, spp, tb=24):
    sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for x in pr.devices: x.use = x.type == 'METAL'
    sc.cycles.device = 'GPU'; sc.cycles.samples = spp; sc.cycles.max_bounces = 4; sc.cycles.transparent_max_bounces = tb; sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.render.image_settings.file_format = 'PNG'

def _mesh(name, P, F, col=None, colname='Col'):
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(P, np.float64).tolist(), [], np.asarray(F).tolist())
    if col is not None:
        a = me.color_attributes.new(colname, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.hstack([col, np.ones((len(col), 1))]).astype(np.float32).ravel())
    me.update(); return me

def read_png(path):
    im = bpy.data.images.load(path, check_existing=False); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4).astype(np.float64)
def write_png(path, arr):
    h, w = arr.shape[:2]; im = bpy.data.images.new('w', w, h, alpha=True); im.alpha_mode = 'STRAIGHT'; im.pixels.foreach_set(np.clip(arr, 0, 1).astype(np.float32).ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)

def render_tile(flat, ext, res, name, gain_to=None, spp=20, thick=1.6):
    """flat: Flat geometry inside x in [0,ext[0]], y in [0,ext[1]] (metres). res: (w,h) px. Returns h x w x 4, sRGB values, straight alpha, row 0 = bottom."""
    P, C, F = flat.arrays(); sc = bpy.data.scenes.new('tile_' + name); bpy.context.window.scene = sc
    ob = bpy.data.objects.new('t', _mesh('t', P, F, C)); sc.collection.objects.link(ob)
    m = bpy.data.materials.new('t'); m.use_nodes = True; T = m.node_tree; bs = T.nodes['Principled BSDF']; a = T.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'
    T.links.new(a.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .75; bs.inputs['Specular IOR Level'].default_value = .15; ob.data.materials.append(m)
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = max(ext); co = bpy.data.objects.new('c', cam); co.location = (ext[0] / 2, ext[1] / 2, 5); sc.collection.objects.link(co); sc.camera = co
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; bg = next(x for x in wd.node_tree.nodes if x.type == 'BACKGROUND'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.25; sc.world = wd
    sl = bpy.data.lights.new('s', 'SUN'); sl.energy = 1.3; sl.angle = .6; so = bpy.data.objects.new('s', sl); so.rotation_euler = (math.radians(22), math.radians(-12), 0); sc.collection.objects.link(so)
    _cycles(sc, spp); sc.render.film_transparent = True; sc.render.image_settings.color_mode = 'RGBA'; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    sc.render.filepath = TMP + 'tile_' + name + '.png'; bpy.ops.render.render(write_still=True, scene=sc.name)
    a = read_png(sc.render.filepath); op = a[..., 3] > .5
    if gain_to is not None and op.any():
        mean = srgb2lin(a[..., :3][op]).mean(0); a[..., :3] = lin2srgb(srgb2lin(a[..., :3]) * (np.asarray(gain_to) / mean)[None, None, :])
    if op.any():  # round 2: no dark rims inside a cluster and no black: every leaf tone is pulled toward the mean, with a floor
        L = srgb2lin(a[..., :3]); lum = np.maximum((L @ np.array([.2126, .7152, .0722]))[..., None], 1e-6); m = float(lum[op].mean()); l2 = m * (np.maximum(lum, m * .40) / m) ** .65; a[..., :3] = lin2srgb(np.clip(L * (l2 / lum), 0, 1))
    a[..., 3] = np.clip(a[..., 3] * thick, 0, 1)
    log('tile', name, res, 'coverage %.2f' % (a[..., 3] > .5).mean(), 'mean sRGB', (a[..., :3][op].mean(0) * 255).round().tolist() if op.any() else '-')
    bpy.data.objects.remove(ob); bpy.data.objects.remove(co); bpy.data.objects.remove(so); bpy.data.scenes.remove(sc)
    return a

def bleed(a, it=12):  # push leaf colour out into the clear pixels, so the alpha edge never shows a dark or white rim
    rgb = a[..., :3].copy(); k = (a[..., 3] > .3).astype(np.float64)
    if k.sum() == 0: return a
    mean = (rgb * k[..., None]).sum((0, 1)) / k.sum()
    for _ in range(it):
        s = np.zeros_like(rgb); n = np.zeros_like(k)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            s += np.roll(rgb * k[..., None], (dy, dx), (0, 1)); n += np.roll(k, (dy, dx), (0, 1))
        new = (k == 0) & (n > 0); rgb[new] = s[new] / n[new][:, None]; k[new] = 1
    rgb[k == 0] = mean; o = a.copy(); o[..., :3] = rgb; return o

def dense(tiles, h, w, rng, n=70, back=(.02, .035, .02), dark=.30, scale=(.55, 1.0)):
    """A wall of foliage for the hulls: copies of the spray tiles laid over each other, the deep ones darker. Opaque."""
    dark = max(dark, .55); back = np.maximum(np.asarray(back, float), (.030, .040, .018))  # round 2: the depth of a mass is a dark olive, never black
    out = np.zeros((h, w, 4)); out[..., :3] = lin2srgb(np.asarray(back)); out[..., 3] = 1
    for i in range(n):
        t = tiles[rng.integers(len(tiles))]; t = np.rot90(t, rng.integers(4)); t = t[::-1] if rng.random() < .5 else t
        s = rng.uniform(*scale) * min(h, w) / max(t.shape[:2]); th, tw = max(4, int(t.shape[0] * s)), max(4, int(t.shape[1] * s))
        t = t[(np.arange(th) / s).astype(int).clip(0, t.shape[0] - 1)][:, (np.arange(tw) / s).astype(int).clip(0, t.shape[1] - 1)]
        f = dark + (1 - dark) * (i / (n - 1)) ** 1.6; y0 = rng.integers(-th // 2, h - th // 2); x0 = rng.integers(-tw // 2, w - tw // 2)
        ys = (np.arange(th) + y0) % h; xs = (np.arange(tw) + x0) % w; al = t[..., 3:4]
        out[np.ix_(ys, xs)] = np.concatenate([out[np.ix_(ys, xs)][..., :3] * (1 - al) + lin2srgb(srgb2lin(t[..., :3]) * f) * al, np.ones((th, tw, 1))], 2)
    return out

def bark(h, w, rng, base=(.16, .13, .105), fiss=9, plates=6, contrast=1.0, warp=1.3):
    """Fissured bark, sRGB, opaque. Mirror-safe at every edge (it is mapped ping-pong)."""
    r = fbm(h, w, plates * h / w * .35, fiss, 4, rng); r2 = fbm(h, w, plates * h / w * 2.2, fiss * 3, 3, rng); wig = fbm(h, w, plates * h / w, 2, 2, rng)
    x = (np.arange(w)[None, :] / w + .12 * (wig - .5)) * fiss; crack = np.abs(((x + warp * (r - .5)) % 1) - .5) * 2
    v = .55 + .45 * smooth(.0, .5, crack) - .22 * (1 - smooth(0, .16, crack)); v *= .8 + .4 * r2; v = .5 + (v - .5) * contrast
    hue = fbm(h, w, 3 * h / w, 3, 2, rng)[..., None]; col = np.asarray(base)[None, None, :] * (1 + .25 * (hue - .5) * np.array([1., .4, -.6])[None, None, :])
    out = np.ones((h, w, 4)); out[..., :3] = lin2srgb(col * (v[..., None] * 1.5)); return out

class Atlas:
    def __init__(s, size=1024): s.S = size; s.A = np.zeros((size, size, 4)); s.R = {}
    def put(s, name, arr, x, y):  # x,y: lower-left pixel
        h, w = arr.shape[:2]; s.A[y:y + h, x:x + w] = arr; s.R[name] = (x / s.S, y / s.S, (x + w) / s.S, (y + h) / s.S)
    def rect(s, name, inset=1.5):
        x0, y0, x1, y1 = s.R[name]; e = inset / s.S; return (x0 + e, y0 + e, x1 - e, y1 - e)
    def save(s, path):
        s.A = bleed(s.A, 10); lum = (s.A[..., :3] @ np.array([.2126, .7152, .0722]))[..., None]; s.A[..., :3] = np.clip(np.maximum(s.A[..., :3] * np.maximum(1., .135 / np.maximum(lum, 1e-3)), np.array([.10, .125, .075]) * (lum < .02)), 0, 1)  # round 2: no texel under about 12% luminance
        write_png(path, s.A); log('atlas', os.path.basename(path), os.path.getsize(path), 'bytes')

# ------------------------------------------------------------------ the asset's geometry
VFLOOR = .42
class Geo:
    def __init__(s): s.P = []; s.N = []; s.C = []; s.UV = []; s.F = []; s.n = 0; s.count = {}
    def add(s, P, N, C, UV, F, kind='x'):
        P = np.asarray(P, np.float64).reshape(-1, 3); k = len(P)
        s.P.append(P); s.N.append(np.broadcast_to(np.asarray(N, np.float64), (k, 3)).copy()); s.C.append(np.broadcast_to(np.asarray(C, np.float64), (k, 3)).copy())
        s.UV.append(np.asarray(UV, np.float64).reshape(k, 2)); F = np.asarray(F, np.int64).reshape(-1, 3); s.F.append(F + s.n); s.n += k; s.count[kind] = s.count.get(kind, 0) + len(F)
    def card(s, c, X, Y, L, W, rect, col, nb=None, bend=0., seg=1, pivot=.5, flip=False, kind='card'):
        """A leaf card centred (or pivoted) at c: X along its length, Y across. nb: the normal it is lit by (bent toward the crown's outside).
        bend: metres the tip drops along -Z_card... along the card normal, over seg+1 rows."""
        X = nrm(X); Y = nrm(Y - X * np.dot(Y, X)); Zc = np.cross(X, Y); u0, v0, u1, v1 = rect
        if flip: u0, u1 = u1, u0
        t = np.linspace(0, 1, seg + 1); P = []; UV = []
        for ti in t:
            o = np.asarray(c) + X * L * (ti - pivot) - Zc * bend * ti * ti
            P += [o - Y * W / 2, o + Y * W / 2]; UV += [(u0, v0 + (v1 - v0) * ti), (u1, v0 + (v1 - v0) * ti)]
        F = []
        for i in range(seg): a = 2 * i; F += [(a, a + 3, a + 1), (a, a + 2, a + 3)]  # front = +Zc
        if nb is not None and np.dot(Zc, nb) < 0: F = [(a, c_, b) for a, b, c_ in F]  # wound so its front is the crown's outside: a double-sided material then never turns the bent normal inward on the side you see
        s.add(P, Zc if nb is None else nb, col, UV, F, kind)
    def tube(s, pts, rad, sides, rect, col, vlen=1.5, cap=True, kind='wood', col_fn=None):
        """A limb along pts with radii rad. Bark mapped ping-pong inside rect, so no seam and no wrap."""
        pts = np.asarray(pts, np.float64); rad = np.broadcast_to(np.asarray(rad, np.float64), (len(pts),)); k = len(pts); u0, v0, u1, v1 = rect
        tan = nrm(np.gradient(pts, axis=0)); a = np.array([0, 0, 1.]) if abs(tan[0][2]) < .9 else np.array([1., 0, 0]); n0 = nrm(np.cross(tan[0], a)); P = []; N = []; UV = []; C = []
        dist = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        for i in range(k):
            n0 = nrm(n0 - tan[i] * np.dot(n0, tan[i])); b = np.cross(tan[i], n0)
            for j in range(sides + 1):
                A = 2 * math.pi * j / sides; d = n0 * math.cos(A) + b * math.sin(A); P.append(pts[i] + d * rad[i]); N.append(d)
                uu = 1 - abs(2 * j / sides - 1); vv = dist[i] / vlen; vv = 1 - abs((vv % 2) - 1); UV.append((u0 + (u1 - u0) * uu, v0 + (v1 - v0) * vv))
                C.append(col if col_fn is None else col_fn(pts[i] + d * rad[i]))
        F = []
        for i in range(k - 1):
            for j in range(sides): p = i * (sides + 1) + j; F += [(p, p + 1, p + sides + 2), (p, p + sides + 2, p + sides + 1)]
        if cap:
            P.append(pts[-1] + tan[-1] * rad[-1] * .6); N.append(tan[-1]); UV.append(((u0 + u1) / 2, (v0 + v1) / 2)); C.append(C[-1]); e = len(P) - 1; b0 = (k - 1) * (sides + 1)
            for j in range(sides): F.append((b0 + j, b0 + j + 1, e))
        s.add(P, N, C, UV, F, kind)
    def hull(s, V, Fq, rect, col_fn, tile_m=2.0, kind='hull', N=None):
        """A leafy inner surface. V verts, Fq triangles. Smooth normals; each triangle takes its own patch of the dense tile
        (box projection, shifted into the tile), so nothing wraps and nothing repeats in a visible grid."""
        V = np.asarray(V, np.float64); Fq = np.asarray(Fq, np.int64)
        if N is None:
            fn = np.cross(V[Fq[:, 1]] - V[Fq[:, 0]], V[Fq[:, 2]] - V[Fq[:, 0]]); N = np.zeros_like(V)
            for j in range(3): np.add.at(N, Fq[:, j], fn)
            N = nrm(N)
        fn = nrm(np.cross(V[Fq[:, 1]] - V[Fq[:, 0]], V[Fq[:, 2]] - V[Fq[:, 0]])); ax = np.abs(fn).argmax(1); u0, v0, u1, v1 = rect
        P = V[Fq].reshape(-1, 3); NN = N[Fq].reshape(-1, 3); UV = np.zeros((len(Fq), 3, 2))
        for a, (i, j) in enumerate(((1, 2), (0, 2), (0, 1))):
            m = ax == a; UV[m] = V[Fq[m]][:, :, [i, j]] / tile_m
        UV -= np.floor(UV.min(1, keepdims=True)); ext = UV.max(1, keepdims=True).max(2, keepdims=True); UV /= np.maximum(ext, 1.)
        UV = UV.reshape(-1, 2); UV = np.stack([u0 + (u1 - u0) * UV[:, 0], v0 + (v1 - v0) * UV[:, 1]], 1)
        s.add(P, NN, col_fn(P), UV, np.arange(len(P)).reshape(-1, 3), kind)
    def arrays(s):  # round 2: the vertex colours keep a floor (shade is a dark olive, not black) and only a little of their tint (the hue lives in the atlas)
        C = np.clip(np.vstack(s.C), 0, 1); lum = (C @ np.array([.3, .6, .1]))[:, None]; C = np.clip(lum + (C - lum) * .45, VFLOOR, 1)
        return np.vstack(s.P), nrm(np.vstack(s.N)), C, np.vstack(s.UV), np.vstack(s.F)

def icosphere(sub=2):
    t = (1 + 5 ** .5) / 2; V = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    F = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    V = [np.array(v) / np.linalg.norm(v) for v in V]
    for _ in range(sub):
        cache = {}; F2 = []
        def mid(a, b):
            k = (min(a, b), max(a, b))
            if k not in cache: m = V[a] + V[b]; V.append(m / np.linalg.norm(m)); cache[k] = len(V) - 1
            return cache[k]
        for a, b, c in F: ab, bc, ca = mid(a, b), mid(b, c), mid(c, a); F2 += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        F = F2
    return np.array(V), np.array(F)

def lump(c, r, rng, sub=1, amp=.22, freq=1.6):
    """A billow: an icosphere at c with radii r, pushed in and out by smooth noise. Returns verts, tris."""
    from mathutils import noise
    V, F = icosphere(sub); off = Vector(rng.uniform(-50, 50, 3).tolist())
    d = np.array([1 + amp * (noise.noise(Vector((v * freq).tolist()) + off) * 1.6 + .5 * noise.noise(Vector((v * freq * 2.7).tolist()) + off)) for v in V])
    return np.asarray(c)[None, :] + V * np.asarray(r)[None, :] * d[:, None], F

# ------------------------------------------------------------------ GLB out (own writer: exact control of what the page gets)
def write_glb(path, geo, png_path, name, rough=.85, cutoff=.5, opaque=False, extras=None, double=True):
    P, N, C, UV, F = geo.arrays(); n = len(P)
    P2 = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1).astype('<f4'); N2 = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1)
    n8 = np.zeros((n, 4), np.int8); n8[:, :3] = np.round(N2 * 127); uv = np.round(np.clip(np.stack([UV[:, 0], 1 - UV[:, 1]], 1), 0, 1) * 65535).astype('<u2')
    c8 = np.full((n, 4), 255, np.uint8); c8[:, :3] = np.round(C * 255); idx = F.astype('<u2' if n < 65536 else '<u4').ravel(); png = open(png_path, 'rb').read()
    blobs = [P2.tobytes(), n8.tobytes(), uv.tobytes(), c8.tobytes(), idx.tobytes(), png]; views = []; buf = b''
    for b in blobs:
        buf += b'\0' * ((4 - len(buf) % 4) % 4); views.append((len(buf), len(b))); buf += b
    buf += b'\0' * ((4 - len(buf) % 4) % 4)
    bv = [{'buffer': 0, 'byteOffset': o, 'byteLength': l} for o, l in views]
    for i, st in ((0, 12), (1, 4), (2, 4), (3, 4)): bv[i]['byteStride'] = st; bv[i]['target'] = 34962
    bv[4]['target'] = 34963
    mat = {'name': name, 'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicFactor': 0, 'roughnessFactor': rough}, 'doubleSided': bool(double)}
    if not opaque: mat['alphaMode'] = 'MASK'; mat['alphaCutoff'] = cutoff
    js = {'asset': {'version': '2.0', 'generator': 'dream/plants plantlib'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
          'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'name': name, 'mesh': 0}],
          'meshes': [{'name': name, 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2, 'COLOR_0': 3}, 'indices': 4, 'material': 0}]}],
          'materials': [mat], 'textures': [{'sampler': 0, 'source': 0}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 33071, 'wrapT': 33071}],
          'images': [{'bufferView': 5, 'mimeType': 'image/png', 'name': os.path.basename(png_path)}],
          'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': n, 'type': 'VEC3', 'min': P2.min(0).tolist(), 'max': P2.max(0).tolist()},
                        {'bufferView': 1, 'componentType': 5120, 'normalized': True, 'count': n, 'type': 'VEC3'},
                        {'bufferView': 2, 'componentType': 5123, 'normalized': True, 'count': n, 'type': 'VEC2'},
                        {'bufferView': 3, 'componentType': 5121, 'normalized': True, 'count': n, 'type': 'VEC4'},
                        {'bufferView': 4, 'componentType': 5123 if n < 65536 else 5125, 'count': len(idx), 'type': 'SCALAR'}],
          'bufferViews': bv, 'buffers': [{'byteLength': len(buf)}]}
    if extras: js['nodes'][0]['extras'] = extras
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * ((4 - len(j) % 4) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(buf))); f.write(struct.pack('<I4s', len(j), b'JSON')); f.write(j); f.write(struct.pack('<I4s', len(buf), b'BIN\0')); f.write(buf)
    st = {'name': name, 'glb_bytes': os.path.getsize(path), 'geometry_bytes': len(buf) - len(png), 'texture_png_bytes': len(png), 'triangles': int(len(F)), 'vertices': int(n), 'draw_calls': 1, 'materials': 1,
          'triangles_by_part': {k: int(v) for k, v in geo.count.items()}, 'bbox_min_m': P.min(0).round(3).tolist(), 'bbox_max_m': P.max(0).round(3).tolist(),
          'height_m': round(float(P[:, 2].max() - min(0, P[:, 2].min())), 2), 'footprint_m': [round(float(P[:, 0].max() - P[:, 0].min()), 2), round(float(P[:, 1].max() - P[:, 1].min()), 2)]}
    log('glb', name, json.dumps(st)); return st

# ------------------------------------------------------------------ back in from the GLB, and the stills
def load_asset(glb, rough=.85, opaque=False, double=True):
    """Empty file, import the GLB we just wrote, give it a known material (atlas x vertex colour, alpha test). Returns the object."""
    reset(); bpy.ops.import_scene.gltf(filepath=glb); ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]; me = ob.data
    img = [i for i in bpy.data.images if i.size[0] > 0][0]; img.pack(); cn = me.color_attributes[0].name if len(me.color_attributes) else None
    m = bpy.data.materials.new(ob.name + '_mat'); m.use_nodes = True; T = m.node_tree; bs = T.nodes['Principled BSDF']; tx = T.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.extension = 'EXTEND'
    mix = T.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; ci = [i for i in mix.inputs if i.type == 'RGBA' and i.enabled]; fo = [o for o in mix.outputs if o.type == 'RGBA' and o.enabled][0]
    [i for i in mix.inputs if i.name == 'Factor' and i.enabled][0].default_value = 1.
    T.links.new(tx.outputs['Color'], ci[0]); ci[1].default_value = (1, 1, 1, 1)
    if cn: vc = T.nodes.new('ShaderNodeVertexColor'); vc.layer_name = cn; T.links.new(vc.outputs['Color'], ci[1])
    T.links.new(fo, bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = rough; bs.inputs['Specular IOR Level'].default_value = .35
    if not opaque:
        gt = T.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .5; T.links.new(tx.outputs['Alpha'], gt.inputs[0]); T.links.new(gt.outputs[0], bs.inputs['Alpha'])
    m.use_backface_culling = not double; m.use_backface_culling_shadow = False
    me.materials.clear(); me.materials.append(m)
    tris = sum(len(p.vertices) - 2 for p in me.polygons); bb = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    lo = Vector((min(b[i] for b in bb) for i in range(3))); hi = Vector((max(b[i] for b in bb) for i in range(3)))
    log('reimport', ob.name, 'tris', tris, 'verts', len(me.vertices), 'custom normals', me.has_custom_normals, 'colour attr', cn, 'bbox', [round(x, 2) for x in lo], [round(x, 2) for x in hi])
    return ob, lo, hi, tris

def stage(ob, lo, hi, sun_el=75., sun_az=30., person=True, ground=0.):
    sc = bpy.context.scene
    # EEVEE, not Cycles: it lights a card by its (bent) normal the way the page's rasteriser does. Cycles also asks the card's real face to look at the sun, and renders these crowns far darker than the page will.
    sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 32; sc.eevee.use_shadows = True; sc.eevee.use_raytracing = False
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.render.image_settings.file_format = 'PNG'
    sc.render.film_transparent = False; sc.render.image_settings.color_mode = 'RGB'
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; nt = wd.node_tree; bg = next(x for x in nt.nodes if x.type == 'BACKGROUND'); sc.world = wd
    # a plain sky: pale at the horizon, blue above (a gradient, so the silhouette reads everywhere)
    tc = nt.nodes.new('ShaderNodeTexCoord'); sx = nt.nodes.new('ShaderNodeSeparateXYZ'); rp = nt.nodes.new('ShaderNodeValToRGB'); mp = nt.nodes.new('ShaderNodeMath'); mp.operation = 'MULTIPLY_ADD'; mp.inputs[1].default_value = .5; mp.inputs[2].default_value = .5
    nt.links.new(tc.outputs['Generated'], sx.inputs[0]); nt.links.new(sx.outputs['Z'], mp.inputs[0]); nt.links.new(mp.outputs[0], rp.inputs[0])
    e = rp.color_ramp.elements; e[0].position = .47; e[0].color = (.075, .09, .05, 1); e[1].position = .9; e[1].color = (.15, .32, .70, 1); h = e.new(.505); h.color = (.62, .74, .86, 1)  # below the horizon: the light the ground sends back up, not sky
    nt.links.new(rp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.15
    el, az = math.radians(sun_el), math.radians(sun_az); D = Vector((math.cos(el) * math.sin(az), -math.cos(el) * math.cos(az), math.sin(el)))
    sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = 4.2; sl.angle = .0093; sl.color = (1, .955, .89); so = bpy.data.objects.new('sun', sl); so.rotation_euler = D.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(so)
    bpy.ops.mesh.primitive_plane_add(size=600); gr = bpy.context.object; gr.name = 'stage_ground'; gr.location.z = ground; gm = bpy.data.materials.new('g'); gm.use_nodes = True; b = gm.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.13, .16, .08, 1); b.inputs['Roughness'].default_value = .95; gr.data.materials.append(gm)
    if person:  # 1.8 m of person, for scale, 1.2 m off the plant's edge
        bpy.ops.mesh.primitive_cylinder_add(radius=.2, depth=1.8, vertices=12); p = bpy.context.object; p.name = 'stage_person_1p8m'; p.location = (hi.x + 1.2, lo.y - .3 if lo.y < -1 else -1.2, .9 + ground)
        pm = bpy.data.materials.new('p'); pm.use_nodes = True; pm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.75, .72, .68, 1); p.data.materials.append(pm)
    return sc

def shoot(sc, name, pos, look, fov_deg, res, path, ortho=None, border=None):
    cam = bpy.data.cameras.new(name); co = bpy.data.objects.new(name, cam); sc.collection.objects.link(co); co.location = pos
    co.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(fov_deg); cam.clip_end = 2000
    if ortho: cam.type = 'ORTHO'; cam.ortho_scale = ortho
    sc.camera = co; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    sc.render.use_border = border is not None; sc.render.use_crop_to_border = border is not None
    if border: sc.render.border_min_x, sc.render.border_min_y, sc.render.border_max_x, sc.render.border_max_y = border
    sc.render.filepath = path; t = time.time(); bpy.ops.render.render(write_still=True); log('still', os.path.basename(path), res, '%.1fs' % (time.time() - t))

def stills(sc, key, lo, hi, views=(0, 90, 180, 270), res=(480, 600), far=(40, 120), top=True, eye=None, fit=1.12, ground_z=0.):
    """Four views round the plant (the sun stays put), one from straight above, and the 40 m / 120 m views at the pixel size of a 1400x900 page with a 40 degree lens."""
    c = (lo + hi) / 2; z0 = min(lo.z, 0) if lo.z > -.5 else lo.z; H = hi.z - z0; R = max(hi.x - lo.x, hi.y - lo.y) / 2; fov = 30.
    d = max(H / 2 / math.tan(math.radians(fov / 2)), R / (res[0] / res[1]) / math.tan(math.radians(fov / 2))) * fit + R
    for a in views:
        A = math.radians(a); pos = (c.x + d * math.sin(A), c.y - d * math.cos(A), z0 + (H * .42 if eye is None else eye))
        shoot(sc, 'v%d' % a, pos, (c.x, c.y, z0 + H * .5), fov, res, TMP + '%s_v%03d.png' % (key, a))
    if top:
        shoot(sc, 'top', (c.x, c.y, hi.z + 30), (c.x, c.y, 0), 30, (res[0], res[0]), TMP + key + '_top.png', ortho=max(hi.x - lo.x, hi.y - lo.y) * 1.25 + 1)
    cz = (ground_z if ground_z else 0.) + 3.
    for D in far:  # page: 1400 x 900, 40 degrees high; camera 3 m up; only the patch round the plant is rendered, at page pixels
        f = 900 / 2 / math.tan(math.radians(20)); ph = (H + 2) * f / D; pw = (2 * R + 3) * f / D; cy = .5 + ((z0 + H / 2 - cz) * f / D) / 900
        bw = min(.49, pw / 1400 / 2 + .012); bh = min(.49, ph / 900 / 2 + .012); cy = min(max(cy, bh), 1 - bh)
        shoot(sc, 'far%d' % D, (c.x + D * math.sin(math.radians(25)), c.y - D * math.cos(math.radians(25)), cz), (c.x, c.y, cz), 40, (1400, 900), TMP + '%s_far%03d.png' % (key, D), border=(.5 - bw, cy - bh, .5 + bw, cy + bh))

def finish(key, geo, atlas_png, notes, rough=.85, opaque=False, eye=None, res=(480, 600), fit=1.12, person=True, views=(0, 90, 180, 270), double=True, tex_px=1024, ground=0.):
    st = write_glb(OUT + key + '.glb', geo, atlas_png, key, rough=rough, opaque=opaque, extras=notes, double=double)
    ob, lo, hi, tris = load_asset(OUT + key + '.glb', rough, opaque, double); assert tris == st['triangles'], (tris, st['triangles'])
    st['reimport_ok'] = True; st['atlas'] = os.path.basename(atlas_png); st['texture_px'] = [tex_px, tex_px]; st['double_sided'] = bool(double); st['alpha_test'] = not opaque; st['roughness'] = rough; st.update(notes)
    bpy.ops.wm.save_as_mainfile(filepath=OUT + key + '.blend', compress=True); st['blend_bytes'] = os.path.getsize(OUT + key + '.blend')
    sc = stage(ob, lo, hi, person=person, ground=ground); stills(sc, key, lo, hi, eye=eye, res=res, fit=fit, views=views, ground_z=ground)
    json.dump(st, open(OUT + key + '.json', 'w'), indent=1); log('done', key); return st
