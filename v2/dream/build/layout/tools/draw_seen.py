# seen.png (top-down, page x/z) and seen_far.png (bearing by elevation) from tools/seen.py's numbers
from lib import *; from PIL import Image, ImageDraw, ImageFont
C = cams(); F = C['frames']; S = np.load(HERE + 'tmp/seen.npz', allow_pickle=True); names = list(S['names'])
font = lambda n: ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', n); f12, f14, f18 = font(12), font(14), font(18)
plant = json.load(open('/Users/cgair/Claude/Portfolio/Tennix/v2/court/plant.json'))
def heat(v, vmax):  # white (never) -> pale -> deep blue (all the phase)
    t = np.clip(v / vmax, 0, 1)[..., None]; lo = np.array([214, 232, 250.]); hi = np.array([20, 70, 160.]); img = lo + (hi - lo) * t ** 0.6; img[v <= 0] = 255; return img.astype(np.uint8)
def panel(title, col, gnd, vmax, R, px=620, extra=None, sub=''):
    N = col.shape[0]; s = px / (2 * R); i0 = 150 - R; crop = lambda a: a[i0:i0 + 2 * R + 1, i0:i0 + 2 * R + 1]
    im = Image.fromarray(heat(crop(col), vmax)).resize((px, px), Image.NEAREST); d = ImageDraw.Draw(im, 'RGBA')
    P = lambda x, z: (px / 2 + x * s, px / 2 + z * s)
    g = Image.fromarray(((crop(gnd) > 0) * 255).astype(np.uint8)).resize((px, px), Image.NEAREST); ga = np.asarray(g) > 0; edge = ga ^ (np.roll(ga, 1, 0) & np.roll(ga, -1, 0) & np.roll(ga, 1, 1) & np.roll(ga, -1, 1) & ga)
    a = np.asarray(im).copy(); a[edge & ga] = (230, 120, 0); im = Image.fromarray(a); d = ImageDraw.Draw(im, 'RGBA')
    step = 50 if R > 60 else 10
    for k in range(-R, R + 1, step):
        d.line([P(k, -R), P(k, R)], fill=(0, 0, 0, 28)); d.line([P(-R, k), P(R, k)], fill=(0, 0, 0, 28)); d.text((P(k, R)[0] + 2, px - 14), str(k), font=f12, fill=(60, 60, 60)); d.text((2, P(-R, k)[1] + 1), 'z %d' % k, font=f12, fill=(60, 60, 60))
    # today's world
    for x, z, sc, yaw, kind, tint in plant:
        r = (0.8 if kind == 2 else 2.4) * sc; cx, cy = P(x, z); d.ellipse([cx - r * s, cy - r * s, cx + r * s, cy + r * s], outline=(30, 120, 40, 255) if kind != 2 else (0, 70, 30, 255), width=1)
    d.rectangle([P(-RW, -RL), P(RW, RL)], outline=(0, 90, 50, 255), width=2)
    d.rectangle([P(-CW, -CB), P(CW, CB)], outline=(120, 120, 120, 255)); d.line([P(-6.4, 0), P(6.4, 0)], fill=(40, 40, 40, 255), width=2)
    if R <= 60:
        for a_, b_ in court_lines()[:9]: d.line([P(a_[0], a_[2]), P(b_[0], b_[2])], fill=(120, 120, 120, 255))
        for sx in (-1, 1):
            for zz in (-10.06, 0, 10.06): cx, cy = P(sx * 10.34, zz); d.rectangle([cx - 3, cy - 3, cx + 3, cy + 3], fill=(40, 40, 40, 255))
        cx, cy = P(-7.86, 0); d.rectangle([cx - 4, cy - 4, cx + 4, cy + 4], fill=(200, 0, 120, 255))
        for zz in (-3.4, 3.4): d.rectangle([P(-8.9, zz - 0.9), P(-8.0, zz + 0.9)], fill=(150, 90, 30, 255))
        for w in C['walkers']:
            p = w['hip_path_f_x_y_z']; a_ = [q for q in p if q[0] == 118][0]; b_ = [q for q in p if q[0] == 266][0]; e_ = p[-1]
            d.line([P(a_[1], a_[3]), P(e_[1], e_[3])], fill=(255, 140, 0, 110), width=2); d.line([P(a_[1], a_[3]), P(b_[1], b_[3])], fill=(255, 100, 0, 255), width=4); cx, cy = P(b_[1], b_[3]); d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=(255, 100, 0, 255))
    # the camera's path, the ball, the players
    for k in range(266): d.line([P(F[k]['pos'][0], F[k]['pos'][2]), P(F[k + 1]['pos'][0], F[k + 1]['pos'][2])], fill=(220, 0, 0, 255), width=2)
    for k in range(266): d.line([P(F[k]['ball'][0], F[k]['ball'][2]), P(F[k + 1]['ball'][0], F[k + 1]['ball'][2])], fill=(170, 170, 0, 255), width=1)
    for k in (0, 26): cx, cy = P(F[k]['near'][0], F[k]['near'][2]); d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(0, 160, 200, 255))
    for k in (0, 266): cx, cy = P(F[k]['far'][0], F[k]['far'][2]); d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(0, 100, 200, 255))
    if extra: extra(d, P, s)
    d.rectangle([0, 0, px, 34], fill=(255, 255, 255, 215)); d.text((6, 3), title, font=f14, fill=(0, 0, 0)); d.text((6, 20), sub, font=f12, fill=(70, 70, 70)); d.rectangle([0, 0, px - 1, px - 1], outline=(0, 0, 0, 255)); return im
def camdots(frames):
    def fn(d, P, s):
        for k in frames:
            fr = F[k]; cx, cy = P(fr['pos'][0], fr['pos'][2]); f_, u_, r_ = fwd(fr); h = math.hypot(f_[0], f_[2])
            if h > 0.3:
                hf = math.atan(math.tan(math.radians(fr['fov']) / 2) * fr['aspect']); b = math.atan2(f_[0], -f_[2])
                for a_ in (b - hf, b + hf): d.line([cx, cy, cx + math.sin(a_) * 400 * s, cy - math.cos(a_) * 400 * s], fill=(220, 0, 0, 150), width=1)
            d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(220, 0, 0, 255)); d.text((cx + 5, cy - 6), 'f%d' % k, font=f12, fill=(160, 0, 0))
    return fn
g = lambda i: (S['c%d' % i], S['g%d' % i])
W = 620; sheet = Image.new('RGB', (W * 3 + 40, W * 3 + 150), (255, 255, 255)); d = ImageDraw.Draw(sheet)
d.text((10, 8), 'What the loop\'s cameras see, from above. Up = -z (the way the near player looks), right = +x. Blue: anything standing there (ground to 25 m) is in the picture, darker = more frames of that phase. Orange outline: the ground itself (y = 0) is in the picture. Not counted: what hides behind something else.', font=f12, fill=(0, 0, 0))
d.text((10, 24), 'Red: camera path and the picture\'s side edges at the frames named. Green box: today\'s fence. Green rings: today\'s trees (dark = cypress). Black squares: light poles. Pink: umpire chair. Brown: benches. Orange: walkers (thick = frames 118-266, thin = the 40 s after the loop). Olive: ball. Blue dots: players.', font=f12, fill=(0, 0, 0))
tiles = [panel(names[0], *g(0), 27, 150, W, camdots([0, 10, 17, 26]), '27 frames, 0.45 s. 150 m each way'), panel(names[1], *g(1), 84, 150, W, camdots([27, 40, 60]), '84 frames, 1.40 s. 150 m each way'), panel(names[2], *g(2), 60, 150, W, camdots([111, 118]), '60 frames, 1.00 s. Horizon leaves the picture at frame 119'),
         panel('A zoomed: 45 m each way', *g(0), 27, 45, W, camdots([0, 10, 17, 26])), panel('B zoomed: 45 m each way', *g(1), 84, 45, W, camdots([27, 40, 60])), panel('C zoomed: 45 m each way', *g(2), 60, 45, W, camdots([111, 118, 130])),
         panel(names[3], *g(3), 96, 45, W, None, '96 frames, 1.60 s, then held. 45 m each way'), panel(names[4], *g(4), 1, 45, W, None, 'straight down over the court centre. 45 m each way'), panel(names[5], *g(5), 1, 45, W, None, 'straight down over the court centre. 45 m each way')]
for i, t in enumerate(tiles): sheet.paste(t, (10 + (i % 3) * (W + 10), 46 + (i // 3) * (W + 10)))
sheet.save(HERE + 'seen.png'); print('seen.png', sheet.size)
# ---- far field
Ff = np.load(HERE + 'tmp/seen_far.npz'); az, el = Ff['az'], Ff['el']; sx, sy = 6, 8; x0, x1 = -100, 100; cols = (az >= x0) & (az <= x1); rows = (el >= -12) & (el <= 36)
L = json.load(open(HERE + 'layout.json')) if __import__('os').path.exists(HERE + 'layout.json') else None
im = Image.new('RGB', ((x1 - x0) * sx + 90, 3 * (int((36 + 12) * sy) + 50) + 40), (255, 255, 255)); d = ImageDraw.Draw(im, 'RGBA')
d.text((10, 6), 'Far field: which directions are in the picture, per phase. Across: bearing from the court (0 = straight down the court, -z; + = the near player\'s right, +x). Up: degrees above the horizon. Darker = more frames.' + (' Lines: the ridges layout.json asks for.' if L else ''), font=f12, fill=(0, 0, 0))
for i, (nm, vmax) in enumerate(zip(names[:3], (27, 84, 60))):
    v = Ff['p%d' % i][rows][:, cols][::-1]; hh = heat(v, vmax); t = Image.fromarray(hh).resize((v.shape[1] * sx, v.shape[0] * sy // 2), Image.NEAREST); oy = 40 + i * (t.size[1] + 50); im.paste(t, (60, oy)); X_ = lambda b: 60 + (b - x0) * sx; Y_ = lambda e: oy + (36 - e) * sy
    for b in range(x0, x1 + 1, 10): d.line([X_(b), oy, X_(b), oy + t.size[1]], fill=(0, 0, 0, 30)); d.text((X_(b) - 8, oy + t.size[1] + 2), str(b), font=f12, fill=(60, 60, 60))
    for e in range(-10, 36, 5): d.line([60, Y_(e), 60 + t.size[0], Y_(e)], fill=(0, 0, 0, 90 if e == 0 else 30)); d.text((30, Y_(e) - 6), '%d°' % e, font=f12, fill=(60, 60, 60))
    d.text((64, oy + 3), nm, font=f14, fill=(0, 0, 0))
    if L:
        for r in L['far']['ridges']:
            pts = [(X_(b), Y_(e)) for b, e in r['profile_bearing_elev']]; d.line(pts, fill=tuple(r.get('draw', [90, 60, 20])) + (255,), width=2); d.text((pts[len(pts) // 2][0] - 20, pts[len(pts) // 2][1] - 16), r['id'], font=f12, fill=(90, 60, 20))
        for m in L['far'].get('marks', []): bx, ey = X_(m['bearing']), Y_(m['elev']); d.ellipse([bx - 4, ey - 4, bx + 4, ey + 4], outline=(200, 0, 0, 255), width=2); d.text((bx + 6, ey - 6), m['id'], font=f12, fill=(200, 0, 0))
im.save(HERE + 'seen_far.png'); print('seen_far.png', im.size)
