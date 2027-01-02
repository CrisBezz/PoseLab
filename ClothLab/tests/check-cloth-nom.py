"""Independent pinned Nomad Link read, using fixtures from test-cloth.mjs."""
import hashlib, importlib.util, pathlib, sys, numpy as np
reader=pathlib.Path(sys.argv[1]);folder=pathlib.Path(sys.argv[2])
assert hashlib.sha256(reader.read_bytes()).hexdigest()=='f881909a20becbf5e87574c3e61e229acdb926aaf4a3b04508ccf2bf598979aa'
spec=importlib.util.spec_from_file_location('nom_file',reader);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
for name in ('tshirt','skirt','vest','tshirt-finish','skirt-finish','vest-finish','tshirt-grab','tshirt-fitted','tshirt-fitted-finish','tshirt-fitted-grab',*(p.stem for p in sorted(folder.glob('posed-*.nom')))):
    n=mod.NomFile(folder/(name+'.nom'));g=mod.geometry(n,0)
    p=np.fromfile(folder/(name+'.positions.f32'),dtype='<f4').reshape(-1,3)
    f=np.fromfile(folder/(name+'.faces.u32'),dtype='<u4').reshape(-1,3)
    u=np.fromfile(folder/(name+'.uvs.f32'),dtype='<f4').reshape(-1,2)
    assert g.valid() and (g.count_vertex,g.count_face,g.count_uv)==(len(p),len(f),len(u))
    assert np.array_equal(g.vertices,p)
    assert np.array_equal(g.faces[:,:3],f) and np.all(g.faces[:,3]==-1)
    uvfaces=folder/(name+'.uvfaces.u32')
    if uvfaces.exists():
        f=np.fromfile(uvfaces,dtype='<u4').reshape(-1,3)
    assert np.array_equal(g.faces_uv[:,:3],f) and np.all(g.faces_uv[:,3]==-1)
    assert np.max(np.abs(g.uvs[:,0]-u[:,0]))<1e-7 and np.max(np.abs((1-g.uvs[:,1])-u[:,1]))<1e-7
    if name.endswith('-finish'):
        im=mod.material(n,0)['textures']['color']['index']
        assert mod.blob(n,mod.entry(n,'images',im))==(folder/(name+'.png')).read_bytes()
    print('Independent Nomad Link',name,len(p),'true vertices',len(f),'native triangles and exact UV corners.')
