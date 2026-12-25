# Where does an equirectangular camera put a known direction? Three lit balls at known bearings.
import bpy,sys,math,os; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from common import *
sc=reset(); cycles(sc,4,400,100); sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.view_settings.exposure=0
def ball(az,el,c):
    a,e=math.radians(az),math.radians(el); bpy.ops.mesh.primitive_uv_sphere_add(radius=6,location=(100*math.sin(a)*math.cos(e),100*math.cos(a)*math.cos(e),100*math.sin(e))); m=bpy.data.materials.new('m'); m.use_nodes=True; t=m.node_tree; em=t.nodes.new('ShaderNodeEmission'); em.inputs[0].default_value=c; t.links.new(em.outputs[0],next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL').inputs[0]); bpy.context.object.data.materials.append(m)
ball(30,2,(1,0,0,1)); ball(60,10,(0,1,0,1)); ball(80,5,(0,0,1,1))
cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co; cd.type='PANO'; cd.panorama_type='EQUIRECTANGULAR'
a0,a1=28.,83.; mid=(a0+a1)/2; co.rotation_euler=(math.radians(90),0,-math.radians(mid)); cd.longitude_min=math.radians(-(a1-a0)/2); cd.longitude_max=math.radians((a1-a0)/2); cd.latitude_min=math.radians(-2.2); cd.latitude_max=math.radians(15.4)
sc.render.filepath=os.path.dirname(os.path.abspath(__file__))+'/calib.png'; bpy.ops.render.render(write_still=True)
