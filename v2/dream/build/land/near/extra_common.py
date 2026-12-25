# shared by the still modes: a stand-in for the page's court (a clay rectangle), so the land is seen in its place. Not an asset.
clay=M('standin_clay'); clay.b.inputs['Base Color'].default_value=(.42,.15,.07,1); clay.b.inputs['Roughness'].default_value=.95
court=mesh_np('standin_court',[B(-FX,-FZ,0),B(FX,-FZ,0),B(FX,FZ,0),B(-FX,FZ,0)],[(0,1,2,3)],clay.m,False)
def pcam(pos,look,lens=35): return camera(sc,B(pos[0],pos[2],pos[1]),B(look[0],look[2],look[1]),lens)
STILLS=LAND+'/stills/'
