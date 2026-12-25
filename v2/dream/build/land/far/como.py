# Far picture, "Como" variants (system python, no Blender): one big purple-blue massif with a light snow cap, a lower shoulder,
# a paler further ridge behind a V-gap of sky, a hazed far shore with a thin village strip, one green hill with villas at 1.2 km.
# Soft, simple, large shapes: an analytic height field (elliptical cones with spurs), looked at from the page's eye column by
# column, coloured in the colours WANTED ON SCREEN (against the page's sky #4b74ac) and turned into the file with the live
# agent's table (dream/page/tools/backdrop_predict.py file_for). Same bearings and elevations as round 2's backdrop.webp.
# A = backdrop_como_a.webp; B = the same plus a pale warm horizon veil in the picture's own alpha (gone by 6 degrees up).
# The baked light on the far faces comes from the page sun's side but 48 degrees up (the page's sun is 75: too flat for relief).
# usage: python3 far/como.py [quality 80]
import sys,os,json,time; sys.dont_write_bytecode=True
sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools')
import numpy as np; from PIL import Image; from backdrop_predict import screen_of, file_for
FAR=os.path.dirname(os.path.abspath(__file__))+'/'; Q=int(sys.argv[1]) if len(sys.argv)>1 else 80
W=4096; A0,A1=-62.,138.; LAT=(-2.2,16.6); ppd=W/(A1-A0); H=384; SS=2; HS=H*SS; DROP=19.7; t00=time.time()
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def unlin(l): return np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
def hx(s): return lin(np.array([int(s.lstrip('#')[k:k+2],16) for k in (0,2,4)],float)/255.)
def blur(a,sy,sx=None):
    sx=sy if sx is None else sx; p=a
    for ax,sig in ((0,sy),(1,sx)):
        if sig<=0: continue
        r=int(3*sig)+1; k=np.exp(-np.arange(-r,r+1)**2/(2*sig*sig)); k/=k.sum(); pad=[(0,0)]*p.ndim; pad[ax]=(r,r); q=np.pad(p,pad,mode='edge'); n=p.shape[ax]
        p=sum(w*np.take(q,np.arange(i,i+n),axis=ax) for i,w in enumerate(k))
    return p.astype(np.float32)
rng=np.random.default_rng(5); G=rng.random((512,512)).astype(np.float32)
def noise(x,y,lam,o=0.):
    u=x/lam+o*37.; v=y/lam+o*61.; i=np.floor(u); j=np.floor(v); fu=(u-i).astype(np.float32); fv=(v-j).astype(np.float32); fu=fu*fu*(3-2*fu); fv=fv*fv*(3-2*fv)
    i=i.astype(np.int64)%512; j=j.astype(np.int64)%512; i1=(i+1)%512; j1=(j+1)%512
    return ((G[j,i]*(1-fu)+G[j,i1]*fu)*(1-fv)+(G[j1,i]*(1-fu)+G[j1,i1]*fu)*fv)*2-1
# (group, bearing, distance, height above the lake, radius across the view, radius along it, power, spur, lobes, phase)
CONES=[(0, 14,10200,2150,4600,5200,.95,.15,13,.3),(0, 25,10000,2000,4200,5200,.95,.15,12,1.1),(0, 35, 9700,1650,3600,4900,.95,.14,11,2.0),(0, 45, 9300,1250,3000,4500,.95,.14,10,2.6),(0,-12, 8500,1330,3500,4000,1.,.15,11,.7),
 (1,-40,12500,1550,4700,5000,1.1,.14,7,1.9),(1,-62,14000,1350,5000,5000,1.1,.14,7,.2),
 (2, 78,17000,2150,7500,6500,1.1,.14,8,.9),(2,101,16000,1550,6000,6000,1.1,.14,7,2.2),(2,126,15000,1150,6000,5500,1.1,.14,7,.5),(2, 60,24000,620,7000,5000,1.,.05,6,1.),
 (3, 92,3300,210,1500,1100,.9,.08,6,.4),(3,117,2700,240,1400,1100,.9,.08,6,1.3),(3,138,2300,210,1300,1000,.9,.08,6,2.5),
 (4, 43,1200,85,360,330,.75,.05,5,.6)]
NG=5
def trees(x,n): return np.clip((noise(x,n,70.,.2)+.5*noise(x,n,28.,.9)+.08)*4.,0,1)
def Hf(x,n,groups=False):
    acc=[None]*NG
    for (g,b,d,h,Rt,Rr,p,sp,lo,ph) in CONES:
        br=np.radians(b); dx=x-d*np.sin(br); dn=n-d*np.cos(br); t=(dx*np.cos(br)-dn*np.sin(br))/Rt; r=(dx*np.sin(br)+dn*np.cos(br))/Rr
        rho=np.sqrt(t*t+r*r); th=np.arctan2(t,r)+.9*noise(x,n,.45*Rt,ph)+.25*noise(x,n,.15*Rt,ph+.5); q=(lo*th/6.2832+ph)%1.; rho=rho/(1+sp*(4*np.abs(q-.5)-1)*np.minimum(1,2.5*rho))
        hh=(h*np.clip(1-rho,0,1)**p)**6; acc[g]=hh if acc[g] is None else acc[g]+hh
    hs=[a**(1/6.) for a in acc]
    for g,(l1,l2) in enumerate(((2600,1000),(2600,1000),(3200,1300),(700,280),(160,60))): hs[g]=hs[g]*(1+(.09 if g<3 else .05)*noise(x,n,l1,.3+g)+(.035 if g<3 else .02)*noise(x,n,l2,.7+g))
    hs[4]=hs[4]+9.*trees(x,n)*(.7+.3*noise(x,n,9.,.4))*np.clip(hs[4]/6.,0,1)
    S=np.stack(hs); gi=S.argmax(0); hm=S.max(0)
    return (hm,gi) if groups else hm
# ---- look: every column, front to back
bc=np.radians(A0+(np.arange(W)+.5)/ppd).astype(np.float32); NS=720; D=(500.*(34000./500.)**(np.arange(NS)/(NS-1.))).astype(np.float32)
X=D[:,None]*np.sin(bc)[None,:]; N=D[:,None]*np.cos(bc)[None,:]; hh=Hf(X,N)
el=np.degrees(np.arctan2(hh-DROP-D[:,None]**2/1.48e7,D[:,None])); el=np.where(hh>0.,el,-90.).astype(np.float32); rm=np.maximum.accumulate(el,axis=0)
er=(LAT[1]-(np.arange(HS)+.5)/HS*(LAT[1]-LAT[0])).astype(np.float32); idx=np.empty((HS,W),np.int64)
for c in range(W): idx[:,c]=np.searchsorted(rm[:,c],er,side='left')
hit=idx<NS; i1=np.clip(idx,0,NS-1); i0=np.clip(idx-1,0,NS-1); cc=np.arange(W)[None,:]; e1=el[i1,cc]; e0=el[i0,cc]
t=np.where((e0>-80)&(e1>e0),(er[:,None]-e0)/np.maximum(e1-e0,1e-6),1.); d=D[i0]+(D[i1]-D[i0])*np.clip(t,0,1)
dw=DROP/np.tan(np.radians(np.clip(-er,1e-3,None)))[:,None]; land=hit&~((er[:,None]<0)&(d>dw*1.03)); d=np.where(land,d,3e4).astype(np.float32)
x=d*np.sin(bc)[None,:]; n=d*np.cos(bc)[None,:]; alt,gi=Hf(x,n,True); dl=np.maximum(6.,.004*d)
gx=(Hf(x+dl,n)-Hf(x-dl,n))/(2*dl); gn=(Hf(x,n+dl)-Hf(x,n-dl))/(2*dl); nl=1/np.sqrt(gx*gx+gn*gn+1); SUN=np.array([.401,-.535,.743])
ndl=(-gx*SUN[0]-gn*SUN[1]+SUN[2])*nl; f0=.62+.55*ndl; print('looked %.0fs; land share %.3f; light on faces 5/50/95%%'%(time.time()-t00,land.mean()),np.percentile(f0[land],[5,50,95]).round(2))
# ---- colour, in what the page should show (linear)
GC={0:(4500,'#2e3d60',11000,'#42557f'),1:(9000,'#40557c',16000,'#4a6290'),2:(11000,'#47608f',22000,'#4d689e'),3:(2000,'#2c4350',4200,'#3a5468'),4:(800,'#3f5829',1600,'#3f5829')}
KG=[1.7,1.1,.8,1.2,1.15]; rgb=np.zeros((HS,W,3),np.float32)
for g in range(NG):
    d0,c0,d1,c1=GC[g]; k=np.clip((d-d0)/(d1-d0),0,1)[...,None]; body=hx(c0)*(1-k)+hx(c1)*k; f=1+KG[g]*(f0-1)
    if g==4:
        tm=trees(x,n)[...,None]; body=body*(1+.12*noise(x,n,45.,.5))[...,None]*(1-tm)+hx('#22321e')*(1+.25*noise(x,n,7.,.8))[...,None]*tm
    if g==0:
        tl=np.clip((1150+140*noise(x,n,900.,.1)-alt)/260.,0,1); body=body*(1-.10*tl*tl*(3-2*tl))[...,None]      # the wooded lower slopes, a shade darker
    c=body*f[...,None]; c[...,0]*=1+.20*(f-1)                                                                # lit faces a touch warmer
    if g in (0,2):
        sl=(1880 if g==0 else 1800)+170*noise(x,n,900.,.6)-520*(f0-1.); m=np.clip((alt-sl)/230.,0,1); m=m*m*(3-2*m)*(.78+.22*noise(x,n,240.,.2))*(1. if g==0 else .45)
        snow=hx('#bcc6de')*(.58+.42*np.clip((f0-.8)/.4,0,1))[...,None]; snow=snow*.8+body*.2; c=c*(1-m[...,None])+snow*m[...,None]
    rgb=np.where((gi==g)[...,None],c,rgb)
FOOT=hx('#566c94'); wf=(np.exp(-alt/420.)*np.clip((d-1500)/4500.,0,1)*.85)[...,None]; rgb=rgb*(1-wf)+FOOT*wf      # the air lies low: feet fade toward the water
a=land.astype(np.float32); pm=np.dstack([rgb*a[...,None],a]).reshape(H,SS,W,4).mean(1); pm=blur(pm,0,.5); a=pm[...,3]; rgb=np.where(a[...,None]>1e-3,pm[...,:3]/np.maximum(a[...,None],1e-3),0)
altf=alt[::SS]; df=d[::SS]; gf=gi[::SS]; landf=a>.5; rows=np.arange(H)[:,None]; EL=LAT[1]-(rows+.5)/H*(LAT[1]-LAT[0]); bb=A0+(np.arange(W)+.5)/ppd
# ---- the village strip on the far shore: tiny pale dots, thickest at the waterline, in clusters; a few up the slope
v1=blur(rng.normal(0,1,(1,W)).astype(np.float32),0,38.)[0]; v1/=v1.std(); dens=np.clip(.55+.8*v1,0.03,1.)[None,:]*np.where(df>7000,.5,1.)
r_=rng.random((H,W)); far=landf&(gf<=1)&(df>3800); dot=far&(((altf<22)&(r_<.22*dens))|((altf>=22)&(altf<90)&(r_<.02*dens)))
pal=np.stack([hx('#9aa2b4'),hx('#a69a98'),hx('#b4b6bc'),hx('#8f9ab0')]); rgb=np.where(dot[...,None],pal[rng.integers(0,4,(H,W))],rgb); print('village dots',int(dot.sum()))
# ---- the villas on the green hill
def box(x0,x1,y0,y1,col,k=1.):
    x0=max(0,int(x0)); y0=max(0,int(y0)); rgb[y0:int(y1),x0:int(x1)]=rgb[y0:int(y1),x0:int(x1)]*(1-k)+np.asarray(col)*k
hill=landf&(gf==4)
for (bv,fr,wv,hv,wall) in ((33.,.55,12,6,'#cfc8ba'),(37.5,.36,13,6,'#c9b9a4'),(41.5,.66,11,5,'#d2ccc0'),(47.,.34,14,7,'#d8d4cc'),(50.5,.62,12,6,'#c7b6a0'),(54.,.45,11,5,'#cfc9bc'),(44.4,.13,17,8,'#dcd9d2')):
    cx=int((bv-A0)*ppd); col=np.where(hill[:,cx])[0]
    if len(col)<12: continue
    yb=int(col[0]+fr*(col[-1]-col[0])); box(cx-wv//2,cx+wv-wv//2,yb-hv,yb,hx(wall)); box(cx-wv//2-1,cx+wv-wv//2+1,yb-hv-3,yb-hv,hx('#8a5a48')); box(cx-wv//2,cx+wv-wv//2,yb-hv,yb-hv+1,hx('#6a5a52'),.5)
    for wx in range(cx-wv//2+2,cx+wv-wv//2-1,3): box(wx,wx+1,yb-hv+2,yb-hv+4,hx('#4a4a50'),.8)
    box(cx-wv//2,cx+wv-wv//2,yb,yb+1,hx('#1e2a1a'),.6)
# colour bled past the skyline so that small copies of the picture do not pick up black
op=a>.5; c=rgb*op[...,None]; wgt=op.astype(np.float32)
for it in range(24):
    cs=sum(np.roll(c,d_,ax) for d_,ax in((1,0),(-1,0),(1,1),(-1,1))); ws=sum(np.roll(wgt,d_,ax) for d_,ax in((1,0),(-1,0),(1,1),(-1,1))); new=(wgt==0)&(ws>0); c[new]=cs[new]/ws[new][:,None]; wgt[new]=1
rgb=np.where((a>.02)[...,None],rgb,c).astype(np.float32)
# ---- the far water (round 2's recipe, mirrored about the nearest shore above each pixel)
SKY=hx('#4b74ac'); r_hor=int((LAT[1]+.04)/(LAT[1]-LAT[0])*H); last=np.maximum.accumulate(np.where(op,rows,-1),axis=0); real=last>=r_hor-1; last=np.maximum(last,r_hor-1)
water=(~op)&(rows>last); below=(rows-last).astype(np.float32); dep=np.clip(-EL,.03,None); s_m=DROP/np.tan(np.radians(dep))
shore=op&~np.roll(op,-1,0)&(rows>=r_hor-2); strand=hx('#b9ad9c')*.55; rgb=np.where(shore[...,None],rgb*.6+(strand*.5+FOOT*.5)*.4,rgb)
W_FAR=SKY*np.array([.90,.87,.80]); W_NEAR=np.array([.040,.100,.215]); t=np.clip((dep-.25)/1.9,0,1); t=t*t*(3-2*t); base=W_FAR*(1-t)[...,None]+W_NEAR*t[...,None]
NV=280; n1=blur(rng.normal(0,1,(NV,W)).astype(np.float32),2.2,140.); n2=blur(rng.normal(0,1,(NV,W)).astype(np.float32),1.1,45.); n1/=n1.std(); n2/=n2.std()
vi=np.clip(s_m/15.,0,NV-1.001)[:,0]; i0=vi.astype(int); fz=(vi-i0)[:,None]; lanes=(.65*(n1[i0]*(1-fz)+n1[i0+1]*fz)+.5*(n2[i0]*(1-fz)+n2[i0+1]*fz))*np.clip((4300-s_m)/2500,0,1)
rip=np.clip(.5+.55*lanes,0,1); src=np.clip(2*last-rows,0,H-1); mir=np.take_along_axis(rgb,src[...,None].repeat(3,2),0); mland=np.take_along_axis(op,src,0)&real
mir=np.where(mland[...,None],mir,SKY*.9); sm=np.zeros_like(mir)
for sg,(b0,b1) in ((1.2,(0,6)),(2.6,(6,16)),(5.,(16,999))):
    bl=blur(mir,sg,.6); kk=(below>b0)&(below<=b1); sm=np.where(kk[...,None],bl,sm)
wm=.86*np.exp(-np.clip(below-1,0,None)/(1.3*ppd))*(1-.7*rip)*mland; wat=base*(1+.16*lanes[...,None]); wat=wat*(1-wm[...,None])+sm*.82*wm[...,None]
sp=rng.random((H,W)); glit=(sp>.985)&(lanes>.9)&(dep>.12)&(dep<1.3); glit=blur(glit.astype(np.float32)[...,None],0,1.6)[...,0]; wat=wat+SKY*1.1*np.clip(glit*2.2,0,1)[...,None]
wat=wat*(1-.40*(np.exp(-np.clip(below-1,0,None)/1.4)*real)[...,None])
ends=np.clip((A1-3-bb)/3.,0,1)*np.clip((bb-A0-1)/3.,0,1); wa=np.clip((2.15-dep)/.7,0,1)*ends[None,:]*water; rgb=np.where(water[...,None],wat,rgb); a=np.where(water,wa,a)
def ship(tag,rgb,a):
    scr=np.clip(unlin(np.clip(rgb,0,1))*255,0,255); fil,off=file_for(scr); g=fil.mean(-1)[a>.3]
    print(tag,'off by more than 3/255: %.3f%% of the picture, worst %.1f; file greys %.0f to %.0f (keep inside 17 to 234)'%(100*float(((off>3)&(a>.3)).mean()),float(off[a>.3].max()),g.min(),g.max()))
    al=(np.clip(a,0,1)*255+.5).astype(np.uint8); im=Image.fromarray(np.dstack([(fil+.5).astype(np.uint8),al])); fn=FAR+'backdrop_como_%s.webp'%tag; im.save(fn,quality=Q,method=6,exact=True)
    sh=np.asarray(Image.open(fn).convert('RGBA'),float); back=screen_of(sh[...,:3]); k=np.clip(EL/16.,0,1)[...,None]*np.ones((1,W,1)); bg=unlin(hx('#6081a9')*(1-k)+SKY*k)*255
    aa=sh[...,3:]/255.; view=np.clip(back*aa+bg*(1-aa),0,255).astype(np.uint8); Image.fromarray(view).save(FAR+'como_%s_view.png'%tag)
    L=np.array([.2126,.7152,.0722]); ys=float(SKY@L); o={}
    for nm,sel in (('massif',(gf==0)&landf&(altf>600)),('massif feet',(gf==0)&landf&(altf<250)),('further ridge',(gf==2)&landf&(altf>500)),('left chain',(gf==1)&landf&(altf>500)),('green hill',(gf==4)&landf),('far water',water&(wa>.9))):
        m=lin(back[sel]/255.).mean(0); o[nm]=dict(mean='#%02x%02x%02x'%tuple(int(round(v)) for v in unlin(m)*255),lum_over_sky=round(float(m@L)/ys,2))
    print(tag,o); return view,os.path.getsize(fn),o
vA,bA,oA=ship('a',rgb,a)
# ---- B: the horizon veil, in the picture's own alpha: pale and slightly warm, strongest at the waterline and behind the ridge feet, gone by 6 degrees up
VC=hx('#e8d2ac'); v0=(.30+.34*np.exp(-((bb-58.)/32.)**2))*ends; ve=np.where(EL>=0,np.clip(1-EL/6.,0,1)**1.6,np.clip(1+EL/1.0,0,1)); v=(v0[None,:]*ve).astype(np.float32)
kl=np.where(water,.6,np.clip((df-2500.)/4000.,0,1)); rb=rgb*(1-(v*kl)[...,None])+VC*(v*kl)[...,None]; sky=~(op|water)
ao=np.where(water,a,a+(1-a)*v); rb=np.where(water[...,None],rb,(rb*a[...,None]+VC*((1-a)*v)[...,None])/np.maximum(ao,1e-4)[...,None]); rb=np.where((ao>1e-3)[...,None],rb,rgb)
vB,bB,oB=ship('b',rb,ao)
c0=int((-12-A0)*ppd); c1=int((78-A0)*ppd); sheet=np.vstack([vA[:,c0:c1],vB[:,c0:c1]]); Image.fromarray(sheet).resize((1600,int(sheet.shape[0]*1600/(c1-c0))),Image.LANCZOS).save(FAR+'como_view.jpg',quality=90)
c0=0; c1=int((-12-A0)*ppd)+200; Image.fromarray(np.vstack([vA[:,c0:c1],vB[:,c0:c1]])).save(FAR+'como_view_left.jpg',quality=88)
json.dump({'a':{'file':'backdrop_como_a.webp','bytes':bA,'on_screen':oA},'b':{'file':'backdrop_como_b.webp','bytes':bB,'on_screen':oB,'veil':'#e8d2ac on screen, alpha 0.30 to 0.64 at the horizon (most at bearing 58), gone by 6 degrees up'},
 'size':[W,H],'bearing_deg':[A0,A1],'elev_deg':list(LAT),'eye_page':[0,1.7,0],'reflect':True,'sky_assumed_on_screen':'#4b74ac','baked_light':'page sun side, 48 degrees up',
 'layers':'massif ridge bearing 14 to 45 at 10 km (about 13 deg), shoulder bearing -12, left chain -40/-62 at 12-14 km, further ridge 78/101/126 at 15-17 km, V-gap near bearing 58, far shore 4.5 km with the village strip, green hill with villas bearing 26-60 at 1.2 km'},open(FAR+'backdrop_como.json','w'),indent=1)
print('done %.0fs'%(time.time()-t00),'bytes a',bA,'b',bB)
