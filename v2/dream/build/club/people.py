# Tennix · dream · seated people for the clubhouse terrace: the film's MetaHuman body (v2/mh/player.glb), posed sitting, made light (a far figure), placed on a chair.
# seat: dict(x, z, deg (the chair's), kit=(shirt, shorts) linear rgb, k (height factor), table=+1 left arm / -1 right arm on the table / 0 none, look=(x, z) page point the head turns to)
import bpy, bmesh, math, numpy as np
from mathutils import Matrix, Vector
GLB = '/Users/cgair/Claude/Portfolio/Tennix/v2/mh/player.glb'
OFF = ('eyelashes', 'eyeshell', 'eyeEdge', 'saliva', 'cartilage')
def flat(name, rgb):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = .85; return m
def sitter(sc, seat, FL, tag):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=GLB); new = [o for o in bpy.data.objects if o not in before]; arm = next(o for o in new if o.type == 'ARMATURE'); vl = bpy.context.view_layer
    X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
    def rot(name, axis, deg):                                                                                             # turn a bone about a world axis through its own joint
        vl.update(); pb = arm.pose.bones[name]; Mw = arm.matrix_world; W = Mw @ pb.matrix; h = W.to_translation()
        pb.matrix = Mw.inverted() @ Matrix.Translation(h) @ Matrix.Rotation(math.radians(deg), 4, axis) @ Matrix.Translation(-h) @ W; vl.update()
    t = seat.get('table', 0); j = seat.get('j', 0.)                                                                       # j: a little difference between the two
    rot('spine_01', X, -7 - j); rot('spine_03', X, 3)
    for s, sg in (('l', 1), ('r', -1)):
        rot('thigh_' + s, X, -85 + j); rot('thigh_' + s, Z, sg * (9 + j)); rot('calf_' + s, X, 80 + sg * j * 2)
        on = (t == sg)
        rot('upperarm_' + s, Y, sg * (12 if on else 25)); rot('upperarm_' + s, X, -30 if on else -12)                       # the arm at rest is already bent forward at the elbow
        rot('lowerarm_' + s, X, -8 if on else -12); rot('lowerarm_' + s, Z, sg * (14 if on else -22))
    yaw = math.degrees(math.atan2(-(seat['look'][1] - seat['z']), seat['look'][0] - seat['x'])) - seat['deg']; yaw = max(-65, min(65, (yaw + 180) % 360 - 180))
    rot('neck_01', Z, yaw * .4); rot('head', Z, yaw * .6)
    vl.update(); dg = bpy.context.evaluated_depsgraph_get(); pel = (arm.matrix_world @ arm.pose.bones['pelvis'].matrix).to_translation(); out = []
    kit = {'outfit_short': flat(tag + '_shirt', seat['kit'][0]), 'outfit_shirt': flat(tag + '_shorts', seat['kit'][1])}       # the file's two names are the wrong way round
    for o, ratio in ((n, r) for n in new for k, r in (('body', .14), ('face', .07), ('outfit', .22)) if n.type == 'MESH' and n.name.split('.')[0] == k):
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world)
        bm = bmesh.new(); bm.from_mesh(me); bad = {i for i, m in enumerate(me.materials) if m and m.name.startswith(OFF)}; bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in bad], context='FACES'); bm.to_mesh(me); bm.free()
        for i, m in enumerate(me.materials):
            if m and m.name.split('.')[0] in kit: me.materials[i] = kit[m.name.split('.')[0]]
        tmp = bpy.data.objects.new('tmp', me); sc.collection.objects.link(tmp); md = tmp.modifiers.new('d', 'DECIMATE'); md.ratio = ratio; vl.update(); dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg)); bpy.data.objects.remove(tmp); ob = bpy.data.objects.new(tag + '_' + o.name.split('.')[0], me2); sc.collection.objects.link(ob); out.append(ob)
    for o in new: bpy.data.objects.remove(o)
    # sit him: the underside of the thighs on the seat, the pelvis a little back of the seat's middle
    P = np.vstack([np.array([v.co[:] for v in o.data.vertices]) for o in out]); m = (np.abs(P[:, 0] - pel.x) < .2) & (P[:, 1] < pel.y - .12) & (P[:, 1] > pel.y - .34); zt = P[m, 2].min(); sole = P[:, 2].min()
    k = seat.get('k', 1.); d = math.radians(seat['deg']); c, n = math.cos(d), math.sin(d); sx, sz = seat['x'] - .06 * c, seat['z'] + .06 * n
    T = Matrix.Translation((sx, -sz, FL + .458 + .004)) @ Matrix.Rotation(math.radians(90 + seat['deg']), 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation((-pel.x, -pel.y, -zt))
    for o in out: o.data.transform(T); o.data.update()
    print('SITTER %s tris %d thigh-under %.3f sole below seat %.3f (seat is .458 up) head yaw %.0f' % (tag, sum(len(p.vertices) - 2 for o in out for p in o.data.polygons), zt, (zt - sole) * k, yaw)); return out
