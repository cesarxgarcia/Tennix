# Round 2: where each of my files goes, for the live agent's manifest (dream/page/tools/manifest.py reads the same rows).   python3 recipe2.py [shelf_y]
import json,os,sys
H=os.path.dirname(os.path.abspath(__file__)); R2=H+'/out/r2/'; YS=float(sys.argv[1]) if len(sys.argv)>1 else -1.0; SH=[19.2,YS,-8.3]          # the shelf set's origin on the land agent's lake lawn (land/bank_anchors.json lake_lawn: y -1.0, x 13..23, z -13..+1); the parasols stand on its spots (17.4, -9.0) and (21.0, -7.6)
B=json.load(open(R2+'build.json')); n=lambda g:B[g]['dpk']
rec=dict(note='hard, round 2. All four files are built where they stand (one copy at the origin), except shelf_set, placed on the lower lawn shelf. Page metres.',
 replaces=['fence_bay','fence_span','fence_post','fence_corner','fence_gate','fence_gate_l','paths','pots'],
 assets=[dict(id='fence_run',file='fence_run.dpk',phase=0,cast=False,instances=[[0,0,0,0,1]],note='posts, gate frames, mesh and wires of the whole fence; its shade is the decal fence_shade.webp, so it casts nothing live'),
  dict(id='paths',file='paths.dpk',phase=0,cast=False,receive=True,instances=[[0,0,0,0,1]]),
  dict(id='pots',file='pots.dpk',phase=0,cast=True,instances=[[0,0,0,0,1]]),
  dict(id='shelf_set',file='shelf_set.dpk',phase=0,cast=False,instances=[SH+[0,1]],note='two parasols, two loungers, a table; +x toward the lake; its shade is the decal shelf_shade.webp'),
  dict(id='bench_left',file='../dpk/bench_stone.dpk',phase=1,cast=True,instances=[[-13.15,0,-6.0,90,1]],note='unchanged from round 1')],
 decals=[dict(file='fence_shade.webp',at=[0,0.04,0],size=40,heading=0,dark=0.55,note='post shades, the mesh veil; lies on the court surround, the paths and the far strip'),
  dict(file='shelf_shade.webp',at=[SH[0],YS+0.02,SH[2]],size=9,heading=0,dark=0.5)],
 totals=dict(draws=sum(n(g)['draws'] for g in('fence','paths','pots','shelf'))+1+2,tris=sum(n(g)['tris'] for g in('fence','paths','pots','shelf'))+492,
  bytes=sum(os.path.getsize(R2+f) for f in os.listdir(R2) if f.endswith(('.dpk','.webp')))+6260))
json.dump(rec,open(R2+'recipe_hard.json','w'),indent=1); print(json.dumps(rec['totals']))
