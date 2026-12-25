# Como B beside round 3 of the far view, frames 0 and 40
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); from PIL import Image, ImageDraw
R='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/rounds/'; w,h=1100,int(1100*790/1400); S=Image.new('RGB',(2*w+4,2*h+4),(16,16,16)); d=ImageDraw.Draw(S)
for j,f in enumerate(('F000','F040')):
    for i,(lab,p) in enumerate((('Como B',R+'como/B_'+f+'.jpg'),('round 3 far',R+'r3far/'+f+'.jpg'))):
        im=Image.open(p).convert('RGB'); im=im.crop((0,35,im.width,int(35+im.width*790/1400))).resize((w,h),Image.LANCZOS); S.paste(im,(i*(w+4),j*(h+4))); d.rectangle((i*(w+4)+6,j*(h+4)+6,i*(w+4)+150,j*(h+4)+26),fill=(0,0,0)); d.text((i*(w+4)+10,j*(h+4)+10),lab+' '+f,fill=(255,255,255))
S.save(R+'r3far/sheet.jpg',quality=90); print(S.size)
