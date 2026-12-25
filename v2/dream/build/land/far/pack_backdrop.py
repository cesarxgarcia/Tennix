# Far picture, round 2 (system python): the four baked strips -> ONE backdrop panorama for the page, painted for the page's own grade.
# Everything here is worked out in the colours WANTED ON SCREEN (linear light), against the page's sky just above the ridge (#4b74ac);
# the last step turns that into the file to ship with the live agent's measured table (dream/page/tools/backdrop_predict.py, file_for).
# In the picture: the ridges with their air (paler by distance, always darker than the sky, no rim), a pale strand at every waterline,
# and the FAR WATER: a paler band with a soft mirror, wind lanes and sparkle, fading out downward into the page's own water.
# usage: python3 far/pack_backdrop.py [width 4096] [quality 80]
import sys,os,json; sys.dont_write_bytecode=True
sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools')
import numpy as np; from PIL import Image; from params import *; from backdrop_predict import screen_of, file_for
FAR=os.path.dirname(os.path.abspath(__file__))+'/'; W=int(sys.argv[1]) if len(sys.argv)>1 else 4096; Q=int(sys.argv[2]) if len(sys.argv)>2 else 80
A0=min(s[1] for s in STRIPS); A1=max(s[2] for s in STRIPS); ppd=W/(A1-A0); H=int(round((LAT[1]-LAT[0])*ppd/8))*8; Ws,Hs=STRIP_PX; SD=np.load(FAR+'strip_dist.npz')
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def unlin(l): return np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
def hx(s): return np.array([int(s.lstrip('#')[k:k+2],16) for k in (0,2,4)],float)
LUM=np.array([.2126,.7152,.0722])
SKY=lin(hx('#4b74ac')/255.)              # the page's sky just above the ridge, on screen (live/backdrop_grade.md 6.1)
AIR=np.array([.050,.104,.200])           # what the air adds, on screen, linear: 0.59 of the sky's brightness, blue
GAIN={'near':1.25,'mid':.85,'far':.33}   # the strips' own exposure -> sunlit forest at the brightness the page's near trees have on screen
SOFT={'near':.55,'mid':.75,'far':1.3}    # air softens: px of blur at the strip's own scale
def blur(a,sy,sx=None):
    sx=sy if sx is None else sx; p=a
    for ax,sig in ((0,sy),(1,sx)):
        if sig<=0: continue
        r=int(3*sig)+1; k=np.exp(-np.arange(-r,r+1)**2/(2*sig*sig)); k/=k.sum(); pad=[(0,0)]*p.ndim; pad[ax]=(r,r); q=np.pad(p,pad,mode='edge'); n=p.shape[ax]
        p=sum(w*np.take(q,np.arange(i,i+n),axis=ax) for i,w in enumerate(k))
    return p.astype(np.float32)
out=np.zeros((H,W,4),np.float32); dist=np.full((H,W),2e4,np.float32); lid=np.zeros((H,W),np.int8)-1
for li,want in enumerate(('far','mid','near')):
    for k,(name,a0,a1) in enumerate(STRIPS):
        if name!=want: continue
        a=np.asarray(Image.open(FAR+'strip%d.png'%k).convert('RGBA'),np.float32)/255.; rgb=a[...,:3].copy(); known=a[...,3]>.03; rgb[~known]=0
        for _ in range(12):
            # colour pushed outward under the clear parts, so soft edges never pick up black
            acc=np.zeros_like(rgb); cnt=np.zeros(known.shape,np.float32)
            for dy,dx in((0,1),(0,-1),(1,0),(-1,0)): acc+=np.roll(rgb*known[...,None],(dy,dx),(0,1)); cnt+=np.roll(known,(dy,dx),(0,1))
            new=(~known)&(cnt>0); rgb[new]=acc[new]/cnt[new][:,None]; known=known|new
        d=np.asarray(Image.fromarray(SD['D%d'%k]).resize((Ws,Hs),Image.BILINEAR)); T=np.exp(-d/HAZE_D)[...,None]
        Lt=lin(rgb)
        if name=='far':
            # the massif's bare rock against its forest is halved in contrast (7 km of air and the eye do that): a softer curve, same mean
            Lt=np.clip(Lt,0,None)**.6*.40
        # the air itself is paler the farther it is looked through (the low sky behind it): each ridge steps paler than the one before
        Ad=AIR[None,None,:]*(.80+.44*np.clip((d-5000.)/9000.,0,1))[...,None]
        L=Lt*GAIN[name]*T+Ad*(1-T)
        s=np.dstack([L*a[...,3:],a[...,3:]]); s=blur(s,SOFT[name])
        x0=int(round((a0-A0)*ppd)); x1=int(round((a1-A0)*ppd))
        r=np.dstack([np.asarray(Image.fromarray(s[...,c]).resize((x1-x0,H),Image.LANCZOS)) for c in range(4)]); r=np.clip(r,0,1); dd=np.asarray(Image.fromarray(d).resize((x1-x0,H),Image.BILINEAR))
        out[:,x0:x1]=r+out[:,x0:x1]*(1-r[...,3:]); m=r[...,3]>.5; dist[:,x0:x1]=np.where(m,dd,dist[:,x0:x1]); lid[:,x0:x1]=np.where(m,li,lid[:,x0:x1])
a=out[...,3]; rgb=np.where(a[...,None]>1e-3,out[...,:3]/np.maximum(a[...,None],1e-3),0)
rows=np.arange(H)[:,None]; EL=LAT[1]-(rows+.5)/H*(LAT[1]-LAT[0]); r_hor=int((LAT[1]+.06)/(LAT[1]-LAT[0])*H)
# holes: where a layer's hidden foot was culled and no nearer layer covers it, the land above runs down to the waterline
op=a>.5; top=np.where(op.any(0),op.argmax(0),H); bot=np.where(op.any(0),H-1-op[::-1].argmax(0),-1)
wl=np.array([np.median(bot[max(0,i-60):i+61][bot[max(0,i-60):i+61]>=0]) if (bot[max(0,i-60):i+61]>=0).any() else -1 for i in range(W)]).astype(int)
hole=(~op)&(rows>top[None,:])&(rows<=wl[None,:]); idx=np.where(op,rows,-1); last=np.maximum.accumulate(idx,axis=0); fill=np.take_along_axis(rgb,np.clip(last,0,H-1)[...,None].repeat(3,2),0)
rgb=np.where(hole[...,None],fill,rgb); a=np.where(hole,1.,a); print('holes filled px',int(hole.sum()))
op=a>.5; land=op.copy(); bot=np.where(op.any(0),H-1-op[::-1].argmax(0),r_hor-1); bot=np.maximum(bot,r_hor-1)
# colour bled past the skyline so that small copies of the picture do not pick up black (no rim: the same colour, clear)
c=rgb*op[...,None]; wgt=op.astype(np.float32)
for it in range(24):
    cs=sum(np.roll(c,d_,ax) for d_,ax in((1,0),(-1,0),(1,1),(-1,1))); ws=sum(np.roll(wgt,d_,ax) for d_,ax in((1,0),(-1,0),(1,1),(-1,1))); new=(wgt==0)&(ws>0); c[new]=cs[new]/ws[new][:,None]; wgt[new]=1
rgb=np.where(op[...,None],rgb,c)
# ---- the strand: a pale line of stone, shingle and quay at every waterline, in that shore's own air
shore_d=np.take_along_axis(dist,np.clip(bot,0,H-1)[None,:],0)[0]; Ts=np.exp(-shore_d/HAZE_D)[None,:,None]; rng=np.random.default_rng(11)
strand=(lin(hx('#b9ad9c')/255.)*.62*(1+.25*blur(rng.normal(0,1,(1,W,1)).astype(np.float32),0,3.)))*Ts+AIR*.85*(1-Ts)
has=land.any(0); k1=((rows==bot[None,:])|(rows==bot[None,:]-1))&has[None,:]; rgb=np.where(k1[...,None],rgb*.3+strand*.7,rgb)
# ---- the far water. Below each column's waterline (or the horizon where there is no land): pale where the wind ripples it, a soft
# mirror under the shores, darker toward the viewer; it fades out downward into the page's own water.
dep=np.clip(-EL,0.03,None); s_m=19.7/np.tan(np.radians(dep)); below=(rows-bot[None,:]).astype(np.float32); water=below>0
W_FAR=SKY*np.array([.90,.87,.80]); W_NEAR=np.array([.040,.100,.215])
t=np.clip((dep-.25)/1.9,0,1); t=t*t*(3-2*t); base=W_FAR*(1-t)[...,None]+W_NEAR*t[...,None]
NV=280; n1=blur(rng.normal(0,1,(NV,W)).astype(np.float32),2.2,140.); n2=blur(rng.normal(0,1,(NV,W)).astype(np.float32),1.1,45.); n1/=n1.std(); n2/=n2.std()
vi=np.clip(s_m/15.,0,NV-1.001)[:,0]; i0=vi.astype(int); f=(vi-i0)[:,None]; lanes=(.65*(n1[i0]*(1-f)+n1[i0+1]*f)+.5*(n2[i0]*(1-f)+n2[i0+1]*f))*np.clip((4300-s_m)/2500,0,1)
rip=np.clip(.5+.55*lanes,0,1)            # 1 = rippled (pale, no mirror), 0 = slick (mirror)
src=np.clip(2*bot[None,:]-rows,0,H-1); mir=np.take_along_axis(rgb,src[...,None].repeat(3,2),0); mland=np.take_along_axis(land,src,0)
mir=np.where(mland[...,None],mir,SKY*.9); sm=np.zeros_like(mir)
for sg,(b0,b1) in ((1.2,(0,6)),(2.6,(6,16)),(5.,(16,999))):
    bl=blur(mir,sg,.6); kk=(below>b0)&(below<=b1); sm=np.where(kk[...,None],bl,sm)
wm=.86*np.exp(-np.clip(below-1,0,None)/(1.3*ppd))*(1-.7*rip)*mland
wat=base*(1+.16*lanes[...,None]); wat=wat*(1-wm[...,None])+sm*.82*wm[...,None]
sp=rng.random((H,W)); glit=(sp>.985)&(lanes>.9)&(dep>.12)&(dep<1.3); glit=blur(glit.astype(np.float32)[...,None],0,1.6)[...,0]; wat=wat+SKY*1.1*np.clip(glit*2.2,0,1)[...,None]
dark=np.exp(-np.clip(below-1,0,None)/1.4)*has[None,:]; wat=wat*(1-.45*dark[...,None])
wa=np.clip((2.15-dep)/.7,0,1)*np.clip((A1-3-(A0+(np.arange(W)+.5)/ppd))/3.,0,1)[None,:]*np.clip(((np.arange(W)+.5)/ppd-1)/3.,0,1)[None,:]
wa=np.broadcast_to(wa,(H,W))*water; rgb=np.where(water[...,None],wat,rgb); a=np.where(water,wa,a); lid=np.where(water&(wa>.5),3,lid)
scr=np.clip(unlin(np.clip(rgb,0,1))*255,0,255)
# ---- the file that gives these colours on the page
fil,off=file_for(scr); print('wanted screen colours the page cannot show exactly (off by more than 3/255): %.3f%% of the picture, worst %.1f'%(100*float(((off>3)&(a>.5)).mean()),float(off[a>.5].max())))
g=fil.mean(-1)[a>.5]; print('file greys min %.0f max %.0f (keep inside 17 to 234)'%(g.min(),g.max()))
al=(np.clip(a,0,1)*255+.5).astype(np.uint8); im=Image.fromarray(np.dstack([(fil+.5).astype(np.uint8),al])); im.save(FAR+'backdrop.png'); im.save(FAR+'backdrop.webp',quality=Q,method=6,exact=True)
ims=Image.fromarray(np.dstack([(scr+.5).astype(np.uint8),al])); ims.save(FAR+'backdrop_screen.png'); ims.resize((W//2,H//2),Image.LANCZOS).save(FAR+'backdrop_half.png')
back=screen_of(np.asarray(Image.open(FAR+'backdrop.webp').convert('RGBA'),float)[...,:3])
bg=Image.new('RGB',(W,H),tuple(int(v) for v in hx('#4b74ac'))); fg=Image.fromarray(np.dstack([np.clip(back,0,255).astype(np.uint8),al])); bg.paste(fg,(0,0),fg); bg.save(FAR+'backdrop_view.png'); bg.resize((W//2,H//2),Image.LANCZOS).save(FAR+'backdrop_view.jpg',quality=90)
# ---- numbers, read on what the page will show (the shipped webp through the measured table), per layer
def lab(c):
    l=lin(c/255.); X=l@np.array([.4124,.3576,.1805])/.9505; Y=l@LUM; Z=l@np.array([.0193,.1192,.9505])/1.089; f=lambda t:np.where(t>.008856,np.cbrt(t),7.787*t+16/116.); return 116*f(Y)-16,500*(f(X)-f(Y)),200*(f(Y)-f(Z))
ys=float(SKY@LUM); N={}
for nm,sel in (('far ridges beyond 11 km',(lid==0)&(dist>11000)),('far massif 5 to 10 km',(lid==0)&(dist<=10000)),('west shore and island 1.7 to 3.5 km',lid==1),('east ridge 1.3 to 3.9 km',lid==2),('far water',lid==3)):
    if sel.sum()<50: continue
    p=back[sel]; l=lin(p/255.); y=l@LUM; d_,b_=np.percentile(y,[8,92]); m=l.mean(0); ms=unlin(m)*255; L_,a_,b2=lab(ms[None,:])
    N[nm]=dict(px=int(sel.sum()),mean='#%02x%02x%02x'%tuple(int(round(v)) for v in ms),lum_over_sky=round(float(m@LUM)/ys,3),contrast=round(float((b_-d_)/(b_+d_)),3),blue_share=round(float(m[2]/m.sum()),3),chroma=round(float(np.hypot(a_,b2)[0]),1)); print(nm,N[nm])
J={'id':'far_picture','file':'backdrop.webp','size':[W,H],'bytes':os.path.getsize(FAR+'backdrop.webp'),'reflect':True,'far':True,'fog':False,
 'eye_page':[EYE[0],EYE[2],-EYE[1]],'bearing_deg':[A0,A1],'bearing_note':'0 = the page\'s -z (from the near player toward the lake), positive toward +x; picture x runs linearly in bearing, left edge = first number',
 'elev_deg':[LAT[0],LAT[1]],'elev_note':'picture y runs linearly in elevation; bottom row = first number; the horizon of the water is at -0.06',
 'px_per_deg':ppd,'alpha':'sky is clear (alpha 0), colour bled 24 px past the skyline. ROUND 2: the far water IS in the picture, from each shore down to elevation -1.45 (opaque), fading to clear at -2.15: draw the picture OVER the page\'s water (order: sky, water, far picture, near things)',
 'colour':'painted for the page\'s grade with live/backdrop_grade.json: draw as round 1 did (unlit, file colours, no film curve, no fog). On screen it then shows the colours in backdrop_screen.png',
 'sky_assumed_on_screen':'#4b74ac','on_screen':N,
 'layers':'far ridge behind the gap 12-14 km, far massif 6-9 km, west shore ridge 1.8-3.5 km with a village at bearing -29, an island with a village and church at bearing +14 to +32 (1.8 km), east ridge 1.3-3.9 km from bearing +40'}
json.dump(J,open(FAR+'backdrop.json','w'),indent=1); print('backdrop',W,H,'webp q%d'%Q,J['bytes'],'bytes; bearings',A0,A1,'elev',LAT,'px/deg %.2f'%ppd)
