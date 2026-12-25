# rounds/r2/r2_sheet.jpg: round 1's frame beside round 2's, one row a frame.   python3 sheet_r2.py
import sys, os; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image, ImageDraw, ImageFont
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; R1 = D + 'rounds/r1/'; R2 = D + 'rounds/r2/'; W = 1000; H = round(W * 788 / 1400); pad = 8; lab = 30
rows = [('F%03d' % f, 'frame %d' % f) for f in (0, 10, 17, 31, 40, 80, 120, 166, 205, 266)] + [('E1_layout', 'E1: frame 266, end view zoom -24.7, tilt -6, move 3.49')]
try: font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 18)
except Exception: font = ImageFont.load_default()
S = Image.new('RGB', (2 * W + 3 * pad, len(rows) * (H + lab + pad) + pad), (18, 18, 20)); d = ImageDraw.Draw(S)
for i, (k, t) in enumerate(rows):
    y = pad + i * (H + lab + pad)
    for j, f in enumerate((R1 + k + '.jpg', R2 + k + '.jpg')): S.paste(Image.open(f).convert('RGB').crop((0, 36, 1400, 824)).resize((W, H), Image.LANCZOS), (pad + j * (W + pad), y + lab))
    d.text((pad, y + 4), t + '   round 1', fill=(230, 230, 230), font=font); d.text((2 * pad + W, y + 4), t + '   round 2', fill=(230, 230, 230), font=font)
S.save(R2 + 'r2_sheet.jpg', quality=88); print(R2 + 'r2_sheet.jpg', S.size, os.path.getsize(R2 + 'r2_sheet.jpg'))
