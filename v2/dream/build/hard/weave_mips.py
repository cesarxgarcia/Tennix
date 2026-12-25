# From the photographed weave to the fence's textures: painted-wire colour, a mip chain made by hand so the wire neither vanishes nor
# crawls when it gets thinner than a pixel, a normal map; then a test: the panel drawn the way a graphics card draws it, at 5, 15 and 40 m.
# python3 weave_mips.py   -> tex/fence_weave.png (level 0), tex/fence_weave_test_mips.png (all levels in a row), tex/fence_weave_n.jpg, stills/weave_test.jpg, tex/weave_test.json
import sys,os,json; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from PIL import Image
H=os.path.dirname(os.path.abspath(__file__)); T=3.0475/6; R0=256; WIRE=2.8; rg=np.random.default_rng(4)
raw=np.asarray(Image.open(H+'/tex/weave_raw_ao.png')).astype(np.float64)/255; nr=np.asarray(Image.open(H+'/tex/weave_raw_nrm.png')).astype(np.float64)/255
def box(a,k): s=a.shape; return a.reshape(s[0]//k,k,s[1]//k,k,*s[2:]).mean((1,3))
def pnoise(n,lo,hi,seed):                                                         # noise that repeats over the tile: white noise with only some wavelengths kept
    w=np.random.default_rng(seed).standard_normal((n,n)); f=np.fft.fft2(w); fx=np.fft.fftfreq(n)*n; k=np.hypot(*np.meshgrid(fx,fx)); f*=(k>=lo)&(k<=hi); o=np.real(np.fft.ifft2(f)); return (o-o.min())/(o.max()-o.min())
def uni(a): r=np.argsort(np.argsort(a.ravel())); return (r/(a.size-1)).reshape(a.shape)
# ---- colour: green plastic-coated wire, chalked by the sun in patches, dark where one wire lies on the next, a little rust at some knuckles
cov=raw[...,3]; ao=raw[...,0]; n2=2048
g0=np.array([.030,.062,.038]); chalk=np.array([.105,.150,.118]); rust=np.array([.13,.065,.03])   # the look study: the veil is the tint #1a2a1c, posts #102013: dark green, never grey
m1=uni(pnoise(n2,1,6,1)); m2=uni(pnoise(n2,8,60,2)); sp=uni(pnoise(n2,3,14,3))
c=g0[None,None]*(.82+.36*m2[...,None]); k=np.clip((m1-.55)/.35,0,1)[...,None]*.55; c=c*(1-k)+chalk*k
kn=np.clip((.93-ao)/.25,0,1)*np.clip((sp-.80)/.12,0,1); c=c*(1-kn[...,None]*.8)+rust*kn[...,None]*.8                     # rust only where wires touch, and only here and there
c*=(.42+.58*np.clip(ao,0,1)**1.3)[...,None]
# ---- levels: true cover of every texel at every size
C=[box(cov,n2//R0)]; RGB=[box(c*cov[...,None],n2//R0)/np.maximum(C[0],1e-4)[...,None]]
mean=(c*cov[...,None]).sum((0,1))/cov.sum(); RGB[0]=np.where(C[0][...,None]>.02,RGB[0],mean)
# colour bleeds outward from the wire, so no pale or dark rim shows where the cover fades
for _ in range(6):
    known=C[0]>.02; acc=np.zeros_like(RGB[0]); wt=np.zeros(C[0].shape)
    for dy,dx in((0,1),(0,-1),(1,0),(-1,0)): acc+=np.roll(RGB[0]*known[...,None],(dy,dx),(0,1)); wt+=np.roll(known,(dy,dx),(0,1))
    break
while C[-1].shape[0]>1: C.append(box(C[-1],2)); RGB.append(box(RGB[-1],2))
true=float(C[0].mean())
def bil(a,u,v):                                                                   # one level read the way a card reads it: four texels blended, wrapping
    n=a.shape[0]; x=u*n-.5; y=(1-v)*n-.5; x0=np.floor(x).astype(int); y0=np.floor(y).astype(int); fx=(x-x0)[...,None] if a.ndim==3 else x-x0; fy=(y-y0)[...,None] if a.ndim==3 else y-y0
    g=lambda yy,xx:a[yy%n,xx%n]; return (g(y0,x0)*(1-fx)+g(y0,x0+1)*fx)*(1-fy)+(g(y0+1,x0)*(1-fx)+g(y0+1,x0+1)*fx)*fy
def a2c(a):                                                                       # three.js with alphaTest 0.5 and alphaToCoverage on, four samples a pixel: the edge is sharpened to a pixel, then cover goes in quarters
    fw=np.abs(np.gradient(a,axis=1))+np.abs(np.gradient(a,axis=0)); e=np.clip((a-.5)/np.maximum(fw,1e-5),0,1); e=e*e*(3-2*e); return np.round(e*4)/4
def shown(a,mode='a2c'):                                                          # the share of the surface drawn when this level is on screen at about one texel a pixel
    n=a.shape[0]; m=max(96,int(n/1.19)); q=(np.arange(m)+.5)/m*(m*1.19/n); u,v=np.meshgrid(q,q); b=bil(a,u,v); return float(a2c(b).mean() if mode=='a2c' else (b>.5).mean())
def level(L,gain=1.0):
    c_=C[L]; n=c_.shape[0]; w=WIRE/(T/R0*1000)/2**L
    if n<4: return np.zeros_like(c_),0,0
    d=0 if w>=1.5 else min(.62,.62*(1.5-w)/1.2); M=uni(pnoise(n,n/5,n,40+L)) if n>=16 else rg.random((n,n)); lo,hi=.2,40.
    f=lambda s:np.clip(s*c_/max(c_.max(),1e-6)*.5+(d*(M-.5) if d else 0)+ (0 if d else 0),0,1)
    tgt=true*gain
    for _ in range(40):
        s=(lo+hi)/2
        if shown(f(s))<tgt: lo=s
        else: hi=s
    return f(s),d,s
A=[]; info=[]
for L in range(len(C)):
    a,d,s=level(L,1.0); A.append(a); info.append(dict(level=L,size=C[L].shape[0],texel_mm=round(T/C[L].shape[0]*1000,2),wire_texels=round(WIRE/(T/C[L].shape[0]*1000),2),true_cover=round(float(C[L].mean()),4),naive_shown=round(shown(C[L],'test'),4),made_shown=round(shown(A[-1]),4),made_shown_test=round(shown(A[-1],'test'),4),dither=round(d,3)))
naive=[c_ for c_ in C]
# the chain for BLENDING (the one to use): each level's true cover, thinned a little with distance, and from 16 px down only the mean:
# far off the wire is a faint even veil (the photos: 7% darker behind the mesh), with no pattern left to crawl or beat against the pixels
FADE=[float(np.clip(1-.1*(L-1),.5,1)) for L in range(len(C))]; KEEP=[1,1,1,.5]+[0]*len(C)
P=[FADE[L]*(KEEP[L]*C[L]+(1-KEEP[L])*true) for L in range(len(C))]
rgba=lambda L,al:np.concatenate([np.clip(RGB[L],0,1)**(1/2.2),al[L][...,None]],-1)
Image.fromarray((rgba(0,P)*255+.5).astype(np.uint8)).save(H+'/tex/fence_weave.png',optimize=True)   # level 0 as true cover: the picture inside fence.glb, for BLENDING
strip=np.zeros((R0,sum(a.shape[0] for a in A),4),np.uint8); x=0
for L,a in enumerate(A): n=a.shape[0]; strip[:n,x:x+n]=(rgba(L,A)*255+.5).astype(np.uint8); x+=n
Image.fromarray(strip).save(H+'/tex/fence_weave_test_mips.png',optimize=True)
nn=box(nr[...,:3]*2-1,n2//R0); nn/=np.maximum(np.linalg.norm(nn,axis=-1,keepdims=True),1e-6); nn=np.where(C[0][...,None]>.03,nn,np.array([0,0,1.])); Image.fromarray(((nn*.5+.5)*255+.5).astype(np.uint8)).save(H+'/tex/fence_weave_n.png',optimize=True)
plain=np.zeros_like(strip); x=0
for L,a in enumerate(P): n=a.shape[0]; plain[:n,x:x+n]=(rgba(L,P)*255+.5).astype(np.uint8); x+=n
Image.fromarray(plain).save(H+'/tex/fence_weave_blend_mips.png',optimize=True)
# ---- the test. A camera 900 px tall with a 35 degree view; the panel square-on at 5, 15, 40 m, and once seen along its length
VF=35; HPX=900; pa=2*np.tan(np.radians(VF/2))/HPX; W_,H_=288,216
def bg(w,h):                                                                       # something bright and varied to look at through the wire: sky, far shore, lake, hedge
    y=np.linspace(0,1,h)[:,None]*np.ones((1,w)); x=np.linspace(0,1,w)[None]*np.ones((h,1)); o=np.zeros((h,w,3))
    sky=np.array([.62,.76,.93])*(1-y[...,None]*.5)+np.array([.9,.93,.96])*y[...,None]*.5; mt=np.array([.42,.52,.60]); lake=np.array([.45,.62,.74]); hedge=np.array([.16,.30,.14])
    ridge=.34+.07*np.sin(x*9)+.03*np.sin(x*31+1); o[:]=sky; o=np.where((y>ridge)[...,None],mt*(1+.15*np.sin(x*80+y*40)[...,None]),o); o=np.where((y>.55)[...,None],lake*(1+.04*np.sin(y*300+x*8)[...,None]),o); o=np.where((y>.80+.02*np.sin(x*40))[...,None],hedge*(1+.3*np.sin(x*160)*np.sin(y*190))[...,None],o); return np.clip(o,0,1)
def rays(view,d,sub=1,shift=0.):                                                   # where each pixel (or part of one) meets the panel, in tiles
    jj,ii=np.meshgrid((np.arange(H_*sub)+.5)/sub-H_/2,(np.arange(W_*sub)+.5)/sub-W_/2,indexing='ij'); dx=ii*pa; dy=-jj*pa
    if view=='square': X=dx*d+shift; Y=dy*d+1.5; return X/T,Y/T,np.ones_like(X,bool)
    a=np.radians(14); dirx=np.cos(a)*dx+np.sin(a); dirz=-np.sin(a)*dx+np.cos(a); t=d/np.maximum(dirx,1e-6); Z=t*dirz+shift; Y=1.6+t*dy; ok=(dirx>1e-3)&(Y>0)&(Y<3.0); return Z/T,Y/T,ok   # eye 1.6 m up, d metres from the fence, looking 14 degrees toward it
def lod(u,v):
    du=np.hypot(np.gradient(u,axis=1),np.gradient(v,axis=1)); dv=np.hypot(np.gradient(u,axis=0),np.gradient(v,axis=0)); return np.log2(np.maximum(np.maximum(du,dv)*R0,1e-9))
def tri(ch,u,v,lam):                                                               # two neighbouring levels blended, as cards do
    lam=np.clip(lam,0,len(ch)-1); l0=np.floor(lam).astype(int); f=lam-l0; o=np.zeros(u.shape+ch[0].shape[2:])
    for L in np.unique(l0):
        m=l0==L; a=bil(ch[L],u[m],v[m]); b=bil(ch[min(L+1,len(ch)-1)],u[m],v[m]); ff=f[m][...,None] if a.ndim==2 else f[m]; o[m]=a*(1-ff)+b*ff
    return o
def draw(view,d,mode,shift=0.):
    B=bg(W_,H_)
    if mode=='truth':
        S=6; u,v,ok=rays(view,d,S,shift); a=bil(C[0],u,v)*ok; col=bil(RGB[0],u,v); a=a.reshape(H_,S,W_,S).mean((1,3)); col=(col*1).reshape(H_,S,W_,S,3).mean((1,3)); return B*(1-a[...,None])+col**(1/2.2)*a[...,None]
    ch=naive if mode=='naive' else P if mode=='blend' else A; u,v,ok=rays(view,d,1,shift); lam=lod(u,v); a=tri(ch,u,v,lam)*ok; col=tri(RGB,u,v,lam)**(1/2.2)
    if mode=='blend': pass                                                           # drawn after everything solid, mixed in by its cover
    elif mode.endswith('a2c'): a=a2c(a)
    else: a=(a>.5).astype(float)
    return B*(1-a[...,None])+col*a[...,None]
modes=[('truth','what a camera sees'),('naive','plain mips, test'),('made','made mips, test'),('made_a2c','made mips, coverage 4x'),('blend','blend mips, blended')]; cases=[('square',5),('square',15),('square',40),('along',6)]
rows=[]; res=[]
for view,d in cases:
    row=[]; B=bg(W_,H_); sh=.37*pa*(d if view=='square' else 12)
    for mname,_ in modes:
        f0=draw(view,d,mname); f1=draw(view,d,mname,sh); row.append(f0); veil=float(np.abs(f0-B).mean()*255); crawl=float(np.abs(f1-f0).mean()*255); res.append(dict(view=view,d=d,mode=mname,veil=round(veil,2),crawl=round(crawl,2)))
    rows.append(np.concatenate(row,1))
im=Image.fromarray((np.concatenate(rows,0)*255+.5).astype(np.uint8)); from PIL import ImageDraw; dr=ImageDraw.Draw(im)
for r_,(view,d) in enumerate(cases):
    for c_,(mn,lab) in enumerate(modes): dr.rectangle([c_*W_,r_*H_,c_*W_+215,r_*H_+13],fill=(0,0,0)); dr.text((c_*W_+3,r_*H_+1),('%d m: ' % d if view=='square' else 'along, 6 m off: ')+lab,fill=(255,255,255))
im.save(H+'/stills/weave_test.png'); im.convert('RGB').save(H+'/stills/weave_test.jpg',quality=93)
json.dump(dict(true_cover=true,fade=FADE,keep_pattern=KEEP[:len(C)],levels=info,test=res,camera=dict(vfov=VF,height_px=HPX)),open(H+'/tex/weave_test.json','w'),indent=1)
for i in info: print(i)
for r_ in res: print(r_)
print('bytes',{f:os.path.getsize(H+'/tex/'+f) for f in('fence_weave.png','fence_weave_test_mips.png','fence_weave_blend_mips.png','fence_weave_n.png')})
