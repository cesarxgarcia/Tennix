# The fence's wire through the loop's own cameras (dream/layout/cams.json), drawn the way a graphics card would: each fence plane is one quad with the tiling
# picture, looked up with mip levels (and the card's stretch filter, up to 16 taps), then either BLENDED (tex/fence_weave_blend_mips.png) or CUT at one half
# (tex/fence_weave_test_mips.png). "truth" = level 0 sampled 16 times a pixel. The background is a plain stand-in (sky, ridge, lake, terrace), placed by direction.
# python3 wire_cams.py  -> stills/wire_f000.jpg ... (100% crops), stills/wire_full_f000.png (the blended frame, 1400 x 787), tex/wire_cams.json
import sys,os,json; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from PIL import Image, ImageDraw
H=os.path.dirname(os.path.abspath(__file__)); T=3.0475/6; R0=256; RW=9.145; RL=18.285; FH=3.0; W_,H_=1400,787
def chain(f):
    a=np.asarray(Image.open(H+'/tex/'+f).convert('RGBA'),float)/255; out=[]; x=0; n=R0
    while n>=1: out.append(a[:n,x:x+n]); x+=n; n//=2
    return out
BL=chain('fence_weave_blend_mips.png'); TS=chain('fence_weave_test_mips.png')
def bil(t,u,v):
    n=t.shape[0]; x=(u%1)*n-.5; y=((1-v)%1)*n-.5; x0=np.floor(x).astype(int); y0=np.floor(y).astype(int); fx=(x-x0)[...,None]; fy=(y-y0)[...,None]
    g=lambda yy,xx:t[yy%n,xx%n]; return (g(y0,x0)*(1-fx)+g(y0,x0+1)*fx)*(1-fy)+(g(y0+1,x0)*(1-fx)+g(y0+1,x0+1)*fx)*fy
def tri(ch,u,v,lam):
    lam=np.clip(lam,0,len(ch)-1); l0=np.floor(lam).astype(int); f=lam-l0; o=np.zeros(u.shape+(4,))
    for L in np.unique(l0):
        m=l0==L; a=bil(ch[L],u[m],v[m]); b=bil(ch[min(L+1,len(ch)-1)],u[m],v[m]); o[m]=a*(1-f[m][:,None])+b*f[m][:,None]
    return o
def camrays(q,sub=1,shift=(0.,0.),rows=None):
    x,y,z,w=q['quat']; R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    th=np.tan(np.radians(q['fov'])/2); r0,r1=rows if rows else (0,H_); jj,ii=np.meshgrid((np.arange(r0*sub,r1*sub)+.5)/sub+shift[1],(np.arange(W_*sub)+.5)/sub+shift[0],indexing='ij')
    d=np.stack([(ii/W_*2-1)*th*W_/H_,(1-jj/H_*2)*th,-np.ones_like(ii)],-1)@R.T; return np.array(q['pos']),d
def background(p,d):
    el=np.degrees(np.arcsin(d[...,1]/np.linalg.norm(d,axis=-1))); az=np.arctan2(d[...,0],-d[...,2]); o=np.zeros(d.shape)
    sky=np.array([.42,.58,.78])+(np.array([.80,.87,.92])-np.array([.42,.58,.78]))*np.clip(1-el/40,0,1)[...,None]**2; o[:]=sky
    r2=6+3.5*np.sin(az*3+1)+1.5*np.sin(az*11); o=np.where((el<r2)[...,None],np.array([.52,.63,.73]),o); r1=3+2.5*np.sin(az*5+2)+1*np.sin(az*17); o=np.where((el<r1)[...,None],np.array([.33,.44,.52]),o)
    t=np.where(d[...,1]<-1e-6,(-18-p[1])/np.minimum(d[...,1],-1e-6),np.inf); o=np.where((el<-.38)[...,None],np.array([.40,.58,.68])*(1+.03*np.sin(np.log(np.maximum(t,1))*60))[...,None],o)
    t0=np.where(d[...,1]<-1e-6,(0-p[1])/np.minimum(d[...,1],-1e-6),np.inf); gx=p[0]+t0*d[...,0]; gz=p[2]+t0*d[...,2]; on=(gx>-13.6)&(gx<13.0)&(gz>-19.4)&(gz<40)&np.isfinite(t0)
    court=(np.abs(gx)<RW)&(np.abs(gz)<RL); o=np.where(on[...,None],np.where(court[...,None],np.array([.72,.42,.30]),np.array([.62,.58,.50])),o)
    return np.clip(o,0,1),(el<-.38)&~on
PL=[('x',RW),('x',-RW),('z',RL),('z',-RL)]
def hits(p,d):                                                                      # for each fence plane: distance, place on it in tiles, valid
    out=[]
    for ax,c in PL:
        i=0 if ax=='x' else 2; k=2 if ax=='x' else 0; t=(c-p[i])/np.where(np.abs(d[...,i])<1e-9,1e-9,d[...,i]); y=p[1]+t*d[...,1]; s=p[k]+t*d[...,k]; ok=(t>.05)&(y>.04)&(y<FH)&(np.abs(s)<(RL if ax=='x' else RW)); out.append((np.where(ok,t,np.inf),s/T,y/T,ok))
    return out
def layer(ch,u,v,mode,ok):
    if mode=='truth': return bil(ch[0],u,v)*ok[...,None]
    ux,vx=np.gradient(u,axis=1),np.gradient(v,axis=1); uy,vy=np.gradient(u,axis=0),np.gradient(v,axis=0); lx=np.hypot(ux,vx); ly=np.hypot(uy,vy); mj=np.maximum(lx,ly); mn=np.maximum(np.minimum(lx,ly),1e-9)
    N=np.clip(np.ceil(mj/mn),1,16); lam=np.log2(np.maximum(mj/N*R0,1e-9)); xm=lx>=ly; au=np.where(xm,ux,uy); av=np.where(xm,vx,vy); o=np.zeros(u.shape+(4,)); wsum=np.zeros(u.shape)
    for n in np.unique(N):
        m=(N==n)&ok
        if not m.any(): continue
        acc=0
        for k in range(int(n)): f=(k+.5)/n-.5; acc=acc+tri(ch,u[m]+au[m]*f,v[m]+av[m]*f,lam[m])
        o[m]=acc/n
    return o*ok[...,None]
def frame(q,mode,shift=(0.,0.)):
    if mode=='truth':
        S=4; out=np.zeros((H_,W_,3)); cov=np.zeros((H_,W_))
        for r0 in range(0,H_,60):
            r1=min(H_,r0+60); p,d=camrays(q,S,shift,(r0,r1)); B,_=background(p,d); hs=hits(p,d); tt=np.stack([h[0] for h in hs]); order=np.argsort(-tt,axis=0); L=[bil(BL[0],h[1],h[2])*h[3][...,None] for h in hs]; LL=np.stack(L); c=B.copy(); cv=np.zeros(B.shape[:2])
            for k in range(4): l=np.take_along_axis(LL,order[k][None,...,None],0)[0]; a=l[...,3:4]; c=c*(1-a)+l[...,:3]*a; cv=1-(1-cv)*(1-a[...,0])
            out[r0:r1]=c.reshape(r1-r0,S,W_,S,3).mean((1,3)); cov[r0:r1]=cv.reshape(r1-r0,S,W_,S).mean((1,3))
        return out,cov
    p,d=camrays(q,1,shift); B,_=background(p,d); hs=hits(p,d); tt=np.stack([h[0] for h in hs]); order=np.argsort(-tt,axis=0); ch=BL if mode=='blend' else TS; LL=np.stack([layer(ch,h[1],h[2],mode,h[3]) for h in hs]); c=B.copy(); cv=np.zeros(B.shape[:2])
    for k in range(4):
        l=np.take_along_axis(LL,order[k][None,...,None],0)[0]; a=l[...,3:4] if mode=='blend' else (l[...,3:4]>.5).astype(float); c=c*(1-a)+l[...,:3]*a; cv=1-(1-cv)*(1-a[...,0])
    return c,cv
C=json.load(open(H+'/../layout/cams.json')); res=[]; lum=lambda a:a@np.array([.2126,.7152,.0722])
CROPS={0:[('right fence, near bays',1020,300,1400,560),('far fence over the lake',250,330,630,590)],10:[('right fence',1020,250,1400,510),('far fence',380,330,760,590)],40:[('far fence',500,330,880,590),('left fence',0,300,380,560)]}
for f in(0,10,40):
    q=C['frames'][f]; p,d=camrays(q); B,lake=background(p,d); out={}
    for mode in('truth','blend','test'):
        im,cv=frame(q,mode); im2,_=frame(q,mode,(.37,.21)); B2,_=background(*camrays(q,1,(.37,.21))); out[mode]=im; m=cv>.002 if mode!='test' else out_cv>.002
        if mode=='truth': out_cv=cv; m=cv>.002
        dark=float(1-(lum(im)[m].mean()/lum(B)[m].mean())); crawl=float((np.abs(im2-im).mean(-1)[m].mean()-np.abs(B2-B).mean(-1)[m].mean())*255); ml=m&lake; dl=float(1-(lum(im)[ml].mean()/lum(B)[ml].mean())) if ml.any() else None
        res.append(dict(frame=f,mode=mode,px_behind_fence=int(m.sum()),darkening_pct=round(dark*100,2),darkening_over_lake_pct=None if dl is None else round(dl*100,2),crawl_0_255=round(crawl,2))); print(res[-1])
    Image.fromarray((out['blend']*255+.5).astype(np.uint8)).save(H+'/stills/wire_full_f%03d.png'%f)
    rows=[]
    for name,x0,y0,x1,y1 in CROPS[f]: rows.append(np.concatenate([out[m][y0:y1,x0:x1] for m in('truth','blend','test')],1))
    sh=Image.fromarray((np.concatenate(rows,0)*255+.5).astype(np.uint8)); dr=ImageDraw.Draw(sh)
    for r,(name,x0,y0,x1,y1) in enumerate(CROPS[f]):
        for c,lab in enumerate(('what a camera sees (16 samples a pixel)','BLENDED, blend mips (use this)','cut at one half, made mips (fallback)')): dr.rectangle([c*(x1-x0),r*(y1-y0),c*(x1-x0)+330,r*(y1-y0)+13],fill=(0,0,0)); dr.text((c*(x1-x0)+3,r*(y1-y0)+1),'f%d %s: %s'%(f,name,lab),fill=(255,255,255))
    sh.save(H+'/stills/wire_f%03d.jpg'%f,quality=94)
json.dump(res,open(H+'/tex/wire_cams.json','w'),indent=1)
