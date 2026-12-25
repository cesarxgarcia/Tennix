import bpy
print('VER',bpy.app.version_string)
sc=bpy.context.scene
print('ENG',[e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items])
print('BAKE target',[e.identifier for e in bpy.types.BakeSettings.bl_rna.properties['target'].enum_items])
print('MAT',[p for p in bpy.types.Material.bl_rna.properties.keys() if 'render' in p or 'blend' in p or 'alpha' in p or 'shadow' in p or 'backface' in p])
import addon_utils; print('gltf',[m.__name__ for m in addon_utils.modules() if 'gltf' in m.__name__])
try:
    op=bpy.ops.export_scene.gltf.get_rna_type(); print('GLTF',[p for p in op.properties.keys() if any(k in p for k in('color','image','jpeg','apply','yup','select','normal','tangent','format','draco','extras','material','attribute'))])
    for n in('export_vertex_color','export_image_format','export_format','export_materials'):
        if n in op.properties: print(n,[e.identifier for e in op.properties[n].enum_items], op.properties[n].default)
    ip=bpy.ops.import_scene.gltf.get_rna_type(); print('IMP',list(ip.properties.keys()))
except Exception as e: print('ERR',e)
print('cycles dev',bpy.context.preferences.addons['cycles'].preferences.get_device_types(bpy.context) if 'cycles' in bpy.context.preferences.addons else None)
print('view',[e.identifier for e in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items])
print('sky',[e.identifier for e in bpy.types.ShaderNodeTexSky.bl_rna.properties['sky_type'].enum_items])
