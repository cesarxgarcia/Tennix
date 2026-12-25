# Builds the man-made things round the court as live assets: one mesh per module, shade and wear in the vertex colours, GLB out.
# Blender -b --factory-startup --python-exit-code 1 --python build.py -- fence|ground|dress|all      -> out/<group>.glb, .blend, .json
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
WHAT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'all'
BAY=3.0475; H=3.0; RP=.030; RC=.038; RR=.021; YM=-.036; ZR=H+.035                          # bay as the layout has it; line post, end post and rail radii; the mesh hangs on the court side of the posts (-y here)
GREEN=lin('#234332'); GALV=Vector((.44,.45,.45)); TILE=BAY/6
cosr=lambda a,r:(r*math.cos(a),r*math.sin(a))
def plate(w,t,rc,M):                                                                        # a base plate: square, corners rounded, top edge eased
    out=[]
    for q,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
        for k in range(4): a=math.pi/2*q+math.pi/2*k/3; out.append((sx*(w/2-rc)+rc*math.cos(a),sy*(w/2-rc)+rc*math.sin(a)))
    n=len(out); V=[Vector((x,y,0)) for x,y in out]+[Vector((x,y,t-.002)) for x,y in out]+[Vector((x*(1-.006/w),y*(1-.006/w),t)) for x,y in out]
    F=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[(n+i,n+(i+1)%n,2*n+(i+1)%n,2*n+i) for i in range(n)]+[tuple(range(2*n,3*n))]; return [M@v for v in V],F
def post(m,x,seed,r=RP,top='loop',h=H,y=0.0,ties=False):
    rnd=random.Random(seed); lx,ly=rnd.uniform(-.006,.006),rnd.uniform(-.007,.007); P=[(x+lx*z/h,y+ly*z/h,z) for z in(0,.03,.10,.22,.55,1.2,2.1,h)]   # never quite plumb
    m.add(sweep(P,r,10),GREEN); m.add(sweep([(x+(r+.003)*math.cos(a),y+(r+.003)*math.sin(a),.011) for a in np.linspace(0,2*math.pi,9)[:-1]],.0055,4,closed=True),GREEN)   # the weld at its foot
    w=.15 if r<.035 else .18; m.add(plate(w,.008,.022,T3(x,y,0)),GREEN)
    for sx in(-1,1):
        for sy in(-1,1): m.add(lathe([(.0115,.008),(.0115,.016),(.0058,.0165),(.0058,.026),(.004,.028)],6,M=T3(x+sx*(w/2-.026),y+sy*(w/2-.026),0)@R3(rnd.uniform(0,1),'Z')),GALV)   # nut on its stud
    tx,ty=x+lx,y+ly
    if ties:                                                                                # wire ties round post and mesh, none at the same height twice
        for z in(.40,1.18,1.96,2.72): zz=z+rnd.uniform(-.06,.06); tl=rnd.uniform(-.25,.25); m.add(sweep([(x+lx*zz/h+(r+.0035)*math.cos(a),y+ly*zz/h-.004+(r+.006)*math.sin(a),zz+tl*.03*math.cos(a)) for a in np.linspace(0,2*math.pi,7)[:-1]],.0026,3,closed=True),GALV)
    if top=='loop':                                                                         # a pressed cap with an eye the rail runs through
        m.add(lathe([(r+.0035,h-.045),(r+.004,h-.04),(r+.004,h+.002),(r*.62,h+.013)],10,capb=False,M=T3(tx,ty,0)),GALV); m.add(sweep([(tx-.03,ty,ZR),(tx+.03,ty,ZR)],RR+.0045,10),GALV)
    else: m.add(lathe([(r+.0035,h-.035),(r+.0045,h-.03),(r+.0045,h),(r*.86,h+.016),(r*.5,h+.028),(.002,h+.033)],10,capb=False,M=T3(tx,ty,0)),GALV)          # a domed cap
def band(m,x,y,z,r,ang):                                                                    # a steel strap round a post, its ears bolted together
    m.add(lathe([(r+.0032,z-.011),(r+.0042,z),(r+.0032,z+.011)],10,capb=False,capt=False,M=T3(x,y,0)),GALV,fix=False); c,s=math.cos(ang),math.sin(ang)
    m.add(rbox(.034,.007,.022,.0015,1,M=T3(x+c*(r+.017),y+s*(r+.017),z)@R3(ang,'Z')),GALV); m.add(lathe([(.006,0),(.006,.006)],6,M=T3(x+c*(r+.024),y+s*(r+.024),z)@R3(ang,'Z')@R3(math.pi/2,'X')@T3(0,0,.0035)),GALV)
def panel(m,x0,x1,z0,z1,seed,belly=.028,M=None,curl=True,sag=0.0,span=None):                                  # the woven wire: one sheet, a little bellied where balls have hit it, lifted and curled at the foot
    L=x1-x0; nx=max(2,round(L/.38)); ny=max(2,round((z1-z0)/.38))
    def fn(u,v):
        x=x0+u*L; lift=.022*max(0,nz((x,seed,0),1.4)+.2) if curl else 0; ztop=z1-(sag*math.sin(math.pi*(x-span[0])/(span[1]-span[0])) if sag else 0); z=z0+lift+v*(ztop-z0-lift); zz=(z-z0)/max(z1-z0,1e-6)
        y=YM+belly*math.sin(math.pi*u)**.8*math.sin(math.pi*min(1,zz*1.03))**.7*(.45+.55*abs(nz((x*.5,z*.5,seed),1)))+.006*nz((x,z,seed+3),2.2)
        if curl: y+=.035*nz((x,seed+9,1),.9)*max(0,1-zz/.10)**2
        return (x,y,z)
    V,F,UV=sheet(fn,nx,ny); uv=[(v.x/TILE,v.z/TILE) for v in V]; col=[]
    for v in V:
        t=.80+.20*sstep(-.1,.5,fbm(v,1.1,seed)); c=Vector((t,t,t)); k=math.exp(-max(v.z-z0,0)/.20)*sstep(-.5,.3,fbm(v,3.,seed+5))*(.75 if curl else .25); col.append(mix(c,Vector((.86,.50,.30)),min(.8,k)))   # sun-chalked high up, rust and splashed earth low down
    m.add((V,F),col,'hard_weave',uv=uv,fix=False,wear=0,M=M)
def wire(m,x0,x1,z,sag,seed,r=.0021): m.add(sweep([(x0+(x1-x0)*u,YM+.004,z-sag*math.sin(math.pi*u)+.003*nz((u*3,seed,z),1)) for u in np.linspace(0,1,7)],r,4,cap=False),GALV)
def rail(m,x0,x1,seed,joint=None,sag=.04):                                                  # the top line: it hangs a little between posts, never a ruler line
    zr=lambda u:ZR-sag*math.sin(math.pi*u)**1.15+.0025*nz((u*2,seed,0),1)*math.sin(math.pi*u)
    m.add(sweep([(x0+(x1-x0)*u,0,zr(u)) for u in np.linspace(0,1,9)],RR,8,cap=False),GREEN)
    if joint is not None: xj=x0+(x1-x0)*joint; m.add(sweep([(xj+d,0,zr(joint+d/(x1-x0))) for d in(-.075,-.07,.07,.075)],lambda t:RR+(.0035 if .01<t<.99 else 0),8,cap=False),GREEN)   # a sleeve where two lengths of rail meet
FW=weather(chalk=.30,dust=.18,rust=.42,rusth=.10,speck=.08,seed=2.0)
def fence():
    out=[]
    for name,seed,joint,sg in(('fence_bay',1,None,.036),('fence_bay_b',5,.34,.052)):
        m=Mod(name,'the court is on -z of the page (the mesh hangs on that face of the posts); the run goes along x','3.0475 x 0.15 m, 3.07 m high at the posts, the top line hangs 36 mm (bay) or 52 mm (bay_b) at mid-bay; origin mid-bay on the ground; carries ONE post, at x = -1.524: close a run with fence_post or fence_corner')
        post(m,-BAY/2,seed,ties=True); rail(m,-BAY/2,BAY/2,seed,joint,sg); panel(m,-BAY/2,BAY/2,.04,H+.012,seed,belly=.02+.012*seed%2,sag=sg,span=(-BAY/2,BAY/2)); wire(m,-BAY/2,BAY/2,.05,.012,seed); wire(m,-BAY/2,BAY/2,1.52,.007,seed+1)
        m.build(FW,ao_skip=('hard_weave',)); out.append(m)
    m=Mod('fence_span','as fence_bay','as fence_bay but with NO post: for the bay that starts at a corner post or at a gate post (the top line hangs 44 mm)')
    rail(m,-BAY/2,BAY/2,3,None,.044); panel(m,-BAY/2,BAY/2,.04,H+.012,3,belly=.026,sag=.044,span=(-BAY/2,BAY/2)); wire(m,-BAY/2,BAY/2,.05,.012,3); wire(m,-BAY/2,BAY/2,1.52,.007,4); m.build(FW,ao_skip=('hard_weave',)); out.append(m)
    m=Mod('fence_post','as fence_bay','a line post alone, origin at its foot'); post(m,0,9,ties=True); m.build(FW); out.append(m)
    # corner: a stouter, taller post; the rails of both runs end in cups on it; a tension bar and bands hold each mesh; a truss rod braces each run
    m=Mod('fence_corner','runs leave along +x and along -z of the page; the court lies between them','origin at the post foot; rods reach 3.0 m along each run')
    post(m,0,3,RC,'dome',H+.09)
    for ang,ym in((0,1),(math.pi/2,-1)):
        M=R3(ang,'Z'); c=lambda p:M@Vector(p)
        m.add(sweep([c((RC-.004,0,ZR)),c((RC+.055,0,ZR))],RR+.005,8),GALV); band(m,0,0,ZR,RC,ang+.5)
        m.add(rbox(.005,.02,H-.08,.0015,1,M=M@T3(RC+.024,ym*.036*(1 if ang==0 else -1),H/2+.01)),GALV)
        for z in(.25,.85,1.5,2.15,2.75): band(m,0,0,z,RC,ang)
        m.add(sweep([c((RC+.02,0,H-.14)),c((.9,0,H-.14-.87*.9)),c((1.3,0,H-.14-.87*1.3)),c((1.42,0,H-.14-.87*1.42)),c((1.7,0,H-.14-.87*1.7)),c((BAY-RP-.02,0,.16))],lambda t:.0045+(.006 if .44<t<.62 else 0),5),GALV)   # truss rod with its turnbuckle
    m.build(FW); out.append(m)
    # gate bay as the layout has it: the bay's first post is the hinge post, a 1.2 m clear opening, a second stout post, mesh for the rest;
    # a leaf of bent tube hung on two hinges, standing a little open OUTWARD (away from the court), a transom and mesh above it
    for gname,mir in(('fence_gate',False),('fence_gate_l',True)):
     m=Mod(gname,('MIRRORED for the left fence: the opening is at the +x end, no post at -x (put fence_post there, and fence_span after it); ' if mir else '')+'as fence_bay; the opening is at the -x end; the leaf swings away from the court (+y here, -z... of the page when unturned) and stands 12 degrees open','3.0475 x 0.40 m; clear opening 1.2 m wide and 2.1 m high from x = -1.486 to -0.286; carries the hinge post at x = -1.524 in place of the line post. Right fence (page x = +9.145): turn like a bay. Left fence: mirror it along its run (scale x = -1) so the opening lies at the low-z end')
     xa=-BAY/2; xb=xa+1.2+2*RC; post(m,xa,11,RC,'dome',H+.09); post(m,xb,12,RC,'dome',H+.09)
     rail(m,xb+RC,BAY/2,8,None,.03); m.add(sweep([(xa,0,ZR),(xb,0,ZR)],RR,8,cap=False),GREEN); m.add(sweep([(xa,0,2.14),(xb,0,2.14)],RR,8,cap=False),GREEN)
     for xx,sx in((xa,-1),(xb,1)): band(m,xx,0,ZR,RC,0 if sx<0 else math.pi); band(m,xx,0,2.14,RC,0 if sx<0 else math.pi)
     m.add(sweep([(xb+RC-.004,0,ZR),(xb+RC+.05,0,ZR)],RR+.005,8),GALV)
     panel(m,xb,BAY/2,.04,H+.012,22,belly=.012,sag=.03,span=(xb,BAY/2)); panel(m,xa,xb,2.16,H+.012,23,belly=.004,curl=False); wire(m,xb,BAY/2,.05,.006,4)
     W=(xb-xa)-2*RC-.065; hx=xa+RC+.03; Mg=T3(hx,.03,0)@R3(math.radians(12),'Z'); loop=rounded([(W/2,0,.07),(W,0,.07),(W,0,2.07),(0,0,2.07),(0,0,.07),(W/2,0,.07)],.10,7)
     m.add(sweep(loop,.019,8,closed=True),GREEN,M=Mg); m.add(sweep([(.019,0,1.07),(W-.019,0,1.07)],.016,6,cap=False),GREEN,M=Mg)
     Ml=Mg@T3(0,-YM-.022,0); panel(m,.02,W-.02,.09,2.05,24,belly=.008,M=Ml,curl=False)
     for z in(.42,1.72): m.add(sweep([(-.03,0,z),(.0,0,z)],.012,6),GALV,M=Mg); m.add(lathe([(.011,z-.035),(.011,z+.035)],8,M=Mg@T3(-.03,0,0)),GALV); band(m,xa,0,z,RC,.3)   # hinges
     m.add(rbox(.07,.012,.03,.003,1,M=Mg@T3(W+.03,0,1.07)),GALV); m.add(rbox(.012,.05,.012,.003,1,M=Mg@T3(W+.055,0,1.07)),GALV)                                              # the fork latch
     m.add(rbox(.012,.012,.42,.003,1,M=Mg@T3(W-.05,.024,.30)),GALV)                                                                                                       # drop bolt
     if mir:
      for v in m.V: v.x=-v.x
      m.F=[f[::-1] for f in m.F]
     m.build(FW,ao_skip=('hard_weave',)); out.append(m)
    return out

# ------------------------------------------------------------------ ground: the walkers' path, the far strip, the low wall, steps, a stone bench
def ground():
    out=[]; PW=2.1; EW=.115; hs=np.load(TX+'stone_h.npy')
    m=Mod('path_4m','runs along x; no front','4.0 x 2.1 m (setts 0.115 m each side), top of the gravel 6 to 13 mm above y = 0, setts 28 mm; repeats along x')
    prof=[(-PW/2,-.05),(-PW/2+.004,.018),(-PW/2+.02,.028),(-PW/2+EW-.016,.028),(-PW/2+EW,.004),(-.72,.006),(-.36,.011),(0,.013)]; prof=prof+[(-y,z) for y,z in prof[-2::-1]]
    def fn(u,v):
        i=v*(len(prof)-1); y,z=prof[int(round(i))]; g=1 if abs(y)<PW/2-EW else 0; return (-2+4*u,y,z+g*(.0025*math.sin(2*math.pi*(2*u+y*.3))+.002*math.sin(2*math.pi*(3*u)+y*4)))
    V,F,UV=sheet(fn,4,len(prof)-1); m.add((V,F),Vector((1,1,1)),'hard_path',uv=[((v.x+2)/4,(v.y+PW/2)/PW) for v in V],fix=False,wear=0); m.build(None,aomin=1.0,ground=False); out.append(m)
    # far strip: 0.65 m of the same gravel against the fence, then a flush stone coping at the terrace edge
    m=Mod('strip_far_4m','the fence is on -y of this module (+z of the page); the edge of the terrace on the other side','4.0 x 1.095 m: gravel 0.65 m, coping slabs 0.445 m, flush (top 20 mm above y = 0); repeats along x')
    V,F,UV=sheet(lambda u,v:(-2+4*u,v*.66,.008+.004*math.sin(2*math.pi*2*u)*v),12,3); m.add((V,F),Vector((1,1,1)),'hard_path',uv=[((v.x+2)/4,.5-.30*(v.y/.66)) for v in V],fix=False,wear=0)
    rnd=random.Random(4); x=-2.0
    for ln in(.84,.72,.90,.74,.80):
        c=Vector((1,1,1))*rnd.uniform(.86,1.0); r=m.add(rbox(ln-.007,.445,.07,.010,2,M=T3(x+ln/2,.65+.2225,-.015+rnd.uniform(-.0015,.0015))@R3(rnd.uniform(-.004,.004),'X'),cuts=(0,3)),c,'hard_stone',wear=.7); x+=ln
        for i in r: v=m.V[i]; m.UV[i]=capuv(v.x+2+v.z*.5,.06+.88*(v.y-.65)/.445+v.z*.8)
    m.build(weather(chalk=0,dust=.25,seed=6,green=.0),aomin=.75,ground=False); out.append(m)
    # low wall: rubble laid in rough courses, a coping of sawn slabs that overhang and do not quite line up
    def face(m,x0,x1,y,sgn,uo,zt=.55):
        n=max(2,round((x1-x0)/.125))
        def fn(u,v):
            x=x0+u*(x1-x0); z=v*zt; return (x,y+sgn*(-.02*v+.004*nz((x*1.7,z*3,uo),1)),z)   # a slight batter and wander; the stones themselves are in the shared atlas
        V,F,UV=sheet(fn,n,5); F=F if sgn<0 else [f[::-1] for f in F]; m.add((V,F),Vector((1,1,1)),'hard_stone',uv=[((v.x+1.5+uo*8)/8,v.z/4) for v in V],fix=False)
    def coping(m,x0,lens,yc,w,z,seed):
        rnd=random.Random(seed); x=x0
        for ln in lens:
            c=Vector((1,1,1))*rnd.uniform(.84,1.0); r=m.add(rbox(ln-.008,w,.055,.013,2,M=T3(x+ln/2,yc+rnd.uniform(-.006,.006),z+rnd.uniform(-.006,.006))@R3(rnd.uniform(-.006,.006),'X')@R3(rnd.uniform(-.004,.004),'Y'),cuts=(0,3)),c,'hard_stone'); x+=ln
            for i in r: v=m.V[i]; m.UV[i]=capuv(v.x+1.5+v.z*.7+seed*1.3,.06+.88*(v.y-yc+w/2)/w+(v.z-z)*.9)
    SW=weather(chalk=0,dust=.30,seed=8,green=.5,dustcol=Vector((.55,.50,.42)))
    m=Mod('wall_3m','faces both ways; runs along x','3.0 x 0.47 m, 0.61 m high (wall 0.42 m thick, six coping stones 0.40 to 0.58 m long, 55 mm thick, overhang 25 mm); repeats along x; origin mid-length on the ground')
    face(m,-1.5,1.5,-.21,-1,0); face(m,-1.5,1.5,.21,1,.47)
    for sx in(-1,1): V,F,UV=sheet(lambda u,v:(sx*1.5,-.21+.42*u,v*.55),2,2); m.add((V,F),Vector((.8,.8,.8)),'hard_stone',uv=[((v.y+5.3)/8,v.z/4) for v in V],fix=True)
    coping(m,-1.5,(.52,.44,.58,.40,.56,.50),0,.47,.578,1); m.build(SW,dist=.3,aomin=.45); out.append(m)
    # steps: five treads of sawn stone worn hollow where feet fall, risers and cheeks of the same walling
    m=Mod('steps_5','you climb toward -z of the page (here +y); the foot of the flight is at the origin','1.6 m wide, 1.63 m long, rises 0.75 m in five steps of 0.15 x 0.32')
    for i in range(5):
        y0=i*.32; zt=(i+1)*.15; rnd=random.Random(30+i); dip=lambda p,i=i:(p.x,p.y,p.z-(.006*math.exp(-(p.x/.38)**2)*(1 if p.z>0 else .2))+.0015*nz((p.x*3,i,0),1))
        r=m.add(rbox(1.6,.36,.06,.014,2,M=T3(0,y0+.15,zt-.03+rnd.uniform(-.0015,.0015))@R3(rnd.uniform(-.004,.004),'Y'),cuts=(0,8),warp=dip),Vector((1,1,1))*rnd.uniform(.86,1.0),'hard_stone')
        for j in r: v=m.V[j]; m.UV[j]=capuv(v.x+.8+i*1.37+v.z*.6,.06+.88*(v.y-y0+.03)/.36+(v.z-zt)*.8)
        V,F,UV=sheet(lambda u,v:(-.78+1.56*u,y0+.002,v*(zt-.058) if i==0 else zt-.15-.02+v*(.15-.038)),6,1); m.add((V,F),Vector((.9,.9,.9)),'hard_stone',uv=[((v.x+.8+i*.9)/8,v.z/4) for v in V],fix=False)
        for sx in(-1,1): V,F,UV=sheet(lambda u,v:(sx*.78,y0+.32*u,v*(zt-.058)),1,max(1,i+1)); m.add((V,F),Vector((.9,.9,.9)),'hard_stone',uv=[((v.y+2.6)/8,v.z/4) for v in V],fix=True)
    V,F,UV=sheet(lambda u,v:(-.78+1.56*u,1.6,v*.69),4,2); m.add((V,F),Vector((.9,.9,.9)),'hard_stone',uv=[((v.x+6.2)/8,v.z/4) for v in V],fix=True)
    m.build(weather(chalk=0,dust=.34,seed=3,green=.35,dustcol=Vector((.55,.50,.42))),dist=.3,aomin=.45); out.append(m)
    # stone bench: a thick slab on two blocks
    m=Mod('bench_stone','long side faces +-z of the page','1.8 x 0.5 m, seat 0.45 m high; origin mid-seat on the ground')
    sag=lambda p:(p.x,p.y,p.z-.004*math.exp(-(p.x/.5)**2)+.002*nz((p.x*2,p.y*2,1),1))
    r=list(m.add(rbox(1.8,.5,.09,.016,2,M=T3(0,0,.405),cuts=(0,8),warp=sag),Vector((1,1,1)),'hard_stone'))
    for sx in(-1,1): r+=list(m.add(rbox(.17,.42,.36,.02,2,M=T3(sx*.62,0,.18)@R3(sx*.01,'Z')),Vector((.9,.9,.9)),'hard_stone'))
    for j in r: v=m.V[j]; m.UV[j]=capuv(v.x+3.1+v.z*.5,.06+.88*(v.y+.25)/.5+v.z*.1)
    m.build(weather(chalk=0,dust=.28,seed=5,green=.5,dustcol=Vector((.55,.50,.42))),dist=.3,aomin=.42); out.append(m); return out
# ------------------------------------------------------------------ dressing: a potted clipped shrub, a slatted lounger, a fringed umbrella
def dress():
    out=[]
    m=Mod('pot','round: no front','0.42 m across, pot 0.45 m high, the clipped ball (a stand-in for the plant specialist) to 0.93 m; origin at the foot')
    TC=lin('#a6562f'); wob=lambda a,z:.012*math.sin(a*2+z*4)+.006*math.sin(a*5+1)+.004*math.sin(a*3-z*9)
    prof=[(.122,0),(.134,.012),(.140,.03),(.150,.10),(.166,.20),(.180,.285),(.187,.295),(.187,.315),(.181,.325),(.193,.395),(.203,.402),(.211,.418),(.210,.438),(.201,.450),(.187,.449),(.180,.435),(.176,.405)]
    m.add(lathe(prof,18,wob,capt=False),TC,'hard_matte'); m.add(lathe([(.001,.40),(.09,.407),(.176,.403)],18,wob,capb=False,capt=False),Vector((.07,.05,.035)),'hard_matte',fix=False,wear=.3)
    V,F=ico(.25,3,M=T3(.006,-.004,.66),warp=lambda p:(p.x*(1+.07*nz(p,5,1)),p.y*(1+.07*nz(p,5,2)),p.z*.94*(1+.06*nz(p,5,3)))); g1=lin('#2c4a1e'); g2=lin('#4b6b28')
    m.add((V,F),[mix(g1,g2,sstep(-.4,.5,nz(v,7,4))+.25*max(0,(v.z-.66)/.25)) for v in V],'hard_matte',wear=0)
    def pw(p,n,c,a):                                                                        # terracotta: lime bloom in bands and patches, damp and green low down, dark where water runs from the rim
        if p.z<.46 and c.x>.2:
            k=sstep(-.1,.6,fbm(p,6,1))*.5+.25*sstep(.3,.36,p.z)*sstep(.42,.37,p.z); c=mix(c,Vector((.62,.55,.47)),min(.7,k)); c=mix(c,Vector((.16,.17,.07)),.7*math.exp(-p.z/.07)*sstep(-.4,.4,fbm(p,9,2))); c*= .86+.22*nz(p,14,3)
        return c
    m.build(pw,dist=.3,aomin=.32); out.append(m)
    # lounger: painted slats on a frame, the back raised; nothing lines up exactly and the paint has yellowed and chipped
    m=Mod('lounger','the head is at +x','1.95 x 0.64 m, seat 0.34 m, raised back to 0.74 m; origin mid-frame on the ground')
    WH=lin('#e6e3d8'); rnd=random.Random(8); jit=lambda:R3(rnd.uniform(-.008,.008),'X')@R3(rnd.uniform(-.006,.006),'Y')
    for sy in(-1,1):
        m.add(rbox(1.93,.032,.055,.008,2,M=T3(0,sy*.30,.30),cuts=(0,6)),WH)
        for sx in(-.80,.72): m.add(rbox(.045,.032,.30,.007,1,M=T3(sx,sy*.30,.15)@R3(rnd.uniform(-.01,.01),'Y')),WH)
    for sx in(-.80,.72): m.add(rbox(.03,.60,.035,.006,1,M=T3(sx,0,.20)),WH)
    x=-.93
    while x<.21: m.add(rbox(.074,.64,.017,.005,1,M=T3(x+.037,rnd.uniform(-.004,.004),.336+rnd.uniform(-.0012,.0012))@jit(),cuts=(1,3)),WH*rnd.uniform(.93,1.0)); x+=.092
    Mb=T3(.23,0,.338)@R3(math.radians(-31),'Y')
    for sy in(-1,1): m.add(rbox(.74,.028,.04,.007,1,M=Mb@T3(.37,sy*.27,.0)),WH)
    x=.03
    while x<.72: m.add(rbox(.074,.58,.016,.005,1,M=Mb@T3(x+.037,rnd.uniform(-.004,.004),.027)@jit(),cuts=(1,3)),WH*rnd.uniform(.93,1.0)); x+=.092
    m.add(rbox(.025,.5,.025,.005,1,M=T3(.62,0,.31)),WH); m.add(sweep([(.62,.2,.31),(.70,.2,.52)],.011,5),WH); m.add(sweep([(.62,-.2,.31),(.70,-.2,.52)],.011,5),WH)
    m.build(weather(chalk=.0,dust=.22,seed=4,green=.5,speck=.16,dustcol=Vector((.50,.46,.36))),dist=.12,aomin=.42); out.append(m)
    # umbrella: eight cloth panels that sag between the ribs, a small upper tier, a scalloped valance with a pale trim and tassels; a wooden pole in a weighted foot
    for name,body,trim in(('parasol_orange',lin('#cc7a12'),lin('#efe9da')),('parasol_white',lin('#ece6d6'),lin('#cc7a12'))):
        m=Mod(name,'round: no front','2.7 m across, 2.62 m high; pole at the origin'); WD=lin('#4a3524'); rnd=random.Random(2)
        m.add(sweep([(0,0,.05),(0.004,0,1.2),(0.008,.003,2.5)],.022,8),WD,'hard_cloth'); m.add(lathe([(.27,0),(.275,.03),(.25,.065),(.07,.085),(.045,.16),(.03,.17)],16,lambda a,z:.01*math.sin(a*3)),Vector((.33,.33,.32)),'hard_cloth')
        m.add(lathe([(.03,2.58),(.045,2.60),(.02,2.63),(.035,2.66),(.004,2.70)],8,M=T3(.008,.003,0)),WD,'hard_cloth')
        def tier(R,zh,D,sag,vd,nt,ns,k0):
            for k in range(8):
                a0,a1=2*math.pi*k/8,2*math.pi*(k+1)/8; t0=Vector((math.cos(a0),math.sin(a0),0))*R*(1+.02*math.sin(k*2.3+k0)); t1=Vector((math.cos(a1),math.sin(a1),0))*R*(1+.02*math.sin((k+1)*2.3+k0))
                def rim(t): p=t0.lerp(t1,t)*(1-.03*math.sin(math.pi*t)); return p
                def top(u,v): p=rim(u)*max(v,.04); z=zh-D*v**1.2-sag*(1+.3*math.sin(k*1.7+k0))*math.sin(math.pi*u)**1.2*v**1.5; return (p.x+.008,p.y+.003,z)
                V,F,UV=sheet(top,nt,ns); m.add((V,F),[body*(1.0+.10*math.sin(math.pi*uv[0])*uv[1]) for uv in UV],'hard_cloth',fix=False,wear=.8)          # the sun has bleached the ridges less than the hollows hold dust
                def val(u,v):
                    p=rim(u); d=vd*(.62+.38*abs(math.sin(math.pi*3*u))**.8); out_=1+(.012*math.sin(6*math.pi*u+k)+.006)*v/R; zr=zh-D-sag*(1+.3*math.sin(k*1.7+k0))*math.sin(math.pi*u)**1.2; return (p.x*out_+.008,p.y*out_+.003,zr-d*v)
                V,F,UV=sheet(val,nt*2,3); m.add((V,F),[body if uv[1]<.5 else trim for uv in UV],'hard_cloth',fix=False,wear=.5)
                n=nt*2; edge=[Vector(val(i/n,1)) for i in range(n+1)]; TV=[];TF=[]
                for i in range(n): c=(edge[i]+edge[i+1])/2; TV+=[edge[i],edge[i+1],Vector((c.x*1.004,c.y*1.004,c.z-vd*.28))]; TF.append((3*i,3*i+1,3*i+2))
                m.add((TV,TF),trim,'hard_cloth',fix=False,wear=.4)                                                                                           # tassels
                if R>1: m.add(sweep([(0.008,.003,zh-.05),Vector(top(0,.5))-Vector((0,0,.012)),Vector(top(0,1))-Vector((0,0,.012))],.008,4,cap=False),WD,'hard_cloth'); m.add(sweep([(0.008,.003,zh-.62),Vector(top(0,.55))-Vector((0,0,.02))],.007,4,cap=False),WD,'hard_cloth')
        tier(1.35,2.50,.40,.05,.15,4,4,0); tier(.46,2.60,.14,.02,.07,2,2,1)
        m.build(weather(chalk=.0,dust=.2,seed=7,dustcol=Vector((.45,.40,.32))),dist=.5,aomin=.5,sharp=50); out.append(m)
    return out
sc=reset(); res={}
for g,f,fmt in(('fence',fence,'AUTO'),('ground',ground,'WEBP'),('dress',dress,'AUTO')):
    if WHAT not in(g,'all'): continue
    if WHAT=='all': sc=reset()
    mods=f(); n=export([m.obj for m in mods],g,fmt); res[g]=dict(glb_bytes=n,modules=[m.stats for m in mods],dpk=pack_dpk([m.obj for m in mods])); json.dump(res[g],open(OUT+g+'.json','w'),indent=1)
    print('GROUP',g,'glb',n,'tris',sum(m.stats['tris'] for m in mods)); [print('  ',m.stats['name'],m.stats['verts'],'verts',m.stats['tris'],'tris',m.stats['materials'],m.stats['size_xyz_page']) for m in mods]
