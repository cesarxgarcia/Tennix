# Tennix · dream world · Blender -> what v2/js/paint/dream.js reads. One .dpk per asset (+ its WebP textures).
#
# FROM YOUR BUILD SCRIPT (Blender already holds the scene):
#     import sys; sys.path.insert(0, '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools'); import export
#     export.pack('hedge', objs, out_dir)                    # objs: objects, or the name of a collection
#     export.pack('lake', [lake], out_dir, tex=1024, q=82)   # tex: longest side of any texture; q: WebP quality
#     rows = export.instances(objs)                          # [[x, y, z, headingDeg, scale], ...] in page axes, for the manifest
#     export.shade(out_dir + 'shade.webp', casters)          # the court's baked shade (what replaces court/light.webp)
# FROM THE SHELL (a saved .blend):
#     Blender -b my.blend --python export.py -- --name hedge --out /abs/dir/ [--collection Hedge | --objects a,b] [--tex 1024] [--q 82] [--glb]
#
# THE MANIFEST: python3 tools/manifest.py --recipe recipe.json --out v2/dream/manifest.json  fills in every asset's places from
#     dream/layout/layout.json under the same names (items, at, the fence's bays and posts). Name the .dpk after the layout element.
#     An instanced asset is built round its own origin (foot at 0, 0, 0): the head records its height and reach, which the layout's h and r are fitted to.
#
# WHAT IS WRITTEN
#   <out>/<name>.dpk   gzip of [u32 head length][head: JSON][numbers], the make of court/trees.bin and props.bin:
#                      per material one mesh: positions int16 round the box's middle, normals int8, uv uint16 inside
#                      their own range, vertex colour uint8 (if the mesh has a colour attribute: baked shade, dirt), index 16 or 32 bit
#   <out>/<name>_<image>.webp   every image a material uses, scaled down to `tex`
#   <out>/<name>.json  the numbers: bytes, triangles, materials, textures, the box it fills (page axes)
#   --glb also writes <name>.glb with meshopt (the loader takes it too; it needs three's decoder: 1 more small file from the CDN)
#
# RULES IT APPLIES
#   Axes: Blender (x, y, z) -> page (x, z, -y). Modifiers are applied. Each object keeps its place in the scene unless
#   origin= is given (an object: everything is written round that object's origin, which is how instanced assets are made).
#   Materials: the Principled BSDF is read: base colour (value or image), roughness, metallic, normal map image, alpha.
#   A material's custom properties choose how the page draws it:
#     mat['dream'] = 'std' | 'baked' | 'leaf' | 'chain' | 'water'
#     baked: the cheapest on the page. Colour x the light you baked into the mesh's colour attribute (1.0 = full sun and sky, 0 = black shade),
#            x dream_gain (2: the page's sun and sky on a white surface). No live light, no live shade taken. dream_display = 1 with dream_gain = 1:
#            the colour is shown as it is, past the page's tone curve (far layers with their haze painted in).
#     chain: mat['dream_pitch'] (m between parallel wires, 0.05), mat['dream_wire'] (wire width, 0.003). A flat panel is enough: no UVs, no texture.
#     water: dream_deep, dream_shallow ([r,g,b] linear), dream_ripple (0.055), dream_size ([m, m] of the two ripple layers), dream_drift, dream_f0, dream_lod
#     leaf:  dream_cutoff (0.5).  any: dream_rough, dream_metal, dream_normalScale, dream_twoSided
import bpy, sys, os, json, gzip, struct, math
import numpy as np
from mathutils import Vector, Matrix

PAGE = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], np.float64)  # rows: page x, y, z from Blender x, y, z
RW, RL = 9.145, 18.285  # the fence line (court + run-off), page metres

def _objs(what):
    if isinstance(what, str):
        c = bpy.data.collections.get(what)
        if not c: raise SystemExit('export: no collection ' + what)
        return [o for o in c.all_objects]
    return list(what)

def _image_of(sock, want=('TEX_IMAGE',), depth=0):
    # the first image feeding this socket, looking back through mixes and maps
    if not sock.is_linked or depth > 6: return None
    n = sock.links[0].from_node
    if n.type == 'TEX_IMAGE': return n.image
    for i in n.inputs:
        if i.is_linked:
            r = _image_of(i, want, depth + 1)
            if r: return r
    return None

_PIL = r"""
import sys; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np
from PIL import Image
a = np.load(sys.argv[1]); w, h, q = int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
im = Image.fromarray(a)
if (w, h) != im.size: im = im.resize((w, h), Image.LANCZOS)
im.save(sys.argv[2], 'WEBP', quality=q, method=6, exact=True)   # exact: the colour under the clear part is kept (small copies of a cut-out need it)
"""
def _save_webp(img, path, tex, q):
    """Any Blender picture (packed, on disk, made in memory; larger or smaller than tex) -> a real WebP, longest side at most tex.
    The pixels are read out of Blender and written by PIL, because Image.copy() + save() gave three wrong results in 5.2.6: a flat
    picture for one that is not packed, the packed PNG bytes under the .webp name when no scaling was needed, and "does not have
    any image data" for a picture not larger than tex."""
    import subprocess, tempfile
    w, h = img.size
    if w == 0 or h == 0:
        try: img.reload(); w, h = img.size
        except Exception: pass
    if w == 0 or h == 0: raise SystemExit('export: picture without pixels: ' + img.name)
    ch = img.channels; px = np.empty(w * h * ch, np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, ch)[::-1]   # Blender's rows run bottom up
    if ch == 1: px = np.repeat(px, 3, 2)
    if img.is_float and img.colorspace_settings.name not in ('Non-Color', 'Raw'):                       # a float picture holds linear light: to display values, as a saved 8-bit file has them
        c = np.clip(px[..., :3], 0, 1); px = np.concatenate([np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055), px[..., 3:]], 2)
    if px.shape[2] == 4 and float(px[..., 3].min()) > .999: px = px[..., :3]                             # no clear part: no alpha channel
    a = (np.clip(px, 0, 1) * 255 + .5).astype(np.uint8)
    if a[..., :3].std() < .5 and max(w, h) > 8: print('export: WARNING picture %s is one flat colour (%s): is it loaded?' % (img.name, a[0, 0].tolist()))
    k = min(1.0, tex / max(w, h)); W, H = max(1, round(w * k)), max(1, round(h * k))
    t = tempfile.NamedTemporaryFile(suffix='.npy', delete=False); t.close(); np.save(t.name, a)
    try:
        r = subprocess.run(['/usr/bin/python3', '-c', _PIL, t.name, path, str(W), str(H), str(q)], capture_output=True, text=True)
        if r.returncode: raise SystemExit('export: could not write %s: %s' % (path, r.stderr.strip()[-300:]))
    finally: os.remove(t.name)
    b = open(path, 'rb').read(12)
    if b[:4] != b'RIFF' or b[8:12] != b'WEBP': raise SystemExit('export: %s is not a WebP file' % path)
    return (W, H)

SHARE = False   # export.SHARE = True before pack(): pictures are named after the picture alone, so assets that use one atlas ship one copy of it (give shared pictures the same tex and q)
def _material(m, name, out, tex, q, seen):
    r = dict(name=m.name if m else 'none', kind='std', color=[.5, .5, .5], rough=.8, metal=0.0)
    if not m: return r
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.use_nodes and m.node_tree else None
    def put(img, tag):
        key = img.name
        if key not in seen:
            stem = ''.join(ch if ch.isalnum() else '_' for ch in os.path.splitext(img.name)[0]); f = (stem if SHARE else '%s_%s' % (name, stem)) + '.webp'   # SHARE: one file a picture, whatever asset uses it
            seen[key] = (f, _save_webp(img, os.path.join(out, f), tex, q))
        return seen[key][0]
    if b:
        bc = b.inputs['Base Color']; img = _image_of(bc)
        if img: r['map'] = put(img, 'c'); r['color'] = [1, 1, 1]
        else: r['color'] = [round(float(v), 4) for v in bc.default_value[:3]]
        r['rough'] = round(float(b.inputs['Roughness'].default_value), 3); r['metal'] = round(float(b.inputs['Metallic'].default_value), 3)
        nm = _image_of(b.inputs['Normal'])
        if nm: r['normalMap'] = put(nm, 'n')
        if b.inputs['Alpha'].is_linked: r['alpha'] = 'test'; r['kind'] = 'leaf'; r['twoSided'] = True
    if not m.use_backface_culling and r['kind'] == 'std' and m.get('dream_twoSided'): r['twoSided'] = True
    if m.get('dream'): r['kind'] = str(m['dream'])
    for k in m.keys():
        if k.startswith('dream_'):
            v = m[k]; r[k[6:]] = [round(float(x), 5) for x in v] if hasattr(v, '__len__') and not isinstance(v, str) else (v if isinstance(v, (str, bool)) else round(float(v), 5))
    if r['kind'] in ('chain', 'leaf'): r['twoSided'] = True
    return r

def pack(name, what, out, tex=1024, q=82, origin=None, glb=False, quiet=False):
    """Write <out>/<name>.dpk (+ textures, + <name>.json). Returns the numbers."""
    os.makedirs(out, exist_ok=True); objs = [o for o in _objs(what) if o.type in ('MESH', 'CURVE', 'SURFACE', 'FONT', 'META')]
    if not objs: raise SystemExit('export: nothing to pack for ' + name)
    dg = bpy.context.evaluated_depsgraph_get(); inv = origin.matrix_world.inverted() if origin else Matrix()
    per = {}  # material -> lists of arrays
    for o in objs:
        e = o.evaluated_get(dg); me = e.to_mesh()
        if not me or not len(me.polygons): e.to_mesh_clear(); continue
        me.calc_loop_triangles(); nt = len(me.loop_triangles)
        W = np.array(inv @ o.matrix_world, np.float64); R3 = W[:3, :3]; NR = np.linalg.inv(R3).T; flip = np.linalg.det(R3) < 0
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3).astype(np.float64) @ R3.T + W[:3, 3]
        lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
        cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3).astype(np.float64) @ NR.T; cn /= np.maximum(np.linalg.norm(cn, axis=1, keepdims=True), 1e-9)
        tl = np.empty(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3)
        if flip: tl = tl[:, ::-1]
        tm = np.empty(nt, np.int32); me.loop_triangles.foreach_get('material_index', tm)
        uv = None
        if me.uv_layers.active: uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        col = None; ca = me.color_attributes.active_color or (me.color_attributes[0] if len(me.color_attributes) else None)
        if ca:
            c = np.empty(len(ca.data) * 4, np.float32); ca.data.foreach_get('color', c); c = c.reshape(-1, 4)[:, :3]; col = c[lv] if ca.domain == 'POINT' else c
        for mi in np.unique(tm):
            mat = e.material_slots[mi].material if mi < len(e.material_slots) else None; L = tl[tm == mi].ravel()
            d = per.setdefault(mat, dict(p=[], n=[], u=[], c=[], hasu=True, hasc=True))
            d['p'].append(co[lv[L]] @ PAGE.T); d['n'].append(cn[L] @ PAGE.T)
            if uv is not None: d['u'].append(uv[L])
            else: d['hasu'] = False
            if col is not None: d['c'].append(col[L])
            else: d['hasc'] = False
        e.to_mesh_clear()
    blob = bytearray(); meshes = []; mats = []; seen = {}; lo = np.full(3, 1e9); hi = np.full(3, -1e9); tris = 0
    def put(a):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
    for mat, d in per.items():
        p = np.vstack(d['p']); n = np.vstack(d['n']); c0 = (p.min(0) + p.max(0)) / 2; s = float(np.abs(p - c0).max()) * 1.0001 + 1e-9
        pq = np.round((p - c0) / s * 32767).astype(np.int16); nq = np.round(n * 127).astype(np.int8); cols = [pq.astype(np.int32), nq.astype(np.int32)]; rec = dict(name=mat.name if mat else 'none', mat=len(mats), c=[round(float(v), 5) for v in c0], s=round(s, 6))
        if d['hasu'] and d['u']:
            u = np.vstack(d['u']); u0 = u.min(0); du = np.maximum(u.max(0) - u0, 1e-9); uq = np.round((u - u0) / du * 65535).astype(np.uint16); cols.append(uq.astype(np.int32)); rec['ub'] = [float(u0[0]), float(u0[1]), float(du[0]), float(du[1])]
        else: uq = None
        if d['hasc'] and d['c']: cq = np.round(np.clip(np.vstack(d['c']), 0, 1) * 255).astype(np.uint8); cols.append(cq.astype(np.int32))
        else: cq = None
        key = np.hstack(cols); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); back = back.ravel()
        rec['p'] = put(pq[first]); rec['n'] = put(nq[first])
        if uq is not None: rec['u'] = put(uq[first])
        if cq is not None: rec['col'] = put(cq[first])
        big = len(first) > 65535; rec['i32'] = bool(big); rec['i'] = put(back.astype(np.uint32 if big else np.uint16)); rec['tris'] = len(back) // 3; rec['verts'] = int(len(first))
        r = float(np.linalg.norm(p - c0, axis=1).max()); rec['bs'] = [round(float(v), 4) for v in c0] + [round(r, 4)]
        m = _material(mat, name, out, tex, q, seen); m['vcol'] = cq is not None; mats.append(m); meshes.append(rec); lo = np.minimum(lo, p.min(0)); hi = np.maximum(hi, p.max(0)); tris += rec['tris']
    size = [round(2 * float(max(abs(lo[0]), abs(hi[0]))), 4), round(float(hi[1]), 4), round(2 * float(max(abs(lo[2]), abs(hi[2]))), 4)]  # twice its furthest reach from its own upright, its top above its own origin: what the layout's "h" and "r" are fitted to
    head = json.dumps(dict(v=1, name=name, size=size, meshes=meshes, mats=mats), separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
    raw = struct.pack('<I', len(head)) + head + bytes(blob); f = os.path.join(out, name + '.dpk'); open(f, 'wb').write(gzip.compress(raw, 9))
    import slim; slim.slim(f)   # smaller with nothing lost: corners in the order the triangles use them, steps, no normals on baked meshes (slim.py)
    texs = [dict(file=v[0], size=list(v[1]), bytes=os.path.getsize(os.path.join(out, v[0]))) for v in seen.values()]
    info = dict(name=name, file=name + '.dpk', bytes=os.path.getsize(f), raw=len(raw), tris=tris, verts=sum(m['verts'] for m in meshes), draws=len(meshes), materials=[dict(name=m['name'], kind=m['kind']) for m in mats], textures=texs,
                bytes_all=os.path.getsize(f) + sum(t['bytes'] for t in texs), size=size, box=dict(min=[round(float(v), 3) for v in lo], max=[round(float(v), 3) for v in hi]))
    if glb:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs: o.select_set(True)
        g = os.path.join(out, name + '.glb'); bpy.ops.export_scene.gltf(filepath=g, use_selection=True, export_apply=True, export_yup=True, export_meshopt_compression_enable=True, export_image_format='WEBP'); info['glb_bytes'] = os.path.getsize(g)
    json.dump(info, open(os.path.join(out, name + '.json'), 'w'), indent=1)
    if not quiet:
        print('PACK %-14s %8d bytes (%d raw)  %7d tris  %6d verts  %d draw(s)  mats %s' % (name, info['bytes'], len(raw), tris, info['verts'], len(meshes), ', '.join('%s:%s' % (m['name'], m['kind']) for m in mats)))
        for t in texs: print('     tex %-40s %dx%d  %d bytes' % (t['file'], t['size'][0], t['size'][1], t['bytes']))
        if glb: print('     glb+meshopt %d bytes' % info['glb_bytes'])
    return info

def instances(objs, round_to=3):
    """Objects that share one mesh -> manifest rows [x, y, z, headingDeg, scale] in page axes (heading: turn about the up axis)."""
    out = []
    for o in _objs(objs):
        t, r, s = o.matrix_world.decompose(); e = r.to_euler('XYZ')
        out.append([round(t.x, round_to), round(t.z, round_to), round(-t.y, round_to), round(math.degrees(e.z), 1), round((s.x + s.y + s.z) / 3, 3)])
    return out

def shade(path, casters, res=512, spp=32, sun_el=75, sun_az=30):
    """The court's baked shade, the frame court/light.webp has: the fence rectangle (2 x 9.145 by 2 x 18.285 m) seen from
    above, far baseline (page -z) at the top, res x 2res pixels. Red: the share of the sun that gets through. Green (and
    blue): the share of the open sky. Both stored x0.9 (230 = nothing in the way). casters: the objects that throw it."""
    sc = bpy.context.scene; keep = dict(engine=sc.render.engine, cam=sc.camera, world=sc.world, vt=sc.view_settings.view_transform, look=sc.view_settings.look, exp=sc.view_settings.exposure, rx=sc.render.resolution_x, ry=sc.render.resolution_y, fp=sc.render.filepath, ft=sc.render.film_transparent)
    hidden = {o: o.hide_render for o in bpy.data.objects}; casters = set(_objs(casters)); col = sc.collection
    w = bpy.data.materials.new('_shade_white'); w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (.5, .5, .5, 1); b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    me = bpy.data.meshes.new('_shade_court'); me.from_pydata([(-RW, -RL, 0), (RW, -RL, 0), (RW, RL, 0), (-RW, RL, 0)], [], [(0, 1, 2, 3)]); me.materials.append(w); ct = bpy.data.objects.new('_shade_court', me); col.objects.link(ct)
    for o in bpy.data.objects:
        if o.type in ('MESH', 'CURVE', 'SURFACE', 'FONT', 'META'): o.hide_render = not (o in casters or o is ct)
        if o.type == 'LIGHT': o.hide_render = True
    vis = {o: (o.visible_camera, o.visible_diffuse) for o in casters}
    for o in casters: o.visible_camera = False
    ct.visible_diffuse = False
    cd = bpy.data.cameras.new('_shade_cam'); cd.type = 'ORTHO'; cd.sensor_fit = 'VERTICAL'; cd.ortho_scale = 2 * RL; co = bpy.data.objects.new('_shade_cam', cd); co.location = (0, 0, 80); cd.clip_end = 400; col.objects.link(co); sc.camera = co
    el, az = math.radians(sun_el), math.radians(sun_az); D = Vector((math.cos(el) * math.sin(az), -math.cos(el) * math.cos(az), math.sin(el)))  # page (x, y, z) -> Blender (x, -z, y)
    sl = bpy.data.lights.new('_shade_sun', 'SUN'); sl.angle = .0093; so = bpy.data.objects.new('_shade_sun', sl); so.rotation_euler = D.to_track_quat('Z', 'Y').to_euler(); col.objects.link(so)
    wd = bpy.data.worlds.new('_shade_world'); wd.use_nodes = True; bg = next(n for n in wd.node_tree.nodes if n.type == 'BACKGROUND'); sc.world = wd
    sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = spp; cy.use_denoising = True; cy.max_bounces = 0; cy.transparent_max_bounces = 32
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
        for x in p.devices: x.use = x.type == 'METAL'
        cy.device = 'GPU'
    except Exception as e: print('shade: CPU', e)
    sc.view_settings.view_transform = 'Raw'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0; sc.render.resolution_x = res; sc.render.resolution_y = 2 * res; sc.render.resolution_percentage = 100; sc.render.film_transparent = False
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.render.image_settings.color_depth = '8'; tmp = os.path.splitext(path)[0]
    def shot(tag):
        sc.render.filepath = tmp + tag + '.png'; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(tmp + tag + '.png'); i.colorspace_settings.name = 'Non-Color'; a = np.empty(res * 2 * res * 4, np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); os.remove(tmp + tag + '.png'); return a.reshape(2 * res, res, 4)[:, :, 0]
    bg.inputs[0].default_value = (0, 0, 0, 1); bg.inputs[1].default_value = 0; sl.energy = math.pi * 2 * .9 / math.sin(el); sun = shot('_sun')   # a white floor under the sun alone reads 0.9 where nothing is in the way
    sl.energy = 0; bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.8; sky = shot('_sky')                                # and 0.9 under an even sky alone
    out = bpy.data.images.new('_shade', res, 2 * res, alpha=False); px = np.ones((2 * res, res, 4), np.float32); px[:, :, 0] = np.clip(sun, 0, 1); px[:, :, 1] = px[:, :, 2] = np.clip(sky, 0, 1)
    out.colorspace_settings.name = 'Non-Color'; out.pixels.foreach_set(px.ravel()); out.file_format = 'WEBP'; out.filepath_raw = path; out.save(filepath=path, quality=90); bpy.data.images.remove(out)
    for o in (ct, co, so): bpy.data.objects.remove(o)
    for o, h in hidden.items():
        try: o.hide_render = h
        except ReferenceError: pass
    for o, (a, b_) in vis.items(): o.visible_camera = a; o.visible_diffuse = b_
    sc.render.engine = keep['engine']; sc.camera = keep['cam']; sc.world = keep['world']; sc.view_settings.view_transform = keep['vt']; sc.view_settings.look = keep['look']; sc.view_settings.exposure = keep['exp']; sc.render.resolution_x = keep['rx']; sc.render.resolution_y = keep['ry']; sc.render.filepath = keep['fp']; sc.render.film_transparent = keep['ft']
    print('SHADE %s  %dx%d  %d bytes  sun mean %.3f  sky mean %.3f' % (os.path.basename(path), res, 2 * res, os.path.getsize(path), float(sun.mean()), float(sky.mean()))); return os.path.getsize(path)

if __name__ == '__main__' and '--' in sys.argv:
    A = sys.argv[sys.argv.index('--') + 1:]; g = lambda k, d=None: A[A.index(k) + 1] if k in A else d
    what = g('--collection') or ([bpy.data.objects[n] for n in g('--objects').split(',')] if g('--objects') else [o for o in bpy.context.scene.objects])
    pack(g('--name', 'asset'), what, g('--out', os.getcwd()), tex=int(g('--tex', 1024)), q=int(g('--q', 82)), glb='--glb' in A)
