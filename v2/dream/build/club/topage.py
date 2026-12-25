# Clubhouse into the page: manifest_r5.json = round 4 with the left terraces cut for it, its plants off, the clubhouse in.
import json
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'; m = json.load(open(V + 'manifest_r4.json'))
BOX = [(-20.2, -12.9, -28.5, -7.0), (-26.2, -20.2, -27.0, -12.0)]; inbox = lambda p: any(x0 < p[0] < x1 and z0 < p[2] < z1 for (x0, x1, z0, z1) in BOX)
SWAP = {'r2/hillside.dpk': 'r2/hillside_club.dpk', 'r2/wall_left.dpk': 'r2/wall_left_club.dpk', 'r3p/garden_left.dpk': 'r3p/garden_left_club.dpk'}; out = 0; moved = 0
for a in m['assets']:
    a['file'] = SWAP.get(a['file'], a['file'])
    for k in ('items', 'instances'):
        if k not in a: continue
        keep = []
        for it in a[k]:
            p = it['at'] if isinstance(it, dict) else it[:3]
            if inbox(p): out += 1; continue
            if isinstance(it, dict) and p[1] == 0 and -14 < p[0] < -11 and -27 < p[2] < -8: it['at'] = [-14.6, 0, -30.2]; moved += 1   # the court-level cypress that stood in front of it: to its far end
            if isinstance(it, dict) and p == [-21.6, 5.34, -11]: it['at'] = [-22.4, 5.6, -8.3]; moved += 1   # the one that hid the near gable: 3 m to the side
            keep.append(it)
        a[k] = keep
# the cypresses: the two old card trees out, six real ones (trees/cypress.py, light baked) in their places, at their heights, never turned (the sun is baked in)
old = [a for a in m['assets'] if a['id'] in ('sentinel', 'cypress_far', 'cypress_pair')]; m['assets'] = [a for a in m['assets'] if a not in old]; ORDER = [0, 3, 1, 4, 2, 5]; n = 0; new = {}
for a in old:
    for it in a.get('items') or [dict(at=a['at'], h=a['h'])]:
        k = (ORDER[n % 6] if a['id'] != 'cypress_pair' else 2) + 1; n += 1; key = 'cyp%d%s' % (k, 'c' if a.get('cast') else '')
        new.setdefault(key, dict(id=key, file='trees/cyp%d.dpk' % k, phase=0, cast=bool(a.get('cast')), receive=False, items=[]))['items'].append(dict(at=it['at'], h=round(it['h'] * (1.06 if a['id'] == 'sentinel' else 1.0), 2), heading=0))
m['assets'] += list(new.values()); print('cypresses:', n, 'in', len(new), 'sets')
m['assets'].append(dict(id='clubhouse', file='club/club.dpk', phase=0, cast=False, receive=False))
m['assets'].append(dict(id='club_people', file='club/people.dpk', phase=0, cast=False, receive=False))   # the couple at the first railing table (club/people.py)
for a_ in m['assets']:
    if a_['id'] == 'hedge': a_['file'] = 'trees/hedge_run.dpk'; a_['receive'] = False   # the right hedge: real leaves, baked (trees/hedge.py)
    if a_['id'] == 'garden_left': a_['file'] = 'trees/garden_left_real.dpk'; a_['receive'] = False   # the left planting: real leaves on the same shapes, baked (trees/releaf.py)
m['note'] = 'Round 5: the clubhouse on the left terraces (club/build.py, light baked in Cycles); round 4 otherwise.'
m['assets'] = [a for a in m['assets'] if a['id'] not in ('dock', 'cove')]
m['assets'].append(dict(id='cove', file='dock/cove.dpk', phase=0, cast=False, receive=False, fog=False, fade=[70, 170], mirror=0.9))   # the lake brought up behind the far wall (dock/build.py)
m['assets'].append(dict(id='dock', file='dock/dock.dpk', phase=0, cast=False, receive=False))                              # the dock and its three boats, light baked
m['assets'] = [a for a in m['assets'] if a['id'] != 'vines']
m['assets'].append(dict(id='vines', file='trees/vines.dpk', phase=0, cast=True, receive=False, instances=[[0, 0, 0, 0, 1]]))   # vines on the fence: real leaves, light baked (trees/vines.py)
json.dump(m, open(V + 'manifest_r5.json', 'w'), indent=1); print('plants taken out of the footprint:', out, '· moved:', moved)
