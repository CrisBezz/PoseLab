"""Independent public Nomad Link reader + exact browser colour/mask proof."""
import hashlib,importlib.util,pathlib,sys,io,json,struct
import numpy as np
from PIL import Image
reader=pathlib.Path(sys.argv[1]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
s=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(s);s.loader.exec_module(mod)
nom=mod.NomFile(pathlib.Path(sys.argv[2]));assert len(mod.scene(nom))==2
for i in range(2):
 g=mod.geometry(nom,i);assert g.valid() and g.count_vertex==5 and g.count_uv==5 and g.count_face==2
 assert np.array_equal(g.faces,[[0,1,2,3],[3,2,4,-1]]) and np.array_equal(g.faces,g.faces_uv)
 assert np.allclose(g.uvs,[[.1,.95],[.9,.95],[.95,.4],[.05,.4],[.45,.05]],atol=1e-7)
mat=mod.material(nom,mod.geometry(nom,0).material)
assert mat['two_sided']==1 and abs(mat['roughness']-.41592013823749996)<1e-9
imgs=[]
for channel in ('color','opacity'):
 img=mod.entry(nom,'images',mat['textures'][channel]['index']);imgs.append(np.asarray(Image.open(io.BytesIO(mod.blob(nom,img)))))
colour,mask=imgs;assert colour.shape==mask.shape==(8,16,4)
expected=np.tile(np.r_[np.zeros(8),np.full(8,255)],(8,1))
assert np.array_equal(colour[:,:,3],expected) and np.array_equal(mask,np.repeat(expected[:,:,None],4,axis=2))
def sRGB(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
def linear(v):return v*12.92 if v<=.0031308 else 1.055*v**(1/2.4)-.055
exp=np.empty((8,16,4),dtype=np.uint8)
for y in range(8):
 for x in range(16):
  rgba=[220,70+3*y,34+4*x,expected[y,x]]
  exp[y,x]=[round(255*linear(sRGB(rgba[k]/255)*sRGB([1,.5,.9][k]))) for k in range(3)]+[rgba[3]]
assert np.array_equal(colour,exp)
if len(sys.argv)>3:
 glb=pathlib.Path(sys.argv[3]).read_bytes();jl=struct.unpack_from('<I',glb,12)[0];j=json.loads(glb[20:20+jl]);bin_=glb[28+jl:];img=j['bufferViews'][j['images'][0]['bufferView']]
 rgba=np.asarray(Image.open(io.BytesIO(bin_[img['byteOffset']:img['byteOffset']+img['byteLength']])))
 assert np.array_equal(rgba[:,:,3],expected)
 for y in range(8):
  for x in range(16):assert tuple(rgba[y,x])==(220,70+3*y,34+4*x,expected[y,x])
 assert j['materials'][0]['alphaCutoff']==.5

print('PASS pinned independent Nomad Link: two editable mixed quad/tri layers, UVs exact, 16×8 textured tint and native opacity map.')
