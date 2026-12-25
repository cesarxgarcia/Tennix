# for every element of layout.json: in which frames it is inside the picture (per phase) and how big it gets on screen. Nothing here knows what hides what.
from lib import *
L = json.load(open(HERE + 'layout.json')); C = cams(); F = C['frames']; EC = json.load(open(HERE + 'tmp/endcams.json'))
def probes(e):
    k = e['kind']; P = []
    if k == 'box': (x0, y0, z0), (x1, y1, z1) = e['min'], e['max']; P = [(x, y, z) for x in np.linspace(x0, x1, 3) for y in (max(y0, -1), y1) for z in np.linspace(max(z0, -60), min(z1, 40), 9)]
    elif k == 'prism': P = [(x, e['y1'], z) for x, z in e['poly']]
    elif k == 'hedge': P = [(x, y, z) for x in e['x'] for y in (0, e['crest']) for z in np.linspace(e['z'][0], e['z'][1], 25)]
    elif k == 'fence': P = [(x, y, z) for s in e['posts'].values() for x, z in s for y in (0, e['h'])]
    elif k in ('cones', 'palms', 'pines'): P = [(it['at'][0] + dx, max(it['at'][1], 0) + (it['at'][1] + it['h'] - max(it['at'][1], 0)) * t, it['at'][2]) for it in e['items'] for t in (0, .5, 1) for dx in (-it['r'], 0, it['r'])]
    elif k == 'cedar': P = [(e['at'][0] + dx, y, e['at'][2] + dz) for y in (0, e['clear_trunk'], e['h'] * .6, e['h']) for dx, dz in ((0, 0), (-e['crown_r'], 0), (e['crown_r'], 0), (0, e['crown_r']))]
    elif k == 'pine': P = [(e['at'][0] + dx, y, e['at'][2]) for y in (0, e['canopy_y'][0], e['h']) for dx in (-e['canopy_r'], 0, e['canopy_r'])]
    elif k == 'cliff': P = [(x - e['lean'] * t, e.get('base', [0] * 9)[i] + (e['top_h'][i] - e.get('base', [0] * 9)[i]) * t, z) for i, (x, z) in enumerate(e['foot']) for t in (0, .5, 1)]
    elif k == 'roof': P = [(x, y, z) for x in (e['min'][0], e['max'][0]) for z in (e['min'][1], e['max'][1]) for y in (e['eaves'], e['ridge'])]
    elif k == 'pots': P = [(x, y, z) for x, z in e['at'] for y in (0, e['h'] + e['plant_h'])]
    elif k == 'umbrellas': P = [(x, e['y'] + y, z) for x, z in e['at'] for y in (0, e['h'])]
    elif k == 'skirt': P = [(x, e['y_in'], z) for x, z in e['inner']]
    return np.array(P, float) if P else None
PH = [('A', 0, 26), ('B', 27, 110), ('C', 111, 170), ('D', 171, 266)]; rows = []
def see(fr, P):
    uv, w, ok = project(fr, P); ins = ok & (uv[:, 0] > 0) & (uv[:, 0] < 1) & (uv[:, 1] > 0) & (uv[:, 1] < 1)
    if not ins.any(): return 0, 0, 0
    u = np.clip(uv[ok], 0, 1); return 1, (u[:, 1].max() - u[:, 1].min()) * 787.5, (u[:, 0].max() - u[:, 0].min()) * 1400
for e in L['elements'] + L.get('options', []):
    P = probes(e)
    if P is None: continue
    r = dict(id=e['id'], tier=e['tier'], by=e['by']); best = (0, 0, -1); first = None
    for nm, a, b in PH:
        n = 0
        for f in range(a, b + 1):
            s, h, w = see(F[f], P); n += s
            if s and first is None: first = f
            if s and h > best[0] and f < 171: best = (h, w, f)
        r[nm] = n
    r['first'] = first; r['peak_h_px'], r['peak_w_px'], r['peak_f'] = round(best[0]), round(best[1]), best[2]
    for k in ('E1', 'E2'): r[k] = see(EC[k], P)[0]
    rows.append(r)
json.dump(rows, open(HERE + 'tmp/vis.json', 'w'), indent=1)
for r in rows: print('%-20s t%d %-6s A %2d/27  B %2d/84  C %2d/60  D %2d/96  first %s  peak %4d x %4d px at f%s  E1 %d E2 %d' % (r['id'], r['tier'], r['by'], r['A'], r['B'], r['C'], r['D'], r['first'], r['peak_h_px'], r['peak_w_px'], r['peak_f'], r['E1'], r['E2']))
# the lake band, the far shore, the walkers
print('--- lake band under the horizon, straight ahead over the far edge (degrees; px of 787), and over the hedge on the right')
for f in (0, 10, 17, 26, 40, 60, 100, 112, 116, 118):
    fr = F[f]; y, z, x = fr['pos'][1], fr['pos'][2], fr['pos'][0]; edge = math.degrees(math.atan2(y, z + 19.4)); shore = math.degrees(math.atan2(y - L['lake_y'], 2950)); px = 787.5 / (2 * math.tan(math.radians(fr['fov'] / 2))) * (math.tan(math.radians(edge)) - math.tan(math.radians(shore)))
    lat = 12.15 - x; dip = math.degrees(math.atan2(y - 0.55, lat / math.sin(math.radians(60)))); crest = math.degrees(math.atan2(y - 1.10, lat / math.sin(math.radians(60))))
    print('f%3d eye %.2f  far edge -%.2f  far shore -%.2f  band %.2f deg = %3d px | hedge at 60 deg bearing: over dips %.2f, over crests %.2f deg of water' % (f, y, edge, shore, edge - shore, px, dip - shore, crest - shore))
