# Far layers, step 4 (system python): the four strips into one picture; colour pushed out under the clear parts so edges stay clean.
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land')
import numpy as np, os
from PIL import Image
from params import *
SD=np.load('far/strip_dist.npz'); W,Hs=STRIP_PX; at=np.zeros((Hs*len(STRIPS),W,4),np.uint8)
for k in range(len(STRIPS)):
    a=np.asarray(Image.open('far/strip%d.png'%k).convert('RGBA')).astype(np.float32); al=a[...,3:]/255; rgb=np.where(al>0,a[...,:3]/np.maximum(al,1e-3),0) if False else a[...,:3].copy()
    known=a[...,3]>8; rgb[~known]=0
    for _ in range(12): # spread colour outward
        acc=np.zeros_like(rgb); cnt=np.zeros(known.shape,np.float32)
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0)): acc+=np.roll(rgb*known[...,None],(dy,dx),(0,1)); cnt+=np.roll(known,(dy,dx),(0,1))
        new=(~known)&(cnt>0); rgb[new]=acc[new]/cnt[new][:,None]; known=known|new
    rgb[~known]=rgb[known].mean(0) if known.any() else 0
    # the air, by distance (r2's numbers), then a glow along the skyline
    d=np.asarray(Image.fromarray(SD['D%d'%k]).resize((W,Hs),Image.BILINEAR)); T=np.exp(-d/HAZE_D)[...,None]; lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); enc=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
    L=lin(rgb/255.)*T+lin(np.array(HAZE_RGB)/255.)*(1-T)
    op=a[...,3]>127; first=np.where(op.any(0),op.argmax(0),Hs); below=np.clip(np.arange(Hs)[:,None]-first[None,:],0,None); g=(.0*np.exp(-below/9.)*(1-T[...,0])**.5)[...,None]; L=L*(1-g)+lin(np.array(SKY_RIM_RGB)/255.)*g
    rgb=enc(L)*255
    at[k*Hs:(k+1)*Hs,:,:3]=np.clip(rgb,0,255); at[k*Hs:(k+1)*Hs,:,3]=a[...,3]
im=Image.fromarray(at); im.save('far/far_atlas.png'); q=int(sys.argv[1]) if len(sys.argv)>1 else 80
im.save('far/far_atlas.webp',quality=q,method=6,exact=True); print('atlas',im.size,'png',os.path.getsize('far/far_atlas.png'),'webp q%d'%q,os.path.getsize('far/far_atlas.webp'))
bg=np.zeros_like(at[...,:3])+np.array([150,180,215],np.uint8); al=at[...,3:]/255.; Image.fromarray((at[...,:3]*al+bg*(1-al)).astype(np.uint8)).save('far/far_atlas_view.jpg',quality=88)
