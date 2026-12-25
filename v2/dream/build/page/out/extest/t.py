import bpy, sys, numpy as np
sys.path.insert(0, '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools'); import export
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/out/extest/'
bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(name, img):
    bpy.ops.mesh.primitive_plane_add(); o = bpy.context.object; o.name = name; m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'); x = t.nodes.new('ShaderNodeTexImage'); x.image = img
    t.links.new(x.outputs['Color'], b.inputs['Base Color']); o.data.materials.append(m); return o
a = bpy.data.images.load(D + 'small_alpha.png'); a.pack()                      # packed, smaller than tex
b = bpy.data.images.load(D + 'big.png')                                       # on disk, not packed, larger than tex
c = bpy.data.images.new('made', 300, 200); px = np.zeros((200, 300, 4), np.float32); px[..., 0] = np.linspace(0, 1, 300)[None]; px[..., 3] = 1; c.pixels.foreach_set(px.ravel())   # made in memory, not larger than tex
for n, i in (('packed_small', a), ('disk_big', b), ('made', c)): export.pack(n, [obj(n, i)], D, tex=1024)
