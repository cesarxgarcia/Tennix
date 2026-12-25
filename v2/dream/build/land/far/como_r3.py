# Far picture, round 3 of the Como view (from variant B; system python, no Blender). The user's four calls:
# haze kept at about half strength; no houses on the mound (soft trees instead) and no village dots; the mountains keep their
# shapes, sizes, colours and snow but lose the faceted look (rounded spurs, gullies, rock bands, scree, forest grain, snow streaks);
# and the lake MIRRORS them: the painted far-water band holds an upside-down image worked out with the page's own water formula
# (dream.js WATER_FS: fresnel, mirror 0.9, tint), so the band and the page's sheet agree where they meet.
# usage: python3 far/como_r3.py [quality 82]   -> far/backdrop_r3.webp, far/r3_view.png, far/backdrop_r3.json
import sys,os,json,time; sys.dont_write_bytecode=True
sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/tools')
import numpy as np; from PIL import Image; from backdrop_predict import screen_of, file_for
FAR=os.path.dirname(os.path.abspath(__file__))+'/'; Q=int(sys.argv[1]) if len(sys.argv)>1 else 82
W=4096; A0,A1=-62.,138.; H=408; ppd=W/(A1-A0); LAT=(16.6-H/ppd,16.6);   # 24 rows more water than variant B (down to -3.32 degrees): room for the mountain's whole image
SS=2; HS=H*SS; DROP=float(os.environ.get('DROP','19.7')); LIFT=19.7-DROP; NOWATER=bool(os.environ.get('NOWATER')); OUTN=os.environ.get('OUTN','backdrop_r3');   # DROP = eye above the lake (19.7 with the lake at -18, 4.7 at -3: every peak is lowered by the difference, so it stands where it stood); NOWATER = the page's own sheet does all the water
t00=time.time()
# the page's water, as the manifest sets it (manifest_r3_far.json "water"): these three must be the same numbers there
MIR=float(os.environ.get('MIR','.4')); TINT=np.array([.78,.92,1.12]); BODY_HEX='#354755'; SKY_MIRROR_ON_SCREEN=os.environ.get('SKYM','#4a6d98')   # what the sheet shows where it mirrors open sky (measured in the page)
KM=float(os.environ.get('KM','2.6'))    # the painted image is a true-looking mirror at the shore (2 x) and squeezed more with depth (2 b + KM b b): 2 degrees of water hold the whole 13 degrees of mountain
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def unlin(l): return np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
def hx(s): return lin(np.array([int(s.lstrip('#')[k:k+2],16) for k in (0,2,4)],float)/255.)
def sst(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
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
# (group, bearing, distance, height above the lake, radius across the view, radius along it, power, spur, lobes, phase): as variant B
CONES=[(0, 14,10200,2150,4600,5200,.95,.15,13,.3),(0, 25,10000,2000,4200,5200,.95,.15,12,1.1),(0, 35, 9700,1650,3600,4900,.95,.14,11,2.0),(0, 45, 9300,1250,3000,4500,.95,.14,10,2.6),(0,-12, 8500,1330,3500,4000,1.,.15,11,.7),
 (1,-40,12500,1550,4700,5000,1.1,.14,7,1.9),(1,-62,14000,1350,5000,5000,1.1,.14,7,.2),
 (2, 78,17000,2150,7500,6500,1.1,.14,8,.9),(2,101,16000,1550,6000,6000,1.1,.14,7,2.2),(2,126,15000,1150,6000,5500,1.1,.14,7,.5),(2, 60,24000,620,7000,5000,1.,.05,6,1.),
 (3, 92,3300,210,1500,1100,.9,.08,6,.4),(3,117,2700,240,1400,1100,.9,.08,6,1.3),(3,138,2300,210,1300,1000,.9,.08,6,2.5),
 (4, 43,1200,85,360,330,.75,.05,5,.6)]
NG=5; GS=[380.,500.,650.]; EA=[.075,.07,.06]      # gullies: one every GS metres round a peak at half its radius; how deep
def trees(x,n): return np.clip((noise(x,n,70.,.2)+.5*noise(x,n,28.,.9)+.40)*4.,0,1)
def Hf(x,n,full=False):
    shp=x.shape; x=np.asarray(x,np.float32).ravel(); n=np.asarray(n,np.float32).ravel(); acc=np.zeros((NG,x.size),np.float32); ew=np.zeros(x.size,np.float32); ws=np.zeros(x.size,np.float32)
    for (g,b,d,h,Rt,Rr,p,sp,lo,ph) in CONES:
        h=h-LIFT; br=np.radians(b); dx=x-d*np.sin(br); dn=n-d*np.cos(br); t=(dx*np.cos(br)-dn*np.sin(br))/Rt; r=(dx*np.sin(br)+dn*np.cos(br))/Rr
        rho=np.sqrt(t*t+r*r); I=np.nonzero(rho<1.25)[0]
        if I.size==0: continue
        xi=x[I]; ni=n[I]; ri=rho[I]; th=np.arctan2(t[I],r[I])+.9*noise(xi,ni,.45*Rt,ph)+.25*noise(xi,ni,.15*Rt,ph+.5)
        q=(lo*th/6.2832+ph)%1.; wv=4*np.abs(q-.5)-1; wv=wv*(1.2-.2*wv*wv); q2=(2.6*lo*th/6.2832+ph*3)%1.; wv=wv+(.30*(4*np.abs(q2-.5)-1)*np.minimum(1,2*ri) if g<3 else 0)   # the spurs of variant B (creases a little rounded) and smaller spurs on their faces
        ri2=ri/(1+sp*wv*np.minimum(1,2.5*ri))
        if g<3:
            u=th*(.5*Rt/GS[g]); v=ri*Rt/(5*GS[g]); e1=1-np.abs(noise(u,v,1.,ph+1.)); e2=1-np.abs(noise(u*2.3,v*2.,1.,ph+2.)); ero=(.65*e1*e1+.35*e2*e2)*np.minimum(1,3*ri); ri2=ri2*(1+EA[g]*ero)   # gullies down the fall line
        hh=(h*np.clip(1-ri2,0,1)**p)**6; acc[g,I]+=hh
        if full and g<3: ew[I]+=hh*ero; ws[I]+=hh
    hs=acc**(1/6.)
    for g,(l1,l2) in enumerate(((2600,1000),(2600,1000),(3200,1300),(700,280),(160,60))): hs[g]*=(1+(.09 if g<3 else .05)*noise(x,n,l1,.3+g)+(.035 if g<3 else .02)*noise(x,n,l2,.7+g))
    for g in range(3): hs[g]+=15.*np.clip((hs[g]-700)/500.,0,1)*np.sin(hs[g]/27.+2.5*noise(x,n,1500.,.8))      # rock bands: the slope steepens and eases every 170 m of height
    tr=trees(x,n); hs[4]+=(9.*tr*(.7+.3*noise(x,n,9.,.4))+2.5*tr*noise(x,n,5.,.9))*np.clip(hs[4]/6.,0,1)
    gi=hs.argmax(0); hm=hs.max(0)
    return (hm.reshape(shp),gi.reshape(shp),(ew/np.maximum(ws,1e-6)).reshape(shp)) if full else hm.reshape(shp)
# ---- look: every column, front to back
bc=np.radians(A0+(np.arange(W)+.5)/ppd).astype(np.float32); NS=720; D=(500.*(34000./500.)**(np.arange(NS)/(NS-1.))).astype(np.float32)
hh=Hf(D[:,None]*np.sin(bc)[None,:],D[:,None]*np.cos(bc)[None,:])
el=np.degrees(np.arctan2(hh-DROP-D[:,None]**2/1.48e7,D[:,None])); el=np.where(hh>0.,el,-90.).astype(np.float32); rm=np.maximum.accumulate(el,axis=0)
er=(LAT[1]-(np.arange(HS)+.5)/HS*(LAT[1]-LAT[0])).astype(np.float32); idx=np.empty((HS,W),np.int64)
for c in range(W): idx[:,c]=np.searchsorted(rm[:,c],er,side='left')
hit=idx<NS; i1=np.clip(idx,0,NS-1); i0=np.clip(idx-1,0,NS-1); cc=np.arange(W)[None,:]; e1=el[i1,cc]; e0=el[i0,cc]
t=np.where((e0>-80)&(e1>e0),(er[:,None]-e0)/np.maximum(e1-e0,1e-6),1.); d=D[i0]+(D[i1]-D[i0])*np.clip(t,0,1)
dw=DROP/np.tan(np.radians(np.clip(-er,1e-3,None)))[:,None]; land=hit&~((er[:,None]<0)&(d>dw*1.03)); d=np.where(land,d,3e4).astype(np.float32); del hh,el,rm,e0,e1
P=np.nonzero(land); dL=d[P]; x=dL*np.sin(bc)[P[1]]; n=dL*np.cos(bc)[P[1]]; alt,gi,ero=Hf(x,n,True); dl=np.maximum(5.,.004*dL)
gx=(Hf(x+dl,n)-Hf(x-dl,n))/(2*dl); gn=(Hf(x,n+dl)-Hf(x,n-dl))/(2*dl); slope=np.sqrt(gx*gx+gn*gn); SUN=np.array([.401,-.535,.743])
f0=.62+.55*(-gx*SUN[0]-gn*SUN[1]+SUN[2])/np.sqrt(slope*slope+1); print('looked %.0fs; land share %.3f; light on faces 5/50/95%%'%(time.time()-t00,land.mean()),np.percentile(f0,[5,50,95]).round(2))
# ---- colour, in what the page should show (linear). Body colours, light gain and snow line as variant B.
GC={0:(4500,'#2e3d60',11000,'#42557f'),1:(9000,'#40557c',16000,'#4a6290'),2:(11000,'#47608f',22000,'#4d689e'),3:(2000,'#2c4350',4200,'#3a5468'),4:(800,'#3f5829',1600,'#3f5829')}
KG=np.array([1.5,1.1,.9,1.2,1.5])[gi]; col=np.zeros((x.size,3),np.float32)
for g in range(NG):
    d0,c0,d1,c1=GC[g]; k=np.clip((dL-d0)/(d1-d0),0,1)[:,None]; col=np.where((gi==g)[:,None],hx(c0)*(1-k)+hx(c1)*k,col)
body=col.copy(); f=np.clip(1+KG*(f0-1),.62,1.38); big=gi<=2; n9=noise(x,n,900.,.1); gs=np.array([1.,1.3,1.7,1.,1.])[gi]
tline=np.array([1250.,1250.,1300.,9e3,9e3])[gi]+180*n9+260*(ero-.45)-900*np.clip(slope-.85,0,.5)                    # trees climb the gullies and leave the steep faces
fc=sst(0,1,(tline-alt)/260.)*(.8+.2*noise(x,n,600.,.4)); grain=.20*noise(x,n,110*gs,.2)+.14*noise(x,n,45*gs,.7)   # forest and scrub grain
band=noise(alt/55.+2*noise(x,n,1200.,.3),0*alt+.5,1.,.9); rock=1.05+.13*band+.09*noise(x,n,70*gs,.5)               # thin strata along the contours
scree=.12*ero*ero*np.clip(1-np.abs(alt-(tline+150))/450.,0,1)                                                       # pale fans under the gullies
alb=(1-fc)*(rock+scree)+fc*(.87+grain); alb=1+(alb-1)*np.clip(1.6*np.exp(-dL/14000.),0,1); alb=alb*(1-.14*ero*ero)
alb=np.where(big,alb,1+.10*noise(x,n,60.,.2)+.06*noise(x,n,25.,.7))                                                 # the wooded east shore: grain only
c=body*np.where(gi==4,1.,alb)[:,None]; c[:,0]*=1-.05*fc*big; c[:,1]*=1+.03*fc*big
tm=trees(x,n)[:,None]; kk=(.5+.5*noise(x,n,40.,.6))[:,None]; crown=(hx('#22321e')*(1-kk)+hx('#2f4424')*kk)*(1+.22*noise(x,n,6.,.8))[:,None]
mound=hx('#3f5829')*(1+.12*noise(x,n,45.,.5))[:,None]*(1-tm)+crown*tm; c=np.where((gi==4)[:,None],mound,c)
c=c*f[:,None]; c[:,0]*=1+.20*(f-1)
sl=np.where(gi==0,1880.,1800.)+170*noise(x,n,900.,.6)-520*(f0-1.)-240*(ero-.45); m=sst(0,1,(alt-sl)/230.)*(.78+.22*noise(x,n,240.,.2))
m=np.maximum(m,.5*np.clip((ero-.7)/.25,0,1)*np.clip((alt-(sl-420))/250.,0,1))*np.where(gi==0,1.,np.where(gi==2,.45,0.))   # the cap, and streaks of snow lying in the gullies under it
snow=hx('#bcc6de')*(.58+.42*np.clip((f0-.8)/.4,0,1))[:,None]*.8+body*.2; c=c*(1-m[:,None])+snow*m[:,None]
FOOT=hx('#566c94'); wf=(np.exp(-np.clip(er[P[0]]+np.degrees(np.arctan(DROP/4500.)),0,None)/1.5)*np.clip((dL-1500)/3000.,0,1)*.85)[:,None]; cclear=c.copy(); c=c*(1-wf)+FOOT*wf
rgb=np.zeros((HS,W,3),np.float32); rgb[P]=c; rgc=np.zeros((HS,W,3),np.float32); rgc[P]=cclear; rgc=blur((rgc*land[...,None]).reshape(H,SS,W,3).mean(1),.35,.6)/np.maximum(blur(land.astype(np.float32).reshape(H,SS,W).mean(1),.35,.6),1e-3)[...,None]; altF=np.zeros((HS,W),np.float32); altF[P]=alt; giF=np.zeros((HS,W),np.int8); giF[P]=gi
a=land.astype(np.float32); pm=np.dstack([rgb*a[...,None],a]).reshape(H,SS,W,4).mean(1); pm=blur(pm,.35,.6); a=pm[...,3]; rgb=np.where(a[...,None]>1e-3,pm[...,:3]/np.maximum(a[...,None],1e-3),0)
altf=altF[::SS]; df=d[::SS]; gf=giF[::SS]; landf=a>.5; rows=np.arange(H)[:,None]; EL=LAT[1]-(rows+.5)/H*(LAT[1]-LAT[0]); bb=A0+(np.arange(W)+.5)/ppd; print('painted %.0fs'%(time.time()-t00))
op=a>.5; cb=rgb*op[...,None]; wgt=op.astype(np.float32)
for it in range(24):
    cs=sum(np.roll(cb,d_,ax) for d_,ax in((1,0),(-1,0),(1,1),(-1,1))); ws=sum(np.roll(wgt,d_,ax) for d_,ax in((1,0),(-1,0),(1,1),(-1,1))); new=(wgt==0)&(ws>0); cb[new]=cs[new]/ws[new][:,None]; wgt[new]=1
rgb=np.where((a>.02)[...,None],rgb,cb).astype(np.float32)
# ---- the horizon veil of variant B at about half its strength; over the land it leans to the feet's own blue so nothing greys
SKY=hx('#4b74ac'); SKYH=hx('#6081a9'); ends=np.clip((A1-3-bb)/3.,0,1)*np.clip((bb-A0-1)/3.,0,1)
VC=hx('#e8d2ac'); v0=(.15+.17*np.exp(-((bb-58.)/32.)**2))*ends; ve=np.where(EL>=0,np.clip(1-EL/6.,0,1)**1.6,0. if NOWATER else np.clip(1+EL/1.0,0,1)); v=(v0[None,:]*ve).astype(np.float32)
VCL=.45*VC+.55*hx('#93a6c9'); kl=np.clip((df-2500.)/4000.,0,1)*v; rgb=np.where(op[...,None],rgb*(1-kl[...,None])+VCL*kl[...,None],rgb)
# ---- the far water, with the mirror. For every water pixel the page's own formula (dream.js WATER_FS): colour = mix(body, mirror, fresnel),
# mirror = mix(sky mirror, far picture x 0.7 x tint, mirror strength). Near the far shore the image is squeezed (KM) so the band holds the
# mountain's shape; by -1.3 to -2.0 degrees it has slid over to exactly where the page's sheet looks (1.5 x depth + 1.15 degrees up).
r_hor=int((LAT[1]+.04)/(LAT[1]-LAT[0])*H); last=np.maximum.accumulate(np.where(op,rows,-1),axis=0); real=last>=r_hor-1; last=np.maximum(last,r_hor-1)
water=(~op)&(rows>last); below=(rows-last).astype(np.float32); dep=np.clip(-EL,.03,None); s_m=DROP/np.tan(np.radians(dep)); el_sh=EL[last,0]; bd_=el_sh-EL
KMc=4.5                                                                                 # the mound's own image is squeezed less: it is small
# (a) what the page's sheet shows at each water pixel (its own look-up: 1.5 x depth + 1.15 degrees up; its formula), so the band fades into it unseen
srcS=np.clip(np.round((LAT[1]-(1.5*dep+1.15))/(LAT[1]-LAT[0])*H-.5),0,H-1).astype(np.int64)*np.ones((1,W),np.int64)
flh,_=file_for(np.clip(unlin(np.clip(rgb,0,1))*255,0,255)); bkh=lin(flh/255.)                                     # the far picture as the page's water reads it (file colours)
skyS=lin(file_for(np.clip(unlin(hx(SKY_MIRROR_ON_SCREEN))*255,0,255)[None,None,:])[0][0,0]/255.); vcf=lin(file_for(np.clip(unlin(VC)*255,0,255)[None,None,:])[0][0,0]/255.)
mb=np.take_along_axis(bkh,srcS[...,None].repeat(3,2),0); ml=np.take_along_axis(op,srcS,0); vs=np.take_along_axis(np.broadcast_to(v,(H,W)),srcS,0)
skymix=np.where(ml[...,None],skyS*(1-MIR)+mb*.7*TINT*MIR,skyS*(1-(vs*MIR)[...,None])+vcf*.7*TINT*(vs*MIR)[...,None]); skymix=blur(skymix,2.,2.)
F=(.02+.98*(1-np.sin(np.radians(dep)))**5)[...,None]; disp=skymix*F+hx(BODY_HEX)*(1-F); watS=lin(screen_of(np.clip(unlin(np.clip(disp,0,1))*255,0,255))/255.)
# (b) the upside-down image of the land above each shore, a little darker and bluer than the land itself, smeared up-down
IMG=.88*np.array([.95,.98,1.06]); eI=el_sh+np.where(el_sh<-.6,4.5*bd_,2*bd_+KM*bd_*bd_); srcI=np.clip(np.round((LAT[1]-eI)/(LAT[1]-LAT[0])*H-.5),0,H-1).astype(np.int64)
mlI=np.take_along_axis(op,srcI,0)&real&(eI<LAT[1]); mi=np.take_along_axis(rgb,srcI[...,None].repeat(3,2),0)*IMG*mlI[...,None]   # with its haze: pale at the waterline on both sides, as a mirror is
wI=blur(mlI.astype(np.float32),1.6,.5); img=blur(mi,1.6,.5)/np.maximum(wI,1e-3)[...,None]; wimg=(wI*(.95-.2*sst(1.2,2.6,dep)))[...,None]; wat=watS*(1-wimg)+img*wimg
# painted extras, near the far shore only (they are gone where the sheet takes over): a few pale wind lanes that break the image, a little sparkle, a dark line of contact
NV=280; n1=blur(rng.normal(0,1,(NV,W)).astype(np.float32),2.2,140.); n2=blur(rng.normal(0,1,(NV,W)).astype(np.float32),1.1,45.); n1/=n1.std(); n2/=n2.std()
vi=np.clip(s_m/15.,0,NV-1.001)[:,0]; i0=vi.astype(int); fz=(vi-i0)[:,None]; lanes=(.65*(n1[i0]*(1-fz)+n1[i0+1]*fz)+.5*(n2[i0]*(1-fz)+n2[i0+1]*fz))
near=(1-sst(2.3,3.0,dep)); lw=sst(.75,1.25,lanes)*.7*near*np.clip(below/3.,0,1); LANE=hx('#7896bd'); wat=wat*(1-lw[...,None])+LANE*lw[...,None]
sp=rng.random((H,W)); glit=(sp>.99)&(lanes>.9)&(dep>.12)&(dep<2.3); glit=blur(glit.astype(np.float32)[...,None],0,1.6)[...,0]; wat=wat+SKY*1.1*np.clip(glit*2.,0,1)[...,None]
wat=wat*(1-.08*(np.exp(-np.clip(below-1,0,None)/1.4)*real)[...,None])
wa=np.clip((3.2-dep)/.7,0,1)*ends[None,:]*water*(0. if NOWATER else 1.); sky=~(op|water); ao=np.where(water,wa,a+(1-a)*v)
out=np.where(water[...,None],wat,(rgb*a[...,None]+VC*((1-a)*v)[...,None])/np.maximum(a+(1-a)*v,1e-4)[...,None]); out=np.where((ao>1e-3)[...,None],out,rgb)
scr=np.clip(unlin(np.clip(out,0,1))*255,0,255); fil,off=file_for(scr); g=fil.mean(-1)[ao>.3]
print('file greys %.0f to %.0f (keep inside 17 to 234); worst miss %.1f'%(g.min(),g.max(),float(off[ao>.3].max())))
al=(np.clip(ao,0,1)*255+.5).astype(np.uint8); fn=FAR+OUTN+'.webp'; Image.fromarray(np.dstack([(fil+.5).astype(np.uint8),al])).save(fn,quality=Q,method=6,exact=True)
sh=np.asarray(Image.open(fn).convert('RGBA'),float); back=screen_of(sh[...,:3]); k=np.clip(EL/16.,0,1)[...,None]*np.ones((1,W,1)); bg=unlin(SKYH*(1-k)+SKY*k)*255
bg=np.where((EL<0)[...,None]*np.ones((1,W,1),bool),unlin(hx(SKY_MIRROR_ON_SCREEN))*255*np.ones((H,W,1)),bg); aa=sh[...,3:]/255.; view=np.clip(back*aa+bg*(1-aa),0,255).astype(np.uint8); Image.fromarray(view).save(FAR+OUTN+'_view.png')
c0=int((-14-A0)*ppd); c1=int((66-A0)*ppd); Image.fromarray(view[:,c0:c1]).save(FAR+OUTN+'_view.jpg',quality=92)
L=np.array([.2126,.7152,.0722]); ys=float(SKY@L); o={}
for nm,sel in (('massif',(gf==0)&landf&(altf>600)),('massif feet',(gf==0)&landf&(altf<250)),('further ridge',(gf==2)&landf&(altf>500)),('left chain',(gf==1)&landf&(altf>500)),('green mound',(gf==4)&landf),
               ('water under the massif, 0.3 to 1.2 deg down',water&(bb[None,:]>5)&(bb[None,:]<24)&(dep>.3)&(dep<1.2)),('water under the gap',water&(bb[None,:]>62)&(bb[None,:]<66)&(dep>.3)&(dep<1.2)),('water at the join, -2.9 deg',water&(dep>2.8)&(dep<3.0)&(bb[None,:]>0)&(bb[None,:]<25))):
    mm=lin(back[sel]/255.).mean(0); o[nm]=dict(mean='#%02x%02x%02x'%tuple(int(round(q)) for q in unlin(mm)*255),lum_over_sky=round(float(mm@L)/ys,2)); print(nm,o[nm])
json.dump({'file':OUTN+'.webp','eye_above_lake':DROP,'painted_water':not NOWATER,'bytes':os.path.getsize(fn),'size':[W,H],'bearing_deg':[A0,A1],'elev_deg':list(LAT),'eye_page':[0,1.7,0],'reflect':True,'sky_assumed_on_screen':'#4b74ac','on_screen':o,
 'veil':'#e8d2ac on screen, alpha 0.15 to 0.32 at the horizon (most at bearing 58), gone by 6 degrees up','water_in_manifest':{'mirror':MIR,'tint':TINT.tolist(),'body':BODY_HEX},'mirror_squeeze_near_far_shore':KM,'water_band':'opaque from each shore down to -2.5 degrees, clear by -3.2',
 'baked_light':'page sun side, 48 degrees up'},open(FAR+OUTN+'.json','w'),indent=1); print('done %.0fs'%(time.time()-t00),'bytes',os.path.getsize(fn))
