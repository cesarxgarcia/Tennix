# other numbers the builders asked for: how patchy, how see-through, how deep the shade. -> tmp/extra.json
import sys,json; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np; from PIL import Image
Image.MAX_IMAGE_PIXELS=None
D='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; IM={k:np.asarray(Image.open(D+'ref/'+k+'.jpg').convert('RGB')).astype(float) for k in('r1','r2','r3','r4')}
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); Y=lambda p:lin(p/255)@[.2126,.7152,.0722]
R=lambda k,x0,y0,x1,y1:IM[k][y0:y1,x0:x1]
def blocks(L,n): h,w=L.shape; L=L[:h//n*n,:w//n*n]; return L.reshape(h//n,n,w//n,n).mean((1,3))
o={}
# clay patchiness (r1, in sun, ~400 px per metre there)
L=Y(R('r1',2350,5546,3290,6110)); o['clay_r1_patchiness_rms_percent']={f'{m} m blocks':round(float(blocks(L,int(400*m)).std()/L.mean()*100),1) for m in(.1,.25,.5,1.)}; o['clay_r1_grain_rms_percent_at_pixel']=round(float((L-blocks(L,8).repeat(8,0).repeat(8,1)[:L.shape[0],:L.shape[1]]).std()/L.mean()*100) if L.shape[0]%8==0 and L.shape[1]%8==0 else float((L[:L.shape[0]//8*8,:L.shape[1]//8*8]-blocks(L,8).repeat(8,0).repeat(8,1)).std()/L.mean()*100),1)
L=Y(R('r2',1640,1366,2130,1420)); o['clay_r2_patchiness_rms_percent']={f'{m} m blocks':round(float(blocks(L,int(60*m)).std()/L.mean()*100),1) for m in(.25,.5)}
# sun to shade ratios (linear light), same surface
def ratio(a,b,flt=None):
    A=R(*a).reshape(-1,3); B=R(*b).reshape(-1,3)
    if flt=='warm': B=B[B[:,0]>B[:,1]*1.08]; A=A[A[:,0]>A[:,1]*1.08]
    la,lb=np.median(lin(A/255),0),np.median(lin(B/255),0); return dict(sun_over_shade_luminance=round(float((la@[.2126,.7152,.0722])/(lb@[.2126,.7152,.0722])),1),shade_tint_rgb_ratio=[round(float(x),2) for x in (lb/la)/(lb/la).mean()])
def otsu(L):
    h,e=np.histogram(L,256); p=h/h.sum(); w=np.cumsum(p); m=np.cumsum(p*(e[:-1]+e[1:])/2); v=(m[-1]*w-m)**2/(w*(1-w)+1e-12); return e[np.argmax(v)+1]
def split(a): # one surface, part in sun and part in shade, in one box
    P=R(*a).reshape(-1,3); l=lin(P/255); L=l@[.2126,.7152,.0722]; t=otsu(L); la,lb=np.median(l[L>t],0),np.median(l[L<=t],0); return dict(sun_over_shade_luminance=round(float((la@[.2126,.7152,.0722])/(lb@[.2126,.7152,.0722])),1),shade_tint_rgb_ratio=[round(float(x),2) for x in (lb/la)/(lb/la).mean()],shade_share=round(float((L<=t).mean()),2))
o['shade_depth']={'clay r1 (tree shade)':ratio(('r1',2350,5546,3290,6110),('r1',141,5875,564,6580),'warm'),'clay r2 (hedge shade)':ratio(('r2',1636,1365,2133,1422),('r2',1252,1280,1365,1323),'warm'),
 'green court r4 (lounger and fence shade)':split(('r4',1440,1330,1490,1470)),'lawn r4 (walker shade)':split(('r4',1745,1255,1855,1278)),'clay r1 (player shade)':split(('r1',3150,5760,3560,5990))}
# see-through: how much a mesh dims what is behind it
def dim(a,b): return round(float(1-Y(R(*a)).mean()/Y(R(*b)).mean()),2)
o['mesh_dimming']={'r1 fine black net over the lake (through net vs just above it)':dim(('r1',3890,4067,4047,4096),('r1',3890,4000,4047,4045)),'r2 chain-link over sunlit clay (through mesh vs clear clay)':dim(('r2',1420,1540,1490,1585),('r2',1700,1390,1800,1420)),'r3 black net over the green court':dim(('r3',850,2270,1000,2370),('r3',900,2000,1150,2080))}
# cedar: how much sky shows through the crown (r1), rows between first and last tree pixel
P=R('r1',420,1560,2210,3300); sky=(P[...,2]>P[...,1])&(P[...,2]>P[...,0]+15)&(P.sum(2)>260); tot=ins=0; prof=[]
for row in sky:
    t=np.nonzero(~row)[0]
    if len(t)>50: a,b=t[0],t[-1]; tot+=b-a+1; ins+=row[a:b+1].sum(); prof.append(float(row[a:b+1].mean()))
o['cedar_r1_sky_seen_through_crown_share']=round(float(ins/tot),2); o['cedar_r1_sky_share_by_height_top_to_bottom_quarters']=[round(float(np.mean(q)),2) for q in np.array_split(prof,4)]
P=R('r3',40,300,500,840); sky=(P[...,2]>P[...,1])&(P.sum(2)>330); o['palm_r3_sky_share_in_the_frond_zone']=round(float(sky.mean()),2)
# water: ripple contrast after the slow gradient is taken out (48 px blocks)
for nm,a in(('lake r1 mid',('r1',3290,3384,4465,3666)),('lake r2 mid',('r2',796,981,981,1017)),('sea r4 far',('r4',2347,853,2546,967)),('sea r4 near',('r4',2247,1209,2503,1323)),('sea r3',('r3',495,851,891,931))):
    L=Y(R(*a)); n=48 if L.shape[0]>=96 else 16; Lc=L[:L.shape[0]//n*n,:L.shape[1]//n*n]; g=blocks(Lc,n).repeat(n,0).repeat(n,1); o.setdefault('water_ripple_rms_percent',{})[nm]=dict(fine=round(float((Lc-g).std()/L.mean()*100),1),whole_patch=round(float(L.std()/L.mean()*100),1))
# lawn: mown band contrast (r4)
L=Y(R('r4',1906,1308,2105,1536)); a,b=np.percentile(blocks(L,6),[15,85]); o['lawn_r4_band_light_over_dark']=round(float(b/a),2)
L=Y(R('r1',611,3910,1081,3995)); a,b=np.percentile(blocks(L,12),[15,85]); o['lawn_r1_light_over_dark_patches']=round(float(b/a),2)
# sky gradient
o['sky_luminance_horizon_over_zenith']={'r1':round(float(Y(R('r1',2632,1856,3008,1997)).mean()/Y(R('r1',1410,94,3290,376)).mean()),2),'r4':round(float(Y(R('r4',2347,711,2546,796)).mean()/Y(R('r4',2062,43,2489,171)).mean()),2),'r2':round(float(Y(R('r2',1515,569,1600,626)).mean()/Y(R('r2',910,21,1081,78)).mean()),2)}
# hedge: size of the light/dark speckle (r2, ~80 px per metre at the net post)
L=Y(R('r2',1060,1155,1195,1235)); L=L-L.mean(); F=np.fft.fft2(L); ac=np.fft.ifft2(np.abs(F)**2).real; ac/=ac[0,0]; hw=next(i for i in range(1,40) if ac[0,i]<.5); o['hedge_r2_speckle_half_width_px_and_m']=[hw,round(hw/80,3)]
json.dump(o,open('tmp/extra.json','w'),indent=1); print(json.dumps(o,indent=1))
