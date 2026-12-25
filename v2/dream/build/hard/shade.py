# The ground shade pictures for the page's "decals" list (alpha = the share of the sun stopped; colour a blue-grey, never black).
#   python3 shade.py      -> out/r2/fence_shade.webp (posts, the mesh's veil, the top wire; 40 m square on the court's middle), out/r2/shelf_shade.webp (9 m square)
import sys,json,os,math
sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); import numpy as np; from PIL import Image,ImageDraw,ImageFilter
R2=os.path.dirname(os.path.abspath(__file__))+'/out/r2/'; TINT=(0x22,0x30,0x3f)
def save(a,name,q=82):
    a=np.clip(a,0,1); im=np.zeros(a.shape+(4,),np.uint8); im[...,:3]=TINT; im[...,3]=np.round(a*255); Image.fromarray(im,'RGBA').save(R2+name,'WEBP',quality=q,method=6,exact=True); print(name,a.shape,os.path.getsize(R2+name),'bytes  mean %.4f max %.3f'%(a.mean(),a.max()))
a=np.load(R2+'shelf_shade.npy'); im=Image.fromarray(np.round(a*255).astype(np.uint8)).resize((512,512),Image.BICUBIC).filter(ImageFilter.GaussianBlur(2.2)); save(np.asarray(im)/255.,'shelf_shade.webp')
D=json.load(open(R2+'fence_posts.json')); sx,sy,sz=D['sun_page']; kx,kz=sx/sy,sz/sy; N=4096; S=40.0; px=lambda x,z:((x+S/2)/S*N,(z+S/2)/S*N); sh=lambda x,z,y:(x-kx*y,z-kz*y)
veil=Image.new('L',(N,N),0); dv=ImageDraw.Draw(veil); line=Image.new('L',(N,N),0); dl=ImageDraw.Draw(line); post=Image.new('L',(N,N),0); dp=ImageDraw.Draw(post)
for T in D['tops']:                                                                         # each span of mesh: a band between the fence line and the shade of its hanging top
    top=[sh(x,z,y) for x,z,y in T]; foot=[(T[0][0],T[0][1]),(T[-1][0],T[-1][1])]; d=math.hypot(top[0][0]-foot[0][0],top[0][1]-foot[0][1]); ax,az=foot[1][0]-foot[0][0],foot[1][1]-foot[0][1]; L=math.hypot(ax,az)
    wide=abs((top[0][0]-foot[0][0])*az-(top[0][1]-foot[0][1])*ax)/L; cover=1-math.exp(-.30/max(wide,.05))   # 120 m of 2.5 mm wire a metre of run, laid into a band this wide
    dv.polygon([px(*foot[0])]+[px(*p) for p in top]+[px(*foot[1])],fill=int(255*min(.45,cover))); dl.line([px(*p) for p in top],fill=150,width=2)
for p in D['posts']:
    f=p['foot']; t=sh(p['top'][0],p['top'][1],p['top'][2]); dx,dz=t[0]-f[0],t[1]-f[1]; L=math.hypot(dx,dz); nx,nz=-dz/L*p['r'],dx/L*p['r']
    dp.polygon([px(f[0]+nx,f[1]+nz),px(t[0]+nx,t[1]+nz),px(t[0]-nx,t[1]-nz),px(f[0]-nx,f[1]-nz)],fill=255); dp.ellipse([px(f[0]-p['r'],f[1]-p['r']),px(f[0]+p['r'],f[1]+p['r'])],fill=255)
a=np.maximum(np.asarray(post.filter(ImageFilter.GaussianBlur(1.6)))/255.,np.maximum(np.asarray(veil.filter(ImageFilter.GaussianBlur(3)))/255.,np.asarray(line.filter(ImageFilter.GaussianBlur(1.2)))/255.*.8))
a=np.asarray(Image.fromarray(np.round(a*255).astype(np.uint8)).resize((2048,2048),Image.LANCZOS))/255.; save(a,'fence_shade.webp',q=78)
