"""Use the pinned independent Nomad Link reader on the packed GNM fixture."""
import hashlib,importlib.util,pathlib,sys,numpy as np
reader=pathlib.Path(sys.argv[1]);fixture=pathlib.Path(sys.argv[2])
assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
n=mod.NomFile(fixture);g=mod.geometry(n,0)
assert g.valid() and (g.count_vertex,g.count_face,g.count_uv)==(37105,37000,38984)
assert g.uvs.shape==(38984,2) and g.faces_uv.shape==(37000,4)
assert np.all((g.uvs>=0)&(g.uvs<=1)) and np.all((g.faces_uv>=0)&(g.faces_uv<38984))
assert g.vertices.shape==(37105,3)
print('Independent Nomad Link: GNM atlas 38,984 UV coordinates, 37,000 indexed UV quads.')
