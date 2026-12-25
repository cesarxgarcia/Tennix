# numpy noise and map helpers shared by the texture generators (system python 3.9, numpy + PIL)
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np
from PIL import Image
class Field:
    """Noise on a grid of ny x nx cells covering sy x sx metres; periodic (wraps), wavelengths in metres."""
    def __init__(s,ny,nx,sy,sx):
        s.ny,s.nx,s.sy,s.sx=ny,nx,sy,sx; s.fy=np.fft.fftfreq(ny,sy/ny)[:,None]; s.fx=np.fft.rfftfreq(nx,sx/nx)[None,:]
    def octave(s,wl,seed,ax=1.,ay=1.,bw=.45):
        w=np.random.default_rng(seed).standard_normal((s.ny,s.nx)); fr=np.hypot(s.fx*ax,s.fy*ay)+1e-9
        n=np.fft.irfft2(np.fft.rfft2(w)*np.exp(-(np.log(fr*wl))**2/(2*bw*bw)),s=(s.ny,s.nx)); return n/(n.std()+1e-12)
    def fbm(s,wl,seed,oct=5,gain=.5,ax=1.,ay=1.): return sum(gain**k*s.octave(wl/2**k,seed+k,ax,ay) for k in range(oct))/np.sqrt(sum(gain**(2*k) for k in range(oct)))
    def blur(s,a,sig): # gaussian, sigma in metres
        fr2=s.fx**2+s.fy**2; return np.fft.irfft2(np.fft.rfft2(a)*np.exp(-2*np.pi**2*sig*sig*fr2),s=(s.ny,s.nx))
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def normal_map(h,px_per_m_x,px_per_m_y,strength=1.): # h[j,i], j up; OpenGL convention
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5*px_per_m_x; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5*px_per_m_y; n=np.dstack([-dx*strength,-dy*strength,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2)[...,None]; return n
def to8(a): return (np.clip(a,0,1)*255+.5).astype(np.uint8)
def srgb(lin): lin=np.clip(lin,0,1); return np.where(lin<=.0031308,lin*12.92,1.055*lin**(1/2.4)-.055)
def save(a,path,**k): Image.fromarray(a[::-1]).save(path,**k) # arrays have j up; pictures have row 0 on top
