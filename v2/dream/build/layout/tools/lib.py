# shared helpers: the loop's cameras from cams.json, projection, court sizes (page metres: x across, y up, z along; near player at +z)
import sys, json, math
sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np
HERE = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/layout/'
RW, RL = 9.145, 18.285            # today's fence (the painted area's edge)
CW, CS, CB, SV = 5.485, 4.115, 11.885, 6.40   # doubles and singles half widths, baseline, service line
def cams(): return json.load(open(HERE + 'cams.json'))
def view_proj(fr):
    mw = np.array(fr['mw']).reshape(4, 4).T; pr = np.array(fr['proj']).reshape(4, 4).T
    return pr @ np.linalg.inv(mw), mw
def project(fr, pts):  # world points -> (x, y) in 0..1 of the picture (y down), depth along the view (>0 in front)
    pv, mw = view_proj(fr); p = np.c_[np.asarray(pts, float), np.ones(len(pts))] @ pv.T
    w = p[:, 3]; ok = w > 1e-6; ndc = p[:, :3] / np.where(ok, w, 1)[:, None]
    return np.c_[(ndc[:, 0] + 1) / 2, (1 - ndc[:, 1]) / 2], w, ok
def fwd(fr):
    mw = np.array(fr['mw']).reshape(4, 4).T; return -mw[:3, 2], mw[:3, 1], mw[:3, 0]  # forward, up, right
def ray(fr, u, v):  # picture point (0..1, y down) -> world ray direction
    f, up, r = fwd(fr); t = math.tan(math.radians(fr['fov']) / 2); d = f + r * (2 * u - 1) * t * fr['aspect'] + up * (1 - 2 * v) * t
    return d / np.linalg.norm(d)
def court_lines():
    L = []
    for x in (-CW, -CS, CS, CW): L.append(((x, 0, -CB), (x, 0, CB)))
    for z in (-CB, CB): L.append(((-CW, 0, z), (CW, 0, z)))
    for z in (-SV, SV): L.append(((-CS, 0, z), (CS, 0, z)))
    L.append(((0, 0, -SV), (0, 0, SV))); L.append(((-6.4, 1.07, 0), (6.4, 1.07, 0)))
    for x in (-6.4, 6.4): L.append(((x, 0, 0), (x, 1.07, 0)))
    return L
