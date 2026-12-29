"""Pinned upstream Nomad Link reader verifies actual independent textured objects."""
import hashlib,importlib.util,pathlib,sys,io
import numpy as np
from PIL import Image
reader=pathlib.Path(sys.argv[1]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
s=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(s);s.loader.exec_module(mod)
file=pathlib.Path(sys.argv[2]);n=mod.NomFile(file);atlas=np.asarray(Image.open(str(file)+'.atlas.png'))
scene=mod.scene(n);assert len(scene)==4,scene
for i,name in enumerate(['Fringe','Sides','Crown','Back']):
 g=mod.geometry(n,i);assert g.valid() and g.count_vertex==g.count_uv and g.count_face>0
 mat=mod.material(n,g.material);expected=.2 if name=='Crown' else .9 if name=='Back' else .73
 assert mat['roughness']==expected and mat['two_sided']==1
 pixels=[]
 for chan in ['color','opacity']:
  img=mod.entry(n,'images',mat['textures'][chan]['index']);pixels.append(np.asarray(Image.open(io.BytesIO(mod.blob(n,img)))))
 colour,mask=pixels;assert np.array_equal(colour[:,:,3],atlas[:,:,3])
 cutoff=.47 if name=='Crown' else .63 if name=='Back' else .35
 expected=np.where(atlas[:,:,3]>=255*cutoff,255,0).astype(np.uint8)
 assert np.array_equal(mask,np.repeat(expected[:,:,None],4,axis=2))
 if name=='Crown':
  assert np.array_equal(colour[:,:,0],atlas[:,:,0]) and colour[:,:,1].mean()<atlas[:,:,1].mean()/4
  for actual,v in [(g.uvs[:,0].min(),301.5/1024),(g.uvs[:,0].max(),422.5/1024),(g.uvs[:,1].min(),52.5/512),(g.uvs[:,1].max(),400.5/512)]:assert abs(actual-v)<1e-6,(actual,v)
 elif name=='Back':assert np.array_equal(colour[:,:,2],atlas[:,:,2]) and colour[:,:,0].mean()<atlas[:,:,0].mean()/4
 else:assert np.array_equal(colour,atlas)
print('PASS independent Nomad Link decoded 4 separate editable textured layers, native UV rectangle, distinct tint, roughness and exact cutout PNG bytes')
