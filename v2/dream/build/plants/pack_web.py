# pack_web.py: what the page would download. For every GLB in out/: the same file with its PNG atlas swapped for lossy WebP
# (EXT_texture_webp, which three.js reads without a decoder) in out/web/. Shared atlases are also written once as out/web/atlas_*.webp.
# Prints and saves the byte table (out/web/cost.json). Python 3.9 + PIL.
import sys, os, json, struct, glob, io; sys.path.insert(0, '/Users/cgair/Library/Python/3.9/lib/python/site-packages')
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); O = H + '/out/'; W = O + 'web/'; os.makedirs(W, exist_ok=True); Q = 82; cost = {}; atl = {}
def webp(png_bytes):
    im = Image.open(io.BytesIO(png_bytes)).convert('RGBA'); b = io.BytesIO(); im.save(b, 'WEBP', quality=Q, method=6, exact=True); return b.getvalue()
for p in sorted(glob.glob(O + '*.glb')):
    d = open(p, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; js = json.loads(d[20:20 + jl]); bin_ = d[20 + jl + 8:]; bv = js['bufferViews'][5]; png = bin_[bv['byteOffset']:bv['byteOffset'] + bv['byteLength']]
    name = js['images'][0]['name']; 
    if name not in atl: atl[name] = webp(png); open(W + name.replace('.png', '.webp'), 'wb').write(atl[name])
    wb = atl[name]; nb = bin_[:bv['byteOffset']] + wb; nb += b'\0' * ((4 - len(nb) % 4) % 4); bv['byteLength'] = len(wb); js['buffers'][0]['byteLength'] = len(nb)
    js['images'][0] = {'bufferView': 5, 'mimeType': 'image/webp', 'name': name.replace('.png', '.webp')}; js['textures'][0] = {'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': 0}}}
    js['extensionsUsed'] = ['KHR_mesh_quantization', 'EXT_texture_webp']; js['extensionsRequired'] = ['KHR_mesh_quantization', 'EXT_texture_webp']
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * ((4 - len(j) % 4) % 4); k = os.path.basename(p)
    open(W + k, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(nb)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(nb), b'BIN\0') + nb)
    st = json.load(open(p[:-4] + '.json')); cost[k[:-4]] = {'triangles': st['triangles'], 'vertices': st['vertices'], 'geometry_bytes': bv['byteOffset'], 'atlas': name.replace('.png', '.webp'), 'atlas_webp_bytes': len(wb), 'web_glb_bytes': os.path.getsize(W + k)}
tot_geo = sum(c['geometry_bytes'] for c in cost.values()); tot_atl = sum(len(v) for v in atl.values())
cost['_total'] = {'assets': len(cost), 'geometry_bytes_all': tot_geo, 'atlases': {k.replace('.png', '.webp'): len(v) for k, v in atl.items()}, 'atlas_bytes_all_once_each': tot_atl, 'download_if_every_asset_is_used_and_atlases_are_shared': tot_geo + tot_atl, 'webp_quality': Q}
json.dump(cost, open(W + 'cost.json', 'w'), indent=1); print(json.dumps(cost['_total'], indent=1))
for k, c in cost.items():
    if k[0] != '_': print('%-16s %6d tris %6d verts  geometry %7d B  %s %7d B' % (k, c['triangles'], c['vertices'], c['geometry_bytes'], c['atlas'], c['atlas_webp_bytes']))
