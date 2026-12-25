# plan.png: the layout from above with every element named (left), beside the Blender blockout from above (right)
from lib import *; from PIL import Image, ImageDraw, ImageFont
L = json.load(open(HERE + 'layout.json')); C = cams(); F = C['frames']; R = 46; S = 13; W = 2 * R * S
font = lambda n: ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', n); f11, f13 = font(11), font(13)
im = Image.new('RGB', (W, W), (86, 112, 132)); d = ImageDraw.Draw(im, 'RGBA'); P = lambda x, z: (W / 2 + x * S, W / 2 + z * S)
col = dict(ground=(176, 186, 160), path=(226, 220, 204), plant=(96, 132, 90), dark=(52, 84, 60), stone=(170, 166, 158), rock=(150, 146, 142), roof=(196, 128, 96), court=(150, 170, 150), low=(150, 168, 146))
E = {e['id']: e for e in L['elements']}; lab = []
def poly(pts, c, o=None): d.polygon([P(x, z) for x, z in pts], fill=col[c] + (255,), outline=o)
def rect(mn, mx, c, o=None): d.rectangle([P(mn[0], mn[2]), P(mx[0], mx[2])], fill=col[c] + (255,), outline=o)
def circ(x, z, r, c, o=(0, 0, 0, 90)): cx, cy = P(x, z); d.ellipse([cx - r * S, cy - r * S, cx + r * S, cy + r * S], fill=col[c] + (235,), outline=o)
poly(E['slope']['outer'] + E['slope']['inner'][::-1], 'low'); poly(E['lower_terrace']['poly'], 'low', (0, 0, 0, 80)); rect(E['upper_land']['min'], E['upper_land']['max'], 'rock'); rect([-150, 0, 40], [34, 0, 300], 'ground')
poly(E['terrace']['poly'], 'ground', (0, 0, 0, 120)); rect(E['path_left_shelf']['min'], E['path_left_shelf']['max'], 'ground')
for k in ('cliff', 'cliff_spur'):
    e = E[k]; poly(e['foot'] + [[x - e['lean'] - 6, z] for x, z in e['foot']][::-1], 'rock', (0, 0, 0, 120))
rect(E['wall_left_back']['min'], E['wall_left_back']['max'], 'stone'); rect(E['bed_left']['min'], E['bed_left']['max'], 'plant')
for k in ('path_right', 'path_right_to_cedar', 'path_left'): rect(E[k]['min'], E[k]['max'], 'path')
rect([-9.145, 0, -18.285], [9.145, 0, 18.285], 'court', (20, 60, 30, 255))
for a, b in court_lines()[:9]: d.line([P(a[0], a[2]), P(b[0], b[2])], fill=(255, 255, 255, 255), width=1)
d.line([P(-6.4, 0), P(6.4, 0)], fill=(30, 30, 30, 255), width=2)
h = E['hedge']; rect([h['x'][0], 0, h['z'][0]], [h['x'][1], 0, h['z'][1]], 'plant', (0, 0, 0, 120))
for z in h['dips_at_z']: d.line([P(h['x'][0], z), P(h['x'][1], z)], fill=(40, 70, 40, 255))
rect(E['hedge_back']['min'], E['hedge_back']['max'], 'plant'); rect(E['edge_right']['min'], E['edge_right']['max'], 'stone'); rect(E['far_strip']['min'], E['far_strip']['max'], 'stone')
r = E['villa_roof']; rect([r['min'][0], 0, r['min'][1]], [r['max'][0], 0, r['max'][1]], 'roof', (0, 0, 0, 120))
for x, z in E['umbrellas']['at']: circ(x, z, E['umbrellas']['r'], 'roof')
for x, z in E['umbrellas']['loungers']: d.rectangle([P(x - .35, z - .95), P(x + .35, z + .95)], fill=(245, 245, 245, 255))
for k in ('cypress_pair', 'sentinel'):
    for it in E[k]['items']: circ(it['at'][0], it['at'][2], it['r'], 'dark')
for k in ('bed_trees', 'pines_top'):
    for it in E[k]['items']: circ(it['at'][0], it['at'][2], it['r'], 'plant' if k == 'bed_trees' else 'dark')
c = E['cedar']; circ(c['at'][0], c['at'][2], c['crown_r'], 'dark'); circ(c['at'][0], c['at'][2], 0.6, 'roof')
for k in ('pots_right', 'pots_left'):
    for x, z in E[k]['at']: circ(x, z, 0.3, 'roof')
for k in ('bench_left', 'cedar_bench'): rect(E[k]['min'], E[k]['max'], 'stone', (0, 0, 0, 255))
fe = E['fence']
for s_ in fe['posts'].values():
    for x, z in s_: cx, cy = P(x, z); d.rectangle([cx - 2, cy - 2, cx + 2, cy + 2], fill=(10, 40, 20, 255))
for cl in fe['climbers']: circ(cl['post'][0], cl['post'][1], cl['w'] / 2, 'plant')
for g in fe['gates']: x = 9.145 if g['side'] == 'right' else -9.145; d.line([P(x, g['z'][0]), P(x, g['z'][1])], fill=(255, 220, 0, 255), width=4)
d.rectangle([P(-8.4, -.45), P(-7.3, .45)], fill=(200, 0, 120, 255))
for z in (-3.4, 3.4): d.rectangle([P(-8.9, z - .9), P(-8.0, z + .9)], fill=(150, 90, 30, 255))
for w in C['walkers']:
    p = w['hip_path_f_x_y_z']; a = [q for q in p if q[0] == 118][0]; b = [q for q in p if q[0] == 266][0]; e = p[-1]
    d.line([P(a[1], a[3]), P(e[1], max(-R, min(R, e[3])))], fill=(255, 120, 0, 120), width=2); d.line([P(a[1], a[3]), P(b[1], b[3])], fill=(255, 90, 0, 255), width=4); cx, cy = P(b[1], b[3]); d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=(255, 90, 0, 255)); d.text((cx + 6, cy - 6), w['id'], font=f11, fill=(160, 50, 0))
for k in range(266): d.line([P(F[k]['pos'][0], F[k]['pos'][2]), P(F[k + 1]['pos'][0], F[k + 1]['pos'][2])], fill=(220, 0, 0, 255), width=2)
for k, t in ((0, 'f0'), (26, 'f26'), (60, 'f60-110'), (266, 'f171-266 (22 m up)')): cx, cy = P(F[k]['pos'][0], F[k]['pos'][2]); d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(220, 0, 0, 255)); d.text((cx + 5, cy - 5), t, font=f11, fill=(150, 0, 0))
fr = F[0]; f_, u_, r_ = fwd(fr); b = math.atan2(f_[0], -f_[2]); hf = math.atan(math.tan(math.radians(25)) * 16 / 9); cx, cy = P(fr['pos'][0], fr['pos'][2])
for a in (b - hf, b + hf): d.line([cx, cy, cx + math.sin(a) * 90 * S, cy - math.cos(a) * 90 * S], fill=(220, 0, 0, 130), width=1)
for name, rct, c in (('today\'s end frame', (-11.6, -12.4, 11.3, 0.4), (0, 0, 0, 255)), ('E1', (-23.8, -13.4, 23.8, 13.4), (0, 0, 160, 255)), ('E2', (-33.7, -19, 33.7, 19), (0, 0, 160, 255)), ('E3', (-41.8, -34, 41.8, 13), (0, 0, 160, 255))):
    d.rectangle([P(rct[0], rct[1]), P(rct[2], rct[3])], outline=c, width=1); d.text((P(rct[0], rct[1])[0] + 3, P(rct[0], rct[1])[1] + 2), name + ': ground in the picture', font=f11, fill=c[:3])
labels = [('cedar 21 m', 15, -23, 8, -34), ('far edge: flush coping, nothing above 0.25 m', -2, -19.4, -12, -24.5), ('LAKE, 18 m below', 0, -40, -4, -42), ('cliff 9-13 m', -15, -8, -40, -8), ('cliff spur, falls to the lake', -20, -42, -44, -38), ('pines on the cliff top', -19, -10.5, -40, -14), ('sentinel cypresses', -12.6, -20, -40, -21.5), ('bed: shrubs, 3 small trees', -12.5, -9.6, -40, -3),
          ('left path (w2)', -10.45, 10, -34, 12), ('gate', -9.145, 6.7, -22, 7.5), ('chair, benches (stay)', -8.4, 3.4, -30, 1), ('fence 3.0 m, posts every 3.05 m', 9.145, 15, 14, 20), ('right path (w1, w3)', 10.5, 9.5, 15, 17), ('scalloped hedge 0.55-1.10 m', 12.15, 14, 15, 23), ('pots', 11.36, 0, 15, 26),
          ('cypress pair (lower terrace)', 15.8, 4.5, 21, 2), ('villa roof', 25, 9.5, 30, 16), ('umbrellas, loungers (6 m below)', 19, -3, 24, -12), ('lower terrace -6 m', 30, -18, 27, -20), ('edge + 6 m wall', 13, -10, 24, -15.5), ('climbers on posts', 9.145, -15.2, 14, -37.5), ('gate', 9.145, 15.9, 14, 29), ('back lawn, hedge (E2 only)', 0, 21, -4, 27), ('bank to the shore, 8 m', -2, -24, -8, -31)]
for t, x, z, lx, lz in labels: d.line([P(x, z), P(lx, lz)], fill=(0, 0, 0, 160)); w = d.textlength(t, font=f13); px, py = P(lx, lz); d.rectangle([px - 2, py - 8, px + w + 3, py + 8], fill=(255, 255, 255, 215)); d.text((px, py - 7), t, font=f13, fill=(0, 0, 0))
for k in range(-40, 41, 10): d.text((P(k, R)[0] - 8, W - 14), str(k), font=f11, fill=(255, 255, 255)); d.text((3, P(-R, k)[1] - 6), 'z %d' % k, font=f11, fill=(255, 255, 255))
d.rectangle([0, 0, W, 20], fill=(255, 255, 255, 225)); d.text((6, 3), 'Lago, the plan. Page metres, 46 m each way. Up = -z (the way the near player looks), right = +x. Sun from lower right, high (75 degrees): shadows 0.27 x height, toward upper left.', font=f13, fill=(0, 0, 0))
blk = Image.open(HERE + 'blockout/plan_110.jpg').convert('RGB'); k = 55 / 46; n = int(blk.size[0] / k); o = (blk.size[0] - n) // 2; blk = blk.crop((o, o, o + n, o + n)).resize((W, W))
out = Image.new('RGB', (2 * W + 10, W), (20, 20, 20)); out.paste(im, (0, 0)); out.paste(blk, (W + 10, 0)); out.save(HERE + 'plan.png'); print(out.size)
