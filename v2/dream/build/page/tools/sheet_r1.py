# rounds/r1/r1_sheet.jpg: today's frame beside the dream frame, one row a frame.   python3 sheet_r1.py
import sys, os; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image, ImageDraw, ImageFont
D = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; R = D + 'rounds/r1/'; B = D + 'rounds/base/'; T = D + 'page/out/today/'; W = 1000; H = round(W * 788 / 1400); pad = 8; lab = 30
rows = [('F%03d' % f, 'frame %d' % f) for f in (0, 10, 17, 31, 40, 80, 120, 166, 205, 266)] + [('E1', 'E1: frame 266 with endCam zoom -25, tilt 0, move 10')]
try: font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 18)
except Exception: font = ImageFont.load_default()
S = Image.new('RGB', (2 * W + 3 * pad, len(rows) * (H + lab + pad) + pad), (18, 18, 20)); d = ImageDraw.Draw(S)
for i, (k, t) in enumerate(rows):
    y = pad + i * (H + lab + pad); a = (D + 'page/out/todayE/F266.jpg') if k == 'E1' else (B + k + '.jpg' if os.path.exists(B + k + '.jpg') else T + k + '.jpg')
    for j, f in enumerate((a, R + k + '.jpg')): S.paste(Image.open(f).convert('RGB').crop((0, 36, 1400, 824)).resize((W, H), Image.LANCZOS), (pad + j * (W + pad), y + lab))
    d.text((pad, y + 4), t + '   today (' + ('rounds/base' if 'base' in a else 'shot now') + ')', fill=(230, 230, 230), font=font); d.text((2 * pad + W, y + 4), t + '   dream round 1', fill=(230, 230, 230), font=font)
S.save(R + 'r1_sheet.jpg', quality=88); print(R + 'r1_sheet.jpg', S.size, os.path.getsize(R + 'r1_sheet.jpg'))
