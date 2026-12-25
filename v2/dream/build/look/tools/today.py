# the same measurements on the page as it is today (dream/rounds/base) and on the approved still -> tmp/today.json
import sys,json; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from PIL import Image
B='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/rounds/base/'
im=lambda f:np.asarray(Image.open(B+f+'.jpg' if f[0]=='F' else '/Users/cgair/Claude/Portfolio/Tennix/v2/court/still-1.jpg').convert('RGB')).astype(float)
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
hx=lambda c:'#%02x%02x%02x'%tuple(int(round(float(v))) for v in np.clip(c,0,255))
def otsu(L):
    h,e=np.histogram(L,256); p=h/h.sum(); w=np.cumsum(p); m=np.cumsum(p*(e[:-1]+e[1:])/2); v=(m[-1]*w-m)**2/(w*(1-w)+1e-12); return e[np.argmax(v)+1]
def st(f,b,veg=False):
    P=im(f)[b[1]:b[3],b[0]:b[2]].reshape(-1,3)
    if veg: P=P[(P[:,1]>=P[:,2])&(P[:,1]>=.8*P[:,0])]
    l=lin(P/255); L=l@[.2126,.7152,.0722]; t=otsu(L); p5,p95=np.percentile(L,[5,95]); m=l.mean(0)
    return dict(mean=hx(srgb(m)*255),sun=hx(np.median(P[L>t],0)),shade=hx(np.median(P[L<=t],0)),dark=hx(srgb(l[L<=p5].mean(0))*255),contrast=round(float((p95-p5)/(p95+p5)),3),blueness=round(float(m[2]/m.sum()),3),sun_over_shade=round(float(np.median(L[L>t])/max(1e-4,np.median(L[L<=t]))),1),lum=round(float(L.mean()),4))
o={'F040 near trees (15-25 m)':st('F040',(250,220,400,400),True),'F040 far hills (dome picture)':st('F040',(690,345,770,378)),'F040 cypress':st('F040',(628,300,650,420),True),'F040 sky high':st('F040',(880,50,1000,120)),'F040 sky above the hills':st('F040',(900,300,1000,322)),'F040 cloud':st('F040',(670,180,790,230)),
 'F040 wind-screen panel':st('F040',(700,495,900,560)),'F000 big tree (leaf cards)':st('F000',(850,60,1150,300),True),'F017 far hills left':st('F017',(20,180,100,230)),'F205 ground outside the fence':st('F205',(15,120,80,300)),'F166 clay with tree shade':st('F166',(1100,150,1300,500)),'F205 hard court with tree shade':st('F205',(1050,60,1240,480)),
 'still-1 near trees':st('still',(0,250,480,480),True),'still-1 far hills':st('still',(620,270,900,340)),'still-1 sky':st('still',(900,60,1300,140)),'still-1 sky above hills':st('still',(960,150,1040,180))}
o['F040 sky above the hills']=st('F040',(700,300,760,322)); o['F000 far hills left']=st('F000',(20,215,120,270)); o['F000 sky above those hills']=st('F000',(30,150,130,190)); o['F205 wind-screen panel from above']=st('F205',(90,150,135,500))
o['_far_land_over_sky_above_it']={'F040 hills / cloud base above':round(o['F040 far hills (dome picture)']['lum']/o['F040 sky above the hills']['lum'],2),'F000 hills / blue sky above':round(o['F000 far hills left']['lum']/o['F000 sky above those hills']['lum'],2),'still-1 hills / sky above':round(o['still-1 far hills']['lum']/o['still-1 sky above hills']['lum'],2),'references':'r2 0.27 to 0.37, r1 0.15 (2-3 km) to 0.52 (last ridge)'}
json.dump(o,open('tmp/today.json','w'),indent=1)
for k,v in o.items():
  if k[0]!='_': print(f'{k:34s}',' '.join(f'{a}={b}' for a,b in v.items()))
