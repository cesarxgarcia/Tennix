# a crop with a labelled grid, to read pixel positions. python3 tools/grid.py src x0 y0 x1 y1 out outw step   (FULL-RES coords; labels are full-res)
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
D='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'
a=sys.argv; n=a[1]; p=D+'ref/'+n+'.jpg' if n[0]=='r' else (D+'rounds/base/'+n+'.jpg' if n[0]=='F' else '/Users/cgair/Claude/Portfolio/Tennix/v2/court/still-1.jpg')
im=Image.open(p).convert('RGB'); x0,y0,x1,y1=map(int,a[2:6]); ow=int(a[7]); st=int(a[8])
c=im.crop((x0,y0,x1,y1)); k=ow/c.size[0]; c=c.resize((ow,round(c.size[1]*k)),Image.LANCZOS); d=ImageDraw.Draw(c)
x=(x0//st+1)*st
while x<x1:
    X=(x-x0)*k; d.line([(X,0),(X,c.size[1])],fill=(255,255,0),width=1); d.text((X+2,2),str(x),fill=(255,255,0)); d.text((X+2,c.size[1]-12),str(x),fill=(255,255,0)); x+=st
y=(y0//st+1)*st
while y<y1:
    Y=(y-y0)*k; d.line([(0,Y),(c.size[0],Y)],fill=(0,255,255),width=1); d.text((2,Y+1),str(y),fill=(0,255,255)); d.text((c.size[0]-34,Y+1),str(y),fill=(0,255,255)); y+=st
c.save(a[6],quality=90); print(c.size)
