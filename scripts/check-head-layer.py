"""Independent Nomad Link verification of native fitted neutral→expression mesh."""
import hashlib,importlib.util,pathlib,sys,numpy as np
reader=pathlib.Path(sys.argv[1]);fixture=pathlib.Path(sys.argv[2]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
n=mod.NomFile(fixture);g=mod.geometry(n,0);assert g.valid() and (g.count_vertex,g.count_face,g.count_uv)==(17821,17662,70648) and len(g.layers)==1
base=np.fromfile(str(fixture)+'.source',dtype='<f4').reshape(-1,3);target=np.fromfile(str(fixture)+'.matched',dtype='<f4').reshape(-1,3)
layer=g.layers[0];assert layer['config']['name']=='EXPRESSION' and layer['config']['factor']==1
err=np.max(np.abs(g.vertices-layer['offsets']-base));assert err<2e-7 and np.array_equal(g.vertices,target) and g.faces_uv.shape==g.faces.shape
print('Independent Nomad Link head EXPRESSION: 17,821 vertices, 17,662 quad faces, maximum neutral recovery error',err)
