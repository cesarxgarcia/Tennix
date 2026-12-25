import bpy,numpy as np,os
P='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land/wall/green_color.png'; T='/Users/cgair/Claude/Portfolio/Tennix/v2/dream/build/land/tools/'
src=bpy.data.images.load(P); w,h=src.size; buf=np.empty(w*h*4,np.float32); src.pixels.foreach_get(buf); print('SRC mean',buf.mean(),src.has_data,src.is_float)
im=bpy.data.images.new('g',w,h,alpha=True); im.pixels.foreach_set(buf); im.update(); b2=np.empty(w*h*4,np.float32); im.pixels.foreach_get(b2); print('NEW mean',b2.mean())
c=im.copy(); b3=np.empty(w*h*4,np.float32); c.pixels.foreach_get(b3); print('COPY mean',b3.mean(),c.has_data,tuple(c.size)); c.file_format='WEBP'; c.filepath_raw=T+'dbg_a.webp'; c.save(filepath=T+'dbg_a.webp',quality=80); print('A',os.path.getsize(T+'dbg_a.webp'))
im.pack(); c=im.copy(); b3=np.empty(w*h*4,np.float32); c.pixels.foreach_get(b3); print('PACKED COPY mean',b3.mean()); c.file_format='WEBP'; c.save(filepath=T+'dbg_b.webp',quality=80); print('B',os.path.getsize(T+'dbg_b.webp'))
src.pack(); c=src.copy(); b3=np.empty(w*h*4,np.float32); 
try: c.pixels.foreach_get(b3); print('SRC PACKED COPY mean',b3.mean()); c.scale(256,256); c.file_format='WEBP'; c.save(filepath=T+'dbg_c.webp',quality=80); print('C',os.path.getsize(T+'dbg_c.webp'))
except Exception as e: print('C failed',e)
