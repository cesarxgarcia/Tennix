import bpy, sys
sys.path.insert(0, '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools'); import export
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/out/extest/sh/'; import os; os.makedirs(D, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); img = bpy.data.images.load(D + '../small_alpha.png'); export.SHARE = True
for n in ('one', 'two'):
    bpy.ops.mesh.primitive_plane_add(); o = bpy.context.object; o.name = n; m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; b = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED'); x = t.nodes.new('ShaderNodeTexImage'); x.image = img
    t.links.new(x.outputs['Color'], b.inputs['Base Color']); o.data.materials.append(m); export.pack(n, [o], D, tex=1024)
