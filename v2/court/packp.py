import numpy as np,json,gzip,struct,os
O='/Users/cgair/Claude/Portfolio/Tennix/v2/court/'; d=np.load('p3/props.npz'); parts={}; blob=b''; S=2.7; rg=np.random.default_rng(2); LT=rg.random((64,64,64))
def nz(p): # smooth noise in space
    p=p%64; i=np.floor(p).astype(int); f=p-i; f=f*f*(3-2*f); o=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1): o=o+LT[(i[:,0]+a)%64,(i[:,1]+b)%64,(i[:,2]+c)%64]*np.abs(1-a-f[:,0])*np.abs(1-b-f[:,1])*np.abs(1-c-f[:,2])
    return o
def put(a):
    global blob
    while len(blob)%4: blob+=b'\0'
    o=len(blob); blob+=a.tobytes(); return [o,a.size]
pg=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1)
for k in sorted({q.rsplit('|',1)[0] for q in d.files}):
    t,m=k.split('|'); p=pg(d[k+'|p']); n=pg(d[k+'|n']); ao=d[k+'|ao']; ti=d[k+'|t']; sd=d[k+'|s']; c=np.repeat((.34+.66*np.clip(ao*1.25,0,1)**.8)[:,None],3,1)
    if m=='wood': g=.80+.36*nz(p*np.array([9,9,2.2])+sd[:,None]*9); c*=(ti*g)[:,None]; grey=np.clip(nz(p*np.array([5,5,1.3])+31)*1.5-.45,0,.6)[:,None]; c=c*(1-grey)+c.mean(1)[:,None]*np.array([.94,1.12,1.42])*grey # the sun has greyed it in places
    elif m in('frame','alu','rubber','shell'): dust=np.clip(1-p[:,1]/.30,0,1)[:,None]*.25+np.clip(nz(p*6)*1.4-.7,0,.3)[:,None]; c=c*(1-dust*.5)*(.9+.2*nz(p*14))[:,None]
    else: c*=(.88+.24*nz(p*11))[:,None]
    uv=np.stack([p[:,2]*.62+sd*5,(p[:,0]+p[:,1])*2.6+sd*3],1) if m=='wood' else np.stack([p[:,2],p[:,0]+p[:,1]],1); u=np.round((uv%1 if False else uv)/10*32767).astype(np.int16)
    parts.setdefault(t,[]).append(dict(m=m,p=put(np.round(p/S*32767).astype(np.int16)),n=put(np.round(n*127).astype(np.int8)),c=put(np.round(np.clip(c/1.5,0,1)*255).astype(np.uint8)),u=put(u),i=put(d[k+'|i'].astype(np.uint16))))
h=json.dumps(dict(S=S,parts=parts),separators=(',',':')).encode(); h+=b' '*(-len(h)%4); raw=struct.pack('<I',len(h))+h+blob; open(O+'props.bin','wb').write(gzip.compress(raw,9)); print(len(raw)//1024,'->',os.path.getsize(O+'props.bin')//1024,'KB')
