# Far layers, step 3 (Blender): the full-detail far world (land with gullies, a crown for every tree, houses), seen only from
# the court, and photographed into panorama strips by Cycles. Modes: preview (with air and water, to judge) | strips (the bake).
import bpy,sys,math,os,time; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from common import *
from mathutils import noise
A=sys.argv[sys.argv.index('--')+1:]; MODE=A[0]; FAR=os.path.dirname(os.path.abspath(__file__))+'/'
t0=time.time(); sc=reset(); col=sc.collection
Z=np.load(FAR+'height.npz'); P=np.load(FAR+'prep.npz'); H=Z['H']; lay=Z['lay']; ny,nx=H.shape; vis=P['vis']; forest=P['forest']; rock=P['rock']; clear=Z['clear']; houses=Z['houses']
LN=['near','mid','far']; objs={k:[] for k in LN}
# ---- land
m=M('land'); pos=m.n('ShaderNodeNewGeometry').outputs['Position']; f=m.attr('forest'); r=m.attr('rock'); c=m.attr('clear')
nb=m.noise(1/350,4,pos); nm=m.noise(1/55,5,pos); nf=m.noise(1/7,5,pos,.7)
grass=m.mix(m.ramp(nb,.35,.7),(.034,.062,.016,1),(.070,.090,.030,1)); grass=m.mix(m.ramp(nm,.3,.75),grass,(.050,.068,.024,1)); grass=m.mix(m.ramp(nf,.25,.8),grass,m.mix(.35,grass,(.03,.05,.015,1)))
ground=m.mix(m.ramp(f,.15,.6),grass,(.020,.034,.013,1))
strat=m.noise(1/38,6,m.mapping(pos,(1,1,10)),.65); rk=m.mix(m.ramp(strat,.3,.72),(.11,.105,.095,1),(.24,.23,.21,1)); rk=m.mix(m.ramp(nf,.3,.8),m.mix(.5,rk,(.10,.095,.085,1)),rk); rk=m.mix(m.ramp(nm,.55,.8),rk,(.30,.33,.20,1)) # grass on ledges
ground=m.mix(m.ramp(r,.25,.7),ground,rk)
cl=m.mix(m.ramp(nm,.3,.7),(.050,.075,.026,1),(.115,.115,.060,1)); ground=m.mix(m.ramp(c,.25,.8),ground,cl)
sep=m.n('ShaderNodeSeparateXYZ'); m.l(pos,sep.inputs[0]); ground=m.mix(m.ramp(sep.outputs['Z'],LAKE+.3,LAKE+1.6,(1,1,1,1),(0,0,0,1)),ground,m.mix(m.ramp(nf,.3,.7),(.14,.13,.11,1),(.07,.07,.06,1)))
m.l(ground,m.b.inputs['Base Color']); m.b.inputs['Roughness'].default_value=.9; m.b.inputs['Specular IOR Level'].default_value=.25; m.l(m.bump(nf,.6,1.2,m.bump(nm,.4,3.)),m.b.inputs['Normal'])
xs=X0+(np.arange(nx)+.5)*CELL; ys=Y0+(np.arange(ny)+.5)*CELL; XX,YY=np.meshgrid(xs,ys); V=np.stack([XX,YY,H+LAKE],2).reshape(-1,3)
idx=np.arange(ny*nx).reshape(ny,nx); q=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],2).reshape(-1,4)
fv=(vis[:-1,:-1]|vis[:-1,1:]|vis[1:,1:]|vis[1:,:-1]).ravel(); fh=np.maximum.reduce([H[:-1,:-1],H[:-1,1:],H[1:,1:],H[1:,:-1]]).ravel()>-1.5; fl=lay[:-1,:-1].ravel()
for L,name in enumerate(LN):
    Q=q[fv&fh&(fl==L)]; used,inv=np.unique(Q,return_inverse=True); Q2=inv.reshape(-1,4)
    o=mesh_np('land_'+name,V[used],Q2,m.m,attrs=dict(forest=forest.ravel()[used],rock=rock.ravel()[used],clear=clear.ravel()[used])); objs[name].append(o); print('land',name,len(used),'verts',len(Q2),'quads')
# ---- crowns: three lumpy broadleaf shapes and one conifer, one diameter wide; every tree is a copy placed by a small triangle
def crown(seed,aspect):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=.5); o=bpy.context.object
    for v in o.data.vertices:
        d=v.co.normalized(); rr=.5*(1+.30*noise.noise(d*2.1+Vector((seed*7,0,0)))+.13*noise.noise(d*5.3+Vector((0,seed*3,0)))); z=d.z*rr*aspect; z=z if z>-.12 else -.12+(z+.12)*.35; v.co=(d.x*rr,d.y*rr,z)
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o
def conifer():
    bpy.ops.mesh.primitive_cone_add(vertices=10,radius1=.5,radius2=.03,depth=2.0,location=(0,0,1.0)); o=bpy.context.object; o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o
def crownmat(name,ca,cb,cc):
    t=M(name); oi=t.n('ShaderNodeObjectInfo'); oc=t.n('ShaderNodeTexCoord').outputs['Object']; st=t.noise(1/650,4,oi.outputs['Location'])
    c=t.mix(t.ramp(oi.outputs['Random'],.1,.9),ca,cb); c=t.mix(t.ramp(st,.38,.68),c,cc); lf=t.noise(7,4,oc,.7); c=t.mix(t.ramp(lf,.3,.75),t.mix(.28,c,(.008,.016,.006,1)),c)
    sp=t.n('ShaderNodeSeparateXYZ'); t.l(oc,sp.inputs[0]);     mx=t.n('ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); mx.inputs[0].default_value=1; ii=[x for x in mx.inputs if x.type=='RGBA']; t.l(c,ii[0]); t.l(t.ramp(sp.outputs['Z'],-.25,.35,(.5,.5,.5,1),(1,1,1,1)),ii[1])
    t.l(next(x for x in mx.outputs if x.type=='RGBA'),t.b.inputs['Base Color']); t.b.inputs['Roughness'].default_value=.62; t.b.inputs['Specular IOR Level'].default_value=.3; t.l(t.bump(lf,.5,.06),t.b.inputs['Normal']); return t.m
broad=crownmat('broad',(.032,.058,.018,1),(.052,.080,.026,1),(.030,.050,.026,1)); dark=crownmat('conif',(.014,.034,.018,1),(.026,.050,.022,1),(.020,.040,.020,1))
kinds=[crown(1,.82),crown(2,.98),crown(3,.70),conifer()]
for i,k in enumerate(kinds): k.data.materials.append(dark if i==3 else broad); k.hide_viewport=False
ang=np.array([0,2.0944,4.18879])
for name in LN:
    T=P['t_'+name]
    for ki,src in enumerate(kinds):
        t=T[T[:,6]==ki]; n=len(t)
        if not n: continue
        R=.8774*t[:,3][:,None]; a=t[:,5][:,None]+ang[None,:]; vx=t[:,0][:,None]+R*np.cos(a); vy=t[:,1][:,None]+R*np.sin(a); vz=np.repeat(t[:,2][:,None],3,1)
        par=mesh_np('trees_%s_%d'%(name,ki),np.stack([vx,vy,vz],2).reshape(-1,3),np.arange(3*n).reshape(n,3),None,smooth=False)
        ch=bpy.data.objects.new('crown_%s_%d'%(name,ki),src.data); col.objects.link(ch); ch.parent=par; par.instance_type='FACES'; par.use_instance_faces_scale=True; par.instance_faces_scale=1.0; par.show_instancer_for_render=False; objs[name]+=[par,ch]
for k in kinds: k.hide_render=True
# ---- houses: walls, a low tiled roof, windows; set along the contour
gy,gx=np.gradient(H,CELL); rr=np.random.default_rng(9)
WALL=[(.74,.66,.50),(.70,.50,.27),(.70,.44,.34),(.80,.78,.71),(.76,.70,.45),(.62,.56,.46),(.78,.62,.42)]; ROOF=[(.42,.16,.075),(.36,.13,.07),(.48,.20,.10),(.30,.14,.09),(.40,.22,.14)]
HV={k:[] for k in LN}; HQ={k:[] for k in LN}; HC={k:[] for k in LN}
def quad(L,pts,c,Mx):
    b=sum(len(v) for v in HV[L]); HV[L].append((np.c_[np.array(pts),np.ones(4)]@Mx.T)[:,:3]); HQ[L].append([b,b+1,b+2,b+3]); HC[L].append(np.tile(c,(4,1)))
def house(L,x,y,z,rot,w,d,hgt,wall,roof,rise=None,win=True):
    Mx=np.array(Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,'Z')); a,b=w/2,d/2; rise=rise if rise is not None else b*.40
    for (x0,y0,x1,y1) in((-a,-b,a,-b),(a,-b,a,b),(a,b,-a,b),(-a,b,-a,-b)): quad(L,[(x0,y0,-7),(x1,y1,-7),(x1,y1,hgt),(x0,y0,hgt)],wall,Mx)
    ax,by=a+.3,b+.45; e=hgt-.15
    quad(L,[(-ax,-by,e),(ax,-by,e),(ax,0,hgt+rise),(-ax,0,hgt+rise)],roof,Mx); quad(L,[(ax,by,e),(-ax,by,e),(-ax,0,hgt+rise),(ax,0,hgt+rise)],np.array(roof)*.93,Mx)
    for s in(-1,1): quad(L,[(s*a,-s*b,hgt),(s*a,s*b,hgt),(s*a,0,hgt+rise*.96),(s*a,-s*b*.01,hgt+rise*.96)],wall,Mx)
    if not win: return
    sh=(.035,.04,.045) if rr.random()<.6 else ((.05,.11,.07) if rr.random()<.6 else (.16,.09,.05)); st=int(hgt/2.9)
    for s in range(st):
        z0=s*2.9+1.0
        for side,(L0,dep) in enumerate(((a,b),(b,a))):
            n=max(1,int(2*L0/2.7))
            for k in range(n):
                u=-L0+(k+.5)*2*L0/n
                for sg in(-1,1):
                    e_=dep+.04
                    pts=[(u-.45,sg*e_,z0),(u+.45,sg*e_,z0),(u+.45,sg*e_,z0+1.35),(u-.45,sg*e_,z0+1.35)] if side==0 else [(sg*e_,u-.45,z0),(sg*e_,u+.45,z0),(sg*e_,u+.45,z0+1.35),(sg*e_,u-.45,z0+1.35)]
                    quad(L,pts,sh,Mx)
for i,(x,y,h,rot,w,d,st,t1,t2) in enumerate(houses):
    j=int((y-Y0)/CELL); ii=int((x-X0)/CELL); L=LN[int(lay[j,ii])]; rot=math.atan2(gy[j,ii],gx[j,ii])+math.pi/2+rr.normal(0,.12)
    house(L,x,y,h+LAKE,rot,w,d,int(st)*2.9+.5,WALL[int(t1*len(WALL))%len(WALL)],np.array(ROOF[int(t2*len(ROOF))%len(ROOF)])*rr.uniform(.85,1.15))
for (cx,cy) in Z['churches']: # a church and its bell tower in the two larger villages
    d2=(houses[:,0]-cx)**2+(houses[:,1]-cy)**2; x,y,h=houses[np.argmin(d2),:3]; j=int((y-Y0)/CELL); ii=int((x-X0)/CELL); L=LN[int(lay[j,ii])]; rot=math.atan2(gy[j,ii],gx[j,ii])
    house(L,x,y,h+LAKE,rot,24,11,11,(.74,.70,.60),(.40,.16,.08),win=False); house(L,x+15*math.cos(rot)+7*math.sin(rot),y+15*math.sin(rot)-7*math.cos(rot),h+LAKE,rot,5,5,27,(.70,.66,.56),(.36,.14,.07),rise=4.5,win=False)
hm=M('house'); hm.l(hm.mix(hm.ramp(hm.noise(.35,4,hm.n('ShaderNodeNewGeometry').outputs['Position']),.3,.8),hm.mix(.22,hm.attr('col','Color'),(.25,.22,.18,1)),hm.attr('col','Color')),hm.b.inputs['Base Color']); hm.b.inputs['Roughness'].default_value=.85
for L in LN:
    if HV[L]: objs[L].append(mesh_np('houses_'+L,np.concatenate(HV[L]),np.array(HQ[L]),hm.m,smooth=False,attrs=dict(col=np.concatenate(HC[L])))); print('houses',L,len(HQ[L]),'quads')
# ---- water, light, camera
bpy.ops.mesh.primitive_plane_add(size=40000,location=(0,3000,LAKE)); lake=bpy.context.object; wm=M('water')
if MODE=='strips':
    ho=wm.n('ShaderNodeHoldout'); wm.l(ho.outputs[0],wm.o.inputs[0])
else:
    wm.b.inputs['Base Color'].default_value=(.012,.035,.04,1); wm.b.inputs['Roughness'].default_value=.06; wm.l(wm.bump(wm.noise(.6,3,wm.n('ShaderNodeNewGeometry').outputs['Position']),.12,.05),wm.b.inputs['Normal'])
lake.data.materials.append(wm.m); light(sc)
if MODE!='strips':
    for mat in(m.m,broad,dark,hm.m): haze(mat,HAZE_D,(.12,.27,.42,1),1.) # previews only; the strips get their air in pack_far.py, by distance
cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); col.objects.link(co); sc.camera=co; cd.type='PANO'; cd.panorama_type='EQUIRECTANGULAR'; co.location=EYE; cd.clip_start=50; cd.clip_end=40000
def pano(a0,a1,path,w,h,spp,alpha,l0=LAT[0],l1=LAT[1]):
    co.rotation_euler=(math.radians(90),0,-math.radians((a0+a1)/2)); cd.longitude_min=math.radians(-(a1-a0)/2); cd.longitude_max=math.radians((a1-a0)/2); cd.latitude_min=math.radians(l0); cd.latitude_max=math.radians(l1)
    cycles(sc,spp,w,h,alpha); t=time.time(); shot(sc,path); print('render sec',round(time.time()-t,1))
print('built sec',round(time.time()-t0,1))
if MODE=='preview':
    pano(-62,38,FAR+'preview_a.png',1500,264,int(A[1]) if len(A)>1 else 12,False); pano(38,138,FAR+'preview_b.png',1500,264,int(A[1]) if len(A)>1 else 12,False)
if MODE=='zoom': pano(float(A[1]),float(A[2]),FAR+'zoom_%s.png'%A[1],1500,int(1500*(8.)/(float(A[2])-float(A[1]))),16,False,-1.5,6.5)
if MODE=='strips':
    for k,(name,a0,a1) in enumerate(STRIPS):
        for L in LN:
            for o in objs[L]: o.hide_render=(L!=name) or o.name.startswith('crown_') and False
        for kk in kinds: kk.hide_render=True
        pano(a0,a1,FAR+'strip%d.png'%k,STRIP_PX[0],STRIP_PX[1],int(A[1]) if len(A)>1 else 24,True)
