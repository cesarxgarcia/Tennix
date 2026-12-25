# The lake, round 3 (Blender): the water raised to y = -3 (the court terrace's walls stand 3 m out of it, the lake lawn 2 m), a sheet that follows
# the shore, with the shore distance in the vertex colour: red = 1 at the wall (and under the land), 0 from 3 m out.
# out: land/out_r3/lake.dpk   run: Blender -b --factory-startup --python-exit-code 1 --python near/build_lake_r3.py
import bpy,sys,math,os,json; HERE=os.path.dirname(os.path.abspath(__file__)); LAND=os.path.dirname(HERE); sys.path.insert(0,LAND); from common import *
import numpy as np; from mathutils import Vector; from mathutils.geometry import delaunay_2d_cdt
LAKE_Y=-3.0; LY=json.load(open(LAND+'/../layout/layout.json')); E={e['id']:e for e in LY['elements']}; sc=reset()
T=[tuple(p) for p in E['terrace']['poly']]; ARC=T[T.index((8.42,-19.4)):T.index((13.0,-15.77))+1]
SH=[(-3000.,-60.),(-26.6,-60.),(-9.,-60.),(-9.,-19.4)]+ARC+[(13.,-13.),(23.,-13.),(23.,1.),(13.,1.),(13.,60.)]   # the shore: the walls' line, page (x, z); water on its outer side
LANDP=np.array(SH+[(-3000.,60.)])
def inside(p):
    p=np.atleast_2d(p); x,y=p[:,0],p[:,1]; a=LANDP; b=np.roll(a,-1,0); c=np.zeros(len(p),bool)
    for (x0,y0),(x1,y1) in zip(a,b):
        if y0==y1: continue
        m=((y0>y)!=(y1>y))&(x<(x1-x0)*(y-y0)/(y1-y0)+x0); c^=m
    return c
A_=np.array(SH[:-1],float); B_=np.array(SH[1:],float)
def dshore(p):
    p=np.atleast_2d(p)[:,None,:]; ab=B_-A_; t=np.clip(((p-A_)*ab).sum(-1)/(ab*ab).sum(-1),0,1); q=A_+t[...,None]*ab; return np.sqrt(((p-q)**2).sum(-1)).min(1)
pts=[]
for a,b in zip(SH[:-1],SH[1:]):
    L=math.hypot(b[0]-a[0],b[1]-a[1]); far=min(abs(a[0]),abs(b[0]))>100; n=max(1,int(L/1.5)) if L<200 else 0
    tt=[k/n for k in range(n)] if n else [1-(.985**k)*1. for k in ()]
    if not n: tt=[1-s/L for s in (0,14,34,64,114,194,324,574,974,1674,2973.4) if s<L][::-1]       # the long run out to the left: coarser and coarser
    tx=(b[0]-a[0])/L; tz=(b[1]-a[1])/L
    for t in tt:
        p=np.array([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
        for sgn in (1,-1):
            nrm=np.array([tz,-tx])*sgn
            for d in ((0.,1.5,3.,6.,12.,25.,50.) if sgn==1 else (1.2,)):
                if d==0 and sgn==-1: continue
                q=p+nrm*d; pts.append((q[0],q[1],d,sgn))
pts=np.array(pts); ins=inside(pts[:,:2]); ds=dshore(pts[:,:2])
keep=np.where(pts[:,2]==0,True,np.where(ins,(pts[:,2]==1.2)&(ds>.9),(pts[:,2]>1.2)&(ds>=.9*pts[:,2])|((pts[:,2]==1.5)&(ds>=1.3)))); P=[tuple(q) for q in pts[keep][:,:2]]
P+=[tuple(q) for q in SH[1:-1]]+[(13.,60.)]
for r in (110,160,250,400,650,1000,1600,2600,4200,7000,12000,20000):
    for k in range(48):
        q=(r*math.cos(2*math.pi*(k+.5*(r%3))/48),r*math.sin(2*math.pi*(k+.5*(r%3))/48))
        if not inside(q)[0] and dshore(q)[0]>.35*min(r,160): P.append(q)
P+=[(13.,90.),(13.,140.),(-200.,62.),(-600.,62.),(-1500.,62.),(-3000.,62.),(-60.,62.),(-20.,62.),(5.,62.)]   # the south end, behind every camera: water beyond z = 60
P=np.unique(np.round(np.array(P),3),axis=0)
vo,eo,fo,ov,oe,of=delaunay_2d_cdt([Vector((float(x),float(z))) for x,z in P],[],[],0,1e-5); V=np.array([(v.x,v.y) for v in vo]); F=np.array([tuple(f) for f in fo if len(f)==3])
c=V[F].mean(1); ok=~(inside(c)&(dshore(c)>1.25)); F=F[ok]
used=np.unique(F); remap=-np.ones(len(V),int); remap[used]=np.arange(len(used)); V=V[used]; F=remap[F]
a,b,c_=V[F[:,0]],V[F[:,1]],V[F[:,2]]; cr=(b[:,0]-a[:,0])*(-(c_[:,1]-a[:,1]))-(-(b[:,1]-a[:,1]))*(c_[:,0]-a[:,0]); F=np.where((cr<0)[:,None],F[:,::-1],F)   # wound up, seen from above (Blender x, y = page x, -z)
red=np.where(inside(V),1.,np.clip(1-dshore(V)/3.,0,1))
WAT=M('water'); [WAT.t.nodes.remove(x) for x in list(WAT.t.nodes) if x.type=='BSDF_PRINCIPLED']; bs=WAT.n('ShaderNodeBsdfPrincipled'); WAT.l(bs.outputs[0],WAT.o.inputs[0]); bs.inputs['Base Color'].default_value=(.012,.035,.045,1); bs.inputs['Roughness'].default_value=.05; bs.inputs['IOR'].default_value=1.333
WAT.m['dream']='water'; WAT.m['dream_deep']=[.012,.035,.045]; WAT.m['dream_shallow']=[.04,.10,.09]; WAT.m['dream_ripple']=.02
me=bpy.data.meshes.new('lake'); me.from_pydata([(float(x),float(-z),LAKE_Y) for x,z in V],[],[tuple(int(i) for i in f) for f in F]); me.update(); me.materials.append(WAT.m)
ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); col=np.zeros((len(V),4),np.float32); col[:,0]=red; col[:,3]=1; ca.data.foreach_set('color',col.ravel()); me.color_attributes.active_color=ca
lake=bpy.data.objects.new('lake',me); sc.collection.objects.link(lake); nz=np.zeros(len(me.polygons)*3,np.float32); me.polygons.foreach_get('normal',nz)
print('LAKE verts',len(V),'tris',len(F),'faces looking down',int((nz.reshape(-1,3)[:,2]<0).sum()),'red>0 verts',int((red>0).sum()),'x',V[:,0].min(),V[:,0].max(),'z',V[:,1].min(),V[:,1].max())
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/lake_r3.blend'); sys.path.insert(0,LAND+'/../page/tools'); import export; os.makedirs(LAND+'/out_r3',exist_ok=True); export.SHARE=True; export.pack('lake',[lake],LAND+'/out_r3/',tex=1024,q=76)
