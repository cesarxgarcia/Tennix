# Tennix · dream · a coat of real leaves on the greens round the clubhouse (asset garden_left: lumps with a leaf picture on them, smeared up close).
# Short twigs of real leaves (two triangles each) all over the faces the court can see: dense by the house and on the terraces, larger and fewer on the hill mass behind; light path-traced into their corners.
#   Blender -b --factory-startup --python coat.py -- [spp] [twigs a m2 near] [twigs a m2 behind]
import bpy, sys, math, numpy as np
S = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build'; sys.path.insert(0, S + '/land'); sys.path.insert(0, S + '/page/tools')
from common import reset, light, cycles, M, mesh_np
import export
from dpk import Dpk
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; A = sys.argv[sys.argv.index('--') + 1:]; SPP = int(A[0]) if len(A) > 0 else 128; RHO = float(A[1]) if len(A) > 1 else 18.0; RHO2 = float(A[2]) if len(A) > 2 else 6.5
sc = reset(); rng = np.random.default_rng(31)
B = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
d = Dpk(V + 'trees/garden_left_real.dpk'); P = d.pos(0); I = d.A[0]['i'].reshape(-1, 3).astype(np.int64); N = d.A[0]['n'].reshape(-1, 3).astype(np.float64); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
T = P[I]; fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ar = np.linalg.norm(fn, axis=1) / 2; cen = T.mean(1); up = fn[:, 1] / np.maximum(2 * ar, 1e-9)
nn_ = fn / np.maximum(2 * ar, 1e-9)[:, None]; face = np.zeros(len(I), bool)
for c in ((2.3, 1.25, 6.84), (0, 3, -10), (0, 8, 15), (-4, 1.5, 12)):                               # faces some camera of the loop can see
    v = np.array(c) - cen; v /= np.linalg.norm(v, axis=1, keepdims=True); face |= (nn_ * v).sum(1) > -.15
zz = np.clip((cen[:, 2] + 30) / 3, 0, 1) * np.clip((9 - cen[:, 2]) / 4, 0, 1)                        # the stretch by the house, thinning out at its two ends
near = cen[:, 0] > -23.5; mid = (~near) & (cen[:, 0] > -33)
n = rng.poisson(ar * face * zz * (RHO * near + RHO2 * mid)); ti = np.repeat(np.arange(len(I)), n); NS = len(ti); big = np.where(near[ti], 1., 1.4)
r1 = np.sqrt(rng.uniform(0, 1, NS)); r2 = rng.uniform(0, 1, NS); w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
C0 = (T[ti] * w[:, :, None]).sum(1); Nn = (N[I[ti]] * w[:, :, None]).sum(1); Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
K = 7                                                                                               # leaves a spray
dr = Nn + .5 * rng.normal(0, 1, (NS, 3)) + (0, .25, 0); dr /= np.linalg.norm(dr, axis=1, keepdims=True); Ls = rng.uniform(.08, .34, NS) * big
t = np.linspace(0, 1, K)[None, :] + rng.uniform(-.05, .05, (NS, K))
C = (C0[:, None] + dr[:, None] * (Ls[:, None] * t)[..., None] + rng.normal(0, .05, (NS, K, 3))).reshape(-1, 3); NL = len(C)
Nr = np.repeat(Nn, K, 0); Dr = np.repeat(dr, K, 0)
nl = .8 * Nr + (0, .3, 0) + .55 * rng.normal(0, 1, (NL, 3)); nl /= np.linalg.norm(nl, axis=1, keepdims=True)
a = Dr * .6 + rng.normal(0, 1, (NL, 3)); a -= nl * (a * nl).sum(1, keepdims=True); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(nl, a)
L = (rng.uniform(.16, .24, NL) * np.repeat(big, K))[:, None]; W = L * .62
vs = np.stack([C - a * L / 2, C + b * W / 2 - a * L * .08 + nl * W * .15, C + a * L / 2, C - b * W / 2 - a * L * .08 + nl * W * .15], 1).reshape(-1, 3)
i0 = np.arange(NL)[:, None] * 4; fs = np.concatenate([i0 + (0, 2, 1), i0 + (0, 3, 2)]).astype(np.int32)
flip = (np.cross(vs[fs[:NL, 1]] - vs[fs[:NL, 0]], vs[fs[:NL, 2]] - vs[fs[:NL, 0]]) * nl).sum(1) < 0; m_ = np.concatenate([flip, flip]); fs[m_] = fs[m_][:, ::-1]   # front = the side that shows
ph = np.random.default_rng(11).uniform(0, 6.28, 6); patch = np.sin(.31 * C[:, 0] + .9 * C[:, 1] + ph[0]) * np.sin(.23 * C[:, 2] + ph[1]) + .6 * np.sin(.71 * C[:, 2] + .5 * C[:, 0] + ph[2])
alb = np.array([.058, .112, .036]) * np.exp(rng.normal(0, .2, (NL, 1))) * (1 + .12 * rng.normal(0, 1, (NL, 3))) * (1 + .16 * patch)[:, None]; alb = alb * (1 + np.array([.10, -.02, .14]) * patch[:, None])
young = rng.uniform(0, 1, NL) < .06; alb[young] = alb[young] * .4 + np.array([.10, .16, .04]) * .6
lm = M('leaf'); at = lm.n('ShaderNodeAttribute'); at.attribute_name = 'alb'; df = lm.n('ShaderNodeBsdfDiffuse'); tr = lm.n('ShaderNodeBsdfTranslucent'); mx = lm.n('ShaderNodeMixShader'); mx.inputs[0].default_value = .22
lm.l(at.outputs['Color'], df.inputs['Color']); lm.l(lm.mix(.45, at.outputs['Color'], (.10, .15, .03, 1)), tr.inputs['Color']); lm.l(df.outputs[0], mx.inputs[1]); lm.l(tr.outputs[0], mx.inputs[2]); lm.l(mx.outputs[0], lm.o.inputs[0])
fr = mesh_np('garden_left_coat', B(vs), fs, lm.m, smooth=False, attrs={'alb': np.repeat(np.clip(alb, 0, 1), 4, 0)}, sc=sc); print('TWIGS', NS, 'LEAVES', NL, 'tris', len(fs), 'on %.0f m2' % (ar * face * zz * (near | mid)).sum())
# what stands round them, for the light: the crowns themselves (as dark leaf mass), the hill, the walls, the ground
cm = M('crowns'); cm.b.inputs['Base Color'].default_value = (.030, .055, .020, 1); cm.b.inputs['Roughness'].default_value = 1; mesh_np('crowns', B(P), I.astype(np.int32), cm.m, smooth=True, sc=sc)
def ctx(f, colr):
    try: c = Dpk(V + f)
    except Exception as e: print('no context', f, e); return
    m = M('ctx_' + f.split('/')[-1]); m.b.inputs['Base Color'].default_value = colr + (1,); m.b.inputs['Roughness'].default_value = 1
    for j in range(len(c.head['meshes'])): mesh_np('ctx_%s_%d' % (f.split('/')[-1], j), B(c.pos(j)), c.A[j]['i'].reshape(-1, 3).astype(np.int32), m.m, smooth=False, sc=sc)
ctx('r2/hillside_club.dpk', (.10, .13, .07)); ctx('r2/wall_left_club.dpk', (.36, .33, .27)); ctx('r2/upper_land.dpk', (.10, .13, .07))
g1 = M('ground'); g1.b.inputs['Base Color'].default_value = (.30, .29, .22, 1); g1.b.inputs['Roughness'].default_value = 1; mesh_np('ground', B(np.array([(-120, -.02, -120), (120, -.02, -120), (120, -.02, 120), (-120, -.02, 120.)])), [(0, 1, 2, 3)], g1.m, smooth=False, sc=sc)
light(sc); cycles(sc, SPP, 64, 64); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False
def pick(o):
    for x in sc.objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
w_ = M('white'); w_.b.inputs['Base Color'].default_value = (1, 1, 1, 1); w_.b.inputs['Roughness'].default_value = 1; ro = mesh_np('ref', [(300, 300, 80), (302, 300, 80), (302, 302, 80), (300, 302, 80)], [(0, 1, 2, 3)], w_.m, smooth=False, sc=sc)
ca = ro.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); pick(ro); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); c_ = np.empty(16, np.float32); ca.data.foreach_get('color', c_); Wl = c_.reshape(-1, 4)[:, :3].mean(0); print('WHITE LEVEL', Wl)
ca = fr.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); fr.data.color_attributes.active_color = ca; fr.data.color_attributes.render_color_index = 0; pick(fr)
bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION'}, target='VERTEX_COLORS')
c_ = np.empty(len(ca.data) * 4, np.float32); ca.data.foreach_get('color', c_); c_ = c_.reshape(-1, 4); r_ = c_[:, :3] / Wl; print('BAKED mean ratio %.4f p50 %.4f p99 %.4f' % (r_.mean(), np.median(r_[:, 1]), np.percentile(r_, 99)))
c_[:, :3] = np.clip(r_ * 4, 0, 1); c_[:, 3] = 1; ca.data.foreach_set('color', c_.ravel())
vm = M('coat_v'); vm.b.inputs['Base Color'].default_value = (1, 1, 1, 1); vm.m['dream'] = 'baked'; vm.m['dream_gain'] = .5; vm.m['dream_twoSided'] = 1
me = fr.data; me.materials.clear(); me.materials.append(vm.m); me.update()
export.pack('garden_left_coat', [fr], V + 'trees/', tex=64, q=80)
