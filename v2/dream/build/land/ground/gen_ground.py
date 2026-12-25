# The painted ground, seen from straight above (system python): one picture for the terrace lawn, both paths, the far gravel strip,
# the bed, the cedar's needle floor, the lower terrace, the bank to the shore and the meadow above the wall.
# 84 m x 84 m, 2048 px (4.1 cm a pixel). Picture x = page x, picture up = page -z. Numbers: dream/layout/layout.json.
import sys,json,os; sys.path.insert(0,'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land/tools')
from npn import *; from PIL import ImageDraw
O='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land/ground/'; L=json.load(open(O+'../../layout/layout.json')); E={e['id']:e for e in L['elements']}
R=42.; N=2048; F=Field(N,N,2*R,2*R); pm=N/(2*R); X,Y=np.meshgrid((np.arange(N)+.5)/pm-R,(np.arange(N)+.5)/pm-R) # Y = -z (page), up in the picture
def poly(pts,soft=.05,wob=.0,seed=0): # pts in page (x,z); returns a 0..1 mask with a wandering edge
    im=Image.new('L',(N,N),0); ImageDraw.Draw(im).polygon([((x+R)*pm,(R+z)*pm) for x,z in pts],fill=255); m=np.asarray(im,np.float32)[::-1]/255.
    if not wob: return smooth(.25,.75,F.blur(m,soft))
    return smooth(.46,.54,F.blur(m,wob*2.5)+.12*np.clip(F.fbm(1.1,200+seed,3)+.5*F.fbm(.18,210+seed,2),-2.6,2.6)) # the edge wanders by about the wob, nothing changes away from it
def box(x0,x1,z0,z1,**k): return poly([(x0,z0),(x1,z0),(x1,z1),(x0,z1)],**k)
def lay(col,c,m): m=m[...,None]; return col*(1-m)+np.asarray(c)*m
big=F.fbm(9.,1,3); mid=F.fbm(2.6,5,3); fine=F.fbm(.35,9,3); grain=F.fbm(.09,13,2)
# --- rough grass and scrub everywhere first (the bank to the shore, the land behind)
col=np.array([.058,.085,.030])[None,None,:]*(1+.16*big+.10*mid+.08*fine+.05*grain)[...,None]; dry=smooth(.2,1.8,F.fbm(6.,20,5))[...,None]*.4; col=col*(1-dry)+np.array([.16,.15,.07])*dry
scr=smooth(.2,1.8,F.fbm(3.4,24,5,gain=.62)); col=lay(col,np.array([.026,.046,.018]),scr*.55) # dark shrub clumps
# --- lawns: mowing bands 0.55 m, light over dark 1.35, broad patches, worn lines
def lawn(mask,ang,seed,base=(.070,.118,.030),bw=.55):
    global col
    # mown in bands bw wide, each pass a little its own tone, the last cut's cross passes still faintly there (round 2)
    u=X*np.cos(ang)+Y*np.sin(ang)+.05*F.fbm(3.,300+seed,2); band=np.tanh(np.sin(np.pi*u/bw)*2.2); kb=np.floor(u/bw); per=((np.sin(kb*12.9898+seed)*43758.5453)%1.-.5)*.10
    u2=-X*np.sin(ang)+Y*np.cos(ang)+.05*F.fbm(3.,305+seed,2); cross=np.tanh(np.sin(np.pi*u2/bw)*2.2)*.045
    g=np.array(base)[None,None,:]*(1+.15*band*(1+.3*np.clip(big,-1,1))+per+cross+.09*big+.07*mid+.05*fine+.03*grain)[...,None]
    yel=smooth(.6,1.6,F.fbm(3.2,310+seed,4))[...,None]*.35; g=g*(1-yel)+np.array([.13,.14,.045])*yel; clo=smooth(1.2,1.9,F.fbm(.8,320+seed,3))[...,None]*.35; g=g*(1-clo)+np.array([.04,.09,.03])*clo
    col=lay(col,0,mask*0)+0; col[:]=col*(1-mask[...,None])+g*mask[...,None]
T=E['terrace']['poly']; top=poly(T+[(-13.6,60)][:0],wob=.0); shelf=box(-27,-9,-60,-19.4); topm=np.clip(top+shelf+box(-13.6,13,39,60),0,1); mown=np.clip(top+box(-13.6,13,39,60),0,1)
lawn(mown,np.pi/2,1); lt=E['lower_terrace']['poly']; lowt=poly(lt,wob=.10,seed=3); lawn(lowt*(1-topm),0.,2,(.047,.086,.030),.9)
# planting soil at the foot of the walls on the lower terrace: it tells the eye from above that the lawns lie at different heights
fb=np.clip(box(23.,24.3,-14.3,1.2,wob=.08,seed=31)+box(11.8,14.3,1.,34.,wob=.08,seed=32)+box(12.9,24.3,-14.4,-13.,wob=.08,seed=33),0,1)*lowt; col=lay(col,np.array([.036,.030,.022])*(1+.25*fine[...,None]+.2*grain[...,None]),fb*.92)
low=box(13.,23.,-13.,1.,soft=.03); lawn(low,np.pi/2,4,(.066,.110,.030),.9); meadow=box(-60,-16.3,-30,60,wob=.3,seed=5)
col=lay(col,np.array([.11,.12,.05])*(1+.12*big[...,None]+.07*mid[...,None]+.08*fine[...,None]+.05*grain[...,None]),meadow*.8) # the meadow above the wall: dry grass under the pines
FOOTL=[(-13.6,60.),(-13.6,6.),(-13.9,-4.),(-13.4,-12.),(-13.8,-22.),(-17.,-34.),(-23.,-50.),(-26.6,-60.)]
wood=poly(FOOTL+[(x-19.,z) for x,z in FOOTL[::-1]],wob=.5,seed=6); wf=np.array([.050,.052,.026])[None,None,:]*(1+.20*big+.16*mid+.14*fine+.08*grain)[...,None]; gc=smooth(.1,1.3,F.fbm(2.2,330,4))[...,None]*.6; wf=wf*(1-gc)+np.array([.030,.050,.022])*gc
col[:]=col*(1-wood[...,None])+wf*wood[...,None]
wear=np.zeros((N,N))
for (wx,wz,wr) in ((16.8,-1.5,2.4),(19.6,-2.6,2.2),(17.4,-9.0,2.4),(21.0,-7.6,2.2),(26.,10.,4.),(17.,22.,4.5),(28.,-18.,3.5)): wear=np.maximum(wear,smooth(wr,wr*.35,np.hypot(X-wx,Y+wz)+.5*F.fbm(1.5,340,3)))
wear=np.maximum(wear,.5*smooth(1.3,.2,np.abs(X-13.9)+.3*F.fbm(3.,341,3))*low); wm_=np.clip(low+lowt*(1-topm),0,1)*wear; col[:]=col*(1-.55*wm_[...,None])+np.array([.14,.135,.055])*(1+.1*fine[...,None])*.55*wm_[...,None]
# --- the cedar's floor: needles and bare earth
cx,cz=E['cedar']['at'][0],E['cedar']['at'][2]; rr=np.hypot(X-cx,Y+cz)+.8*F.fbm(2.,40,3); ned=smooth(6.5,3.0,rr)*topm; col=lay(col,np.array([.115,.075,.040])*(1+.18*fine[...,None]+.12*grain[...,None]),ned*.9)
# --- bed on the left: dark mulch; hedge foot: damp earth
bl=E['bed_left']; bed=box(bl['min'][0]+.1,bl['max'][0],bl['min'][2],bl['max'][2],wob=.06,seed=7); col=lay(col,np.array([.040,.030,.022])*(1+.25*fine[...,None]+.2*grain[...,None]),bed)
hg=E['hedge']; hed=box(hg['x'][0]-.15,hg['x'][1]+.05,hg['z'][0]-.3,hg['z'][1]+.3,wob=.05,seed=8); col=lay(col,np.array([.030,.028,.020])*(1+.2*fine[...,None]),hed)
# --- gravel: both paths, the strip at the far fence; pale, worn lighter down the middle, darker and greener at the edges, a stone edging
def gravel(x0,x1,z0,z1,seed,along='z'):
    global col
    m=box(x0,x1,z0,z1,wob=.045,seed=seed); core=box(x0+.12,x1-.12,z0+.12,z1-.12,wob=.05,seed=seed+1); c=((X-(x0+x1)/2)/((x1-x0)/2)) if along=='z' else ((-Y-(z0+z1)/2)/((z1-z0)/2))
    g=np.array([.40,.355,.29])[None,None,:]*(1+.05*mid+.05*fine+.07*grain+.08*np.exp(-(c/.45)**2)-.10*np.abs(c)**3)[...,None]; wet=smooth(.8,1.7,F.fbm(2.2,400+seed,3))[...,None]*.18; g=g*(1-wet)
    wd=smooth(1.2,1.9,F.fbm(.5,410+seed,3)+1.0*np.abs(c)**2)[...,None]*.6; g=g*(1-wd)+np.array([.07,.10,.035])*wd # grass coming in from the sides
    col[:]=col*(1-m[...,None])+np.array([.20,.19,.165])*(1+.1*fine[...,None])*m[...,None]; col[:]=col*(1-core[...,None])+g*core[...,None]
pr=E['path_right']; pc=E['path_right_to_cedar']; pl=E['path_left']; fs=E['far_strip']
gravel(8.95,pr['max'][0],pc['min'][2],60,11); gravel(pl['min'][0],-8.95,-60,60,13); gravel(fs['min'][0],fs['max'][0]+1.2,fs['min'][2],-18.1,15,'x')
# --- inside the fence: the page's court lies over this; a quiet earth colour in case a seam shows
col=lay(col,np.array([.20,.12,.075]),box(-9.0,9.0,-18.14,18.14))
# --- contact: darker and dirtier where ground meets a wall or the fence foot
fe=np.clip(box(-9.4,9.4,-18.55,18.55,soft=.12)-box(-8.9,8.9,-18.05,18.05,soft=.12),0,1); col*=(1-.16*fe)[...,None]
ed=np.clip(F.blur(topm,.5)-F.blur(topm,.05),-1,1); col*=(1-.5*np.clip(-ed,0,1)-.25*np.clip(ed,0,1))[...,None] # under the terrace walls and along their tops
# --- shade baked where the page's live shadow box (24 m round the middle) does not reach, or the caster is mine and never moves:
# the sun throws 0.27 x height toward -x, -z (layout sun.shadow_per_metre_of_height). Shade keeps the sky: bluer, about 0.4 of the sun.
SH=L['sun']['shadow_per_metre_of_height']
def cast(pts,h,keep_out=None):
    global col
    sh=np.zeros((N,N),np.float32)
    for k in range(7): t=k/6.; sh=np.maximum(sh,poly([(x+SH[0]*h*t,z+SH[1]*h*t) for x,z in pts],soft=.03))
    sh=F.blur(sh,.02+.012*h)*(1-(keep_out if keep_out is not None else 0)); col*=(1-sh[...,None]*np.array([.66,.60,.50]))
cast(T+[(-13.6,60)][:0],6.,np.clip(topm+low,0,1)); cast([(13.,-13.),(23.,-13.),(23.,1.),(13.,1.)],5.,np.clip(topm+low,0,1))
im_=Image.new('L',(N,N),0); ImageDraw.Draw(im_).line([((x+R)*pm,(R+z)*pm) for x,z in [(-12,-28),(4,-28),(2,-30),(5.5,-36),(15,-40),(24.5,-36),(30,-29),(42,-29)]],fill=255,width=int(2.2*pm)); peb=F.blur(np.asarray(im_,np.float32)[::-1]/255.,.5)*(.7+.3*np.clip(fine,-1,1))
col[:]=col*(1-.8*np.clip(peb,0,1)[...,None])+np.array([.30,.29,.25])*(1+.12*grain[...,None])*.8*np.clip(peb,0,1)[...,None]
# --- the edge of the picture goes to one colour so that land beyond it can hold the last pixel
m=np.minimum(np.minimum(X+R,R-X),np.minimum(Y+R,R-Y)); e=smooth(3.,0.2,m)[...,None]; col=col*(1-e)+np.array([.07,.09,.035])*e
save(to8(srgb(col)),O+'ground_color.png'); im=Image.open(O+'ground_color.png')
for q in (72,): im.save(O+'ground_color.webp',quality=q,method=6); print('ground_color 2048 webp q%d'%q,os.path.getsize(O+'ground_color.webp'))
im.resize((1024,1024),Image.LANCZOS).save(O+'check_ground.jpg',quality=88); im.crop((1180,560,2048,1200)).save(O+'check_ground_100.jpg',quality=90)
json.dump({'rect_page':{'x':[-R,R],'z':[-R,R]},'px':N,'m_per_px':2*R/N,'uv':'u = (x + 42) / 84, v = (42 - z) / 84 (v up)'},open(O+'ground.json','w'))
