# The path (4 m x 2 m, repeats along its length) and the stone of wall and steps (1 m x 1 m, repeats along its length), built as height and colour
# and turned into colour, normal and rough+shade maps.   python3 textures.py   -> tex/path_*.png, tex/stone_*.png
import sys,os,math; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); TX=HERE+'/tex/'
def fnoise(h,w,lo,hi,seed,beta=1.0):                                  # repeating noise: white noise, only wavelengths between lo and hi cycles kept, longer ones stronger
    r=np.random.default_rng(seed).standard_normal((h,w)); f=np.fft.fft2(r); ky=np.fft.fftfreq(h)*h; kx=np.fft.fftfreq(w)*w; k=np.hypot(*np.meshgrid(kx,ky*w/h)); m=(k>=lo)&(k<=hi); f*=m/np.maximum(k,1)**beta; o=np.real(np.fft.ifft2(f)); return (o-o.mean())/(o.std()+1e-9)
def blur(a,s):
    h,w=a.shape[:2]; ky=np.fft.fftfreq(h)[:,None]; kx=np.fft.fftfreq(w)[None]; g=np.exp(-2*(np.pi*s)**2*(kx**2+ky**2))
    if a.ndim==3: return np.stack([np.real(np.fft.ifft2(np.fft.fft2(a[...,i])*g)) for i in range(a.shape[2])],-1)
    return np.real(np.fft.ifft2(np.fft.fft2(a)*g))
def down(a,k): s=a.shape; return a.reshape(s[0]//k,k,s[1]//k,k,*s[2:]).mean((1,3))
def srgb(c): c=np.clip(c,0,1); return np.where(c<.0031308,c*12.92,1.055*c**(1/2.4)-.055)
def lin(h): return np.array([(((int(h[i:i+2],16)/255)+.055)/1.055)**2.4 for i in(1,3,5)])
def normal(H,px,k=1.0):                                               # height in metres, texel in metres -> tangent normal, green up
    gx=(np.roll(H,-1,1)-np.roll(H,1,1))/(2*px); gy=(np.roll(H,-1,0)-np.roll(H,1,0))/(2*px); gy[0]=gy[1]; gy[-1]=gy[-2]; n=np.stack([-gx*k,gy*k,np.ones_like(H)],-1); return n/np.linalg.norm(n,axis=-1,keepdims=True)
def cavity(H,px,r):                                                   # how sunk a spot is below what lies around it: the shade the sky cannot reach
    return np.clip(1-(blur(H,r/px)-H)/(r*.5),.25,1.15)
def save(name,a,mode=None): Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8),mode).save(TX+name,optimize=True)
def stamp(Hm,Cm,idm,cx,cy,rx,ry,ang,top,colr,k,wrapx=True,shape=2.0):  # one stone laid on the ground: an egg-shaped dome; it wins where it stands highest
    R=int(max(rx,ry))+2; x0=int(cx)-R; y0=int(cy)-R; ys=np.arange(y0,y0+2*R+1); xs=np.arange(x0,x0+2*R+1); X,Y=np.meshgrid(xs-cx,ys-cy); c,s=math.cos(ang),math.sin(ang)
    u=(X*c+Y*s)/rx; v=(-X*s+Y*c)/ry; d=np.abs(u)**shape+np.abs(v)**shape; h=top[0]+top[1]*np.sqrt(np.clip(1-d,0,1)); h=np.where(d<1,h,-9)
    h_,w_=Hm.shape; yi=np.clip(ys,0,h_-1); ok=(ys>=0)&(ys<h_); xi=xs%w_ if wrapx else np.clip(xs,0,w_-1); sub=Hm[np.ix_(yi,xi)]; win=(h>sub)&ok[:,None]
    if not win.any(): return
    sub[win]=h[win]; Hm[np.ix_(yi,xi)]=sub; cs=Cm[np.ix_(yi,xi)]; cs[win]=colr; Cm[np.ix_(yi,xi)]=cs
    if idm is not None: q=idm[np.ix_(yi,xi)]; q[win]=k; idm[np.ix_(yi,xi)]=q
# =============================================================== the path
def path():
    L,Wd=4.0,2.1; S=2; w,h=1024*S,512*S; px=L/w; rg=np.random.default_rng(7); EW=.115                        # EW: the row of setts along each side
    yy=(np.arange(h)+.5)*px; mid=np.abs(yy-Wd/2)/(Wd/2-EW); mid=np.clip(mid,0,1)[:,None]*np.ones((1,w))       # 0 in the middle of the walk, 1 at the setts
    wander=.06*fnoise(1,w,1,3,5)[0]; midw=np.clip(np.abs(yy[:,None]-Wd/2-wander[None])/(Wd/2-EW),0,1)        # the trodden line wanders a little
    worn=np.clip(1-midw/.62,0,1)**.8                                                                         # 1 where feet go
    fines=np.array([.60,.545,.455]); dirt=np.array([.30,.26,.20])
    base=.0045*worn+.0012*fnoise(h,w,2,40,1)+.0025*fnoise(h,w,1,6,2)*(1-worn*.6)                             # the packed fines stand higher where it is trodden: stones sit sunk in them
    Hm=base.copy(); Cm=np.zeros((h,w,3)); n1=fnoise(h,w,3,30,3); n2=fnoise(h,w,60,400,4,.3)
    Cm[:]=fines*(1+.07*n1[...,None]+.05*n2[...,None]); Cm=Cm*(1-.5*np.clip(midw-.55,0,1)[...,None])+dirt*.5*np.clip(midw-.55,0,1)[...,None]
    pal=np.array([[.66,.63,.57],[.55,.53,.49],[.72,.68,.58],[.46,.45,.43],[.63,.54,.42],[.80,.78,.72],[.52,.47,.40],[.38,.37,.36]])
    n=70000; cx=rg.uniform(0,w,n); cy=rg.uniform(EW/px-4,h-EW/px+4,n); mm=np.clip(np.abs(cy*px-Wd/2)/(Wd/2-EW),0,1); sz=np.exp(rg.normal(math.log(.0052),.42,n))*(.72+.55*mm); order=np.argsort(sz)[::-1]
    for i in order:
        rx=sz[i]/px*rg.uniform(.8,1.35); ry=sz[i]/px*rg.uniform(.6,1.0); c=pal[rg.integers(0,len(pal))]*rg.uniform(.82,1.12)*np.array([1,rg.uniform(.97,1.02),rg.uniform(.93,1.03)])
        stamp(Hm,Cm,None,cx[i],cy[i],rx,ry,rg.uniform(0,3.14),(rg.uniform(-.002,.0012)*(1.0-mm[i]*.2),sz[i]*rg.uniform(.75,1.15)),c,0,shape=2.2)
    Cm*= (1-.10*worn)[...,None]; Cm=Cm*(1-.22*worn[...,None])+fines*1.08*.22*worn[...,None]                    # dust lies over the trodden line
    # setts along both sides: split stone, tops rounded by feet, dark joints with moss
    gran=[lin('#8d8a84'),lin('#77756f'),lin('#9a958a'),lin('#6c6a68'),lin('#857c70')]; moss=np.array([.20,.26,.10])
    for side in(0,1):
        y0=0 if side==0 else h-int(EW/px); y1=y0+int(EW/px); Hm[y0:y1]=-.012; Cm[y0:y1]=dirt*.55+moss*.35*np.clip(fnoise(y1-y0,w,2,20,9+side),0,1)[...,None]
        x=rg.uniform(0,.05); ends=[]
        while x<L-.06: ln=rg.uniform(.085,.15); ends.append((x,min(x+ln,L))); x+=ln
        for a,b in ends:
            ln=b-a-.009; cxs=((a+b)/2)/px; cys=(y0+y1)/2+rg.uniform(-1.5,1.5)+(2.5 if side==0 else -2.5); c=gran[rg.integers(0,len(gran))]*rg.uniform(.85,1.12)
            stamp(Hm,Cm,None,cxs,cys,ln/2/px,(EW-.012)/2/px*rg.uniform(.93,1.0),rg.uniform(-.03,.03),(.012+rg.uniform(0,.006),.014),c,0,shape=5.0)
        g=fnoise(y1-y0,w,20,300,20+side,.4)[...,None]; top=Hm[y0:y1]>0; Cm[y0:y1]=np.where(top[...,None],Cm[y0:y1]*(1+.09*g),Cm[y0:y1]); Hm[y0:y1]+=np.where(top,.0012*g[...,0],0)
    # dry earth and fine litter gathered against the setts
    edge=np.clip((midw-.78)/.22,0,1)**1.5*np.clip(.5+.6*fnoise(h,w,2,24,31),0,1); gm=(Hm<base+.004)&(midw<1); Cm=np.where((gm[...,None]),Cm*(1-.75*edge[...,None])+dirt*.75*edge[...,None],Cm*(1-.3*edge[...,None])+dirt*.3*edge[...,None])
    # fallen leaves: most lie along the edges, a few in the walk
    leafc=[lin('#8a6a34'),lin('#6f4f26'),lin('#a48a45'),lin('#59602c'),lin('#7b3f1f'),lin('#b09a5c')]
    for i in range(240):
        t=rg.random(); v=(rg.beta(1.1,5) if t<.88 else rg.uniform(0,1)); side=rg.integers(0,2); yv=EW+.02+v*(Wd/2-EW); yv=yv if side==0 else Wd-yv; cxl=rg.uniform(0,w); ln=rg.uniform(.035,.085)/px/2; wd=ln*rg.uniform(.32,.5); ang=rg.uniform(0,6.28)
        R=int(ln)+2; ys=np.arange(int(yv/px)-R,int(yv/px)+R+1); xs=np.arange(int(cxl)-R,int(cxl)+R+1); X,Y=np.meshgrid(xs-cxl,ys-yv/px); c_,s_=math.cos(ang),math.sin(ang); u=(X*c_+Y*s_)/ln; q=(-X*s_+Y*c_)/wd
        ins=(np.abs(u)<1)&(np.abs(q)<(1-np.abs(u)**1.7)*(1+.25*u)); 
        if not ins.any(): continue
        yi=np.clip(ys,0,h-1); xi=xs%w; col=leafc[rg.integers(0,len(leafc))]*rg.uniform(.75,1.15); rib=np.exp(-(q*wd/1.2)**2)*.25; cup=.0035*(1-np.clip(np.abs(q),0,1)**2)+.002*np.abs(u)
        sh=Hm[np.ix_(yi,xi)]; ch=Cm[np.ix_(yi,xi)]; top=blur(sh,3)+cup+.002; sh=np.where(ins,np.maximum(sh*.3+top*.7,top),sh); ch=np.where(ins[...,None],col*(1+rib[...,None])*(.9+.2*np.clip(q,-1,1)[...,None]*.5),ch); Hm[np.ix_(yi,xi)]=sh; Cm[np.ix_(yi,xi)]=ch
    ao=cavity(Hm,px,.012)*np.clip(cavity(Hm,px,.05),.6,1.05); col=Cm*(.30+.70*np.clip(ao,0,1)**1.2)[...,None]; g=col.mean(-1,keepdims=True); col=(g+(col-g)*1.25)*np.array([.70,.68,.64])   # pale gravel, but not chalk: the page's sun is high and hard
    rough=np.clip(.9-.12*np.clip((Hm-base)/.008,0,1)+.05*n2,.55,1.0)
    Hd=down(Hm,S); cold=down(col,S); nrm=normal(blur(down(Hm,S*2),.6),px*S*2,1.0)
    save('path_col.png',srgb(cold)); save('path_n.png',nrm*.5+.5); orm=np.stack([np.clip(down(ao,S*2),0,1),down(rough,S*2),np.zeros((h//S//2,w//S//2))],-1); save('path_orm.png',orm)
    np.save(TX+'path_h.npy',down(Hm,S*4).astype(np.float32)); print('PATH mean colour (linear)',cold.mean((0,1)).round(3),'height range mm',round(float(Hm.min()*1000),1),round(float(Hm.max()*1000),1))
# =============================================================== the stone: top 60% of the picture is walling laid in rough courses (0.6 m), the rest a sawn, weathered slab face (0.4 m)
def stone():
    S=2; n=512*S; px=1.0/n; rg=np.random.default_rng(12); Hm=np.full((n,n),-.014); mortar=lin('#8f897c'); Cm=np.zeros((n,n,3)); Cm[:]=mortar*(1+.08*fnoise(n,n,20,200,1,.3)[...,None])
    tones=[lin('#6f6d69'),lin('#7d7972'),lin('#5d5c5b'),lin('#8a8377'),lin('#746a5c'),lin('#66696b'),lin('#928a7a')]
    # walling: four rough courses; every stone's outline is its own, cut by hand: the joints wander
    yy,xx=np.meshgrid((np.arange(n)+.5)*px,(np.arange(n)+.5)*px,indexing='ij'); wx=xx+.010*fnoise(n,n,2,9,21)+.004*fnoise(n,n,10,40,22); wyv=yy+.009*fnoise(n,n,2,8,23)+.004*fnoise(n,n,10,40,24)
    tops=[0,.165,.30,.455,.60]; sid=np.zeros((n,n),int); dj=np.full((n,n),1.0); k=1; cols=[mortar]; tilt=[(0,0,0)]
    for ci in range(4):
        y0,y1=tops[ci],tops[ci+1]; cuts=[rg.uniform(0,.12)]
        while cuts[-1]<cuts[0]+1.0-.12: cuts.append(min(cuts[-1]+rg.uniform(.13,.38),cuts[0]+1.0))
        if cuts[-1]<cuts[0]+1.0: cuts[-1]=cuts[0]+1.0
        cuts=np.array(cuts); inrow=(wyv>=y0)&(wyv<y1); xr=(wx-cuts[0])%1.0+cuts[0]; j=np.clip(np.searchsorted(cuts,xr)-1,0,len(cuts)-2); d=np.minimum(np.minimum(xr-cuts[j],cuts[j+1]-xr),np.minimum(wyv-y0,y1-wyv))
        sid=np.where(inrow,k+j,sid); dj=np.where(inrow,d,dj)
        for q in range(len(cuts)-1): cols.append(tones[rg.integers(0,len(tones))]*rg.uniform(.78,1.15)*np.array([1,rg.uniform(.97,1.02),rg.uniform(.9,1.02)])); tilt.append((rg.uniform(-.05,.05),rg.uniform(-.06,.06),rg.uniform(-.003,.006)))
        k+=len(cuts)-1
    cols=np.array(cols); tilt=np.array(tilt); jw=.0055+.002*fnoise(n,n,3,20,25); face=np.clip((dj-jw)/.012,0,1); face=face*face*(3-2*face)
    Hw=-.014+face*(.016+tilt[sid][...,2]+tilt[sid][...,0]*((xx*7)%1-.5)*.05+tilt[sid][...,1]*((yy*9)%1-.5)*.04); Cw=np.where((face>.25)[...,None],cols[sid],Cm)
    wl=(yy<.6); Hm=np.where(wl,Hw,Hm); Cm=np.where(wl[...,None],Cw,Cm)
    wall=(np.arange(n)[:,None]<int(.6/px))*np.ones((1,n),bool); st=Hm>-.008
    g1=fnoise(n,n,4,60,5); g2=fnoise(n,n,60,500,6,.3); g3=fnoise(n,n,2,10,7)
    Hm+=np.where(st,.0030*g1+.0012*g2+.0010*g3,.002*g2)                                                           # split faces are rough; mortar is sandy
    Cm*=np.where(st,1+.10*g1+.06*g2,1)[...,None]
    lich=blur(np.clip((fnoise(n,n,6,40,8)-1.0)/.9,0,1),1.5)*st*np.clip(.5+fnoise(n,n,60,300,28,.2)*.5,0,1); Cm=Cm*(1-.5*lich[...,None])+lin('#a3a394')*.5*lich[...,None]   # pale lichen
    lich2=blur(np.clip((fnoise(n,n,14,90,18)-1.9)/.6,0,1),1.2)*st; Cm=Cm*(1-.4*lich2[...,None])+lin('#b3a05a')*.4*lich2[...,None]
    rowy=(np.arange(n)[:,None]*px); damp=np.clip((rowy-.42)/.18,0,1)*wall*np.clip(.6+.5*g3,0,1); Cm=Cm*(1-.35*damp[...,None]); mo=np.clip(damp*1.2,0,1)*(~st)*wall; Cm=Cm*(1-.7*mo[...,None])+np.array([.10,.16,.05])*.7*mo[...,None]   # the foot is damp, moss in its joints (the picture's row 0 is the top of the wall)
    # the slab: sawn stone, weathered: fine pits, faint bedding lines, a little lichen
    sl=~wall; bed=fnoise(n,1,2,30,9)[:,:1]*np.ones((1,n)); Hs=.0007*g2+.0012*g1+.0006*bed-.0025*np.clip(fnoise(n,n,40,300,10,.2)-1.6,0,2); cs=lin('#9c968a')*(1+.07*g1+.05*g2+.04*bed+.05*g3)[...,None]
    cs=cs*(1-.5*lich[...,None]*0+0); l3=np.clip((fnoise(n,n,5,50,11)-1.2)/.5,0,1); cs=cs*(1-.5*l3[...,None])+lin('#7f8468')*.5*l3[...,None]
    Hm=np.where(sl,Hs,Hm); Cm=np.where(sl[...,None],cs,Cm)
    ao=cavity(Hm,px,.02); ao=np.where(sl,np.clip(cavity(Hm,px,.004),.8,1.05),ao); col=Cm*(.28+.72*np.clip(ao,0,1)**1.3)[...,None]
    g=col.mean(-1,keepdims=True); col=np.clip((g+(col-g)*.8)*np.array([1.22,1.27,1.30]),0,1); save('stone_col.png',srgb(down(col,S))); save('stone_n.png',normal(down(Hm,S),px*S,1.0)*.5+.5); np.save(TX+'stone_h.npy',down(Hm,S*4).astype(np.float32)); print('STONE mean colour',down(col,S).mean((0,1)).round(3))   # toward the look study's wall (#97988c in sun, #6b6b61 dark, #bbbbb2 light): paler and greyer than my first pass
path(); stone()
for f in sorted(os.listdir(TX)): print(f,os.path.getsize(TX+f))
