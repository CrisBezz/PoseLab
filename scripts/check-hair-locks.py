"""Independent pinned Nomad Link reader: verify actual browser lock file."""
import importlib.util,hashlib,pathlib,sys,collections,numpy as np
reader=pathlib.Path(sys.argv[1]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
n=mod.NomFile(pathlib.Path(sys.argv[2]));assert len(mod.scene(n))==1
g=mod.geometry(n,0);assert g.valid() and np.isfinite(g.vertices).all() and (g.faces>=0).all()
edge=collections.Counter();oriented=collections.Counter()
for face in g.faces:
 assert len(set(int(x) for x in face))==4
 for a,b in zip(face,np.roll(face,-1)):
  edge[tuple(sorted((int(a),int(b))))]+=1;oriented[int(a),int(b)]+=1
assert set(edge.values())=={2} and all(oriented[a,b]==oriented[b,a]==1 for a,b in edge)
assert g.count_uv>g.count_vertex and (g.faces_uv>=0).all()
print('Independent native Nomad Link lock reader PASS:',g.count_vertex,'vertices,',g.count_face,'closed oriented quads,',g.count_uv,'UVs')
