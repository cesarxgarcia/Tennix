import sys; sys.path.insert(0,'tools'); from cam import *
W=[(-5.485,11.885),(-4.115,11.885),(-4.115,6.40),(4.115,6.40),(0,6.40),(0,0),(-6.40,0),(6.40,0),(-4.115,-11.885),(-4.115,-6.40),(4.115,-6.40),(0,-6.40)]
I=[(2224,6955),(2835,6632),(1610,5513),(3681,4943),(2770,5193),(1845,4670),(273,4972),(3002,4467),(285,4298),(502,4502),(1965,4298),(1290,4395)]
c=Cam(W,I,(4700,7050)); print('res px',c.res.round(1)); print('f',c.fa,c.fb,'cam pos',c.C.round(2))
print('net post L h',c.height((273,4972),(273,4678)),'R',c.height((3002,4467),(3002,4258)))
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
im=Image.open('/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/ref/r1.jpg').convert('RGB'); d=ImageDraw.Draw(im)
def L(a,b,col=(0,255,255),w=5):
    P=[tuple(c.proj(a[0]+(b[0]-a[0])*t,0,a[1]+(b[1]-a[1])*t)) for t in np.linspace(0,1,30)]; d.line(P,fill=col,width=w)
for x in(-5.485,-4.115,4.115,5.485): L((x,-11.885),(x,11.885))
for z in(-11.885,-6.4,0,6.4,11.885): L((-5.485,z),(5.485,z))
L((0,-6.4),(0,6.4))
for x in range(-12,13,2): L((x,-24),(x,14),(255,255,0),2)
for z in range(-24,15,2): L((-12,z),(12,z),(255,0,255),2)
im.crop((0,3300,4700,5200)).resize((1600,647)).save('tmp/r1_overlay_far.jpg',quality=88)
