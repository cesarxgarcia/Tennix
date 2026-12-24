# the sky photo without its own sun, turned so the sun sat at bearing AZ; saved as npy for Blender
import numpy as np,sys
A='/Users/cgair/Claude/Portfolio/Tennix/assets/sky/kloofendal_48d_partly_cloudy_puresky.hdr'
f=open(A,'rb').read(); i=f.index(b'\n\n')+2; j=f.index(b'\n',i); t=f[i:j].split(); h,w=int(t[1]),int(t[3]); p=j+1
o=np.zeros((h,w,4),np.uint8); a=np.frombuffer(f,np.uint8)
for y in range(h):
    p+=4
    for c in range(4):
        x=0
        while x<w:
            n=int(a[p]);p+=1
            if n>128: o[y,x:x+n-128,c]=a[p];p+=1;x+=n-128
            else: o[y,x:x+n,c]=a[p:p+n];p+=n;x+=n
L=(o[...,:3]*np.where(o[...,3]>0,np.ldexp(1.,o[...,3].astype(int)-136),0)[...,None]).astype(np.float32)
y,x=divmod(L.mean(2).argmax(),w); el=np.pi/2-(np.arange(h)+.5)/h*np.pi; d=np.arccos(np.clip(np.sin(el)[:,None]*np.sin(el[y])+np.cos(el)[:,None]*np.cos(el[y])*np.cos((np.arange(w)-x)/w*2*np.pi),-1,1))
L[d<.0175]=L[(d>=.0175)&(d<.026)].mean(0)
az=np.radians(30); ang=np.arctan2(-np.cos(az),np.sin(az)); u=(.5-ang/(2*np.pi))%1 # Blender: u=.5 looks along +X
L=np.roll(L,int(round(u*w))-x,axis=1); np.save('src/sky.npy',L); print('ok',L.max())
