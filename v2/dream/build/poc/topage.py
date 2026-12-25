# pano.png (Cycles, straight alpha) -> v2/dream/poc/far.webp and manifest_r4.json (= round 3 plants with this far picture)
import sys, json, os; sys.path.insert(0,'/Users/cgair/Library/Python/3.9/lib/python/site-packages')
import numpy as np
from PIL import Image
S='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/'; V='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/'
mode=sys.argv[1] if len(sys.argv)>1 else 'asis'
im=Image.open(S+'poc/pano.png').convert('RGBA'); a=np.asarray(im).copy()
if mode=='bake':
    sys.path.insert(0,S+'page/tools'); from backdrop_predict import file_for
    rgb,off=file_for(a[...,:3].astype(float)); a[...,:3]=np.clip(np.round(rgb),0,255).astype(np.uint8); print('unreachable mean', float(np.mean(off)))
h=a.shape[0]; el=21-26*(np.arange(h)+.5)/h; fade=np.clip((20-el)/4.5,0,1); fade=fade*fade*(3-2*fade); a[...,3]=np.round(a[...,3]*fade[:,None]).astype(np.uint8)   # the air thins out to nothing before the picture's top edge
os.makedirs(V+'poc',exist_ok=True); Image.fromarray(a).save(V+'poc/far.webp',quality=76,method=6); print('far.webp', os.path.getsize(V+'poc/far.webp'),'bytes', im.size)
m=json.load(open(V+'manifest_r3_plants.json')); m['backdrop']=[{"file":"poc/far.webp","az":[-62.0,138.0],"el":[-5.0,21.0],"centre":[0.0,1.7,0.0],"radius":2970,"reflect":True}]
m['assets']=[x for x in m['assets'] if x.get('id')!='vine_corner']
m['note']='Round 4: the far world rendered by Cycles (dream/poc/world.py, pano) behind round 3 plants. | '+m.get('note','')[:200]
json.dump(m,open(V+'manifest_r4.json','w'),indent=1); print('manifest_r4.json')
