# what the loop's cameras see, as numbers: for every phase, how many frames each spot of ground (and anything standing on it) is in the picture
from lib import *
C = cams(); F = C['frames']
PH = [('A 0-26 start: near player in shot', 0, 26), ('B 27-110 ball flies, close-up at the net', 27, 110), ('C 111-170 rise and tilt down', 111, 170), ('D 171-266 bird\'s-eye (as today)', 171, 266)]
N = 301; xs = np.linspace(-150, 150, N); X, Z = np.meshgrid(xs, xs)     # 1 m cells, page x and z
HS = [0, 1, 2, 4, 7, 12, 18, 25]
def inside(fr, pts, m=1.0):
    uv, w, ok = project(fr, pts); return ok & (uv[:, 0] > 0.5 - m / 2) & (uv[:, 0] < 0.5 + m / 2) & (uv[:, 1] > 0.5 - m / 2) & (uv[:, 1] < 0.5 + m / 2)
def count(fr_list):
    g = np.zeros(N * N); col = np.zeros(N * N)
    for fr in fr_list:
        g += inside(fr, np.c_[X.ravel(), np.zeros(N * N), Z.ravel()]); c = np.zeros(N * N, bool)
        for h in HS: c |= inside(fr, np.c_[X.ravel(), np.full(N * N, h), Z.ravel()])
        col += c
    return g.reshape(N, N), col.reshape(N, N)
out = {}
for name, a, b in PH: out[name] = count(F[a:b + 1])
# the end pulled back to show the whole court: straight down over the court's centre. E1 = the lines and 1.5 m round them; E2 = the whole fenced area
def endcam(H):
    q = dict(F[266]); mw = np.eye(4); mw[:3, 0] = (1, 0, 0); mw[:3, 1] = (0, 0, -1); mw[:3, 2] = (0, 1, 0); mw[:3, 3] = (0, H, 0); q['mw'] = list(mw.T.ravel()); q['pos'] = [0, H, 0]; return q
E1 = endcam((CB + 1.5) / math.tan(math.radians(16))); E2 = endcam((RL + 0.7) / math.tan(math.radians(16)))
out['E1 end pulled back: whole court (camera %.1f m up)' % E1['pos'][1]] = count([E1]); out['E2 end pulled back: whole fenced area (camera %.1f m up)' % E2['pos'][1]] = count([E2])
np.savez_compressed(HERE + 'tmp/seen.npz', names=np.array(list(out)), **{'g%d' % i: v[0] for i, v in enumerate(out.values())}, **{'c%d' % i: v[1] for i, v in enumerate(out.values())})
json.dump({'E1': E1, 'E2': E2}, open(HERE + 'tmp/endcams.json', 'w'))
# far field: bearing (0 = -z, + toward +x) by elevation, frames per phase the direction is in the picture
az = np.arange(-180, 180.5, 1.0); el = np.arange(-30, 45.5, 0.5); A, Ev = np.meshgrid(np.radians(az), np.radians(el)); D = np.c_[(np.sin(A) * np.cos(Ev)).ravel(), np.sin(Ev).ravel(), (-np.cos(A) * np.cos(Ev)).ravel()]
far = {}
for name, a, b in PH[:3]:
    g = np.zeros(len(D))
    for fr in F[a:b + 1]: g += inside(fr, np.array(fr['pos']) + D * 1e5)
    far[name] = g.reshape(A.shape)
np.savez_compressed(HERE + 'tmp/seen_far.npz', az=az, el=el, **{'p%d' % i: v for i, v in enumerate(far.values())})
# numbers for seen.md
def rng(mask, arr): return (float(arr[mask].min()), float(arr[mask].max())) if mask.any() else None
rep = {}
for i, (name, (g, c)) in enumerate(out.items()):
    rep[name] = {'ground_x': rng(g > 0, X), 'ground_z': rng(g > 0, Z), 'column_x': rng(c > 0, X), 'column_z': rng(c > 0, Z), 'ground_cells_seen': int((g > 0).sum()), 'max_frames': int(c.max())}
for i, (name, g) in enumerate(far.items()):
    a_seen = az[(g > 0).any(0)]; rep[name]['bearing'] = (float(a_seen.min()), float(a_seen.max())) if len(a_seen) else None
    hz = g[np.abs(el).argmin()]; rep[name]['horizon_frames_by_bearing'] = {int(b): int(hz[list(az).index(b)]) for b in range(-90, 91, 10)}
    e_seen = el[(g > 0).any(1)]; rep[name]['elev'] = (float(e_seen.min()), float(e_seen.max())) if len(e_seen) else None
# when the horizon leaves the picture
for fr in F:
    f_, u_, r_ = fwd(fr); top = math.degrees(math.asin(f_[1])) + fr['fov'] / 2
    if top < 0: rep['horizon_out_at_frame'] = fr['f']; break
json.dump(rep, open(HERE + 'tmp/seen_numbers.json', 'w'), indent=1); print(json.dumps(rep, indent=1)[:6000])
