# check_web.py: every out/web/*.glb imports into an empty Blender file with the same triangle count as its notes say, a WebP atlas and custom normals.
import bpy, glob, json, os
H = os.path.dirname(os.path.abspath(__file__)); ok = True
for p in sorted(glob.glob(H + '/out/web/*.glb')):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=p); ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]; me = ob.data
    tris = sum(len(f.vertices) - 2 for f in me.polygons); want = json.load(open(H + '/out/' + os.path.basename(p)[:-4] + '.json'))['triangles']; img = [i for i in bpy.data.images if i.size[0] > 0]
    good = tris == want and len(img) == 1 and me.has_custom_normals and len(me.color_attributes) == 1; ok &= good
    print('WEBCHECK', os.path.basename(p), 'tris', tris, 'want', want, 'image', img[0].size[:] if img else None, 'normals', me.has_custom_normals, 'colours', len(me.color_attributes), 'OK' if good else 'FAIL')
print('WEBCHECK ALL', 'OK' if ok else 'FAIL')
