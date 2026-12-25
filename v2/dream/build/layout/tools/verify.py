# draws the court's lines through cams.json's cameras over today's frames (dream/rounds/base): if the numbers are right the drawn lines sit on the painted ones
from lib import *; from PIL import Image, ImageDraw
C = cams(); top, h = 35.34375, 787.5; fs = [0, 10, 17, 40, 120, 166, 205, 266]; tiles = []
for f in fs:
    im = Image.open(HERE + '../rounds/base/F%03d.jpg' % f).convert('RGB'); d = ImageDraw.Draw(im); fr = C['frames'][f]
    for a, b in court_lines():
        n = 60; pts = [tuple(np.array(a) + (np.array(b) - np.array(a)) * k / n) for k in range(n + 1)]; uv, w, ok = project(fr, pts)
        for k in range(n):
            if ok[k] and ok[k + 1]: d.line([uv[k][0] * 1400, top + uv[k][1] * h, uv[k + 1][0] * 1400, top + uv[k + 1][1] * h], fill=(255, 0, 255), width=1)
    for name, p, col in (('ball', fr['ball'], (255, 255, 0)), ('near', fr['near'], (0, 255, 255)), ('far', fr['far'], (0, 255, 255))):
        uv, w, ok = project(fr, [p]);
        if ok[0]: x, y = uv[0][0] * 1400, top + uv[0][1] * h; d.ellipse([x - 7, y - 7, x + 7, y + 7], outline=col, width=2)
    for wk in C['walkers']:
        q = [p for p in wk['hip_path_f_x_y_z'] if p[0] == f]
        if q and f >= 118:
            uv, w, ok = project(fr, [q[0][1:]]); x, y = uv[0][0] * 1400, top + uv[0][1] * h; d.ellipse([x - 7, y - 7, x + 7, y + 7], outline=(255, 128, 0), width=2)
    d.text((10, 40), 'F%d' % f, fill=(255, 255, 0)); tiles.append(im.resize((700, 450)))
S = Image.new('RGB', (2800, 900))
for i, t in enumerate(tiles): S.paste(t, ((i % 4) * 700, (i // 4) * 450))
S.save(HERE + 'verify_cams.jpg', quality=88)
