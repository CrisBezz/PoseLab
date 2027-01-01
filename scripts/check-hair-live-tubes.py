"""Independent Nomad Link reader: every live object has valid native cache and variable radii."""
import hashlib,importlib.util,pathlib,sys,numpy as np
reader=pathlib.Path(sys.argv[1]);assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
n=mod.NomFile(pathlib.Path(sys.argv[2]));nodes=mod.scene(n);assert len(nodes)==len(n.json['meshes'])>0
for i,m in enumerate(n.json['meshes']):
 g=mod.geometry(n,i);assert g.valid() and (g.count_vertex,g.count_face,g.count_uv)==(92,90,117)
 assert nodes[i].source['mesh']==i and m['mesh_type']=='tube'
 c=m['config_tube'];r=np.asarray(c['radiuses']);p=np.asarray(c['curve']['points'])
 assert p.shape==(13,3) and r.shape==(13,) and (r>0).all() and r[-1]<.15*r[0]
 assert np.max(abs(np.linalg.norm(g.vertices[:78].reshape(13,6,3)-p[:,None,:],axis=-1)-r[:,None]))<2e-7
 assert (g.faces[:,:3]>=0).all() and (g.faces<92).all()
 assert (g.faces_uv[:,:3]>=0).all() and (g.faces_uv<117).all()
print('Independent Nomad Link:',len(nodes),'unique native Tube primitives, cached mesh/UV and variable radii verified')
