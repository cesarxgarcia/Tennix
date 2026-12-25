#!/usr/bin/env python3
# Tennix · dream world · layout.json + a recipe -> the manifest dream.js reads. Same names: an asset's id is the layout element's id.
#
#   python3 manifest.py --recipe recipe.json --out /abs/v2/dream/manifest.json [--layout /abs/dream/layout/layout.json]
#
# The recipe is the manifest without the places: { "far", "haze", "shade", "backdrop", "assets": [ { "id", "file" | "lod", … } ] }.
# For every asset the places are taken from the layout element called "of" (left out: the asset's own id):
#   element has "items" [{at:[x,y,z],h,r}]  -> copied as they are (dream.js fits the file's height to h and its half width to r)
#   element has "at" [[x,z],…] (+ "y")      -> copied as they are (copies at the file's own size)
#   element has one "at" [x,y,z] (+ h, r)   -> copied (cedar: "crown_r" is its r)
#   "use": "bays"   (the fence)             -> one copy between each pair of posts, turned along its side; a bay file is 1 bay wide
#                                              (layout "bay"), standing on its own origin at the middle of its foot, its width along x
#   "use": "posts" | "corners"              -> one copy at every post (each once) | at the four corners
#   anything else (prism, box, cliff, disc) -> no places: the file was built where it stands and is put at the origin
# "phase" left out: tier 1 -> 0 (in the first frame), every other tier -> 1 (may land later and dissolve in).
# An asset that names no layout element is passed through as written (rows in "instances").
import json, sys, math, argparse, os
ap = argparse.ArgumentParser(); ap.add_argument('--recipe', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--layout', default='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/layout/layout.json'); A = ap.parse_args()
L = json.load(open(A.layout)); E = {e['id']: e for e in L['elements']}; R = json.load(open(A.recipe)); out = dict(R); out['assets'] = []
r3 = lambda v: round(float(v), 3)
for a in R['assets']:
    a = dict(a); e = E.get(a.pop('of', a['id'])); use = a.pop('use', None)
    if e is None:
        if use: sys.exit('asset %s: no layout element to take %s from' % (a['id'], use))
        out['assets'].append(a); continue
    a.setdefault('phase', 0 if e.get('tier', 1) <= 1 else 1)
    if 'instances' in a or 'items' in a or 'at' in a: pass                                   # the recipe's own places win
    elif use == 'bays':
        rows = []
        for side, P in e['posts'].items():
            for (x0, z0), (x1, z1) in zip(P, P[1:]):
                d = math.hypot(x1 - x0, z1 - z0); rows.append([r3((x0 + x1) / 2), 0, r3((z0 + z1) / 2), r3(math.degrees(math.atan2(-(z1 - z0), x1 - x0))), r3(d / e['bay']), r3(e['h'] / a.pop('file_h', e['h'])) if 'file_h' in a else 1, 1])
        a['instances'] = rows
    elif use in ('posts', 'corners'):
        seen = {}
        for side, P in e['posts'].items():
            for i, (x, z) in enumerate(P):
                corner = i in (0, len(P) - 1)
                if use == 'corners' and not corner: continue
                if use == 'posts' and corner and a.get('skip_corners'): continue
                seen[(r3(x), r3(z))] = 1
        a.pop('skip_corners', None); a['instances'] = [[x, 0, z, 0, 1] for x, z in seen]
    elif 'items' in e: a['items'] = [{k: it[k] for k in ('at', 'h', 'r', 'heading') if k in it} for it in e['items'] if 'at' in it]
    elif 'at' in e:
        a['at'] = e['at']
        if isinstance(e['at'][0], list):
            if 'y' in e: a['y'] = e['y']
        else:
            for k, to in (('h', 'h'), ('r', 'r'), ('crown_r', 'r')):
                if k in e and a.get('fit', True): a[to] = e[k]
    a.pop('fit', None); out['assets'].append(a)
json.dump(out, open(A.out, 'w'), separators=(',', ':'))
n = sum(len(a.get('instances') or a.get('items') or (a['at'] if a.get('at') and isinstance(a['at'][0], list) else [0])) for a in out['assets'])
print('MANIFEST %s  %d assets, %d copies, %d bytes; phase 0: %s' % (A.out, len(out['assets']), n, os.path.getsize(A.out), ', '.join(a['id'] for a in out['assets'] if not a.get('phase'))))
