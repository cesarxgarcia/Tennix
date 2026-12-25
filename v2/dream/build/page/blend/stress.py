# Stress pieces, to price each kind of element in the live page: a wall of alpha-cut leaf cards beside the near player.
import bpy, sys, math, random, json, os
import numpy as np
from mathutils import Vector, Matrix
LIVE = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/'; sys.path.insert(0, LIVE + 'tools'); import export
OUT = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/standin/'
bpy.ops.wm.read_factory_settings(use_empty=True); col = bpy.context.scene.collection; rnd = random.Random(3); rg = np.random.default_rng(3)
# a leaf picture: 16 leaves on a clear ground
n = 512; px = np.zeros((n, n, 4), np.float32); yy, xx = np.mgrid[0:n, 0:n]
for k in range(16):
    cx, cy = (k % 4 + .5) * n / 4, (k // 4 + .5) * n / 4; a = rg.uniform(0, 3.14); u = (xx - cx) * math.cos(a) + (yy - cy) * math.sin(a); v = -(xx - cx) * math.sin(a) + (yy - cy) * math.cos(a)
    m = ((u / 56) ** 2 + (v / (24 * (1 - .5 * u / 56))) ** 2) < 1; g = rg.uniform(.25, .5); px[m] = (.05 + .1 * g, .18 + .4 * g, .04 + .05 * g, 1)
px[..., :3] = np.where(px[..., 3:] > 0, px[..., :3], (.08, .3, .06))  # the clear part keeps a leaf colour, so small copies do not go dark at the edges
img = bpy.data.images.new('leaves', n, n, alpha=True); img.pixels.foreach_set(px.ravel()); img.pack()
m = bpy.data.materials.new('leafcards'); m.use_nodes = True; t = m.node_tree; b = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED'); tx = t.nodes.new('ShaderNodeTexImage'); tx.image = img; t.links.new(tx.outputs['Color'], b.inputs['Base Color']); t.links.new(tx.outputs['Alpha'], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .8
V = []; F = []; UV = []
for k in range(4000):
    c = Vector((rnd.uniform(-.6, .6), rnd.uniform(-15, 15), rnd.uniform(.1, 2.6))); R = Matrix.Rotation(rnd.uniform(0, 6.28), 3, 'Z') @ Matrix.Rotation(rnd.uniform(-1, 1), 3, 'X'); s = rnd.uniform(.28, .42); q = len(V)
    for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): V.append(c + R @ Vector((dx * s, 0, dy * s))); UV.append(((dx + 1) / 2, (dy + 1) / 2))
    F.append((q, q + 1, q + 2, q + 3))
me = bpy.data.meshes.new('leafwall'); me.from_pydata([tuple(v) for v in V], [], F); me.materials.append(m); uv = me.uv_layers.new(name='UVMap'); idx = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', idx); uv.data.foreach_set('uv', np.asarray(UV, np.float32)[idx].ravel())
o = bpy.data.objects.new('leafwall', me); col.objects.link(o)
export.pack('leafwall', [o], OUT, tex=512, q=80)
