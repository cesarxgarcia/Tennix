import bpy
sc = bpy.context.scene
print('ENG', [e.identifier for e in type(sc.render).bl_rna.properties['engine'].enum_items])
sh = sc.display.shading
print('SHADING', [p.identifier for p in sh.bl_rna.properties])
print('LIGHT', [e.identifier for e in sh.bl_rna.properties['light'].enum_items], 'COLOR', [e.identifier for e in sh.bl_rna.properties['color_type'].enum_items])
print('DISPLAY', [p.identifier for p in sc.display.bl_rna.properties])
print('VT', [e.identifier for e in sc.view_settings.bl_rna.properties['view_transform'].enum_items])
