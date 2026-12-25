# r2 hedge: crest and trough heights and where they stand along the court. Each top point is dropped straight down
# to the hedge's foot line on the ground (x = x0, parallel to the sideline); x0 is not seen (shade), so two values bracket it.
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages'); sys.path.insert(0,'tools'); sys.path.insert(0,'tmp')
import numpy as np; from r2cam import c
top=[('crest',1010,1178),('trough',1095,1166),('crest',1175,1118),('trough',1300,1150),('crest',1375,1068),('trough',1440,1095),('crest',1500,1045),('trough',1560,1062),('crest',1600,1038)]  # full-size pixels read off tmp/g_r2_hedge_full.jpg, +-10 px
for x0 in(-7.0,-7.6):  # the two magenta lines in tmp/g_r2_hedge_full.jpg; the foot is in shade between them
    print('foot line x =',x0); zs=[]
    for k,u,v in top:
        lo,hi=-30.,30.
        for _ in range(50):
            m=(lo+hi)/2
            if c.proj(x0,0,m)[0]<u: hi=m   # farther along -z lies further right in this photo
            else: lo=m
        b=c.proj(x0,0,m); h=c.height((b[0],b[1]),(u,v)); zs.append((k,m)); print(f'  {k:6s} px {u},{v}  z {m:6.2f}  height {h:4.2f}')
    cz=[z for k,z in zs if k=='crest']; print('  crest to crest:',[round(a-b,2) for a,b in zip(cz,cz[1:])])
