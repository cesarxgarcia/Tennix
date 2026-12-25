import bpy
print('VER',bpy.app.version_string)
o=bpy.types.Object.bl_rna.properties
print('instance_type',[e.identifier for e in o['instance_type'].enum_items], 'use_instance_faces_scale' in o, 'instance_faces_scale' in o, 'show_instancer_for_render' in o)
c=bpy.types.Camera.bl_rna.properties
print('cam',[k for k in c.keys() if 'pano' in k or 'lat' in k or 'long' in k], [e.identifier for e in c['type'].enum_items])
print('ccam',[k for k in bpy.types.CyclesCameraSettings.bl_rna.properties.keys()] if hasattr(bpy.types,'CyclesCameraSettings') else None)
import addon_utils
print('gltf', [m.__name__ for m in addon_utils.modules() if 'gltf' in m.__name__])
try:
    p=bpy.ops.export_scene.gltf.get_rna_type().properties
    print('fmt',[e.identifier for e in p['export_image_format'].enum_items]); print([k for k in p.keys() if 'webp' in k or 'draco' in k or 'quality' in k or 'tangent' in k or 'apply' in k or 'yup' in k or 'selected' in k or 'extras' in k or 'attributes' in k])
except Exception as e: print('gltf err',e)
print('engines',[e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items])
print('bake',[e.identifier for e in bpy.types.CyclesRenderSettings.bl_rna.properties['bake_type'].enum_items])
print('views',[e.identifier for e in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items])
print('passes',[k for k in bpy.types.ViewLayer.bl_rna.properties.keys() if k.startswith('use_pass')][:30])
print('mods',[e.identifier for e in bpy.types.Modifier.bl_rna.properties['type'].enum_items])
print('sky',[e.identifier for e in bpy.types.ShaderNodeTexSky.bl_rna.properties['sky_type'].enum_items])
print('imgfmt',[e.identifier for e in bpy.types.ImageFormatSettings.bl_rna.properties['file_format'].enum_items])
