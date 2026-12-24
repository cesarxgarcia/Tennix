# the fast court's surface as three pictures: colour, roughness, height (mm). 2048 px per 9.1 m across at S=1; run with S=2 for the still
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
RW,RL=9.145,18.285; S=int(sys.argv[1]) if len(sys.argv)>1 else 1
W,H=2048*S,4096*S; px=W/(2*RW); rng=np.random.default_rng(7)
def fbm(beta,lo=0,hi=1e9,seed=0,ax=(1,1)):
    r=np.random.default_rng(seed); fy=np.fft.fftfreq(H,1/(2*RL*px))[:,None]/(2*RL)*ax[1]; fx=np.fft.rfftfreq(W,1/(2*RW*px))[None]/(2*RW)*ax[0]
    f=np.sqrt(fx*fx+fy*fy); f[0,0]=1; a=f**(-beta/2)*(f>=lo)*(f<=hi); a[0,0]=0
    n=np.fft.irfft2(np.fft.rfft2(r.standard_normal((H,W)).astype(np.float32))*a,s=(H,W)).astype(np.float32); return (n-n.mean())/n.std()
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
X=((np.arange(W)+.5)/W*2-1)[None]*RW; Z=((np.arange(H)+.5)/H*2-1)[:,None]*RL
lin=lambda h:np.array([((int(h[i:i+2],16)/255+.055)/1.055)**2.4 if int(h[i:i+2],16)>10 else int(h[i:i+2],16)/255/12.92 for i in(1,3,5)],np.float32)
big=fbm(3.2,0,.5,1); mid=fbm(2.2,.2,8,2); fine=fbm(1.2,4,1e9,3); grit=fbm(0.2,40,1e9,4); roll=fbm(1.6,.05,30,5,(.05,1.6)) # roll: strokes of the squeegee, across the court
inside=((abs(X)<5.485)&(abs(Z)<11.885)).astype(np.float32)
C=np.where(inside[...,None]>0,lin('#456a94'),lin('#1f5292')).astype(np.float32)
mul=1+.05*big+.012*mid+.03*fine+.022*roll+.075*grit+.03*fbm(1.0,8,60,11)
# where feet go the coat is polished and paler; the fence side stays dirtier
foot=np.exp(-((abs(Z)-11.7)/1.3)**2)*np.exp(-(X/3.6)**2); edge=np.minimum(RW-abs(X),RL-abs(Z)); wall=np.exp(-edge/.55)
C*=mul[...,None]; g=C.mean(2,keepdims=True); fade=np.clip(.10+.05*big+.012*mid+.2*foot,0,.6)[...,None]; C=C*(1-fade)+(g*1.25+.012)*fade
# birdbaths: water stands in the low places and leaves a rim of silt where it dried
hgt=2.2*big+.35*mid; low=ss(-1.1,-2.3,big+.12*mid); rim=np.exp(-((big+.12*mid+1.25)/.07)**2)*ss(-.6,1,mid)
silt=lin('#8b8674'); a=np.clip(.16*low+.30*rim,0,1)[...,None]; C=C*(1-a)+silt*a
# grime in clouds, heavy along the walls
a=np.clip(.09*ss(-.3,2,fbm(3.4,.05,3,8))+.55*wall*ss(-1.2,1.2,mid+.4*fine),0,.8)[...,None]; C=C*(1-a)+lin('#5a5b4e')*a
# the coat worn through, grain by grain, to the asphalt's grey
wear=.8*foot+.35*wall+.26*mid+.36*fine+.24*grit+.22*big; t=ss(1.3,1.62,wear); C=C*(1-.8*t[...,None])+(lin('#8f8c84')*(1+.14*grit[...,None]))*.8*t[...,None]; hgt-=.5*t
rough=.62+.05*mid-.10*foot+.10*t+.08*wall+.04*grit-.06*low
def layer(draw,blur=0,ssn=1):
    im=Image.new('L',(W,H),0); draw(ImageDraw.Draw(im)); im=im.filter(ImageFilter.GaussianBlur(blur*S)) if blur else im; return np.asarray(im,np.float32)/255
U=lambda x:(x+RW)*px; V=lambda z:(z+RL)*px
# repair patches: a slightly newer coat, rolled on by hand
def patches(d):
    for x,z,w,h in[(-2.6,-13.9,1.5,.75),(3.4,-4.4,1.1,1.6),(-6.9,5.2,.9,2.2),(1.6,9.2,1.7,.8)]:
        pts=[(U(x+w/2*np.cos(q)*(abs(np.cos(q))**-.55 if abs(np.cos(q))>.2 else 1)*rng.uniform(.93,1.05)),V(z+h/2*np.sin(q)*rng.uniform(.93,1.05)*(abs(np.sin(q))**-.45 if abs(np.sin(q))>.2 else 1))) for q in np.linspace(0,6.28,46)[:-1]]
        d.polygon(pts,fill=255)
p=layer(patches,2.2)*np.clip(1-.25*fine,0,1); C*=(1-.17*np.clip(p,0,1))[...,None]; rough+=.06*p
# lines: rolled between tapes: thick paint, a bitten edge, dirt and grain showing through
def lines(d):
    L=11.885;Wd=5.485;Ws=4.115;Sv=6.4;w=.05
    r=lambda x0,z0,x1,z1:d.rectangle([U(x0),V(z0),U(x1)-1,V(z1)-1],fill=255)
    for s in(-1,1):
        r(-Wd,min(s*L,s*(L-.09)),Wd,max(s*L,s*(L-.09))); r(-Ws,s*Sv-w/2,Ws,s*Sv+w/2)
        for q in(Wd,Ws): r(min(s*q,s*(q-w)),-L,max(s*q,s*(q-w)),L)
        r(-w/2,min(s*L,s*(L-.19)),w/2,max(s*L,s*(L-.19)))
    r(-w/2,-Sv,w/2,Sv)
l=layer(lines,.55); l=ss(.36,.64,l+.07*fine+.05*grit); keep=1-ss(1.05,1.75,.62*foot+.5*mid+.55*fine+.35*grit); l*=.12+.88*keep
wc=lin('#e4e4dd')*(1+.03*mid+.045*fine)[...,None]; dirt=np.clip(.10+.09*mid+.10*fine+.25*foot,0,.5)[...,None]; wc=wc*(1-dirt)+lin('#8e9298')*dirt
C=C*(1-l[...,None])+wc*l[...,None]; hgt+=.55*l; rough=rough*(1-l)+.55*l
# cracks: they wander, fork, and run through the lines; parts of them filled once with a paler compound
def walk(x,z,a,n,step=.035,j=.55):
    P=[(x,z)];a0=a
    for _ in range(n): a+= rng.normal(0,j)*.5+(a0-a)*.16; x+=np.cos(a)*step*rng.uniform(.5,1.5); z+=np.sin(a)*step*rng.uniform(.5,1.5); P.append((x,z))
    return P
crk=[]
for x,z,a,n in[(9.1,-10.9,2.95,190),(-9.1,-3.2,.35,210),(4.6,-18.2,1.75,260),(-9.1,9.4,-.2,170),(6.5,18,-1.75,200)]:
    P=walk(x,z,a,n); crk.append((P,1.))
    for k in rng.integers(20,n-10,4): crk.append((walk(*P[k],a+rng.choice([-1,1])*rng.uniform(.6,1.3),int(rng.integers(12,48))),.55))
def cracks(d,k=1,fil=False):
    for P,w in crk:
        n=len(P)
        for i in range(n-1):
            if fil and not(.30<(i/n)<.42 and w==1): continue
            ww=max(1,px*w*(.0105+.005*np.sin(i*.21)+.003*np.sin(i*.9))*k*min(1,(n-i)/12)); d.line([(U(P[i][0]),V(P[i][1])),(U(P[i+1][0]),V(P[i+1][1]))],fill=255,width=int(round(ww)))
halo=layer(lambda d:cracks(d,7),7); C=C*(1-.34*np.clip(halo*(1+.4*fine),0,1)[...,None])+lin('#77756a')*.34*np.clip(halo*(1+.4*fine),0,1)[...,None]
fil=ss(.25,.6,layer(lambda d:cracks(d,4.5,True),1.2)+.06*fine); C=C*(1-.75*fil[...,None])+lin('#7f8f9f')*.75*fil[...,None]; hgt+=.5*fil
c=layer(cracks,.45)*(1-.9*fil); C*=(1-.88*c)[...,None]; hgt-=5*c; rough+=.2*c
# rubber: short curved drags behind and on the baseline; ball marks: small pale fuzz
def rub(d):
    for _ in range(330):
        s=rng.choice([-1,1]); x=rng.normal(0,2.7); z=s*(11.9+rng.normal(.35,.75)); a=rng.uniform(0,6.28); r=rng.uniform(.15,.8); n=rng.uniform(.12,.55); v=int(rng.uniform(25,120))
        d.arc([U(x-r),V(z-r),U(x+r),V(z+r)],np.degrees(a),np.degrees(a+n/r),fill=v,width=max(1,int(px*rng.uniform(.004,.013))))
r=layer(rub,.7)*np.clip(.75+.35*fine+.3*grit,0,1.3); C*=np.clip(1-.8*r,0,1)[...,None]; rough-=.1*r
def ball(d):
    for _ in range(420):
        x=rng.uniform(-4.4,4.4); z=rng.choice([-1,1])*rng.triangular(3,10.5,12.2); a=rng.uniform(.028,.042)*px; d.ellipse([U(x)-a*.8,V(z)-a*1.15,U(x)+a*.8,V(z)+a*1.15],fill=int(rng.uniform(30,120)))
b=layer(ball,1.1)*np.clip(.6+.5*grit,0,1.4); C=C*(1-.34*b[...,None])+lin('#b9c6d3')*.34*b[...,None]
s=np.clip(C,0,1); s=np.where(s<.0031308,s*12.92,1.055*s**(1/2.4)-.055)
Image.fromarray((np.clip(s,0,1)*255+.5).astype(np.uint8)).save('src/court_col.png'); Image.fromarray((np.clip(rough,.05,1)*255).astype(np.uint8)).save('src/court_rgh.png')
np.save('src/court_h.npy',hgt.astype(np.float32)); Image.fromarray((np.clip((hgt+8)/16,0,1)*65535).astype(np.uint16)).save('src/court_h.png')
Image.fromarray((np.clip(s,0,1)*255).astype(np.uint8)).resize((900,1800)).rotate(90,expand=True).save('src/court_prev.jpg')
