# The woven wire of the fence, as real geometry, photographed flat: colour (with the shade where wires cross), cover (alpha) and normal.
# Blender -b --factory-startup --python-exit-code 1 --python weave.py    -> tex/weave_raw_col.png (RGBA), tex/weave_raw_nrm.png, 2048 px, one tile = 0.5 m
import bpy,math,random,os,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__)); T=3.0475/6; NW=14; p=T/NW; Hh=p; r=.0014; RES=2048        # six tiles to a 3.0475 m bay; 51 mm diamonds, 2.8 mm coated wire (the layout's 50 mm / 2.5 mm)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection; rnd=random.Random(11)
# everything that makes a wire irregular repeats over the tile, so the picture tiles
wob=[[(rnd.uniform(-1,1),rnd.randint(1,4),rnd.uniform(0,6.28)) for _ in range(3)] for _ in range(NW)]   # slow sideways wander of each wire
off=[rnd.uniform(-.0006,.0006) for _ in range(NW)]
bends=[(3,.14,.0055,.030),(4,.15,.0035,.034),(11,.36,-.0045,.026),(8,.02,.004,.03),(13,.27,.0030,.022)]            # wire, height, push sideways, how long: balls and backs have bent these
def per(d,L):                                                                                           # distance on a ring
    d=(d+L/2)%L-L/2; return d
def wire(i,z):
    k=i%NW; th=math.pi*z/Hh+(math.pi if i%2 else 0); A=p/2+r*1.15
    x=(i+.5)*p+A*math.asin(.975*math.sin(th))/math.asin(.975)+off[k]
    x+=sum(.00045*a*math.sin(2*math.pi*f*z/T+ph) for a,f,ph in wob[k])
    y=r*1.12*math.cos(th)+.0004*math.sin(2*math.pi*z/T*wob[k][0][1]+k)
    for w,zc,push,ln in bends:
        if w==k: g=math.exp(-(per(z-zc,T)/ln)**2); x+=push*g; y+=-abs(push)*.9*g
        if (w+1)%NW==k or (w-1)%NW==k: g=math.exp(-(per(z-zc,T)/(ln*.8))**2); x+=push*.45*g; y+=abs(push)*.3*g
    return (x,y,z)
c=bpy.data.curves.new('w','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=3; c.use_fill_caps=False
n=int((T+4*Hh)/.0012)
for i in range(-2,NW+2):
    s=c.splines.new('POLY'); s.points.add(n); s.points.foreach_set('co',[q for j in range(n+1) for q in (*wire(i,-2*Hh+(T+4*Hh)*j/n),1)]); s.use_smooth=True
o=bpy.data.objects.new('weave',c); col.objects.link(o)
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=T; cam.clip_start=.01; cam.clip_end=3; co=bpy.data.objects.new('c',cam); co.location=(T/2,-1,T/2); co.rotation_euler=(math.pi/2,0,0); col.objects.link(co); sc.camera=co
sc.render.engine='CYCLES'; pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
for d in pr.devices: d.use=True
sc.cycles.device='GPU'; sc.cycles.samples=16; sc.cycles.use_denoising=False; sc.cycles.pixel_filter_type='BOX'; sc.cycles.filter_width=1.0; sc.render.film_transparent=True; sc.render.resolution_x=sc.render.resolution_y=RES; sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.image_settings.color_depth='16'; sc.render.dither_intensity=0
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=0
def mat(kind):
    m=bpy.data.materials.new(kind); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); N=t.nodes.new; L=t.links.new; out=N('ShaderNodeOutputMaterial'); em=N('ShaderNodeEmission'); L(em.outputs[0],out.inputs[0])
    if kind=='nrm':
        g=N('ShaderNodeNewGeometry'); s=N('ShaderNodeSeparateXYZ'); L(g.outputs['Normal'],s.inputs[0]); cb=N('ShaderNodeCombineXYZ')
        for k,(src,sg) in enumerate(((0,1),(2,1),(1,-1))):                                             # tangent space: x right, y up, z toward the eye (the eye is at -y)
            a=N('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=.5*sg; a.inputs[2].default_value=.5; L(s.outputs[src],a.inputs[0]); L(a.outputs[0],cb.inputs[k])
        L(cb.outputs[0],em.inputs[0])
    else:                                                                                              # how open each spot is to the sky: dark where one wire lies on another
        ao=N('ShaderNodeAmbientOcclusion'); ao.samples=8; ao.inputs['Distance'].default_value=.007; L(ao.outputs['AO'],em.inputs[0])
    return m
for kind,vt in(('ao','Raw'),('nrm','Raw')):
    c.materials.clear(); c.materials.append(mat(kind)); sc.view_settings.view_transform=vt; sc.display_settings.display_device=sc.display_settings.display_device
    sc.render.filepath=HERE+'/tex/weave_raw_%s.png'%kind; bpy.ops.render.render(write_still=True)
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/out/weave_source.blend')
print('WEAVE wires',NW+4,'points each',n+1,'tile',T,'wire dia mm',r*2000,'mesh mm',round(p*math.sqrt(2)*1000,1))
