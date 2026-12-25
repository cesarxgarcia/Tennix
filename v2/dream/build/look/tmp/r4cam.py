import sys; sys.path.insert(0,'tools'); from cam import *
F=lambda x,y:(600+x/1.4545,1150+y/1.4545)
W=[(-5.485,-11.885),(-4.115,-11.885),(4.115,-11.885),(5.485,-11.885),(-4.115,-6.4),(4.115,-6.4),(0,-6.4),(0,0),(-6.4,0),(6.4,0)]
I=[F(648,210),F(710,209),F(1082,207),F(1143,207),F(662,336),F(1097,334),F(878,335),F(852,558),F(403,563),F(1305,562)]
c=Cam(W,I,(2560,1707)); 
if __name__=='__main__':
    print('res',c.res.round(1),'f',round(c.fa),round(c.fb),'cam',c.C.round(2))
    print('net post h L',round(c.height(F(403,563),F(403,490)),2),'R',round(c.height(F(1305,562),F(1305,497)),2))
    from PIL import Image,ImageDraw
    im=Image.open('/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/ref/r4.jpg').convert('RGB'); d=ImageDraw.Draw(im)
    def L(a,b,col=(255,255,0),w=1):
        P=[tuple(c.proj(a[0]+(b[0]-a[0])*t,0,a[1]+(b[1]-a[1])*t)) for t in np.linspace(0,1,30)]; d.line(P,fill=col,width=w)
    for x in range(-14,41,2): L((x,-22),(x,12),(255,255,0) if x%10 else (255,0,0))
    for z in range(-22,13,2): L((-14,z),(40,z),(255,0,255) if z%10 else (255,0,0))
    im.crop((500,1050,2560,1707)).save('tmp/r4_overlay.jpg',quality=88)
