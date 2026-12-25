# The places of my modules, from dream/layout/layout.json, as a recipe fragment for dream/page/tools/manifest.py (rows: [x, y, z, headingDeg, scale(, sy, sz)]).
# python3 recipe.py  -> out/dpk/recipe_hard.json   (then: python3 ../page/tools/manifest.py --recipe out/dpk/recipe_hard.json --out out/dpk/manifest_check.json)
import json,math,os
H=os.path.dirname(os.path.abspath(__file__)); J=json.load(open(H+'/../layout/layout.json')); E={e['id']:e for e in J['elements']}; fe=E['fence']; r3=lambda v:round(float(v),3)
rows={k:[] for k in('fence_bay','fence_bay_b','fence_span','fence_post','fence_corner','fence_gate','fence_gate_l')}; gates={g['side']:g['z'] for g in fe['gates']}; n=0
for side,P in fe['posts'].items():
    (x0,z0),(x1,z1)=P[0],P[1]; hd=math.degrees(math.atan2(-(z1-z0),x1-x0)); rows['fence_corner'].append([r3(P[0][0]),0,r3(P[0][1]),r3(hd-90),1]); after_gate=False
    for k,((xa,za),(xb,zb)) in enumerate(zip(P,P[1:])):
        mid=[r3((xa+xb)/2),0,r3((za+zb)/2),r3(hd),1]; g=gates.get(side); inside=g and min(za,zb)-.01<=g[0] and g[1]<=max(za,zb)+.01
        if inside and abs(za-g[0])<.2: rows['fence_gate'].append(mid)                       # the opening starts at this bay's first post
        elif inside: rows['fence_gate_l'].append(mid); rows['fence_post'].append([r3(xa),0,r3(za),r3(hd),1]); after_gate=True; continue   # the opening ends at this bay's last post: mirrored gate, a line post at its start
        elif k==0 or after_gate: rows['fence_span'].append(mid)                             # starts at a corner post or at the mirrored gate's hinge post
        else: rows['fence_bay' if (n*7)%3 else 'fence_bay_b'].append(mid)
        after_gate=False; n+=1
A=[dict(id=k,file=k+'.dpk',cast=True,receive=True,phase=0,instances=v) for k,v in rows.items() if v]
def path(e):
    xc=(e['min'][0]+e['max'][0])/2; w=e['max'][0]-e['min'][0]; za,zb=e['min'][2],e['max'][2]; out=[]; k=0
    while za+4*k<zb-.01: out.append([r3(xc),0,r3(za+4*k+2),90,1,1,r3(w/2.1)]); k+=1
    return out
for i in('path_right','path_right_to_cedar','path_left'): A.append(dict(id=i,file='path_4m.dpk',receive=True,phase=0 if E[i]['tier']==1 else 1,instances=path(E[i])))
e=E['far_strip']; A.append(dict(id='far_strip',file='strip_far_4m.dpk',receive=True,phase=0,instances=[[r3(e['min'][0]+2+4*k),0,r3(e['max'][2]),0,1] for k in range(5)]+[[r3(e['min'][0]+21),0,r3(e['max'][2]),0,.5,1,1]]))
A.append(dict(id='pots_right',file='pot.dpk',cast=True,fit=False)); A.append(dict(id='pots_left',file='pot.dpk',cast=True,fit=False))
for i,hd in(('cedar_bench',0),('bench_left',90)): e=E[i]; A.append(dict(id=i,file='bench_stone.dpk',instances=[[r3((e['min'][0]+e['max'][0])/2),0,r3((e['min'][2]+e['max'][2])/2),hd,1]]))
u=E['umbrellas']; A.append(dict(id='umbrellas',file='parasol_orange.dpk',instances=[[x,u['y'],z,i*50,1] for i,(x,z) in enumerate(u['at']) if i%2==0])); A.append(dict(id='umbrellas_white',file='parasol_white.dpk',phase=1,instances=[[x,u['y'],z,i*50,1] for i,(x,z) in enumerate(u['at']) if i%2]))
A.append(dict(id='loungers',file='lounger.dpk',phase=1,instances=[[x,u['y'],z,70+i*31,1] for i,(x,z) in enumerate(u['loungers'])]))
os.makedirs(H+'/out/dpk',exist_ok=True); json.dump(dict(assets=A),open(H+'/out/dpk/recipe_hard.json','w'),indent=1)
print({a['id']:len(a.get('instances',[])) for a in A}); print('gate rows',rows['fence_gate'],rows['fence_gate_l'],rows['fence_post'])
