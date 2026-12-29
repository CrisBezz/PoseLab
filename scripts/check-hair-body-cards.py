"""Independent pinned Nomad Link reader verifies H43 actual mobile files."""
import hashlib,importlib.util,pathlib,sys,io
import numpy as np
from PIL import Image
reader=pathlib.Path(sys.argv[1]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
s=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(s);s.loader.exec_module(mod)
folder=pathlib.Path(sys.argv[2]);read=lambda fn:mod.NomFile(folder/fn)
original,base,neutral,posed,solo,offline=[read(fn) for fn in ['standalone.nom','unstyled.nom','neutral.nom','posed.nom','posed-hair-only.nom','offline-posed.nom']]
assert all(len(mod.scene(n))==nmesh for n,nmesh in [(original,4),(base,2),(neutral,5),(posed,5),(solo,4),(offline,5)])
atlas=np.asarray(Image.open(folder/'atlas.png').convert('RGBA'))
same_data=lambda a,b,k:np.array_equal(getattr(a,k),getattr(b,k))
old,now=mod.geometry(base,0),mod.geometry(neutral,0)
for k in ['vertices','faces','uvs','faces_uv','faces_group']:assert same_data(old,now,k),k
assert mod.material(base,old.material)==mod.material(neutral,now.material)
assert [x['config']['name'] for x in now.layers]==[x['config']['name'] for x in old.layers]
for a,b in zip(old.layers,now.layers):assert np.array_equal(a['offsets'],b['offsets'])
count=0;max_endpoint=0
for i,name in enumerate(['Fringe','Sides','Crown','Back']):
 objects=[(n,mod.geometry(n,index)) for n,index in [(original,i),(neutral,i+1),(posed,i+1),(solo,i),(offline,i+1)]]
 assert all(g.valid() and g.count_vertex==g.count_uv and g.count_face for n,g in objects),name
 og,ng,pg,sg,fg=[g for n,g in objects];count+=pg.count_face
 for _,g in objects[1:]:
  for k in ['faces','uvs','faces_uv','faces_group']:assert same_data(og,g,k),(name,k)
 assert np.max(np.abs(og.vertices-ng.vertices))<3e-7
 assert np.max(np.abs(pg.vertices-ng.vertices))>.02
 assert np.array_equal(pg.vertices,sg.vertices) and np.array_equal(pg.vertices,fg.vertices)
 assert [x['config']['name'] for x in pg.layers]==['HAIR POSE'] and not sg.layers
 endpoint=np.max(np.abs(pg.vertices-pg.layers[0]['offsets']-ng.vertices));max_endpoint=max(endpoint,max_endpoint);assert endpoint<3e-6
 assert len(fg.layers)==len(pg.layers) and np.array_equal(fg.layers[0]['offsets'],pg.layers[0]['offsets'])
 materials=[mod.material(n,g.material) for n,g in objects]
 expected=.2 if name=='Crown' else .9 if name=='Back' else .73
 assert all(mat['roughness']==expected and mat['two_sided']==1 and mat['material_type']=='blending' for mat in materials)
 def png(n,mat,chan):return mod.blob(n,mod.entry(n,'images',mat['textures'][chan]['index']))
 for chan in ['color','opacity']:
  v=png(original,materials[0],chan);assert all(png(n,mat,chan)==v for ((n,g),mat) in zip(objects[1:],materials[1:]))
  assert all(mat['textures'][chan]['projection']=='uv' for mat in materials)
  pixels=np.asarray(Image.open(io.BytesIO(v)).convert('RGBA'))
  if chan=='color':
   assert np.array_equal(pixels[:,:,3],atlas[:,:,3])
   if name=='Crown':assert np.array_equal(pixels[:,:,0],atlas[:,:,0]) and pixels[:,:,1].mean()<atlas[:,:,1].mean()/4
   elif name=='Back':assert np.array_equal(pixels[:,:,2],atlas[:,:,2]) and pixels[:,:,0].mean()<atlas[:,:,0].mean()/4
   else:assert np.array_equal(pixels,atlas)
  else:
   cutoff=.47 if name=='Crown' else .63 if name=='Back' else .35
   expected_mask=np.where(atlas[:,:,3]>=255*cutoff,255,0).astype(np.uint8);assert np.array_equal(pixels,np.repeat(expected_mask[:,:,None],4,axis=2))
 if name=='Crown':assert np.allclose([pg.uvs[:,0].min(),pg.uvs[:,0].max(),pg.uvs[:,1].min(),pg.uvs[:,1].max()],[301.5/1024,422.5/1024,52.5/512,400.5/512],rtol=0,atol=1e-7)
assert (folder/'posed.nom').read_bytes()==(folder/'offline-posed.nom').read_bytes()
print('PASS independent reader: four true textured layer objects,',count,'editable quads, unchanged body, exact native RGBA/cutoff/UVs and HAIR POSE max endpoint',max_endpoint,'m; byte-identical offline')
