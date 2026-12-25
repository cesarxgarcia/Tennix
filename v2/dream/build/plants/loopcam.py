# loopcam.py: the plants where layout.json puts them, seen through the loop's own cameras (layout/cams.json), with plain stand-ins for court, fence,
# terrace, wall, bank and lake. It answers one question: does each plant hold up at the size and angle the loop really shows it?
# Blender -b --factory-startup --python loopcam.py -- cedar|pine      -> tmp/loop_<variant>_f000.png ... and tmp/loop_<variant>_top.png
import bpy, sys, os, json, math
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import plantlib as PL
from mathutils import Vector, Matrix
VAR = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'cedar'; OUT = H + '/out/'; TMP = H + '/tmp/'; LAY = H + '/../layout/'
cams = json.load(open(LAY + 'cams.json')); FR = [0, 10, 31, 40, 80]
PL.reset(); sc = PL.stage(None, Vector((0, 0, 0)), Vector((0, 0, 0)), person=False, ground=-18.0)
g = bpy.data.objects['stage_ground'].data.materials[0].node_tree.nodes['Principled BSDF']; g.inputs['Base Color'].default_value = (.07, .17, .26, 1); g.inputs['Roughness'].default_value = .15
def mat(col, rough=.9):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; return m
def box(name, x0, x1, y0, y1, z0, z1, col):  # page metres: x across, y up, z along
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name; o.scale = (x1 - x0, z1 - z0, y1 - y0); o.location = ((x0 + x1) / 2, -(z0 + z1) / 2, (y0 + y1) / 2); o.data.materials.append(mat(col)); return o
box('terrace', -13.6, 13.0, -6, 0, -19.4, 40, (.50, .45, .37)); box('court', -9.145, 9.145, 0, .01, -18.285, 18.285, (.58, .27, .15)); box('lower', 13, 34, -12, -6, -23, 60, (.16, .28, .10))
box('wall', -14.2, -13.6, 0, 2.6, -22, 22, (.50, .46, .41)); box('slope', -60, 60, -18.5, -6, -28, -19.4, (.16, .26, .10))
me = bpy.data.meshes.new('bank'); me.from_pydata([(-14.2, 30, 2.6), (-14.2, -22, 2.6), (-60, -22, 20), (-60, 30, 20)], [], [(0, 1, 2, 3)]); bk = bpy.data.objects.new('bank', me); sc.collection.objects.link(bk); me.materials.append(mat((.17, .27, .10)))
def bank_y(x): return 2.6 + (-14.2 - x) * (17.4 / 45.8)
pm = mat((.10, .16, .11), .6)
for i in range(13):
    for sx in (-1, 1): o = box('post', sx * 9.145 - .03, sx * 9.145 + .03, 0, 3, -18.285 + i * 3.0475 - .03, -18.285 + i * 3.0475 + .03, (.1, .16, .11))
for i in range(1, 6):
    for sz in (-1, 1): box('post', -9.145 + i * 3.0475 - .03, -9.145 + i * 3.0475 + .03, 0, 3, sz * 18.285 - .03, sz * 18.285 + .03, (.1, .16, .11))
for sx in (-1, 1): box('rail', sx * 9.145 - .02, sx * 9.145 + .02, 2.98, 3.02, -18.285, 18.285, (.1, .16, .11)); box('rail', -9.145, 9.145, 2.98, 3.02, sx * 18.285 - .02, sx * 18.285 + .02, (.1, .16, .11))
fp = cams['frames'][0]['far']; box('far_player', fp[0] - .2, fp[0] + .2, 0, 1.8, fp[2] - .15, fp[2] + .15, (.85, .85, .82))
def imp(key, at, h=None, rot=0., mirror=False):  # at: page (x, y, z). h: wanted height in metres (the asset is scaled to it). rot: degrees round the upright.
    st = json.load(open(OUT + key + '.json')); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=OUT + key + '.glb'); ob = [o for o in bpy.data.objects if o not in before and o.type == 'MESH'][0]; m0 = ob.data.materials[0]
    img = next(n.image for n in m0.node_tree.nodes if n.type == 'TEX_IMAGE'); cn = ob.data.color_attributes[0].name
    m = bpy.data.materials.new(key); m.use_nodes = True; T = m.node_tree; bs = T.nodes['Principled BSDF']; tx = T.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.extension = 'EXTEND'
    mix = T.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; ci = [i for i in mix.inputs if i.type == 'RGBA' and i.enabled]; fo = [o for o in mix.outputs if o.type == 'RGBA' and o.enabled][0]
    [i for i in mix.inputs if i.name == 'Factor' and i.enabled][0].default_value = 1.; vc = T.nodes.new('ShaderNodeVertexColor'); vc.layer_name = cn
    T.links.new(tx.outputs['Color'], ci[0]); T.links.new(vc.outputs['Color'], ci[1]); T.links.new(fo, bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = st['roughness']; bs.inputs['Specular IOR Level'].default_value = .35
    if st['alpha_test']: gt = T.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .5; T.links.new(tx.outputs['Alpha'], gt.inputs[0]); T.links.new(gt.outputs[0], bs.inputs['Alpha'])
    m.use_backface_culling = False; ob.data.materials.clear(); ob.data.materials.append(m); s = (h / st['height_m']) if h else 1.
    ob.rotation_mode = 'XYZ'; ob.location = (at[0], -at[2], at[1]); ob.rotation_euler = (0, 0, math.radians(rot)); ob.scale = (-s if mirror else s, s, s); return ob
L = {e['id']: e for e in json.load(open(LAY + 'layout.json'))['elements']}
imp('hedge_run', (12.15, 0, 3.0475), rot=-90)                                       # its front (-y) turned to look at the court (-x)
c = L['cedar']['at']; imp('cedar', c, 21.0, rot=40) if VAR == 'cedar' else imp('pine_hero', c, 19.0, rot=200)
for k, it in zip(('cypress', 'cypress_b'), L['cypress_pair']['items']): imp(k, it['at'], it['h'], rot=70)
for k, it in zip(('cypress_b', 'cypress_far'), L['sentinel']['items']): imp(k, it['at'], it['h'], rot=190)
for i, it in enumerate(L['bed_trees']['items']): imp('bed_tree', it['at'], it['h'], rot=i * 115)
for i, it in enumerate(L['pines_top']['items']): a = it['at']; imp(('pine_small_a', 'pine_small_b')[i % 2], (a[0], bank_y(a[0]) - .3, a[2]), it['h'], rot=i * 77)
for x in (-6.095, 0., 6.095, 9.145): imp('climber_post', (x, 0, -18.285), rot=0, mirror=x > 0)       # three far-fence posts and the far right corner post
for x in (-4.57, 1.52): imp('climber_rail', (x, 3.0, -18.285), mirror=x > 0)
for i, z in enumerate((-16.8, -10.7, -4.6, 1.5, 10.6)): imp('climber_wall', (-13.6, 2.6, z), rot=90, mirror=i % 2 == 1)   # front (-y) turned to +x, on the wall top
for i, (x, z) in enumerate(((-34, -12), (-40, 6), (-31, -30))): imp('woodland_far', (x, bank_y(x) - 1.5, z), rot=90 + i * 40)
T4 = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
def frame_cam(f):
    e = cams['frames'][f]; m = e['mw']; M = Matrix([[m[r + 4 * c_] for c_ in range(4)] for r in range(4)]); cam = bpy.data.cameras.new('f%d' % f); co = bpy.data.objects.new('f%d' % f, cam); sc.collection.objects.link(co)
    co.matrix_world = T4 @ M; cam.sensor_fit = 'VERTICAL'; cam.angle_y = math.radians(e['fov']); cam.clip_start = .1; cam.clip_end = 5000; return co
def render(co, res, path, border=None):
    sc.camera = co; sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100; sc.render.use_border = border is not None; sc.render.use_crop_to_border = border is not None
    if border: sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = border
    sc.render.filepath = path; bpy.ops.render.render(write_still=True); PL.log('still', os.path.basename(path))
for f in FR: render(frame_cam(f), (960, 540), TMP + 'loop_%s_f%03d.png' % (VAR, f))
for f, b in ((0, (.14, .80, .34, 1.)), (31, (.32, 1., .30, 1.))): render(bpy.data.objects['f%d' % f], (1400, 787), TMP + 'loop_%s_f%03d_page.png' % (VAR, f), border=b)   # the hero tree at the page's own pixel size
PL.shoot(sc, 'top', (0, 3, 90), (0, 3.001, 0), 30, (960, 900), TMP + 'loop_%s_top.png' % VAR, ortho=76)
bpy.ops.wm.save_as_mainfile(filepath=OUT + 'loop_%s.blend' % VAR)
