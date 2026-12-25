# puts the two passes of each frame together and lays the sheets out beside the reference crops (system python)
import sys,os,glob; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); from PIL import Image, ImageDraw
S=os.path.dirname(os.path.abspath(__file__))+'/'; R=S+'../refcrops/'
def grade(im):
    # the page's grade on display values (v2/js/paint/lens.js, look "court"): contrast 1.24 about mid grey, saturation 1.16
    import numpy as np
    c=np.asarray(im.convert('RGB'),float)/255.; c=(c-.5)*1.24+.5; l=(c*np.array([.2126,.7152,.0722])).sum(-1,keepdims=True); c=l+(c-l)*1.16; return Image.fromarray((np.clip(c,0,1)*255+.5).astype('uint8'))
def comp(tag):
    f=grade(Image.open(S+tag+'_sky.png'))
    for k in ('lake','far','near'): n=Image.open(S+tag+'_'+k+'.png').convert('RGBA'); f.paste(n,(0,0),n)
    f.save(S+tag+'.jpg',quality=92); return f
def label(im,t): d=ImageDraw.Draw(im); d.rectangle((0,0,8+7*len(t),16),fill=(0,0,0)); d.text((4,2),t,fill=(255,255,255)); return im
def fit(im,w,h): im=im.convert('RGB'); k=min(w/im.width,h/im.height); im=im.resize((int(im.width*k),int(im.height*k)),Image.LANCZOS); bg=Image.new('RGB',(w,h),(20,20,20)); bg.paste(im,((w-im.width)//2,(h-im.height)//2)); return bg
R1='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/rounds/r1/'
if glob.glob(S+'f000_far.png'):
    tags=('f000','f010','f040','f080','f266','E1'); fr={t:comp(t) for t in tags}
    for n,part in enumerate((tags[:3],tags[3:])):
        sh=Image.new('RGB',(1920,1620),(20,20,20))
        for i,t in enumerate(part):
            p=Image.open(R1+('E1.jpg' if t=='E1' else 'F%s.jpg'%t[1:])).convert('RGB'); p=p.crop((0,36,p.width,824)).resize((960,540),Image.LANCZOS) if p.height==900 else fit(p,960,540)
            sh.paste(label(p,'round 1 in the page, '+t),(0,i*540)); sh.paste(label(fr[t].copy(),'round 2, land alone (stand-in court; no fence, plants, people), '+t),(960,i*540))
        sh.save(S+'sheet_r2_%d.jpg'%(n+1),quality=90)
for name,ref in (('wall','r4_lawn_edge.jpg'),('ground','r4_lawn_edge.jpg')):
    fs=sorted(glob.glob(S+name+'_?_*.png'))
    if len(fs)<4: continue
    sh=Image.new('RGB',(2880,1080),(20,20,20))
    for i,f in enumerate(fs[:4]): sh.paste(label(Image.open(f).convert('RGB'),os.path.basename(f)[:-4]),((i%2)*960,(i//2)*540))
    sh.paste(label(fit(Image.open(R+ref),960,1080),'reference '+ref),(1920,0)); sh.save(S+'sheet_'+name+'.jpg',quality=90)
print('sheets',[os.path.basename(p) for p in glob.glob(S+'sheet_*.jpg')])
