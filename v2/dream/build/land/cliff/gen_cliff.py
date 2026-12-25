# The cliff's surface as numbers (system python): one height field in metres over (along the foot, up the face), built the way
# rock is: beds, joints that break the beds into blocks, fractures, pockets, flutes, grain. From it: the coarse relief for the mesh,
# and for the page a normal map of everything the mesh cannot carry, a colour map (stone, crust, drip stains, rust, moss, scars),
# occlusion + roughness, and the shade of the fixed sun on the face.
import sys; sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land'); sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land/tools')
from npn import *; import json, os
O='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land/cliff/'
SX,SY=28.03,15.0; NX,NY=2048,1024; F=Field(NY,NX,SY,SX); px,py=NX/SX,NY/SY; s=(np.arange(NX)+.5)/px; y=(np.arange(NY)+.5)/py; S,Y=np.meshgrid(s,y); rng=np.random.default_rng(4)
# 1 big forms: buttresses and bays, taller than wide
h=.36*F.fbm(8.,1,3,.5,ax=1.,ay=.55)
# 2 beds: tilted, warped, each of its own thickness and set forward or back; 3 joints cut each bed into blocks
q=Y-.16*S+.30*F.fbm(9.,10,2)+.05*F.fbm(1.5,14,2); edges=[-6.]; 
while edges[-1]<SY+6: edges.append(edges[-1]+rng.choice([.45,.8,1.2,1.8,2.6],p=[.15,.25,.28,.2,.12])*rng.uniform(.8,1.2))
edges=np.array(edges); bed=np.searchsorted(edges,q)-1; nb=len(edges); boff=rng.normal(0,.11,nb); bth=np.diff(edges,append=edges[-1]+1); qb=(q-edges[bed])/bth[bed]
sw=S+.22*F.fbm(3.5,20,2)+.22*(q-edges[bed]); block=np.zeros((NY,NX),int); joint=np.ones((NY,NX)); u_in=np.zeros((NY,NX))
for b in range(nb):
    m=bed==b
    if not m.any(): continue
    cuts=[rng.uniform(-3,0)]
    while cuts[-1]<SX+3: cuts.append(cuts[-1]+rng.uniform(1.2,4.5)*(.7+.5*bth[b]))
    cuts=np.array(cuts); k=np.searchsorted(cuts,sw[m])-1; block[m]=b*100+k; w=cuts[k+1]-cuts[k]; f=(sw[m]-cuts[k])/w; joint[m]=np.minimum(f,1-f)*w; u_in[m]=f
bid=np.unique(block,return_inverse=True)[1].reshape(NY,NX); nblk=bid.max()+1; r=np.random.default_rng(5); blk_off=r.normal(0,.055,nblk); blk_tilt=r.normal(0,.10,nblk); blk_tint=r.normal(0,1,nblk); blk_scar=r.random(nblk)
dbed=np.minimum(qb,1-qb)*bth[bed] # metres to the nearest bedding plane
h+=boff[bed]+blk_off[bid]+blk_tilt[bid]*(u_in-.5)*.6
edge=np.minimum(joint,dbed); h+=-.10*np.exp(-edge/.035)-.05*np.exp(-edge/.12)+.035*smooth(0,.25,edge) # open joints, rounded block faces
# 4 fractures across the beds, two sets
for sd,ang,amp in((30,.9,.07),(33,-.5,.05)):
    c,sn=np.cos(ang),np.sin(ang); n=F.octave(2.2,sd,ax=1,ay=1); n2=F.octave(.9,sd+1); line=np.abs(n+.35*n2); h-=amp*np.exp(-line/.035)
frac=np.exp(-np.abs(F.octave(2.2,30)+.35*F.octave(.9,31))/.035)+np.exp(-np.abs(F.octave(2.2,33)+.35*F.octave(.9,34))/.035)
# 5 pockets and small caves where water worked the rock
pock=np.zeros((NY,NX)); cav=[(6.0,5.2,1.6,.8,.55),(19.5,4.6,2.1,1.0,.7),(23.8,9.4,1.2,.55,.4)]
for cx,cy,rx,ry,dp in cav:
    d=np.sqrt(((S-cx+.25*F.octave(1.3,40))/rx)**2+((Y-cy+.2*F.octave(1.1,41))/ry)**2); pock=np.maximum(pock,dp*smooth(1.,.35,d))
h-=pock
# 6 solution flutes down the face, pitting, grain
h+=.022*F.fbm(.5,50,3,ax=1.,ay=.12)+.03*F.fbm(.8,54,4)+.009*F.fbm(.12,58,3)+.0035*F.fbm(.035,62,2)
# 7 the foot: fallen earth and stones bank up against it
h+=.22*np.exp(-Y/.45)*(1+.4*F.octave(1.5,70))
h-=h.mean(); np.save(O+'height.npy',h.astype(np.float32))
# ---- what the mesh carries (a 25 cm grid) and what is left for the normal map
low=F.blur(h,.16); lowf=low; n=normal_map(F.blur(h-low,.012),px,py); save(to8(n*.5+.5),O+'cliff_normal.png')
cav_s=np.clip((F.blur(h,.05)-h)/.04,-1,1); cav_l=np.clip((F.blur(h,.4)-h)/.30,-1,1); ao=np.clip(1-.42*np.clip(cav_l,0,1)-.30*np.clip(cav_s,0,1)-.25*smooth(.25,.9,pock),.18,1)
# ---- the fixed sun on the face: s runs toward the page's -z, the face looks toward +x and leans back 14 degrees
ds,dy,dn=-.224,.906,.36; step=1/py; sh=np.ones((NY,NX)); hh=F.blur(h,.02)
for k in range(1,150):
    t=k*step/dy; jj=np.clip(np.arange(NY)+k,0,NY-1); ii=np.clip(np.round(np.arange(NX)+ds*t*px).astype(int),0,NX-1); sh=np.minimum(sh,1-smooth(0,.03,hh[jj][:,ii]-(hh+dn*t)))
sh=F.blur(sh,.02)
# ---- colour: pale limestone, big calm faces; grey crust that runs down the face in streaks; a little rust; moss only where it is damp
n1=F.fbm(6.,80,3); n2=F.fbm(1.2,84,3); n3=F.fbm(.18,88,3); n4=F.fbm(.04,92,2)
base=np.array([.47,.435,.39]); col=base[None,None,:]*(1+.055*blk_tint[bid][...,None]*np.array([1,.92,.8]))*(1+.035*n2[...,None]+.03*n3[...,None]+.015*n4[...,None])
warm=(smooth(.4,1.8,n1+.3*n2)*.6)[...,None]; col=col*(1-warm)+col*np.array([1.07,.94,.78])*warm
scar=(smooth(.93,.98,blk_scar[bid])*smooth(.02,.12,edge))[...,None]; col=col*(1-.5*scar)+np.array([.72,.70,.65])*.5*scar
streak=F.fbm(1.1,100,4,ax=1.,ay=.07); crust=(smooth(-.5,1.3,.8*F.fbm(5.,104,3)+.75*streak+.45*np.clip(cav_l,-1,1))*.45)[...,None]; col=col*(1-crust)+np.array([.29,.285,.275])*crust
src=smooth(.5,1.4,F.fbm(1.2,110,3)+.8*np.clip(cav_l,0,1))*smooth(.02,.2,np.roll(lowf,int(.3*py),0)-lowf); drip=src.copy()
for j in range(NY-2,-1,-1): drip[j]=np.maximum(drip[j],drip[j+1]*.9965)
drip=F.blur(drip,.02)*smooth(-.8,.5,F.fbm(.25,114,3,ax=1.,ay=.05)); dr=np.clip(drip*.7,0,.55)[...,None]; col=col*(1-dr)+np.array([.10,.098,.095])*dr
rust=(smooth(1.3,2.2,F.fbm(2.2,120,3)+.3*n3)*.4)[...,None]; col=col*(1-rust)+np.array([.46,.29,.14])*rust
wet=np.clip(np.clip(cav_l,0,1)*.5+np.exp(-Y/.6)*1.1+smooth(.3,1.,pock)*.6+np.exp(-dbed/.05)*.35,0,1.3); moss=(smooth(.95,1.7,wet+.4*F.fbm(.7,130,3))*.75)[...,None]; col=col*(1-moss)+np.array([.10,.145,.05])*moss
col*=(1-.5*np.exp(-edge/.02)-.2*np.clip(frac,0,1))[...,None]; col*=(.8+.2*ao)[...,None]; col*=(1-.6*smooth(.4,1.,pock))[...,None]
save(to8(srgb(col)),O+'cliff_color.png')
rough=np.clip(.90+.05*n3-.10*dr[...,0]+.08*moss[...,0],.5,1); save(to8(np.dstack([ao,rough,np.zeros_like(ao)])),O+'cliff_orm.png'); save(to8(np.dstack([sh,ao,np.zeros_like(ao)])),O+'cliff_shade.png')
# ---- ledges where a plant can sit: a bed standing proud of the one above it
cand=[]; lowm=F.blur(h,.12); stp=lowm-np.roll(lowm,int(.35*py),0)
for _ in range(4000):
    i=rng.integers(40,NX-40); j=rng.integers(int(1.2*py),NY-int(1.*py))
    if stp[j,i]>.16 and pock[j,i]<.05 and all((i-c[0])**2+(j-c[1])**2>(1.3*px)**2 for c in cand): cand.append((i,j,float(stp[j,i])))
    if len(cand)>=36: break
json.dump(dict(size_m=[SX,SY],ledges=[[round(i/px,3),round(j/py,3),round(d,3)] for i,j,d in cand],caves=[[c[0],c[1]] for c in cav]),open(O+'ledges.json','w'))
for f,sz,q in(('cliff_color',(2048,1024),70),('cliff_normal',(1024,512),84),('cliff_orm',(1024,512),76),('cliff_shade',(512,256),80)):
    Image.open(O+f+'.png').resize(sz,Image.LANCZOS).save(O+f+'.webp',quality=q,method=6); print(f,sz,os.path.getsize(O+f+'.webp'))
print('h',h.min().round(2),h.max().round(2),'ledges',len(cand),'sun lit share',sh.mean().round(2))
im=Image.open(O+'cliff_color.png'); im.resize((1024,512)).save(O+'check_color.jpg',quality=88)
