# crops for looking closely:  python3 crop.py out.jpg  file:x0,y0,x1,y1[:scale] ...   (pasted side by side)
import sys; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image
ims = []
for a in sys.argv[2:]:
    f, box, *sc = a.split(':'); b = [int(v) for v in box.split(',')]; im = Image.open(f).convert('RGB').crop(b); s = float(sc[0]) if sc else 1
    if s != 1: im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS if s < 1 else Image.NEAREST if s >= 3 else Image.BICUBIC)
    ims.append(im)
W = sum(i.width for i in ims) + 6 * (len(ims) - 1); H = max(i.height for i in ims); o = Image.new('RGB', (W, H), (255, 0, 255)); x = 0
for i in ims: o.paste(i, (x, 0)); x += i.width + 6
o.save(sys.argv[1], quality=90); print(sys.argv[1], o.size)
