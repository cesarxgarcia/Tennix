# camera from court points: ground homography -> focal length, pose -> measure heights and ground distances in metres.
# court coords: x across (m), z along (m), net at z=0; y up.
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np
def homog(W,I): # W: (n,2) ground x,z ; I: (n,2) pixels
    A=[]
    for (X,Z),(u,v) in zip(W,I):
        A.append([X,Z,1,0,0,0,-u*X,-u*Z,-u]); A.append([0,0,0,X,Z,1,-v*X,-v*Z,-v])
    _,_,Vt=np.linalg.svd(np.array(A,float)); H=Vt[-1].reshape(3,3); return H/H[2,2]
class Cam:
    def __init__(s,W,I,size,f=None):
        W=np.array(W,float); I=np.array(I,float); s.cx,s.cy=size[0]/2,size[1]/2
        s.H=homog(W,I); p=np.c_[W,np.ones(len(W))]@s.H.T; p=p[:,:2]/p[:,2:]; s.res=np.linalg.norm(p-I,axis=1)
        T=np.array([[1,0,-s.cx],[0,1,-s.cy],[0,0,1.]]); h=T@s.H; h1,h2,h3=h[:,0],h[:,1],h[:,2]
        # square pixels, principal point at centre: h1.w.h2=0 and h1.w.h1=h2.w.h2 with w=diag(1/f2,1/f2,1)
        a=h1[0]*h2[0]+h1[1]*h2[1]; b=h1[2]*h2[2]; f2a=-a/b if b!=0 else np.nan
        c=(h1[0]**2+h1[1]**2)-(h2[0]**2+h2[1]**2); d=h2[2]**2-h1[2]**2; f2b=c/d if d!=0 else np.nan
        s.fa,s.fb=np.sqrt(abs(f2a)),np.sqrt(abs(f2b)); s.f=f or (s.fa if f2a>0 else s.fb)
        Ki=np.diag([1/s.f,1/s.f,1]); r1=Ki@h1; r2=Ki@h2; t=Ki@h3; lam=2/(np.linalg.norm(r1)+np.linalg.norm(r2)); r1*=lam; r2*=lam; t*=lam
        if t[2]<0: r1,r2,t=-r1,-r2,-t
        r3=np.cross(r1,r2); # y up: world (X,Y,Z)->cam = r1*X + ry*Y + r2*Z + t ; ry = +-r3, pick the one pointing up in the image (v decreases)
        s.r1,s.r2,s.t=r1,r2,t; s.ry=r3 if (r3[1]<0) else -r3
        s.C=-np.linalg.inv(np.c_[r1,s.ry,r2])@t # camera position (x,y,z)
    def proj(s,X,Y,Z):
        p=s.r1*X+s.ry*Y+s.r2*Z+s.t; return np.array([s.f*p[0]/p[2]+s.cx,s.f*p[1]/p[2]+s.cy])
    def ground(s,u,v):
        q=np.linalg.inv(s.H)@np.array([u,v,1.]); return q[:2]/q[2]
    def height(s,base,top): # metres of a vertical thing with its foot at pixel base and its top at pixel top
        X,Z=s.ground(*base); lo,hi=0,200
        for _ in range(60):
            m=(lo+hi)/2
            if s.proj(X,m,Z)[1]>top[1]: lo=m
            else: hi=m
        return (lo+hi)/2
    def dist(s,a,b): return float(np.linalg.norm(s.ground(*a)-s.ground(*b)))
    def scale(s,u,v): # pixels per metre on the ground across the view, and per metre of height, at this ground pixel
        X,Z=s.ground(u,v); e=1e-2; hx=np.linalg.norm(s.proj(X+e,0,Z)-s.proj(X,0,Z))/e; hz=np.linalg.norm(s.proj(X,0,Z+e)-s.proj(X,0,Z))/e; hy=np.linalg.norm(s.proj(X,e,Z)-s.proj(X,0,Z))/e; return hx,hz,hy
def _ray(s,u,v):
    M=np.c_[s.r1,s.ry,s.r2]; d=M.T@np.array([(u-s.cx)/s.f,(v-s.cy)/s.f,1.]); return s.C,d
def on_x(s,u,v,x0): # where the view ray through a pixel meets the upright plane x=x0 -> (x,y,z)
    C,d=_ray(s,u,v); t=(x0-C[0])/d[0]; return C+d*t
def on_z(s,u,v,z0):
    C,d=_ray(s,u,v); t=(z0-C[2])/d[2]; return C+d*t
Cam.on_x=on_x; Cam.on_z=on_z
