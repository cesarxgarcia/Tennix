# tmp/measured.json + tmp/extra.json + tmp/today.json + the sizes read with tools/cam.py -> palette.json and palette.png
import sys,json; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image,ImageDraw,ImageFont
M=json.load(open('tmp/measured.json')); X=json.load(open('tmp/extra.json')); T=json.load(open('tmp/today.json'))
hz=M.pop('_haze')
_lin=lambda v:(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4); _L=lambda h:sum(w*_lin(int(h[i:i+2],16)/255) for w,i in zip((.2126,.7152,.0722),(1,3,5)))
for _v in M.values():
    for _s in _v:
        if _s.get('sun') and _s.get('shade'): _s['sun_over_shade']=round(_L(_s['sun'])/max(_L(_s['shade']),1e-4),1)
sizes={ # metres. How each was read is in look.md section 0. +-10% near the court, +-25% far from it.
 'r1':{'camera_height':6.4,'checks':{'far player':1.74,'net posts (true 1.07)':[1.08,1.04]},
  'side_fence_outside_doubles_sideline':3.2,'iron_railing_height':[1.0,1.06],'iron_railing_post_spacing':[1.4,1.5],'tall_net_post_height':3.1,'tall_net_post_spacing':6.7,
  'clay_runback_behind_baseline':7.1,'lawn_depth_behind_clay':10,'cedar_base_behind_baseline':16.7,'cedar_height':21.7,'cedar_crown_width':17.0,'cedar_trunk_diameter_at_2m':1.4,'cedar_trunk_diameter_at_flare':2.0,
  'practice_board_top':2.95,'cabana_height':1.75,'flower_border_height_at_least':0.6},
 'r2':{'camera_height':4.5,'checks':{'net post (true 1.07)':1.03},'hedge_crest_height':[2.1,2.6],'hedge_trough_height':[1.7,2.2],'hedge_scallop_depth':[0.3,0.7],'hedge_scallop_length_first_pass':[2.9,4.8],'hedge_scallop_length_first_pass_list':[4.75,4.07,2.87,3.3,3.7,3.1],'hedge_scallop_length_second_pass_tmp_r2hedge_py':[3.3,6.3],'hedge_foot_outside_doubles_sideline':[1.5,2.1],'chainlink_diamond_px':18,'fence_post_px':12,'fence_post_diameter_if_50mm_mesh':0.047,'fence_post_spacing_if_50mm_mesh':[2.9,3.3],'climber_leaf_length':[0.06,0.12],'climber_free_shoots_beyond_wire':[0.3,0.6]},
 'r4':{'camera_height':14.0,'checks':{'walker':1.62,'net posts (true 1.07)':[1.04,0.91]},'side_fence_outside_doubles_sideline':2.9,'side_fence_post_spacing':[3.2,7.1],'lawn_width_fence_to_stone_edge':14.0,'path_width':[0.5,0.6],'path_distance_from_fence':[5.1,10.0],'path_bend_length':10,
  'stone_edge_width':[1.0,1.3],'sea_rail_post_height':0.75,'sea_rail_post_spacing':[2.2,2.6],'stepping_stone_width':0.75,'stepping_stone_depth':0.85,'stepping_stone_gap':0.1,'lounger_pitch_side_by_side':0.9,'kerb_strip_width':0.5,'hedge_strip_width':2.0,'kerb_outside_doubles_sideline':4.0,
  'end_wall_height':0.5,'end_wall_behind_baseline':4.5,'cliff_height_visible_at_least':48}}
angles={'how':'elevation of the view ray above the far waterline, from the fitted cameras (tools/cam.py); r2 focal length has two estimates (2528 and 1825 px): with the second its angles grow by a third',
 'r2':{'far_waterline_below_horizon':1.15,'far_ridge':[8.0,8.5],'cloud_base_on_ridge':9.3,'left_flank_where_frame_cuts_it':11.1},
 'r1':{'far_waterline_below_horizon':0.9,'hill_across_lake_top':13.1,'slope_where_frame_cuts_it':16.9,'village_highest_houses':5.8,'cedar_top':16.5}}
page={'sun_elevation_deg':75,'sun_bearing_deg_from_plus_z_toward_plus_x':30,'shadow_length_over_height':0.268,'fence_line_x':9.145,'fence_line_z':18.285,'walker_lines_x':[10.0,10.3,-10.8],'fog':'FogExp2 #c8d5e0 density 0.004: 15% at 100 m, 98% at 500 m','lens_deg':40,'px_per_m_at_distance_d_on_1400x788':'1082/d'}
build={ # albedo to start from (linear reflectance of the luminance, from general knowledge, NOT measured here), to be tuned until the render reads the measured sun and shade colours
 'broadleaf foliage':0.09,'conifer foliage (cedar, cypress)':0.05,'palm frond':0.10,'mown lawn':0.11,'red clay':0.24,'limestone cliff':0.42,'gravel':0.32,'weathered paving stone':0.30,'terracotta roof tile':0.22,'white paint (loungers, umbrellas)':0.80,'dark green powder-coated steel':0.03,'bark (cedar)':0.12,'still deep water (diffuse part)':0.02}
out={'_about':'Colours sampled from the four reference photos (dream/ref/r1..r4.jpg). They are colours ON SCREEN after the photographer\'s grade, in sRGB: targets for the finished picture, not albedos. sun/shade = Otsu split of the patch by luminance unless a note says otherwise; deep and bright = darkest 8% and brightest 8%. crop gives the source photo and the pixel box in the full-size file. Made by look/tools/measure.py, extra.py, today.py, make_palette.py.',
 'elements':M,'haze_by_distance':hz,'haze_reading':{'r2 (the hazy, dreamy one)':'contrast of woodland falls 0.97 -> 0.43 at ~4 km -> 0.21 at ~10 km; the mean goes from #59683d to #577a8f to #618ea9: blue rises to the sky value first (B moved 30-47% of the way to the sky, G 10-23%, R 0-5%); luminance stays 0.27-0.37 of the sky just above the ridge: far mountains are always darker than the sky and never white.',
  'r1 (the clear one)':'at 2-3 km the green only loses colour (chroma 19.6 -> 6.2), darks lift from #020401 to #142328, contrast 0.98 -> 0.67-0.56; the blue ridges 7 km+ sit at 0.42-0.52 of the sky.','r3':'nothing measurable within 400 m: no haze on anything inside the terrace.'},
 'other_numbers':X,'sizes_m':sizes,'angles_deg':angles,'page_facts_read_from_the_repo':page,'starting_albedo_luminance':build,'page_today':T}
json.dump(out,open('palette.json','w'),indent=1)
# ---- swatch sheet
try: F=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',13); FB=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',16)
except Exception: F=FB=ImageFont.load_default()
rows=[(el,s) for el,v in M.items() for s in v]; RH=30; W=1500; H=70+len(rows)*RH+len(M)*26+40+sum(len(v['bands'])+2 for v in hz.values())*RH+len(T)*RH+60
im=Image.new('RGB',(W,H),(246,246,244)); d=ImageDraw.Draw(im); y=14
d.text((16,y),'Dream court: colours measured from the four reference photos (on-screen sRGB, sun | shade | deepest | brightest)',fill=(20,20,20),font=FB); y+=34
def sw(x,y,h,label):
    if not h: return
    d.rectangle([x,y+2,x+150,y+RH-3],fill=h); r,g,b=[int(h[i:i+2],16) for i in(1,3,5)]; d.text((x+6,y+7),f'{label} {h}',fill=(255,255,255) if .3*r+.6*g+.1*b<140 else (0,0,0),font=F)
last=None
for el,s in rows:
    if el!=last: d.text((16,y+5),el.upper().replace('_',' '),fill=(20,20,20),font=FB); y+=26; last=el
    d.text((30,y+7),s['sample'][:46],fill=(40,40,40),font=F)
    sw(430,y,s.get('sun') or s.get('colour'),'sun ' if 'sun' in s else 'all '); sw(590,y,s.get('shade'),'shade'); sw(750,y,s['deep'],'deep'); sw(910,y,s['bright'],'brt')
    d.text((1075,y+7),s['crop'],fill=(110,110,110),font=F); y+=RH
y+=20; d.text((16,y),'HAZE: the same kind of green at growing distance (mean | darkest 5% | brightest 5%), and the sky just above the far ridge',fill=(20,20,20),font=FB); y+=30
for k,v in hz.items():
    d.text((30,y+7),k+'  sky at the ridge',fill=(40,40,40),font=F); sw(430,y,v['sky_just_above_the_far_ridge'],'sky '); y+=RH
    for r in v['bands']:
        d.text((30,y+7),f"{r['band'][:32]}  ~{r['distance_m_estimate']} m",fill=(40,40,40),font=F); sw(430,y,r['mean'],'mean'); sw(590,y,r['dark'],'dark'); sw(750,y,r['bright'],'brt')
        d.text((920,y+7),f"contrast {r['contrast_michelson']}  blue share {r['blueness']}  chroma {r['chroma']}  lum/sky {r['lum_vs_sky_at_ridge']}",fill=(60,60,60),font=F); y+=RH
    y+=RH//2
y+=10; d.text((16,y),'THE PAGE TODAY (dream/rounds/base, v2/court/still-1.jpg), same measure',fill=(20,20,20),font=FB); y+=30
for k,v in T.items():
    if k[0]=='_': continue
    d.text((30,y+7),k,fill=(40,40,40),font=F); sw(430,y,v['sun'],'sun '); sw(590,y,v['shade'],'shade'); sw(750,y,v['dark'],'dark'); sw(910,y,v['mean'],'mean'); d.text((1075,y+7),f"contrast {v['contrast']}  blue share {v['blueness']}  sun/shade {v['sun_over_shade']}",fill=(60,60,60),font=F); y+=RH
im.crop((0,0,W,y+20)).save('palette.png'); print('palette.png',W,y+20,'rows',len(rows))
