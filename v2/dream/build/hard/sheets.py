# Puts the raw stills (stills/raw, from stills.py) into the review sheets. python3 sheets.py
import sys,os; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image, ImageDraw
H=os.path.dirname(os.path.abspath(__file__)); R=H+'/stills/raw/'; S=H+'/stills/'
def fit(im,w,h,bg=(24,24,24)):
    im=im.convert('RGB'); k=min(w/im.width,h/im.height); im=im.resize((max(1,round(im.width*k)),max(1,round(im.height*k))),Image.LANCZOS); o=Image.new('RGB',(w,h),bg); o.paste(im,((w-im.width)//2,(h-im.height)//2)); return o
def lab(im,xy,t): d=ImageDraw.Draw(im); d.rectangle([xy[0],xy[1],xy[0]+7*len(t)+6,xy[1]+13],fill=(0,0,0)); d.text((xy[0]+3,xy[1]+1),t,fill=(255,255,255))
REF={'fence_bay':'r2_fence','fence_bay_b':'r2_fence','fence_span':'r2_fence','fence_post':'r3_posts','fence_corner':'r1_fence','fence_gate':'r1_fence','path_4m':'r4_loungers','strip_far_4m':'r4_wall','wall_3m':'r4_wall','steps_5':'r4_wall','bench_stone':'r4_wall','pot':'r2_fence','lounger':'r4_loungers','parasol_orange':'r2_umbrellas','parasol_white':'r2_umbrellas'}
for n,r in REF.items():                                                              # each module alone: four views and a near one, beside the matching crop of a reference photo
    sh=Image.new('RGB',(960,1080),(24,24,24))
    for i in range(4): sh.paste(fit(Image.open(R+'%s_%d.png'%(n,i)),480,360),((i%2)*480,(i//2)*360))
    sh.paste(fit(Image.open(R+n+'_near.png'),480,360),(0,720)); sh.paste(fit(Image.open(H+'/refcrops/%s.jpg'%r),480,360),(480,720)); lab(sh,(0,0),n+': alone, sun 75 degrees up'); lab(sh,(0,720),'near'); lab(sh,(480,720),'reference crop '+r+' (photo, reference only)'); sh.save(S+'asset_%s.jpg'%n,quality=90)
sh=Image.new('RGB',(1920,540*5),(24,24,24))                                          # the loop's cameras: today's frame | my things placed by the layout (land, water, hedge, ridges are grey-box stand-ins)
for i,f in enumerate((0,10,40,205)):
    b=Image.open(H+'/../rounds/base/F%03d.jpg'%f).convert('RGB').crop((0,36,1400,36+787)); sh.paste(b.resize((960,540),Image.LANCZOS),(0,i*540)); sh.paste(Image.open(R+'cam_f%03d.png'%f).convert('RGB'),(960,i*540)); lab(sh,(0,i*540),'today, frame %d'%f); lab(sh,(960,i*540),'frame %d: fence, paths, pots, benches (everything else: stand-ins)'%f)
sh.paste(Image.open(R+'cam_E1.png').convert('RGB'),(960,4*540)); lab(sh,(960,4*540),'E1 whole court, straight above, 46.7 m'); sh.save(S+'cams_sheet.jpg',quality=88)
sh=Image.new('RGB',(1920,1200),(24,24,24))                                           # 12 m of the right long side, beside r2
for i,nm in enumerate(('stretch_court','stretch_above','stretch_near')): sh.paste(Image.open(R+nm+'.png').convert('RGB'),((i%2)*960,(i//2)*600)); lab(sh,((i%2)*960,(i//2)*600),nm+(' (8 m from the fence, eye height)' if i==0 else ' (straight above)' if i==1 else ''))
sh.paste(fit(Image.open(H+'/refcrops/r2_1600.jpg'),960,600),(960,600)); lab(sh,(960,600),'r2 (photo, reference only)'); sh.save(S+'stretch_sheet.jpg',quality=88)
print(len(REF),'asset sheets, cams_sheet.jpg, stretch_sheet.jpg')
