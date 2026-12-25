import bpy, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/Users/cgair/Claude/Portfolio/Tennix/v2/mh/player.glb')
for o in bpy.data.objects:
    print('OBJ', o.type, o.name, [round(v, 3) for v in o.dimensions], 'par', o.parent.name if o.parent else None, 'rot', [round(v, 2) for v in o.rotation_euler], 'scale', [round(v, 3) for v in o.scale], 'verts', len(o.data.vertices) if o.type == 'MESH' else '', 'mats', [m.name for m in o.data.materials] if o.type == 'MESH' else '')
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); print('BONES', len(arm.data.bones))
for n in ('root', 'pelvis', 'spine_01', 'spine_03', 'neck_01', 'head', 'thigh_l', 'thigh_r', 'calf_l', 'foot_l', 'ball_l', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r'):
    b = arm.data.bones.get(n); print(n, None if not b else ([round(v, 3) for v in (arm.matrix_world @ b.head_local)], [round(v, 3) for v in (arm.matrix_world @ b.tail_local)]))
for m in bpy.data.materials:
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.use_nodes else None
    print('MAT', m.name, [round(v, 3) for v in b.inputs['Base Color'].default_value] if b else '', 'tex' if b and b.inputs['Base Color'].links else '')
