# Dry-stone wall and clipped-green maps as numbers (system python). The wall: courses of unlike height, stones of unlike length,
# each a little proud or shy, pillowed, with recessed joints; lichen, a damp foot, weather streaks under the capping.
# 8 m x 3 m, wraps along its length; course lines at every 0.6 m so the wall can stop at 1.8, 2.4 or 3.0 m.
import sys; sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land/tools')
from npn import *; import os
O='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land/wall/'
SX,SY=8.,3.; NX,NY=2048,768; F=Field(NY,NX,SY,SX); px,py=NX/SX,NY/SY; S,Y=np.meshgrid((np.arange(NX)+.5)/px,(np.arange(NY)+.5)/py); rng=np.random.default_rng(11)
Sw=(S+.012*F.fbm(.5,1,2))%SX; Yw=Y+.010*F.fbm(.6,5,2)
rows=[]; y0=0.
for band in range(5): # 0.6 m bands, each split into 2 to 4 courses
    hs=rng.dirichlet(np.ones(rng.choice([2,3,3,4]))*6)*.6
    for hc in hs: rows.append((y0,y0+hc)); y0+=hc
sid=np.zeros((NY,NX),int); edge=np.zeros((NY,NX)); n=0; info=[]
for (a,b) in rows:
    m=(Yw>=a)&(Yw<b); hc=b-a; cuts=[rng.uniform(0,.3)]
    while cuts[-1]<SX-.18: cuts.append(cuts[-1]+rng.uniform(.9,2.6)*hc+rng.uniform(.08,.2))
    cuts=np.array(cuts[:-1]); k=(np.searchsorted(cuts,Sw[m])-1)%len(cuts); c0=cuts[k]; c1=np.where(k+1<len(cuts),cuts[(k+1)%len(cuts)],cuts[0]+SX); xs=(Sw[m]-c0)%SX; w=(c1-c0)%SX; w=np.where(w<=0,SX,w)
    sid[m]=n+k; edge[m]=np.minimum(np.minimum(xs,w-xs),np.minimum(Yw[m]-a,b-Yw[m])); n+=len(cuts)
r=np.random.default_rng(12); bulge=r.normal(0,.012,n); tiltx=r.normal(0,.05,n); tint=r.normal(0,1,n); warm=r.normal(0,1,n); lich=r.random(n)
gap=.005+.003*F.fbm(.3,9,2); body=smooth(0,1,(edge-gap)/.016) # 0 in the joint, 1 on the face
h=smooth(0,1,(edge-gap)/.05)*(.03+bulge[sid])+.005*F.fbm(.25,20,3)*body+.0012*F.fbm(.04,24,2)*body+.004*F.fbm(.6,28,2); h=np.where(edge<gap,-.02-.01*F.fbm(.05,30,2)**2,h); h=F.blur(h,.004)
n_=normal_map(h,px,py,1.); save(to8(n_*.5+.5),O+'wall_normal.png')
ao=np.clip(.4+.6*smooth(-.2,1.2,(edge-gap)/.022),0,1)
base=np.array([.33,.325,.29]); col=base[None,None,:]*(1+.16*tint[sid][...,None])*(1+np.array([.06,.0,-.07])*(warm[sid]*.6+.4)[...,None])*(1+.06*F.fbm(.35,40,3)[...,None]+.025*F.fbm(.03,44,2)[...,None])
l1=(smooth(.5,1.5,F.fbm(.45,50,4)+.9*(lich[sid]-.5))*.5*body)[...,None]; col=col*(1-l1)+np.array([.52,.52,.44])*l1 # pale lichen
l2=(smooth(1.0,1.7,F.fbm(.22,54,4)+.5*(lich[(sid*7)%n]-.5))*.5*body)[...,None]; col=col*(1-l2)+np.array([.10,.10,.09])*l2 # dark lichen spots
l3=(smooth(1.5,2.1,F.fbm(.3,58,4))*.45*body)[...,None]; col=col*(1-l3)+np.array([.55,.42,.16])*l3 # a little orange lichen
streak=(smooth(.2,1.4,F.fbm(.5,60,3,ax=.07,ay=1.))*np.exp(-(SY-Y)/.9)*.35)[...,None]; col=col*(1-streak)+np.array([.12,.12,.115])*streak
foot=(np.exp(-Y/.28)*(.75+.25*F.fbm(.4,64,2)))[...,None]; col=col*(1-.6*np.clip(foot,0,1))+np.array([.07,.085,.045])*.6*np.clip(foot,0,1)
joint=(1-body)[...,None]; col=col*(1-joint)+np.array([.055,.05,.04])*joint; mossj=(smooth(.9,1.6,F.fbm(.8,70,3))*(1-body)*.6*np.exp(-Y/1.2))[...,None]; col=col*(1-mossj)+np.array([.06,.08,.035])*mossj
col*=(.7+.3*ao)[...,None]; save(to8(srgb(col)),O+'wall_color.png'); rough=np.clip(.88+.06*F.fbm(.1,80,2)-.05*l2[...,0],.5,1); save(to8(np.dstack([ao,rough,np.zeros_like(ao)])),O+'wall_orm.png')
# capstones: 8 m x 0.5 m of worn pale stone (the same for the terrace coping)
NC=128; Fc=Field(NC,NX,.5,SX); cc=np.array([.44,.425,.385])[None,None,:]*(1+.06*Fc.fbm(.5,90,3)[...,None]+.05*Fc.fbm(.05,94,2)[...,None]); lc=(smooth(.5,1.5,Fc.fbm(.4,96,4))*.45)[...,None]; cc=cc*(1-lc)+np.array([.56,.56,.48])*lc; ld=(smooth(1.1,1.8,Fc.fbm(.2,98,4))*.5)[...,None]; cc=cc*(1-ld)+np.array([.13,.13,.12])*ld
hc=.004*Fc.fbm(.08,100,3)+.002*Fc.fbm(.02,104,2); nc=normal_map(hc,px,NC/.5,1.)
atl=np.zeros((1024,NX,3),np.uint8); atn=np.zeros((1024,NX,3),np.uint8)+np.array([128,128,255],np.uint8); ato=np.zeros((1024,NX,3),np.uint8)+np.array([255,230,0],np.uint8)
def put(dst,img,row0): dst[row0:row0+img.shape[0]]=img
# atlas rows from the bottom: wall 0..767, capstone 768..895, clipped green 896..1023 is left to the bank's own map
St,Yt=np.meshgrid((np.arange(NX)+.5)/px,(np.arange(NC)+.5)/NC); ti=np.floor(St/.2).astype(int)%40; xt=(St/.2)%1.; rt=np.random.default_rng(31); tv=rt.normal(0,1,40)[ti]; tw=rt.normal(0,1,40)[ti]
cyl=np.sin(np.pi*xt); tc=np.array([.42,.20,.11])[None,None,:]*(1+.16*tv[...,None])*(1+np.array([.0,.06,.10])*tw[...,None])*(.45+.55*cyl[...,None])*(1+.08*Fc.fbm(.3,110,3)[...,None]); lt=(smooth(.6,1.5,Fc.fbm(.35,112,4)+.4*tv)*.45)[...,None]; tc=tc*(1-lt)+np.array([.36,.33,.26])*lt
lap=(smooth(.0,.16,Yt)*(1-.6*smooth(.86,1.,Yt)))[...,None]; tc=tc*(.35+.65*lap); ht=.035*cyl+.02*Yt; nt=normal_map(ht,px,NC/.5,1.)
A=np.zeros((1024,NX,3)); A[:768]=srgb(col); A[768:896]=srgb(cc); A[896:]=srgb(tc); save(to8(A),O+'wall_atlas_color.png')
Nn=np.zeros((1024,NX,3))+np.array([.5,.5,1.]); Nn[:768]=n_*.5+.5; Nn[768:896]=nc*.5+.5; Nn[896:]=nt*.5+.5; save(to8(Nn),O+'wall_atlas_normal.png')
Oo=np.ones((1024,NX,3))*np.array([1,.9,0]); Oo[:768]=np.dstack([ao,rough,np.zeros_like(ao)]); save(to8(Oo),O+'wall_atlas_orm.png')
for f,sz,q in(('wall_atlas_color',(1024,512),78),('wall_atlas_normal',(1024,512),72),('wall_atlas_orm',(512,256),76)):
    Image.open(O+f+'.png').resize(sz,Image.LANCZOS).save(O+f+'.webp',quality=q,method=6); print(f,sz,os.path.getsize(O+f+'.webp'))
Image.open(O+'wall_atlas_color.png').crop((0,0,1024,768)).save(O+'check_wall.jpg',quality=88); print('stones',n,'courses',len(rows))
# ---- clipped green: leaves laid over each other like a sheared hedge or ivy bank; 2 m x 2 m, wraps both ways
N=512; R=np.random.default_rng(21); H=np.full((N,N),-1.); C=np.zeros((N,N,3)); yy,xx=np.mgrid[-14:15,-14:15]
for i in range(9000):
    cx,cy=R.integers(0,N,2); a=R.uniform(0,np.pi); L=R.uniform(7,12); W=L*R.uniform(.42,.6); z=R.random()**.6; u=xx*np.cos(a)+yy*np.sin(a); v=-xx*np.sin(a)+yy*np.cos(a); m=(u/L)**2+(v/W)**2<1
    hh=z+.10*(1-(u/L)**2-(v/W)**2)+.05*u/L*R.normal(); g=R.normal(0,1); tintl=np.array([.050,.105,.028])*(1+.22*g)*np.array([1+.10*R.normal(),1,1+.15*R.normal()]); tintl=tintl*(1-.25*np.abs(v/W)<1)*(1+.5*np.exp(-(v/1.2)**2)*.25) if False else tintl
    ys=(cy+yy)%N; xs_=(cx+xx)%N; cur=H[ys,xs_]; put_=m&(hh>cur); cur[put_]=hh[put_]; H[ys,xs_]=cur; cc_=C[ys,xs_]; rib=1+.35*np.exp(-(v/1.3)**2); cc_[put_]=(tintl[None,None,:]*rib[...,None])[put_]; C[ys,xs_]=cc_
Ff=Field(N,N,2.,2.); H=np.where(H<0,0,H); shade=smooth(.15,.95,H); Cg=C*(.25+.75*shade[...,None]); Cg=np.where((H<=0)[...,None],np.array([.006,.012,.005]),Cg)
save(to8(srgb(Cg)),O+'green_color.png'); save(to8(normal_map(Ff.blur(H,.004)*.035,N/2.,N/2.)*.5+.5),O+'green_normal.png')
for f,q in(('green_color',80),('green_normal',82)): Image.open(O+f+'.png').save(O+f+'.webp',quality=q,method=6); print(f,os.path.getsize(O+f+'.webp'))
Image.open(O+'green_color.png').save(O+'check_green.jpg',quality=88)
