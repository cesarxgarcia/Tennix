# Shared helpers for the fence, paths and furniture. Blender is z-up; the page is y-up: page (x, y, z) = Blender (x, z, -y), which is what the GLB holds.
# A module is ONE mesh built round its own origin: parts are added with a base colour and a material; shade (how open each spot is to the sky)
# and wear (dust, chalk, rust) are then worked out per vertex and written into the vertex colours, the way v2/court/props3.py does it.
import bpy,bmesh,math,random,os,sys,json,numpy as np
from mathutils import Vector,Matrix,noise
from mathutils.bvhtree import BVHTree
HERE=os.path.dirname(os.path.abspath(__file__)); TX=HERE+'/tex/'; OUT=HERE+'/out/'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene
def lin(h): return Vector([(((int(h[i:i+2],16)/255)+.055)/1.055)**2.4 for i in(1,3,5)])
def nz(p,s=1.0,o=0.0): return noise.noise(Vector(p)*s+Vector((o,o*1.7,o*.3)))               # -1..1, smooth
def fbm(p,s=1.0,o=0.0): return nz(p,s,o)*.55+nz(p,s*2.1,o+3)*.28+nz(p,s*4.3,o+7)*.17
def sstep(a,b,x): t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
def mix(a,b,t): return a*(1-t)+b*t
T3=lambda x=0,y=0,z=0:Matrix.Translation((x,y,z))
R3=lambda a,ax:Matrix.Rotation(a,4,ax)
def rounded(P,R=.06,n=6):                                                                   # a path with its corners turned to arcs
    P=[Vector(p) for p in P]; out=[P[0]]
    for i in range(1,len(P)-1):
        a,b=P[i]-P[i-1],P[i+1]-P[i]; k=min(R,a.length/2.05,b.length/2.05); p0=P[i]-a.normalized()*k; p1=P[i]+b.normalized()*k; out+=[(1-t)**2*p0+2*t*(1-t)*P[i]+t*t*p1 for t in np.linspace(0,1,n)]
    out.append(P[-1]); return out
def fixn(V,F):                                                                              # faces turned to look outward
    bm=bmesh.new(); vs=[bm.verts.new(v) for v in V]
    for f in F:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); bm.verts.index_update(); out=[tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); return out
def sweep(P,r,sides=8,cap=True,sq=1.0,rot=0.0,closed=False):                               # a section carried along a path; r may change along it
    P=[Vector(p) for p in P]; n=len(P); Tn=[(P[min(i+1,n-1)]-P[max(i-1,0)]).normalized() for i in range(n)]
    if closed: Tn[0]=Tn[-1]=(P[1]-P[-2]).normalized()
    up=Vector((0,0,1)) if abs(Tn[0].z)<.9 else Vector((1,0,0)); nn=(up-Tn[0]*up.dot(Tn[0])).normalized(); V=[];F=[]
    for i,(p,t) in enumerate(zip(P,Tn)):
        nn=(nn-t*nn.dot(t)).normalized(); b=t.cross(nn); ri=r(i/(n-1)) if callable(r) else r
        for k in range(sides): a=rot+2*math.pi*k/sides; V.append(p+nn*math.cos(a)*ri+b*math.sin(a)*ri*sq)
    for i in range(n-1):
        for k in range(sides): a=i*sides+k; c=i*sides+(k+1)%sides; F.append((a,c,c+sides,a+sides))
    if cap and not closed: F.append(tuple(range(sides))[::-1]); F.append(tuple((n-1)*sides+k for k in range(sides)))
    return V,F
def lathe(prof,seg=20,wob=None,capb=True,capt=True,M=None):                                 # a profile (radius, height) turned round the upright axis; wob(angle, height) puts it out of round
    V=[];F=[]; n=len(prof)
    for (r,z) in prof:
        for k in range(seg): a=2*math.pi*k/seg; rr=r*(1+(wob(a,z) if wob else 0)); V.append(Vector((rr*math.cos(a),rr*math.sin(a),z)))
    for i in range(n-1):
        for k in range(seg): a=i*seg+k; c=i*seg+(k+1)%seg; F.append((a,c,c+seg,a+seg))
    if capb: F.append(tuple(range(seg))[::-1])
    if capt: F.append(tuple((n-1)*seg+k for k in range(seg)))
    if M: V=[M@v for v in V]
    return V,F
def rbox(sx,sy,sz,bev=.006,seg=2,M=None,cuts=None,warp=None):                               # a block with its edges eased; cuts=(axis, n) slices it so it can bend and wear
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector((v.co.x*sx,v.co.y*sy,v.co.z*sz))
    if bev>0: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(sx,sy,sz)*.45),segments=seg,profile=.5,affect='EDGES')
    if cuts:
        ax,n=cuts; s=(sx,sy,sz)[ax]; no=Vector([1 if i==ax else 0 for i in range(3)])
        for i in range(1,n): bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=no*(-s/2+s*i/n),plane_no=no)
    if warp:
        for v in bm.verts: v.co=Vector(warp(v.co))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); bm.verts.index_update(); V=[(M@v.co if M else v.co.copy()) for v in bm.verts]; F=[tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); return V,F
def ico(r=1.0,sub=2,M=None,warp=None):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r)
    if warp:
        for v in bm.verts: v.co=Vector(warp(v.co))
    bm.verts.index_update(); V=[(M@v.co if M else v.co.copy()) for v in bm.verts]; F=[tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); return V,F
def sheet(fn,nx,ny):                                                                        # a surface from a rule; also gives each corner's place on it (0..1, 0..1)
    V=[Vector(fn(i/nx,j/ny)) for j in range(ny+1) for i in range(nx+1)]; UV=[(i/nx,j/ny) for j in range(ny+1) for i in range(nx+1)]
    F=[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)]; return V,F,UV
MATDEF={}                                                                                   # name -> how it answers light, and its pictures
def matdef(name,rough=.6,metal=0.0,col=None,nrm=None,orm=None,clip=False,two=False): MATDEF[name]=dict(rough=rough,metal=metal,col=col,nrm=nrm,orm=orm,clip=clip,two=two)
matdef('hard_paint',.5); matdef('hard_galv',.42,.85); matdef('hard_matte',.9); matdef('hard_cloth',.95,two=True); matdef('hard_glass',.12)
matdef('hard_weave',.8,col='fence_weave.png',nrm='fence_weave_n.png',clip=True,two=True)
matdef('hard_path',.9,col='path_col.png',nrm='path_n.png',orm='path_orm.png'); LAND=HERE+'/../land/wall/'                                                                 # the land specialist's dry-stone atlas: the SAME stone on my wall, steps, bench and coping as on the long wall
matdef('hard_stone',.86,col=LAND+'wall_atlas_color.png',nrm=LAND+'wall_atlas_normal.png')
def capuv(um,t): return (um/8.0,.75+.125*min(.96,max(.04,t)))                               # a place on the atlas' capstone row (8 m x 0.5 m); the wall itself is 8 m x 3 m from the bottom: (x/8, z/4)
def material(name):
    m=bpy.data.materials.get(name)
    if m: return m
    d=MATDEF[name]; m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; N=t.nodes.new; L=t.links.new; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value=d['rough']; b.inputs['Metallic'].default_value=d['metal']; b.inputs['Base Color'].default_value=(1,1,1,1); m['dream']='std'; vc=N('ShaderNodeVertexColor')
    if d['two']: m['dream_twoSided']=True; vc.layer_name='Col'; m.use_backface_culling=not d['two']
    def im(f,cs):
        n=N('ShaderNodeTexImage'); n.image=bpy.data.images.load(f if f.startswith('/') else TX+f,check_existing=True); n.image.colorspace_settings.name=cs; return n
    if d['col']:
        ti=im(d['col'],'sRGB'); mx=N('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; ci=[i for i in mx.inputs if i.type=='RGBA']; L(ti.outputs['Color'],ci[0]); L(vc.outputs['Color'],ci[1]); L(next(o for o in mx.outputs if o.type=='RGBA'),b.inputs['Base Color'])
        if d['clip']: L(ti.outputs['Alpha'],b.inputs['Alpha']); m.surface_render_method='DITHERED'; m.blend_method='CLIP'; m.alpha_threshold=.5
    else: L(vc.outputs['Color'],b.inputs['Base Color'])
    if d['nrm']: tn=im(d['nrm'],'Non-Color'); nm=N('ShaderNodeNormalMap'); L(tn.outputs['Color'],nm.inputs['Color']); L(nm.outputs['Normal'],b.inputs['Normal'])
    if d['orm']: to=im(d['orm'],'Non-Color'); sp=N('ShaderNodeSeparateColor'); L(to.outputs['Color'],sp.inputs[0]); L(sp.outputs[1],b.inputs['Roughness'])
    return m
DUST=Vector((.36,.31,.24)); RUST=Vector((.23,.10,.045))
class Mod:
    def __init__(s,name,front='',foot=''): s.name=name; s.V=[]; s.F=[]; s.C=[]; s.UV=[]; s.FM=[]; s.mats=[]; s.W=[]; s.front=front; s.foot=foot
    def add(s,VF,col,mat='hard_paint',uv=None,fix=True,wear=1.0,M=None):                    # wear: how much of the module's weathering this part takes (0 = none, e.g. cloth trim)
        V,F=VF[0],VF[1]
        if M: V=[M@Vector(v) for v in V]
        if fix: F=fixn(V,F)
        o=len(s.V); s.V+=[Vector(v) for v in V]; s.F+=[tuple(o+i for i in f) for f in F]; s.C+=[Vector(c[:3]) for c in col] if isinstance(col,list) else [Vector(col[:3]) for _ in V]; s.UV+=list(uv) if uv else [(0,0)]*len(V); s.W+=[wear]*len(V)
        if mat not in s.mats: s.mats.append(mat)
        s.FM+=[s.mats.index(mat)]*len(F); return range(o,len(s.V))
    def build(s,weather=None,ground=True,dist=.35,aomin=.38,rays=24,sharp=38,ao_skip=()):
        me=bpy.data.meshes.new(s.name); me.from_pydata([tuple(v) for v in s.V],[],s.F); me.polygons.foreach_set('material_index',s.FM)
        for m in s.mats: me.materials.append(material(m))
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.update()
        if hasattr(me,'set_sharp_from_angle'): me.set_sharp_from_angle(angle=math.radians(sharp))
        skip={s.mats.index(m) for m in ao_skip if m in s.mats}; polys=[f for f,fm in zip(s.F,s.FM) if fm not in skip]; bvh=BVHTree.FromPolygons([tuple(v) for v in s.V],polys); rnd=random.Random(1)
        dirs=[]                                                                             # directions spread over the half ball above a surface, more of them near straight up
        for i in range(rays): u=(i+.5)/rays; ph=i*2.399963; r_=math.sqrt(u); dirs.append((r_*math.cos(ph),r_*math.sin(ph),math.sqrt(1-u)))
        N=[v.normal.copy() for v in me.vertices]; ao=[]
        for p,n in zip(s.V,N):
            t=n.orthogonal().normalized(); b=n.cross(t); o=p+n*.003; hit=0.0
            for dx,dy,dz in dirs:
                d=t*dx+b*dy+n*dz; h=bvh.ray_cast(o,d,dist)
                if h[0] is not None: hit+=1-.5*h[3]/dist
                elif ground and d.z<-1e-4 and 0<=-o.z/d.z<dist: hit+=1-.5*(-o.z/d.z)/dist
            ao.append(min(1,max(0,1-hit/rays)))
        col=[]
        for i,(p,n,c,a) in enumerate(zip(s.V,N,s.C,ao)):
            if weather and s.W[i]>0: c=mix(c,Vector(weather(p,n,c.copy(),a)),s.W[i])
            col.append(c*(aomin+(1-aomin)*a**1.15))
        ca=me.color_attributes.new('Col','FLOAT_COLOR','CORNER'); li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); cc=np.ones((len(col),4)); cc[:,:3]=np.clip(np.array([tuple(c) for c in col]),0,1); ca.data.foreach_set('color',cc[li].ravel())
        me.color_attributes.active_color=ca; me.color_attributes.render_color_index=0
        uvl=me.uv_layers.new(name='UVMap'); uvl.data.foreach_set('uv',np.array(s.UV,np.float32)[li].ravel())
        o=bpy.data.objects.new(s.name,me); bpy.context.scene.collection.objects.link(o); o['front']=s.front; o['footprint']=s.foot
        me.calc_loop_triangles(); s.obj=o; s.stats=dict(name=s.name,verts=len(me.vertices),tris=len(me.loop_triangles),materials=list(s.mats),front=s.front,footprint=s.foot,size_xyz_page=[round(max(v[i] for v in s.V)-min(v[i] for v in s.V),3) for i in(0,2,1)]); return o
def weather(chalk=.25,dust=.3,rust=0.0,rusth=.14,seed=0.0,dustcol=DUST,speck=0.0,green=0.0):  # the common ageing of a painted or fired thing standing outdoors
    def f(p,n,c,a):
        k=sstep(-.15,.55,fbm(p,1.4,seed))*chalk; g=(c.x+c.y+c.z)/3; c=mix(c,mix(c,Vector((g,g,g)),.55)*1.35+Vector((.025,.025,.025)),k)     # sun-chalked paint
        kd=dust*min(1,(max(n.z,0)**2*.7+math.exp(-max(p.z,0)/.22)*.9+(1-a)*.5)*(.65+.5*nz(p,3.1,seed+5))); c=mix(c,dustcol,min(.9,max(0,kd)))   # dust lies on what faces up, splashes low down, and sits in corners
        if rust: kr=rust*(math.exp(-max(p.z,0)/rusth)*sstep(-.3,.4,fbm(p,7,seed+9))+(1-a)*.6*sstep(.1,.6,nz(p,11,seed+2))); c=mix(c,RUST*(1+.5*nz(p,30,seed)),min(.92,max(0,kr)))
        if speck: c=mix(c,Vector((.30,.31,.30)),speck*sstep(.45,.6,nz(p,45,seed+1)))                                                             # chips down to the metal or wood
        if green: c=mix(c,Vector((.10,.16,.05)),green*math.exp(-max(p.z,0)/.10)*sstep(-.2,.5,fbm(p,5,seed+4)))                                    # algae near the ground
        return c
    return f
def chain_material():                                                                       # the wire as the page draws it: by formula on a flat panel (dream/page/budget.md 4.11), no picture
    m=bpy.data.materials.get('hard_chain')
    if m: return m
    m=bpy.data.materials.new('hard_chain'); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(.030,.062,.038,1); b.inputs['Roughness'].default_value=.9
    m.use_backface_culling=False; m['dream']='chain'; m['dream_pitch']=.05; m['dream_wire']=.0025; return m
def pack_dpk(objs):                                                                         # the page's own file make (dream/page/tools/export.py): one .dpk per module, pictures shared as hard_<image>.webp
    sys.path.insert(0,os.path.join(HERE,'..','live','tools')); import export as live; D=OUT+'dpk/'; os.makedirs(D,exist_ok=True); out=[]
    def save_webp(img,path,tex,q):                                                          # as live/tools/export.py _save_webp, but it also works for a picture that is not larger than `tex`
        w,h=img.size; k=min(1.0,tex/max(w,h)); c=img.copy(); c.scale(max(1,round(w*k)),max(1,round(h*k))); c.file_format='WEBP'; c.filepath_raw=path; c.save(filepath=path,quality=q); size=tuple(c.size); bpy.data.images.remove(c); return size
    live._save_webp=save_webp                                                               # (theirs fails with "does not have any image data" when no scaling is needed: reported in status.md)
    for o in objs:
        sl=[(i,s.material) for i,s in enumerate(o.material_slots) if s.material and s.material.name=='hard_weave']
        for i,_ in sl: o.material_slots[i].material=chain_material()
        inf=live.pack('hard',[o],D,tex=1024,q=80,origin=o,quiet=True)
        for i,mt in sl: o.material_slots[i].material=mt
        os.replace(D+'hard.dpk',D+o.name+'.dpk'); os.remove(D+'hard.json'); inf['file']=o.name+'.dpk'; inf['name']=o.name; out.append(inf)
        print('DPK %-16s %7d bytes %6d tris %d draw(s) %s %s'%(o.name,inf['bytes'],inf['tris'],inf['draws'],[m['name']+':'+m['kind'] for m in inf['materials']],[t['file'] for t in inf['textures']]))
    return out
def export(objs,name,fmt='AUTO',q=80):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.export_scene.gltf(filepath=OUT+name+'.glb',export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_active_vertex_color_when_no_material=True,export_normals=True,export_tangents=False,export_materials='EXPORT',export_image_format=fmt,export_image_quality=q,export_jpeg_quality=q,export_extras=True)
    bpy.ops.wm.save_as_mainfile(filepath=OUT+name+'.blend'); return os.path.getsize(OUT+name+'.glb')
