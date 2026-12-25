# The reviewer's ruler: numbers for one box of any still, the same way the references were measured.
#   python3 probe.py image.jpg x0 y0 x1 y1 [veg|nosky|warm|grey|blue]
# prints: mean, sun and shade colour (Otsu split), darkest 5%, contrast (p95-p5)/(p95+p5) of linear luminance,
#         blue share B/(R+G+B) of the linear mean, Lab chroma, sun/shade luminance ratio, share of the box in sun.
# compare two boxes (haze):  python3 probe.py image.jpg x0 y0 x1 y1 -- X0 Y0 X1 Y1   (second box = the sky just above the far ridge) adds lum/sky.
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from PIL import Image
Image.MAX_IMAGE_PIXELS=None
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
hx=lambda c:'#%02x%02x%02x'%tuple(int(round(float(v))) for v in np.clip(c,0,255))
FILT={'veg':lambda P:(P[:,1]>=P[:,2])&(P[:,1]>=.8*P[:,0]),'nosky':lambda P:~((P[:,2]>P[:,1])&(P[:,2]>P[:,0])),'blue':lambda P:(P[:,2]>P[:,1])&(P[:,2]>P[:,0])&(P.sum(1)>150),'grey':lambda P:(P[:,0]>=.92*P[:,1])&(np.abs(P[:,0]-P[:,1])<=34),'warm':lambda P:P[:,0]>P[:,1]*1.08}
def otsu(L):
    h,e=np.histogram(L,256); p=h/h.sum(); w=np.cumsum(p); m=np.cumsum(p*(e[:-1]+e[1:])/2); v=(m[-1]*w-m)**2/(w*(1-w)+1e-12); return e[np.argmax(v)+1]
def lab(rgb8):
    l=lin(np.asarray(rgb8,float)/255); M=np.array([[.4124,.3576,.1805],[.2126,.7152,.0722],[.0193,.1192,.9505]]); x=l@M.T/np.array([.9505,1,1.089]); f=np.where(x>.008856,np.cbrt(x),7.787*x+16/116); return np.array([116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])])
def probe(im,box,flt=None):
    P=im[box[1]:box[3],box[0]:box[2]].reshape(-1,3).astype(float)
    if flt: P=P[FILT[flt](P)]
    l=lin(P/255); L=l@[.2126,.7152,.0722]; t=otsu(L); p5,p95=np.percentile(L,[5,95]); m=l.mean(0); lb=lab(srgb(m)*255)
    return dict(n=len(P),mean=hx(srgb(m)*255),sun=hx(np.median(P[L>t],0)),shade=hx(np.median(P[L<=t],0)),dark=hx(srgb(l[L<=p5].mean(0))*255),contrast=round(float((p95-p5)/(p95+p5)),3),blue_share=round(float(m[2]/m.sum()),3),chroma=round(float(np.hypot(lb[1],lb[2])),1),sun_over_shade=round(float(np.median(L[L>t])/max(1e-4,np.median(L[L<=t]))),1),sun_share=round(float((L>t).mean()),2),lum=round(float(L.mean()),4))
if __name__=='__main__':
    a=sys.argv[1:]; im=np.asarray(Image.open(a[0]).convert('RGB')); b=[int(v) for v in a[1:5]]; rest=a[5:]; flt=rest[0] if rest and rest[0] in FILT else None
    r=probe(im,b,flt); print(' '.join(f'{k}={v}' for k,v in r.items()))
    if '--' in rest:
        s=[int(v) for v in rest[rest.index('--')+1:][:4]]; q=probe(im,s); print('second box:',' '.join(f'{k}={v}' for k,v in q.items())); print('lum/sky =',round(r['lum']/q['lum'],2))
