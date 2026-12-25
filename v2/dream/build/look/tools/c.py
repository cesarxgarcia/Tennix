# cut a view: python3 tools/c.py r1 x0 y0 x1 y1 out [maxw]   (coords in full-res pixels)
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
D='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'
def src(n):
    if n in('r1','r2','r3','r4'): return D+'ref/'+n+'.jpg'
    if n=='still': return '/Users/cgair/Claude/Portfolio/Tennix/v2/court/still-1.jpg'
    if n.startswith('F'): return D+'rounds/base/'+n+'.jpg'
    return n
a=sys.argv; im=Image.open(src(a[1])).convert('RGB'); x0,y0,x1,y1=map(int,a[2:6]); 
if x1<=0: x1=im.size[0]
if y1<=0: y1=im.size[1]
c=im.crop((x0,y0,x1,y1)); mw=int(a[7]) if len(a)>7 else 1400
if c.size[0]>mw or c.size[1]>mw:
    s=mw/max(c.size); c=c.resize((round(c.size[0]*s),round(c.size[1]*s)),Image.LANCZOS)
c.save(a[6],quality=92); print(a[6],c.size)
