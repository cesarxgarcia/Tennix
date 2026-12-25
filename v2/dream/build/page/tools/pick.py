# What the far picture holds where a screen pixel looks, beside what the screen shows there.  python3 pick.py shot.jpg frame x,y [x,y …]
import sys, json, math; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image; import numpy as np
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; C = json.load(open(D + 'layout/cams.json'))['frames'][int(sys.argv[2])]; M = np.array(C['mw']).reshape(4, 4).T
S = np.asarray(Image.open(sys.argv[1]).convert('RGB'), float); B = np.asarray(Image.open(D + 'land/far/backdrop.webp').convert('RGBA'), float); Y0, Y1 = 36, 824; W = S.shape[1]; H = Y1 - Y0; t = math.tan(math.radians(C['fov']) / 2)
for a in sys.argv[3:]:
    x, y = [int(v) for v in a.split(',')]; d = M[:3, :3] @ np.array([(2 * (x + .5) / W - 1) * t * W / H, (1 - 2 * (y - Y0 + .5) / H) * t, -1]); d /= np.linalg.norm(d); p = M[:3, 3]
    # the far picture is on a ball of 2970 m round (0, 1.7, 0): where the ray meets it
    o = p - np.array([0, 1.7, 0]); b = o @ d; k = -b + math.sqrt(b * b - o @ o + 2970 ** 2); q = o + k * d; az = math.degrees(math.atan2(q[0], -q[2])); el = math.degrees(math.asin(q[1] / 2970)); u = (az + 62) / 200 * 4096; v = (16.6 - el) / 18.8 * 384
    px = B[int(v) - 2:int(v) + 3, int(u) - 2:int(u) + 3].reshape(-1, 4).mean(0) if 2 <= u < 4094 and 2 <= v < 382 else None; sc = S[y - 2:y + 3, x - 2:x + 3].reshape(-1, 3).mean(0)
    print('screen %d,%d: bearing %.1f elev %.2f | screen #%02x%02x%02x | picture %s' % (x, y, az, el, *[int(c) for c in sc], ('#%02x%02x%02x alpha %.0f' % (*[int(c) for c in px[:3]], px[3])) if px is not None else 'outside'))
