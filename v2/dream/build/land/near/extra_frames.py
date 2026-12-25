# the loop's cameras (dream/layout/cams.json) at frames 0, 10, 40, 80 and the near player's eye view; two passes a frame:
#   far  = the page's sky picture and my far picture on its dome, shown as they are (the page does not tone-map them)
#   near = the land in the page's light and tone curve (AgX as v2/court/build.py), clear film; the water mirrors the dome and the sky
exec(open(ND+'/extra_common.py').read()); so=light(sc); wA=sc.world; J=json.load(open(LAND+'/far/backdrop.json')); A0,A1=J['bearing_deg']; E0,E1=J['elev_deg']; Rd=12000.
az=np.arange(A0,A1+.01,2.); el=np.linspace(E0,E1,9); V=[]; U=[]; F=[]
for j,e in enumerate(el):
    for i,a in enumerate(az): ar,er=math.radians(a),math.radians(e); V.append((EYE[0]+Rd*math.cos(er)*math.sin(ar),EYE[1]+Rd*math.cos(er)*math.cos(ar),EYE[2]+Rd*math.sin(er))); U.append(((a-A0)/(A1-A0),(e-E0)/(E1-E0)))
n=len(az); F=[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(len(el)-1) for i in range(n-1)]
# the dome carries the half-size picture: these stills are 960 px wide and Cycles has no small copies of a picture as the page does
dm=M('backdrop'); t=dm.n('ShaderNodeTexImage'); t.image=bpy.data.images.load(LAND+'/far/backdrop_half.png'); t.extension='EXTEND'; tr=dm.n('ShaderNodeBsdfTransparent'); em=dm.n('ShaderNodeEmission'); mx=dm.n('ShaderNodeMixShader'); dm.l(t.outputs['Alpha'],mx.inputs[0]); dm.l(tr.outputs[0],mx.inputs[1]); dm.l(t.outputs['Color'],em.inputs[0]); dm.l(em.outputs[0],mx.inputs[2]); dm.l(mx.outputs[0],dm.o.inputs[0])
dome=mesh_np('backdrop_dome',V,F,dm.m,True,uv=U)
wB=bpy.data.worlds.new('sky_picture'); wB.use_nodes=True; nt=wB.node_tree; bg=nt.nodes['Background']; en=nt.nodes.new('ShaderNodeTexEnvironment'); en.image=bpy.data.images.load('/Users/cgair/Claude/Portfolio/Tennix/v2/court/sky.webp'); mp=nt.nodes.new('ShaderNodeMapping'); tc=nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value=(0,0,math.pi+.4505)
nt.links.new(tc.outputs['Generated'],mp.inputs[0]); nt.links.new(mp.outputs[0],en.inputs[0]); nt.links.new(en.outputs[0],bg.inputs[0])   # the page turns its sky 0.4505 rad; the turn's sense here is not checked against the page
C=json.load(open(LAND+'/../layout/cams.json'))['frames']; Cm=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1))); cycles(sc,24,960,540)
cd=bpy.data.cameras.new('loopcam'); co=bpy.data.objects.new('loopcam',cd); sc.collection.objects.link(co); cd.clip_start=.1; cd.clip_end=40000; cd.sensor_fit='VERTICAL'
near=[o for o in sc.objects if o.type=='MESH' and o is not dome]; lakes=[o for o in near if o.name=='lake']; land=[o for o in near if o.name!='lake']
def four(tag):
    # the page's order: sky, water, far picture, near things. Four passes, put together by stills/compose.py.
    #   sky  = the page's sky picture through AgX at the page's exposure (compose.py lays the page's grade on it)
    #   lake = the water alone in the page's light, mirroring the sky and the far picture
    #   far  = my far picture alone in the colours it has ON SCREEN (far/backdrop_screen.png, half size)
    #   near = the land in the page's light and tone curve, clear film
    def vis(objs,on):
        for o in objs: o.hide_render=not on
    vs=sc.view_settings; im=sc.render.image_settings
    vis(near,False); dome.hide_render=True; sc.world=wB; sc.render.film_transparent=False; vs.view_transform='AgX'; vs.look='None'; vs.exposure=-.28; im.color_mode='RGB'; shot(sc,STILLS+tag+'_sky.png')
    vis(lakes,True); dome.hide_render=False; dome.visible_camera=False; sc.world=wA; sc.render.film_transparent=True; vs.look='AgX - Medium High Contrast'; vs.exposure=-.36; im.color_mode='RGBA'; shot(sc,STILLS+tag+'_lake.png')
    vis(lakes,False); dome.visible_camera=True; vs.view_transform='Standard'; vs.look='None'; vs.exposure=0; shot(sc,STILLS+tag+'_far.png')
    vis(land,True); dome.visible_camera=False; vs.view_transform='AgX'; vs.look='AgX - Medium High Contrast'; vs.exposure=-.36; shot(sc,STILLS+tag+'_near.png')
for f in (0,10,40,80,266):
    c=C[f]; mw=c['mw']; co.matrix_world=Cm@Matrix([[mw[j*4+i] for j in range(4)] for i in range(4)]); cd.angle_y=math.radians(c['fov']); sc.camera=co; four('f%03d'%f)
co.matrix_world=Matrix.Translation((0,0,46.679)); cd.angle_y=math.radians(32); sc.camera=co; four('E1')
