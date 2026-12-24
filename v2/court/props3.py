# umpire's chair, bench, racket bag for the page: real shapes, contact shade and wear in the vertex colours. Page axes: y up, each faces +x, length along z.
import bpy,math,random,sys,numpy as np
from mathutils import Vector,Matrix,noise
R='/private/tmp/claude-501/s/602477395008/scratchpad/bl/'; bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection; rnd=random.Random(3)
lins=lambda *a,**k:[float(x) for x in np.linspace(*a,**k)]
B=lambda x,y,z:Vector((x,-z,y)); G={} # (thing, material) -> objects
def mat(n):
    return bpy.data.materials.get(n) or bpy.data.materials.new(n)
def add(o,thing,m,tint=1,smooth=True):
    o.data.materials.clear(); o.data.materials.append(mat(m)); o['tint']=tint; G.setdefault((thing,m),[]).append(o); return o
def tomesh(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.convert(target='MESH'); return bpy.context.object
def mesh(v,f,name='m'):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in v],[],f); me.polygons.foreach_set('use_smooth',[True]*len(f)); o=bpy.data.objects.new(name,me); col.objects.link(o); return o
def rounded(P,R_=.06,step=.07):
    P=[Vector(p) for p in P]; out=[P[0]]
    for i in range(1,len(P)-1):
        a,b=P[i]-P[i-1],P[i+1]-P[i]; k=min(R_,a.length/2.2,b.length/2.2); p0=P[i]-a.normalized()*k; p1=P[i]+b.normalized()*k; out+=[(1-t)**2*p0+2*t*(1-t)*P[i]+t*t*p1 for t in lins(0,1,7)]
    out.append(P[-1]); q=[out[0]]
    for p in out[1:]:
        n=max(1,int((p-q[-1]).length/step)); a=q[-1]; q+=[a.lerp(p,j/n) for j in range(1,n+1)]
    return q
def tube(P,r,thing,m='frame',R_=.06,res=3,step=.09):
    P=rounded([B(*p) for p in P],R_,step); c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=res; c.use_fill_caps=True; s=c.splines.new('POLY'); s.points.add(len(P)-1); s.points.foreach_set('co',[x for p in P for x in(*p,1)]); s.use_smooth=True; o=bpy.data.objects.new('t',c); col.objects.link(o); o=tomesh(o); return add(o,thing,m)
def box(w,h,d,x,y,z,thing,m,bev=.004,seg=2,rz=0,rx=0,cuts=0,warp=0,tint=1):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.scale=(w,d,h); bpy.ops.object.transform_apply(location=False,rotation=False)
    if cuts: # rings along the length, for wear and a little warp
        import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); e=[e for e in bm.edges if abs((e.verts[0].co-e.verts[1].co).normalized().y)>.99]; bmesh.ops.subdivide_edges(bm,edges=e,cuts=cuts,use_grid_fill=True); bm.to_mesh(o.data); bm.free(); s=rnd.uniform(0,99)
        for v in o.data.vertices: q=v.co.y/d; v.co.z+=warp*(noise.noise(Vector((q*1.6,s,0)))*1.4); v.co.x+=warp*.5*noise.noise(Vector((q*1.3,s,5)))+0; a=warp*4*noise.noise(Vector((q*1.1,s,9))); v.co.z+=a*v.co.x*2
    md=o.modifiers.new('b','BEVEL'); md.width=bev; md.segments=seg; md.limit_method='ANGLE'; md.angle_limit=.9; md.harden_normals=False
    o.rotation_euler=(rx,-rz,0); o.location=B(x,y,z); bpy.ops.object.shade_smooth_by_angle(angle=.7); o=tomesh(o); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); return add(o,thing,m,tint)
def bolt(p,n,r,thing,m='alu'): # a domed head on a washer
    n=B(*n).normalized(); M=Matrix.Translation(B(*p))@n.to_track_quat('Z','Y').to_matrix().to_4x4()
    v=[];f=[]; K=10; prof=[(1.5,0),(1.5,.18),(1.0,.2),(.92,.55),(.5,.8)]
    for q,h in prof: v+=[M@Vector((q*r*math.cos(a),q*r*math.sin(a),h*r)) for a in lins(0,2*math.pi,K,endpoint=False)]
    for i in range(len(prof)-1): f+=[(i*K+j,i*K+(j+1)%K,(i+1)*K+(j+1)%K,(i+1)*K+j) for j in range(K)]
    f.append(tuple((len(prof)-1)*K+j for j in range(K))); return add(mesh(v,f),thing,m)
def shell(fn,nx,ny,th,thing,m): # a moulded sheet with a rolled edge
    v=[fn(i/nx,j/ny) for j in range(ny+1) for i in range(nx+1)]; f=[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)]; o=mesh([B(*p) for p in v],f); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=th; s.offset=0; b=o.modifiers.new('b','BEVEL'); b.width=th*.4; b.segments=2; b.limit_method='ANGLE'; b.angle_limit=1.0; return add(tomesh(o),thing,m)
lerp=lambda a,b,t:tuple(a[i]+(b[i]-a[i])*t for i in range(3))
# ================= the chair
H=1.85; bx,bz,tx,tz,r=.52,.42,.24,.25,.0195; C='chair'
for s in(-1,1):
    fb,ft,bb,bt=(bx,.035,s*bz),(tx,H,s*tz),(-bx,.035,s*bz),(-tx,H,s*tz)
    tube([fb,ft],r,C); tube([bb,bt,(-tx-.07,H+.64,s*tz)],r,C)
    fl,bl=lerp(fb,ft,.28),lerp(bb,bt,.28); tube([fl,bl],r*.75,C); tube([fl,lerp(bb,bt,.80)],r*.68,C); tube([bl,lerp(fb,ft,.80)],r*.68,C) # an X of braces on each side
    m_=lerp(fl,lerp(bb,bt,.80),.5); 
    tube([(-tx-.025,H+.24,s*tz),(-tx+.02,H+.24,s*(tz+.045)),(tx+.07,H+.24,s*(tz+.045)),(tx+.07,H+.02,s*(tz+.01)),(tx,H-.02,s*tz)],r*.8,C,R_=.05); tube([(-tx+.07,H+.24,s*(tz+.045)),(tx+.03,H+.24,s*(tz+.045))],r*1.35,C,'rubber') # arm, with its foam sleeve
    for p in(fb,bb): tube([(p[0],0,p[2]),(p[0]*.985,.055,p[2]*.985)],r*1.45,C,'rubber',res=3)
    for a,b in((fb,ft),(bb,bt)):
        for k in(.28,.80): q=lerp(a,b,k); bolt((q[0],q[1],q[2]+s*r*.8),(0,0,s),.008,C)
tube([lerp((-bx,.035,-bz),(-tx,H,-tz),.28),lerp((-bx,.035,bz),(-tx,H,tz),.28)],r*.75,C); tube([lerp((-bx,.035,-bz),(-tx,H,-tz),.66),lerp((-bx,.035,bz),(-tx,H,tz),.66)],r*.68,C)
for x in(-tx,tx): tube([(x,H,-tz),(x,H,tz)],r*.85,C)
tube([(-tx-.07,H+.64,-tz),(-tx-.075,H+.665,-tz+.03),(-tx-.075,H+.665,tz-.03),(-tx-.07,H+.64,tz)],r,C,R_=.03)
for i in range(1,6): # treads: folded channel with raised ribs; the top one is a deep footrest
    k=i*.3/H; a,b=lerp((bx,.035,-bz),(tx,H,-tz),k),lerp((bx,.035,bz),(tx,H,tz),k); w=b[2]-a[2]; dp=.10 if i<5 else .24; x=a[0]+(.0 if i<5 else .055)
    box(dp,.006,w+.02,x,a[1]+.012,0,C,'alu',.0015,cuts=6); box(.004,.03,w+.02,x+dp/2,a[1],0,C,'alu',.001); box(.004,.03,w+.02,x-dp/2,a[1],0,C,'alu',.001)
    for q in [float(x_) for x_ in np.arange(-dp/2+.014,dp/2-.005,.0145)]: box(.0055,.0035,w-.03,x+q,a[1]+.0165,0,C,'alu',.0014,1)
    for s in(-1,1): bolt((a[0]+.012,a[1]+.0,s*(w/2+r*.8)),(0,0,s),.008,C)
def seat(u,v): # moulded: dished, its front edge rolled down, its sides lifted
    x=-.225+.47*u; z=(v-.5)*.47; q=(v-.5)*2; y=H+.028-.016*math.sin(math.pi*min(1,u*1.05))*(1-q*q)+.022*abs(q)**4-.05*max(0,(u-.82)/.18)**2+.03*max(0,(.10-u)/.10)**2; return(x,y,z*(1-.10*max(0,(u-.8)/.2)**2))
shell(seat,22,22,.009,C,'shell')
def back(u,v):
    y=H+.20+.42*u; z=(v-.5)*.46*(1-.12*max(0,(u-.75)/.25)**2); q=(v-.5)*2; lean=-.02-.09*u; return(-tx+lean+.045*q*q-.018*math.sin(math.pi*u),y,z)
shell(back,18,20,.009,C,'shell')
for s in(-1,1):
    for y in(H+.29,H+.53): bolt((-tx-.02-.09*(y-H-.2)/.42+.045*.72+.006,y,s*.197),(1,0,0),.0075,C)
box(.25,.012,.32,tx-.01,H+.268,tz+.18,C,'wood',.004,cuts=5); box(.25,.026,.010,tx-.01,H+.278,tz+.345,C,'wood',.003); tube([(tx-.04,H+.235,tz+.05),(tx-.04,H+.235,tz+.30)],r*.55,C); box(.15,.0025,.21,tx-.0,H+.2765,tz+.17,C,'shell',.0005,1) # tray, its lip, the scorecard
# ================= the bench
K='bench'; L=1.8
for z in(-L/2+.2,0,L/2-.2):
    tube([(.205,.03,z),(.205,.405,z),(-.19,.405,z),(-.285,.86,z)],.0175,K); tube([(-.245,.03,z),(-.205,.40,z)],.0175,K); tube([(.205,.16,z),(-.232,.16,z)],.013,K)
    for x in(.205,-.247): tube([(x,0,z),(x*.995,.05,z)],.0235,K,'rubber'); 
tube([(-.232,.16,-L/2+.2),(-.232,.16,L/2-.2)],.013,K)
def slat(x,y,tilt,n):
    t=rnd.uniform(.80,1.12); box(.074,.027,L+rnd.uniform(-.008,.008),x,y,rnd.uniform(-.004,.004),K,'wood',.0055,3,rz=tilt,cuts=22,warp=.0032,tint=t)
    for z in(-L/2+.2,0,L/2-.2):
        nx,ny=-math.sin(tilt),math.cos(tilt); bolt((x+nx*.0125,y+ny*.0125,z),(nx,ny,0),.0075,K)
for i in range(5): slat(.176-i*.0835,.4415,0,i)
for i in range(3): y=.565+i*.098; slat(-.222-(y-.405)*.2088+.034,y,-(math.pi/2-.206),9+i)
# ================= the bag: sewn cloth, stuffed, left to settle on the seat
nu,nv=96,72; Lb=.76
def rest(u,a): # u along, a round
    q=2*u-1; w=.150*(1-.16*max(0,q)**2-.10*max(0,-q)**2); h=.158*(1-.14*max(0,q)**2-.08*max(0,-q)**2); e=abs(q); k=(1-max(0,(e-.80)/.20)**2.6)**.5 if e<1 else 0; c,s=math.cos(a),math.sin(a); p=.62; return(w*math.copysign(abs(c)**p,c)*max(k,.03),h*math.copysign(abs(s)**p,s)*max(k,.03),q*Lb/2)
v=[B(*rest(.5-.5*math.cos(math.pi*(i/nu*.92+.04))/math.cos(math.pi*.04),2*math.pi*j/nv)) for i in range(nu+1) for j in range(nv)]; f=[(i*nv+j,i*nv+(j+1)%nv,(i+1)*nv+(j+1)%nv,(i+1)*nv+j) for i in range(nu) for j in range(nv)]+[tuple(range(nv))[::-1],tuple(nu*nv+j for j in range(nv))]
o=mesh(v,f,'bag'); o.location=(0,0,.17); bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); me=o.data; vg=o.vertex_groups.new(name='stiff'); hard=[i*nv+j for i in range(nu+1) for j in range(nv) if j in(0,nv//2) or i<5 or i>nu-5]; vg.add(list(range(len(v))),.42,'REPLACE'); vg.add([i*nv+j for i in range(nu+1) for j in range(nv) if i<7 or i>nu-7],.55,'REPLACE')
bpy.ops.mesh.primitive_plane_add(size=3); pl=bpy.context.object; pl.modifiers.new('c','COLLISION'); pl.collision.thickness_outer=.002; pl.collision.cloth_friction=20
c=o.modifiers.new('c','CLOTH'); s=c.settings; s.quality=8; s.mass=.25; s.tension_stiffness=25; s.compression_stiffness=12; s.shear_stiffness=8; s.bending_stiffness=.9; s.use_pressure=True; s.uniform_pressure_force=.5; s.shrink_min=-.05; s.vertex_group_mass='stiff'; s.pin_stiffness=.6; c.collision_settings.distance_min=.002; c.collision_settings.use_self_collision=True; c.collision_settings.self_distance_min=.003
c.point_cache.frame_end=70
for k in range(1,41): sc.frame_set(k)
dg=bpy.context.evaluated_depsgraph_get(); ev=o.evaluated_get(dg); P=np.array([x.co[:] for x in ev.data.vertices]); print('BAG',P.min(0).round(3),P.max(0).round(3)); bpy.data.objects.remove(pl); bpy.data.objects.remove(o)
Q=P.reshape(nu+1,nv,3); Q[...,2]-=Q[...,2].min(); nr=np.cross(np.roll(Q,-1,1)-np.roll(Q,1,1),np.gradient(Q,axis=0)); nr/=np.linalg.norm(nr,axis=2)[...,None]+1e-9; cen=Q.mean((0,1)); nr*=np.sign((nr*(Q-cen)).sum(2).mean()); ang=lambda deg:int(round(deg/360*nv))%nv
face=[ang(22),ang(-26)%nv]; j0,j1=ang(-24)%nv-nv,ang(24); inpanel=lambda i,j:18<=i<78 and (j0<=j<j1 or j0<=j-nv<j1) # the coloured panel on the side that faces the court
W=Q.copy(); 
for i in range(nu+1):
    for j in range(nv):
        if inpanel(i,j) and inpanel(i-1,j-1): W[i,j]+=nr[i,j]*.0045
g=[(i*nv+j,i*nv+(j+1)%nv,(i+1)*nv+(j+1)%nv,(i+1)*nv+j) for i in range(nu) for j in range(nv)]; pan=[q for q,(i,j) in zip(g,[(i,j) for i in range(nu) for j in range(nv)]) if inpanel(i,j)]; rest_=[q for q,(i,j) in zip(g,[(i,j) for i in range(nu) for j in range(nv)]) if not inpanel(i,j)]
flat_=W.reshape(-1,3)
def sub(fs): u,iv=np.unique(np.array(fs).ravel(),return_inverse=True); return mesh([Vector(p) for p in flat_[u]],[tuple(int(x) for x in q) for q in iv.reshape(-1,4)])
def out(o,m): 
    import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); 
    for q in bm.faces: q.normal_update()
    if sum(q.normal.dot(q.calc_center_median()-Vector(cen))*q.calc_area() for q in bm.faces)<0: bmesh.ops.reverse_faces(bm,faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); return add(o,'bag',m)
out(sub(rest_+[]),'body'); out(sub(pan),'trim')
for i in(0,nu): out(mesh([Vector(p) for p in Q[i]]+[Vector(Q[i].mean(0))],[(j,(j+1)%nv,nv) for j in range(nv)]),'body')
def ribbon(pts,nrm,w,th,m): # a flat tape along points, lying on the cloth
    pts=[Vector(p) for p in pts]; vv=[]; 
    for i,p in enumerate(pts): t=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized(); n=Vector(nrm[i]).normalized(); s=t.cross(n).normalized(); vv+=[p-s*w/2,p-s*w/2+n*th,p+s*w/2+n*th,p+s*w/2]
    return add(mesh(vv,[(i*4+k,i*4+(k+1)%4,i*4+4+(k+1)%4,i*4+4+k) for i in range(len(pts)-1) for k in range(4)]+[(3,2,1,0),tuple(len(vv)-4+k for k in range(4))]),'bag',m)
for d_ in(62,90,118): j=ang(d_); I=range(7,nu-6); ribbon([Q[i,j] for i in I],[nr[i,j] for i in I],.017,.0022,'dark'); ribbon([Q[i,j]+nr[i,j]*.002 for i in I],[nr[i,j] for i in I],.0055,.0022,'alu') # three zips
for i in(9,nu-9): J=[j%nv for j in range(-2,nv//2+3)]; ribbon([Q[i,j] for j in J],[nr[i,j] for j in J],.007,.004,'dark') # piping at the ends
for i in(30,66): # carry straps sewn up the sides, looping over the top
    for s,J in((1,range(ang(-20)-nv,ang(74))),(-1,range(ang(106),ang(200)))): J=[j%nv for j in J]; ribbon([Q[i,j]+nr[i,j]*.003 for j in J],[nr[i,j] for j in J],.030,.0025,'dark')
for s,d0 in((1,74),(-1,106)): # two soft handles, fallen a little to their sides
    a,b=Vector(Q[30,ang(d0)]),Vector(Q[66,ang(d0)]); pts=[]; nn=[]
    for t in lins(0,1,24): h_=.088*math.sin(math.pi*t)**.62; p=a.lerp(b,t); lean=s*(.52+.12*math.sin(3*t)); pts.append(p+Vector((math.sin(lean)*h_,0,math.cos(lean)*h_))); nn.append(Vector((math.cos(lean),0,-math.sin(lean))))
    ribbon(pts,nn,.026,.004,'dark')
j=ang(150); pts=[]; nn=[] # the shoulder strap, slumped down the back onto the seat
for t in lins(0,1,40): y_=(t-.5)*.60; x_=-.172-.055*math.sin(math.pi*t)-.012*math.sin(9*t); z_=.004+.115*abs(2*t-1)**3.2; pts.append(Vector((x_,y_,z_))); nn.append(Vector((-.25*abs(2*t-1)**2,0,1)))
ribbon(pts,nn,.036,.005,'dark')
# ================= contact shade: how much sky each point sees, per thing on its own ground
sc.render.engine='CYCLES'; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
for x in p.devices: x.use=x.type=='METAL'
sc.cycles.device='GPU'; sc.cycles.samples=96; wd=bpy.data.worlds.new('w'); sc.world=wd; wd.light_settings.distance=.6; bpy.ops.mesh.primitive_plane_add(size=6); gp=bpy.context.object; res={}
allo=[o for l in G.values() for o in l]
for thing in('chair','bench','bag'):
    for (t_,m),l in G.items():
        for o in l: o.hide_render=t_!=thing
    for (t_,m),l in list(G.items()):
        if t_!=thing: continue
        V_=[];N_=[];C_=[];U_=[];F_=[];nvt=0
        bpy.ops.object.select_all(action='DESELECT')
        for o in l:
            n=len(o.data.vertices); a=o.data.attributes.new('tint','FLOAT','POINT'); a.data.foreach_set('value',[o['tint']]*n); b=o.data.attributes.new('sd','FLOAT','POINT'); b.data.foreach_set('value',[rnd.random()]*n); o.select_set(True)
        bpy.context.view_layer.objects.active=l[0]
        if len(l)>1: bpy.ops.object.join()
        o=bpy.context.view_layer.objects.active; G[(t_,m)]=[o]; md=o.modifiers.new('t','TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); d=o.data; ca=d.color_attributes.new('ao','FLOAT_COLOR','POINT'); d.color_attributes.active_color=ca; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
        gt=lambda c,n,k:(lambda a:(c.foreach_get(n,a),a.reshape(-1,k))[1])(np.empty(len(c)*k,np.float32)); d=o.data; ao=gt(d.color_attributes['ao'].data,'color',4)[:,0]; ti=gt(d.attributes['tint'].data,'value',1)[:,0]; sd=gt(d.attributes['sd'].data,'value',1)[:,0]; co=gt(d.vertices,'co',3); nm=gt(d.vertices,'normal',3); ix=np.empty(len(d.loops),int); d.loops.foreach_get('vertex_index',ix)
        res[f'{thing}|{m}|p']=co; res[f'{thing}|{m}|n']=nm; res[f'{thing}|{m}|ao']=ao; res[f'{thing}|{m}|t']=ti; res[f'{thing}|{m}|s']=sd; res[f'{thing}|{m}|i']=ix; print('PART',thing,m,'verts',len(co),'tris',len(ix)//3,'ao',ao.min().round(2),ao.mean().round(2))
np.savez(R+'p3/props.npz',**res)
# ================= a look
COL=dict(frame=(.03,.085,.05),alu=(.6,.61,.63),shell=(.75,.76,.73),rubber=(.012,.012,.014),wood=(.42,.21,.09),body=(.02,.035,.085),trim=(.75,.75,.72),dark=(.012,.013,.016))
for (t_,m),l in G.items():
    q=mat(m); q.use_nodes=True; b=q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*COL[m],1); b.inputs['Roughness'].default_value=.35 if m in('alu','frame') else .8; b.inputs['Metallic'].default_value=.9 if m=='alu' else 0
    for o in l: o.hide_render=False; o.location={'chair':(-1.3,.3,0),'bench':(.2,0,0),'bag':(.2,.25,.455)}[t_]
gp.data.materials.append(mat('g')); mat('g').use_nodes=True; mat('g').node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.1,.24,.5,1)
wd.use_nodes=True; bg=next((n for n in wd.node_tree.nodes if n.type=='BACKGROUND'),None)
if bg: bg.inputs[0].default_value=(.45,.6,.9,1); bg.inputs[1].default_value=.8
sl=bpy.data.lights.new('s','SUN'); sl.energy=4; so=bpy.data.objects.new('s',sl); so.rotation_euler=(.5,.35,0); col.objects.link(so); cd=bpy.data.cameras.new('c'); cm=bpy.data.objects.new('c',cd); col.objects.link(cm); sc.camera=cm; cd.angle=math.radians(40); cm.location=(3.2,-2.9,1.75); cm.rotation_euler=(Vector((-.35,.1,.95))-cm.location).to_track_quat('-Z','Y').to_euler(); sc.render.resolution_x=1300; sc.render.resolution_y=1000; sc.cycles.samples=48; sc.cycles.use_denoising=True; sc.view_settings.view_transform='AgX'; sc.render.filepath=R+'p3/look.png'; bpy.ops.render.render(write_still=True)
cm.location=(1.5,-.9,1.15); cm.rotation_euler=(Vector((.15,.2,.52))-cm.location).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=R+'p3/look2.png'; bpy.ops.render.render(write_still=True); print('DONE')
