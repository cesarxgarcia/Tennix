# The stone pine against the loop's real cameras (dream/layout/cams.json) and the players' real head positions (live/out/heads.json, from the page):
# for a place and a height, which frames 0-26 its trunk stands behind the near player's head or the far player, and where its crown sits.
#   python3 pine_place.py x z h [trunk radius m] [crown radius m]      one place
#   python3 pine_place.py                                               the search
import sys, json, math; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages'); sys.path.insert(0, '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools')
import numpy as np; from PIL import Image
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; C = json.load(open(D + 'layout/cams.json'))['frames']; L = {e['id']: e for e in json.load(open(D + 'layout/layout.json'))['elements']}
HD = json.load(open(D + 'page/out/heads.json')); W, H, FOC = 1400, 787.5, 787.5 / 2 / math.tan(math.radians(25))
CB, CRK, TRK = 0.68, 0.51, 0.02                                     # the plants' stone pine today: crown foot at 0.68 of the height, crown radius 0.51 of it; trunk radius 0.02 of it at head height
B = np.asarray(Image.open(D + 'land/far/backdrop.webp').convert('RGBA'))[..., 3]
def skyline(az): u = int(np.clip((az + 62) / 200 * 4096, 0, 4095)); col = B[:, u] > 128; return 16.6 - 18.8 * (np.argmax(col) / 384) if col.any() else -2.2
def inside(poly, x, z):
    n = False
    for (x0, z0), (x1, z1) in zip(poly, poly[1:] + poly[:1]):
        if (z0 > z) != (z1 > z) and x < x0 + (z - z0) / (z1 - z0) * (x1 - x0): n = not n
    return n
def ground(x, z): return 0 if inside(L['terrace']['poly'], x, z) else (-6 if inside(L['lower_terrace']['poly'], x, z) else None)
def proj(f, p):
    M = np.array(f['mw']).reshape(4, 4).T; Pm = np.array(f['proj']).reshape(4, 4).T; q = Pm @ np.linalg.inv(M) @ np.array([*p, 1.0]); return (W * (q[0] / q[3] + 1) / 2, H * (1 - q[1] / q[3]) / 2, q[3])
def look(x, z, h, y0, tr=None, cr=None, say=False):
    tr = tr or TRK * h; cr = cr or CRK * h; hit_near, hit_far, rows = [], [], []; o = dict(top=1e9, sky=1e9, centre=1e9, right=1e9)
    for i in range(0, 27):
        f = C[i]; cx, cy, w = proj(f, (x, y0 + (CB + 1) / 2 * h, z))
        if w <= 0.5: continue
        px = FOC / w; tx = proj(f, (x, 1.5, z))[0]; ctop = proj(f, (x, y0 + h, z))[1]; cbot = proj(f, (x, y0 + CB * h, z))[1]
        hn, hf = HD[i]['heads'][0], HD[i]['heads'][1]; dn = df = 1e9
        if hn['vis'] and hn['front']: wn = proj(f, hn['w'])[2]; dn = abs(tx - hn['sx']) - 0.11 * FOC / wn - tr * px; (hit_near.append(i) if dn < 0 and cbot < hn['sy'] else None)
        if hf['vis'] and hf['front']: wf = proj(f, hf['w'])[2]; df = abs(tx - hf['sx']) - 0.35 * FOC / wf - tr * px; (hit_far.append(i) if df < 0 else None)
        az = math.degrees(math.atan2(x - f['pos'][0], -(z - f['pos'][2]))); el = math.degrees(math.atan2(y0 + CB * h - f['pos'][1], math.hypot(x - f['pos'][0], z - f['pos'][2]))); sk = el - max(skyline(az - 5), skyline(az), skyline(az + 5))
        if i <= 10: o['top'] = min(o['top'], ctop); o['sky'] = min(o['sky'], sk); o['centre'] = min(o['centre'], cx - cr * px - W / 2)
        if i <= 5: o['right'] = min(o['right'], W - cx - cr * px)
        if say and i in (0, 5, 8, 10, 11, 12, 13, 14, 15, 17, 20, 23): print('frame %2d trunk x %5.0f | near head x %5.0f, clear by %5.0f px | far player clear by %5.0f px | crown x %4.0f to %4.0f, y %4.0f to %4.0f | crown foot %5.1f deg over the far skyline' % (i, tx, hn['sx'], dn, df, cx - cr * px, cx + cr * px, ctop, cbot, sk))
    o['near'] = hit_near; o['far'] = hit_far; return o
if __name__ == '__main__':
    if len(sys.argv) > 3:
        x, z, h = map(float, sys.argv[1:4]); tr = float(sys.argv[4]) if len(sys.argv) > 4 else None; cr = float(sys.argv[5]) if len(sys.argv) > 5 else None; print('ground y', ground(x, z)); print(look(x, z, h, ground(x, z) or 0, tr, cr, True)); sys.exit()
    for cr_k in (0.51, 0.43):
        best = []
        for x in np.arange(14, 34.01, .5):
            for z in np.arange(-30, 0.01, .5):
                y0 = ground(x, z)
                if y0 is None: continue
                for h in np.arange(11, 26.01, 1):
                    o = look(x, z, h, y0, None, cr_k * h)
                    if not o['near'] and not o['far'] and o['top'] > 8 and o['sky'] > 0 and o['centre'] > 0 and o['right'] > -40: best.append((math.hypot(x - 22, z + 21), x, z, h, y0, o))
        best.sort(key=lambda b: (b[0], b[3])); print('crown radius %.2f of the height: %d places keep the trunk off both players in frames 0-26 with the crown whole, in the sky, right of centre' % (cr_k, len(best)))
        for b in best[:8]: print('  %.1f m from (22, -21): x %.1f z %.1f height %.0f ground %d | crown top y %.0f, foot %.1f deg over the skyline, left edge %.0f px right of centre, right edge %.0f px inside' % (b[0], b[1], b[2], b[3], b[4], b[5]['top'], b[5]['sky'], b[5]['centre'], b[5]['right']))
