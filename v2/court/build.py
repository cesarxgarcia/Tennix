import bpy,math,random,sys,os,numpy as np
from mathutils import Vector,Matrix,noise
A=sys.argv[sys.argv.index('--')+1:]; OUT=A[0]; RESX=int(A[1]); SPP=int(A[2]); MODE=A[3] if len(A)>3 else 'still'; import json; LOOP=MODE!='still'
R='/private/tmp/claude-501/s/602477395008/scratchpad/bl/src/'; DL='/private/tmp/claude-501/s/871175872534/scratchpad/dl/'; TX='/Users/cgair/Claude/Portfolio/Tennix/assets/tex/'
RW,RL=9.145,18.285; rnd=random.Random(5)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection
B=lambda x,y,z:Vector((x,-z,y)) # the page's axes to Blender's
def lin(h): return tuple((((int(h[i:i+2],16)/255)+.055)/1.055)**2.4 for i in(1,3,5))+(1,)
def img(p,cs='sRGB'):
    i=bpy.data.images.load(p,check_existing=True); i.colorspace_settings.name=cs; return i
class M: # a small node helper
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes.get('Principled BSDF') or s.n('ShaderNodeBsdfPrincipled'); s.o=next((n for n in s.t.nodes if n.type=='OUTPUT_MATERIAL'),None) or s.n('ShaderNodeOutputMaterial'); s.t.links.new(s.b.outputs[0],s.o.inputs[0])
    def n(s,t,**k):
        n=s.t.nodes.new(t)
        for a,v in k.items(): setattr(n,a,v)
        return n
    def l(s,a,b): s.t.links.new(a,b)
    def tex(s,p,cs='sRGB',uv=None):
        n=s.n('ShaderNodeTexImage'); n.image=img(p,cs)
        if uv: s.l(uv,n.inputs[0])
        return n
    def noise(s,scale,detail=5,coord=None,rough=.6):
        n=s.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough
        if coord: s.l(coord,n.inputs['Vector'])
        return n.outputs[0]
    def ramp(s,f,a,b,ca=(0,0,0,1),cb=(1,1,1,1)):
        r=s.n('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=a; r.color_ramp.elements[1].position=b; r.color_ramp.elements[0].color=ca; r.color_ramp.elements[1].color=cb; s.l(f,r.inputs[0]); return r.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        n=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode); i=[x for x in n.inputs if x.type=='RGBA']
        for v,k in((f,n.inputs[0]),(a,i[0]),(b,i[1])):
            if isinstance(v,(int,float,tuple)): k.default_value=v
            else: s.l(v,k)
        return next(x for x in n.outputs if x.type=='RGBA')
    def bump(s,h,st,d,nrm=None):
        b=s.n('ShaderNodeBump'); b.inputs['Strength'].default_value=st; b.inputs['Distance'].default_value=d; s.l(h,b.inputs['Height'])
        if nrm: s.l(nrm,b.inputs['Normal'])
        return b.outputs[0]
def haze(m,D=950): # air: what is far goes toward the colour of the sky at the horizon
    t=m.node_tree; o=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL'); src=o.inputs[0].links[0].from_socket; N=t.nodes.new
    cam=N('ShaderNodeCameraData'); a=N('ShaderNodeMath'); a.operation='DIVIDE'; a.inputs[1].default_value=-D; e=N('ShaderNodeMath'); e.operation='EXPONENT'; f=N('ShaderNodeMath'); f.operation='SUBTRACT'; f.inputs[0].default_value=1
    lp=N('ShaderNodeLightPath'); g=N('ShaderNodeMath'); g.operation='MULTIPLY'; em=N('ShaderNodeEmission'); em.inputs[0].default_value=(.50,.62,.78,1); em.inputs[1].default_value=.95; mx=N('ShaderNodeMixShader'); L=t.links.new
    L(cam.outputs['View Distance'],a.inputs[0]); L(a.outputs[0],e.inputs[0]); L(e.outputs[0],f.inputs[1]); L(f.outputs[0],g.inputs[0]); L(lp.outputs['Is Camera Ray'],g.inputs[1]); L(g.outputs[0],mx.inputs[0]); L(src,mx.inputs[1]); L(em.outputs[0],mx.inputs[2]); L(mx.outputs[0],o.inputs[0])
def mesh(name,v,f,mat=None,smooth=True,uv=None):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v],[],f); 
    if uv is not None:
        lay=me.uv_layers.new(name='UVMap'); idx=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',idx); lay.data.foreach_set('uv',np.asarray(uv,np.float32)[idx].ravel())
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    if mat: me.materials.append(mat)
    o=bpy.data.objects.new(name,me); col.objects.link(o); return o
def grid(nx,ny,fn,name,mat):
    v=[];uv=[]
    for j in range(ny+1):
        for i in range(nx+1): v.append(fn(i/nx,j/ny)); uv.append((i/nx,j/ny))
    f=[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)]; return mesh(name,v,f,mat,uv=uv)
def curve(name,lines,r,mat,res=3,cyc=False):
    c=bpy.data.curves.new(name,'CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=res; c.use_fill_caps=True
    for P in lines:
        s=c.splines.new('POLY'); s.points.add(len(P)-1); s.points.foreach_set('co',[q for p in P for q in(p[0],p[1],p[2],1)]); s.use_cyclic_u=cyc; s.use_smooth=True
    c.materials.append(mat); o=bpy.data.objects.new(name,c); col.objects.link(o); return o
def inst(src,mats): # copies of one object, sharing its mesh
    for m in mats: o=bpy.data.objects.new(src.name,src.data); o.matrix_world=m; col.objects.link(o)
# ---- materials
cm=M('court'); uv=cm.n('ShaderNodeTexCoord').outputs['UV']; ob=cm.n('ShaderNodeTexCoord').outputs['Object']
ct=cm.tex(R+'court_col.png',uv=uv); rt=cm.tex(R+'court_rgh.png','Non-Color',uv); ht=cm.tex(R+'court_h.png','Non-Color',uv); ht.interpolation='Cubic'
sand=cm.noise(900,3,ob,.7); sand2=cm.noise(260,4,ob,.6); c0=cm.mix(.55,ct.outputs[0],cm.ramp(cm.noise(70,6,ob,.75),.32,.7,(.72,.72,.72,1),(1.26,1.26,1.26,1)),'MULTIPLY'); cl=cm.mix(.45,c0,cm.ramp(sand,.30,.72,(.55,.55,.55,1),(1.4,1.4,1.4,1)),'MULTIPLY'); cm.l(cl,cm.b.inputs['Base Color']); cm.l(rt.outputs[0],cm.b.inputs['Roughness'])
cm.b.inputs['Specular IOR Level'].default_value=.42; n1=cm.bump(ht.outputs[0],1,.016); n2=cm.bump(sand2,.35,.0012,n1); cm.l(cm.bump(sand,.45,.0006,n2),cm.b.inputs['Normal'])
def paint(name,c,rough=.45,metal=0,chip=.25):
    q=M(name); o=q.n('ShaderNodeTexCoord').outputs['Object']; a=q.noise(3.5,6,o); q.l(q.mix(q.ramp(a,.35,.8),lin(c),tuple(min(1,v*1.7+.02) for v in lin(c)[:3])+(1,)),q.b.inputs['Base Color']); q.l(q.ramp(q.noise(14,5,o),.2,.8,(rough-.12,)*3+(1,),(rough+.2,)*3+(1,)),q.b.inputs['Roughness']); q.b.inputs['Metallic'].default_value=metal; return q.m
steel=paint('steel','#24382c',.42); wire=paint('wire','#2c4234',.5,.2); dark=paint('dark','#1c2024',.5)
def cloth(i):
    q=M('screen%d'%i); tc=q.n('ShaderNodeTexCoord'); u=tc.outputs['UV']; o=tc.outputs['Object']; t=q.tex(R+'s%d.png'%i,uv=u); z=q.n('ShaderNodeSeparateXYZ'); q.l(u,z.inputs[0])
    fade=q.mix(q.ramp(q.noise(.55,6,o),.35,.75),t.outputs[0],(.12,.20,.155,1)); mxf=q.mix(.16,q.mix(1.,t.outputs[0],(2.3,2.2,2.2,1),'MULTIPLY'),fade) # sun-bleached in clouds
    dn=q.n('ShaderNodeMath',operation='ADD'); q.l(z.outputs[1],dn.inputs[0]); m2=q.n('ShaderNodeMath',operation='MULTIPLY_ADD'); q.l(q.noise(2.2,7,o,.7),m2.inputs[0]); m2.inputs[1].default_value=.5; m2.inputs[2].default_value=-.25; q.l(m2.outputs[0],dn.inputs[1])
    c=q.mix(q.ramp(dn.outputs[0],.02,.30,(.55,.55,.55,1),(0,0,0,1)),mxf,lin('#807d6c')) # splashed dirt along the foot
    q.l(c,q.b.inputs['Base Color']); q.b.inputs['Roughness'].default_value=.78; q.b.inputs['Sheen Weight'].default_value=.25; q.l(q.bump(q.noise(700,2,o),.3,.0008),q.b.inputs['Normal'])
    tr=q.n('ShaderNodeBsdfTranslucent'); q.l(q.mix(1.,c,(1.5,1.6,1.3,1),'MULTIPLY'),tr.inputs[0]); mx=q.n('ShaderNodeMixShader'); mx.inputs[0].default_value=.22; q.l(q.b.outputs[0],mx.inputs[1]); q.l(tr.outputs[0],mx.inputs[2]); q.l(mx.outputs[0],q.o.inputs[0]); return q.m
# ---- court
c=grid(140,280,lambda u,v:B((u*2-1)*RW,0.0022*noise.noise(Vector((u*7,v*14,3)))*2,(1-2*v)*RL),'court',cm.m)
km=M('kerb'); o=km.n('ShaderNodeTexCoord').outputs['Object']; km.l(km.ramp(km.noise(6,8,o,.7),.3,.75,lin('#5f5d54'),lin('#a19d92')),km.b.inputs['Base Color']); km.b.inputs['Roughness'].default_value=.9; km.l(km.bump(km.noise(60,8,o,.75),.6,.006),km.b.inputs['Normal'])
def boxm(cx,cy,cz,sx,sy,sz,mat,bev=.01):
    bpy.ops.mesh.primitive_cube_add(size=1,location=B(cx,cy,cz)); o=bpy.context.object; o.scale=(sx,sz,sy); bpy.ops.object.transform_apply(location=False,rotation=False); m=o.modifiers.new('b','BEVEL'); m.width=bev; m.segments=3; o.data.materials.append(mat); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o
for s in(-1,1): boxm(s*(RW+.10),-.045,0,.24,.13,2*RL+.44,km.m,.02); boxm(0,-.045,s*(RL+.10),2*RW,.13,.24,km.m,.02)
# ---- fence: posts, rails, woven wire, cloth tied to it
H=4.0; sh=2.2; sides=[(-RW,-RL,RW,-RL),(RW,RL,-RW,RL),(-RW,RL,-RW,-RL),(RW,-RL,RW,RL)]; zig=[]
d=.052; nz=int(H/d)
wv=[]; 
for k in range(nz+1): wv.append(((.5 if k%2 else -.5)*d*1.04,(.0022 if k%2 else -.0022),k*d))
wo=curve('wire',[wv],.00165,wire,1); wo.location=(0,0,-50); posts=[];rails=[];ties=[]
for si,(x0,z0,x1,z1) in enumerate(sides):
    L=math.hypot(x1-x0,z1-z0); dx,dz=(x1-x0)/L,(z1-z0)/L; inx,inz=-(x0+x1)/2,-(z0+z1)/2; q=math.hypot(inx,inz); inx/=q; inz/=q; at=lambda s,y,o=0:B(x0+dx*s+inx*o,y,z0+dz*s+inz*o)
    n=round(L/3)
    for k in range(n+1): posts.append(at(L*k/n,0,-.04))
    for y in(H,.06,2.24): rails.append([at(s,y+.006*math.sin(s*1.9+y),-.035) for s in np.linspace(0,L,40)])
    ry=math.atan2(-dz,dx); inst(wo,[Matrix.Translation(at((k+.5)*d,0,-.012))@Matrix.Rotation(ry,4,'Z')@Matrix.Scale(-1 if k%2 else 1,4,(1,0,0)) for k in range(int(L/d))])
    r2=random.Random(si*9+1); tie=L/round(L/.46); amp=[r2.uniform(.012,.06) for _ in range(n+1)]; dr=[r2.uniform(.004,.03)*(3 if r2.random()<.12 else 1) for _ in range(int(L/tie)+2)]
    def cl(u,v,si=si,L=L):
        s=u*L; y=v*sh; k=s/tie; f=k%1; mid=4*f*(1-f); b=s/L*n; bay=min(n-1,int(b)); g=b-bay; top=math.exp(-(sh-y)/.28); bot=math.exp(-y/.22)
        off=.03+amp[bay]*math.sin(math.pi*g)**.8*math.sin(math.pi*min(1,v*1.02))**.7
        off+=.0055*(top+.7*bot)*math.cos(2*math.pi*k)*-1+.034*noise.noise(Vector((s*1.15+.9*y,y*.5,si*7)))*(.4+.6*abs(noise.noise(Vector((s*.35,0,si))))*2.2)+.007*noise.noise(Vector((s*8-2.2*y,y*.9,si*3+1)))
        dd=dr[int(k)]*mid; return at(s,.05+y*(1-.02)-dd*v**4+.4*dd*(1-v)**5,off)
    o=grid(int(L/.055),44,cl,'screen%d'%si,cloth(si)); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.0012
    for k in range(int(L/tie)+1):
        for y in(sh-.03,.09): ties.append([at(k*tie,y,-.05),at(k*tie+.01,y+.012,.036),at(k*tie-.01,y-.012,.036),at(k*tie,y,-.05)])
curve('rails',rails,.021,steel,3); curve('ties',ties,.0022,paint('tie','#d8d8d0',.6),1)
curve('posts',[[p,p+Vector((0,0,H+.03))] for p in posts],.034,steel,4)
for p in posts[:]: 
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=.043,location=p+Vector((0,0,H+.03))); o=bpy.context.object; o.scale.z=.6; o.data.materials.append(steel); bpy.ops.object.shade_smooth()
curve('bands',[[p+Vector((.0405*math.cos(a),.0405*math.sin(a),y)) for a in np.linspace(0,6.28,18)] for p in posts for y in(.35,1.2,2.2,3.0,3.9)],.0045,steel,1)
# ---- light poles: tapered steel, a base plate, an arm and a lamp head with its fins
for s in(-1,1):
    for z in(-RL*.55,0,RL*.55):
        x=s*(RW+1.2); bpy.ops.mesh.primitive_cone_add(vertices=12,radius1=.115,radius2=.06,depth=10,location=B(x,5,z)); o=bpy.context.object; o.data.materials.append(dark); bpy.ops.object.shade_smooth_by_angle(angle=.7)
        boxm(x,.02,z,.36,.04,.36,dark,.008); curve('arm',[[B(x,9.75,z),B(x-s*.35,9.98,z),B(x-s*.75,10.02,z)]],.03,dark)
        boxm(x-s*.85,10.02,z,.44,.075,.62,dark,.03)
        for k in range(7): boxm(x-s*.85,10.075,z-.24+.08*k,.36,.05,.012,dark,.003)
# ---- net: cord by cord, hung from a cable, loose at the foot
P=6.4; top=lambda x:.914+(1.07-.914)*(abs(x)/P)**1.12-.012*math.sin(math.pi*abs(x)/P); bel=lambda x,v:.05*(1-v)**1.5*math.sin(x*1.1+1)*.6+.022*noise.noise(Vector((x*1.4,v*2,0)))*(1-v)*2+.0
N=[]; nx=int(2*P/.047); ny=21
pt=lambda i,j:(lambda x,v:B(x+.006*noise.noise(Vector((x*5,v*4,4)))*(1-v),max(.012,.02+(top(x)-.05-.02)*v+.008*noise.noise(Vector((x*3,v*3,9)))),bel(x,v)))(-P+2*P*i/nx,j/ny)
for i in range(nx+1): N.append([pt(i,j) for j in range(ny+1)])
for j in range(ny+1): N.append([pt(i,j) for i in range(nx+1)])
cord=paint('cord','#191b1d',.8); curve('net',N,.0014,cord,1)
tp=M('tape'); o=tp.n('ShaderNodeTexCoord').outputs['Object']; tp.l(tp.mix(tp.ramp(tp.noise(5,8,o,.7),.35,.8),lin('#dcdbd2'),lin('#a9a69a')),tp.b.inputs['Base Color']); tp.b.inputs['Roughness'].default_value=.8; tp.l(tp.bump(tp.noise(120,4,o),.5,.002),tp.b.inputs['Normal'])
def tape(u,v): # a band folded over the cable
    x=-P+2*P*u; a=(v-.5)*2; w=.008+.003*noise.noise(Vector((x*9,a,2))); fall=.062*max(0,abs(a)-.1)/.9; return B(x,top(x)+.004-fall+.003*noise.noise(Vector((x*6,0,1))),math.copysign(w*min(1,abs(a)*6),a)+.004*noise.noise(Vector((x*11,abs(a)*2,5)))*abs(a))
grid(420,10,tape,'tape',tp.m); grid(4,24,lambda u,v:B((u-.5)*.05,.01+v*(top(0)-.0),.014+.004*math.sin(v*9)),'strap',tp.m); boxm(0,.17,.02,.055,.035,.008,paint('bk','#9a9c9e',.35,.9),.002)
for s in(-1,1):
    x=s*(P+.04); curve('np',[[B(x,0,0),B(x,1.1,0)]],.042,steel,5); bpy.ops.mesh.primitive_uv_sphere_add(radius=.044,location=B(x,1.1,0)); bpy.context.object.scale.z=.45; bpy.context.object.data.materials.append(steel); boxm(x+s*.0,.012,0,.17,.024,.17,steel,.006)
    if s>0: boxm(x+.055,.86,0,.05,.13,.07,dark,.01); curve('cr',[[B(x+.08,.86,0),B(x+.13,.86,0),B(x+.13,.72,0),B(x+.17,.72,0)]],.007,dark)
    curve('stick',[[B(s*5.03,0,.0),B(s*5.03,1.07,0)]],.0125,tp.m)
# ---- chair and benches, from the page
pre=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=R+'props.glb')
for o in set(bpy.data.objects)-pre:
    if o.type=='MESH': o.modifiers.new('w','WEIGHTED_NORMAL')
# ---- ground and hills
gm=M('ground'); o=gm.n('ShaderNodeTexCoord').outputs['Object']; mp=gm.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.4,.4,.4); gm.l(o,mp.inputs[0]); t=gm.tex(TX+'sparse_grass_detail.jpg',uv=mp.outputs[0]); gc=gm.mix(gm.ramp(gm.noise(.12,6,o),.3,.7),lin('#36441f'),lin('#5a5a30')); gm.l(gm.mix(.8,gc,gm.mix(1.,t.outputs[0],(1.7,1.7,1.7,1),'MULTIPLY'),'MULTIPLY'),gm.b.inputs['Base Color']); gm.b.inputs['Roughness'].default_value=.95; haze(gm.m)
def ground(x,z): # flat round the club, then rising into wooded hills
    d=max(0,math.hypot(x,z)-55); a=1-math.exp(-(d/170)**2); return -.09+a*(min(1.7,.5+d/330)*46*(noise.noise(Vector((x*.0042+3,z*.0042,1)))+.62)+9*noise.noise(Vector((x*.013,z*.013,5))))
def gr(u,v):
    x=(u*2-1); z=(v*2-1); x=700*x*abs(x); z=700*z*abs(z); return B(x,ground(x,z),z)
grid(180,180,gr,'ground',gm.m)
# ---- trees: scanned, many copies of one
def load(p):
    pre=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); new=[o for o in set(bpy.data.objects)-pre if o.type=='MESH']; me=[]
    for o in new:
        o.data.transform(o.matrix_world); me.append(o); 
    bpy.ops.object.select_all(action='DESELECT')
    for o in new: o.parent=None; o.matrix_world=Matrix(); o.select_set(True)
    bpy.context.view_layer.objects.active=new[0]
    if len(new)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; print('ASSET',p[-22:],[round(v,2) for v in o.dimensions],len(o.data.polygons)); return o
def leafy(o,warm):
    for m in o.data.materials:
        t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); L=b.inputs['Base Color'].links
        if L and (len(o.data.materials)==1 or 'leaves' in m.name or 'leaf' in m.name):
            s=L[0].from_socket; oi=t.nodes.new('ShaderNodeObjectInfo'); hs=t.nodes.new('ShaderNodeHueSaturation'); r=t.nodes.new('ShaderNodeMapRange'); r.inputs[3].default_value=.485; r.inputs[4].default_value=.535; v=t.nodes.new('ShaderNodeMapRange'); v.inputs[3].default_value=1.7; v.inputs[4].default_value=3.0; ml=t.nodes.new('ShaderNodeMath'); ml.operation='FRACT'; m7=t.nodes.new('ShaderNodeMath'); m7.operation='MULTIPLY'; m7.inputs[1].default_value=7.3
            t.links.new(oi.outputs['Random'],r.inputs[0]); t.links.new(oi.outputs['Random'],m7.inputs[0]); t.links.new(m7.outputs[0],ml.inputs[0]); t.links.new(ml.outputs[0],v.inputs[0]); t.links.new(r.outputs[0],hs.inputs['Hue']); t.links.new(v.outputs[0],hs.inputs['Value']); hs.inputs['Saturation'].default_value=1.08; t.links.new(s,hs.inputs['Color']); t.links.new(hs.outputs[0],b.inputs['Base Color'])
            tr=t.nodes.new('ShaderNodeBsdfTranslucent'); t.links.new(hs.outputs[0],tr.inputs[0]); add=t.nodes.new('ShaderNodeMixShader'); add.inputs[0].default_value=.38; o_=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL')
            al=b.inputs['Alpha'].links; t.links.new(b.outputs[0],add.inputs[1]); 
            if al: # the cut-out of the leaf applies to the light through it as well
                tp_=t.nodes.new('ShaderNodeBsdfTransparent'); mx=t.nodes.new('ShaderNodeMixShader'); t.links.new(al[0].from_socket,mx.inputs[0]); t.links.new(tp_.outputs[0],mx.inputs[1]); t.links.new(tr.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],add.inputs[2])
            else: t.links.new(tr.outputs[0],add.inputs[2])
            t.links.new(add.outputs[0],o_.inputs[0])
        haze(m)
tree=load(DL+'island_tree_01/island_tree_01.gltf'); leafy(tree,1); shrub=load(DL+'shrub_02/shrub_02.gltf'); leafy(shrub,1)
def put(x,z,s,sq=1): return Matrix.Translation(B(x,ground(x,z)-.05,z))@Matrix.Rotation(rnd.uniform(0,6.28),4,'Z')@Matrix.Rotation(rnd.gauss(0,.05),4,'X')@Matrix.Diagonal((s*sq,s*sq,s,1))
T=[];SH=[]
T+= [put(RW+2.2,-7.5,2.45,1.25),put(RW+3.6,6.8,2.2,1.05),put(RW+6,-15,2.0),put(-RW-5.5,-9,1.9),put(-RW-7,3,2.3),put(-RW-5,13,1.8)] # two old ones lean over the left fence
k=0
while k<46: # a loose belt, with openings to see through
    a=rnd.uniform(0,6.28); q=rnd.uniform(6,30); ex,ez=RW+q,RL+q; m=1/max(abs(math.cos(a))/ex,abs(math.sin(a))/ez); x,z=math.cos(a)*m,math.sin(a)*m
    if noise.noise(Vector((x*.06,z*.06,8)))<-.12: continue
    T.append(put(x,z,rnd.uniform(1.25,2.5),rnd.uniform(.85,1.15))); k+=1
for _ in range(4600): # the wooded hills in front of the camera and to its sides
    a=rnd.gauss(-math.pi/2 if LOOP else math.pi/2,.75); q=60+640*rnd.random()**1.3; x,z=math.cos(a)*q,math.sin(a)*q
    if noise.noise(Vector((x*.011,z*.011,2)))<-.42: continue
    T.append(put(x,z,rnd.uniform(1.4,2.7),rnd.uniform(.9,1.3)))
sd=max(shrub.dimensions.z,.01)
for _ in range(230):
    e=rnd.choice(sides[1:]); t=rnd.random(); x=e[0]+(e[2]-e[0])*t; z=e[1]+(e[3]-e[1])*t; o_=rnd.uniform(1.0,5.5); x+=math.copysign(o_,x) if abs(x)>RW-.01 else 0; z+=math.copysign(o_,z) if abs(z)>RL-.01 else 0
    SH.append(put(x,z,rnd.uniform(1.1,3.1)/sd))
NEAR=6+46; pre=set(bpy.data.objects)
if LOOP: # the live page's own light trees (trees3.py), where plant.py put them; two more kinds in the woods
    def light_tree(n):
        d=np.load(R+'../t3/%s.npz'%n); c,X,Y,Z,L,W=d['cen'],d['X'],d['Y'],d['Z'],d['L'][:,None],d['W'][:,None]; q=np.stack([c-X*L*.5,c-X*L*.06+Y*W*.5+Z*W*.12,c+X*L*.5,c-X*L*.06-Y*W*.5+Z*W*.12],1).reshape(-1,3); b=np.arange(len(c))[:,None]*4; f=np.vstack([b+[0,2,1],b+[0,3,2]]); v=np.vstack([q,d['wv']]); f=np.vstack([f,d['wt']+len(q)]); return mesh('near_'+n,v.tolist(),f.tolist(),bark[n],False)
    def flatm(n,c): q=M('nm_'+n); oi=q.n('ShaderNodeObjectInfo').outputs['Random']; q.l(q.mix(oi,tuple(v*.75 for v in c)+(1,),tuple(v*1.3 for v in c)+(1,)),q.b.inputs['Base Color']); q.b.inputs['Roughness'].default_value=.9; haze(q.m); return q.m
    bark={'island_tree_01':flatm('a',(.12,.13,.03)),'tree_small_02':flatm('b',(.075,.13,.04)),'cypress':flatm('c',(.055,.09,.032))}; KN=[light_tree(n) for n in('island_tree_01','tree_small_02','cypress')]
    pre=set(bpy.data.objects)
    for x,z,s,yaw,k,_ in json.load(open(R+'plant.json')): inst(KN[k],[Matrix.Translation(B(x,-.1,z))@Matrix.Rotation(yaw,4,'Z')@Matrix.Scale(s,4)])
else: inst(tree,T[:NEAR])
near=set(bpy.data.objects)-pre; pre=set(bpy.data.objects)
if LOOP:
    for m in T[NEAR:]:
        p_=m.translation; k=noise.noise(Vector((p_.x*.03,p_.y*.03,21)))+rnd.uniform(-.25,.25); inst(tree if k<.05 else KN[1] if k<.36 else KN[2],[m if k<.36 else m@Matrix.Diagonal((.55,.55,.62,1))])
    for o in KN: o.location=(0,0,-400)
else: inst(tree,T[NEAR:])
far=set(bpy.data.objects)-pre; tree.location=(0,0,-400); shrub.location=(0,0,-400)
# ---- leaves blown against the fence
lm=M('leaf'); oi=lm.n('ShaderNodeObjectInfo').outputs['Random']; r=lm.n('ShaderNodeValToRGB'); lm.l(oi,r.inputs[0]); e=r.color_ramp.elements; e[0].color=lin('#6b4a2a'); e[1].color=lin('#a08a4a'); x=e.new(.5); x.color=lin('#7d6a35'); lm.l(r.outputs[0],lm.b.inputs['Base Color']); lm.b.inputs['Roughness'].default_value=.7
lf=mesh('leaf',[(-.03,0,.004),(-.012,.013,.009),(.012,.012,.010),(.034,0,.002),(.012,-.012,.011),(-.012,-.013,.008),(0,0,.001)],[(0,6,1),(1,6,2),(2,6,3),(3,6,4),(4,6,5),(5,6,0)],lm.m); LV=[]
for _ in range(1500):
    if rnd.random()<.86:
        e=rnd.choice([0,1,1,2,2,3,3,3]); a_=sides[e]; t=rnd.random(); q=.05+rnd.expovariate(1/.22); x=a_[0]+(a_[2]-a_[0])*t; z=a_[1]+(a_[3]-a_[1])*t
        if noise.noise(Vector((x*.5,z*.5,3)))<-.02: continue
        x=max(-RW+q,min(RW-q,x)); z=max(-RL+q,min(RL-q,z))
    else: x,z=rnd.uniform(3.5,RW),rnd.uniform(-RL,RL)
    if abs(x)<4.4 and abs(z)<12 and rnd.random()<.9: continue
    s=rnd.uniform(.6,1.3); LV.append(Matrix.Translation(B(x,.002,z))@Matrix.Rotation(rnd.uniform(0,6.28),4,'Z')@Matrix.Rotation(rnd.gauss(0,.25),4,'X')@Matrix.Scale(s,4))
inst(lf,LV); lf.location=(0,0,-60)
# ---- light: the sky without its sun, and the sun where he set it
S=np.load(R+'sky.npy')[::-1]; h,w=S.shape[:2]; im=bpy.data.images.new('sky',w,h,float_buffer=True); im.colorspace_settings.name='Linear Rec.709'; im.pixels.foreach_set(np.dstack([S,np.ones((h,w),np.float32)]).astype(np.float32).ravel()); im.pack()
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; bg=next((n for n in t.nodes if n.type=='BACKGROUND'),None) or t.nodes.new('ShaderNodeBackground'); wo_=next((n for n in t.nodes if n.type=='OUTPUT_WORLD'),None) or t.nodes.new('ShaderNodeOutputWorld'); en=t.nodes.new('ShaderNodeTexEnvironment'); en.image=im; t.links.new(en.outputs[0],bg.inputs[0]); t.links.new(bg.outputs[0],wo_.inputs[0]); bg.inputs[1].default_value=1.0
el,az=math.radians(75),math.radians(30); D=B(math.cos(el)*math.sin(az),math.sin(el),math.cos(el)*math.cos(az)); sl=bpy.data.lights.new('sun','SUN'); sl.energy=5.6; sl.angle=.0093; sl.color=(1,.955,.89); so=bpy.data.objects.new('sun',sl); so.rotation_euler=D.to_track_quat('Z','Y').to_euler(); col.objects.link(so)
cd=bpy.data.cameras.new('cam'); co=bpy.data.objects.new('cam',cd); col.objects.link(co); sc.camera=co; cd.sensor_fit='VERTICAL'; cd.angle=math.radians(50); co.location=B(0,2.2,-17.6); co.rotation_euler=(B(0,1.6,0)-co.location).to_track_quat('-Z','Y').to_euler(); cd.dof.use_dof=False; cd.dof.focus_distance=11; cd.dof.aperture_fstop=5.6; cd.clip_end=3000
sc.render.engine='CYCLES'; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
for x in p.devices: x.use=x.type=='METAL'
cy=sc.cycles; cy.device='GPU'; cy.samples=SPP; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.012; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=7; cy.transparent_max_bounces=16; cy.sample_clamp_indirect=8
sc.render.resolution_x=RESX; sc.render.resolution_y=round(RESX*9/16); sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=-.36
sc.render.image_settings.file_format='PNG'; sc.render.filepath=OUT

def only(keep): # what the camera and the light see
    for o in bpy.data.objects:
        if o.type in('MESH','CURVE'): o.hide_render=o not in keep
def shot(path,w,h,spp,alpha=True):
    sc.render.resolution_x=w; sc.render.resolution_y=h; cy.samples=spp; sc.render.film_transparent=alpha; sc.render.image_settings.color_mode='RGBA' if alpha else 'RGB'; sc.render.filepath=path; bpy.ops.render.render(write_still=True); print('SHOT',path)
O=bpy.data.objects; G=O['ground']
if MODE=='still': bpy.ops.render.render(write_still=True)
if MODE=='far': # hills and far woods, seen from the middle of the camera's path
    only(far|{G}); cd.type='PANO'; q=cd if hasattr(cd,'panorama_type') else cd.cycles; q.panorama_type='EQUIRECTANGULAR'; q.latitude_min=math.radians(-3); q.latitude_max=math.radians(23); q.longitude_min=math.radians(-75); q.longitude_max=math.radians(75)
    co.location=B(0,1.7,5); co.rotation_euler=(math.pi/2,0,0); shot(OUT,RESX,round(RESX*26/150),SPP) # looks along +Y, the page's -z
if MODE=='light': # the court seen from above, white, under the sun alone, then under the sky alone; what stands round it only throws shade
    w=bpy.data.materials.new('w'); w.use_nodes=True; b=w.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.5,.5,.5,1); b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0
    ct_=O['court']; ct_.data.materials[0]=w; fence=[o for o in O if o.name.split('.')[0] in('screen0','screen1','screen2','screen3','posts','rails','bands','arm','Cone','wire') or (o.name.startswith('Cube') and abs(o.location.x)>RW+.5)]
    only(near|set(fence)|{ct_})
    for o in O: o.visible_camera=o is ct_; o.visible_diffuse=o is not ct_
    cd.type='ORTHO'; cd.sensor_fit='VERTICAL'; cd.ortho_scale=2*RL; co.location=(0,0,60); co.rotation_euler=(0,0,0); sc.view_settings.view_transform='Raw'; sc.view_settings.look='None'; sc.view_settings.exposure=0; cy.max_bounces=0; cy.transparent_max_bounces=32
    H_=RESX*2; W_=RESX; bg.inputs[1].default_value=0; sl.energy=math.pi*2*.9/math.sin(el); sl.color=(1,1,1); shot(OUT+'_sun.png',W_,H_,SPP,False)
    sl.energy=0; en_=[l for l in t.links]; [t.links.remove(l) for l in bg.inputs[0].links]; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=1.8; shot(OUT+'_sky.png',W_,H_,SPP,False)
if MODE=='trees': # one tree, eight sides, three makes, and from above; lit by the same sun, on clear ground
    only({tree}); cd.type='ORTHO'; cd.sensor_fit='AUTO'; cd.clip_start=.01; F=6.905
    cd.ortho_scale=F; mk=[(0,1,1),(2.3,1.18,.92),(4.4,.88,1.08)]; tree.location=(0,0,0)
    for row,(ry,sx,sz) in enumerate(mk):
        tree.matrix_world=Matrix.Rotation(ry,4,'Z')@Matrix.Diagonal((sx,sx,sz,1))
        for k in range(8):
            a=k/8*2*math.pi; d=B(math.sin(a),0,math.cos(a)); co.location=d*40+Vector((0,0,F/2)); co.rotation_euler=d.to_track_quat('Z','Y').to_euler(); shot(OUT+'_%d_%d.png'%(row,k),RESX,RESX,SPP)
        co.location=(0,0,40); co.rotation_euler=(0,0,0); shot(OUT+'_%d_top.png'%row,RESX,RESX,SPP)
if MODE=='trees':
    json.dump([[round(m.translation.x,2),round(-m.translation.y,2),round(m.to_scale().z,3),round(m.to_scale().x/m.to_scale().z,2)] for m in T[:NEAR]],open(R+'near.json','w'))
