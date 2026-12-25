# The technical reviewer's shade measurements (review_tech/m2.py, sections 1 and 2), on any folder of frames:  python3 shade_m.py <dir> [<dir> …]
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np, os; from PIL import Image
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def im(f): return np.asarray(Image.open(f).convert('RGB')).astype(float)
def L(a): return lin(a/255)@[.2126,.7152,.0722]
hx=lambda c:'#%02x%02x%02x'%tuple(int(round(float(v))) for v in c)
BOX=[('pine crown F000','F000.jpg',(380,80,710,235)),('pine crown F031 right','F031.jpg',(1090,50,1390,220)),('pine crown F040 right','F040.jpg',(1115,40,1300,200)),('pines on bank F040','F040.jpg',(305,45,465,165)),
 ('cypress F000','F000.jpg',(1010,250,1120,440)),('cypress F010','F010.jpg',(1100,220,1230,450)),('hedge F017 body','F017.jpg',(1060,470,1340,520)),('hedge F000 near body','F000.jpg',(1100,520,1360,570)),('bank shrubs F031','F031.jpg',(30,50,190,140))]
SS=[('hedge shade on path F017','F017.jpg',(1150,520,1250,528),(1150,500,1250,508)),('pine shade on far strip F040','F040.jpg',(1100,566,1160,572),(1230,558,1380,566)),('player shadow on grass F010','F010.jpg',(560,700,640,730),(660,722,720,740))]
BOX2=[('pine crown F000','F000.jpg',(560,180,810,270)),('cypress F000','F000.jpg',(1010,250,1120,440)),('hedge F000 near body','F000.jpg',(1100,520,1360,570)),('hedge F017 body','F017.jpg',(1060,470,1340,520)),('hillside F031','F031.jpg',(0,100,480,430)),('hillside low F031','F031.jpg',(200,330,480,440)),('climber F031','F031.jpg',(1120,440,1260,520)),('bed trees F040','F040.jpg',(60,330,420,560))]
if '--r2' in sys.argv: BOX=BOX2; SS=[('player shadow on grass F010','F010.jpg',(560,700,640,730),(660,722,720,740))]; sys.argv.remove('--r2')
for d in sys.argv[1:]:
    print('==', d)
    for lab,f,b in BOX:
        if not os.path.exists(d+'/'+f): continue
        a=im(d+'/'+f)[b[1]:b[3],b[0]:b[2]]; mx=a.max(2); dk=a[mx<60] if (mx<60).any() else a.reshape(-1,3)
        srt=a.reshape(-1,3)[np.argsort(L(a).ravel())]; n=len(srt); lo=srt[:n//5].mean(0); hi=srt[-n//5:].mean(0)
        print(f'{lab:24s} black<10: {(mx<10).mean()*100:5.1f}%  <26: {(mx<26).mean()*100:5.1f}%  mean {hx(a.reshape(-1,3).mean(0))}  darkest fifth {hx(lo)}  lightest fifth {hx(hi)}  light/dark {L(hi)/max(L(lo),1e-4):6.1f}  blue/green dark {lin(lo/255)[2]/max(lin(lo/255)[1],1e-4):.2f}')
    for lab,f,bs,bh in SS:
        if not os.path.exists(d+'/'+f): continue
        A=im(d+'/'+f); cs=A[bs[1]:bs[3],bs[0]:bs[2]].reshape(-1,3).mean(0); ch=A[bh[1]:bh[3],bh[0]:bh[2]].reshape(-1,3).mean(0); r=lin(ch/255)/lin(cs/255)
        print(f'{lab:30s} sun {hx(cs)} shade {hx(ch)} sun/shade {L(cs)/max(L(ch),1e-5):6.1f}  shade tint R,B against G {r[0]/r[1]:.2f} {r[2]/r[1]:.2f}')
