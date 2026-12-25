# Colours and haze numbers measured from the four reference photos -> palette.json, palette.png, tmp/patches_r*.jpg (where each patch sits).
# Boxes are in PREVIEW pixels (r1 1000 wide, r2 1800, r3 1010, r4 1800) unless the source name ends in '!' (full-res pixels).
import sys,json; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
D='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; S={'r1':4.7,'r2':2560/1800,'r3':2000/1010,'r4':2560/1800}
IM={k:np.asarray(Image.open(D+'ref/'+k+'.jpg').convert('RGB')) for k in S}
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,None)**(1/2.4)-.055)
hexs=lambda c:'#%02x%02x%02x'%tuple(int(round(float(v))) for v in np.clip(c,0,255))
def lab(rgb8):
    l=lin(np.asarray(rgb8,float)/255); M=np.array([[.4124,.3576,.1805],[.2126,.7152,.0722],[.0193,.1192,.9505]]); x=l@M.T/np.array([.9505,1,1.089]); f=np.where(x>.008856,np.cbrt(x),7.787*x+16/116); return np.array([116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])]).T if x.ndim>1 else np.array([116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])])
def px(src,box):
    full=src.endswith('!'); k=src.rstrip('!'); s=1 if full else S[k]; x0,y0,x1,y1=[int(round(v*s)) for v in box]; return IM[k][y0:y1,x0:x1].reshape(-1,3).astype(float),(k,x0,y0,x1,y1)
def otsu(L):
    h,e=np.histogram(L,256); p=h/h.sum(); w=np.cumsum(p); m=np.cumsum(p*(e[:-1]+e[1:])/2); mt=m[-1]; v=(mt*w-m)**2/(w*(1-w)+1e-12); return e[np.argmax(v)+1]
FILT={'veg':lambda P:(P[:,1]>=P[:,2])&(P[:,1]>=.8*P[:,0]),'nosky':lambda P:~((P[:,2]>P[:,1])&(P[:,2]>P[:,0])),'nosky0':lambda P:np.ones(len(P),bool),'blue':lambda P:(P[:,2]>P[:,1])&(P[:,2]>P[:,0])&(P.sum(1)>150),'grey':lambda P:(P[:,0]>=.92*P[:,1])&(np.abs(P[:,0]-P[:,1])<=34),'warm':lambda P:P[:,0]>P[:,1]*1.08}
def stat(src,box,mode,flt=None):
    P,where=px(src,box)
    if flt: P=P[FILT[flt](P)]
    l=lin(P/255); L=l@[.2126,.7152,.0722]; o=dict(crop=f'{where[0]}.jpg px {where[1]},{where[2]}-{where[3]},{where[4]}',n=len(P))
    if mode=='split':
        t=otsu(L); hi=P[L>t]; lo=P[L<=t]; o.update(sun=hexs(np.median(hi,0)),shade=hexs(np.median(lo,0)),sun_share=round(float((L>t).mean()),2))
    elif mode=='bands':
        a,b=np.percentile(L,[30,70]); o.update(sun=hexs(np.median(P[L>=b],0)),shade=hexs(np.median(P[L<=a],0)),note='light and dark thirds, both in sun')
    elif mode=='top':
        o.update(sun=hexs(np.median(P[L>=np.percentile(L,95)],0)),shade=hexs(np.median(P[L<=np.percentile(L,40)],0)),note='sun = brightest 5% (thin slats blur with what is behind)')
    elif mode=='sun': o.update(sun=hexs(np.median(P,0)))
    elif mode=='shade': o.update(shade=hexs(np.median(P,0)))
    else: o.update(colour=hexs(np.median(P,0)))
    q=np.percentile(L,[5,50,95]); o.update(deep=hexs(np.median(P[L<=np.percentile(L,8)],0)),bright=hexs(np.median(P[L>=np.percentile(L,92)],0)),lum_p5_p50_p95=[round(float(v),4) for v in q]); return o
E_=[ # element, sample name, source, box, mode, [filter]
('sky','r1 zenith (clear, deep)','r1',(300,20,700,80),'all'),('sky','r1 mid','r1',(300,200,700,260),'all'),('sky','r1 just over the ridge','r1',(560,395,640,425),'all'),
('sky','r2 blue high','r2',(640,15,760,55),'all'),('sky','r2 blue low','r2',(1150,240,1270,275),'all'),('sky','r2 pale at horizon','r2',(1065,400,1125,440),'all'),
('sky','r3 top','r3',(300,30,700,100),'all'),('sky','r3 low over the sea','r3',(300,385,600,410),'all'),('sky','r4 top','r4',(1450,30,1750,120),'all'),('sky','r4 at the sea horizon','r4',(1650,500,1790,560),'all'),
('clouds','r2 cumulus','r2',(960,170,1110,270),'split'),('clouds','r2 cloud underside','r2',(700,335,900,385),'all'),('clouds','r3 pink stratus','r3',(500,180,800,230),'all'),
('cedar','r1 crown','r1',(150,380,420,640),'split','veg'),('cedar','r1 trunk','r1',(233,640,251,790),'split'),('cedar','r2 crown (backlit, lower dense part)','r2',(30,560,200,700),'split','veg'),
('cypress_proxy_dark_conifer','r1 second cedar, shade side','r1',(20,560,110,700),'split','veg'),
('palm','r3 fronds','r3',(30,200,250,420),'split','veg'),('palm','r3 lower fronds, warm sun','r3',(170,570,380,700),'split','veg'),('palm','r3 trunk','r3',(85,720,125,1000),'split'),('palm','r2 fan palms','r2',(1150,600,1300,680),'split','veg'),('palm','r1 fan palms below terrace','r1',(700,845,780,905),'split','veg'),
('magnolia','r2 leaves','r2',(1450,150,1750,650),'split','veg'),('magnolia','r2 leaf undersides and stems (brown felt)','r2',(1450,150,1750,650),'all','warm'),
('woodland','r2 near (60-150 m)','r2',(1000,470,1350,640),'split','veg'),('woodland','r1 broadleaf (40 m)','r1',(480,680,620,780),'split','veg'),('woodland','r3 slope (50-200 m)','r3',(400,470,700,640),'split','veg'),('woodland','r4 pines on the cliff top','r4',(1050,20,1250,120),'split','veg'),('woodland','r4 tamarisks by the sea','r4',(1200,740,1420,820),'bands','veg'),('woodland','r1 olive below the terrace','r1',(705,800,770,840),'split','veg'),
('mountain','r1 wooded slope (1.5-2.5 km)','r1',(600,480,900,600),'bands'),('mountain','r1 upper slope (2.5-3.5 km)','r1',(880,380,1000,470),'bands'),('mountain','r1 second ridge through the cedars','r1!',(440,2620,560,2670),'all','blue'),('mountain','r1 last ridge through the cedars','r1!',(585,2500,640,2520),'all','blue'),
('mountain','r2 left flank (3-5 km)','r2',(300,470,560,640),'bands'),('mountain','r2 far ridge (8-12 km)','r2',(600,440,1000,560),'bands'),('mountain','r2 far shore strip (4-6 km)','r2',(700,655,800,672),'all'),
('village','r1 walls and roofs across the lake','r1',(350,655,440,690),'split'),('village','r1 roofs only (warm pixels)','r1',(350,655,440,690),'all','warm'),('village','r2 roof tiles (near villa)','r2',(350,722,540,755),'split','warm'),('village','r2 red wall','r2',(345,765,400,780),'all','warm'),('village','r2 cream wall','r2',(700,762,740,782),'all'),
('lake','r1 mid','r1',(700,720,950,780),'all'),('lake','r1 near shore','r1',(700,800,950,830),'all'),('lake','r2 near','r2',(200,700,280,760),'all','nosky0'),('lake','r2 mid','r2',(560,690,690,715),'all'),
('sea','r3','r3',(250,430,450,470),'all'),('sea','r4 far','r4',(1650,600,1790,680),'all'),('sea','r4 near the rocks','r4',(1580,850,1760,930),'bands'),
('hedge','r2 scalloped hedge','r2',(745,812,840,868),'split','veg'),('hedge','r2 scalloped hedge, second hump','r2',(862,782,932,846),'split','veg'),('hedge','r2 hedge face in shade','r2',(540,880,640,960),'all'),('hedge','r2 topiary blocks at the end','r2',(1280,720,1340,780),'split','veg'),('hedge','r4 flowering hedge by the kerb','r4',(525,985,560,1040),'split','veg'),
('climbers','r2 jasmine on the fence','r2',(330,990,640,1150),'split','veg'),('climbers','r4 creeper on the cliff','r4',(620,600,800,820),'split','veg'),
('lawn','r1','r1',(130,832,230,850),'bands','veg'),('lawn','r2 beyond the topiary','r2',(1158,772,1190,800),'split','veg'),('lawn','r4 (mown bands)','r4',(1340,920,1480,1080),'bands','veg'),
('clay','r1 in sun','r1',(500,1180,700,1300),'all'),('clay','r1 in tree shade','r1',(30,1250,120,1400),'all','warm'),('clay','r1 damp darker patches by the net','r1',(410,985,560,1010),'all','warm'),('clay','r2 in sun','r2',(1150,960,1500,1000),'all','warm'),('clay','r2 in hedge shade','r2',(880,900,960,930),'all','warm'),
('green_court','r3 in sun','r3',(300,880,600,960),'all'),('green_court','r4 in sun','r4',(800,950,1000,1150),'all'),
('rock','r3 boulders','r3',(40,1150,500,1450),'split','nosky'),('rock','r3 pale block','r3',(245,1125,365,1225),'split'),('rock','r4 cliff grey zone','r4',(100,200,500,500),'split'),('rock','r4 cliff ochre zone','r4',(1100,300,1250,420),'split'),('rock','r4 cliff whole','r4',(650,230,1250,480),'split'),
('gravel','r3 path','r3',(150,864,190,890),'all'),('gravel','r4 lawn path','r4!',(1815,1440,1875,1480),'all','grey'),
('stone','r4 sea edge paving','r4!',(2240,1440,2320,1485),'split','grey'),('stone','r4 stepping stones','r4!',(1650,1548,1870,1562),'split','grey'),('stone','r4 kerb by the court','r4!',(770,1400,840,1460),'all','grey'),('stone','r4 low wall at the far end','r4!',(1000,1231,1300,1240),'all'),('stone','r3 boulders by the path','r3',(150,834,221,858),'split'),
('fence','r1 green post','r1!',(3321,3950,3330,4300),'all'),('fence','r2 post','r2!',(1303,1500,1311,1680),'all'),('fence','r3 timber post','r3!',(1098,1370,1108,1560),'all'),('fence','r1 iron railing against foliage','r1!',(3560,4300,3566,4460),'all'),
('umbrella','r2 orange','r2',(495,772,550,786),'split'),('umbrella','r2 orange, underside and shaded gores','r2!',(690,1128,800,1142),'shade','warm'),('umbrella','r2 white','r2',(610,755,680,778),'split'),
('lounger','r4 white slats','r4!',(1640,1380,1700,1400),'top'),('lounger','r1 striped cabana','r1',(70,810,170,860),'split','nosky'),
('accents','r2 red maple','r2',(665,790,740,825),'split','warm'),('accents','r2 banana leaves','r2',(415,790,470,850),'split','veg'),('accents','r1 hydrangea border (flowers)','r1',(180,805,330,825),'split'),
]
out={}; boxes={k:[] for k in S}
for el,nm,src,box,mode,*fl in E_:
    o=stat(src,box,mode,fl[0] if fl else None); out.setdefault(el,[]).append(dict(sample=nm,**o)); k=src.rstrip('!'); s=S[k]; b=box if not src.endswith('!') else [v/s for v in box]; boxes[k].append((b,el))
# ---- haze: the same kind of green at growing distance. airlight A = the sky just above the far ridge.
def band(src,box,flt=None):
    P,_=px(src,box)
    if flt: P=P[FILT[flt](P)]
    l=lin(P/255); L=l@[.2126,.7152,.0722]; m=l.mean(0); p5,p95=np.percentile(L,[5,95]); dk=l[L<=p5].mean(0); br=l[L>=p95].mean(0); lb=lab(srgb(m)*255)
    return dict(mean=hexs(srgb(m)*255),dark=hexs(srgb(dk)*255),bright=hexs(srgb(br)*255),lum=round(float(L.mean()),4),contrast_michelson=round(float((p95-p5)/(p95+p5)),3),range_lin=round(float(p95-p5),4),blueness=round(float(m[2]/m.sum()),3),chroma=round(float(np.hypot(lb[1],lb[2])),1),hue_deg=round(float(np.degrees(np.arctan2(lb[2],lb[1]))%360),0),_dk=dk.tolist(),_m=m.tolist())
HZ={'r1':dict(air=('r1',(560,395,640,425)),bands=[('near broadleaf',40,('r1',(480,680,620,780)),'veg'),('shrubs below the terrace',45,('r1',(800,880,960,950)),'veg'),('wooded slope across the lake',2000,('r1',(600,480,900,600)),None),('upper slope',3000,('r1',(880,380,1000,470)),None),('second ridge, through the cedars',7000,('r1!',(440,2620,560,2670)),'blue'),('last ridge, through the cedars',15000,('r1!',(585,2500,640,2520)),'blue')]),
    'r2':dict(air=('r2',(1065,400,1125,440)),bands=[('near woodland',100,('r2',(1000,470,1350,640)),'veg'),('left flank',4000,('r2',(300,470,560,640)),None),('far shore strip',5000,('r2',(700,655,800,672)),None),('far ridge',10000,('r2',(600,440,1000,560)),None)]),
    'r3':dict(air=('r3',(300,385,600,410)),bands=[('near bushes behind the fence',25,('r3',(420,700,540,790)),'veg'),('slope',120,('r3',(400,470,700,640)),'veg'),('headland',400,('r3',(460,447,640,475)),'veg')])}
hz={}
for k,v in HZ.items():
    A=lin(px(*v['air'])[0]/255).mean(0); LA=float(A@[.2126,.7152,.0722]); rows=[]; near=None
    for nm,d,(s,b),fl in v['bands']:
        r=band(s,b,fl); dk=np.array(r.pop('_dk')); m=np.array(r.pop('_m'))
        if near is None: near=dict(dk=dk,rng=r['range_lin'],m=m,c=r['contrast_michelson'])
        vr=np.clip((m-near['m'])/(A-near['m']),-1,1)
        r.update(band=nm,distance_m_estimate=d,darks_lifted_toward_sky=[round(float(x),3) for x in np.clip((dk-near['dk'])/(A-near['dk']),0,1)],mean_moved_toward_sky_rgb=[round(float(x),3) for x in vr],contrast_kept=round(float(r['contrast_michelson']/near['c']),2),range_kept=round(float(min(1.5,r['range_lin']/near['rng'])),2),lum_vs_sky_at_ridge=round(r['lum']/LA,2)); rows.append(r); boxes[k].append(([*b] if not s.endswith('!') else [x/S[k] for x in b],'HAZE '+nm))
    hz[k]=dict(sky_just_above_the_far_ridge=hexs(srgb(A)*255),bands=rows)
out['_haze']=hz
json.dump(out,open('tmp/measured.json','w'),indent=1)
for k in S:
    im=Image.open(D+'ref/'+k+'.jpg').convert('RGB'); w=round(im.size[0]/S[k]); im=im.resize((w,round(im.size[1]/S[k])),Image.LANCZOS); d=ImageDraw.Draw(im)
    for b,el in boxes[k]: d.rectangle([b[0],b[1],b[2],b[3]],outline=(255,0,255) if el.startswith('HAZE') else (255,255,0),width=2); d.text((b[0]+2,b[1]+1),el[:14],fill=(255,255,255))
    im.save(f'tmp/patches_{k}.jpg',quality=85)
for el,v in out.items():
    if el[0]=='_': continue
    for s in v: print(f"{el:12s} {s['sample']:42s} "+' '.join(f"{k}={s[k]}" for k in('sun','shade','colour','deep','bright','sun_share') if k in s))
for k,v in hz.items():
    print(k,'sky at ridge',v['sky_just_above_the_far_ridge'])
    for r in v['bands']: print(f"   {r['band']:34s} {r['distance_m_estimate']:6d} m mean {r['mean']} dark {r['dark']} bright {r['bright']} contrast {r['contrast_michelson']} kept {r['contrast_kept']} range kept {r['range_kept']} blue {r['blueness']} chroma {r['chroma']} hue {r['hue_deg']} darks lifted {r['darks_lifted_toward_sky']} mean moved {r['mean_moved_toward_sky_rgb']} lum/sky {r['lum_vs_sky_at_ridge']}")
