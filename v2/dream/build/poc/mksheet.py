import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image, ImageDraw
S='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'
W,H=1920,1080
def fit(im):
    im=im.convert('RGB'); r=max(W/im.width,H/im.height); im=im.resize((round(im.width*r),round(im.height*r)),Image.LANCZOS); x=(im.width-W)//2; y=(im.height-H)//2; return im.crop((x,y,x+W,y+H))
v=Image.open('/private/tmp/claude-501/-Users-cgair-Claude-Portfolio-Tennix/a2768ab3-274a-4fbd-a2e7-876fcea2d865/images/53.webp'); vw,vh=v.size
v=v.crop((round(vw*.045),round(vh*.103),round(vw*.955),round(vh*.868)))
r2=Image.open(S+'rounds/r2/F000.jpg').crop((0,36,1400,824)); p=Image.open(S+'poc/f0.png').convert('RGB')
tiles=[fit(v),fit(r2),p,p.crop((480,180,1440,720)).resize((W,H),Image.LANCZOS)]
labs=['1  the video','2  ours, round 2','3  new: Cycles still, frame 0','4  close-up of 3']
sh=Image.new('RGB',(W*2,H*2)); d=ImageDraw.Draw(sh)
for i,(t,l) in enumerate(zip(tiles,labs)):
    x,y=(i%2)*W,(i//2)*H; sh.paste(t,(x,y)); d.rectangle((x,y,x+70+len(l)*26,y+84),fill='#000'); d.text((x+22,y+14),l,fill='#fff',font_size=48)
sh.save('/Users/cgair/Claude/Portfolio/Tennix/v2/dream/poc-far-world.jpg',quality=88); tiles[3].resize((1280,720)).save(S+'poc/crop.jpg',quality=85)
