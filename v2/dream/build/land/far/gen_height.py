# Far terrain: layered and ridged noise on ridge spines, softened, with gullies cut by flow (stream power), run with the system python.
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land')
import numpy as np, time
from PIL import Image
from params import *
t0=time.time(); rng=np.random.default_rng(7)
nx=int((X1-X0)/CELL); ny=int((Y1-Y0)/CELL); xs=X0+(np.arange(nx)+.5)*CELL; ys=Y0+(np.arange(ny)+.5)*CELL; X,Y=np.meshgrid(xs,ys)
fy=np.fft.fftfreq(ny,CELL)[:,None]; fx=np.fft.rfftfreq(nx,CELL)[None,:]; FR=np.hypot(fx,fy)+1e-9
def octave(wl,seed,bw=.45):
    w=np.random.default_rng(seed).standard_normal((ny,nx)); F=np.fft.rfft2(w)*np.exp(-(np.log(FR*wl))**2/(2*bw*bw)); n=np.fft.irfft2(F,s=(ny,nx)); return n/n.std()
def fbm(wl,seed,oct=5,gain=.5): return sum(gain**k*octave(wl/2**k,seed+k) for k in range(oct))/sum(gain**k for k in range(oct))
def ridged(wl,seed,oct=4,gain=.55):
    o=0; w=1; tot=0
    for k in range(oct): r=(1-np.minimum(1,np.abs(octave(wl/2**k,seed+k))*.75))**2; o+=gain**k*r*w; tot+=gain**k; w=np.clip(r*1.6,0,1)
    return o/tot
def bil(a,x,y): # sample a at world x,y
    u=np.clip((x-X0)/CELL-.5,0,nx-1.001); v=np.clip((y-Y0)/CELL-.5,0,ny-1.001); i=u.astype(int); j=v.astype(int); f=u-i; g=v-j
    return a[j,i]*(1-f)*(1-g)+a[j,i+1]*f*(1-g)+a[j+1,i]*(1-f)*g+a[j+1,i+1]*f*g
wx=fbm(2600,11,3)*260; wy=fbm(2600,21,3)*260; XW=X+wx; YW=Y+wy
crest=fbm(3200,31,2); spur=ridged(1500,41); H=np.full((ny,nx),-1e9); lay=np.zeros((ny,nx),np.int8); LAYER={'near':0,'mid':1,'far':2}; parts=[]
for name,layer,sp in RIDGES:
    best=np.full((ny,nx),1e9); hh=np.zeros((ny,nx)); ww=np.ones((ny,nx))
    for (xa,ya,ha,wa),(xb,yb,hb,wb) in zip(sp[:-1],sp[1:]):
        dx,dy=xb-xa,yb-ya; t=np.clip(((XW-xa)*dx+(YW-ya)*dy)/(dx*dx+dy*dy),0,1); d=np.hypot(XW-xa-t*dx,YW-ya-t*dy); m=d/(wa+t*(wb-wa))<best/ww
        best=np.where(m,d,best); hh=np.where(m,ha+t*(hb-ha),hh); ww=np.where(m,wa+t*(wb-wa),ww)
    r=best/ww; p=np.where(r<1,1-r**1.2,-.10*(r-1)); p=np.maximum(p,-.12)
    h=hh*(1+.13*crest*np.clip(p,0,1)**.5)*p
    h=np.where(p>0,h*(1+(spur-.45)*.42*np.clip(p*3,0,1)*np.clip(1.15-p,0,1)),h); parts.append(h)
    lay=np.where(h>H,LAYER[layer],lay); H=np.maximum(H,h)
k=1/70.; S=np.stack(parts); H=np.log(np.exp(np.clip(S*k,-50,50)).sum(0))/k-np.log(len(parts))/k*np.exp(-np.maximum(H,0)/60) # smooth union
H+=fbm(900,51,3)*np.clip(H/400,0,1)*30
H=np.maximum(H,-45.)
# ---- gullies: water runs down the steepest way, gathers, and cuts where much of it meets slope
def blur(a,n=1):
    for _ in range(n): a=(a+np.roll(a,1,0)+np.roll(a,-1,0)+np.roll(a,1,1)+np.roll(a,-1,1))/5
    return a
H=blur(H,2); N=nx*ny; off=[(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]; dist=np.array([1.414,1,1.414,1,1,1.414,1,1.414])*CELL
import heapq
def fill(H):
    Hl=H.ravel().tolist(); done=bytearray(N); pq=[]
    for j in range(ny):
        for i in (0,nx-1): k=j*nx+i; pq.append((Hl[k],k)); done[k]=1
    for i in range(nx):
        for j in (0,ny-1):
            k=j*nx+i
            if not done[k]: pq.append((Hl[k],k)); done[k]=1
    low=np.flatnonzero(H.ravel()<=0).tolist()
    for k in low:
        if not done[k]: pq.append((Hl[k],k)); done[k]=1
    heapq.heapify(pq); push=heapq.heappush; pop=heapq.heappop
    while pq:
        h,k=pop(pq); i=k%nx
        for q in (k-nx,k+nx,k-1 if i>0 else -1,k+1 if i<nx-1 else -1):
            if 0<=q<N and not done[q]:
                done[q]=1; v=Hl[q]
                if v<h+.02: v=h+.02; Hl[q]=v
                push(pq,(v,q))
    return np.array(Hl).reshape(ny,nx)
NIT=22
for it in range(NIT):
    if it in (0,3,8,14): H=fill(H)
    P=np.pad(H,1,mode='edge'); best=np.zeros((ny,nx)); rec=np.arange(N).reshape(ny,nx).copy()
    for (dj,di),dd in zip(off,dist):
        s=(H-P[1+dj:1+dj+ny,1+di:1+di+nx])/dd; m=s>best; best=np.where(m,s,best); jj=np.clip(np.arange(ny)[:,None]+dj,0,ny-1); ii=np.clip(np.arange(nx)[None,:]+di,0,nx-1); rec=np.where(m,jj*nx+ii,rec)
    order=np.argsort(-H,axis=None).tolist(); A=[1.0]*N; R=rec.ravel().tolist()
    for i in order:
        r=R[i]
        if r!=i: A[r]+=A[i]
    A=np.array(A).reshape(ny,nx); dz=np.minimum(.17*A**.42*best*np.clip(H/60,0,1),6.0); dz=blur(dz,1); H=H-dz
    H=H+.12*(blur(H,1)-H) # soften
    if it==NIT-1: FLOW=A
H=blur(H,1)+fbm(90,61,3)*np.clip(H/200,0,1)*2.2
gy,gx=np.gradient(H,CELL); slope=np.degrees(np.arctan(np.hypot(gx,gy)))
# ---- what grows where
n1=fbm(900,71,4); n2=fbm(160,81,3); tl=TREELINE+n1*160+np.log10(FLOW+1)*60-(slope-30).clip(0)*14
rock=np.clip((slope-37+n2*5)/9,0,1); rock=np.maximum(rock,np.clip((H-tl-150+n2*90)/260,0,1)*np.clip((slope-18)/14,0,1)); rock=np.where(H<3,0,rock)
forest=np.clip((tl-H)/90,0,1)*(1-np.clip(rock*1.6,0,1)); forest*=np.clip((H-.3)/1.5,0,1)
meadow=fbm(420,91,3); forest=np.where((lay==2),forest*np.clip(1.25-np.clip((meadow-.9)*3,0,1),0,1),forest)
# ---- villages: gentle ground near the water on the headland of A and the foot of B
def site(cx,cy,rad,n,seed,hmax=140):
    r=np.random.default_rng(seed); out=[]; tries=0
    while len(out)<n and tries<n*400:
        tries+=1; a=r.uniform(0,6.283); d=rad*abs(r.normal(0,.5)); x=cx+d*np.cos(a)*1.6; y=cy+d*np.sin(a)*.8
        h=float(bil(H,np.array([x]),np.array([y]))[0]); s=float(bil(slope,np.array([x]),np.array([y]))[0])
        if h<2.5 or h>hmax or s>30: continue
        if r.random()>np.exp(-h/55.)*1.1: continue
        if any((x-o[0])**2+(y-o[1])**2<(11+3*r.random())**2 for o in out): continue
        out.append((x,y,h,r.uniform(0,3.14),r.uniform(7,13),r.uniform(6,10),r.choice([1,2,2,3,3,4]),r.random(),r.random()))
    return out
def shore(bear,inland):
    # the first land met from the court along a bearing, then a little way in
    b=np.radians(bear); d=np.arange(700.,6000.,10.); h=bil(H,d*np.sin(b),d*np.cos(b)); k=d[np.argmax(h>3.)]+inland; return k*np.sin(b),k*np.cos(b)
# round 2: the far player is seen at bearings -17 to +4 in frames 0 to 80: no village there. West village at -29, the island at +14 to +32.
WV=shore(-29.,70.); print('west village at',np.round(WV))
houses=site(WV[0],WV[1],250,260,1,75)+site(-1500,2350,300,40,2,200)+site(700,1790,170,160,3,50)+site(1350,-300,380,90,4,220)+site(2450,2300,300,70,5,150)+site(-2300,1500,300,50,6,200)
churches=np.array([WV,(700.,1790.)])
houses=np.array(houses); clear=np.zeros((ny,nx))
for x,y,*_ in houses:
    i=int((x-X0)/CELL); j=int((y-Y0)/CELL); clear[max(0,j-1):j+2,max(0,i-1):i+2]=1
clear=blur(clear,1); forest*=1-np.clip(clear*2.2,0,1)*.7
np.savez_compressed('far/height.npz',H=H.astype(np.float32),lay=lay,forest=forest.astype(np.float32),rock=rock.astype(np.float32),slope=slope.astype(np.float32),clear=clear.astype(np.float32),flow=np.log10(FLOW+1).astype(np.float32),houses=houses,churches=churches)
# ---- checks: a shaded map, and the skyline of every layer as seen from the court
sun=np.array([.55,-.55,.63]); nrm=np.dstack([-gx,-gy,np.ones_like(H)]); nrm/=np.linalg.norm(nrm,axis=2)[...,None]; sh=np.clip(nrm@sun,0,1)
col=np.dstack([.25+.2*rock+.1*(1-forest),.32+.12*rock+.08*(1-forest),.18+.2*rock])*sh[...,None]; col[H<0]=(.15,.3,.45); col[clear>.3]=(.8,.5,.4)
Image.fromarray((np.clip(col,0,1)**.5*255).astype(np.uint8)[::-1]).save('far/check_map.png')
az=np.degrees(np.arctan2(X-EYE[0],Y-EYE[1])); d=np.hypot(X-EYE[0],Y-EYE[1]); el=np.degrees(np.arctan2(H+LAKE-EYE[2],d)); W=720; img=np.zeros((180,W,3),np.uint8)+np.array([150,180,220],np.uint8)
for L,c in((2,(120,140,170)),(1,(60,90,70)),(0,(40,70,40))):
    m=(lay==L)&(H>0); b=((az[m]+180)/360*W).astype(int)%W; top=np.full(W,-9.); np.maximum.at(top,b,el[m])
    for i in range(W):
        if top[i]>-9: img[max(0,int(150-top[i]*8)):150,i]=c
    print('layer',L,'az',az[m].min().round(1),az[m].max().round(1),'max el',el[m].max().round(2),'nearest',d[m].min().round(0))
img[150:]=(60,90,120); Image.fromarray(img).save('far/check_skyline.png')
print('grid',nx,ny,'H',H.min().round(1),H.max().round(1),'houses',len(houses),'sec',round(time.time()-t0,1))
