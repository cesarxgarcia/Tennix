# Near land (Blender): the court terrace and what holds it up, built from dream/layout/layout.json.
#   ground   the painted top-down ground: terrace top (court rectangle left open), lower terrace, the bank to the shore, the meadow above the wall
#   stone    dry-stone walls (land side 2.4-3 m with capstones; the terrace's 6 m retaining walls), flush coping on the lake edges, the villa
#   green    the clipped green bank above the land-side wall and down the spur to the lake
#   lake     the water surface
# Blender (x, y, z) = page (x, -z, y). Origin = court centre. Front = +y here (the page's -z, toward the lake).
# modes: build (near.blend, near.glb, lake.glb, the .dpk files in land/out) | asset (stills of the pieces alone) | frames (the loop's cameras)
import bpy,bmesh,sys,math,os,json; HERE=os.path.dirname(os.path.abspath(__file__)); LAND=os.path.dirname(HERE); sys.path.insert(0,LAND); from common import *; from mathutils import Matrix
ND=LAND+'/near'; MODE=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'build'
LY=json.load(open(LAND+'/../layout/layout.json')); E={e['id']:e for e in LY['elements']}; sc=reset()
def B(x,z,y=0.): return (float(x),float(-z),float(y))
def vnoise(p,wl,seed): # cheap smooth value noise on points (n,2)
    r=np.random.default_rng(seed); g=r.normal(0,1,(64,64)); q=np.asarray(p,float)/wl; i=np.floor(q).astype(int); f=q-i; f=f*f*(3-2*f); a=g[i[:,0]%64,i[:,1]%64]; b=g[(i[:,0]+1)%64,i[:,1]%64]; c=g[i[:,0]%64,(i[:,1]+1)%64]; d=g[(i[:,0]+1)%64,(i[:,1]+1)%64]
    return (a*(1-f[:,0])+b*f[:,0])*(1-f[:,1])+(c*(1-f[:,0])+d*f[:,0])*f[:,1]
# ---------- materials (Principled, as dream/page/tools/export.py reads them; 'dream' says how the page draws each)
IMG={}
def image(path,data=False): # packed into the scene: the page's export copies and rescales the picture, and in Blender 5.2.6 only a packed picture survives a copy
    if path not in IMG:
        im=bpy.data.images.load(path); _=im.pixels[0]; im.pack()
        if data: im.colorspace_settings.name='Non-Color'
        IMG[path]=im
    return IMG[path]
def tex(m,path,ext='REPEAT',data=False): t=m.n('ShaderNodeTexImage'); t.image=image(path,data); t.extension=ext; return t
def mat_tex(name,colp,norp=None,ext='REPEAT',rough=.92,nstr=1.,kind='baked'):
    m=M(name); [m.t.nodes.remove(x) for x in list(m.t.nodes) if x.type=='BSDF_PRINCIPLED']; bs=m.n('ShaderNodeBsdfPrincipled'); m.l(bs.outputs[0],m.o.inputs[0]); t=tex(m,colp,ext); bs.inputs['Roughness'].default_value=rough
    vc=m.n('ShaderNodeVertexColor'); vc.layer_name='Col'; mx=m.n('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1.; m.l(t.outputs[0],mx.inputs[6]); m.l(vc.outputs[0],mx.inputs[7]); m.l(mx.outputs[2],bs.inputs['Base Color'])
    if norp: tn=tex(m,norp,ext,True); nm=m.n('ShaderNodeNormalMap'); nm.inputs[0].default_value=nstr; m.l(tn.outputs[0],nm.inputs[1]); m.l(nm.outputs[0],bs.inputs['Normal'])
    m.m['dream']=kind; m.m['dream_gain']=2.; return m.m
GTOP=mat_tex('ground_live',LAND+'/ground/ground_color.png',None,'EXTEND',.95,1.,'std')     # terrace top and paths: lit live, takes the players' and walkers' shade
GROUND=mat_tex('ground',LAND+'/ground/ground_color.png',None,'EXTEND',.95,1.,'baked')      # everything else on the ground: light baked
STONE=mat_tex('stone',LAND+'/wall/wall_atlas_color.png',LAND+'/wall/wall_atlas_normal.png','REPEAT',.9)
GREEN=mat_tex('green',LAND+'/wall/green_color.png',LAND+'/wall/green_normal.png','REPEAT',.75,1.4)
def guv(v): v=np.asarray(v,float); return np.stack([(v[:,0]+42)/84,(v[:,1]+42)/84],1)
UP=(0.,0.,1.)
class Soup:
    # quads collected, then one object. out: the way the face must look (round 1 shipped faces looking down: the page draws one side)
    def __init__(s): s.v=[]; s.f=[]; s.uv=[]; s.c=[]
    def quad(s,P,UV,C=(1,1,1),out=None):
        P=[tuple(float(x) for x in p) for p in P]; UV=[tuple(float(x) for x in u) for u in UV]; C=[tuple(C)]*4 if np.ndim(C)==1 else [tuple(c) for c in C]
        if out is not None:
            a=np.array(P); nrm=np.cross(a[1]-a[0],a[2]-a[0])+np.cross(a[2]-a[0],a[3]-a[0])
            if float(np.dot(nrm,np.array(out,float)))<0: P=P[::-1]; UV=UV[::-1]; C=C[::-1]
        n=len(s.v); s.v+=P; s.uv+=UV; s.c+=C; s.f.append((n,n+1,n+2,n+3))
    def obj(s,name,mat,smooth=False):
        o=mesh_np(name,np.array(s.v),np.array(s.f),mat,smooth,uv=np.array(s.uv),attrs={'Col':np.array(s.c,np.float32)})
        if smooth: bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); bm.to_mesh(o.data); bm.free(); o.data.update()
        return o
def ngon(name,pts,z,mat):
    v=[B(x,zz,z) for x,zz in pts]; ar=sum(v[i][0]*v[(i+1)%len(v)][1]-v[(i+1)%len(v)][0]*v[i][1] for i in range(len(v))); v=v if ar>0 else v[::-1]; me=bpy.data.meshes.new(name); me.from_pydata(v,[],[list(range(len(v)))]); me.update(); lay=me.uv_layers.new(name='UVMap'); uv=guv(v)
    for l in me.loops: lay.data[l.index].uv=uv[l.vertex_index]
    a=me.attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.ones(len(v)*4,np.float32)); me.materials.append(mat); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
OB={}
FOOT=[(-13.6,60.),(-13.6,22.),(-13.6,6.),(-13.9,-4.),(-13.4,-12.),(-13.8,-22.),(-17.,-34.),(-23.,-50.),(-26.6,-60.)] # the land-side wall's foot (layout: cliff foot, then the spur's)
T=[tuple(p) for p in E['terrace']['poly']]; ARC=T[T.index((8.42,-19.4)):T.index((13.0,-15.77))+1] # the far edge's end, round the cedar's bastion, to the lake-side edge
FX,FZ=E['court' if 'court' in E else 'fence'].get('fence_x',9.145) if False else LY['court']['fence_x'],LY['court']['fence_z']
OB['terrace']=[ngon('top_left',FOOT+[(-9.,-60.),(-9.,-19.4),(-FX,-19.4),(-FX,-FZ),(-FX,FZ),(-FX,60.)],-.004,GTOP),
 ngon('top_far',[(-FX,-FZ),(-FX,-19.4)]+ARC+[(FX,-15.77),(FX,-FZ)],-.004,GTOP), ngon('top_right',[(FX,-15.77),(13.,-15.77),(13.,60.),(FX,60.),(FX,FZ)],-.004,GTOP), ngon('top_near',[(-FX,FZ),(FX,FZ),(FX,60.),(-FX,60.)],-.004,GTOP)]
LT=[tuple(p) for p in E['lower_terrace']['poly']]; OB['lower_terrace']=[ngon('g_lower',LT,-6.,GROUND)]
LL=[(13.,-13.),(23.,-13.),(23.,1.),(13.,1.)]; LLY=-1.0; OB['lake_lawn']=[ngon('g_lake_lawn',LL,LLY,GROUND)]
def dense(pl,step):
    out=[]
    for a,b in zip(pl[:-1],pl[1:]):
        n=max(1,int(math.hypot(b[0]-a[0],b[1]-a[1])/step)); out+=[(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n) for k in range(n)]
    return out+[pl[-1]]
def arclen(pl): return np.r_[0,np.cumsum(np.hypot(*np.diff(np.array(pl,float),axis=0).T))]
# the bank to the shore: from the foot of the retaining walls and the lower terrace's edge (y -6) out and down to under the water
IN=[(-26.6,-60.),(-9.,-60.),(-9.,-19.9)]+ARC[:-1]+LT[1:4]+[(34.,60.)]; inner=np.array(dense(IN,2.)); od=np.array(dense([tuple(p) for p in E['slope']['outer']],.5)); rows=6; grid=np.zeros((len(inner),rows,3))
keep=[]; 
for i,p in enumerate(inner):
    q=od[np.argmin(np.hypot(od[:,0]-p[0],od[:,1]-p[1]))]; q=p+(q-p)*1.3
    for r in range(rows): t=r/(rows-1); xz=p+(q-p)*t; grid[i,r]=(xz[0],-xz[1],-6.-12.8*(t**1.25))
gz=grid.reshape(-1,3); gz[:,2]+=.5*vnoise(gz[:,:2],7.,3)*np.clip((-6-gz[:,2])/3,0,1); S=Soup()
for i in range(len(inner)-1):
    for r in range(rows-1): P=[grid[i,r],grid[i,r+1],grid[i+1,r+1],grid[i+1,r]]; S.quad(P,guv(P),out=UP)
OB['slope']=[S.obj('g_bank',GROUND,True)]
# ---------- stone
def tint(p,seed,amp=.10): n=vnoise(np.atleast_2d(np.asarray(p,float))[:,:2],6.,seed); return np.clip(1+amp*n[:,None]*np.array([1.,.9,.7]),.6,1.4)
VR=768/1024.; WARM=np.array([1.26,1.18,1.04])
def wall_strip(S,line,s,h0,h1,lean,face,u0=0.,ctint=1.):
    # line (n,2) page x,z; face: unit normals (n,2), the way the wall looks; lean: how far the top sits back (m). The texture is 3 m high: taller walls go up in lifts.
    h0=np.broadcast_to(np.asarray(h0,float),(len(line),)); h1=np.broadcast_to(np.asarray(h1,float),(len(line),))
    for i in range(len(line)-1):
        for a,b,lift in ((0.,.35,0.),(.35,3.,0.),(3.,6.,3.)):
            # the lowest 0.35 m is its own band: earth splashed up the foot (darker, browner), round 2
            za=[min(h1[i],h0[i]+a),min(h1[i+1],h0[i+1]+a)]; zb=[min(h1[i],h0[i]+b),min(h1[i+1],h0[i+1]+b)]
            if zb[0]-za[0]<=.01 and zb[1]-za[1]<=.01: continue
            def pt(j,z): t=(z-h0[j])/max(h1[j]-h0[j],1e-3); return B(line[j,0]-face[j,0]*lean*t,line[j,1]-face[j,1]*lean*t,z)
            P=[pt(i,za[0]),pt(i+1,za[1]),pt(i+1,zb[1]),pt(i,zb[0])]; ua,ub=(s[i]+u0+lift*1.7)/8.,(s[i+1]+u0+lift*1.7)/8.
            U=[(ua,(za[0]-h0[i]-lift)/3.*VR),(ub,(za[1]-h0[i+1]-lift)/3.*VR),(ub,(zb[1]-h0[i+1]-lift)/3.*VR),(ua,(zb[0]-h0[i]-lift)/3.*VR)]
            ft=np.array([.70,.66,.56]) if a==0. else np.ones(3); C=[tuple(tint(np.array(p[:2]),9)[0]*ctint*WARM*(ft if k<2 else 1.)) for k,p in enumerate(P)]
            S.quad(P,U,C,out=(float(face[i,0]),float(-face[i,1]),0.))
def capstones(S,line,s,h,face,width=.5,proud=.04,thick=.09,flush=False,seed=1):
    # a row of separate capstones 0.3-0.6 m long; flush: lying in the ground, top 2-5 cm above it
    r=np.random.default_rng(seed); t=0.; Ltot=s[-1]; h=np.broadcast_to(np.asarray(h,float),(len(s),)); vt0,vt1=768/1024.,896/1024.
    while t<Ltot-.15:
        ln=min(r.uniform(.3,.6),Ltot-t); a=t+.006; b=t+ln-.006; t+=ln; ip=lambda u,arr: np.array([np.interp(u,s,arr[:,0]),np.interp(u,s,arr[:,1])])
        pa,pb=ip(a,line),ip(b,line); fa=ip((a+b)/2,face); fa/=np.linalg.norm(fa); hh=float(np.interp((a+b)/2,s,h)); top=hh+(.035 if flush else thick)+r.normal(0,.006 if flush else .012); bot=hh-(.06 if flush else 0.); w0=proud+r.normal(0,.008); w1=-(width-proud)+r.normal(0,.012)
        c=[pa+fa*w0,pb+fa*w0,pb+fa*w1,pa+fa*w1]; cc=np.clip(1+r.normal(0,.10)+r.normal(0,.025,3),.6,1.3)*WARM*.62; u=r.uniform(0,7.); cen=sum(c)/4
        S.quad([B(p[0],p[1],top) for p in c],[(u/8,vt0),((u+ln)/8,vt0),((u+ln)/8,vt1),(u/8,vt1)],cc,out=UP)
        for k in range(4):
            p,q=c[k],c[(k+1)%4]; ll=math.hypot(*(q-p)); dv=(top-bot)/.5*(vt1-vt0); S.quad([B(p[0],p[1],bot),B(q[0],q[1],bot),B(q[0],q[1],top),B(p[0],p[1],top)],[(u/8,vt0),((u+ll)/8,vt0),((u+ll)/8,vt0+dv),(u/8,vt0+dv)],cc*.93,out=(float((p+q)[0]/2-cen[0]),float(-((p+q)[1]/2-cen[1])),0.))
fd=np.array(dense(FOOT,1.)); fs=arclen(fd); g=np.gradient(fd,axis=0); g/=np.linalg.norm(g,axis=1)[:,None]; outw=np.stack([g[:,1],-g[:,0]],1)
if outw[5,0]>0: outw=-outw                     # outw points to the land side (-x beside the court); the wall looks the other way
# round 2: the way out is smoothed along the run (9 m), so lines offset up to 30 m into the hill never cross at the wall's bends (round 1's fold lines)
kk_=np.exp(-np.arange(-27,28)**2/(2*9.**2)); kk_/=kk_.sum(); outw=np.stack([np.convolve(np.pad(outw[:,c],27,mode='edge'),kk_,mode='valid') for c in (0,1)],1); outw/=np.linalg.norm(outw,axis=1)[:,None]
hw=2.4+.6*((np.floor(fs/9.3+.37)*.618)%1.>.5)  # the wall's height: 2.4 or 3.0 m, in steps along its run
SW=Soup(); wall_strip(SW,fd,fs,0.,hw,.14,-outw); capstones(SW,fd,fs,hw,-outw,.5,.04,.09,False,1)
RET=np.array(dense([(-9.,-60.),(-9.,-19.4)]+ARC+[(13.,60.)],1.)); rs=arclen(RET); g=np.gradient(RET,axis=0); g/=np.linalg.norm(g,axis=1)[:,None]; rn=np.stack([g[:,1],-g[:,0]],1); rn*=np.sign(((RET-np.array([0.,10.]))*rn).sum(1))[:,None]
S=Soup(); wall_strip(S,RET,rs,-6.,0.,.25,rn,3.3,.92); capstones(S,RET,rs,0.,rn,.45,.03,.0,True,2)
LW=np.array(dense(LL,1.)); ls_=arclen(LW); g=np.gradient(LW,axis=0); g/=np.linalg.norm(g,axis=1)[:,None]; ln_=np.stack([g[:,1],-g[:,0]],1); ln_*=np.sign(((LW-np.array([18.,-6.]))*ln_).sum(1))[:,None]
wall_strip(S,LW,ls_,-6.,LLY,.2,ln_,1.7,.95); capstones(S,LW,ls_,LLY,ln_,.45,.03,.12,False,4)
OB['retaining_far']=[S.obj('retaining',STONE,False)]  # flush coping: nothing higher than 5 cm (the lake shows over it)
# ---------- the wooded hillside above the wall: three dry-stone shelves, then a slope to the crest. The plants agent plants all of it (land/bank_anchors.json).
TOPH=np.interp(fs,arclen(FOOT),[6.,6.5,6.,7.,10.5,13.,10.,3.,-4.]); Hh=np.clip(TOPH-hw,0,None); n_=len(fd)
h2=np.minimum(1.5,.30*Hh); h3=np.minimum(1.3,.25*Hh); z1=hw+.03; z2=hw+h2+.03; z3=hw+h2+h3+.03; run=np.clip(Hh-h2-h3,0,None)/math.tan(math.radians(36.))
def off(b): return fd+outw*np.broadcast_to(np.asarray(b,float),(n_,))[:,None]
prof=[(off(.5),z1),(off(3.4),z1+.04),(off(3.55),z2),(off(6.6),z2+.04),(off(6.75),z3),(off(9.2),z3+.04)]
for k in range(1,6):
    t=k/5.; prof.append((off(9.2+run*t),z3+.04+(TOPH-z3-.04)*(1-(1-t)**1.4)))
rowsP=np.zeros((n_,len(prof),3))
for r,(p_,z_) in enumerate(prof): rowsP[:,r,0]=p_[:,0]; rowsP[:,r,1]=-p_[:,1]; rowsP[:,r,2]=np.broadcast_to(z_,(n_,))
q_=rowsP[:,6:10,:2].reshape(-1,2); rowsP[:,6:10,2]+=(.45*vnoise(q_,5.5,10)+.25*vnoise(q_,2.3,11)).reshape(n_,4)
S=Soup()
for i in range(n_-1):
    for r in (0,2,4,5,6,7,8,9):
        P=[rowsP[i,r],rowsP[i+1,r],rowsP[i+1,r+1],rowsP[i,r+1]]; S.quad(P,guv(P),out=UP)
OB['hillside']=[S.obj('g_hillside',GROUND,True)]
for (b_,za,zb,hh_,sd_) in ((3.4,z1,z2,h2,3),(6.6,z2,z3,h3,5)):
    ix=np.flatnonzero(hh_>.45); i0,i1=int(ix.min()),int(ix.max())+1; ln2=off(b_)[i0:i1]; s2=fs[i0:i1]-fs[i0]
    wall_strip(SW,ln2,s2,np.broadcast_to(za,(n_,))[i0:i1],np.broadcast_to(zb,(n_,))[i0:i1],.08,-outw[i0:i1],2.7*sd_); capstones(SW,ln2,s2,np.broadcast_to(zb,(n_,))[i0:i1]-.03,-outw[i0:i1],.42,.03,.07,False,sd_)
OB['wall_left']=[SW.obj('wall_left',STONE,False)]
back=np.array([0.,6.,16.,40.,90.,150.]); mg=np.zeros((n_,len(back),3))
for r,bk in enumerate(back):
    # straight back from the crest (toward -x), so the sheet cannot fold; where the hill is low (the spur) the land falls away, smoothly
    p_=fd+outw*(9.2+run)[:,None]+np.array([-1.,0.])[None,:]*bk; ks_=np.exp(-np.arange(-36,37)**2/(2*12.**2)); ks_/=ks_.sum(); THs=np.convolve(np.pad(TOPH,36,mode='edge'),ks_,mode='valid'); fall=np.clip((7.-THs)/7.,0,1); fall=fall*fall*(3-2*fall); mg[:,r,0]=p_[:,0]; mg[:,r,1]=-p_[:,1]; mg[:,r,2]=TOPH+(.04-.20*fall)*bk
mg[:,0,:]=rowsP[:,-1,:]; mz=mg.reshape(-1,3); mz[:,2]+=np.tile(back>0,n_)*.5*vnoise(mz[:,:2],9.,15); S=Soup()
for i in range(n_-1):
    for r in range(len(back)-1): P=[mg[i,r],mg[i+1,r],mg[i+1,r+1],mg[i,r+1]]; S.quad(P,guv(P),out=UP)
OB['upper_land']=[S.obj('g_meadow',GROUND,True)]
def aline(b_,z_,step=4): pp=off(b_); zz=np.broadcast_to(z_,(n_,)); return [[round(float(pp[i,0]),2),round(float(zz[i]),2),round(float(pp[i,1]),2)] for i in range(2,n_-2,step)]
BA={'about':'Page metres [x, y, z]. The land side above the court is a wooded hillside on three dry-stone shelves, then a 36 degree slope to the crest. Lines run from z = +56 to z = -58 along the wall foot (x = -13.6 beside the court, bending out along the spur). Soil on every shelf; nothing built on them. Shelves 2 and 3 fade out where the hill gets low (the spur toward the lake).',
 'shelves':[{'id':'shelf_1','on':'top of the first wall (2.4 or 3.0 m)','width_m':2.9,'centre_line':aline(1.95,z1)},{'id':'shelf_2','on':'top of the second wall (up to 1.5 m higher)','width_m':3.05,'centre_line':aline(5.05,z2)},{'id':'shelf_3','on':'top of the third wall (up to 1.3 m higher)','width_m':2.45,'centre_line':aline(7.95,z3)}],
 'slope':{'pitch_deg':36,'lower_third':aline(9.2+run*.3,z3+(TOPH-z3)*.45),'upper_third':aline(9.2+run*.75,z3+(TOPH-z3)*.88)},'crest':aline(9.2+run,TOPH),
 'wall_tops':{'note':'climbers and hanging plants: just above the capstones, the walls face the court','wall_1':aline(0.,hw+.09),'wall_2':aline(3.4,z2+.05),'wall_3':aline(6.6,z3+.05)},
 'lake_lawn':{'about':'NEW in round 2: a lawn shelf on the lake side, 1.0 m below the court terrace (x 13 to 23, z -13 to +1), for the parasols and loungers, so their tops show over the hedge from the court. The layout\'s lower terrace (y -6) stays under and round it, the cypress pair stays rooted on it; the villa is gone. Stone kerb 0.12 m high round the shelf\'s outer edge, then a 5 m dry-stone wall down to the lower terrace.','poly_xz':LL,'y':LLY,'kerb_top_y':LLY+.12,'parasol_spots':[[16.8,LLY,-1.5],[19.6,LLY,-2.6],[17.4,LLY,-9.0],[21.0,LLY,-7.6]],'note':'worn patches are painted in the lawn at the four spots; a parasol 2.5 m high tops out at y = +1.5, above the hedge (crest 1.1 m)'}}
json.dump(BA,open(LAND+'/bank_anchors.json','w'))
# ---------- the lake: rings that grow with distance
rad=[0,30,60,100,160,250,400,650,1000,1600,2600,4200,7000,12000,20000]; seg=48; lv=[(0,0,LAKE)]
for r in rad[1:]: lv+=[(r*math.cos(2*math.pi*k/seg),r*math.sin(2*math.pi*k/seg),LAKE) for k in range(seg)]
lf=[(0,1+k,1+(k+1)%seg) for k in range(seg)]
for j in range(len(rad)-2): lf+=[(1+j*seg+k,1+(j+1)*seg+k,1+(j+1)*seg+(k+1)%seg,1+j*seg+(k+1)%seg) for k in range(seg)]
WAT=M('water'); [WAT.t.nodes.remove(x) for x in list(WAT.t.nodes) if x.type=='BSDF_PRINCIPLED']; bs=WAT.n('ShaderNodeBsdfPrincipled'); WAT.l(bs.outputs[0],WAT.o.inputs[0]); bs.inputs['Base Color'].default_value=(.012,.035,.045,1); bs.inputs['Roughness'].default_value=.05; bs.inputs['IOR'].default_value=1.333
tc=WAT.n('ShaderNodeTexCoord'); mp_=WAT.n('ShaderNodeMapping'); mp_.inputs['Scale'].default_value=(.004,.03,1); WAT.l(tc.outputs['Object'],mp_.inputs[0]); nz=WAT.n('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.; nz.inputs['Detail'].default_value=3.; WAT.l(mp_.outputs[0],nz.inputs['Vector'])
rp=WAT.n('ShaderNodeMapRange'); rp.inputs[1].default_value=.35; rp.inputs[2].default_value=.75; rp.inputs[3].default_value=.03; rp.inputs[4].default_value=.16; WAT.l(nz.outputs[0],rp.inputs[0]); WAT.l(rp.outputs[0],bs.inputs['Roughness'])   # wind lanes: bands of rougher water, long across the view
WAT.m['dream']='water'; WAT.m['dream_deep']=[.012,.035,.045]; WAT.m['dream_shallow']=[.04,.10,.09]; WAT.m['dream_ripple']=.02
me=bpy.data.meshes.new('lake'); me.from_pydata(lv,[],lf); me.update(); me.materials.append(WAT.m); lake=bpy.data.objects.new('lake',me); sc.collection.objects.link(lake); OB['lake']=[lake]
NT={k:sum(tris(o) for o in v) for k,v in OB.items()}; print('TRIS',json.dumps(NT),'total',sum(NT.values()))
if MODE=='build':
    bpy.ops.wm.save_as_mainfile(filepath=ND+'/near.blend'); ALL=[o for k,v in OB.items() if k!='lake' for o in v]; export_glb(ND+'/near.glb',ALL,'WEBP',76); export_glb(LAND+'/lake/lake.glb',[lake],'WEBP',76)
    # the page's make: light baked into the colour attribute of everything but the live-lit terrace top (1.0 = full sun and sky on level ground)
    sd=np.array(sun_dir())
    for k,v in OB.items():
        for o in v:
            if o.data.materials[0].get('dream')!='baked': continue
            me=o.data; n=np.zeros(len(me.vertices)*3,np.float32); me.vertices.foreach_get('normal',n); n=n.reshape(-1,3); a=me.attributes['Col']; c=np.zeros(len(me.vertices)*4,np.float32); a.data.foreach_get('color',c); c=c.reshape(-1,4)
            Lg=.65*np.clip(n@sd,0,None)+.35*(.75+.25*n[:,2]); c[:,:3]*=Lg[:,None]; a.data.foreach_set('color',c.ravel()); print('LIGHT %-14s min %.2f mean %.2f max %.2f'%(o.name,Lg.min(),Lg.mean(),Lg.max()))
    sys.path.insert(0,LAND+'/../page/tools'); import export; os.makedirs(LAND+'/out',exist_ok=True)
    export.SHARE=True
    for k,v in OB.items(): export.pack(k,v,LAND+'/out/',tex=(2048 if v[0].data.materials[0].name.startswith('ground') else 1024),q=76)
else: exec(open(ND+'/extra_'+MODE+'.py').read())
