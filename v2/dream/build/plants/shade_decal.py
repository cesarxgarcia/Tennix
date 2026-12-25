# shade_decal.py: the shade a plant throws on flat ground under the page's sun (75 degrees up, 30 degrees from +z toward +x), seen from straight above:
# for plants beyond the sun's live shadow box (24 m from the court's middle), to lay on the ground under them.
# Step 1 (Blender, Cycles 32 samples):  Blender -b --factory-startup --python shade_decal.py -- [key[:headingDeg] ...]   -> out/decal/<key>_h<deg>_raw.png + .json
# Step 2 (python3 + PIL):               python3 shade_decal.py post                                                    -> out/decal/<key>_h<deg>_shade.webp (blue-grey #3a4660, alpha = shade, never above 0.62: sky light reaches the ground under every tree)
import sys, os, json, math, glob
H = os.path.dirname(os.path.abspath(__file__)); OUT = H + '/out/'; DEC = OUT + 'decal/'; os.makedirs(DEC, exist_ok=True)
if 'post' in sys.argv:
    sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages'); from PIL import Image, ImageFilter; import numpy as np
    for p in sorted(glob.glob(DEC + '*_raw.png')):
        a = np.asarray(Image.open(p).convert('L')).astype(float); L0 = np.percentile(a, 99.5); al = np.clip(1 - a / max(L0, 1), 0, 1); al[al < .03] = 0
        im = Image.fromarray(np.dstack([np.full_like(al, 58), np.full_like(al, 70), np.full_like(al, 96), al * .62 * 255]).astype('uint8'), 'RGBA'); im.putalpha(im.getchannel('A').filter(ImageFilter.GaussianBlur(1.2)))
        b = np.asarray(im.getchannel('A')); edge = int(max(b[0].max(), b[-1].max(), b[:, 0].max(), b[:, -1].max())); q = p.replace('_raw.png', '_shade.webp'); im.save(q, 'WEBP', quality=80, method=6)
        j = json.load(open(p.replace('_raw.png', '.json'))); j.update(file=os.path.basename(q), bytes=os.path.getsize(q), mean_shade=round(float(b.mean() / 255), 3), deepest=round(float(b.max() / 255), 3), alpha_at_the_border=edge); json.dump(j, open(p.replace('_raw.png', '.json'), 'w'), indent=1)
        print('DECAL', os.path.basename(q), j['px'], 'px', j['size_m'], 'm', j['bytes'], 'B', 'deepest', j['deepest'], 'border', edge)
    sys.exit()
import bpy
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; A = A or ['pine_hero', 'pine_small_a', 'pine_small_b', 'cypress', 'cypress_b', 'cypress_far', 'bed_tree', 'bed_tree_b']
el, az = math.radians(75), math.radians(30); D = Vector((math.cos(el) * math.sin(az), -math.cos(el) * math.cos(az), math.sin(el)))  # toward the sun, Blender axes
for item in A:
    key, hd = (item.split(':') + ['0'])[:2]; hd = float(hd); bpy.ops.wm.open_mainfile(filepath=OUT + key + '.blend'); sc = bpy.context.scene
    ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]; ob.rotation_mode = 'XYZ'; ob.rotation_euler = (0, 0, math.radians(hd)); bpy.context.view_layer.update(); ob.visible_camera = False
    P = [ob.matrix_world @ v.co for v in ob.data.vertices]; xs = [p.x for p in P] + [p.x - D.x / D.z * max(p.z, 0) for p in P]; ys = [p.y for p in P] + [p.y - D.y / D.z * max(p.z, 0) for p in P]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2; S = max(max(xs) - min(xs), max(ys) - min(ys)) + 1.6; px = 512 if S > 12 else 256
    bpy.ops.mesh.primitive_plane_add(size=S * 1.5, location=(cx, cy, 0)); g = bpy.context.object; m = bpy.data.materials.new('white'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.8, .8, .8, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0; g.data.materials.append(m)
    sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = 3.0; sl.angle = .0093; so = bpy.data.objects.new('sun', sl); so.rotation_euler = D.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(so)
    w = bpy.data.worlds.new('black'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1); sc.world = w
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = S; cam.clip_end = 500; co = bpy.data.objects.new('c', cam); co.location = (cx, cy, 200); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'; sc.render.film_transparent = False
    sc.render.resolution_x = sc.render.resolution_y = px; sc.render.resolution_percentage = 100; sc.render.use_border = False; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'BW'
    sc.render.filepath = DEC + '%s_h%d_raw.png' % (key, hd); bpy.ops.render.render(write_still=True)
    json.dump(dict(asset=key, heading_deg=hd, px=px, size_m=round(S, 3), centre_from_the_trunk_page_xz=[round(cx, 3), round(-cy, 3)], picture='seen from straight above; up in the picture = page -z (the far end), right = page +x', sun='75 degrees up, 30 degrees from +z toward +x', use='lay flat on the ground, its middle at the trunk + centre_from_the_trunk, size_m square; scale it with the plant. It fits only this heading: for another, run this script with key:heading. alpha = share of the sun the plant stops'),
              open(DEC + '%s_h%d.json' % (key, hd), 'w'), indent=1); print('DECALRAW', key, hd, px, round(S, 2))
