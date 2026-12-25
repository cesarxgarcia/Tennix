# sheet_blockout.jpg: each blockout frame beside today's frame (dream/rounds/base), same camera
from lib import *; from PIL import Image, ImageDraw, ImageFont
import os
fs = [0, 10, 17, 40, 120, 166, 205, 266]; W, H = 800, 450; f = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 20)
S = Image.new('RGB', (W * 4 + 30, (H + 6) * 4 + 6), (20, 20, 20))
for i, k in enumerate(fs):
    base = Image.open(HERE + '../rounds/base/F%03d.jpg' % k).convert('RGB').crop((0, 35, 1400, 823)).resize((W, H)); p = HERE + 'blockout/B%03d.jpg' % k
    blk = Image.open(p).convert('RGB').resize((W, H)) if os.path.exists(p) else Image.new('RGB', (W, H))
    x = (i % 2) * (2 * W + 20) + 5; y = (i // 2) * (H + 6) + 6; S.paste(base, (x, y)); S.paste(blk, (x + W + 5, y)); d = ImageDraw.Draw(S)
    d.rectangle([x, y, x + 150, y + 26], fill=(0, 0, 0)); d.text((x + 6, y + 3), 'f%d today' % k, font=f, fill=(255, 255, 0)); d.rectangle([x + W + 5, y, x + W + 175, y + 26], fill=(0, 0, 0)); d.text((x + W + 11, y + 3), 'f%d blockout' % k, font=f, fill=(255, 255, 0))
S.save(HERE + 'sheet_blockout.jpg', quality=88); print(S.size)
