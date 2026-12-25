# Far layers, step 5 (Blender): the shells the page draws. Four pieces (near ridge in two, mid ridge, far massif), one picture,
# unlit, air baked in, drawn without fog. Origin = court centre; front = +y here (the page's -z).
import bpy,sys,math,os; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from common import *
FAR=os.path.dirname(os.path.abspath(__file__))+'/'; sc=reset(); S=np.load(FAR+'shells.npz')
im=bpy.data.images.load(FAR+'far_atlas.png'); m=M('far_picture'); t=m.n('ShaderNodeTexImage'); t.image=im; tr=m.n('ShaderNodeBsdfTransparent'); mx=m.n('ShaderNodeMixShader')
m.l(t.outputs['Alpha'],mx.inputs[0]); m.l(tr.outputs[0],mx.inputs[1]); em=m.n('ShaderNodeEmission'); m.l(t.outputs['Color'],em.inputs[0]); lp=m.n('ShaderNodeLightPath'); m2=m.n('ShaderNodeMixShader'); m.l(lp.outputs['Is Camera Ray'],m2.inputs[0]); m.l(em.outputs[0],m2.inputs[1]); m.l(em.outputs[0],m2.inputs[2]); m.l(m2.outputs[0],mx.inputs[2])
m.l(mx.outputs[0],m.o.inputs[0]); m.m.surface_render_method='BLENDED' # transparent/emission mix with the camera-ray switch: the pattern the glTF exporter reads as unlit
objs=[]; tot=0
for k,(name,a0,a1) in enumerate(STRIPS):
    o=mesh_np('far_%d_%s'%(k,name),S['P%d'%k],S['Q%d'%k],m.m,uv=S['U%d'%k]); o['layer']=name; o['az']=[a0,a1]; objs.append(o); n=tris(o); tot+=n; print('shell',o.name,'tris',n)
bpy.ops.wm.save_as_mainfile(filepath=FAR+'far.blend'); export_glb(FAR+'far.glb',objs,'WEBP',80,normals=False); print('far total tris',tot)
