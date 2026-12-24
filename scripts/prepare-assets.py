"""Prepare canonical GNM Body v4 assets. Never generate substitute geometry."""
import base64, gzip, hashlib, json, pathlib, sys
import numpy as np
root=pathlib.Path(__file__).resolve().parents[1]
archive=pathlib.Path(sys.argv[1])
assert hashlib.sha256(archive.read_bytes()).hexdigest()=='262c7a3ff1a3b28926b3b251324a58c465eace7a8d1950c9da28f41db3556353'
d=np.load(archive)
assert d['version'].item()=='4.0' and d['variant'].item()=='body'
a=d['quads']; uv=d['quad_uvs']
assert a.shape==(37000,4) and a.min()==0 and a.max()==37104
u, inverse=np.unique(uv.reshape(-1,2),axis=0,return_inverse=True)
def enc(a):return base64.b64encode(a.tobytes()).decode()
data={'quads':enc(a.astype('<u2')),'uvs':enc(u.astype('<f4')),'uvFaces':enc(inverse.astype('<u4'))}
out=root/'Studio/assets/topology.json.gz';out.parent.mkdir(parents=True,exist_ok=True)
out.write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),mtime=0))
print('Canonical topology:',len(a),'quads;',len(u),'UVs')
