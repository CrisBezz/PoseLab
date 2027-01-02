"""Build a real independent CC0 donor projection fixture using existing registered
MakeHuman landmarks; no downloaded third-party or fictional MetaHuman assets."""
import gzip,struct,json,base64,numpy as np,sys,io
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2];out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
def load(k):
 a=gzip.open(root/('SkinStudio/assets/'+k+'.bin.gz'),'rb').read();_,v,q,u=struct.unpack_from('<4I',a);return np.frombuffer(a,'<f4',v*3,16).reshape(-1,3)
g=load('body');h=load('head')
m=np.frombuffer(base64.b64decode(json.loads((root/'Studio/head-map.js').read_text().split('export const BRIDGE_DATA=')[1].strip().rstrip(';'))['map']),'<u2')
p=[];u=[];q=[]
for l in gzip.open(root/'Studio/assets/own-example.obj.gz','rt'):
 a=l.split()
 if not a:continue
 if a[0]=='v':p.append(list(map(float,a[1:4])))
 if a[0]=='vt':u.append(list(map(float,a[1:3])))
 if a[0]=='f':q.append([[int(z)-1 for z in x.split('/')[:2]] for x in a[1:]])
p=np.array(p)/10;p[:,1]-=p[:,1].min();p*=(g[:,1].max()-g[:,1].min())/p[:,1].max();p[:,1]+=g[:,1].min();u=np.array(u)
P=[];U=[]
for f in q:
 for tri in (f[:3],[f[0],f[2],f[3]]):
  if min(p[v,1] for v,t in tri)<1.36:continue
  for v,t in tri:P.extend(p[v]);U.extend(u[t])
pairs=[]
wanted=['crown','forehead','inner eye corner','outer eye corner','nose tip','nose wing','mouth corner','lower lip','chin','jawline','helix top','earlobe','upper neck side','neck side','rear skull','occiput','back neck','neck front','cheek']
for a in json.loads((root/'SkinStudio/provenance.json').read_text())['registration']['landmark_pairs']:
 if a['label'].replace(' mirrored','') not in wanted or a['target'][1]<1.4:continue
 x=np.array(a['source']);t=np.array(a['target']);ix=np.argmin(np.linalg.norm(g[m]-t,axis=1))
 if any(np.linalg.norm(x-np.array(k['source']))<.003 for k in pairs):continue
 pairs.append({'source':x.tolist(),'target':h[ix].tolist()})
(out/'geometry.json').write_text(json.dumps({'p':P,'uv':U,'pairs':pairs}))
a=root/'SkinStudio/assets';src=Image.open(io.BytesIO(b''.join(f.read_bytes() for f in sorted(a.glob('makehuman-example.png.*.bin'))))).convert('RGBA')
assert src.size==(2048,2048)
(out/'source.rgba').write_bytes(src.tobytes())
print('Actual CC0 MakeHuman source triangles',len(P)//9,'landmarks',len(pairs),flush=True)
