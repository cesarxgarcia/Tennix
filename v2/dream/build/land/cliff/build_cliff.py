# The rock cliff on the land side and its spur toward the lake (Blender). Shape from dream/layout/layout.json (ids cliff, cliff_spur),
# relief and maps from gen_cliff.py. Built in court coordinates: origin = court centre, the face looks toward +x (the court).
# Output: cliff.blend, cliff.glb (cliff_main, cliff_spur, anchor empties), anchors.json, stills.
import bpy,sys,math,os,json; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); from common import *
from mathutils import noise
A=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []; O=os.path.dirname(os.path.abspath(__file__))+'/'; sc=reset()
LAY=json.load(open(O+'../../layout/layout.json')); E={e['id']:e for e in LAY['elements']}
Hh=np.load(O+'height.npy'); NY,NX=Hh.shape; SX,SY=28.03,15.0
def hs(u,v,rad=9): # mean relief around a point of the map (what a 25 cm mesh can carry)
    i=int(u%1*NX); j=int(np.clip(v,0,.999)*NY); return float(Hh[max(0,j-rad):j+rad+1,max(0,i-rad):i+rad+1].mean())
def poly(foot): # page (x,z) -> Blender (x,-z); arc length
    P=np.array([(x,-z) for x,z in foot],float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; return P,d
def face(name,foot,top_h,base,lean,ds,nrow,L0,seed):
    """One strip: the cliff, then (past L0 metres) the spur, where the map is drawn twice as large and the relief twice as deep."""
    P,d=poly(foot); L=d[-1]; ns=int(round(L/ds)); V=[];UV=[];info=[]; u=0.; sprev=0.
    for i in range(ns+1):
        s=L*i/ns; w=float(np.clip((s-L0)/6.,0,1)); w=w*w*(3-2*w); u+=(s-sprev)/(SX*(1+w)); sprev=s; vs=SY*(1+w)
        k=min(len(d)-2,int(np.searchsorted(d,s,side='right')-1)); f=(s-d[k])/(d[k+1]-d[k]); p=P[k]+(P[k+1]-P[k])*f
        e=1.5; pa=np.array([np.interp(s-e,d,P[:,0]),np.interp(s-e,d,P[:,1])]); pb=np.array([np.interp(s+e,d,P[:,0]),np.interp(s+e,d,P[:,1])]); T=pb-pa; T=T/np.hypot(*T) # tangent, eased round the corners
        n=np.array([T[1],-T[0]]); n=n if n[0]>0 else -n; top=np.interp(s,d,top_h)+.5*noise.noise(Vector((s*.35,seed,0)))+.25*noise.noise(Vector((s*1.3,seed,3))); b0=np.interp(s,d,base); hgt=top-b0; ln=np.interp(s,d,lean); a=math.atan2(ln,max(hgt,3.)); endf=min(1,s/1.5,(L-s)/3.)
        for j in range(nrow+1):
            t=j/nrow; yy=t*hgt; v=yy/vs; h=float(np.clip(hs(u,v,11),-1.1,.8))*(1+.9*w)*min(1,.35+t*3)*min(1,.5+(1-t)*5)*(.25+.75*endf); back=ln*t**1.3
            q=p-n*back+n*math.cos(a)*h; V.append((q[0],q[1],b0+yy+math.sin(a)*h)); UV.append((u,v))
        info.append((s,p,n,top,b0,a,u,vs,ln))
        for r,(bk,up) in enumerate(((.45,.22),(1.1,.34),(2.2,.40),(3.8,.42))): # the lip rounds over onto the land above
            q=p-n*(ln+bk); V.append((q[0],q[1],top+up+.12*noise.noise(Vector((s*.8,r,seed))))); UV.append((u,min(.999,(hgt+bk)/vs)))
    R=nrow+5; Q=[(i*R+j,(i+1)*R+j,(i+1)*R+j+1,i*R+j+1) for i in range(ns) for j in range(R-1)]
    return np.array(V),np.array(Q),np.array(UV),info,L
m=M('cliff_rock'); tc=m.n('ShaderNodeTexCoord').outputs['UV']
def tex(f,cs): t=m.n('ShaderNodeTexImage'); t.image=bpy.data.images.load(O+f); t.image.colorspace_settings.name=cs; m.l(tc,t.inputs[0]); return t
c=tex('cliff_color.webp','sRGB'); nm=tex('cliff_normal.webp','Non-Color'); orm=tex('cliff_orm.webp','Non-Color'); m.l(c.outputs[0],m.b.inputs['Base Color'])
nn=m.n('ShaderNodeNormalMap'); m.l(nm.outputs[0],nn.inputs['Color']); m.l(nn.outputs[0],m.b.inputs['Normal']); sp=m.n('ShaderNodeSeparateColor'); m.l(orm.outputs[0],sp.inputs[0]); m.l(sp.outputs[1],m.b.inputs['Roughness']); m.b.inputs['Specular IOR Level'].default_value=.35
C=E['cliff']; S=E['cliff_spur']; nC=len(C['foot'])
foot=C['foot']+S['foot'][1:]; top_h=C['top_h']+S['top_h'][1:]; base=[0]*nC+S['base'][1:]; lean=[C['lean']]*nC+[S['lean']]*(len(S['foot'])-1); L0=poly(C['foot'])[1][-1]
V,Q,UV,info,L=face('cliff',foot,top_h,base,lean,.3,38,L0,1); main=mesh_np('cliff',V,Q,m.m,uv=UV); main['main_length_m']=float(L0); main['front']='+x in Blender and on the page (toward the court)'
# ---- anchors for the plants specialist: ledges on the face, the foot, the lip
led=json.load(open(O+'ledges.json'))['ledges']; anchors=[]; emp=[]
def anchor(kind,i,pos,nrm,extra=None):
    e=bpy.data.objects.new('anchor_%s_%02d'%(kind,i),None); e.empty_display_size=.3; e.location=pos; e.rotation_euler=Vector(nrm).to_track_quat('Y','Z').to_euler(); e['kind']=kind; sc.collection.objects.link(e); emp.append(e)
    anchors.append(dict(id=e.name,kind=kind,page=[round(pos[0],3),round(pos[2],3),round(-pos[1],3)],out=[round(nrm[0],3),round(nrm[2],3),round(-nrm[1],3)],**(extra or {})))
for i,(s,y,dp) in enumerate(led):
    k=min(len(info)-1,int(round(s/L*(len(info)-1)))); s0,p,n,top,b0,a,u,vs,ln=info[k]
    if y>top-1. or s>L0: continue
    t=y/top; h=float(np.clip(hs(s/SX,y/SY,4),-1.1,.8)); q=p-n*ln*t**1.3+n*math.cos(a)*(h+.05); anchor('ledge',i,(q[0],q[1],y+math.sin(a)*h),(n[0]*math.cos(a),n[1]*math.cos(a),math.sin(a)),dict(shelf_m=dp))
for i,k in enumerate(range(4,len(info),10)):
    s0,p,n,top,b0,a,u,vs,ln=info[k]
    if s0<L0: anchor('foot',i,(p[0]+n[0]*.25,p[1]+n[1]*.25,0.),(n[0],n[1],0)); q=p-n*(ln+.3); anchor('lip',i,(q[0],q[1],top+.2),(n[0],n[1],.3),dict(hang_m=round(float(top)*.4,2)))
    else: q=p-n*(ln+1.2); anchor('spur_top',i,(q[0],q[1],top+.4),(0,0,1),dict(note='pines'))
json.dump(dict(about='Plant anchors on the cliff. page = page metres (x, y up, z); out = the way the rock faces there.',anchors=anchors),open(O+'anchors.json','w'),indent=1)
print('cliff tris',tris(main),'anchors',len(anchors),'main length',round(L0,2),'whole length',round(L,2))
bpy.ops.wm.save_as_mainfile(filepath=O+'cliff.blend'); export_glb(O+'cliff.glb',[main]+emp,'WEBP',72)
# ---- stills
if 'stills' in A:
    g=M('ground'); g.b.inputs['Base Color'].default_value=(.10,.13,.05,1); g.b.inputs['Roughness'].default_value=.95; bpy.ops.mesh.primitive_plane_add(size=400,location=(0,0,-.01)); bpy.context.object.data.materials.append(g.m)
    bpy.ops.mesh.primitive_plane_add(size=4000,location=(0,0,-18)); w=M('w'); w.b.inputs['Base Color'].default_value=(.02,.05,.06,1); w.b.inputs['Roughness'].default_value=.1; bpy.context.object.data.materials.append(w.m)
    so=light(sc,30,60); cycles(sc,32,960,540)
    def view(name,pos,look,lens=35): co=camera(sc,pos,look,lens); shot(sc,O+'../stills/cliff_%s.png'%name); bpy.data.objects.remove(co)
    view('1_from_court',(4,0,1.7),(-15,3,5.5),28); view('2_along',(-6,-14,1.7),(-15,14,6),35); view('3_close',(-9.5,8,1.7),(-14.5,9.5,3.2),50); view('4_above',(10,10,46),(-16,10,0),35)
    so.rotation_euler=sun_dir().to_track_quat('Z','Y').to_euler(); view('5_page_sun_from_court',(4,0,1.7),(-15,3,5.5),28); view('6_page_sun_spur',(-2,10,1.7),(-22,45,2),35)
