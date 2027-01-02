"""Read exported Skin Studio NOM via independent, pinned Nomad Link reader."""
import hashlib,importlib.util,io,pathlib,sys
import numpy as np
from PIL import Image
reader,folder=map(pathlib.Path,sys.argv[1:3])
assets=pathlib.Path(__file__).resolve().parents[1]/'SkinStudio'/'assets'
assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
for variant,counts in [('body',(37105,37000)),('head',(17821,17662))]:
 for skin in ['light','deep','vitruvian']:
  n=mod.NomFile(folder/(variant+'-'+skin+'.nom'));assert n.version==7
  assert len(n.json['meshes'])==len(n.json['materials'])==len(n.json['scene'])==5
  g=[mod.geometry(n,i) for i in range(5)]
  assert all(x.valid() for x in g)
  assert (sum(x.count_vertex for x in g),sum(x.count_face for x in g))==counts
  for x in g:
   assert np.isfinite(x.vertices).all() and np.isfinite(x.uvs).all()
   assert x.faces.min()>=0 and x.faces.max()<x.count_vertex and x.faces_uv.min()>=0 and x.faces_uv.max()<x.count_uv
  assert [s['name'] for s in n.json['scene']]==['Skin','Eyes','Corneas','Teeth and gums','Tongue']
  matches=[skin+'-'+variant+'-'+k+'.png' for k in ('color','normal','roughness')]+['eye-green.png','oral-color.png']
  assert len(n.json['images'])==len(matches)
  for i,(entry,name) in enumerate(zip(n.json['images'],matches)):
   raw=mod.blob(n,entry);expected=(assets/name).read_bytes() if (assets/name).is_file() else b''.join(p.read_bytes() for p in sorted(assets.glob(name+'.*.bin')));assert raw==expected
   im=Image.open(io.BytesIO(raw));assert im.size==(((4096,4096) if skin=='vitruvian' else (2048,2048)) if i<3 else (512,512))
   if i==2:
    rgb=np.asarray(im.convert('RGB'));assert np.array_equal(rgb[:,:,0],rgb[:,:,1]) and np.array_equal(rgb[:,:,1],rgb[:,:,2])
  mats=n.json['materials'];assert [mats[0]['textures'][k]['index'] for k in ('color','normal','roughness')]==[0,1,2]
  assert mats[1]['textures']['color']['index']==3 and mats[3]['textures']['color']['index']==4
  print('Independent NOM reader',variant,skin,counts,'exact embedded PNG maps and region material slots')
