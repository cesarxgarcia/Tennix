# export_r3.py: the round-3 plant files for the page, written by live/tools/export.py into v2/dream/r3p/ (the only repo folder this task names).
import bpy, sys, os, json, math
H = os.path.dirname(os.path.abspath(__file__)); OUT = H + '/out/'; DPK = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/r3p/'; sys.path.insert(0, H + '/../page/tools'); import export
rep = {}
for name, how in (('vine_corner', 'place'), ('garden_left', 'place'), ('olive', 0), ('olive_b', 0)):
    bpy.ops.wm.open_mainfile(filepath=OUT + name + '.blend'); ob = [o for o in bpy.data.objects if o.type == 'MESH'][0]; st = json.load(open(OUT + name + '.json')); m = ob.data.materials[0]; m['dream'] = 'leaf'; m['dream_cutoff'] = .5; m['dream_rough'] = st['roughness']
    export.pack(name, [ob], DPK, tex=st['texture_px'][0], q=82, origin=None if how == 'place' else ob, quiet=True)
    rep[name] = dict(files={f: os.path.getsize(DPK + f) for f in sorted(os.listdir(DPK)) if f.startswith(name + '.') or f.startswith(name + '_atlas')}, triangles=st['triangles']); print('DPK', name, rep[name])
json.dump(rep, open(OUT + 'r3p_report.json', 'w'), indent=1)
