# where each near tree stands: x, z, size, turn, kind (0 the old spreading one, 1 the slender broadleaf, 2 cypress), tint
import json,random,math
r=random.Random(21); P=[p for p in json.load(open('src/near.json')) if p[1]<17]; out=[]; back=0
for i,(x,z,s,q) in enumerate(P):
    k=0 if i in(0,3) else 1 if i in(1,4) else r.choice([0,1,1,0]); out.append([x,z,round(s*(1.0 if k==0 else .98),3),round(r.uniform(0,6.28),2),k,round(r.uniform(.88,1.12),2)])
for x,z,s in((-13.6,-24.5,1.15),(-11.4,-25.6,1.32),(-9.6,-24.3,1.02),(12.9,-27.2,1.28),(14.7,-25.4,1.08),(-13.4,-2.2,1.12),(14.2,1.6,1.2),(27,-31,1.4),(-26,-29,1.35)): out.append([x,z,s,round(r.uniform(0,6.28),2),2,round(r.uniform(.92,1.1),2)])
json.dump(out,open('src/plant.json','w')); print(len(out),[sum(o[4]==k for o in out) for k in range(3)])
