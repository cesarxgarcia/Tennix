# Round 2: my page shots beside the round-1 page frames, whole and in crops.   python3 sheets2.py <dir under stills/> [crop name]
import sys,os
sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); from PIL import Image,ImageDraw
H=os.path.dirname(os.path.abspath(__file__)); R1=H+'/../rounds/r1/'; D=H+'/stills/'+sys.argv[1]+'/'
CROPS=dict(farwire=('F010',(0,330,640,470),2.2),rightfence=('F010',(600,270,1400,620),1.7),far0=('F000',(0,330,700,480),2),far40=('F040',(560,300,1400,600),1.6),shelf0=('F000',(640,400,1400,560),1.8),
           e1right=('E1',(940,36,1400,823),1.5),e1left=('E1',(240,36,470,823),1.5),f205r=('F205',(1150,36,1400,823),1.5),f205l=('F205',(0,36,200,823),1.5),pots=('F010',(1000,420,1400,620),3))
def pair(a,b,lab):
    w,h=a.size; im=Image.new('RGB',(w*2+12,h+22),(20,20,20)); im.paste(a,(0,22)); im.paste(b,(w+12,22)); d=ImageDraw.Draw(im); d.text((6,5),'round 1 (page) '+lab,fill=(230,230,230)); d.text((w+18,5),'round 2 (page, my files swapped in) '+lab,fill=(230,230,230)); return im
names=sys.argv[2:] or ['whole']
for n in names:
    if n=='whole':
        for f in('F000','F010','F040','F205','E1'):
            a=Image.open(R1+('E1_layout' if f=='E1' else f)+'.jpg').crop((0,36,1400,823)).resize((960,540),Image.LANCZOS); b=Image.open(D+f+'.jpg').crop((0,36,1400,823)).resize((960,540),Image.LANCZOS); pair(a,b,f).save(D+'cmp_'+f+'.jpg',quality=90)
    else:
        f,box,k=CROPS[n]; a=Image.open(R1+('E1_layout' if f=='E1' else f)+'.jpg').crop(box); b=Image.open(D+f+'.jpg').crop(box); s=lambda i:i.resize((round(i.size[0]*k),round(i.size[1]*k)),Image.LANCZOS)
        im=pair(s(a),s(b),f+' '+str(box))
        if im.size[0]>1900: A,B=s(a),s(b); im2=Image.new('RGB',(A.size[0],A.size[1]*2+50),(20,20,20)); im2.paste(A,(0,22)); im2.paste(B,(0,A.size[1]+48)); d=ImageDraw.Draw(im2); d.text((6,5),'round 1 (page) '+f+' '+str(box),fill=(230,230,230)); d.text((6,A.size[1]+30),'round 2 (page, my files swapped in)',fill=(230,230,230)); im=im2
        im.save(D+'crop_'+n+'.jpg',quality=92)
