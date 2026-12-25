# round 2 check: which way every face of the near land looks, and the baked light on it (run on near/near.blend)
import bpy, numpy as np
for o in sorted(bpy.data.objects,key=lambda o:o.name):
    if o.type!='MESH': continue
    me=o.data; n=len(me.polygons); nz=np.zeros(n*3); me.polygons.foreach_get('normal',nz); nz=nz.reshape(-1,3); ar=np.zeros(n); me.polygons.foreach_get('area',ar)
    up=float((ar*(nz[:,2]>0.3)).sum()/ar.sum()); dn=float((ar*(nz[:,2]<-0.3)).sum()/ar.sum()); s=''
    if 'Col' in me.attributes:
        a=me.attributes['Col']; c=np.zeros(len(a.data)*4,np.float32); a.data.foreach_get('color',c); c=c.reshape(-1,4)[:,:3]; s='light min %.2f mean %.2f max %.2f'%(c.min(),c.mean(),c.max())
    print('%-16s faces %5d  area up %.2f  down %.2f  side %.2f  %s'%(o.name,n,up,dn,1-up-dn,s))
