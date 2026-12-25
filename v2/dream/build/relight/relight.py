# Tennix · dream · give a piece that is lit live by the page its light from Cycles instead: read its pack, stand it where the page stands it,
# path-trace sun and sky into its corners, write the pack back as "baked".   Blender -b --factory-startup --python relight.py -- <id> <in.dpk> <out.dpk> x,y,z,deg [spp]
import bpy, sys, math, numpy as np
S = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build'; sys.path.insert(0, S + '/land'); sys.path.insert(0, S + '/page/tools')
from common import reset, light, cycles, M, mesh_np
from dpk import Dpk
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; A = sys.argv[sys.argv.index('--') + 1:]; ID, FIN, FOUT = A[0], A[1], A[2]; IX, IY, IZ, DEG = [float(v) for v in A[3].split(',')]; SPP = int(A[4]) if len(A) > 4 else 192
sc = reset(); B = lambda P: np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
d = Dpk(V + FIN); th = math.radians(DEG); objs = []
def pick(o):
    for x in sc.objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
for j, q in enumerate(d.head['meshes']):
    P = d.pos(j); P = np.stack([P[:, 0] * math.cos(th) + P[:, 2] * math.sin(th) + IX, P[:, 1] + IY, -P[:, 0] * math.sin(th) + P[:, 2] * math.cos(th) + IZ], 1)
    I = d.A[j]['i'].reshape(-1, 3).astype(np.int32); alb = d.A[j]['col'].reshape(len(P), -1)[:, :3].astype(np.float32) / 255
    m = M('m%d' % j); at = m.n('ShaderNodeAttribute', attribute_name='alb'); m.l(at.outputs['Color'], m.b.inputs['Base Color']); m.b.inputs['Roughness'].default_value = .9
    o = mesh_np('o%d' % j, B(P), I, m.m, smooth=True, sc=sc); ca = o.data.color_attributes.new('alb', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([alb, np.ones((len(alb), 1), np.float32)], 1).ravel()); objs.append((o, j, alb, I))
def ctx(name, rgb, quad): m = M(name); m.b.inputs['Base Color'].default_value = tuple(rgb) + (1,); m.b.inputs['Roughness'].default_value = 1; return mesh_np(name, B(np.array(quad, float)), [(0, 1, 2, 3)], m.m, smooth=False, sc=sc)
ctx('ground', (.28, .24, .19), [(-90, IY - .002, -90), (90, IY - .002, -90), (90, IY - .002, 90), (-90, IY - .002, 90)])
if IY == 0:   # on the court's level: the right hedge stands beside it
    hm = M('hedge'); hm.b.inputs['Base Color'].default_value = (.03, .06, .02, 1)
    for q in ([(11.4, 0, -15.4), (11.4, 2.2, -15.4), (11.4, 2.2, 21.7), (11.4, 0, 21.7)], [(11.4, 2.2, -15.4), (12.9, 2.2, -15.4), (12.9, 2.2, 21.7), (11.4, 2.2, 21.7)]): mesh_np('hedge', B(np.array(q, float)), [(0, 1, 2, 3)], hm.m, smooth=False, sc=sc)
light(sc); cycles(sc, SPP, 64, 64); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False
w = M('white'); w.b.inputs['Base Color'].default_value = (1, 1, 1, 1); w.b.inputs['Roughness'].default_value = 1; ro = mesh_np('ref', [(300, 300, 80), (302, 300, 80), (302, 302, 80), (300, 302, 80)], [(0, 1, 2, 3)], w.m, smooth=False, sc=sc)
ca = ro.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); pick(ro); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); c_ = np.empty(16, np.float32); ca.data.foreach_get('color', c_); Wl = c_.reshape(-1, 4)[:, :3].mean(0); print('WHITE LEVEL', Wl)
out = []
for (o, j, alb, I) in objs:
    ca = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = ca; pick(o)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    c_ = np.empty(len(ca.data) * 4, np.float32); ca.data.foreach_get('color', c_); r = c_.reshape(-1, 4)[:, :3] / Wl; li = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get('vertex_index', li)
    acc = np.zeros((len(alb), 3)); cnt = np.zeros(len(alb)); np.add.at(acc, li, r); np.add.at(cnt, li, 1); R = acc / np.maximum(cnt, 1)[:, None]; out.append(alb * R)   # light x the piece's own colour
allv = np.concatenate(out); p = float(np.percentile(allv, 99.9)); k = float(min(8., max(1., .98 / max(p, 1e-4)))); print('LIT mean %.4f p50 %.4f p99.9 %.4f  stored x%.2f' % (allv.mean(), np.median(allv), p, k))
for (o, j, alb, I), c in zip(objs, out):
    old = d.A[j]['col'].reshape(len(alb), -1); new = old.copy(); new[:, :3] = np.clip(np.round(c * k * 255), 0, 255).astype(np.uint8); d.A[j]['col'] = new.ravel()
for m in d.head['mats']:
    m['kind'] = 'baked'; m['gain'] = 2. / k; m['vcol'] = True; m.pop('normalMap', None); m.pop('rough', None); m.pop('metal', None)
n = d.save(V + FOUT); print('SAVED', FOUT, n, 'raw bytes', json_ if False else '')
