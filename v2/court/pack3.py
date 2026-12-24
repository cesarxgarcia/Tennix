import numpy as np,json,gzip,struct,os
O='/Users/cgair/Claude/Portfolio/Tennix/v2/court/'; KD=['island_tree_01','tree_small_02','cypress']; head={'kinds':[],'trees':json.load(open('src/plant.json'))}; blob=b''
pg=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1)
def put(a):
    global blob
    while len(blob)%4: blob+=b'\0'
    o=len(blob); blob+=a.tobytes(); return [o,a.size]
for k in KD:
    d=np.load(f't3/{k}.npz'); c=pg(d['cen']); X,Y,Z=pg(d['X']),pg(d['Y']),pg(d['Z']); wv=pg(d['wv']); S=float(max(np.abs(c).max(),np.abs(wv).max()))*1.001
    R=np.stack([X,Y,Z],2); q=np.empty((len(c),4)); K=np.empty((len(c),4,4)) # matrix -> quaternion, the steady way
    m=R; K[:,0]=np.stack([m[:,0,0]-m[:,1,1]-m[:,2,2],m[:,1,0]+m[:,0,1],m[:,2,0]+m[:,0,2],m[:,2,1]-m[:,1,2]],1); K[:,1]=np.stack([m[:,1,0]+m[:,0,1],m[:,1,1]-m[:,0,0]-m[:,2,2],m[:,2,1]+m[:,1,2],m[:,0,2]-m[:,2,0]],1); K[:,2]=np.stack([m[:,2,0]+m[:,0,2],m[:,2,1]+m[:,1,2],m[:,2,2]-m[:,0,0]-m[:,1,1],m[:,1,0]-m[:,0,1]],1); K[:,3]=np.stack([m[:,2,1]-m[:,1,2],m[:,0,2]-m[:,2,0],m[:,1,0]-m[:,0,1],m[:,0,0]+m[:,1,1]+m[:,2,2]],1)
    w,v=np.linalg.eigh(K/3); q=v[:,:,3]; print(k,'det',np.linalg.det(R).min().round(3),np.linalg.det(R).max().round(3))
    sz=np.stack([d['L'],d['W']],1); Lm=float(sz.max())
    i16=lambda a:np.round(a/S*32767).astype(np.int16)
    head['kinds'].append(dict(S=S,Lm=Lm,n=len(c),h=float(max(c[:,1].max(),wv[:,1].max())),r=float(np.hypot(c[:,0],c[:,2]).max()),pos=put(i16(c)),rot=put(np.round(q*127).astype(np.int8)),size=put(np.round(sz/Lm*255).astype(np.uint8)),front=put(d['front']),back=put(d['back']),wv=put(i16(wv)),wc=put(d['wc']),wi=put(d['wt'].astype(np.uint16).ravel())))
h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); raw=struct.pack('<I',len(h))+h+blob; open(O+'trees.bin','wb').write(gzip.compress(raw,9)); print(len(raw)//1024,'KB ->',os.path.getsize(O+'trees.bin')//1024,'KB')
