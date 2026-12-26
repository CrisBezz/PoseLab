import hashlib,importlib.util,pathlib,sys,numpy as np
reader=pathlib.Path(sys.argv[1]);p=pathlib.Path(sys.argv[2]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
n=m.geometry(m.NomFile(p),0);assert n.valid() and (n.count_vertex,n.count_face)==(37105,37000)
assert [l['config']['name'] for l in n.layers]==['ARTIST A 30%','ARTIST B 45%','BODY POSE']
def load(k):return np.fromfile(str(p)+'.'+k,dtype='<f4').reshape(-1,3)
assert np.array_equal(n.vertices,load('pose'));a,b,pose=(l['offsets'] for l in n.layers)
err=max(np.max(np.abs(n.vertices-pose-load('final'))),np.max(np.abs(n.vertices-pose-b-load('a'))),np.max(np.abs(n.vertices-pose-b-a-load('base'))));assert err<2e-7
print('Independent Nomad Link artist A/B and BODY POSE endpoints max error',err)
