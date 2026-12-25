# loopsheet.py: sheets/_loop_<variant>.jpg (five loop frames and the view from straight above) and sheets/_hero_cedar_vs_pine.jpg (the hero tree at the page's pixel size). Python 3.9 + PIL.
import sys, os; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); T = H + '/tmp/'
for v in ('cedar', 'pine'):
    S = Image.new('RGB', (960 * 2 + 10, (540 + 22) * 3), (24, 24, 26)); d = ImageDraw.Draw(S)
    for i, f in enumerate((0, 10, 31, 40, 80)):
        im = Image.open(T + 'loop_%s_f%03d.png' % (v, f)).convert('RGB'); x = (i % 2) * 970; y = (i // 2) * 562; S.paste(im, (x, y + 22)); d.text((x + 4, y + 5), '%s: frame %d through the loop camera (960 px of the 1400); court, fence, wall, bank and lake are plain stand-ins' % (v, f), fill=(235, 235, 235))
    t = Image.open(T + 'loop_%s_top.png' % v).convert('RGB').resize((576, 540)); S.paste(t, (970, 562 * 2 + 22)); d.text((974, 562 * 2 + 5), 'straight above (far end up)', fill=(235, 235, 235)); S.save(H + '/sheets/_loop_%s.jpg' % v, quality=88)
ims = [Image.open(T + 'loop_%s_f%03d_page.png' % (v, f)).convert('RGB') for f in (0, 31) for v in ('cedar', 'pine')]
S = Image.new('RGB', (max(ims[0].size[0] + ims[1].size[0], ims[2].size[0] + ims[3].size[0]) + 10, ims[0].size[1] + ims[2].size[1] + 54), (24, 24, 26)); d = ImageDraw.Draw(S); y = 0
for r in (0, 1):
    x = 0
    for k in (0, 1): im = ims[r * 2 + k]; S.paste(im, (x, y + 22)); d.text((x + 4, y + 5), '%s, frame %d, page pixels (crop of 1400x787)' % (('cedar', 'stone pine')[k], (0, 31)[r]), fill=(235, 235, 235)); x += im.size[0] + 10
    y += ims[r * 2].size[1] + 32
S.save(H + '/sheets/_hero_cedar_vs_pine.jpg', quality=88); print('sheets', S.size)
