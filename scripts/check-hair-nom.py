"""Independent stephomi/nomad-link pinned reader and Pillow pixel decoder proof."""
import hashlib,importlib.util,pathlib,sys,io,numpy as np
from PIL import Image
reader=pathlib.Path(sys.argv[1]);f=pathlib.Path(sys.argv[2])
assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
def path(suffix): return pathlib.Path(str(f)+suffix)
colour=path('.colour.png').read_bytes();opacity=path('.opacity.png').read_bytes()
rgba=np.asarray(Image.open(io.BytesIO(colour)));mask=np.asarray(Image.open(io.BytesIO(opacity)));assert rgba.shape==mask.shape==(512,1024,4)
expected=np.where(rgba[:,:,3]/255>=.47,255,0).astype(np.uint8)
assert np.array_equal(mask,np.repeat(expected[:,:,None],4,axis=2))
assert 10000<np.count_nonzero(expected)<expected.size-10000
hn=np.fromfile(path('.hair-neutral.f32'),dtype='<f4').reshape(-1,3)
hp=np.fromfile(path('.hair-pose.f32'),dtype='<f4').reshape(-1,3)
single=mod.NomFile(f);g0=mod.geometry(single,0);assert g0.valid() and np.array_equal(g0.vertices,hn)
def check(suffix,base_suffix,base_counts,base_layers):
 n=mod.NomFile(path(suffix));idx=len(base_counts);assert len(mod.scene(n))==idx+1
 for i,count in enumerate(base_counts):
  old=mod.NomFile(path(base_suffix));g=mod.geometry(n,i);before=mod.geometry(old,i);assert g.valid() and (g.count_vertex,g.count_face)==count
  for k in ['vertices','faces','uvs','faces_uv','faces_group']:assert np.array_equal(getattr(g,k),getattr(before,k))
  assert [x['config']['name'] for x in g.layers]==base_layers[i]
  for l,b in zip(g.layers,before.layers):assert np.array_equal(l['offsets'],b['offsets'])
  assert mod.material(n,g.material)==mod.material(old,before.material)
 hair=mod.geometry(n,idx);assert hair.valid() and np.array_equal(hair.vertices,hp if idx else hn)
 assert np.array_equal(hair.faces,g0.faces) and np.array_equal(hair.uvs,g0.uvs) and np.array_equal(hair.faces_uv,g0.faces_uv)
 assert np.array_equal(hair.faces_group,g0.faces_group)
 assert [x['config']['name'] for x in hair.layers]==(['HAIR POSE'] if idx else [])
 if idx:assert np.max(np.abs(hair.vertices-hair.layers[0]['offsets']-hn))<2e-7
 material=mod.material(n,hair.material)
 assert (material['material_type'],material['use_color_opacity'],material['two_sided'],material['roughness'])==('blending',0,1,.55)
 for channel,bytes_ in [('color',colour),('opacity',opacity)]:
  tex=material['textures'][channel];assert tex['projection']=='uv'
  image=mod.entry(n,'images',tex['index']);assert image['type']=='image/png' and mod.blob(n,image)==bytes_
 print('Independent reader:',suffix or 'standalone',len(mod.scene(n)),'objects;',hair.count_vertex,'hair vertices',hair.count_face,'editable quads, exact RGBA + binary opacity, preserved layer endpoints')
check('',None,[],[])
check('.canonical','.base-canonical',[(37105,37000)],[['POSE']])
check('.separate','.base-separate',[(19394,19338),(17821,17662)],[['BODY POSE'],['BODY POSE','EXPRESSION']])
