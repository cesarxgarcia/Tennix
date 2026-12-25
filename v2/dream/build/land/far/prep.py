# Far layers, step 2 (system python): what can be seen from the court, where each tree stands, and the shell meshes
# (a grid in angle space, each corner pushed out along its ray to the ground it meets, so the baked picture sits on real depth).
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land')
import numpy as np, time
from params import *
t0=time.time(); Z=np.load('far/height.npz'); H=Z['H'].astype(np.float64); lay=Z['lay']; forest=Z['forest'].copy(); rock=Z['rock'].copy(); slope=Z['slope']; clear=Z['clear']; ny,nx=H.shape
# near and mid ridges are wooded to the top: rock only where it is really steep
nm=lay<2; rock=np.where(nm,np.clip((slope-52)/8,0,1),rock); forest=np.where(nm,np.clip((H-.3)/1.5,0,1)*(1-np.clip(rock*1.5,0,1))*(1-np.clip(clear*2.2,0,1)*.85),forest)
def bil(a,x,y):
    u=np.clip((x-X0)/CELL-.5,0,nx-1.001); v=np.clip((y-Y0)/CELL-.5,0,ny-1.001); i=u.astype(int); j=v.astype(int); f=u-i; g=v-j
    return a[j,i]*(1-f)*(1-g)+a[j,i+1]*f*(1-g)+a[j+1,i]*(1-f)*g+a[j+1,i+1]*f*g
def near(a,x,y): return a[np.clip(((y-Y0)/CELL).astype(int),0,ny-1),np.clip(((x-X0)/CELL).astype(int),0,nx-1)]
# ---- polar view of the land from the eye
DAZ=.05; AZ=np.arange(-180,180,DAZ); D=np.arange(600.,16600.,10.); a=np.radians(AZ)[:,None]; PX=EYE[0]+np.sin(a)*D[None,:]; PY=EYE[1]+np.cos(a)*D[None,:]
inside=(PX>X0+CELL)&(PX<X1-CELL)&(PY>Y0+CELL)&(PY<Y1-CELL); PH=np.where(inside,bil(H,PX,PY),-200.); PL=near(lay,PX,PY)
EL=np.degrees(np.arctan2(PH+LAKE-EYE[2],D[None,:])); land=PH>0
elL=np.where(land,EL,-90.); run=np.maximum.accumulate(elL,axis=1); prev=np.concatenate([np.full((len(AZ),1),-90.),run[:,:-1]],1); visP=land&(EL>=prev-.4)
vis=np.zeros((ny,nx),bool); jj=np.clip(((PY-Y0)/CELL).astype(int),0,ny-1); ii=np.clip(((PX-X0)/CELL).astype(int),0,nx-1); vis[jj[visP],ii[visP]]=True
for _ in range(3): vis=vis|np.roll(vis,1,0)|np.roll(vis,-1,0)|np.roll(vis,1,1)|np.roll(vis,-1,1)
print('visible land cells',int((vis&(H>0)).sum()),'of',int((H>0).sum()))
# ---- trees
rng=np.random.default_rng(3); trees={}
for L,name,sp in((0,'near',7.2),(1,'mid',8.0),(2,'far',12.5)):   # round 2: true crown sizes (8 to 12 m), so the hills read at their distance
    gx=np.arange(X0+20,X1-20,sp); gy=np.arange(Y0+20,Y1-20,sp); TX,TY=np.meshgrid(gx,gy); TX=TX+rng.uniform(-.48,.48,TX.shape)*sp; TY=TY+rng.uniform(-.48,.48,TY.shape)*sp; TX=TX.ravel(); TY=TY.ravel()
    ok=(near(lay,TX,TY)==L)&near(vis,TX,TY); TX=TX[ok]; TY=TY[ok]; f=bil(forest,TX,TY); keep=rng.random(len(TX))<f*1.05-.03; TX=TX[keep]; TY=TY[keep]; h=bil(H,TX,TY); n=len(TX)
    size=sp*rng.uniform(1.1,1.65,n); conif=np.clip((h-650)/500,0.02,.9) if L==2 else np.full(n,.035)+.25*bil(clear,TX,TY); kind=np.where(rng.random(n)<conif,3,rng.integers(0,3,n))
    size=np.where((kind==3)&(L==2),size*.38,size); tall=np.where(kind==3,size*rng.uniform(1.5,2.2,n),size*rng.uniform(.72,1.0,n)); base=h+LAKE+np.where(kind==3,-1.,rng.uniform(2,10,n)*(1 if L<2 else .3))
    trees[name]=np.stack([TX,TY,base,size,tall,rng.uniform(0,6.283,n),kind],1).astype(np.float32); print(name,'trees',n,'conifers',int((kind==3).sum()))
# ---- shells, and how far away every pixel of every strip is
def dist_grid(L,az,el):
    dist=np.zeros((len(az),len(el))); top=np.full(len(az),-90.); shore=np.full(len(az),-90.)
    for c,A in enumerate(az):
        i0=int(round((A+180)/DAZ))%len(AZ); rows=[(i0+o)%len(AZ) for o in range(-3,4)]; m=(PL[rows]==L)&land[rows]; e=np.where(m,EL[rows],-90.).max(0); r=np.maximum.accumulate(e)
        if r[-1]<-80: continue
        top[c]=r[-1]; first=int(np.argmax(e>-80)); shore[c]=e[first]; idx=np.searchsorted(r,el,side='left'); idx=np.where(el>r[-1],int(np.argmax(r>=r[-1])),idx); dist[c]=D[np.clip(idx,0,len(D)-1)]
    valid=top>-80; q=np.flatnonzero(valid)
    for c in np.flatnonzero(~valid): # empty columns borrow the nearest filled one
        if len(q): dist[c]=dist[q[np.argmin(abs(q-c))]]
    return dist,top,shore,valid
DA,DE=.5,.8; shells={}; sd={}; prof={}
for k,(name,a0,a1) in enumerate(STRIPS):
    L={'near':0,'mid':1,'far':2}[name]; na=int(round((a1-a0)/DA)); ne=int(round((LAT[1]-LAT[0])/DE)); az=np.linspace(a0,a1,na+1); el=np.linspace(LAT[0],LAT[1],ne+1)
    dist,top,shore,valid=dist_grid(L,az,el); prof['%d_%s'%(k,name)]=[[round(float(a),1),round(float(t),2)] for a,t in zip(az[::4],top[::4]) if t>-80]
    d2,_,_,_=dist_grid(L,a0+(np.arange(512)+.5)/512*(a1-a0),LAT[0]+(np.arange(128)+.5)/128*(LAT[1]-LAT[0])); sd['D%d'%k]=d2.T[::-1].astype(np.float32) # rows from the top, like the picture
    for _ in range(2): dist[1:-1]=.25*dist[:-2]+.5*dist[1:-1]+.25*dist[2:] # no needle spikes between neighbours
    AZg,ELg=np.meshgrid(np.radians(az),np.radians(el),indexing='ij'); rho=dist/np.cos(ELg); P=np.stack([EYE[0]+np.sin(AZg)*np.cos(ELg)*rho,EYE[1]+np.cos(AZg)*np.cos(ELg)*rho,EYE[2]+np.sin(ELg)*rho],2)
    U=np.stack([(AZg-np.radians(a0))/np.radians(a1-a0),(ELg-np.radians(LAT[0]))/np.radians(LAT[1]-LAT[0])],2); px=.75/STRIP_PX[0]; U[...,0]=px+U[...,0]*(1-2*px); py=.75/STRIP_PX[1]; U[...,1]=(len(STRIPS)-1-k+py+U[...,1]*(1-2*py))/len(STRIPS)
    quads=[]
    for c in range(na):
        if not(valid[c] or valid[c+1]): continue
        t=max(top[c],top[c+1])+.45; s=min(shore[c] if valid[c] else 90,shore[c+1] if valid[c+1] else 90)-.25
        for r in range(ne):
            if el[r]<t and el[r+1]>s: quads.append((c*(ne+1)+r,(c+1)*(ne+1)+r,(c+1)*(ne+1)+r+1,c*(ne+1)+r+1))
    quads=np.array(quads); used=np.unique(quads); remap=np.full((na+1)*(ne+1),-1); remap[used]=np.arange(len(used))
    shells['P%d'%k]=P.reshape(-1,3)[used].astype(np.float32); shells['U%d'%k]=U.reshape(-1,2)[used].astype(np.float32); shells['Q%d'%k]=remap[quads].astype(np.int32)
    print('shell',k,name,'verts',len(used),'tris',2*len(quads),'depth',dist[valid].min().round(0),dist[valid].max().round(0),'top el',top[valid].max().round(2))
import json; json.dump(dict(about='Skyline of each far strip as built: [bearing, degrees above the horizon] from EYE; bearing 0 = the page -z, + toward +x',eye_page=[EYE[0],EYE[2],-EYE[1]],lake_y=LAKE,profiles=prof),open('far/profile.json','w')); np.savez_compressed('far/strip_dist.npz',**sd)
np.savez_compressed('far/prep.npz',vis=vis,forest=forest.astype(np.float32),rock=rock.astype(np.float32),**{'t_'+k:v for k,v in trees.items()}); np.savez_compressed('far/shells.npz',**shells); print('sec',round(time.time()-t0,1))
