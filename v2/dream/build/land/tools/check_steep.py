import bpy, numpy as np
for nm in ('g_meadow','g_hillside','g_bank'):
    me=bpy.data.objects[nm].data; n=len(me.polygons); nz=np.zeros(n*3); me.polygons.foreach_get('normal',nz); nz=nz.reshape(-1,3); ce=np.zeros(n*3); me.polygons.foreach_get('center',ce); ce=ce.reshape(-1,3); ar=np.zeros(n); me.polygons.foreach_get('area',ar)
    k=np.flatnonzero(nz[:,2]<.45); print(nm,'steep faces',len(k),'of',n)
    for i in k[:14]: print('   page x %.1f y %.1f z %.1f  normal_up %.2f area %.1f'%(ce[i,0],ce[i,2],-ce[i,1],nz[i,2],ar[i]))
