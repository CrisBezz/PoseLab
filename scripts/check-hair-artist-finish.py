"""Independent pinned Nomad Link check of scratch-groom round trip."""
import hashlib,importlib.util,pathlib,sys
import numpy as np
reader=pathlib.Path(sys.argv[1]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
folder=pathlib.Path(sys.argv[2]);read=lambda fn:mod.NomFile(folder/fn)
solo,neutral,posed=[read(x) for x in ['standalone.nom','neutral.nom','posed.nom']]
assert list(map(lambda n:len(mod.scene(n)),[solo,neutral,posed]))==[1,2,2]
a,b,c=[mod.geometry(n,i) for n,i in [(solo,0),(neutral,1),(posed,1)]]
assert all(g.valid() and g.count_vertex==g.count_uv and g.count_face for g in (a,b,c))
for k in ['faces','uvs','faces_uv','faces_group']:assert np.array_equal(getattr(a,k),getattr(b,k)) and np.array_equal(getattr(b,k),getattr(c,k)),k
assert np.max(np.abs(a.vertices-b.vertices))<3e-7
assert np.max(np.abs(c.vertices-b.vertices))>.015
assert [x['config']['name'] for x in c.layers]==['HAIR POSE']
endpoint=np.max(np.abs(c.vertices-c.layers[0]['offsets']-b.vertices));assert endpoint<3e-6
for channel in ['color','opacity']:
 def png(n,g):
  m=mod.material(n,g.material);assert m['two_sided']==1 and m['material_type']=='blending'
  return mod.blob(n,mod.entry(n,'images',m['textures'][channel]['index']))
 assert png(solo,a)==png(neutral,b)==png(posed,c)
assert (folder/'posed.nom').read_bytes()==(folder/'posed-reopened.nom').read_bytes()
print('PASS independent Nomad Link reader: scratch groom',c.count_face,'quads,',c.count_vertex,'vertices, exact UV/RGBA/cutout; HAIR POSE endpoint maximum',endpoint,'m; exact native reopen')
