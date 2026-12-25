# The stand-in world built from dream/layout/layout.json itself (the layout's own blockout shapes), packed for the live page:
# every asset is named after its layout element and placed through tools/manifest.py. Grey big shapes; what is tested is the
# page side: the see-through fence in front of the lake at frame 0, water, far layers without fog, cost.
#   Blender -b --factory-startup --python-exit-code 1 --python layout_standin.py
import bpy, sys, os, json, math, re, subprocess
import numpy as np
from mathutils import Vector
LIVE = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/'; LAY = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/layout/'
sys.path.insert(0, LIVE + 'tools'); import export
OUT = LIVE + 'out/lay/'; os.makedirs(OUT, exist_ok=True)
src = open(LAY + 'build.py').read(); src = src[:src.index('# ---- light:')]          # the blockout's shapes, not its lights, cameras or renders
argv = sys.argv; sys.argv = [argv[0]]; G = {'__file__': LAY + 'build.py', '__name__': 'blockout'}; exec(compile(src, 'build.py', 'exec'), G); sys.argv = argv
L = G['L']; B = G['B']; col = G['col']; E = {e['id']: e for e in L['elements']}; RW, RL = G['RW'], G['RL']
base = lambda n: re.sub(r'\.\d+$', '', n)
O = {}
for o in list(col.objects):
    if o.type == 'MESH': O.setdefault(base(o.name), []).append(o)
SUN = np.array(B(*L['sun']['dir_to_sun']))
def light(o):                                             # sun and sky from the face's own direction, into the corners: stands for a real bake
    me = o.data; cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)
    Lg = np.clip(.26 + .12 * cn[:, 2] + .62 * np.clip(cn @ SUN, 0, 1), 0, 1)
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    a = me.color_attributes.new('light', 'FLOAT_COLOR', 'CORNER'); a.data.foreach_set('color', np.hstack([np.repeat(Lg[:, None], 3, 1), np.ones((len(Lg), 1))]).astype(np.float32).ravel())
MC = {}
def kind(objs, k, **props):                               # each asset its own copy of a material, marked with how the page draws it
    for o in objs:
        for i, m in enumerate(o.data.materials):
            key = (m.name, k, json.dumps(props, sort_keys=True))
            if key not in MC:
                c = m.copy(); c.name = m.name + '_' + k; c['dream'] = k
                for p, v in props.items(): c['dream_' + p] = v
                MC[key] = c
            o.data.materials[i] = MC[key]
        if k == 'baked' and not props.get('display'): light(o)
    return objs
I = {}; R = []                                             # numbers; the recipe's assets
def out(id, names, k='baked', asset=None, **props):
    objs = [o for n in names for o in O.get(n, [])]
    if not objs: print('MISSING', id, names); return
    I[id] = export.pack(id, kind(objs, k, **props), OUT); a = dict(id=id, file=id + '.dpk'); a.update(asset or {}); R.append(a)
# the terrace: the court's own rectangle is cut out of it (the page's court lies there at y = 0)
ter = O['terrace'][0]; bpy.ops.mesh.primitive_cube_add(size=1, location=B(0, -0.2, 0)); cut = bpy.context.object; cut.scale = (2 * RW, 2 * RL, 1.0); cut.display_type = 'WIRE'; cut.hide_render = True
md = ter.modifiers.new('court', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = cut; bpy.context.view_layer.update()
for id in ('terrace', 'far_strip', 'path_right', 'path_right_to_cedar', 'path_left', 'back_lawn', 'edge_right', 'bed_left'): out(id, [id], 'std', dict(receive=True))
for id in ('retaining_far', 'lower_terrace', 'slope', 'path_left_shelf', 'wall_left_back', 'upper_land', 'hedge_back', 'cedar_bench', 'bench_left', 'cliff', 'cliff_spur'): out(id, [id])
out('hedge', ['hedge'], asset=dict(cast=True)); out('villa_roof', ['villa_roof', 'villa_roof_walls']); out('umbrellas', ['umbrella', 'lounger'], asset=dict(at=[0, 0, 0])); out('cedar', ['cedar_trunk', 'cedar_tier'], asset=dict(at=[0, 0, 0]))
out('bed_trees', ['palm_trunk', 'palm_crown'], asset=dict(cast=True, items=[])); out('pines_top', ['pine_trunk', 'pine_canopy'], asset=dict(items=[]))
pots = O.pop('pot') + O.pop('pot_plant'); O['pots_r'] = [o for o in pots if sum((v.co.x for v in o.data.vertices)) > 0]; O['pots_l'] = [o for o in pots if o not in O['pots_r']]
out('pots_right', ['pots_r'], asset=dict(cast=True, at=[0, 0, 0])); out('pots_left', ['pots_l'], asset=dict(cast=True, at=[0, 0, 0]))
out('fence_frame', ['fence_posts', 'fence_rails', 'gate_left', 'gate_right'], 'std', dict(of='fence', cast=True, instances=[[0, 0, 0, 0, 1]])); out('climbers', ['climber'], asset=dict(of='fence', instances=[[0, 0, 0, 0, 1]]))
# the lake, the far layers: no page fog on them; the far layers' colours are shown as they are (their haze is in the colour)
out('lake', ['lake'], 'water', dict(fog=False, far=True, at=[0, 0, 0]))
far = [n for n in O if n.startswith('ridge ')] + ['village', 'hamlet']
for n in far:
    for o in O.get(n, []):
        r = next((r for r in L['far']['ridges'] if 'ridge ' + r['id'] == n), None); c = [v / 255 for v in r['draw']] if r else [.78, .80, .80]
        lin = [((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c]; m = bpy.data.materials.new('far_' + n); m.use_nodes = True; next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (*lin, 1); o.data.materials.clear(); o.data.materials.append(m)
out('far_picture', far, 'baked', dict(fog=False, far=True, phase=0), display=1, gain=1)
# the two plant kinds that the layout places by "items": one cone built round its own origin, fitted to each item's h and r by the page
it = E['cypress_pair']['items'][0]; cone = G['lathe']('cone', (0, 0, 0), [(.5, .3), (1, 3), (.8, 6), (.35, 9), (.02, 10)], 'dark', 10); O['cone'] = [cone]
out('cypress_pair', ['cone'], asset=dict(file='cone.dpk')); R.append(dict(id='sentinel', file='cone.dpk', cast=True)); os.replace(OUT + 'cypress_pair.dpk', OUT + 'cone.dpk')
# the fence's wire: one flat bay, 1 bay wide and as high as the layout says, standing on the middle of its own foot
f = E['fence']; bw, h = f['bay'], f['h']; bay = G['mesh']('bay', [(-bw / 2, 0, f['bottom_wire_y']), (bw / 2, 0, f['bottom_wire_y']), (bw / 2, 0, h), (-bw / 2, 0, h)], [(0, 1, 2, 3)], 'steel'); O['bay'] = [bay]
out('fence', ['bay'], 'chain', dict(use='bays', file='bay.dpk'), pitch=.05, wire=.0025); os.replace(OUT + 'fence.dpk', OUT + 'bay.dpk')
for a in R:                                                # built where they stand: the layout's places are not applied twice
    if a['id'] in ('bed_trees', 'pines_top'): a.pop('items'); a['instances'] = [[0, 0, 0, 0, 1]]
    if a.get('at') == [0, 0, 0]: a.pop('at'); a['instances'] = [[0, 0, 0, 0, 1]]
json.dump(dict(far=30000, assets=R), open(OUT + 'recipe.json', 'w'), indent=1); json.dump(I, open(OUT + 'numbers.json', 'w'), indent=1)
print(subprocess.run(['/usr/bin/python3', LIVE + 'tools/manifest.py', '--recipe', OUT + 'recipe.json', '--out', OUT + 'manifest.json'], capture_output=True, text=True).stdout.strip())
print('TOTAL', sum(v['bytes_all'] for v in I.values()), 'bytes;', sum(v['tris'] for v in I.values()), 'tris in files;', len(R), 'assets')
