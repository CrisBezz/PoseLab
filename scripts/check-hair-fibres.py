"""Independent pinned Nomad Link reader: actual browser baked fibres."""
import hashlib, importlib.util, pathlib, sys, collections
import numpy as np
reader=pathlib.Path(sys.argv[1])
assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
n=mod.NomFile(pathlib.Path(sys.argv[2]));assert len(mod.scene(n))==1
g=mod.geometry(n,0);assert g.valid() and np.isfinite(g.vertices).all() and (g.faces>=0).all()
assert g.count_vertex==48*84 and g.count_face==48*82 and g.count_uv==0
assert g.colors.shape==(g.count_vertex,4) and (g.colors[:,3]==255).all()
color=mod.composited(g)['color'];assert np.unique(color,axis=0).shape[0]>3 and (color>=0).all() and (color<=1).all()
edges=collections.Counter()
for face in g.faces:
 assert len(set(map(int,face)))==4
 for a,b in zip(face,np.roll(face,-1)):edges[int(a),int(b)]+=1
assert all(c==edges[b,a]==1 for (a,b),c in edges.items())
print('Independent native Nomad Link fibre reader PASS:',g.count_vertex,'vertices,',g.count_face,'closed oriented quads, no UVs')
