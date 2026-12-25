import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image
out = sys.argv[1]; h = int(sys.argv[2]); ims = []
for a in sys.argv[3:]:
    i = Image.open(a).convert('RGBA'); bg = Image.new('RGBA', i.size, (200, 60, 200, 255)); bg.alpha_composite(i); i = bg.convert('RGB'); ims.append(i.resize((int(i.width * h / i.height), h), Image.LANCZOS))
W = sum(i.width for i in ims); S = Image.new('RGB', (W, h)); x = 0
for i in ims: S.paste(i, (x, 0)); x += i.width
S.save(out, quality=86); print(out, S.size)
