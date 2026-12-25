# Tennix · dream · vines on the court fence: real leaves (each one two triangles) climbing the corners and a few posts, a dark core behind
# them, woody stems; light path-traced into the corners' colours.   Blender -b --factory-startup --python vines.py -- bake [spp] [leaves a m2]
import bpy, sys, math, numpy as np
S = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build'; sys.path.insert(0, S + '/land'); sys.path.insert(0, S + '/page/tools')
from common import reset, light, cycles, M, mesh_np
import export
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; A = sys.argv[sys.argv.index('--') + 1:]; SPP = int(A[1]) if len(A) > 1 else 128; RHO = float(A[2]) if len(A) > 2 else 380.
sc = reset(); rng = np.random.default_rng(11)
XF, ZF, TOP = 9.20, 18.34, 3.15; LX, LZ = 2 * XF, 2 * ZF; PER = 2 * (LX + LZ)
def at(s):   # the fence line: perimeter metres from the far-left corner, along the far end first -> point (x, z), outward normal, along
    s = np.mod(s, PER); x = np.empty_like(s); z = np.empty_like(s); nx = np.zeros_like(s); nz = np.zeros_like(s); ax = np.zeros_like(s); az = np.zeros_like(s)
    a = s < LX; x[a] = -XF + s[a]; z[a] = -ZF; nz[a] = -1; ax[a] = 1
    b = (s >= LX) & (s < LX + LZ); x[b] = XF; z[b] = -ZF + (s[b] - LX); nx[b] = 1; az[b] = 1
    c = (s >= LX + LZ) & (s < 2 * LX + LZ); x[c] = XF - (s[c] - LX - LZ); z[c] = ZF; nz[c] = 1; ax[c] = -1
    d = s >= 2 * LX + LZ; x[d] = -XF; z[d] = ZF - (s[d] - 2 * LX - LZ); nx[d] = -1; az[d] = -1
    return x, z, nx, nz, ax, az
# the growths: (where on the line, reach back, reach on, height, kind)
SR = lambda z: LX + (z + ZF); SL = lambda z: 2 * LX + LZ + (ZF - z)
CLUMPS = [(LX, 4.2, 6.4, 3.12, 'corner'), (LX + LZ, 3.2, 2.6, 2.7, 'corner'), (2 * LX + LZ, 2.0, 3.0, 2.3, 'corner'), (SL(9.15), .30, 1.3, 3.0, 'climb'), (0., 1.6, 1.4, 1.7, 'corner'),
          # smaller ones at posts, so the big growths do not stand alone (his word 12-25); low, so the lake stays open
          (SR(-9.17), .24, .55, 1.30, 'creep'), (SR(-3.06), .30, .95, 2.10, 'creep'), (SR(3.06), .26, .70, 1.60, 'creep'), (3.07, .22, .45, 1.00, 'creep'), (6.13, .26, .65, 1.50, 'creep'), (SL(-9.17), .30, .90, 2.00, 'creep'), (SL(-3.06), .25, .60, 1.40, 'creep')]
def strands(s0, wb, wf, H):   # a creeper: a few shoots from one root, each wandering its own way up the mesh and thinning out (no two alike: the seed is the place)
    r = np.random.default_rng(int(abs(s0) * 1000) + 7); n = int(r.integers(3, 6)); out = []
    for i in range(n):
        Hi = H * (1. if i == 0 else r.uniform(.35, .9)); out.append((r.uniform(-.06, .06), r.uniform(-1, 1) * wf / max(Hi, .3), Hi, wb * r.uniform(.7, 1.15), r.uniform(0, 6.28), r.uniform(.05, .13)))
    return out
ph = rng.uniform(0, 6.28, 16)
def nz1(s, y, k=0): return (np.sin(1.7 * s + ph[k]) * np.sin(2.3 * y + ph[k + 1]) + .6 * np.sin(4.1 * s + 3.3 * y + ph[k + 2]) + .35 * np.sin(9.3 * s + ph[k + 3]) * np.sin(8.1 * y + ph[k + 4])) / 1.6
def nlo(s, k=0): return (np.sin(.9 * s + ph[k]) + .6 * np.sin(2.1 * s + ph[k + 1]) + .35 * np.sin(4.7 * s + ph[k + 2]) + .2 * np.sin(9.9 * s + ph[k + 3])) / 1.7
def cover(s, y):
    out = np.zeros_like(s)
    for (s0, wb, wf, H, kind) in CLUMPS:
        d = np.mod(s - s0 + PER / 2, PER) - PER / 2
        if kind == 'corner':
            w = np.where(d < 0, wb, wf); u = np.abs(d) / w; h = H * np.clip(1 - u ** 2.6, 0, 1) * (1 + .07 * nlo(s, 0) * np.clip(u * 3, 0, 1)); v = 1 - y / np.maximum(h, 1e-3)
            if False:   # runners (taken out: the ragged edge broke them into tufts that hung in the air) along the top rail and hanging from it, past the body of the growth
                reach = np.clip(1 - (u - .85) / .9, 0, 1) * (u > .85); drop = .55 * reach ** 1.6 * (.65 + .35 * np.clip(.5 + .7 * nlo(s * 2.3, 4), 0, 1)); v = np.maximum(v, np.where(reach > 0, np.minimum((y - (TOP - drop)) / np.maximum(drop, .05), (TOP + .18 - y) / .2) * .8, -1))
        elif kind == 'creep':
            yy_ = np.clip(y / H, 0, 1); wc_ = wb * (1 - .55 * yy_ ** 1.3) * (1 + .32 * nlo(y * 4.3 + s0, 2))                      # a leafy body hugging the post, narrowing upward
            v = np.minimum(1 - np.abs(d - .07 * np.sin(2.6 * y + s0)) / np.maximum(wc_, .04), (H * .8 - y) / .22)
            v = np.maximum(v, np.minimum(1 - (d / (wb * 2.3)) ** 2, (.18 * H + .14 - y) / .14))                       # the skirt at the root
            for (o_, k_, Hi, wi, p_, a_) in strands(s0, wb, wf, H):
                c_ = o_ + k_ * y + a_ * np.sin(3.1 * y / max(Hi, .3) * 2 + p_) * np.clip(y / .3, 0, 1); w_ = .6 * wi * (1 - .62 * np.clip(y / Hi, 0, 1)) * (1 + .3 * nlo(y * 5 + p_, 2))
                v = np.maximum(v, np.minimum(1 - np.abs(d - c_) / np.maximum(w_, .03), (Hi - y) / .16))
        else:
            w = (wb + .14 * nlo(y * 2.2, 2)); v = np.minimum(1 - np.abs(d) / np.maximum(w, .05), (H - y) / .25)
            reach = np.clip(1 - np.abs(d) / wf, 0, 1); drop = .15 + .75 * np.clip(.5 + .7 * nlo(s * 2.9, 5), 0, 1) * reach ** .6; v = np.maximum(v, np.where(reach > 0, np.minimum((y - (TOP - drop)) / np.maximum(drop, .05), (TOP + .2 - y) / .2) * .8, -1))
        c = np.clip(v * 3.2, 0, 1); c = c * (nz1(s, y, 2) > -.55 - 2.2 * v)        # ragged, with holes only near the edge
        out = np.maximum(out, np.where((y >= 0) & (v > 0), c, 0))
    return out
B = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
def world(s, y, off):
    x, z, nx, nz, ax, az = at(s); return np.stack([x + nx * off, y, z + nz * off], -1), np.stack([nx, 0 * nx, nz], -1), np.stack([ax, 0 * ax, az], -1)
# ---- the leaves
cs, cy = [], []
for (s0, wb, wf, H, kind) in CLUMPS:
    lo_ = wf if kind == 'creep' else wb; n = int((lo_ + wf + .6) * (H + .3) * RHO * 2 * 1.0); s = rng.uniform(s0 - lo_ - .3, s0 + wf + .3, n); y = rng.uniform(.02, H + .25, n); c = cover(s, y); keep = rng.uniform(0, 1, n) < c ** .7; cs.append(s[keep]); cy.append(y[keep])
s = np.concatenate(cs); y = np.concatenate(cy); NL = len(s); c = cover(s, y)
side = np.where(rng.uniform(0, 1, NL) < .55, 1., -1.); off = side * (.025 + np.abs(rng.normal(0, .075, NL)) * (.35 + .65 * c)); P, No, Al = world(s + rng.normal(0, .02, NL), y, off)
P[:, 1] = np.minimum(P[:, 1], TOP + .32)
Nn = No * side[:, None]; nl = Nn + .75 * rng.normal(0, 1, (NL, 3)) + (0, .25, 0); nl /= np.linalg.norm(nl, axis=1, keepdims=True); nl *= np.where((nl * Nn).sum(1) < 0, -1, 1)[:, None]
a = np.cross(nl, np.cross(nl, (0, -1., 0)) + .7 * rng.normal(0, 1, (NL, 3))); a = np.cross(np.cross(nl, (0, -1., 0) + .6 * rng.normal(0, 1, (NL, 3))), nl); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(nl, a)   # the tip hangs down, loosely
L = rng.uniform(.065, .095, NL)[:, None]; W = L * .8
vs = np.stack([P - a * L * .42, P + b * W / 2 - a * L * .12 + nl * W * .12, P + a * L * .58, P - b * W / 2 - a * L * .12 + nl * W * .12], 1).reshape(-1, 3)
i0 = np.arange(NL)[:, None] * 4; fs = np.concatenate([i0 + (0, 2, 1), i0 + (0, 3, 2)]).astype(np.int32)
flip = (np.cross(vs[1::4] - vs[0::4], vs[2::4] - vs[0::4]) * nl).sum(1) > 0     # front face = the side the leaf shows: a bake lights the front of what it hits
fs2 = fs.copy(); m_ = np.concatenate([flip, flip]); fs2[m_] = fs[m_][:, ::-1]; fs = fs2
young = rng.uniform(0, 1, NL) < .07; alb = np.array([.072, .140, .046]) * np.exp(rng.normal(0, .22, (NL, 1))) * (1 + .12 * rng.normal(0, 1, (NL, 3))); alb[young] = alb[young] * .4 + np.array([.13, .21, .055]) * .6
dead = rng.uniform(0, 1, NL) < .006; alb[dead] = (.12, .085, .04)
lm = M('leaf'); atn = lm.n('ShaderNodeAttribute'); atn.attribute_name = 'alb'; df = lm.n('ShaderNodeBsdfDiffuse'); tr = lm.n('ShaderNodeBsdfTranslucent'); mx = lm.n('ShaderNodeMixShader'); mx.inputs[0].default_value = .22
lm.l(atn.outputs['Color'], df.inputs['Color']); lm.l(lm.mix(.45, atn.outputs['Color'], (.10, .15, .03, 1)), tr.inputs['Color']); lm.l(df.outputs[0], mx.inputs[1]); lm.l(tr.outputs[0], mx.inputs[2]); lm.l(mx.outputs[0], lm.o.inputs[0])
# ---- the dark core on the fence's own plane, where the growth is thick
gs, gy = np.meshgrid(np.arange(0, PER, .14), np.arange(0, TOP + .2, .14), indexing='ij'); ok = cover(gs + .07, gy + .07) > .97
for (ds_, dy_) in ((.26, 0), (-.26, 0), (0, .26), (0, -.2), (.2, .2), (-.2, .2)): ok &= cover(gs + .07 + ds_, np.maximum(gy + .07 + dy_, .03)) > .9   # only deep inside: the edge is leaves alone
qs, qy = gs[ok], gy[ok]
cv = []; cf = []
for k, (ds, dy) in enumerate(((0, 0), (.14, 0), (.14, .14), (0, .14))): cv.append(world(qs + ds, np.minimum(qy + dy, TOP + .05), 0.)[0])
cv = np.stack(cv, 1).reshape(-1, 3); j0 = np.arange(len(qs))[:, None] * 4; cf = np.concatenate([j0 + (0, 1, 2), j0 + (0, 2, 3)]).astype(np.int32)
# ---- stems: a few woody runs up each growth
sv, sf = [], []
def tube(pts, r):
    pts = np.array(pts); n = 5
    for i in range(len(pts) - 1):
        p, q = pts[i], pts[i + 1]; d = q - p; d /= np.linalg.norm(d); u = np.cross(d, (1, 0, .3)); u /= np.linalg.norm(u); w = np.cross(d, u); k = len(sv)
        for t_, c_ in ((0, p), (1, q)):
            for j in range(n): an = 2 * math.pi * j / n; sv.append(c_ + r * (math.cos(an) * u + math.sin(an) * w))
        for j in range(n): sf.append((k + j, k + (j + 1) % n, k + n + (j + 1) % n)); sf.append((k + j, k + n + (j + 1) % n, k + n + j))
for (s0, wb, wf, H, kind) in CLUMPS:
    for q in range(4 if kind == 'corner' else 2):
        ss = s0 + rng.uniform(-.12, .12); sd = rng.uniform(-1, 1) * (.35 if kind == 'corner' else .05); yy = np.linspace(0, H * rng.uniform(.6, .85), 9); wig = np.cumsum(rng.normal(0, .05, 9))
        pts = world(ss + sd * yy + wig, yy, rng.choice((-1, 1)) * .035 + 0 * yy)[0]; tube(pts, rng.uniform(.014, .024))
sv = np.array(sv); sf = np.array(sf, np.int32)
allv = np.concatenate([vs, cv, sv]); allf = np.concatenate([fs, cf + len(vs), sf + len(vs) + len(cv)])
alb_v = np.concatenate([np.repeat(np.clip(alb, 0, 1), 4, 0), np.tile((.010, .016, .008), (len(cv), 1)), np.tile((.075, .058, .042), (len(sv), 1))])
vines = mesh_np('vines', B(allv), allf, lm.m, smooth=False, attrs={'alb': alb_v}, sc=sc); print('LEAVES', NL, 'core quads', len(qs), 'tris', len(allf))
# ---- what stands round it, for the light
def ctx(name, rgb, quad): m = M(name); m.b.inputs['Base Color'].default_value = tuple(rgb) + (1,); m.b.inputs['Roughness'].default_value = 1; return mesh_np(name, B(np.array(quad, float)), [(0, 1, 2, 3)], m.m, smooth=False, sc=sc)
ctx('ground', (.28, .24, .19), [(-90, 0, -90), (90, 0, -90), (90, 0, 90), (-90, 0, 90)])
hm = M('hedge'); hm.b.inputs['Base Color'].default_value = (.03, .06, .02, 1)
for q in ([(11.4, 0, -15.4), (11.4, 2.2, -15.4), (11.4, 2.2, 21.7), (11.4, 0, 21.7)], [(11.4, 2.2, -15.4), (12.9, 2.2, -15.4), (12.9, 2.2, 21.7), (11.4, 2.2, 21.7)]): mesh_np('hedge', B(np.array(q, float)), [(0, 1, 2, 3)], hm.m, smooth=False, sc=sc)
light(sc); cycles(sc, SPP, 64, 64); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False
def pick(o):
    for x in sc.objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
w = M('white'); w.b.inputs['Base Color'].default_value = (1, 1, 1, 1); w.b.inputs['Roughness'].default_value = 1; ro = mesh_np('ref', [(300, 300, 80), (302, 300, 80), (302, 302, 80), (300, 302, 80)], [(0, 1, 2, 3)], w.m, smooth=False, sc=sc)
ca = ro.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); pick(ro); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); c_ = np.empty(16, np.float32); ca.data.foreach_get('color', c_); Wl = c_.reshape(-1, 4)[:, :3].mean(0); print('WHITE LEVEL', Wl)
ca = vines.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); vines.data.color_attributes.active_color = ca; vines.data.color_attributes.render_color_index = 0; pick(vines)
bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION'}, target='VERTEX_COLORS')
c_ = np.empty(len(ca.data) * 4, np.float32); ca.data.foreach_get('color', c_); c_ = c_.reshape(-1, 4); r_ = c_[:, :3] / Wl; print('BAKED mean ratio %.4f p50 %.4f p99 %.4f' % (r_.mean(), np.median(r_[:, 1]), np.percentile(r_, 99)))
c_[:, :3] = np.clip(r_ * 4, 0, 1); c_[:, 3] = 1; ca.data.foreach_set('color', c_.ravel())
vm = M('vines_v'); vm.b.inputs['Base Color'].default_value = (1, 1, 1, 1); vm.m['dream'] = 'baked'; vm.m['dream_gain'] = .5; vm.m['dream_twoSided'] = 1
me = vines.data; me.materials.clear(); me.materials.append(vm.m); me.update()
export.pack('vines', [vines], V + 'trees/', tex=64, q=80)
