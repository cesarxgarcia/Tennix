# Tennix · dream · the clipped hedge run along the right fence, the video's way: 850,000 real leaves on the old run's outline, path-traced,
# and that picture baked onto a light mound for the page (trees/hedge_run.dpk).   Blender -b --factory-startup --python hedge.py -- bake [spp] [leaves]
import bpy, sys, math, numpy as np
S = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build'; sys.path.insert(0, S + '/land'); sys.path.insert(0, S + '/page/tools')
from common import reset, light, cycles, M, mesh_np
import export
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; A = sys.argv[sys.argv.index('--') + 1:]; SPP = int(A[1]) if len(A) > 1 else 128; NL = int(A[2]) if len(A) > 2 else 850000
sc = reset(); rng = np.random.default_rng(5)
old = np.load(S + '/trees/hedge_old.npy'); Z0, Z1, CX, HW = -15.4, 21.7, 12.12, .74
zb = np.arange(Z0, Z1 + .01, .2); top = np.array([old[(old[:, 2] >= a - .2) & (old[:, 2] < a + .2), 1].max(initial=.3) for a in zb]); k = np.exp(-np.linspace(-2, 2, 9) ** 2); top = np.convolve(np.pad(top, 4, 'edge'), k / k.sum(), 'valid')
ph = rng.uniform(0, 6.28, 8); EX = .77
def surf(z, f, off=0.):                                                                                                   # page metres; f: 0 at the court-side foot, pi at the outer foot
    end = np.sqrt(np.clip(1 - (np.clip(Z0 + .8 - z, 0, None) / .8) ** 2 - (np.clip(z - (Z1 - .8), 0, None) / .8) ** 2, .02, 1)); t = np.interp(z, zb, top) * end; w = HW * (.82 + .18 * t / 1.15) * (.55 + .45 * end)
    lump = .035 * np.sin(1.9 * z + ph[0]) * np.sin(2.3 * f + ph[1]) + .02 * np.sin(4.3 * z + ph[2] + 1.7 * f) + .010 * np.sin(11 * z + ph[3]) * np.sin(9 * f + ph[4])
    c, s = np.cos(f), np.sin(f); r = 1 + (lump + off) / np.maximum(.5 * (t + w), .2)
    return np.stack([CX - w * np.sign(c) * np.abs(c) ** EX * r, t * np.abs(s) ** EX * r, z], -1)
def frame(z, f, off=0.):
    P = surf(z, f, off); n = np.cross(surf(z + .01, f, off) - P, surf(z, f + .01, off) - P); n /= np.linalg.norm(n, axis=-1, keepdims=True); return P, n
B = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)                                                              # page -> Blender
# the leaves
z = rng.uniform(Z0 + .03, Z1 - .03, NL); f = rng.uniform(.03, math.pi - .03, NL); P, Nn = frame(z, f)
d = .005 - np.abs(rng.normal(0, .022, NL)); young = rng.uniform(0, 1, NL) < .05; d[young] = rng.uniform(.005, .03, young.sum()); C = P + Nn * d[:, None]
nl = Nn + .9 * rng.normal(0, 1, (NL, 3)); nl /= np.linalg.norm(nl, axis=1, keepdims=True); nl *= np.where((nl * Nn).sum(1) < 0, -1, 1)[:, None]; a = np.cross(nl, rng.normal(0, 1, (NL, 3)) + (0, .6, 0)); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(nl, a)
L = rng.uniform(.032, .050, NL)[:, None]; W = L * .52
vs = np.stack([C - a * L / 2, C + b * W / 2 - a * L * .08 + nl * W * .15, C + a * L / 2, C - b * W / 2 - a * L * .08 + nl * W * .15], 1).reshape(-1, 3)
i0 = np.arange(NL)[:, None] * 4; fs = np.concatenate([i0 + (0, 2, 1), i0 + (0, 3, 2)]).astype(np.int32)   # front face outward: a bake lights the front of what it hits, whichever side the ray came from
alb = np.array([.058, .112, .036]) * np.exp(rng.normal(0, .2, (NL, 1))) * (1 + .12 * rng.normal(0, 1, (NL, 3))); alb[young] = alb[young] * .4 + np.array([.10, .16, .04]) * .6; dead = rng.uniform(0, 1, NL) < .008; alb[dead] = (.11, .085, .04)
lm = M('leaf'); at = lm.n('ShaderNodeAttribute'); at.attribute_name = 'alb'; df = lm.n('ShaderNodeBsdfDiffuse'); tr = lm.n('ShaderNodeBsdfTranslucent'); mx = lm.n('ShaderNodeMixShader'); mx.inputs[0].default_value = .22
lm.l(at.outputs['Color'], df.inputs['Color']); lm.l(lm.mix(.45, at.outputs['Color'], (.10, .15, .03, 1)), tr.inputs['Color']); lm.l(df.outputs[0], mx.inputs[1]); lm.l(tr.outputs[0], mx.inputs[2]); lm.l(mx.outputs[0], lm.o.inputs[0])
leaves = mesh_np('leaves', B(vs), fs, lm.m, smooth=False, attrs={'alb': np.repeat(np.clip(alb, 0, 1), 4, 0)}, sc=sc); print('LEAVES', NL, 'tris', len(fs))
# the dark inside, and the light mound the page draws
def grid(ns, nt, off, name, mat, uv=False):
    zz = np.linspace(Z0, Z1, ns); ff = np.linspace(0, math.pi, nt); ZZ, FF = np.meshgrid(zz, ff, indexing='ij'); p = surf(ZZ, FF, off).reshape(-1, 3)
    q = np.array([(i * nt + j, (i + 1) * nt + j, (i + 1) * nt + j + 1, i * nt + j + 1) for i in range(ns - 1) for j in range(nt - 1)], np.int32)
    return mesh_np(name, B(p), q, mat, smooth=True, uv=np.stack([(ZZ - Z0) / (Z1 - Z0), FF / math.pi], -1).reshape(-1, 2) if uv else None, sc=sc)
dk = M('inside'); dk.b.inputs['Base Color'].default_value = (.010, .016, .008, 1); dk.b.inputs['Roughness'].default_value = 1; inside = grid(460, 22, -.05, 'inside', dk.m)
RW, RH = 8192, 512; img = bpy.data.images.new('hedge_run', RW, RH, float_buffer=True, alpha=False); hm = M('hedge_t'); tn = hm.n('ShaderNodeTexImage'); tn.image = img; hm.l(tn.outputs[0], hm.b.inputs['Base Color'])
hm.m['dream'] = 'baked'; hm.m['dream_gain'] = .5; hm.t.nodes.active = tn; tn.select = True; low = grid(470, 22, .004, 'hedge_run', hm.m, uv=True)
# what stands round it, for the light: the gravel walk on the court side, lawn beyond
g1 = M('gravel'); g1.b.inputs['Base Color'].default_value = (.42, .38, .31, 1); g1.b.inputs['Roughness'].default_value = 1; mesh_np('gravel', B(np.array([(-60, 0, -80), (CX + .2, 0, -80), (CX + .2, 0, 80), (-60, 0, 80.)])), [(0, 1, 2, 3)], g1.m, smooth=False, sc=sc)
g2 = M('lawn'); g2.b.inputs['Base Color'].default_value = (.12, .16, .08, 1); g2.b.inputs['Roughness'].default_value = 1; mesh_np('lawn', B(np.array([(CX + .2, 0, -80), (90, 0, -80), (90, 0, 80), (CX + .2, 0, 80.)])), [(0, 1, 2, 3)], g2.m, smooth=False, sc=sc)
light(sc); cycles(sc, SPP, 64, 64); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False
def pick(act, sel=()):
    for x in sc.objects: x.select_set(False)
    for x in sel: x.select_set(True)
    act.select_set(True); bpy.context.view_layer.objects.active = act
w = M('white'); w.b.inputs['Base Color'].default_value = (1, 1, 1, 1); w.b.inputs['Roughness'].default_value = 1; ro = mesh_np('ref', [(300, 300, 80), (302, 300, 80), (302, 302, 80), (300, 302, 80)], [(0, 1, 2, 3)], w.m, smooth=False, sc=sc)
ca = ro.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); pick(ro); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); c = np.empty(16, np.float32); ca.data.foreach_get('color', c); Wl = c.reshape(-1, 4)[:, :3].mean(0); print('WHITE LEVEL', Wl)
for k_ in ('visible_shadow', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter'): setattr(low, k_, False)   # the mound must not shade the leaves it is baked from
pick(low, (leaves, inside))
bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION'}, use_selected_to_active=True, cage_extrusion=.05, max_ray_distance=.3, margin=6, target='IMAGE_TEXTURES')
px = np.empty(RW * RH * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4); print('BAKED mean ratio %.4f p50 %.4f p99 %.4f' % ((px[:, :3] / Wl).mean(), np.median(px[:, 1] / Wl[1]), np.percentile(px[:, :3] / Wl, 99)))
px[:, :3] = np.clip(px[:, :3] / Wl * 4, 0, 1); px[:, 3] = 1; img.pixels.foreach_set(px.ravel()); img.pack()
export.pack('hedge_run', [low], V + 'trees/', tex=8192, q=84)
