import bpy,sys
LIVE='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/page/'; sys.path.insert(0,LIVE+'tools'); import export
bpy.ops.wm.read_factory_settings(use_empty=True)
m=bpy.data.materials.new('mirror'); m.use_nodes=True; m['dream']='water'; m['dream_f0']=1.0; m['dream_ripple']=0.0; m['dream_lod']=0.0
me=bpy.data.meshes.new('l'); me.from_pydata([(-2400,-2400,-1.0),(2400,-2400,-1.0),(2400,2400,-1.0),(-2400,2400,-1.0)],[],[(0,1,2,3)]); me.materials.append(m); o=bpy.data.objects.new('l',me); bpy.context.scene.collection.objects.link(o)
export.pack('lake_mirror',[o],'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/standin/')
