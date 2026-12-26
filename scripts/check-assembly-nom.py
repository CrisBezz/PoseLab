"""Independent Nomad Link proof of two unequal topology objects and layer endpoints."""
import hashlib,importlib.util,pathlib,sys,numpy as np
reader=pathlib.Path(sys.argv[1]);f=pathlib.Path(sys.argv[2]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
n=mod.NomFile(f);b=mod.geometry(n,0);h=mod.geometry(n,1)
assert b.valid() and h.valid() and (b.count_vertex,b.count_face)==(19394,19338) and (h.count_vertex,h.count_face)==(17821,17662)
assert [x['config']['name'] for x in b.layers]==['BODY POSE']
assert [x['config']['name'] for x in h.layers]==['BODY POSE','EXPRESSION']
assert all(x['config']['factor']==1 for x in b.layers+h.layers)
def a(name):return np.fromfile(str(f)+'.'+name,dtype='<f4').reshape(-1,3)
assert np.array_equal(a('body.posed'),b.vertices) and np.array_equal(a('head.expression'),h.vertices)
err=max(np.max(np.abs(b.vertices-b.layers[0]['offsets']-a('body.base'))),np.max(np.abs(h.vertices-h.layers[1]['offsets']-a('head.pose'))),np.max(np.abs(h.vertices-h.layers[1]['offsets']-h.layers[0]['offsets']-a('head.base'))))
assert err<2e-7
print('Independent Nomad Link: separate body 19,394 + head 17,821 vertices, BODY POSE and EXPRESSION exact endpoint recovery',err)

u=mod.geometry(mod.NomFile(pathlib.Path(str(f)+'.unified')),0)
assert u.valid() and (u.count_vertex,u.count_face)==(37105,37000)
assert [x['config']['name'] for x in u.layers]==['BODY POSE','EXPRESSION']
assert np.array_equal(a('unified.expression'),u.vertices)
err=max(np.max(np.abs(u.vertices-u.layers[1]['offsets']-a('unified.pose'))),np.max(np.abs(u.vertices-u.layers[1]['offsets']-u.layers[0]['offsets']-a('unified.base'))))
assert err<2e-7
print('Independent Nomad Link: unified native GNM, exact layer endpoint recovery',err)

three=mod.geometry(mod.NomFile(pathlib.Path(str(f)+'.three')),0)
assert three.valid() and (three.count_vertex,three.count_face)==(37105,37000)
assert [x['config']['name'] for x in three.layers]==['PHYSIQUE','BODY POSE','EXPRESSION']
assert np.array_equal(a('three.expression'),three.vertices)
x=three.vertices.copy();err=0
for l,k in zip(reversed(three.layers),['three.pose','three.shape','three.base']):
 x-=l['offsets'];err=max(err,np.max(np.abs(x-a(k))))
assert err<2e-7
print('Independent Nomad Link: all three native GNM sculpt layers, exact endpoints',err)
