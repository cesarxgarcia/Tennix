# manifest_r3.py: v2/dream/manifest_como_b.json -> manifest_r3_plants.json with the round-3 plant changes (the user's calls). Prints where the two cypresses land on screen.
import json, numpy as np, math, os
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; H = os.path.dirname(os.path.abspath(__file__)); m = json.load(open(D + 'manifest_como_b.json')); AN = json.load(open(H + '/../land/bank_anchors.json'))
OUTS = ('cedar', 'climber_corner', 'climber_wall', 'bank_mass_a', 'bank_mass_b', 'bank_mass_c', 'bank_mass_d', 'pines_top', 'pine_small_b', 'bed_trees', 'bed_tree_b')
before = {a['id']: a for a in m['assets']}; m['assets'] = [a for a in m['assets'] if a['id'] not in OUTS]; m['decals'] = [d for d in m['decals'] if 'cedar' not in d['file']]; A = {a['id']: a for a in m['assets']}
CYP = json.load(open(H + '/cyp_r3.json')) if os.path.exists(H + '/cyp_r3.json') else dict(a=[13.5, 0, -18.6, 12.5], b=[15.1, 0, -19.9, 10.0])
A['cypress_pair']['items'] = [{'at': CYP['a'][:3], 'h': CYP['a'][3], 'heading': 70}]; A['sentinel']['items'] = [{'at': CYP['b'][:3], 'h': CYP['b'][3], 'heading': 150}] + [it for it in A['sentinel']['items'] if it['at'][0] < 0]
def at(shelf, z, dx=-.15): cl = sorted(AN['shelves'][shelf]['centre_line'], key=lambda p: p[2]); zs = [p[2] for p in cl]; return [round(float(np.interp(z, zs, [p[0] for p in cl])) + dx, 2), round(float(np.interp(z, zs, [p[1] for p in cl])) - .08, 2), z]
rh = {0: ([30, 23.5, 14, 9.5, 2.5, -3.5, -11.5, -15, -24, -31, -38.5], [6.5, 5.2, 7.4, 5.6, 6.8, 4.8, 7.6, 5.4, 6.2, 7.0, 5.5]), 1: ([34, 26, 19.5, 12, 6.5, -1.5, -8, -13, -21, -28, -35.5], [8.2, 6.4, 9.0, 7.0, 7.8, 9.4, 6.6, 8.6, 7.2, 9.2, 6.8]), 2: ([31, 22, 15.5, 8, 0.5, -6, -11, -18.5, -25.5, -33], [9.5, 7.2, 8.4, 10.2, 7.8, 9.0, 10.6, 8.0, 9.8, 7.6])}
A['sentinel']['items'] += [{'at': at(0, z), 'h': h, 'heading': int(z * 37) % 360} for z, h in zip(*rh[0])]
A['cypress_far']['items'] = [it for it in before['cypress_far']['items'] if it['at'][1] == 0] + [{'at': at(s, z), 'h': h, 'heading': int(z * 53) % 360} for s in (1, 2) for z, h in zip(*rh[s])]
m['assets'] += [{'id': 'vine_corner', 'file': 'r3p/vine_corner.dpk', 'phase': 0, 'cast': True, 'instances': [[0, 0, 0, 0, 1]]}, {'id': 'garden_left', 'file': 'r3p/garden_left.dpk', 'phase': 0, 'cast': False, 'instances': [[0, 0, 0, 0, 1]]},
                {'id': 'olive', 'file': 'r3p/olive.dpk', 'phase': 0, 'cast': False, 'items': [{'at': at(0, z, -.3), 'h': h, 'heading': hd} for z, h, hd in ((19., 4.4, 0), (-7.5, 4.8, 140), (-27.5, 4.2, 250))]},
                {'id': 'olive_b', 'file': 'r3p/olive_b.dpk', 'phase': 0, 'cast': False, 'items': [{'at': at(0, z, -.3), 'h': h, 'heading': hd} for z, h, hd in ((6., 4.0, 60), (-19.5, 4.5, 300))]}]
m['note'] = 'Round 3, plants only (the user\'s calls): stone pine and its shade out; the cypress pair by the far right corner; green on the fence there; the left side a terraced garden. Made by dream/plants/manifest_r3.py from manifest_como_b.json. | ' + m['note']
json.dump(m, open(D + 'manifest_r3_plants.json', 'w')); print('assets', len(m['assets']), 'removed', [k for k in OUTS if k in before])
c = json.load(open(H + '/../layout/cams.json'))
for f in (0, 10):
    e = c['frames'][f]; M = np.array(e['mw']).reshape(4, 4).T; V = np.linalg.inv(M); fl = (787 / 2) / math.tan(math.radians(e['fov']) / 2)
    def px(p): q = V @ np.array([*p, 1.]); return [round(700 + fl * q[0] / -q[2]), round(393.5 - fl * q[1] / -q[2])]
    print('frame', f, {k: (px(v[:3]), px([v[0], v[1] + v[3], v[2]])) for k, v in CYP.items()}, 'corner post', px([9.145, 0, -18.285]), px([9.145, 3, -18.285]), 'old pair', px([15.2, -6, 5.6]), px([15.2, 9, 5.6]), px([16.4, 7.6, 3.4]))
