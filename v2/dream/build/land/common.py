# Shared by every land build script (Blender 5.2, run with -b --factory-startup). Blender axes, metres.
import bpy, math, sys, os, numpy as np
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from params import *
SKY = '/private/tmp/claude-501/s/602477395008/scratchpad/bl/src/sky.npy'   # the page's sky without its sun (v2/court/sky.py)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene
def lin(h): return tuple((((int(h[i:i+2], 16) / 255) + .055) / 1.055) ** 2.4 if int(h[i:i+2], 16) / 255 > .04045 else int(h[i:i+2], 16) / 255 / 12.92 for i in (1, 3, 5)) + (1,)
def sun_dir(el=SUN_EL, az=SUN_AZ):   # toward the sun; page (sin az cos el, sin el, cos az cos el) -> Blender (x, -z, y)
    e, a = math.radians(el), math.radians(az); return Vector((math.cos(e) * math.sin(a), -math.cos(e) * math.cos(a), math.sin(e)))
def light(sc, el=SUN_EL, az=SUN_AZ, energy=5.6, sky=1.0):
    S = np.load(SKY)[::-1]; h, w = S.shape[:2]; im = bpy.data.images.new('sky', w, h, float_buffer=True); im.colorspace_settings.name = 'Linear Rec.709'
    im.pixels.foreach_set(np.dstack([S, np.ones((h, w), np.float32)]).astype(np.float32).ravel()); im.pack()
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; t = wd.node_tree
    bg = next((n for n in t.nodes if n.type == 'BACKGROUND'), None) or t.nodes.new('ShaderNodeBackground'); out = next((n for n in t.nodes if n.type == 'OUTPUT_WORLD'), None) or t.nodes.new('ShaderNodeOutputWorld')
    en = t.nodes.new('ShaderNodeTexEnvironment'); en.image = im; t.links.new(en.outputs[0], bg.inputs[0]); t.links.new(bg.outputs[0], out.inputs[0]); bg.inputs[1].default_value = sky
    sl = bpy.data.lights.new('sun', 'SUN'); sl.energy = energy; sl.angle = .0093; sl.color = (1, .955, .89); so = bpy.data.objects.new('sun', sl); so.rotation_euler = sun_dir(el, az).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(so); return so
def cycles(sc, spp=24, w=960, h=540, alpha=False):
    sc.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for x in p.devices: x.use = x.type == 'METAL'
    cy = sc.cycles; cy.device = 'GPU'; cy.samples = spp; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .015; cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'; cy.max_bounces = 5; cy.transparent_max_bounces = 12; cy.sample_clamp_indirect = 8
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100; sc.render.film_transparent = alpha
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = -.36   # as v2/court/build.py
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if alpha else 'RGB'
def shot(sc, path):
    sc.render.filepath = path; bpy.ops.render.render(write_still=True); print('SHOT', path)
def camera(sc, pos, look, lens=35, sensor=36):
    cd = bpy.data.cameras.new('cam'); co = bpy.data.objects.new('cam', cd); sc.collection.objects.link(co); sc.camera = co; cd.lens = lens; cd.sensor_width = sensor; cd.clip_start = .1; cd.clip_end = 30000
    co.location = pos; co.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); return co
class M:   # a small node helper (after v2/court/build.py)
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.b = s.t.nodes.get('Principled BSDF') or s.n('ShaderNodeBsdfPrincipled')
        s.o = next((n for n in s.t.nodes if n.type == 'OUTPUT_MATERIAL'), None) or s.n('ShaderNodeOutputMaterial')
        if not s.o.inputs[0].links: s.l(s.b.outputs[0], s.o.inputs[0])
    def n(s, t, **k):
        n = s.t.nodes.new(t)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def l(s, a, b): s.t.links.new(a, b)
    def set(s, sock, v):
        if isinstance(v, (int, float, tuple)): sock.default_value = v
        else: s.l(v, sock)
    def attr(s, name, out='Fac'): a = s.n('ShaderNodeAttribute'); a.attribute_name = name; return a.outputs[out]
    def noise(s, scale, detail=5, coord=None, rough=.6, out=0):
        n = s.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
        if coord: s.l(coord, n.inputs['Vector'])
        return n.outputs[out]
    def ramp(s, f, a, b, ca=(0, 0, 0, 1), cb=(1, 1, 1, 1)):
        r = s.n('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = a; e[1].position = b; e[0].color = ca; e[1].color = cb; s.l(f, r.inputs[0]); return r.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        n = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode); i = [x for x in n.inputs if x.type == 'RGBA']
        for v, k in ((f, n.inputs[0]), (a, i[0]), (b, i[1])): s.set(k, v)
        return next(x for x in n.outputs if x.type == 'RGBA')
    def math(s, op, a, b=None, c=None):
        n = s.n('ShaderNodeMath', operation=op)
        for k, v in enumerate((a, b, c)):
            if v is not None: s.set(n.inputs[k], v)
        return n.outputs[0]
    def mapping(s, coord, scale=(1, 1, 1), loc=(0, 0, 0)):
        n = s.n('ShaderNodeMapping'); n.inputs['Scale'].default_value = scale; n.inputs['Location'].default_value = loc; s.l(coord, n.inputs['Vector']); return n.outputs[0]
    def bump(s, h, st, d, nrm=None):
        b = s.n('ShaderNodeBump'); b.inputs['Strength'].default_value = st; b.inputs['Distance'].default_value = d; s.l(h, b.inputs['Height'])
        if nrm: s.l(nrm, b.inputs['Normal'])
        return b.outputs[0]
def haze(mat, D=9000., col=(.50, .62, .78, 1), strength=.95):   # air for the stills only: far things go toward the colour of the sky at the horizon (the page does this live)
    t = mat.node_tree; o = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); src = o.inputs[0].links[0].from_socket; N = t.nodes.new; L = t.links.new
    cam = N('ShaderNodeCameraData'); a = N('ShaderNodeMath'); a.operation = 'DIVIDE'; a.inputs[1].default_value = -D; e = N('ShaderNodeMath'); e.operation = 'EXPONENT'; f = N('ShaderNodeMath'); f.operation = 'SUBTRACT'; f.inputs[0].default_value = 1
    lp = N('ShaderNodeLightPath'); g = N('ShaderNodeMath'); g.operation = 'MULTIPLY'; em = N('ShaderNodeEmission'); em.inputs[0].default_value = col; em.inputs[1].default_value = strength; mx = N('ShaderNodeMixShader')
    L(cam.outputs['View Distance'], a.inputs[0]); L(a.outputs[0], e.inputs[0]); L(e.outputs[0], f.inputs[1]); L(f.outputs[0], g.inputs[0]); L(lp.outputs['Is Camera Ray'], g.inputs[1]); L(g.outputs[0], mx.inputs[0]); L(src, mx.inputs[1]); L(em.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
def mesh_np(name, verts, faces, mat=None, smooth=True, uv=None, attrs=None, sc=None):
    """verts (n,3); faces (m,3|4) int. Fast path through foreach_set."""
    me = bpy.data.meshes.new(name); verts = np.asarray(verts, np.float32); faces = np.asarray(faces, np.int32); k = faces.shape[1]
    me.vertices.add(len(verts)); me.vertices.foreach_set('co', verts.ravel()); me.loops.add(faces.size); me.loops.foreach_set('vertex_index', faces.ravel())
    me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(0, faces.size, k, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(faces), k, np.int32))
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(faces), bool))
    me.update(calc_edges=True); me.validate()
    if uv is not None:
        lay = me.uv_layers.new(name='UVMap'); lay.data.foreach_set('uv', np.asarray(uv, np.float32)[faces.ravel()].ravel())
    for an, av in (attrs or {}).items():
        av = np.asarray(av, np.float32)
        if av.ndim == 1: a = me.attributes.new(an, 'FLOAT', 'POINT'); a.data.foreach_set('value', av)
        else: a = me.attributes.new(an, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([av, np.ones((len(av), 1), np.float32)], 1).ravel() if av.shape[1] == 3 else av.ravel())
    if mat: me.materials.append(mat)
    o = bpy.data.objects.new(name, me); (sc or bpy.context.scene).collection.objects.link(o); return o
def tris(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); n = len(me.loop_triangles); e.to_mesh_clear(); return n
def export_glb(path, objs, fmt='WEBP', quality=80, normals=True):
    for o in bpy.context.scene.objects: o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_image_format=fmt, export_image_quality=quality, export_tangents=False, export_normals=normals, export_extras=True, export_cameras=False, export_lights=False, export_animations=False)
    print('GLB', path, os.path.getsize(path), 'bytes')
