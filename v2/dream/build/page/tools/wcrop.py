# the water in three frames, enlarged, on one sheet, with a column of measured colours.   python3 wcrop.py <frames folder> <out.jpg>
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image; import numpy as np
d,o=sys.argv[1].rstrip('/')+'/',sys.argv[2]
A=Image.open(d+'F000.jpg').crop((0,380,520,470)).resize((1400,242),Image.LANCZOS); B=Image.open(d+'F040.jpg').crop((620,470,1400,580)).resize((1400,197),Image.LANCZOS); C=Image.open(d+'F120.jpg').crop((560,36,1400,180)).resize((1400,240),Image.LANCZOS)
s=Image.new('RGB',(1400,242+197+240+8),(0,0,0)); s.paste(A,(0,0)); s.paste(B,(0,246)); s.paste(C,(0,447)); s.save(o,quality=90)
for n,f,x0,x1,ys in (('F000 x 20..180','F000.jpg',20,180,range(400,462,4)),('F040 x 1040..1140','F040.jpg',1040,1140,range(500,566,4))):
    a=np.asarray(Image.open(d+f).convert('RGB')).astype(float); print(n, ' '.join('%d:#%02x%02x%02x'%((y,)+tuple(a[y:y+4,x0:x1].reshape(-1,3).mean(0).astype(int))) for y in ys))
