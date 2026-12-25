# sheet.py <key> <refcrop[,refcrop2]> : the turnaround sheet next to the reference crop. Python 3.9 + PIL.
import sys, os, json; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image, ImageDraw
H = os.path.dirname(os.path.abspath(__file__)); key = sys.argv[1]; refs = sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] else []
T = H + '/tmp/'; st = json.load(open(H + '/out/' + key + '.json')); pad = 8; row2 = 480
views = [(Image.open(T + '%s_v%03d.png' % (key, a)).convert('RGB'), l) for a, l in ((0, 'sun side'), (90, 'side'), (180, 'against the sun'), (270, 'side')) if os.path.exists(T + '%s_v%03d.png' % (key, a))]
items = []
if os.path.exists(T + key + '_top.png'): t = Image.open(T + key + '_top.png').convert('RGB'); t.thumbnail((row2, row2)); items.append((t, 'straight above', (255, 255, 255)))
for D in (40, 120):
    p = T + '%s_far%03d.png' % (key, D)
    if os.path.exists(p):
        f = Image.open(p).convert('RGB'); box = Image.new('RGB', (max(150, f.size[0] + 12), max(row2, f.size[1] + 34)), (40, 40, 44)); box.paste(f, ((box.size[0] - f.size[0]) // 2, 30 + (box.size[1] - 30 - f.size[1]) // 2)); items.append((box, '%d m away, page pixels (1400x900, 40 deg lens)' % D, (255, 255, 255)))
for r in refs: im = Image.open(H + '/refcrops/' + r + '.jpg').convert('RGB'); im.thumbnail((700, row2)); items.append((im, 'reference: ' + r, (255, 255, 0)))
w1 = pad + sum(v.size[0] + pad for v, _ in views); w2 = pad + sum(i.size[0] + pad for i, _, _ in items); W = max(w1, w2); vh = max(v.size[1] for v, _ in views); h2 = max(i.size[1] for i, _, _ in items)
S = Image.new('RGB', (W, 30 + vh + pad + h2 + pad), (24, 24, 26)); d = ImageDraw.Draw(S)
d.text((pad, 8), '%s   %.1f m tall, footprint %.1f x %.1f m   %d triangles, 1 draw call, atlas %d px   GLB %.0f KB (geometry %.0f KB)   EEVEE, sun 75 deg up as on the page, fixed; the camera walks round' % (key, st['height_m'], st['footprint_m'][0], st['footprint_m'][1], st['triangles'], st['texture_px'][0], st['glb_bytes'] / 1024, st['geometry_bytes'] / 1024), fill=(230, 230, 230))
x = pad
for v, l in views: S.paste(v, (x, 30)); d.text((x + 6, 34), l, fill=(255, 255, 255)); x += v.size[0] + pad
x = pad; y = 30 + vh + pad
for i, l, c in items: S.paste(i, (x, y)); d.text((x + 6, y + 4), l, fill=c); x += i.size[0] + pad
S.save(H + '/sheets/' + key + '.jpg', quality=90); print('sheet', key, S.size)
