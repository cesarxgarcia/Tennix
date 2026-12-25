# every crop used in the study: name -> (source, box in FULL-RES pixels). References only: never an asset.
import sys; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
D='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'
S={'r1':4.7,'r2':2560/1800,'r3':2000/1010,'r4':2560/1800}
P=[ # name, source, box in PREVIEW pixels (r1 1000 wide, r2 1800, r3 1010, r4 1800)
('cedar_whole_r1','r1',(60,300,480,860)),('cedar_crown_edge_r1','r1',(290,330,470,520)),('cedar_trunk_r1','r1',(190,560,300,830)),
('mountain_r1','r1',(440,320,1000,720)),('village_farshore_r1','r1',(320,600,700,720)),('village_slope_r1','r1',(600,540,1000,710)),
('lake_r1','r1',(320,690,1000,900)),('fence_posts_r1','r1',(620,780,1000,1030)),('court_edge_left_r1','r1',(0,880,330,1330)),
('lawn_lounger_r1','r1',(0,770,340,890)),('broadleaf_mid_r1','r1',(380,570,700,870)),('clay_close_r1','r1',(300,1080,720,1480)),
('fence_far_r1','r1',(200,760,480,870)),('shrubs_terrace_r1','r1',(680,830,1000,1010)),('sky_r1','r1',(0,0,1000,330)),
('hedge_scallop_r2','r2',(480,700,1580,900)),('hedge_detail_r2','r2',(700,740,1000,880)),('fence_climbers_r2','r2',(280,920,1720,1200)),('fence_post_detail_r2','r2',(820,930,1050,1200)),
('magnolia_r2','r2',(1380,0,1800,720)),('magnolia_detail_r2','r2',(1400,160,1640,420)),('cedar_r2','r2',(0,0,390,830)),('mountains_r2','r2',(90,270,1160,700)),
('lake_farshore_r2','r2',(180,620,840,770)),('roofs_umbrellas_r2','r2',(270,690,970,890)),('umbrella_detail_r2','r2',(440,720,720,840)),('palms_woodland_r2','r2',(880,370,1520,780)),
('sky_clouds_r2','r2',(140,0,1420,430)),('clay_edge_shadow_r2','r2',(560,800,1320,1110)),('lawn_r2','r2',(1080,730,1580,810)),
('palm_fronds_r3','r3',(0,140,420,770)),('palm_trunk_r3','r3',(50,680,180,1100)),('rocks_r3','r3',(0,980,660,1500)),('fence_posts_r3','r3',(140,660,780,900)),
('woodland_slope_r3','r3',(170,410,820,730)),('sea_horizon_r3','r3',(90,390,720,500)),('sky_r3','r3',(10,0,1010,430)),('court_edge_r3','r3',(120,780,740,1010)),('gravel_rocks_r3','r3',(10,770,310,910)),
('cliff_r4','r4',(0,0,1420,870)),('cliff_detail_r4','r4',(680,230,1220,620)),('climbers_cliff_r4','r4',(540,490,1120,870)),('lawn_path_r4','r4',(1030,820,1800,1200)),
('loungers_r4','r4',(1030,890,1280,1110)),('stone_edge_sea_r4','r4',(1380,800,1800,1200)),('sea_r4','r4',(1430,560,1800,900)),('court_edge_hedge_r4','r4',(430,820,730,1200)),
('fence_r4','r4',(980,830,1130,1110)),('stepping_stones_r4','r4',(1090,1050,1360,1130)),('tamarisk_r4','r4',(1140,710,1480,870)),('pines_top_r4','r4',(1000,0,1460,430)),('sky_r4','r4',(1300,0,1800,580)),
]
def box(name):
    for n,s,b in P:
        if n==name: return s,tuple(round(v*S[s]) for v in b)
if __name__=='__main__':
    ims={k:Image.open(D+'ref/'+k+'.jpg').convert('RGB') for k in S}
    for n,s,b in P:
        fb=tuple(round(v*S[s]) for v in b); c=ims[s].crop(fb)
        if max(c.size)>1800: k=1800/max(c.size); c=c.resize((round(c.size[0]*k),round(c.size[1]*k)),Image.LANCZOS)
        c.save(f'crops/{n}.jpg',quality=90); print(n,fb,c.size)
