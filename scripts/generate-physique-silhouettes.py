"""Generate tiny real-mesh front silhouettes for the gallery from the pinned
GNM base and staged P4 supplement, not from arbitrary drawn icons."""
import base64,gzip,json,pathlib
import numpy as np
from PIL import Image,ImageDraw
root=pathlib.Path(__file__).resolve().parents[1]
a=json.loads(gzip.decompress(b''.join(p.read_bytes() for p in sorted((root/'Studio/assets').glob('model-*.bin')))).decode().split('window.GNM_BODY_DATA = ')[1].strip().rstrip(';'))
ex=json.loads(gzip.decompress((root/'Studio/assets/physique-v1.json.gz').read_bytes()))
def dec(x,t):return np.frombuffer(base64.b64decode(x),t)
def unpack(z):
 ids=dec(z['indices'],'<u2');q=dec(z['deltas'],'<i2').reshape(-1,3);p=0;out=np.zeros((len(z['counts']),37105,3),np.float32)
 for i,(n,s) in enumerate(zip(z['counts'],z['scales'])):out[i,ids[p:p+n]]=q[p:p+n]*s;p+=n
 return out
basis=np.concatenate([unpack(a['identityBasis']),unpack(ex['identityBasis'])])
v=dec(a['templateVertices'],'<f4').reshape(-1,3);tri=dec(a['visibleTriangles'],'<u2').reshape(-1,3)
lines=['<svg xmlns="http://www.w3.org/2000/svg">']
for preset in ex['presets']:
 vertices=v+np.tensordot(np.asarray(preset['identity'],np.float32),basis,axes=1)
 # Shared projection and scale preserve relative heights and widths.
 xy=np.stack([48+vertices[:,0]*52,104-vertices[:,1]*58],axis=1)
 mask=Image.new('1',(96,108),0);draw=ImageDraw.Draw(mask)
 for t in tri:draw.polygon([tuple(x) for x in xy[t]],fill=1)
 r=np.asarray(mask,np.uint8);path=[]
 for y,line in enumerate(r):
  change=np.diff(np.r_[0,line.astype(int),0]);starts=np.where(change==1)[0];ends=np.where(change==-1)[0]
  for x,x1 in zip(starts,ends):path.append(f'M{x} {y}h{x1-x}v1h-{x1-x}z')
 lines.append(f'<symbol id="{preset["key"]}" viewBox="0 0 96 108"><path fill="#c4c0b7" d="{"".join(path)}"/></symbol>')
lines.append('</svg>')
(root/'Studio/assets/physique-silhouettes.svg').write_text('\n'.join(lines)+'\n')
