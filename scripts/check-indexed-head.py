import hashlib,importlib.util,pathlib,sys,numpy as np
reader=pathlib.Path(sys.argv[1]);f=pathlib.Path(sys.argv[2]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
mesh=mod.geometry(mod.NomFile(f),0);assert mesh.valid() and (mesh.count_vertex,mesh.count_face)==(37105,37000)
assert [x['config']['name'] for x in mesh.layers]==['PHYSIQUE','BODY POSE','EXPRESSION']
def a(k):return np.fromfile(str(f)+'.'+k,dtype='<f4').reshape(-1,3)
assert np.array_equal(mesh.vertices,a('expression'));v=mesh.vertices.copy();err=0
for layer,k in zip(reversed(mesh.layers),['pose','shape','base']):
 v-=layer['offsets'];err=max(err,np.max(np.abs(v-a(k))))
assert err<2e-7
print('Independent Nomad Link: indexed artist sculpt + fitted head three native layers, exact endpoints',err)

if len(sys.argv)>3:
 f=pathlib.Path(sys.argv[3]);mesh=mod.geometry(mod.NomFile(f),0)
 assert mesh.valid() and (mesh.count_vertex,mesh.count_face)==(37105,37000)
 assert [x['config']['name'] for x in mesh.layers]==['ARTIST A 40%','ARTIST B 60%','HEAD FIT','BODY POSE','EXPRESSION']
 assert np.array_equal(mesh.vertices,a('expression'));v=mesh.vertices.copy();err=0
 for layer,k in zip(reversed(mesh.layers),['pose','shape','sculpt','mid','base']):
  v-=layer['offsets'];err=max(err,np.max(np.abs(v-a(k))))
 assert err<3e-7
 print('Independent Nomad Link: artist components + head fit + pose + expression, exact five native endpoints',err)
