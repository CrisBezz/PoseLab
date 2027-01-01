from pathlib import Path
import os
import numpy as np, gzip,json,glob,base64
from PIL import Image,ImageDraw
from scipy.spatial import cKDTree
from scipy.interpolate import RBFInterpolator
from scipy.sparse import coo_matrix,diags,eye
from scipy.sparse.linalg import factorized
from scipy.ndimage import distance_transform_edt, gaussian_filter
R=Path(__file__).resolve().parents[2];D=Path(os.environ.get('SKINSTUDIO_INPUT_DIR','/tmp/skin-night')).resolve()
raw=json.loads(gzip.decompress(b''.join(open(x,'rb').read() for x in sorted(glob.glob(str(R/'Studio/assets/model-*.bin'))))).decode().split('window.GNM_BODY_DATA = ')[1].strip().rstrip(';'))
def dec(x,t):return np.frombuffer(base64.b64decode(x),dtype=t)
g=dec(raw['templateVertices'],'<f4').reshape(-1,3).astype(float)
T=json.load(gzip.open(R/'Studio/assets/topology.json.gz','rt'))
gq=dec(T['quads'],'<u2').reshape(-1,4);gu=dec(T['uvs'],'<f4').reshape(-1,2);gfu=dec(T['uvFaces'],'<u4').reshape(-1,4)
use=(gq<31750).all(1);gqskin=gq[use];gufskin=gfu[use];qtri=lambda q:np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]])
gt=qtri(gqskin);gtu=qtri(gufskin)
def loadobj(p):
 v=[];uv=[];q=[];fu=[]
 for l in gzip.open(p,'rt'):
  a=l.split()
  if not a:continue
  if a[0]=='v':v.append(list(map(float,a[1:4])))
  if a[0]=='vt':uv.append(list(map(float,a[1:3])))
  if a[0]=='f':
   ids=np.array([list(map(int,x.split('/')[:2])) for x in a[1:]])-1
   q.append(ids[:,0]);fu.append(ids[:,1])
 return np.array(v),np.array(uv),np.array(q),np.array(fu)
m,mu,mq,mfu=loadobj(R/'Studio/assets/own-example.obj.gz')
m/=10; ymin=m[:,1].min(); scale=(g[:,1].max()-g[:,1].min())/(m[:,1].max()-ymin)
m[:,1]-=ymin;m*=scale;m[:,1]+=g[:,1].min()
mt=qtri(mq);mtu=qtri(mfu)
def normals(v,t):
 fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
 vn=np.zeros_like(v)
 for k in range(3):np.add.at(vn,t[:,k],fn)
 return vn/np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-10)
def raster(vertices,tri,uvtri=None,texture=None,xy=(0,1),z=2,sign=1,center=(0.,1.58),span=.28,n=800):
 # exact orthographic front or side, return per-pixel 3D correspondence and triangle ID
 pos=(vertices[:,xy]-np.array(center))*n/span+ n/2
 pos[:,1]=n-pos[:,1]
 p=np.full((n,n,3),np.nan,dtype=np.float32); depth=np.full((n,n),-np.inf,dtype=np.float32)
 rgb=np.zeros((n,n,3),np.uint8);rgb[:]=[35,39,47]; ids=np.full((n,n),-1,np.int32)
 vn=normals(vertices,tri)
 for i,t in enumerate(tri):
  a,b,c=pos[t];lo=np.maximum(np.floor(np.min([a,b,c],0)).astype(int),0);hi=np.minimum(np.ceil(np.max([a,b,c],0)).astype(int)+1,n)
  if np.any(lo>=hi):continue
  x,y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5)
  s=x-a[0];r=y-a[1];e=b-a;f=c-a;d=e[0]*f[1]-e[1]*f[0]
  if abs(d)<1e-9:continue
  w1=(s*f[1]-r*f[0])/d;w2=(e[0]*r-e[1]*s)/d;w0=1-w1-w2
  Z=sign*(w0*vertices[t[0],z]+w1*vertices[t[1],z]+w2*vertices[t[2],z]);region=depth[lo[1]:hi[1],lo[0]:hi[0]]
  hit=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)&(Z>region)
  if not hit.any():continue
  region[hit]=Z[hit];bary=np.column_stack((w0[hit],w1[hit],w2[hit]))
  pix=bary@vertices[t];p[lo[1]:hi[1],lo[0]:hi[0]][hit]=pix;ids[lo[1]:hi[1],lo[0]:hi[0]][hit]=i
  shade=np.clip(bary@vn[t]@np.array([-.25,.35,.9]),0.,1.)*.4+.6
  if texture is None:col=np.tile([200,183,170],(len(bary),1))
  else:
   tex=bary@uvtri[i];col=texture[np.clip(((1-tex[:,1])*texture.shape[0]).astype(int),0,texture.shape[0]-1),np.clip((tex[:,0]*texture.shape[1]).astype(int),0,texture.shape[1]-1)]
  rgb[lo[1]:hi[1],lo[0]:hi[0]][hit]=(col*shade[:,None]).astype(np.uint8)
 return rgb,p,ids
if __name__=='__main__':
 tex=np.asarray(Image.open(D/'young_lightskinned_female_diffuse.png').convert('RGB'))
 for nm,pts,tri,uvt in [('mh',m,mt,mu[mtu]),('gnm',g,gt,None)]:
  for view,xy,axis,center in [('front',(0,1),2,(0.,1.58)),('side',(2,1),0,(.02,1.58))]:
   rgb,p,idx=raster(pts,tri,uvt,tex if nm=='mh' else None,xy,axis,center=center,span=.32,n=800)
   Image.fromarray(rgb).save(D/f'{nm}-{view}.png');np.savez_compressed(D/f'{nm}-{view}.npz',pos=p,ids=idx)
  for view,xy,axis,centre in [('bodyfront',(0,1),2,(0.,.855)),('bodyside',(2,1),0,(.01,.855)),('bodyrear',(0,1),2,(0.,.855))]:
   rgb,p,idx=raster(pts,tri,uvt,tex if nm=='mh' else None,xy,axis,sign=-1 if view=='bodyrear' else 1,center=centre,span=1.8,n=900)
   Image.fromarray(rgb).save(D/f'{nm}-{view}.png');np.savez_compressed(D/f'{nm}-{view}.npz',pos=p,ids=idx)
