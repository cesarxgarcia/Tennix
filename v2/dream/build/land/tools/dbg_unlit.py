import bpy,sys
bpy.ops.wm.open_mainfile(filepath='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land/far/far.blend')
m=bpy.data.materials['far_picture']; t=m.node_tree
for n in t.nodes: print(n.type, n.name, getattr(n,'is_active_output',None), [(i.name,[l.from_node.name+'.'+l.from_socket.name+' valid=%s'%l.is_valid for l in i.links]) for i in n.inputs if i.links])
from io_scene_gltf2.blender.exp.material import unlit
print(unlit.detect_shadeless_material(t,{}))
