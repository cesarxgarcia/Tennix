# Round 2: the fence as ONE run (every post its own lean, wires drawn by the page's wire formula as hairlines), the paths as one
# worn piece with an edging course and leaf litter, the pots as an uneven row, the furniture for the lower lawn shelf.
# Blender -b --factory-startup --python-exit-code 1 --python build2.py -- fence|paths|pots|shelf|all     -> out/r2/*.dpk (+ .json, pictures)
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
WHAT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'all'
_nz,_fbm=nz,fbm; nz=lambda p,s=1.0,o=0.0:_nz((tuple(p)+(0,0))[:3],s,o); fbm=lambda p,s=1.0,o=0.0:_fbm((tuple(p)+(0,0))[:3],s,o)   # noise of a place given with 1, 2 or 3 numbers
R2=OUT+'r2/'; os.makedirs(R2,exist_ok=True)
BAY=3.0475; HX=9.145; HZ=18.285; RP=.028; RC=.036; RR=.021; D0=.040                        # line post 56 mm, corner and gate posts 72 mm; the mesh and its wires hang 40 mm outside the post line
PITCH=.35925; PP=PITCH/.70710678; WIREW=.0065                                                # the wires' own "pitch" for the page's formula: one pulse row every 0.508 m, so one line per wire
PC=lin('#4d5a50'); GALV=Vector((.36,.38,.36)); SUNB=Vector((.12941,-.22414,.96593))         # weathered grey-green paint; the page's sun in Blender axes
FW=weather(chalk=.38,dust=.2,rust=.40,rusth=.10,speck=.07,seed=2.0)
def P3(x,z,y=0.0): return Vector((x,-z,y))                                                  # a page place (x, z, y up) in Blender axes
def chainmat(name,col,pitch,wire):
    m=bpy.data.materials.get(name)
    if m: return m
    m=bpy.data.materials.new(name); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=.9
    m.use_backface_culling=False; m['dream']='chain'; m['dream_pitch']=pitch; m['dream_wire']=wire; return m
def mats(): chainmat('hard_chain',(.030,.062,.038),.05,.0025); chainmat('hard_wire',(.040,.062,.046),PITCH,round(WIREW*.70710678,5))
def pack(name,objs,note=''):
    sys.path.insert(0,os.path.join(HERE,'..','live','tools')); import export as live; live.SHARE=True
    inf=live.pack(name,objs,R2,tex=1024,q=80,origin=None,quiet=True); inf['name']=name; inf['note']=note
    print('DPK %-12s %7d bytes %6d tris %d draw(s) %s %s'%(name,inf['bytes'],inf['tris'],inf['draws'],[m['name']+':'+m['kind'] for m in inf['materials']],[t['file'] for t in inf['textures']])); return inf

# ------------------------------------------------------------------ fence
SIDES=[('far',(-HX,HZ),(1,0),(0,1),2*HX,HZ),('right',(HX,HZ),(0,-1),(1,0),2*HZ,HX),('near',(HX,-HZ),(-1,0),(0,-1),2*HX,HZ),('left',(-HX,-HZ),(0,1),(-1,0),2*HZ,HX)]   # name, start, along, outward (Blender x, y), length, distance of the line from the middle
def KA(sl,target): return round((sl+target)/PP)*PP-sl                                       # a wire whose (offset outward + height) equals this sits exactly on a pulse of the formula's first row
def KB(sl): return round(sl/PP)*PP-sl                                                       # and one whose (offset outward - height) equals this on a pulse of the second row (the foot wire)
def fence():
    mats(); m=Mod('fence_run','built where it stands','the whole fence: 3 draws (posts and gate frames, the mesh, the three wires)'); w=Mod('fence_wires','',''); wn=[]; posts_out=[]; shade=[]
    lerp=lambda a,b,u:a+(b-a)*u; rnd=random.Random(21)
    for si,(name,S,d,o,L,sl) in enumerate(SIDES):
        M=Matrix(((d[0],o[0],0,S[0]),(d[1],o[1],0,S[1]),(0,0,1,0),(0,0,0,1))); Kt,Km,Kb=KA(sl,D0+3.0),KA(sl,D0+1.5),KB(sl)
        ts=[k*BAY for k in range(round(L/BAY))]; gate=None
        if name=='right': gate=(15.30+HZ-RC,15.30+HZ+1.2+RC)
        if name=='left': gate=(HZ-7.35-RC,HZ-7.35+1.2+RC)
        if gate: ts=sorted([t for t in ts if min(abs(t-gate[0]),abs(t-gate[1]))>.5]+list(gate))
        ps=[]
        for t in ts:
            g=bool(gate) and t in gate; c=t==0
            ps.append(dict(t=t,r=RC if(g or c) else RP,e=0.0 if(g or c) else rnd.uniform(-.008,.030),a=0.0 if(g or c) else rnd.uniform(-.036,.036),gate=g,corner=c))
        ps.append(dict(t=L,r=RC,e=0.0,a=0.0,gate=False,corner=True,ghost=True))             # the next side's corner post
        for p in ps:
            p['yt']=Kt-(D0+p['e']); p['ym']=Km-(D0+p['e']*.5)
            if p.get('ghost'): continue
            h=p['yt']+.05+(.07 if p['r']>RP else 0); x=lambda z:p['t']+p['a']*z/3.0; y=lambda z:p['e']*z/3.0; r=p['r']; sd=si*100+len(posts_out)
            m.add(sweep([(x(z),y(z),z) for z in(0,.06,.25,1.2,h)],r,8),PC,M=M)
            m.add(lathe([(r+.003,h-.03),(r+.0035,h),(r*.72,h+.011),(.003,h+.016)],8,capb=False,M=M@T3(x(h),y(h),0)),PC*1.12)                         # a plain pressed cap
            for z in(p['yt'],p['ym']): m.add(lathe([(r+.0028,z-.013),(r+.004,z),(r+.0028,z+.013)],8,capb=False,capt=False,M=M@T3(x(z),y(z),0)),GALV,fix=False)   # the bands the wires are drawn up on
            if name in('far','near') and not p['corner'] and rnd.random()<.8:                # bare trodden earth round the foot, on the outer side only (the court's own surface is inside)
                k=rnd.uniform(.13,.24); rim=[(p['t']+k*math.cos(a)*(1+.3*nz((a,sd),1)),max(0.0,k*.9*math.sin(a)*(1+.3*nz((a*1.3,sd+5),1))),.008) for a in np.linspace(0,math.pi,8)]
                V=[Vector((p['t'],.0,.009))]+[Vector(q) for q in rim]; m.add((V,[(0,i,i+1) for i in range(1,8)]),[Vector((.20,.165,.11))*(.8+.3*rnd.random()) for _ in V],fix=False,wear=.3,M=M)
            wp=M@Vector((p['t'],0,0)); wt=M@Vector((x(h),y(h),h)); posts_out.append(dict(side=name,foot=[round(wp.x,4),round(-wp.y,4)],top=[round(wt.x,4),round(-wt.y,4),round(h,4)],r=r,gate=p['gate'],corner=p['corner']))
        for i in range(len(ps)-1):
            a,b=ps[i],ps[i+1]; span=(b['t']-a['t']); isg=a['gate'] and b['gate']; sag=0.004 if isg else rnd.uniform(.030,.055)*(span/BAY)**2; sd=si*50+i; n=max(3,round(span/.4))
            ftop=lambda u,a=a,b=b,sag=sag,sd=sd:(lambda yc:(lerp(a['t']+a['a']*a['yt']/3,b['t']+b['a']*b['yt']/3,u),Kt-yc,yc))(lerp(a['yt'],b['yt'],u)-sag*math.sin(math.pi*u)**1.15+.003*nz((u*2,sd,0),1)*math.sin(math.pi*u))
            fmid=lambda u,a=a,b=b,sd=sd:(lambda yc:(lerp(a['t']+a['a']*.5,b['t']+b['a']*.5,u),Km-yc,yc))(lerp(a['ym'],b['ym'],u)-.008*(span/BAY)**2*math.sin(math.pi*u)+.002*nz((u*3,sd,5),1)*math.sin(math.pi*u))
            ffoot=lambda u,a=a,b=b,sd=sd:(lambda yc:(lerp(a['t'],b['t'],u),yc+Kb,yc))(D0-Kb+.006*nz((u*span*.9,sd,9),1)*math.sin(math.pi*u))
            fbot=lambda u,a=a,b=b:(lerp(a['t'],b['t'],u),D0,.035)
            shade.append([[round(c,4) for c in (lambda q:(q.x,-q.y,q.z))(M@Vector(ftop(u)))] for u in np.linspace(0,1,7)])
            for f,lo,hi in((ftop,.035,.022),(fmid,.03,.022))+(() if isg else ((ffoot,.03,.03),)):
                V=[];F=[]
                for k in range(n+1):
                    t,dl,yc=f(k/n); V+=[Vector((t,dl,max(.002,yc-lo))),Vector((t,dl,yc+hi))]
                    if k<n: F.append((2*k,2*k+2,2*k+3,2*k+1))
                rg=w.add((V,F),Vector((1,1,1)),'hard_wire',fix=False,wear=0,M=M); wn+=[Vector((o[1],-o[0],0))]*len(rg)            # the lie that turns the formula's diagonal rows into one level line (see notes.md)
            def panel(ft,fb,nx,ny,belly,curl,sd):
                def fn(u,v):
                    tt,dt,yt=ft(u); tb,db,yb=fb(u); yb+=.022*max(0,nz((tb,sd,0),1.4)+.2) if curl else 0; y=yb+v*(yt-yb); t=tb+(tt-tb)*v
                    dd=db+(dt-db)*v+(belly*math.sin(math.pi*u)**.8*(.45+.55*abs(nz((t*.5,y*.5,sd),1)))+.006*nz((t,y,sd+3),2.2))*math.sin(math.pi*v)**.7
                    if curl: dd+=.035*nz((t,sd+9,1),.9)*max(0,1-v/.10)**2
                    return (t,dd,y)
                V,F,UV=sheet(fn,nx,ny); col=[]
                for v in V:
                    q=M@v; t_=.80+.20*sstep(-.1,.5,fbm(q,1.1,sd)); c=Vector((t_,t_,t_)); k=math.exp(-max(v.z-.035,0)/.20)*sstep(-.5,.3,fbm(q,3.,sd+5))*(.75 if curl else .2); col.append(mix(c,Vector((.86,.50,.30)),min(.8,k)))
                m.add((V,F),col,'hard_chain',fix=False,wear=0,M=M)
            if isg:                                                                         # the gate: a transom, mesh above it, a leaf of bent tube standing 12 degrees open outward
                m.add(sweep([(a['t'],0,2.14),(b['t'],0,2.14)],RR,8,cap=False),PC,M=M); panel(ftop,lambda u:(lerp(a['t'],b['t'],u),D0*.6,2.165),3,2,.004,False,sd)
                W=span-2*RC-.065; Mg=M@T3(a['t']+RC+.03,.03,0)@R3(math.radians(12),'Z'); loop=rounded([(W/2,0,.07),(W,0,.07),(W,0,2.07),(0,0,2.07),(0,0,.07),(W/2,0,.07)],.10,5)
                m.add(sweep(loop,.019,8,closed=True),PC,M=Mg); m.add(sweep([(.019,0,1.07),(W-.019,0,1.07)],.016,6,cap=False),PC,M=Mg)
                V,F,UV=sheet(lambda u,v:(.02+u*(W-.04),.012,.09+v*1.96),2,2); m.add((V,F),Vector((.9,.9,.9)),'hard_chain',fix=False,wear=0,M=Mg)
                for z in(.42,1.72): m.add(lathe([(.012,z-.035),(.012,z+.035)],6,M=Mg@T3(-.03,0,0)),GALV)
                m.add(rbox(.07,.012,.03,.003,1,M=Mg@T3(W+.03,0,1.07)),GALV)
            else: panel(ftop,fbot,max(2,round(span/.38)),6,rnd.uniform(.016,.04),True,sd)
    m.build(FW,ao_skip=('hard_chain',)); w.build(None,ao_skip=('hard_wire',)); me=w.obj.data; me.normals_split_custom_set_from_vertices([tuple(n) for n in wn]); me.update()
    json.dump(dict(posts=posts_out,tops=shade,sun_page=[.12941,.96593,.22414]),open(R2+'fence_posts.json','w'))
    return pack('fence_run',[m.obj,w.obj],'posts %d'%len(posts_out)),[m.stats,w.stats]

# ------------------------------------------------------------------ paths
def paths():
    FL=json.load(open(TX+'path_flat.json')); fu=tuple(FL['uv']); fl=Vector(FL['lin'])           # a flat pale spot of the gravel picture: stones and leaves take their colour from it, so they need no picture of their own
    m=Mod('paths','built where they stand','both walkers\' paths: gravel to the fence foot, a worn middle, litter at the edges, an edging course of setts on the outer side; 1 draw'); rnd=random.Random(5)
    T0=Vector((.73,.675,.545)); FR=[0,.035,.10,.22,.34,.42,.5,.58,.68,.82,.93,.975,1]
    def stations(z0,z1):
        out=[]; z=z0
        while z<z1-1e-6: out.append(z); z+=.36 if -19.6<=z<22 else 1.3
        return out+[z1]
    for sg,z0,z1,xo0 in((1,-29.5,40.0,11.55),(-1,-60.0,40.0,-11.45)):
        def xin(z): f=1 if abs(z)<HZ-.15 else 0; return sg*(lerp_(9.45,9.215+.045*(nz((z*.75,sg*3),1)+1)*.5+.05*abs(nz((z*2.7,sg*5),1))**1.5,sstep(HZ+.6,HZ-.3,abs(z))))
        def xout(z): return xo0+sg*.03*nz((z*.5,sg*9),1)
        Z=stations(z0,z1); V=[];C=[];UV=[];F=[]; nf=len(FR)
        for j,z in enumerate(Z):
            xi,xo=xin(z),xout(z)
            for i,f in enumerate(FR):
                x=xi+(xo-xi)*f; di=abs(x-xi); do=abs(x-xo); y=.004 if i in(0,nf-1) else .012+.003*nz((x*2,z*2,1),1)+.004*sstep(.5,.0,abs(x-sg*10.40)); y=max(y,LIFT*sstep(.42,.30,di)) if abs(z)<HZ+.4 else y
                macro=1+.055*fbm((x*.35,z*.28,sg*7.),1)+.03*nz((x*1.1,z*.9,3.+sg),1); worn=sstep(.42,.10,abs(x-sg*10.40+.06*nz((z*.35,sg*2.),1)))*(.75+.25*nz((z*.2,sg*4.),1))
                c=T0*macro*(1+.07*worn); c=Vector((c.x,c.y*(1+.012*worn),c.z*(1+.05*worn)))                                    # the trodden middle: paler, the fines brought up
                eo=sstep(.30,.02,do); ei=sstep(.28,.02,di); lit=sstep(-.05,.5,fbm((x*2.3,z*1.7,11.+sg),1)+.15*eo)
                k=min(.85,.8*max(eo,ei*.85)*lit+.16*eo+.12*ei); c=Vector((c.x*(1-.36*k),c.y*(1-.45*k),c.z*(1-.56*k)))             # damp and leaf mould along both edges
                V.append(P3(x,z,y)); C.append(c); UV.append((z/4.0+.06*fbm((z/9.,sg*2.),1),.04+.92*f))
        for j in range(len(Z)-1):
            for i in range(nf-1): a=j*nf+i; F.append((a,a+nf,a+nf+1,a+1) if sg>0 else (a,a+1,a+nf+1,a+nf))                 # wound to look up (page z runs against Blender y)
        m.add((V,F),C,'hard_path',uv=UV,fix=False,wear=0)
        # the edging: a course of setts along the outer edge, none quite in line, a few sunk or gone
        z=-19.6
        while z<24.0:
            ln=rnd.uniform(.20,.40); wd=rnd.uniform(.11,.15); hh=rnd.uniform(.028,.05)
            if rnd.random()<.07: z+=ln+.012; continue
            xc=xout(z+ln/2)+sg*(wd/2-.01+rnd.uniform(-.012,.012)); Ms=T3(xc,-(z+ln/2),0)@R3(rnd.uniform(-.035,.035),'Z'); tint=fl*rnd.uniform(.74,.98); tint=Vector((tint.x,tint.y*rnd.uniform(.97,1.02),tint.z*rnd.uniform(.92,1.0)))
            a,b=wd/2,ln/2; V=[Vector((sx*a,sy*b,0)) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]+[Vector((sx*(a-.012),sy*(b-.012),hh+rnd.uniform(-.004,.004))) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]
            col=[Vector((tint.x/fl.x,tint.y/fl.y,tint.z/fl.z))*(1.0 if k>3 else .62) for k in range(8)]
            m.add((V,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]),col,'hard_path',uv=[fu]*8,fix=False,wear=0,M=Ms); z+=ln+rnd.uniform(.006,.02)
        # fallen leaves: drifts against the edging and the fence foot, a few out on the path
        LC=[lin('#a8873f'),lin('#8a6a2e'),lin('#6e4a2a'),lin('#b59a5a'),lin('#5d5a2a')]
        for _ in range(900):
            z=rnd.uniform(-19.2,22.5); r_=rnd.random(); xi,xo=xin(z),xout(z)
            if r_<.55: x=xo-sg*abs(rnd.gauss(0,.16))-sg*.03
            elif r_<.88: x=xi+sg*abs(rnd.gauss(0,.13))+sg*.02
            else: x=rnd.uniform(min(xi,xo),max(xi,xo))
            if fbm((x*2.3,z*1.7,11.+sg),1)<.02 and (r_<.88 or rnd.random()<.6): continue
            s=rnd.uniform(.028,.048); c=rnd.choice(LC)*rnd.uniform(.5,.85); Ml=T3(x,-z,.019+rnd.uniform(0,.006))@R3(rnd.uniform(0,6.3),'Z')@R3(rnd.uniform(-.2,.2),'X')
            m.add(([Vector((-s*1.7,0,0)),Vector((0,-s*.8,0)),Vector((s*1.5,0,.004)),Vector((0,s*.8,0))],[(0,1,2,3)]),Vector((min(1,c.x/fl.x),min(1,c.y/fl.y),min(1,c.z/fl.z))),'hard_path',uv=[fu]*4,fix=False,wear=0,M=Ml)
    m.build(None,ground=False,dist=.12,aomin=.55,rays=12); return pack('paths',[m.obj]),[m.stats]
def lerp_(a,b,t): return a+(b-a)*t
LIFT=float(os.environ.get('LIFT','0.03'))

# ------------------------------------------------------------------ pots
def pw(p,n,c,a):                                                                            # terracotta: lime bloom in bands and patches, damp and green low down
    if c.x>c.y*1.35 and c.x>.12:
        k=sstep(-.1,.6,fbm(p,6,1))*.5; c=mix(c,Vector((.62,.55,.47)),min(.7,k)); c=mix(c,Vector((.16,.17,.07)),.7*math.exp(-p.z/.07)*sstep(-.4,.4,fbm(p,9,2))); c*= .86+.22*nz(p,14,3)
    return c
POT=[(.122,0),(.134,.012),(.140,.03),(.150,.10),(.166,.20),(.180,.285),(.187,.295),(.187,.315),(.181,.325),(.193,.395),(.203,.402),(.211,.418),(.210,.438),(.201,.450),(.187,.449),(.180,.435),(.176,.405)]
URN=[(.15,0),(.165,.015),(.165,.05),(.12,.075),(.10,.11),(.13,.15),(.22,.24),(.285,.36),(.30,.45),(.275,.55),(.215,.63),(.185,.67),(.19,.69),(.235,.72),(.245,.74),(.235,.755),(.21,.75),(.19,.72)]
def plant(m,M,kind,r,z0,sd,sub=3):
    rnd=random.Random(sd); G=[(lin('#2c4a1e'),lin('#4b6b28')),(lin('#33502a'),lin('#5d7a33')),(lin('#4d5c40'),lin('#7d8a66'))]
    def blob(c,rr,g,sub_,sq=1.0,spr=40):
        g1,g2=g; V,F=ico(rr,sub_,M=T3(*c),warp=lambda p:(lambda k:(p.x*k,p.y*k,p.z*k*sq))(1+.10*nz(p,6/rr*.25,sd)+.06*nz(p,15/rr*.25,sd+2)+.03*nz(p,34/rr*.25,sd+4)))
        m.add((V,F),[mix(g1,g2,sstep(-.4,.5,nz(v,9,sd+4))+.3*max(0,(v.z-c[2])/rr))*(.85+.3*nz(v,40,sd+6)) for v in V],'hard_matte',wear=0,M=M)
        for _ in range(spr):                                                                # sprigs the shears missed: they break the outline
            d=Vector((rnd.gauss(0,1),rnd.gauss(0,1),rnd.gauss(.35,1))).normalized(); t=d.orthogonal().normalized(); b=d.cross(t); p0=Vector(c)+Vector((d.x,d.y,d.z*sq))*rr*.97; s=rnd.uniform(.012,.022); L=rnd.uniform(.03,.065)
            m.add(([p0+t*s,p0-t*s*.5+b*s*.87,p0-t*s*.5-b*s*.87,p0+d*L+t*rnd.uniform(-.02,.02)],[(0,1,3),(1,2,3),(2,0,3)]),mix(g1,g2,rnd.uniform(.4,1.1)),'hard_matte',fix=False,wear=0,M=M)
    if kind=='ball': blob((.006,-.004,z0+r*.82),r,G[sd%2],sub,.94,46)
    if kind=='mound':
        for k in range(6): a=k*2.4+sd; rr=r*rnd.uniform(.42,.6); blob((r*.5*math.cos(a)*(k>0),r*.5*math.sin(a)*(k>0),z0+rr*.55+(r*.35 if k==0 else 0)),rr,G[2],2,.9,10)
    if kind=='standard':
        m.add(sweep([(0,0,z0-.02),(.012,.004,z0+.3),(.004,-.008,z0+.62)],lambda t:.02-.006*t,6),Vector((.13,.10,.07)),'hard_matte',wear=.4,M=M); blob((.004,-.008,z0+.62+r*.7),r,G[1],sub,.92,40)
def pots():
    m=Mod('pots','built where they stand','the pots as an uneven row: three sizes, pairs and a three, one gap, one empty, an urn by the right gate; 1 draw'); TC=[lin('#a6562f'),lin('#b0643a'),lin('#96502e'),lin('#b87348')]
    ROW=[(11.38,-12.45,1.30,'ball',.27),(11.22,-11.70,.92,'mound',.2),(11.36,-5.85,1.08,'ball',.24),                 # right, far to near: a pair, one, (a gap where the fourth stood), three, one, the urn at the gate
         (11.34,6.20,1.05,'ball',.23),(11.40,6.92,1.32,'standard',.22),(11.20,7.50,.90,'empty',0),(11.37,12.30,1.10,'mound',.24),(11.30,17.25,0,'urn',.30),
         (-11.70,-12.3,1.28,'ball',.27),(-11.74,-4.25,.92,'mound',.2),(-11.66,-4.95,1.10,'ball',.24),(-11.72,3.1,1.05,'empty',0)]
    for k,(x,z,s,kind,r) in enumerate(ROW):
        rnd=random.Random(40+k); M=T3(x,-z,0)@R3(rnd.uniform(0,6.3),'Z')@R3(rnd.uniform(-.03,.03),'X'); tc=TC[k%4]*rnd.uniform(.9,1.05); wob=lambda a,zz,k=k:.012*math.sin(a*2+zz*4+k)+.006*math.sin(a*5+1+k)+.004*math.sin(a*3-zz*9)
        sub=3 if x>0 else 2
        if kind=='urn':
            m.add(rbox(.46,.46,.10,.012,1,M=T3(x,-z,.05)@R3(.06,'Z')),Vector((.40,.38,.33)),'hard_matte',wear=.6)                                         # a stone foot under it
            Mu=T3(x,-z,.10)@R3(.4,'Z'); m.add(lathe(URN,20,wob,capt=False),tc*.95,'hard_matte',M=Mu); m.add(lathe([(.001,.69),(.10,.70),(.19,.705)],20,wob,capb=False,capt=False),Vector((.07,.05,.035)),'hard_matte',fix=False,wear=.3,M=Mu)
            plant(m,Mu,'mound',.30,.70,90,3); continue
        Ms=M@Matrix.Diagonal((s,s,s,1)); m.add(lathe(POT,16,wob,capt=False),tc,'hard_matte',M=Ms); m.add(lathe([(.001,.40),(.09,.407),(.176,.403)],16,wob,capb=False,capt=False),Vector((.07,.05,.035)),'hard_matte',fix=False,wear=.3,M=Ms)
        if kind!='empty': plant(m,M,kind,r,.40*s,60+k,sub)
        else: m.add(ico(.05,1,M=M@T3(.05,.02,.41*s)),Vector((.10,.08,.05)),'hard_matte',wear=0)                                                             # a clod left in it
    m.build(pw,dist=.3,aomin=.30,rays=20); return pack('pots',[m.obj]),[m.stats]

# ------------------------------------------------------------------ the lower lawn shelf: two parasols, two loungers, a table
def parasol(m,M,body,trim,under,tilt,sd):
    WD=lin('#4a3524'); J=1.86; Mt=M@T3(0,0,J)@R3(tilt,'Y')@T3(0,0,-J)                         # the canopy tips at the joint under the hub
    m.add(sweep([(0,0,.05),(0.004,0,1.0),(0.006,.002,J+.02)],.022,8),WD,M=M); m.add(lathe([(.27,0),(.275,.03),(.25,.065),(.07,.085),(.045,.16),(.03,.17)],14,lambda a,z:.01*math.sin(a*3)),Vector((.33,.33,.32)),M=M)
    m.add(sweep([(0.006,.002,J-.02),(0.008,.003,2.5)],.021,8),WD,M=Mt); m.add(lathe([(.03,2.58),(.045,2.60),(.02,2.63),(.035,2.66),(.004,2.70)],8,M=Mt@T3(.008,.003,0)),WD)
    def tier(R,zh,D,sag,vd,nt,ns,k0,ribs):
        for k in range(8):
            a0,a1=2*math.pi*k/8,2*math.pi*(k+1)/8; t0=Vector((math.cos(a0),math.sin(a0),0))*R*(1+.02*math.sin(k*2.3+k0)); t1=Vector((math.cos(a1),math.sin(a1),0))*R*(1+.02*math.sin((k+1)*2.3+k0)); sg_=sag*(1+.35*math.sin(k*1.7+k0+sd))
            def rim(t): return t0.lerp(t1,t)*(1-.03*math.sin(math.pi*t))
            def top(u,v): p=rim(u)*max(v,.04); z=zh-D*v**1.2-sg_*math.sin(math.pi*u)**1.2*v**1.5; return (p.x+.008,p.y+.003,z)
            fade=1.0-.07*((k*5+sd)%3)/2                                                     # each gore has faded a little differently
            V,F,UV=sheet(top,nt,ns); cc=[body*fade*(1.0-.16*math.sin(math.pi*uv[0])**2*uv[1])*(1-.10*sstep(.06,.0,min(uv[0],1-uv[0]))) for uv in UV]                 # dust lies in the hollows; the seams over the ribs are a shade darker
            m.add((V,[f[::-1] for f in F]),cc,fix=False,wear=.8,M=Mt)                                                                                      # (the sheet's own winding looks down: the cloth seen from above is the turned copy)
            if ribs: m.add(([Vector(v)-Vector((0,0,.012)) for v in V],F),under,fix=False,wear=0,M=Mt)                                           # the underside
            def val(u,v):
                p=rim(u); d=vd*(.62+.38*abs(math.sin(math.pi*3*u))**.8); out_=1+(.012*math.sin(6*math.pi*u+k)+.006)*v/R; zr=zh-D-sg_*math.sin(math.pi*u)**1.2; return (p.x*out_+.008,p.y*out_+.003,zr-d*v)
            V,F,UV=sheet(val,nt*2,3); m.add((V,[f[::-1] for f in F]),[body*fade if uv[1]<.5 else trim for uv in UV],fix=False,wear=.5,M=Mt); m.add((V,F),under*1.3,fix=False,wear=0,M=Mt)
            n=nt*2; edge=[Vector(val(i/n,1)) for i in range(n+1)]; TV=[];TF=[]
            for i in range(n): c=(edge[i]+edge[i+1])/2; TV+=[edge[i],edge[i+1],Vector((c.x*1.004,c.y*1.004,c.z-vd*.34))]; TF+=[(3*i,3*i+1,3*i+2),(3*i,3*i+2,3*i+1)]
            m.add((TV,TF),trim,fix=False,wear=.4,M=Mt)                                                                                                     # the fringe
            if ribs: m.add(sweep([(0.008,.003,zh-.05),Vector(top(0,.5))-Vector((0,0,.014)),Vector(top(0,1))-Vector((0,0,.014))],.008,4,cap=False),WD,M=Mt); m.add(lathe([(.013,0),(.013,.03),(.002,.04)],5,M=Mt@T3(*(Vector(top(0,1))+Vector((t0.x,t0.y,0)).normalized()*.012-Vector((0,0,.02))))),WD)   # rib and its tip
    tier(1.35,2.50,.40,.07,.16,5,5,0,True); tier(.46,2.61,.14,.02,.07,2,2,1,False)                                                                         # the main canopy; the vent cap over the hub
def lounger(m,M,sd,pad=None,towel=None):
    WH=lin('#e6e3d8'); rnd=random.Random(sd); jit=lambda:R3(rnd.uniform(-.008,.008),'X')@R3(rnd.uniform(-.006,.006),'Y')
    for sy in(-1,1):
        m.add(rbox(1.93,.032,.055,.008,1,M=M@T3(0,sy*.30,.30),cuts=(0,4)),WH)
        for sx in(-.80,.72): m.add(rbox(.045,.032,.30,.007,1,M=M@T3(sx,sy*.30,.15)@R3(rnd.uniform(-.01,.01),'Y')),WH)
    for sx in(-.80,.72): m.add(rbox(.03,.60,.035,.006,1,M=M@T3(sx,0,.20)),WH)
    x=-.93
    while x<.21: m.add(rbox(.074,.64,.017,.004,1,M=M@T3(x+.037,rnd.uniform(-.004,.004),.336+rnd.uniform(-.0012,.0012))@jit()),WH*rnd.uniform(.93,1.0)); x+=.092
    Mb=M@T3(.23,0,.338)@R3(math.radians(-31),'Y')
    for sy in(-1,1): m.add(rbox(.74,.028,.04,.007,1,M=Mb@T3(.37,sy*.27,.0)),WH)
    x=.03
    while x<.72: m.add(rbox(.074,.58,.016,.004,1,M=Mb@T3(x+.037,rnd.uniform(-.004,.004),.027)@jit()),WH*rnd.uniform(.93,1.0)); x+=.092
    m.add(sweep([(.62,.2,.31),(.70,.2,.52)],.011,5),WH,M=M); m.add(sweep([(.62,-.2,.31),(.70,-.2,.52)],.011,5),WH,M=M)
    if pad:                                                                                 # a mattress: three quilted lengths, the head one up the back
        for (x0,x1,Mp,zz) in((-.92,-.36,M,.352),(-.35,.20,M,.352),(.02,.74,Mb,.044)):
            L=x1-x0; m.add(rbox(L,.56,.055,.022,3,M=Mp@T3((x0+x1)/2,0,zz+.027),cuts=(0,3),warp=lambda p:(p.x,p.y,p.z-.006*math.sin(math.pi*(p.x/L+.5))**2*(1 if p.z>0 else 0))),pad,wear=.5)
    if towel:                                                                               # a towel thrown over it, hanging off one side, striped
        c1,c2=towel
        def tw(u,v):
            x=-.78+u*.95; y=-.33+v*.80; z=.372+(.03 if pad else 0)+.006*nz((u*4,v*5,sd),1); hang=max(0,y-.31)
            return (x+.02*nz((v*3,sd),1),y-hang*.35,z-hang*1.9-(.0 if y<.31 else .012))
        V,F,UV=sheet(tw,8,9); m.add((V,F),[(c1 if int(uv[0]*9)%2==0 else c2) for uv in UV],fix=False,wear=.3,M=M); m.add(([Vector(v)-Vector((0,0,.004)) for v in V],[f[::-1] for f in F]),c2*.8,fix=False,wear=0,M=M)
def shelf():
    m=Mod('shelf_set','+x is toward the lake; origin on the lawn between the two parasols','two parasols (orange tilted 5 degrees, white upright), two loungers, a table; about 6.5 x 4.5 m; 1 draw')
    OR=lin('#cc7a12'); CR=lin('#ece6d6'); UO=lin('#852711')*.8; UW=Vector((.50,.48,.42))
    parasol(m,T3(-1.8,.7,0)@R3(.5,'Z'),OR,CR,UO,math.radians(5),1); parasol(m,T3(1.8,-.7,0)@R3(1.9,'Z'),CR,OR,UW,math.radians(-1.2),4)          # on two of the land agent's worn spots: page (17.4, -9.0) and (21.0, -7.6) with the origin at (19.2, -8.3)
    lounger(m,T3(-.55,-.50,0)@R3(math.radians(172),'Z'),8,pad=lin('#e9e2cf'),towel=None); lounger(m,T3(1.0,.85,0)@R3(math.radians(196),'Z'),9,pad=None,towel=(lin('#2f5d8a'),lin('#e8e4d8')))
    m.add(rbox(.62,.36,.012,.004,1,M=T3(-1.0,-1.55,.014)@R3(.5,'Z')),lin('#c9472b'),wear=.3)                                                                 # a second towel left on the grass
    Mt=T3(.2,.2,0); m.add(lathe([(.21,0),(.215,.012),(.03,.03),(.022,.40),(.05,.43),(.27,.445),(.275,.462),(.268,.47)],16),lin('#e6e3d8'),M=Mt)        # the table
    m.add(rbox(.19,.13,.028,.004,1,M=Mt@T3(.06,-.05,.484)@R3(.5,'Z')),lin('#35506b'),wear=.2); m.add(lathe([(.03,0),(.034,.10),(.03,.105)],8,M=Mt@T3(-.11,.08,.47)),Vector((.75,.80,.78)),wear=.1)   # a book, a glass
    m.mats=['hard_matte']
    m.build(weather(chalk=.0,dust=.16,seed=7,green=.25,speck=.06,dustcol=Vector((.46,.42,.33))),dist=.45,aomin=.42,rays=20,sharp=50)
    # the soft shade it throws on the lawn, as a picture: sun at 75 degrees, a little sky shut out close under things; blue-grey, never black
    bvh=BVHTree.FromPolygons([tuple(v) for v in m.V],m.F); N=256; S=9.0; rnd=random.Random(3); a=np.zeros((N,N),np.float32); t=SUNB.orthogonal().normalized(); b=SUNB.cross(t)
    dirs=[(SUNB+(t*math.cos(k*2.4)+b*math.sin(k*2.4))*.02*math.sqrt((k+.5)/10)).normalized() for k in range(10)]; up=[Vector((math.cos(k*1.26)*.75,math.sin(k*1.26)*.75,.66)).normalized() for k in range(5)]
    for j in range(N):
        for i in range(N):
            p=Vector(((i+.5)/N*S-S/2,S/2-(j+.5)/N*S,.004)); sh=sum(1 for d in dirs if bvh.ray_cast(p,d,8.0)[0] is not None)/10
            if sh>0 or True: ao=sum(1 for d in up if bvh.ray_cast(p,d,.7)[0] is not None)/5
            a[j,i]=min(1.0,.86*sh+.30*ao*(1-sh))
    np.save(R2+'shelf_shade.npy',a); print('SHADE shelf mean %.4f max %.3f'%(a.mean(),a.max()))
    return pack('shelf_set',[m.obj]),[m.stats]

sc=reset(); res=json.load(open(R2+'build.json')) if os.path.exists(R2+'build.json') else {}
for g,f in(('fence',fence),('paths',paths),('pots',pots),('shelf',shelf)):
    if WHAT not in(g,'all'): continue
    sc=reset(); inf,st=f(); res[g]=dict(dpk=inf,modules=st); bpy.ops.wm.save_as_mainfile(filepath=R2+g+'.blend')
    for s in st: print('  ',s['name'],s['verts'],'verts',s['tris'],'tris',s['materials'])
json.dump(res,open(R2+'build.json','w'),indent=1)
