# TEST ONLY (not for the page): a plain lawn slab where the land agent's lower shelf will be, so the furniture has ground under it in my own page shots.
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/..')
from lib import *
YS=float(sys.argv[sys.argv.index('--')+1]); reset(); m=Mod('test_shelf','','')
V=[Vector((x,-z,y)) for y in(YS,YS-4) for x,z in((13.0,-13.0),(23.0,-13.0),(23.0,1.0),(13.0,1.0))]; m.add((V,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]),lin('#5f7a35')*.8,'hard_matte',fix=False,wear=0)
V=[Vector((x,-z,y)) for y in(YS+.12,YS-4) for x,z in((23.0,-13.0),(23.4,-13.0),(23.4,1.0),(23.0,1.0))]; m.add((V,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]),lin('#b9b2a2'),'hard_matte',fix=False,wear=0)
m.build(None,ground=False); sys.path.insert(0,HERE+'/../page/tools'); import export as live; live.pack('test_shelf',[m.obj],OUT+'r2/test/',origin=None,quiet=True)
