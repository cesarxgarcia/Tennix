# Turns a rendered line (line.py) into what the page lays on the slab: the hole itself opaque, and around it only how much the
# marble's rim is darkened or lit, so the slab shows through. Run: python3 site/marble/cutout.py <line.png> <out.webp> [turn]
import sys
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]; a = np.asarray(Image.open(src).convert('RGB')).astype(float); hole = np.load(src.replace('.png', '-hole.npy'))
rim = a.mean(-1); edge = np.concatenate([rim[:2][~hole[:2]], rim[-2:][~hole[-2:]]]); r = rim / np.median(edge)  # the marble's own tone, well away from the cut
dark, light = np.clip(1 - r, 0, 1), np.clip((r - 1) * 2.2, 0, 0.6)  # the slab is almost white already, so the lit rim needs a push to show
px = np.zeros((*hole.shape, 4), np.uint8); px[..., :3] = np.where(hole[..., None], a, np.where(r > 1, 255, 0)[..., None]); px[..., 3] = 255 * np.where(hole, 1, np.maximum(dark, light))
im = Image.fromarray(px); im = im.rotate(-90, expand=True) if 'turn' in sys.argv else im
im.save(out, quality=92, method=6, exact=True); print(out, im.size, 'rim dark %.2f light %.2f' % (dark[~hole].mean(), light[~hole].mean()))
