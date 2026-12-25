# Tennix · dream · the left-side planting (old asset garden_left: leaf cards that read as pale slabs) redone the hedge's way:
# real leaves scattered on the SAME shapes in the same places, path-traced, and that picture baked onto the old shapes for the page.
#   Blender -b --factory-startup --python releaf.py -- [spp] [tex]
import bpy, sys, math, numpy as np
S = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build'; sys.path.insert(0, S + '/land'); sys.path.insert(0, S + '/page/tools')
from common import reset, light, cycles, M, mesh_np
import export
from dpk import Dpk
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; A = sys.argv[sys.argv.index('--') + 1:]; SPP = int(A[0]) if len(A) > 0 else 96; TEX = int(A[1]) if len(A) > 1 else 4096
sc = reset(); rng = np.random.default_rng(11)
B = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)                                                              # page -> Blender (points and directions)
d = Dpk(S + '/src/garden_left_club.dpk'); P = d.pos(0); I = d.A[0]['i'].reshape(-1, 3).astype(np.int64); N = d.A[0]['n'].reshape(-1, 3).astype(np.float64); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
# the old asset's loose leaf cards (single squares standing on the hill: as solid shapes they read as blocks on the skyline) become round shrubs of the same size at the same spots
from dpk import parts
pc = parts(P, I); uu, cc = np.unique(pc, return_counts=True); small = np.isin(pc, uu[cc < 20]); keep = I[~small]; used = np.unique(keep); remap = -np.ones(len(P), np.int64); remap[used] = np.arange(len(used))
NP_, NN_, NI_ = [P[used]], [N[used]], [remap[keep]]; nv = len(used); SEG, RNG = 7, 4; th = np.linspace(0, 2 * math.pi, SEG, endpoint=False); phi = np.linspace(.12, math.pi - .5, RNG)   # a dome down to a little under its middle
for k in uu[cc < 20]:
    q = P[np.unique(I[pc == k])]; lo, hi = q.min(0), q.max(0); r = max(hi[0] - lo[0], hi[2] - lo[2]) * .5 * rng.uniform(.62, .8); ry = (hi[1] - lo[1]) * rng.uniform(.55, .7); c0 = np.array([(lo[0] + hi[0]) / 2, lo[1] + ry * .35, (lo[2] + hi[2]) / 2])
    if r < .12 or ry < .12: continue
    TH, PH = np.meshgrid(th + rng.uniform(0, 1), phi, indexing='xy'); lump = 1 + .13 * rng.normal(0, 1, TH.shape); dn = np.stack([np.sin(PH) * np.cos(TH), np.cos(PH), np.sin(PH) * np.sin(TH)], -1)
    pts = np.concatenate([[c0 + (0, ry, 0)], (c0 + dn * lump[..., None] * (r, ry, r)).reshape(-1, 3)]); nn = np.concatenate([[(0, 1, 0)], (dn / (r, ry, r)).reshape(-1, 3)]); nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    f = [(0, 1 + (j + 1) % SEG, 1 + j) for j in range(SEG)] + [t for i in range(RNG - 1) for j in range(SEG) for t in ((1 + i * SEG + j, 1 + i * SEG + (j + 1) % SEG, 1 + (i + 1) * SEG + (j + 1) % SEG), (1 + i * SEG + j, 1 + (i + 1) * SEG + (j + 1) % SEG, 1 + (i + 1) * SEG + j))]
    NP_.append(pts); NN_.append(nn); NI_.append(np.array(f) + nv); nv += len(pts)
P, N, I = np.concatenate(NP_), np.concatenate(NN_), np.concatenate(NI_); print('SHRUBS', len(NP_) - 1, 'tris now', len(I))
T = P[I]; fn0 = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); bad = (fn0 * N[I[:, 0]]).sum(1) < 0; I[bad] = I[bad][:, ::-1]; print('flipped', int(bad.sum()))
T = P[I]; fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ar = np.linalg.norm(fn, axis=1) / 2; cen = T.mean(1)
near = (cen[:, 0] > -23.5) & (cen[:, 2] > -30)                                                                              # the clipped terrace hedges by the court; the rest is the planting up the hill and at the far end
dens = np.where(near, 2000., 450.); n = rng.poisson(ar * dens); ti = np.repeat(np.arange(len(I)), n); NL = len(ti); big = ~near[ti]
r1 = np.sqrt(rng.uniform(0, 1, NL)); r2 = rng.uniform(0, 1, NL); w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
C0 = (T[ti] * w[:, :, None]).sum(1); Nn = (N[I[ti]] * w[:, :, None]).sum(1); Nn /= np.maximum(np.linalg.norm(Nn, axis=1, keepdims=True), 1e-9)
L = np.where(big, rng.uniform(.13, .18, NL), rng.uniform(.060, .080, NL))[:, None]; W = L * .52
dd = (.12 - np.abs(rng.normal(0, .55, NL))) * L[:, 0]; C = C0 + Nn * dd[:, None]
nl = Nn + .9 * rng.normal(0, 1, (NL, 3)); nl /= np.linalg.norm(nl, axis=1, keepdims=True); nl *= np.where((nl * Nn).sum(1) < 0, -1, 1)[:, None]
a = np.cross(nl, rng.normal(0, 1, (NL, 3)) + (0, .6, 0)); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(nl, a)
vs = np.stack([C - a * L / 2, C + b * W / 2 - a * L * .08 + nl * W * .15, C + a * L / 2, C - b * W / 2 - a * L * .08 + nl * W * .15], 1).reshape(-1, 3)
i0 = np.arange(NL)[:, None] * 4; fs = np.concatenate([i0 + (0, 2, 1), i0 + (0, 3, 2)]).astype(np.int32)
ph = rng.uniform(0, 6.28, 6); patch = np.sin(.31 * C0[:, 0] + .9 * C0[:, 1] + ph[0]) * np.sin(.23 * C0[:, 2] + ph[1]) + .6 * np.sin(.71 * C0[:, 2] + .5 * C0[:, 0] + ph[2])   # slow drift in the green from plant to plant
alb = np.array([.058, .112, .036]) * np.exp(rng.normal(0, .2, (NL, 1))) * (1 + .12 * rng.normal(0, 1, (NL, 3))) * (1 + .16 * patch)[:, None]
alb[big] = alb[big] * (1 + np.array([.10, -.02, .14]) * patch[big, None])                                                    # the hill planting leans olive in places, bluer in others
young = rng.uniform(0, 1, NL) < .05; alb[young] = alb[young] * .4 + np.array([.10, .16, .04]) * .6; dead = rng.uniform(0, 1, NL) < .008; alb[dead] = (.11, .085, .04)
lm = M('leaf'); at = lm.n('ShaderNodeAttribute'); at.attribute_name = 'alb'; df = lm.n('ShaderNodeBsdfDiffuse'); tr = lm.n('ShaderNodeBsdfTranslucent'); mx = lm.n('ShaderNodeMixShader'); mx.inputs[0].default_value = .22
lm.l(at.outputs['Color'], df.inputs['Color']); lm.l(lm.mix(.45, at.outputs['Color'], (.10, .15, .03, 1)), tr.inputs['Color']); lm.l(df.outputs[0], mx.inputs[1]); lm.l(tr.outputs[0], mx.inputs[2]); lm.l(mx.outputs[0], lm.o.inputs[0])
leaves = mesh_np('leaves', B(vs), fs, lm.m, smooth=False, attrs={'alb': np.repeat(np.clip(alb, 0, 1), 4, 0)}, sc=sc); print('LEAVES', NL, 'near', int((~big).sum()), 'far', int(big.sum()), 'area %.0f m2' % ar.sum())
dk = M('inside'); dk.b.inputs['Base Color'].default_value = (.010, .016, .008, 1); dk.b.inputs['Roughness'].default_value = 1
off = np.where((P[:, 0] > -23.5) & (P[:, 2] > -30), .05, .11)[:, None]; inside = mesh_np('inside', B(P - N * off), I.astype(np.int32), dk.m, smooth=True, sc=sc)
img = bpy.data.images.new('garden_left_real', TEX, TEX, float_buffer=True, alpha=False); hm = M('garden_t'); tn = hm.n('ShaderNodeTexImage'); tn.image = img; hm.l(tn.outputs[0], hm.b.inputs['Base Color'])
hm.m['dream'] = 'baked'; hm.m['dream_gain'] = .5; hm.t.nodes.active = tn; tn.select = True
low = mesh_np('garden_left_real', B(P + N * .004), I.astype(np.int32), hm.m, smooth=True, uv=np.zeros((len(P), 2)), sc=sc)
def pick(act, sel=()):
    for x in sc.objects: x.select_set(False)
    for x in sel: x.select_set(True)
    act.select_set(True); bpy.context.view_layer.objects.active = act
pick(low); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.0015); bpy.ops.object.mode_set(mode='OBJECT'); print('UV verts', len(low.data.vertices), 'polys', len(low.data.polygons))
# what stands round it, for the light: the hill and the stone walls it grows on, and the ground
def ctx(f, colr):
    try: c = Dpk(V + f)
    except Exception as e: print('no context', f, e); return
    m = M('ctx_' + f.split('/')[-1]); m.b.inputs['Base Color'].default_value = colr + (1,); m.b.inputs['Roughness'].default_value = 1
    for j in range(len(c.head['meshes'])): mesh_np('ctx_%s_%d' % (f.split('/')[-1], j), B(c.pos(j)), c.A[j]['i'].reshape(-1, 3).astype(np.int32), m.m, smooth=False, sc=sc)
ctx('r2/hillside_club.dpk', (.10, .13, .07)); ctx('r2/wall_left_club.dpk', (.36, .33, .27)); ctx('r2/upper_land.dpk', (.10, .13, .07))
g1 = M('ground'); g1.b.inputs['Base Color'].default_value = (.30, .29, .22, 1); g1.b.inputs['Roughness'].default_value = 1; mesh_np('ground', B(np.array([(-120, -.02, -120), (120, -.02, -120), (120, -.02, 120), (-120, -.02, 120.)])), [(0, 1, 2, 3)], g1.m, smooth=False, sc=sc)
light(sc); cycles(sc, SPP, 64, 64); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False
w = M('white'); w.b.inputs['Base Color'].default_value = (1, 1, 1, 1); w.b.inputs['Roughness'].default_value = 1; ro = mesh_np('ref', [(300, 300, 80), (302, 300, 80), (302, 302, 80), (300, 302, 80)], [(0, 1, 2, 3)], w.m, smooth=False, sc=sc)
ca = ro.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); pick(ro); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); c = np.empty(16, np.float32); ca.data.foreach_get('color', c); Wl = c.reshape(-1, 4)[:, :3].mean(0); print('WHITE LEVEL', Wl)
for k_ in ('visible_shadow', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter'): setattr(low, k_, False)
pick(low, (leaves, inside))
bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION'}, use_selected_to_active=True, cage_extrusion=.12, max_ray_distance=.5, margin=6, target='IMAGE_TEXTURES')
px = np.empty(TEX * TEX * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4); lit = px[:, :3].sum(1) > 0; print('BAKED filled %.2f  mean ratio %.4f p50 %.4f p99 %.4f' % (lit.mean(), (px[lit, :3] / Wl).mean(), np.median(px[lit, 1] / Wl[1]), np.percentile(px[lit, :3] / Wl, 99)))
px[:, :3] = np.clip(px[:, :3] / Wl * 4, 0, 1); px[:, 3] = 1; img.pixels.foreach_set(px.ravel()); img.pack()
export.pack('garden_left_real', [low], V + 'trees/', tex=TEX, q=84)
