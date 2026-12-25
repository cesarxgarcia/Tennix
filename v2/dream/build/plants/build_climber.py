# Climbers for the mesh fence (posts 3.0 m tall every 3.0475 m, top rail at 3.0 m). Two modules, same atlas as the hedge:
#  climber_post: up one post from the ground: bare twining stems low down, bushy from 1.5 m, spilling over at the top
#  climber_rail: 3 m of garland along a rail, with hanging shoots and gaps
# Airy on purpose: sprays and shoots on twining stems, a few small dark lumps only where it is thickest; you still see through the fence.
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plantlib import *
import broadleaf
from mathutils import noise
reset(); A = broadleaf.get(); TW = [A.rect('tw0'), A.rect('tw1')]; BG = A.rect('bough'); SH = A.rect('shoot'); DR = A.rect('dense'); BK = A.rect('bark'); up = np.array([0, 0, 1.])
TINT = np.array([.98, 1., .80]); INSIDE = -.16  # the court side is -y: nothing reaches further in than this
N = {'species': 'climber (jasmine / wisteria-leaf look)', 'budget_class': 'repeated module (<= 1500 triangles)', 'atlas_shared_with': 'hedge, woodland', 'front': '-y (Blender) = +z (glTF) is the court side: growth stays within 0.16 m of the fence plane on that side and bulges up to 0.6 m on the other'}
def clampy(p): p = np.array(p, float); p[1] = max(p[1], INSIDE); return p
def spray(G, rng, p, out, dens, kind=None):
    k = rng.random() if kind is None else kind; out = nrm(out); b = (.45 + .55 * dens) * rng.uniform(.75, 1.); hue = TINT * np.array([rng.uniform(.85, 1.), 1., rng.uniform(.8, 1.)]); t1 = nrm(np.cross(out, up) + 1e-6)
    if k < .55: sz = rng.uniform(.34, .58); G.card(clampy(p), nrm(up * rng.uniform(.3, 1.) + out * rng.uniform(.2, .9) + t1 * rng.normal(0, .4)), t1 + out * rng.uniform(-.5, .5), sz, sz, TW[rng.integers(2)], hue * b, nb=nrm(out + up * .4), flip=rng.random() < .5, pivot=.3)
    elif k < .85: L = rng.uniform(.25, .7) if rng.random() < .55 else rng.uniform(.7, 1.5); G.card(clampy(p), up + out * rng.uniform(-.15, .1), t1 + out * rng.uniform(-.6, .6), L, L * .27, SH, hue * b * 1., nb=nrm(out + up * .3), flip=rng.random() < .5, pivot=1., kind='shoot')
    else: L = rng.uniform(.5, .8); G.card(clampy(p), nrm(up + out * rng.uniform(.1, .7) + t1 * rng.normal(0, .3)), t1, L, L * .5, BG, hue * b, nb=nrm(out + up * .5), flip=rng.random() < .5, pivot=.15, kind='sprig')
# ---- post
rng = np.random.default_rng(71); G = Geo(); H = 3.0
for k in range(3):  # twining stems
    ph = k * 2.1; zs = np.linspace(-.05, H + .1, 16); rr = .055 + .02 * np.sin(zs * 2 + k); P = np.stack([rr * np.cos(zs * 2.6 + ph), np.maximum(rr * np.sin(zs * 2.6 + ph), -.07), zs], 1); G.tube(P, .022 - .012 * zs / H, 4, BK, (.6, .52, .42), vlen=.8, cap=False, kind='stem')
def dens_post(z): return float(.03 + .20 * smooth(.7, 1.7, z) + .77 * smooth(1.8, 2.8, z)) * (.75 + .5 * noise.noise(Vector((0, 3.1, z * 1.3))))
for c, r in (((.02, .14, 2.80), (.34, .22, .22)), ((-.05, .12, 2.30), (.24, .20, .28))):
    V, F = lump(c, r, rng, sub=0, amp=.25); G.hull(V, F, DR, lambda P, c=c, r=r: ((.16 + .3 * smooth(-.8, .8, (P[:, 2] - c[2]) / r[2]))[:, None] * (TINT * .8)[None, :]), tile_m=.9, kind='lump')
n = 0
while n < 250:
    z = rng.uniform(.5, H + .15); d = dens_post(min(z, H))
    if rng.random() > d: continue
    th = rng.normal(math.pi / 2, 1.25); out = np.array([math.cos(th), math.sin(th), 0.]); bulge = .10 + .42 * d + (.24 if z > H - .55 else 0); r = rng.uniform(.04, bulge)
    spray(G, rng, np.array([out[0] * r, out[1] * r, z]), out + up * .1, r / bulge); n += 1
def press(G, rng):  # like a real climber against the mesh: nothing passes the court-side limit; each piece stops at its own depth so no two lie in one plane
    for P in G.P: P[:, 1] = np.maximum(P[:, 1], INSIDE - rng.uniform(0, .05))
press(G, rng)
finish('climber_post', G, broadleaf.PNG, dict(N, origin='foot of the post, post along +z, 3.0 m; the post itself is not in the asset'), rough=.75, fit=1.2)
# ---- rail: origin at the middle of a 3.0475 m bay ON THE RAIL (z = 0 is the rail), rail along x
reset(); rng = np.random.default_rng(72); G = Geo(); L = 3.0475
for k in range(2):
    xs = np.linspace(-L / 2 - .05, L / 2 + .05, 18); P = np.stack([xs, np.maximum(.04 * np.sin(xs * 5 + k * 2), -.05), .04 * np.cos(xs * 5 + k * 2)], 1); G.tube(P, .016, 4, BK, (.6, .52, .42), vlen=.8, cap=False, kind='stem')
def dens_rail(x): return float(np.clip(.45 + .75 * noise.noise(Vector((x * .9 + 4.2, 0, 1.7))) + .3 * noise.noise(Vector((x * 2.3, 5, 0))), .08, 1))
for x in (-.9, .35, 1.2):
    r = (.34, .22, .20 + .1 * dens_rail(x)); c = (x, .10, -.08); V, F = lump(c, r, rng, sub=0, amp=.25); G.hull(V, F, DR, lambda P, c=c, r=r: ((.16 + .3 * smooth(-.8, .8, (P[:, 2] - c[2]) / r[2]))[:, None] * (TINT * .8)[None, :]), tile_m=.9, kind='lump')
n = 0
while n < 240:
    x = rng.uniform(-L / 2, L / 2); d = dens_rail(x)
    if rng.random() > d: continue
    a = rng.normal(.9, 1.3); out = np.array([0., math.sin(a) if rng.random() < .8 else -abs(math.sin(a)) * .3, math.cos(a)]); out[1] = out[1] if abs(out[1]) > .05 else .3; bulge = .12 + .34 * d; r = rng.uniform(.03, bulge)
    p = np.array([x, out[1] * r, out[2] * r * .8 - (.1 * d)]); hz = nrm(np.array([0, out[1], 0.]) + 1e-6)
    spray(G, rng, p, hz + up * max(out[2], 0) * .5, r / bulge, kind=(rng.uniform(.55, .85) if out[2] < -.2 and rng.random() < .7 else None)); n += 1
press(G, rng)
finish('climber_rail', G, broadleaf.PNG, dict(N, origin='middle of a 3.0475 m bay, ON the rail (z = 0 is the rail, x along it); shoots hang to about -1.3 m', tiles='end to end along x; mirror or turn 180 degrees about z is not allowed (court side), so vary with scale x by -1'), rough=.75, fit=1.2, person=False, ground=-3.0)

# ---- wall: 3.05 m of climber spilling over the top of a retaining wall 2 to 3 m high. Origin ON the top front edge of the wall (z = 0 the top, y = 0 the face, front is -y).
reset(); rng = np.random.default_rng(73); G = Geo(); L = 3.0475; INSIDE = -9.
def dens_wall(x): return float(np.clip(.5 + .8 * noise.noise(Vector((x * .8 + 9.1, 2.2, 0))) + .3 * noise.noise(Vector((x * 2.6, 0, 3.3))), .06, 1))
def reach(x): return .30 + 1.75 * dens_wall(x) ** 1.6 + .25 * noise.noise(Vector((x * 4.1, 7, 0)))   # how far down the face it hangs: a ragged lower edge, bare wall between the tongues
for k in range(2):
    xs = np.linspace(-L / 2 - .05, L / 2 + .05, 14); P = np.stack([xs, .10 + .08 * np.sin(xs * 4 + k * 2), .03 + .03 * np.cos(xs * 5 + k)], 1); G.tube(P, .018, 4, BK, (.6, .52, .42), vlen=.8, cap=False, kind='stem')
for x in (-1.0, .15, 1.1):
    r = (.46, .30, .15 + .1 * dens_wall(x)); c = (x, .20, .10); V, F = lump(c, r, rng, sub=0, amp=.25); G.hull(V, F, DR, lambda P, c=c, r=r: ((.16 + .34 * smooth(-.8, .8, (P[:, 2] - c[2]) / r[2]))[:, None] * (TINT * .8)[None, :]), tile_m=.9, kind='lump')
n = 0
while n < 330:
    x = rng.uniform(-L / 2, L / 2); d = dens_wall(x)
    if rng.random() > d + .12: continue
    if rng.random() < .32:  # the mound on top of the wall
        p = np.array([x, rng.uniform(-.08, .5), rng.uniform(.02, .14 + .26 * d)]); spray(G, rng, p, np.array([0, rng.uniform(-.7, .3), 1.]), rng.uniform(.7, 1.), kind=rng.uniform(0, .5))
    else:  # the curtain down the face
        rc = max(reach(x), .12); z = -rng.uniform(0, rc) ** 1.0; low = -z / rc; p = np.array([x, -rng.uniform(.03, .08 + .18 * d * (1 - low)), z])
        spray(G, rng, p, np.array([0, -1., .2]), 1 - .45 * low, kind=(rng.uniform(.55, .85) if False else rng.uniform(0, .5)))
    n += 1
for P in G.P:
    m = P[:, 2] < .01; P[m, 1] = np.minimum(P[m, 1], -.012 - rng.uniform(0, .04)); P[:, 1] = np.maximum(P[:, 1], -.45)
finish('climber_wall', G, broadleaf.PNG, dict(N, front='-y (Blender) = +z (glTF) is the side you look at; below the wall top nothing passes y = -0.012 into the wall and nothing stands out more than 0.45 m', origin='middle of 3.0475 m of wall, ON its top front edge (z = 0 is the wall top, y = 0 the face); it hangs to about -2 m and mounds 0.4 m above and 0.5 m back over the top', tiles='end to end along x; scale x by -1 for a second look; scale z 0.6 to 1.2 for walls of other heights'), rough=.75, fit=1.2, person=False, ground=-2.6)

# ---- round 2. climber_corner: ONE climber for the far right corner post. It starts at the ground as bare stems, runs up the 3.0 m post flat against the mesh,
# bunches at the top and runs 2.8 m along the top wire toward -x, thick and thin by turns. Origin: the post's foot; the wire goes toward -x; the court side is -y.
reset(); rng = np.random.default_rng(75); G = Geo(); H = 3.0; INSIDE = -.10; RUN = 2.8
for k in range(2):
    zs = np.linspace(-.05, H, 14); P = np.stack([.035 * np.cos(zs * 2.4 + k * 3), np.maximum(.035 * np.sin(zs * 2.4 + k * 3), -.03) + .03, zs], 1); G.tube(P, .020 - .008 * zs / H, 4, BK, (.6, .52, .42), vlen=.8, cap=False, kind='stem')
    xs = np.linspace(0, -RUN, 12); P = np.stack([xs, .03 + .02 * np.sin(xs * 5 + k * 2), H + .03 * np.cos(xs * 4 + k * 2)], 1); G.tube(P, .012 - .006 * np.abs(xs) / RUN, 4, BK, (.6, .52, .42), vlen=.8, cap=False, kind='stem')
def d_post(z): return float(np.clip(.02 + .22 * smooth(.5, 1.4, z) * (.5 + noise.noise(Vector((0, 1.7, z * 1.9)))) + .85 * smooth(2.0, 2.8, z), 0, 1))
def d_wire(x): return float(np.clip((.42 + 1.5 * noise.noise(Vector((x * 1.5 + 2.2, 0, 4.4)))) * (1 - .6 * abs(x) / RUN), .03, 1))
n = 0
while n < 150:  # up the post: almost bare below 0.5 m, patchy to 2 m, a bunch 0.6 to 1.0 m wide at the top
    z = rng.uniform(.3, H + .2); d = d_post(min(z, H))
    if rng.random() > d: continue
    wide = .10 + .34 * smooth(1.9, 2.8, z); p = np.array([rng.uniform(-wide, wide), rng.uniform(.0, .12), z]); spray(G, rng, p, np.array([p[0] * 2, .6, .3]), d, kind=rng.uniform(0, .5) if rng.random() < .8 else .9); n += 1
n = 0
while n < 115:  # along the wire: thick and thin by turns, a few short shoots hanging
    x = -rng.uniform(.2, RUN); d = d_wire(x)
    if rng.random() > d: continue
    p = np.array([x, rng.uniform(.0, .12), H + rng.uniform(-.22, .20) * (.4 + d)]); spray(G, rng, p, np.array([0, .6, 1. if p[2] > H else -.4]), d, kind=rng.uniform(0, .5) if rng.random() < .85 else .9); n += 1
for P in G.P: P[:, 1] = np.clip(P[:, 1], INSIDE - rng.uniform(0, .03), .30)
finish('climber_corner', G, broadleaf.PNG, dict(N, front='-y (Blender) = +z (glTF) is the court side: nothing passes 0.13 m to that side or 0.30 m to the other', origin='foot of the far right corner post; the top wire runs toward -x for 2.8 m; post 3.0 m, not in the asset', tiles='one of a kind'), rough=.75, fit=1.15, ground=0.)
