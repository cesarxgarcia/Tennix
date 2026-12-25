import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image
R1 = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/rounds/r1/'
for fs in ((0, 10), (31, 40)):
    S = Image.new('RGB', (1920, 1084), (20, 20, 20))
    for k, f in enumerate(fs):
        a = Image.open(R1 + 'F%03d.jpg' % f).convert('RGB').crop((0, 36, 1400, 823)).resize((960, 540), Image.LANCZOS); b = Image.open('tmp/loop_r2_f%03d.png' % f).convert('RGB')
        S.paste(a, (0, k * 544)); S.paste(b, (960, k * 544))
    S.save('sheets/_r2_f%03d_f%03d.jpg' % fs, quality=88); print(fs)
