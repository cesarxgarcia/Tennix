#!/usr/bin/env python3
# What the page shows for a colour in the far picture's file, and the file colour that gives a wanted screen colour.
# From the measured table live/backdrop_grade.json (17 x 17 x 17 file colours through the running page, look "court").
#   python3 backdrop_predict.py 698da5 3d5660            file colour(s) -> screen colour
#   python3 backdrop_predict.py --want 6388a0            wanted screen colour(s) -> the file colour to paint
#   python3 backdrop_predict.py --show in.png out.png    a picture as the page will show it (alpha kept)
#   python3 backdrop_predict.py --bake in.png out.png    a picture painted in wanted screen colours -> the file to ship (alpha kept); prints how many pixels cannot be reached
# In code:  from backdrop_predict import screen_of, file_for     (arrays of sRGB 0-255, last axis 3)
import sys, os, json; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np
G = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'backdrop_grade.json'))); LV = np.array(G['levels'], float); T = np.array(G['screen'], float); N = len(LV)
def screen_of(rgb):
    """file colour(s), sRGB 0-255 -> screen colour(s), sRGB 0-255 (straight lines between the measured points)."""
    c = np.clip(np.asarray(rgb, float), 0, 255) / 255 * (N - 1); i = np.clip(np.floor(c).astype(int), 0, N - 2); f = c - i; out = 0
    for dr in (0, 1):
        for dg in (0, 1):
            for db in (0, 1):
                w = (f[..., 0] if dr else 1 - f[..., 0]) * (f[..., 1] if dg else 1 - f[..., 1]) * (f[..., 2] if db else 1 - f[..., 2]); out = out + w[..., None] * T[i[..., 0] + dr, i[..., 1] + dg, i[..., 2] + db]
    return out
def file_for(want, steps=40):
    """wanted screen colour(s) -> (file colour(s), how far off the best reachable one is, in 0-255 steps)."""
    w = np.asarray(want, float); x = w.copy()
    for _ in range(steps): x = np.clip(x + (w - screen_of(x)) / 1.24, 0, 255)
    return x, np.abs(screen_of(x) - w).max(-1)
hx = lambda c: '#%02x%02x%02x' % tuple(int(round(float(v))) for v in c); un = lambda s: [int(s.lstrip('#')[k:k + 2], 16) for k in (0, 2, 4)]
if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] in ('--show', '--bake'):
        from PIL import Image
        im = np.asarray(Image.open(a[1]).convert('RGBA'), float); rgb = im[..., :3]
        if a[0] == '--show': out = screen_of(rgb)
        else: out, err = file_for(rgb); print('pixels more than 2 steps off their wanted colour: %.2f%% (worst %.0f)' % (100 * (err[im[..., 3] > 0] > 2).mean(), err.max()))
        Image.fromarray(np.concatenate([np.round(out), im[..., 3:]], -1).astype(np.uint8), 'RGBA').save(a[2], **(dict(quality=92, exact=True) if a[2].endswith('.webp') else {})); print('wrote', a[2])
    elif a and a[0] == '--want':
        for s in a[1:]: x, e = file_for(un(s)); print('screen %s  <-  file %s   (off by %.1f)' % (hx(un(s)), hx(x), e))
    else:
        for s in a: print('file %s  ->  screen %s' % (hx(un(s)), hx(screen_of(un(s)))))
