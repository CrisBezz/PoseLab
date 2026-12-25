"""Independent Nomad Link read of the actual generated P5 layered fixture."""
import hashlib, importlib.util, pathlib, sys, numpy as np
reader=pathlib.Path(sys.argv[1]); fixture=pathlib.Path(sys.argv[2])
assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader)
mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
n=mod.NomFile(fixture);g=mod.geometry(n,0)
assert g.valid() and g.count_vertex==13380 and g.count_face==13378 and len(g.layers)==1
source=np.fromfile(str(fixture)+'.source',dtype='<f4').reshape(-1,3)
layer=g.layers[0];assert layer['config']['name']=='POSE' and layer['config']['factor']==1
err=np.max(np.abs(g.vertices-layer['offsets']-source))
assert err<2e-6 and g.faces_uv.shape==g.faces.shape
assert np.any(np.abs(layer['offsets'])>1)
print('Independent Nomad Link reader:',g.count_vertex,g.count_face,'source reconstruction maximum absolute error',err)
