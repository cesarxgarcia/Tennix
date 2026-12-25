# Stills of the delivered GLBs (the files themselves are loaded back, so the pictures show what the page would get).
# Blender -b --factory-startup --python-exit-code 1 --python stills.py -- assets [name ...] | stretch     -> stills/raw/*.png
import bpy,math,sys,os,random; from mathutils import Vector,Matrix,noise
HERE=os.path.dirname(os.path.abspath(__file__)); A=sys.argv[sys.argv.index('--')+1:]; MODE=A[0]; ONLY=A[1:]
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection; os.makedirs(HERE+'/stills/raw',exist_ok=True)
sc.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use=True
sc.cycles.device='GPU'; sc.cycles.samples=20; sc.cycles.use_denoising=True; sc.cycles.max_bounces=4; sc.cycles.transparent_max_bounces=12; sc.render.image_settings.file_format='PNG'; sc.render.resolution_percentage=100
def lin(h): return tuple((((int(h[i:i+2],16)/255)+.055)/1.055)**2.4 for i in(1,3,5))+(1,)
def sky(elev,rot,strength=.22):
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; t=w.node_tree; s=t.nodes.new('ShaderNodeTexSky'); s.sky_type='MULTIPLE_SCATTERING'
    for k,v in(('sun_elevation',math.radians(elev)),('sun_rotation',math.radians(rot)),('sun_disc',True),('sun_size',math.radians(1.2)),('air_density',1.0),('aerosol_density',1.0),('dust_density',1.0),('ozone_density',1.0)):
        if hasattr(s,k): setattr(s,k,v)
    b=t.nodes['Background']; t.links.new(s.outputs[0],b.inputs[0]); b.inputs[1].default_value=strength
def flat(name,c,rough=.9,bump=.004,scale=40):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=8; r=t.nodes.new('ShaderNodeMix'); r.data_type='RGBA'; ci=[i for i in r.inputs if i.type=='RGBA']; ci[0].default_value=tuple(v*.78 for v in c[:3])+(1,); ci[1].default_value=tuple(min(1,v*1.2) for v in c[:3])+(1,); t.links.new(n.outputs[0],r.inputs[0]); t.links.new(next(o for o in r.outputs if o.type=='RGBA'),b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough
    bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value=bump; t.links.new(n.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal']); return m
def plane(x0,y0,x1,y1,z,mat):
    me=bpy.data.meshes.new('pl'); me.from_pydata([(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)],[],[(0,1,2,3)]); me.materials.append(mat); o=bpy.data.objects.new('pl',me); col.objects.link(o); return o
def load(g):
    pre=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=HERE+'/out/%s.glb'%g); new=[o for o in set(bpy.data.objects)-pre if o.type=='MESH']
    for m in bpy.data.materials:                                                            # the weave is shown by its true cover here (what blending or coverage gives on the page), not cut at one half
        if m.name.startswith('hard_weave') and m.node_tree:
            t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); ti=next((n for n in t.nodes if n.type=='TEX_IMAGE' and n.image and 'weave' in n.image.name and '_n' not in n.image.name),None)
            if ti: 
                for l in list(b.inputs['Alpha'].links): t.links.remove(l)
                t.links.new(ti.outputs['Alpha'],b.inputs['Alpha'])
    return {o.name:o for o in new}
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); col.objects.link(co); sc.camera=co
def look(pos,tgt,lens=50): co.location=pos; d=Vector(tgt)-Vector(pos); co.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); cam.lens=lens; cam.clip_start=.05; cam.clip_end=3000
def shot(name,w,h): sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.filepath=HERE+'/stills/raw/'+name+'.png'; bpy.ops.render.render(write_still=True)
try: sc.view_settings.view_transform='AgX'
except Exception as e: print('view',e)
O={}
for g in('fence','ground','dress'): O.update(load(g))
print('LOADED',sorted(O)); print('ATTRS',{n:[a.name for a in o.data.color_attributes] for n,o in list(O.items())[:3]})
NEAR={'fence_post':((0,0,.12),.8),'fence_bay':((-1.3,0,.4),1.7),'fence_bay_b':((-.5,0,3.0),1.3),'fence_corner':((0,0,2.92),1.0),'fence_gate':((.35,-.15,1.1),1.7),'path_4m':((0,.6,0),1.5),'strip_far_4m':((0,.6,0),1.5),'wall_3m':((0,-.2,.45),1.4),'steps_5':((0,.4,.3),2.0),'bench_stone':((.5,0,.4),1.3),'pot':((0,0,.42),1.0),'lounger':((.3,0,.4),1.4),'parasol_orange':((1.1,-.5,2.05),1.6),'parasol_white':((1.1,-.5,2.05),1.6)}
if MODE=='assets':
    sky(75,205,.20); sc.view_settings.exposure=-1.9;   # the page's sun height: 75 degrees, shadows 0.27 x height
    plane(-40,-40,40,40,0,flat('gr',(.42,.39,.34,1)))
    for n,o in O.items(): o.hide_render=True
    for n,o in sorted(O.items()):
        if ONLY and n not in ONLY: continue
        o.hide_render=False; bb=[o.matrix_world@Vector(c) for c in o.bound_box]; lo=Vector([min(p[i] for p in bb) for i in range(3)]); hi=Vector([max(p[i] for p in bb) for i in range(3)]); c=(lo+hi)/2
        tall=(hi.z-lo.z)>1.6*max(hi.x-lo.x,hi.y-lo.y); W_,H_=(360,480) if tall else (480,360); cam.lens=50; cam.sensor_fit='HORIZONTAL'; hf=math.atan(18/50); vf=math.atan(18/50*H_/W_)
        for vi,(az,el) in enumerate(((32,11),(148,20),(-62,6),(8,86))):
            a=math.radians(az); e=math.radians(el); d=Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e))); r=Vector((0,0,1)).cross(d); r=r.normalized() if r.length>1e-3 else Vector((1,0,0)); u=d.cross(r)
            dist=max(max((p-c).dot(d)+abs((p-c).dot(r))/math.tan(hf),(p-c).dot(d)+abs((p-c).dot(u))/math.tan(vf)) for p in bb)*1.07; look(c+d*dist,c,50); shot('%s_%d'%(n,vi),W_,H_)
        f,dn=NEAR.get(n,((0,0,.3),1.4)); f=Vector(f); a=math.radians(28); look(f+Vector((math.sin(a)*dn*.9,-math.cos(a)*dn*.9,dn*.38)),f,50); shot('%s_near'%n,480,360)
        o.hide_render=True
elif MODE=='cams':
    # The whole fence, both paths, the far strip, pots, benches and umbrellas placed as dream/layout/layout.json has them, seen through the loop's own cameras
    # (dream/layout/cams.json). Blender (x, y, z) = page (x, -z, y). Land, water, hedge and far ridges are grey-box STAND-INS, only so my things can be judged.
    import json, numpy as np
    C=json.load(open(HERE+'/../layout/cams.json')); J=json.load(open(HERE+'/../layout/layout.json')); L=3.0475; RW=9.145; RL=18.285
    for n,o in O.items(): o.hide_render=True
    def put(n,x,y,rz=0,z=0,s=(1,1,1)): o=bpy.data.objects.new(n,O[n].data); o.location=(x,y,z); o.rotation_euler=(0,0,rz); o.scale=s; col.objects.link(o); return o
    # --- the sun: found by measuring a pole's shadow, so the direction is the page's and not a guess about the sky node's zero
    sd=Vector((C['sun']['dirToSun'][0],-C['sun']['dirToSun'][2],C['sun']['dirToSun'][1])); want=math.atan2(-sd.y,-sd.x)
    gp=plane(-20,-20,20,20,0,flat('white',(.8,.8,.8,1),.9,0,1)); me=bpy.data.meshes.new('pole'); me.from_pydata([(sx*.1,sy*.1,z) for z in(0,4) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))],[],[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]); pole=bpy.data.objects.new('pole',me); col.objects.link(pole)
    def shadow_dir(rot):
        sky(75,rot,.20); cam.type='ORTHO'; cam.ortho_scale=6; co.location=(0,0,30); co.rotation_euler=(0,0,0); sc.cycles.samples=8; shot('_sun',96,96)
        im=bpy.data.images.load(HERE+'/stills/raw/_sun.png',check_existing=False); a=np.array(im.pixels[:]).reshape(96,96,4)[...,:3].mean(-1); bpy.data.images.remove(im); yy0,xx0=np.mgrid[0:96,0:96]; a=np.where(np.hypot(yy0-47.5,xx0-47.5)<3.5,a.max(),a); m=a<=np.sort(a.ravel())[30]; yy,xx=np.nonzero(m); return math.atan2(yy.mean()-47.5,xx.mean()-47.5),int(m.sum())
    rot=0.0; a0,n0=shadow_dir(rot); d=math.degrees(want-a0); best=None; print('SUN at 0: shadow at',round(math.degrees(a0),1),'px',n0)
    for cand in(rot-d,rot+d):
        a1,n1=shadow_dir(cand); err=abs((math.degrees(a1-want)+180)%360-180); print('SUN try',round(cand,1),'shadow at',round(math.degrees(a1),1),'want',round(math.degrees(want),1),'px',n1)
        if best is None or err<best[0]: best=(err,cand)
    ROT=best[1]; sky(75,ROT,.20); print('SUN rotation',round(ROT,2),'error deg',round(best[0],2)); bpy.data.objects.remove(pole); bpy.data.objects.remove(gp); cam.type='PERSP'; sc.cycles.samples=20; sc.view_settings.exposure=-1.9
    # --- stand-ins for the others' work
    plane(-RW,-RL,RW,RL,-.002,flat('clay',lin('#a34a22'),.85,.002,90)); plane(-13.6,-40,13.0,19.4,-.006,flat('soil',(.20,.21,.12,1),.9,.004,25)); plane(-3000,-3000,3000,6000,-18,flat('lake',(.10,.22,.30,1),.2,0.0,.02)); plane(13.0,-60,34,23,-6,flat('lawn',(.10,.20,.05,1)))
    def box(x0,y0,x1,y1,z0,z1,mat):
        me=bpy.data.meshes.new('bx'); me.from_pydata([(x,y,z) for z in(z0,z1) for x,y in((x0,y0),(x1,y0),(x1,y1),(x0,y1))],[],[(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]); me.materials.append(mat); col.objects.link(bpy.data.objects.new('bx',me))
    box(-60,-40,-13.6,60,-18,2.6,flat('landwall',(.30,.30,.26,1),.9,.02,6)); box(-13.6,-40,13.0,19.4,-18,-.008,flat('terr',(.26,.25,.21,1),.9,.01,5)); box(13.0,-60,34,23,-18,-6.01,flat('terr2',(.26,.25,.21,1),.9,.01,5)); plane(-60,-40,-13.6,60,2.61,flat('up',(.07,.14,.04,1)))
    V=[];F=[]; nx=260; ny=10; z0h,z1h=J and (-21.3325,15.2375)                                   # the plant specialist's hedge, as a soft scalloped stand-in (0.55 to 1.10 m)
    for i in range(nx+1):
        y=z0h+(z1h-z0h)*i/nx; top=.55+.55*abs(math.sin(math.pi*((y-z0h)/L)))**.7
        for j in range(ny+1):
            t=j/ny; x=11.65+1.0*(.5-.5*math.cos(math.pi*t)); z=top*math.sin(math.pi*t)**.45; k=.035*noise.noise(Vector((x*4,y*4,z*4))); V.append((x+k,y,max(0,z+k)))
    for i in range(nx):
        for j in range(ny): a=i*(ny+1)+j; F.append((a,a+1,a+ny+2,a+ny+1))
    me=bpy.data.meshes.new('hedge'); me.from_pydata(V,[],F); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.materials.append(flat('hedge',(.045,.10,.03,1),.8,.03,60)); col.objects.link(bpy.data.objects.new('hedge_standin',me))
    V=[];F=[]; n=240                                                                           # far ridges: two pale blue bands, only to have something behind the wire
    for ring,(R,hh,cc) in enumerate(((3000,520,(.16,.25,.33,1)),(8500,1900,(.36,.47,.58,1)))):
        V=[];F=[]
        for i in range(n+1):
            a=math.pi*2*i/n; h=hh*(.45+.55*abs(noise.noise(Vector((math.cos(a)*2.2+ring*7,math.sin(a)*2.2,ring)))+.5*noise.noise(Vector((math.cos(a)*7,math.sin(a)*7,ring+3))))); V+=[(R*math.cos(a),R*math.sin(a),-18),(R*math.cos(a),R*math.sin(a),-18+h)]
        F=[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n)]; me=bpy.data.meshes.new('ridge'); me.from_pydata(V,[],F); m=bpy.data.materials.new('ridge%d'%ring); m.use_nodes=True; t=m.node_tree; b=next(x for x in t.nodes if x.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['Emission Color'].default_value=cc; b.inputs['Emission Strength'].default_value=1.6; me.materials.append(m); col.objects.link(bpy.data.objects.new('ridge',me))
    # --- the fence, going round clockwise seen from above: each bay carries the post at its start; corners and gates take the place of line posts
    runs=(((-RW,RL),0.0),((RW,RL),-math.pi/2),((RW,-RL),math.pi),((-RW,-RL),math.pi/2)); cnt={}
    def add(n,*a,**k): cnt[n]=cnt.get(n,0)+1; return put(n,*a,**k)
    for si,((x0,y0),rz) in enumerate(runs):
        nb=6 if si%2==0 else 12; dx,dy=math.cos(rz),math.sin(rz); add('fence_corner',x0,y0,rz-math.pi/2)
        for k in range(nb):
            cx,cy=x0+dx*(k+.5)*L,y0+dy*(k+.5)*L
            if si==1 and k==11: add('fence_gate',cx,cy,rz)                                      # gate_right, page z 15.3..16.5
            elif si==3 and k==3: add('fence_gate',cx,cy,rz,s=(-1,1,1)); add('fence_post',x0+dx*k*L,y0+dy*k*L,rz)   # gate_left, page z 6.15..7.35: mirrored, with a line post at the bay's start
            elif k==0 or (si==3 and k==4): add('fence_span',cx,cy,rz)
            else: add('fence_bay' if (k*7+si*3)%3 else 'fence_bay_b',cx,cy,rz)
    # --- paths (the right one 2.1 m, the left one 2.0 m), the far strip, pots, benches, the lower lawn's umbrellas and loungers
    for e in J['elements']:
        if e['id'] in('path_right','path_right_to_cedar','path_left'):
            xc=(e['min'][0]+e['max'][0])/2; w=e['max'][0]-e['min'][0]; za,zb=e['min'][2],min(e['max'][2],40); k=0
            while za+4*k<zb-.01: add('path_4m',xc,-(za+4*k+2),math.pi/2,s=(1,w/2.1,1)); k+=1
        if e['id']=='far_strip':
            for k in range(6): add('strip_far_4m',e['min'][0]+2+4*k if k<5 else e['min'][0]+21,-e['min'][2]-1.095,0,s=(1 if k<5 else .5,1,1))
        if e['kind']=='pots':
            for i,(x,z) in enumerate(e['at']): add('pot',x,-z,i*1.7)
        if e['id'] in('cedar_bench','bench_left'): add('bench_stone',(e['min'][0]+e['max'][0])/2,-(e['min'][2]+e['max'][2])/2,0 if e['id']=='cedar_bench' else math.pi/2)
        if e['id']=='umbrellas':
            for i,(x,z) in enumerate(e['at']): o=add('parasol_orange' if i%2==0 else 'parasol_white',x,-z,i*.9,z=e['y']); o.rotation_euler=(.03*math.sin(i*2.1),.03*math.cos(i*1.3),i*.9)
            for i,(x,z) in enumerate(e['loungers']): add('lounger',x,-z,1.2+i*.55,z=e['y'])
    print('PLACED',cnt,'triangles placed',sum(len(O[n].data.loop_triangles) or sum(len(p.vertices)-2 for p in O[n].data.polygons)*1 for n in cnt for _ in range(cnt[n])))
    def frame(f,name,w=960):
        q=C['frames'][f]; p=q['pos']; x,y,z,ww=q['quat']; from mathutils import Quaternion
        R=Quaternion((ww,x,y,z)).to_matrix(); Cm=Matrix(((1,0,0),(0,0,-1),(0,1,0))); Rb=Cm@R; co.matrix_world=Matrix.Translation((p[0],-p[2],p[1]))@Rb.to_4x4(); cam.sensor_fit='VERTICAL'; cam.angle=math.radians(q['fov']); cam.clip_start=.05; cam.clip_end=20000; shot(name,w,round(w/q['aspect']))
    if 'stretch' in ONLY:                                                                      # 12 m of the right long side: from court level 8 m off, and from straight above
        cam.sensor_fit='HORIZONTAL'; look((1.15,1.0,1.55),(9.6,-.6,1.2),30); shot('stretch_court',960,600); look((6.4,3.4,1.5),(10.6,-1.2,.7),38); shot('stretch_near',960,600)
        look((10.3,0,22),(10.3,0,0),50); co.rotation_euler=(0,0,-math.pi/2); cam.lens=50; shot('stretch_above',960,600); look((10.3,0,8.5),(10.3,0,0),50); co.rotation_euler=(0,0,-math.pi/2); shot('stretch_above_near',960,600)
    want_f=[] if 'stretch' in ONLY else [int(a) for a in ONLY] if ONLY else [0,10,40,205]
    for f in want_f: frame(f,'cam_f%03d'%f)
    if not ONLY:
        e=J['end_views']['E1_whole_court']; co.matrix_world=Matrix.Translation((e['pos'][0],-e['pos'][2],e['pos'][1])); cam.sensor_fit='VERTICAL'; cam.angle=math.radians(e['fov']); shot('cam_E1',960,540)
else:
    # 12 m of the right long side as the layout has it. Here: x runs along the fence (page z), y is away from the court (page x - 9.145), z is up.
    sky(75,180-30+90,.20); sc.view_settings.exposure=-1.9; L=3.0475
    plane(-40,-30,40,0,-.002,flat('clay',lin('#a34a22'),.85,.002,90)); plane(-40,0,40,3.86,-.004,flat('soil',(.30,.27,.20,1))); plane(-300,-300,2500,2500,-18,flat('lake',(.10,.22,.30,1),.25,0.0,.02)); plane(-40,3.86,40,9,-6,flat('lawn',(.10,.20,.05,1)))
    def put(n,x,y,rz=0,z=0): o=bpy.data.objects.new(n,O[n].data); o.location=(x,y,z); o.rotation_euler=(0,0,rz); col.objects.link(o); return o
    for n,o in O.items(): o.hide_render=True
    for k in range(-3,4): put('fence_bay' if k%2 else 'fence_bay_b',(k+.5)*L,0)
    for k in range(-3,3): put('path_4m',k*4+2,1.355)
    for k in(-1,1): put('pot',k*L,2.215,k*1.3)
    for k in range(-3,3): put('wall_3m',k*3+1.5,3.75)
    put('parasol_orange',2.2,6.2,0,-6+3.2); put('parasol_white',-4.6,7.0,.4,-6+3.0); put('lounger',-1.2,6.4,1.9,-6); put('bench_stone',7.5,2.3,0)
    # a stand-in for the plant specialist's clipped hedge, only so the stretch reads: scalloped, 0.55 to 1.10 m
    V=[];F=[]; nx=140; ny=10
    for i in range(nx+1):
        x=-10.5+21*i/nx; top=.55+.55*abs(math.sin(math.pi*(x/L)))**.7
        for j in range(ny+1):
            t=j/ny; y=2.505+1.0*(.5-.5*math.cos(math.pi*t)); z=top*math.sin(math.pi*t)**.45; k=.035*noise.noise(Vector((x*4,y*4,z*4))); V.append((x,y+k,max(0,z+k)))
    for i in range(nx):
        for j in range(ny): a=i*(ny+1)+j; F.append((a,a+ny+1,a+ny+2,a+1))
    me=bpy.data.meshes.new('hedge'); me.from_pydata(V,[],F); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.materials.append(flat('hedge',(.045,.10,.03,1),.8,.03,60)); col.objects.link(bpy.data.objects.new('hedge_standin',me))
    look((-3.2,-8.0,1.5),(1.2,1.0,1.25),32); shot('stretch_court',960,600)
    look((.5,-3.2,1.5),(1.6,1.2,.9),40); shot('stretch_near',960,600)
    look((0,1.4,24),(0,1.4,0),50); co.rotation_euler=(0,0,0); shot('stretch_above',960,600)
    look((0,1.4,8),(0,1.4,0),50); co.rotation_euler=(0,0,0); shot('stretch_above_near',960,600)
