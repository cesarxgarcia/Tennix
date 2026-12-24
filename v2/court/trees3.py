# one scanned tree -> leaves (place, turn, size, light on each side) + trunk and branches with their light. argv: name nleaves out
import bpy,sys,math,json,numpy as np
from mathutils import Vector,Matrix
A=sys.argv[sys.argv.index('--')+1:]; NAME=A[0]; N=int(A[1]); WOOD=int(A[2]); SPP=int(A[3]); R='/private/tmp/claude-501/s/602477395008/scratchpad/bl/'
DL='/private/tmp/claude-501/s/871175872534/scratchpad/dl/'; rng=np.random.default_rng(4)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
REAL=NAME!='cypress'
g=lambda c,n,t,k=1:(lambda a:(c.foreach_get(n,a),a.reshape(-1,k) if k>1 else a)[1])(np.empty(len(c)*k,t))
if REAL:
    bpy.ops.import_scene.gltf(filepath=DL+f'{NAME}/{NAME}.gltf')
    o=[x for x in bpy.data.objects if x.type=='MESH'][0]; o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=Matrix(); m=o.data
    F=len(m.polygons); 
    V=g(m.vertices,'co',np.float32,3); mi=g(m.polygons,'material_index',int); ls=g(m.polygons,'loop_start',int); lt=g(m.polygons,'loop_total',int); lv=g(m.loops,'vertex_index',int); E=g(m.edges,'vertices',int,2); uv=g(m.uv_layers[0].data,'uv',np.float32,2); fn=g(m.polygons,'normal',np.float32,3); fa=g(m.polygons,'area',np.float32)
    p=np.arange(len(V))
    while True:
        q=p.copy(); np.minimum.at(q,E[:,0],p[E[:,1]]); np.minimum.at(q,E[:,1],p[E[:,0]]); q=q[q]
        if (q==p).all(): break
        p=q
    isl=p[lv[ls]]; leafm=[k for k,x in enumerate(m.materials) if 'leaves' in x.name][0]; lf=mi==leafm
    def pix(mt): # linear colour of a material's picture
        im=next(i.image for i in mt.node_tree.nodes if i.type=='TEX_IMAGE' and 'diff' in i.image.name); a=np.empty(im.size[0]*im.size[1]*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(im.size[1],im.size[0],4); print('PIX',im.name,a[...,:3].mean((0,1)),a[...,3].mean()); c=a[...,:3]; return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4),a[...,3]
    def samp(P,u): h,w=P[0].shape[:2]; x=(u[:,0]%1*w).astype(int)%w; y=(u[:,1]%1*h).astype(int)%h; return P[0][y,x],P[1][y,x]
    # ---- leaves
    fi=np.nonzero(lf)[0]; ids,inv=np.unique(isl[fi],return_inverse=True); K=len(ids); fc=(V[lv[ls[fi]]]+V[lv[ls[fi]+1]]+V[lv[ls[fi]+2]])/3; w=fa[fi]; ar=np.bincount(inv,w,K)
    cen=np.stack([np.bincount(inv,w*fc[:,k],K) for k in range(3)],1)/ar[:,None]; col,al=samp(pix(m.materials[leafm]),(uv[ls[fi]]+uv[ls[fi]+1]+uv[ls[fi]+2])/3); wa=w*np.maximum(al,1e-3); C=np.stack([np.bincount(inv,wa*col[:,k],K) for k in range(3)],1)/np.bincount(inv,wa,K)[:,None]
    d=fc-cen[inv]; cov=np.zeros((K,3,3)); 
    for a in range(3):
        for b in range(3): cov[:,a,b]=np.bincount(inv,w*d[:,a]*d[:,b],K)
    ev,ax=np.linalg.eigh(cov); X=ax[:,:,2]; Z=ax[:,:,0]; nm=np.stack([np.bincount(inv,w*fn[fi,k],K) for k in range(3)],1); Z*=np.sign((Z*nm).sum(1)+1e-9)[:,None]; Y=np.cross(Z,X)
    ext=lambda ax_:(lambda t:(lambda hi,lo:(np.maximum.at(hi,inv,t),np.minimum.at(lo,inv,t),hi-lo)[2])(np.full(K,-9.),np.full(K,9.)))((d*ax_[inv]).sum(1))
    Ln,Wd=ext(X)*1.12,ext(Y)*1.12; vis=np.bincount(inv,wa,K)/ar; print('LEAVES',K,'len',np.percentile(Ln,[5,50,95]).round(3),'wid',np.percentile(Wd,[5,50,95]).round(3),'opaque',vis.mean().round(2),'area sum',ar.sum().round(1))
    ok=Ln>1e-3; pick=rng.permutation(np.nonzero(ok)[0])[:N]; grow=math.sqrt(ok.sum()/len(pick)); L=Ln[pick]*grow; W=Wd[pick]*grow; X,Y,Z,cen,C=X[pick],Y[pick],Z[pick],cen[pick],C[pick]; n=len(pick); print('GROW',grow)
    W=W*1.35; C=C*float(A[5]); C=np.clip(C,0,.6)
else: # an Italian cypress: a tall spindle of small upright sprays, in lumps, round a dark core
    H=9.; n=N; from mathutils import noise as NZ
    prof=lambda t:.92*np.clip(t/.10,0,1)**.6*np.clip(1-t,0,1)**.62*(1-.10*t)+.02
    t=np.sort(1-rng.random(n*3)**.62)[::1]; t=rng.permutation(t)[:n]; a=rng.random(n)*2*np.pi; y=.25+t*(H-.25)
    lump=np.array([NZ.noise(Vector((math.cos(A_)*1.6,math.sin(A_)*1.6,Y_*1.15))) + .5*NZ.noise(Vector((math.cos(A_)*4,math.sin(A_)*4,Y_*3))) for A_,Y_ in zip(a,y)])
    rad=prof(t)*(1+.30*lump)*(1-.16*rng.random(n)**2); out=np.stack([np.cos(a),np.sin(a),0*a],1); cen=out*rad[:,None]+np.stack([0*y,0*y,y],1)
    j3=rng.normal(size=(n,3))*.28; X=out*.42+np.array([0,0,1.])+j3; X/=np.linalg.norm(X,axis=1)[:,None]; Z=out+rng.normal(size=(n,3))*.45; Z-=X*(Z*X).sum(1)[:,None]; Z/=np.linalg.norm(Z,axis=1)[:,None]; Y=np.cross(Z,X)
    L=rng.uniform(.13,.26,n); W=L*rng.uniform(.30,.45,n); C=np.array([.085,.140,.045])*(1+.55*lump[:,None]+rng.normal(size=(n,1))*.18).clip(.45,1.9); print('CYPRESS',n)
# a leaf: four points, folded a little along its middle, widest nearer the stem
q=np.stack([cen-X*L[:,None]*.5,cen-X*L[:,None]*.06+Y*W[:,None]*.5+Z*W[:,None]*.12,cen+X*L[:,None]*.5,cen-X*L[:,None]*.06-Y*W[:,None]*.5+Z*W[:,None]*.12],1).reshape(-1,3)
def mesh(name,v,f,c):
    me=bpy.data.meshes.new(name); me.from_pydata(v.tolist(),[],f.tolist()); a=me.color_attributes.new('alb','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.hstack([c,np.ones((len(c),1))]).astype(np.float32).ravel()); me.color_attributes.new('lit','FLOAT_COLOR','POINT'); ob=bpy.data.objects.new(name,me); sc.collection.objects.link(ob); return ob
b=np.arange(n)[:,None]*4; f=np.vstack([b+[0,2,1],b+[0,3,2]]) if True else 0
lo=mesh('leaves',q,f,np.repeat(C,4,0))
# ---- wood: trunk, and the thicker branches, thinned
if REAL:
    rest=~lf; bi=np.nonzero(rest)[0]; u2,inv2=np.unique(isl[bi],return_inverse=True); ar2=np.bincount(inv2,fa[bi]); order=np.argsort(-ar2); keep=np.zeros(len(u2),bool); keep[order[:int(A[4]) if len(A)>4 else 700]]=True; kf=bi[keep[inv2]]
    cw=np.zeros((len(V),3),np.float32)
    for k,mt in enumerate(m.materials):
        if k==leafm: continue
        P=pix(mt); ff=bi[mi[bi]==k]; lo_=np.concatenate([ls[ff]+j for j in range(3)]); cw[lv[lo_]]=samp(P,uv[lo_])[0]
    tri=np.stack([lv[ls[kf]+j] for j in range(3)],1); us,iv=np.unique(tri,return_inverse=True); wo=mesh('wood',V[us],iv.reshape(-1,3),cw[us]); bpy.context.view_layer.objects.active=wo; wo.select_set(True)
    if len(kf)>WOOD: md=wo.modifiers.new('d','DECIMATE'); md.ratio=WOOD/len(kf); bpy.ops.object.modifier_apply(modifier='d')
    wo.data.polygons.foreach_set('use_smooth',[True]*len(wo.data.polygons)); print('WOOD',len(kf),'->',len(wo.data.polygons),'verts',len(wo.data.vertices))
    bpy.data.objects.remove(o)
else:
    na,ny=14,34; vv=[];ff=[]
    for q_ in range(ny+1):
        t_=q_/ny
        for a_ in range(na): r_=max(.09,float(prof(np.array([t_]))[0])*.80) if t_>.035 else .13; A_=a_/na*2*math.pi; vv.append((r_*math.cos(A_)*(1 if t_<1 else .1),r_*math.sin(A_)*(1 if t_<1 else .1),t_*(H-.35)))
    for q_ in range(ny):
        for a_ in range(na): p0=q_*na+a_; p1=q_*na+(a_+1)%na; ff+=[(p0,p1,p1+na),(p0,p1+na,p0+na)]
    vv=np.array(vv); wo=mesh('wood',vv,np.array(ff),np.where(vv[:,2:3]<.33,np.array([[.10,.075,.055]]),np.array([[.014,.024,.010]]))); wo.data.polygons.foreach_set('use_smooth',[True]*len(ff))
# ---- light: his sun, the sky without its own sun, grass below
def mat(name,tr):
    t=bpy.data.materials.new(name); t.use_nodes=True; T=t.node_tree; bs=T.nodes['Principled BSDF']; a=T.nodes.new('ShaderNodeAttribute'); a.attribute_name='alb'; T.links.new(a.outputs[0],bs.inputs['Base Color']); bs.inputs['Roughness'].default_value=.55 if tr else .9; bs.inputs['Specular IOR Level'].default_value=.0
    if tr: x=T.nodes.new('ShaderNodeBsdfTranslucent'); mx=T.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.38; T.links.new(a.outputs[0],x.inputs[0]); T.links.new(bs.outputs[0],mx.inputs[1]); T.links.new(x.outputs[0],mx.inputs[2]); T.links.new(mx.outputs[0],T.nodes['Material Output'].inputs[0])
    return t
lo.data.materials.append(mat('leaf',True)); wo.data.materials.append(mat('wood',False))
bpy.ops.mesh.primitive_plane_add(size=60); gr=bpy.context.object; gm=bpy.data.materials.new('g'); gm.use_nodes=True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.07,.12,.04,1); gr.data.materials.append(gm)
S=np.load(R+'src/sky.npy')[::-1]; h,w_=S.shape[:2]; im=bpy.data.images.new('sky',w_,h,float_buffer=True); im.colorspace_settings.name='Linear Rec.709'; im.pixels.foreach_set(np.dstack([S,np.ones((h,w_),np.float32)]).astype(np.float32).ravel()); im.pack()
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; t=wd.node_tree; bg=next((x for x in t.nodes if x.type=='BACKGROUND'),None) or t.nodes.new('ShaderNodeBackground'); ou=next((x for x in t.nodes if x.type=='OUTPUT_WORLD'),None) or t.nodes.new('ShaderNodeOutputWorld'); en=t.nodes.new('ShaderNodeTexEnvironment'); en.image=im; t.links.new(en.outputs[0],bg.inputs[0]); t.links.new(bg.outputs[0],ou.inputs[0])
import re; src=open(R+'build.py').read(); s_=re.search(r"bg\.inputs\[1\]\.default_value=([\d.]+)",src); bg.inputs[1].default_value=float(s_.group(1)) if s_ else 1; print('SKY',bg.inputs[1].default_value)
el,az=math.radians(75),math.radians(30); D=Vector((math.cos(el)*math.sin(az),-math.cos(el)*math.cos(az),math.sin(el))); sl=bpy.data.lights.new('sun','SUN'); sl.energy=5.6; sl.angle=.0093; sl.color=(1,.955,.89); so=bpy.data.objects.new('sun',sl); so.rotation_euler=D.to_track_quat('Z','Y').to_euler(); sc.collection.objects.link(so)
sc.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for x in pr.devices: x.use=x.type=='METAL'
sc.cycles.device='GPU'; sc.cycles.samples=SPP; sc.cycles.max_bounces=5; sc.cycles.use_denoising=False
def bake(ob):
    ob.data.color_attributes.active_color=ob.data.color_attributes['lit']; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active=ob; bpy.ops.object.bake(type='COMBINED',target='VERTEX_COLORS'); return g(ob.data.color_attributes['lit'].data,'color',np.float32,4)[:,:3].copy()
front=bake(lo).reshape(-1,4,3).mean(1); lo.data.flip_normals(); back=bake(lo).reshape(-1,4,3).mean(1); lo.data.flip_normals(); wl=bake(wo)
print('LIT front',front.mean(0),'back',back.mean(0),'wood',wl.mean(0))
def film(c): # through the same film curve as the still, to 8-bit colour
    n_=len(c); W_=256; H_=math.ceil(n_/W_); a=np.ones((W_*H_,4),np.float32); a[:n_,:3]=c; i=bpy.data.images.new('x',W_,H_,float_buffer=True); i.colorspace_settings.name='Linear Rec.709'; i.pixels.foreach_set(a.ravel()); sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=-.36; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGB'; i.save_render(R+'t3/x.png',scene=sc); k=bpy.data.images.load(R+'t3/x.png'); k.colorspace_settings.name='Non-Color'; k.pixels.foreach_get(z:=np.empty(W_*H_*4,np.float32)); bpy.data.images.remove(k); return np.round(z.reshape(-1,4)[:n_,:3]*255).astype(np.uint8)
wn=g(wo.data.vertices,'normal',np.float32,3); wt=g(wo.data.loops,'vertex_index',int).reshape(-1,3)
np.savez(R+f't3/{NAME}.npz',cen=cen,X=X,Y=Y,Z=Z,L=L,W=W,front=film(front),back=film(back),wv=g(wo.data.vertices,'co',np.float32,3),wn=wn,wt=wt,wc=film(wl))
# ---- a look at it beside nothing else
cl=bpy.data.materials.new('look'); cl.use_nodes=True; T=cl.node_tree; e=T.nodes.new('ShaderNodeEmission'); a=T.nodes.new('ShaderNodeAttribute'); a.attribute_name='alb'
cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co; cd.angle=math.radians(38); co.location=(0,-9.5 if REAL else -18,1.6); co.rotation_euler=(Vector((0,0,2.4 if REAL else 4.6))-co.location).to_track_quat('-Z','Y').to_euler(); sc.render.resolution_x=sc.render.resolution_y=900; sc.cycles.use_denoising=True; sc.cycles.samples=48; sc.render.filepath=R+f't3/{NAME}.png'; bpy.ops.render.render(write_still=True); print('DONE')
