import sys; sys.path.insert(0,'tools'); from cam import *
F=lambda x,y:(780+x/.8989,1090+y/.8989)
W=[(-5.485,11.885),(-4.115,6.4),(4.115,6.4),(0,6.4),(-5.485,-11.885),(-4.115,-11.885),(4.115,-11.885),(-6.4,0),(0,0)]
I=[F(190,415),F(590,282),F(1335,330),F(925,300),F(820,78),F(878,79),F(1297,93),F(578,172),F(1008,188)]
c=Cam(W,I,(2560,1707))
if __name__=='__main__':
    print('res',c.res.round(1),'f',round(c.fa),round(c.fb),'cam',c.C.round(2))
    print('net post h L',round(c.height(F(578,172),F(578,97)),2))
    from PIL import Image,ImageDraw
    im=Image.open('/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/ref/r2.jpg').convert('RGB'); d=ImageDraw.Draw(im)
    def L(a,b,col=(255,255,0),w=1):
        P=[tuple(c.proj(a[0]+(b[0]-a[0])*t,0,a[1]+(b[1]-a[1])*t)) for t in np.linspace(0,1,30)]; d.line(P,fill=col,width=w)
    for x in(-5.485,-4.115,4.115,5.485): L((x,-11.885),(x,11.885),(0,255,255),2)
    for z in(-11.885,-6.4,0,6.4,11.885): L((-5.485,z),(5.485,z),(0,255,255),2)
    for x in range(-16,9,1): L((x,-20),(x,14),(255,255,0) if x%5 else (255,0,0))
    for z in range(-20,15,1): L((-16,z),(8,z),(255,0,255) if z%5 else (255,0,0))
    im.crop((400,900,2560,1707)).save('tmp/r2_overlay.jpg',quality=88)
