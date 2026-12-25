# Tennix · dream · Italian cypresses as real geometry (thousands of upright sprays round a dark core), light path-traced and baked.
#   Blender -b --factory-startup --python cypress.py -- still <out.png>     the six trees in a row, one Cycles picture
#   Blender -b --factory-startup --python cypress.py -- bake [spp]          bake and write v2/dream/trees/cyp1..6.dpk
# Blender axes (z up), each tree 10 m tall at the origin; the page scales it to the height it wants. Never turned in the page: the sun is baked in.
import bpy, sys, math, numpy as np
S = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build'; sys.path.insert(0, S + '/land'); sys.path.insert(0, S + '/page/tools')
from common import reset, light, cycles, shot, camera, M, mesh_np
V = '/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'
A = sys.argv[sys.argv.index('--') + 1:]; MODE = A[0]
sc = reset(); H = 10.0
# name: half width at the belly (m), lean of the tip (x, y), bare trunk (m), fork, bulge (height 0..1, bearing deg, size), gaps, seed
KINDS = [dict(R=.62, lean=(.05, .02), bare=.25, seed=3),
         dict(R=.80, lean=(-.18, .10), bare=.0, seed=7, bulge=(.34, 200, .22)),
         dict(R=.50, lean=(.28, -.06), bare=.75, seed=11),
         dict(R=.68, lean=(-.06, -.12), bare=.15, seed=19, fork=(.74, .30, 75)),
         dict(R=.58, lean=(.12, .16), bare=.45, seed=23, bulge=(.52, 40, .30)),
         dict(R=.72, lean=(-.22, -.05), bare=.55, seed=31, gaps=3)]
PT = [0, .05, .16, .32, .55, .76, .90, .965, 1]; PR = [.50, .80, .97, 1.0, .88, .62, .34, .15, .0]          # the column's outline, foot to tip
def leaf():
    m = M('cyp'); t = m.t; a = m.n('ShaderNodeAttribute'); a.attribute_name = 'alb'; d = m.n('ShaderNodeBsdfDiffuse'); tr = m.n('ShaderNodeBsdfTranslucent'); mx = m.n('ShaderNodeMixShader'); mx.inputs[0].default_value = .16
    tc = m.mix(.5, a.outputs['Color'], (.08, .12, .03, 1))                                                                 # the light that comes through a spray is yellower
    m.l(a.outputs['Color'], d.inputs['Color']); m.l(tc, tr.inputs['Color']); m.l(d.outputs[0], mx.inputs[1]); m.l(tr.outputs[0], mx.inputs[2]); m.l(mx.outputs[0], m.o.inputs[0])
    m.m['dream'] = 'baked'; m.m['dream_gain'] = .5; m.m['dream_twoSided'] = 1; m.b.inputs['Base Color'].default_value = (1, 1, 1, 1); return m.m
def tree(k, name, mat):
    rng = np.random.default_rng(k['seed']); R = k['R']; bare = k.get('bare', 0.); t0 = bare / H
    lean = np.array(k['lean']); wob = rng.uniform(0, 6.28, 2)
    def axis(t): t = np.asarray(t); return np.stack([lean[0] * t ** 2.2 + .05 * np.sin(t * 5 + wob[0]) * t, lean[1] * t ** 2.2 + .05 * np.sin(t * 4 + wob[1]) * t], -1)
    ph = rng.uniform(0, 6.28, 6)
    def rad(t, th):                                                                                                        # outline: the profile, slow lumps, the splayed branch, the gaps
        t = np.asarray(t); u = np.clip((t - t0) / (1 - t0), 0, 1); r = R * np.interp(u, PT, PR)
        r = r * (1 + .10 * np.sin(th * 2 + t * 9 + ph[0]) + .07 * np.sin(th * 3 - t * 14 + ph[1]) + .06 * np.sin(t * 23 + ph[2] + th) + .08 * np.sin(th * 5 + t * 37 + ph[5]) * np.sin(th * 7 - t * 19 + ph[3]))   # slow lumps, then the knuckles where branch groups end
        if 'bulge' in k: bt, bb, bs = k['bulge']; dth = np.angle(np.exp(1j * (th - math.radians(bb)))); r = r + bs * np.exp(-((t - bt) / .07) ** 2 - (dth / .7) ** 2)
        for g in range(k.get('gaps', 0)): gt, gth = .25 + .2 * g + .05 * math.sin(ph[3] + g), ph[4] + 2.1 * g; dth = np.angle(np.exp(1j * (th - gth))); r = r * (1 - .32 * np.exp(-((t - gt) / .06) ** 2 - (dth / .6) ** 2))
        return r
    P = []; F = []; C = []; SID = []; AO = []; nsp = [0]
    def add(p, f, c, sid=-1, ao=1.):
        n = sum(len(x) for x in P); P.append(np.asarray(p, np.float32)); F.append(np.asarray(f, np.int32) + n); C.append(np.broadcast_to(np.asarray(c, np.float32), (len(p), 3)) if np.ndim(c) == 1 else np.asarray(c, np.float32))
        SID.append(np.full(len(p), sid, np.float32)); AO.append(np.broadcast_to(np.asarray(ao, np.float32), (len(p),)))
    # the dark inside
    NT, NS = 26, 14; tt = np.linspace(t0 + .005, .985, NT); th = np.linspace(0, 2 * np.pi, NS, endpoint=False); T, TH = np.meshgrid(tt, th, indexing='ij'); rr = rad(T, TH) * .60; ax = axis(T)
    cp = np.stack([ax[..., 0] + rr * np.cos(TH), ax[..., 1] + rr * np.sin(TH), T * H], -1).reshape(-1, 3); cf = [(i * NS + j, i * NS + (j + 1) % NS, (i + 1) * NS + (j + 1) % NS) for i in range(NT - 1) for j in range(NS)] + [(i * NS + j, (i + 1) * NS + (j + 1) % NS, (i + 1) * NS + j) for i in range(NT - 1) for j in range(NS)]
    add(cp, cf, (.012, .022, .010))
    # the trunk
    if bare > .02:
        ns = 8; zz = np.array([0, .12, bare + .5]); rz = np.array([.19, .13, .10]) * (R / .62) ** .5; a = np.linspace(0, 2 * np.pi, ns, endpoint=False); tp = np.stack([np.outer(rz, np.cos(a)), np.outer(rz, np.sin(a)), np.repeat(zz[:, None], ns, 1)], -1).reshape(-1, 3)
        add(tp, [(i * ns + j, i * ns + (j + 1) % ns, (i + 1) * ns + (j + 1) % ns) for i in range(2) for j in range(ns)] + [(i * ns + j, (i + 1) * ns + (j + 1) % ns, (i + 1) * ns + j) for i in range(2) for j in range(ns)], (.085, .068, .052))
    # the sprays: each a slim pointed blade of foliage that climbs the column, foot inside, tip at the outline or just past it
    def sprays(n, tl, th_c=None, scale=1., axoff=(0, 0), rmul=1.):
        u = rng.uniform(0, 1, n * 3); t = tl[0] + (tl[1] - tl[0]) * u; keep = rng.uniform(0, 1, n * 3) < np.interp(np.clip((t - t0) / (1 - t0), 0, 1), PT, PR) * .9 + .1; t = t[keep][:n]; n = len(t)
        th = rng.uniform(0, 2 * np.pi, n); L = rng.uniform(.28, .70, n) * scale * (.75 + .25 * R / .62); w = rng.uniform(.05, .10, n) * scale; dep = rng.uniform(.50, .86, n); out = rng.uniform(.84, 1.12, n) * rmul
        out = np.where(rng.uniform(0, 1, n) < .05, out + rng.uniform(.06, .18, n), out)                                    # a few sprays stand off the column
        t1 = np.minimum(t + L / H, .9995); r0 = rad(t, th) * dep; r1 = np.maximum(rad(t1, th) * out, .02); a0 = axis(t) + axoff; a1 = axis(t1) + axoff; tw = rng.normal(0, .10, n)
        b = np.stack([a0[:, 0] + r0 * np.cos(th), a0[:, 1] + r0 * np.sin(th), t * H], -1); e = np.stack([a1[:, 0] + r1 * np.cos(th + tw), a1[:, 1] + r1 * np.sin(th + tw), t1 * H], -1)
        d = e - b; ln = np.linalg.norm(d, axis=1, keepdims=True); d = d / ln; rad_v = np.stack([np.cos(th), np.sin(th), np.zeros(n)], -1); tan = np.cross(d, rad_v); tan /= np.linalg.norm(tan, axis=1, keepdims=True); nor = np.cross(tan, d)
        hue = rng.normal(0, 1, n); val = np.exp(rng.normal(0, .18, n)); dead = rng.uniform(0, 1, n) < .006
        base = np.stack([.040 + .006 * hue, .064 + .004 * hue, .030 - .002 * hue], -1) * val[:, None]; tipc = base * np.array([1.6, 1.5, 1.2]); base[dead] = (.055, .045, .028); tipc[dead] = (.075, .058, .032)
        for i in range(n):                                                                                                 # three-sided: a foot, two rings, a tip
            bow = nor[i] * ln[i] * .06; K = ((1, 0), (-.5, .87), (-.5, -.87))
            r1_ = [b[i] + d[i] * ln[i] * .30 + bow + tan[i] * w[i] * .5 * ca + nor[i] * w[i] * .34 * cb for ca, cb in K]
            r2_ = [b[i] + d[i] * ln[i] * .68 + bow * .8 + tan[i] * w[i] * .33 * ca + nor[i] * w[i] * .22 * cb for ca, cb in K]
            p = [b[i]] + r1_ + r2_ + [e[i]]
            f = [(0, 1 + (j + 1) % 3, 1 + j) for j in range(3)] + [(1 + j, 1 + (j + 1) % 3, 4 + (j + 1) % 3) for j in range(3)] + [(1 + j, 4 + (j + 1) % 3, 4 + j) for j in range(3)] + [(4 + j, 4 + (j + 1) % 3, 7) for j in range(3)]
            c = [base[i] * .8] + [base[i]] * 3 + [(base[i] + tipc[i]) * .5] * 3 + [tipc[i]]
            dp = float(np.interp(out[i] / rmul, [.84, 1.0], [.62, 1.])); add(p, [x[::-1] for x in f], c, nsp[0], np.array([.34] + [.58] * 3 + [.86] * 3 + [1.]) * dp); nsp[0] += 1                                                                                 # faces look outward: the bake starts its rays on that side
    sprays(3400, (t0, .985))
    sprays(90, (.90, .975), scale=.6)                                                                                     # the fine tip
    if 'fork' in k: ft, fo, fb = k['fork']; o = np.array([math.cos(math.radians(fb)), math.sin(math.radians(fb))]) * fo; sprays(380, (ft, .93), scale=.75, axoff=o * 1., rmul=.42)   # a second leader beside the first
    p = np.vstack(P); f = np.vstack(F); c = np.vstack(C); o = mesh_np(name, p, f, mat, smooth=True, attrs={'alb': c, 'sid': np.concatenate(SID), 'ao': np.concatenate(AO)}, sc=sc); return o
mat = leaf()
OB = [tree(k, 'cyp%d' % (i + 1), mat) for i, k in enumerate(KINDS)]
print('TRIS', [len(o.data.polygons) for o in OB])
g = M('ground'); g.b.inputs['Base Color'].default_value = (.12, .16, .08, 1); g.b.inputs['Roughness'].default_value = 1
gp = mesh_np('ground', [(-400, -400, 0), (400, -400, 0), (400, 400, 0), (-400, 400, 0)], [(0, 1, 2, 3)], g.m, smooth=False, sc=sc)
so = light(sc)
if MODE == 'still':
    hs = [10, 8.5, 11.5, 9.5, 7.5, 10.5]
    for i, o in enumerate(OB): o.location = ((i - 2.5) * 3.4, (i % 2) * 2.5, 0); o.scale = (hs[i] / H,) * 3
    camera(sc, (-1.5, -34, 1.6), (0, 0, 5.2), lens=38); cycles(sc, 128, 1600, 900); shot(sc, A[1])
if MODE == 'bake':
    import export
    cycles(sc, int(A[1]) if len(A) > 1 else 128, 64, 64); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False
    def pick(o):
        for x in sc.objects: x.select_set(False)
        o.select_set(True); bpy.context.view_layer.objects.active = o
    def vbake(o, comb):
        a = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); o.data.color_attributes.active_color = a; o.data.color_attributes.render_color_index = 0; pick(o)
        bpy.ops.object.bake(type='COMBINED' if comb else 'DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'TRANSMISSION'} if comb else {'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
        c = np.empty(len(a.data) * 4, np.float32); a.data.foreach_get('color', c); return c.reshape(-1, 4)
    w = M('white'); w.b.inputs['Base Color'].default_value = (1, 1, 1, 1); w.b.inputs['Roughness'].default_value = 1; ro = mesh_np('ref', [(300, 300, 80), (302, 300, 80), (302, 302, 80), (300, 302, 80)], [(0, 1, 2, 3)], w.m, smooth=False, sc=sc)
    Wl = vbake(ro, False)[:, :3].mean(0); print('WHITE LEVEL', Wl)
    A0 = np.array([.040, .064, .030]); ev = M('even'); d = ev.n('ShaderNodeBsdfDiffuse'); tr = ev.n('ShaderNodeBsdfTranslucent'); mx = ev.n('ShaderNodeMixShader'); mx.inputs[0].default_value = .16
    d.inputs['Color'].default_value = (*A0, 1); tr.inputs['Color'].default_value = (.060, .092, .030, 1); ev.l(d.outputs[0], mx.inputs[1]); ev.l(tr.outputs[0], mx.inputs[2]); ev.l(mx.outputs[0], ev.o.inputs[0])
    for i, o in enumerate(OB):
        for x in OB: x.hide_render = x is not o                                                                            # each tree alone on the ground
        me = o.data; me.materials.clear(); me.materials.append(ev.m); c = vbake(o, True); me.materials.clear(); me.materials.append(mat)
        vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); nv = len(me.vertices); g = lambda n, k: (lambda a: (me.attributes[n].data.foreach_get(k, a), a)[1])(np.empty(nv * (4 if k == 'color' else 1), np.float32))
        alb = g('alb', 'color').reshape(-1, 4)[:, :3]; sid = g('sid', 'value').astype(np.int64)[vi]; ao = g('ao', 'value')[vi]; L = c[:, :3] / A0; lum = L.max(1); idx = np.where(sid >= 0)[0]
        od = idx[np.lexsort((-lum[idx], sid[idx]))]; ss = sid[od]; start = np.searchsorted(ss, np.arange(ss.max() + 1)); rank = np.arange(len(od)) - start[ss]; top = rank < 8; Ls = np.zeros((ss.max() + 1, 3)); np.add.at(Ls, ss[top], L[od[top]]); Ls /= 8
        c[idx, :3] = Ls[sid[idx]] * alb[vi[idx]] * ao[idx, None]; rest = np.where(sid < 0)[0]; c[rest, :3] = L[rest] * alb[vi[rest]]                    # the dark inside and the trunk keep their own light
        c[:, :3] = np.clip(c[:, :3] / Wl * 4, 0, 1); c[:, 3] = 1; me.color_attributes['Col'].data.foreach_set('color', c.ravel()); print('LIGHT %s mean %.4f median %.4f p99 %.4f max %.4f' % (o.name, c[:, :3].mean() / 4, np.median(c[:, 1]) / 4, np.percentile(c[:, :3], 99) / 4, c[:, :3].max() / 4))
        export.pack(o.name, [o], V + 'trees/', tex=256, q=80)
    bpy.ops.wm.save_as_mainfile(filepath=S + '/trees/cypress.blend')
