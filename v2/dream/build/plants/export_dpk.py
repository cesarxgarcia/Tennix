# export_dpk.py: the kept plants as the page's own files (.dpk + WebP), written by the live agent's dream/page/tools/export.py into out/dpk/.
# Named after the layout element where there is one (hedge, cedar, cypress_pair, sentinel, bed_trees, pines_top); the others keep their own names.
# Every plant is material kind 'leaf' (cut-out, lit live by its bent normals; the vertex colours carry the baked dark of cores, undersides and feet).
#   Blender -b --factory-startup --python export_dpk.py
import bpy, sys, os, json, math
H = os.path.dirname(os.path.abspath(__file__)); OUT = H + '/out/'; DPK = OUT + 'dpk/'; sys.path.insert(0, H + '/../page/tools'); import export
JOBS = [('hedge', 'hedge_run', 'place'), ('cedar', 'pine_hero', 0), ('cypress_pair', 'cypress', 0), ('sentinel', 'cypress_b', 0), ('bed_trees', 'bed_tree', 0), ('bed_tree_b', 'bed_tree_b', 0), ('pines_top', 'pine_small_a', 0),
        ('pine_small_b', 'pine_small_b', 0), ('cypress_far', 'cypress_far', 0), ('climber_corner', 'climber_corner', 0), ('climber_wall', 'climber_wall', 0), ('bank_mass_a', 'bank_mass_a', 0), ('bank_mass_b', 'bank_mass_b', 0), ('bank_mass_c', 'bank_mass_c', 0), ('bank_mass_d', 'bank_mass_d', 0), ('hedge_low_a', 'hedge_low_a', 0), ('hedge_low_b', 'hedge_low_b', 0)]
rep = {}
for name, key, how in JOBS:
    bpy.ops.wm.open_mainfile(filepath=OUT + key + '.blend'); ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]; st = json.load(open(OUT + key + '.json')); m = ob.data.materials[0]
    m['dream'] = 'leaf'; m['dream_cutoff'] = .5; m['dream_rough'] = st['roughness']
    if how == 'place': ob.rotation_mode = 'XYZ'; ob.location = (12.15, -3.0475, 0); ob.rotation_euler = (0, 0, math.radians(-90)); bpy.context.view_layer.update()   # the hedge where the layout has it, its front toward the court
    r = export.pack(name, [ob], DPK, tex=st['texture_px'][0], q=82, origin=None if how == 'place' else ob, quiet=True)
    fs = sorted(f for f in os.listdir(DPK) if f.startswith(name + '.') or f.startswith(name + '_atlas')); rep[name] = dict(source=key, files={f: os.path.getsize(DPK + f) for f in fs if not f.endswith('.json')}, triangles=st['triangles'])
    print('DPK', name, key, rep[name]['files'])
json.dump(rep, open(DPK + '_plants.json', 'w'), indent=1)
