"""Bake actual Vitruvian UDIM maps to exact original GNM skin corner UVs.
Input licensed donor mesh, registered fit and original 4K EXR maps. Never upscale S1 maps.
Height gradients in target tangent basis; height retained as separate 16-bit image.
"""
from register import *
import OpenEXR,hashlib
from scipy.ndimage import map_coordinates
D=Path(os.environ.get('VITRUVIAN_DIR','/tmp/vit'))
a=np.load(D/'vit-fit.npz');src=a['p'][a['tri']];sourceuv=a['uv'];tile=a['tile'];nsrc=np.cross(src[:,1]-src[:,0],src[:,2]-src[:,0]);area=np.linalg.norm(nsrc,axis=1);nsrc/=np.maximum(area[:,None],1e-12);ix=np.flatnonzero(area>1e-10);tree=cKDTree(src[ix].mean(1))
gn=normals(g,gt)
def projector(points,norms):
 ds,id=tree.query(points,k=6,workers=2);ids=ix[id];P=points[:,None,:];a,b,c=(src[ids,i] for i in range(3));ab=b-a;ac=c-a;ap=P-a
 d00=(ab*ab).sum(2);d01=(ab*ac).sum(2);d11=(ac*ac).sum(2);d20=(ap*ab).sum(2);d21=(ap*ac).sum(2)
 den=np.maximum(d00*d11-d01*d01,1e-30);u=(d11*d20-d01*d21)/den;w=(d00*d21-d01*d20)/den;bary=np.stack([1-u-w,u,w],2)
 p=a+u[:,:,None]*ab+w[:,:,None]*ac;best=((P-p)**2).sum(2);best[(bary<0).any(2)]=np.inf
 for k,(s,t) in enumerate([(a,b),(b,c),(c,a)]):
  e=t-s;f=np.clip(((P-s)*e).sum(2)/np.maximum((e*e).sum(2),1e-30),0,1);p=s+f[:,:,None]*e;err=((P-p)**2).sum(2);sm=err<best;best[sm]=err[sm];bb=np.zeros_like(bary);bb[:,:,k]=1-f;bb[:,:,(k+1)%3]=f;bary[sm]=bb[sm]
 comp=(norms[:,None]*nsrc[ids]).sum(2);j=np.argmin(np.sqrt(best)+.0025*np.maximum(0,.8-comp),1);r=np.arange(len(points));k=ids[r,j];uv=(sourceuv[k]*bary[r,j,:,None]).sum(1);return uv,tile[k],np.sqrt(best[r,j])
def geom(variant):
 f=gzip.decompress((R/'SkinStudio/assets'/f'{variant}.bin.gz').read_bytes());V,Q,U=np.frombuffer(f,dtype='<u4',count=3,offset=4);i=16
 p=np.frombuffer(f,dtype='<f4',count=3*V,offset=i).reshape(-1,3);i+=12*V
 q=np.frombuffer(f,dtype='<u2',count=Q*4,offset=i).reshape(-1,4);i+=8*Q
 uv=np.frombuffer(f,dtype='<f4',count=U*2,offset=i).reshape(-1,2);i+=8*U
 uq=np.frombuffer(f,dtype='<u4',count=Q*4,offset=i).reshape(-1,4);i+=16*Q
 mask=np.frombuffer(f,dtype='u1',count=Q,offset=i)==0
 return p,qtri(q[mask]),uv[qtri(uq[mask])]
def mapping(variant,n):
 p,t,uv=geom(variant); metricP=p.copy();
 if variant=='head':
  bridge=json.loads((R/'Studio/head-map.js').read_text().split('export const BRIDGE_DATA=')[1].rstrip().rstrip(';'));hm=dec(bridge['map'],'<u2').astype(int);p=g[hm]
 vn=normals(p,t);xy=uv.copy()*n;xy[:,:,1]=n-xy[:,:,1]
 idx=np.full((n,n),-1,np.int32);P=np.zeros((n,n,3),np.float32);N=P.copy()
 for i,tt in enumerate(t):
  a,b,c=xy[i];lo=np.maximum(np.floor(np.min([a,b,c],0)).astype(int),0);hi=np.minimum(np.ceil(np.max([a,b,c],0)).astype(int)+1,n)
  if np.any(lo>=hi):continue
  x,y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5);s=x-a[0];r=y-a[1];e=b-a;f=c-a;d=e[0]*f[1]-e[1]*f[0]
  if abs(d)<1e-8:continue
  w1=(s*f[1]-r*f[0])/d;w2=(e[0]*r-e[1]*s)/d;w0=1-w1-w2;hit=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
  if not hit.any():continue
  idx[lo[1]:hi[1],lo[0]:hi[0]][hit]=i;bary=np.column_stack([w0[hit],w1[hit],w2[hit]])
  P[lo[1]:hi[1],lo[0]:hi[0]][hit]=bary@p[tt];z=bary@vn[tt];z/=np.maximum(np.linalg.norm(z,axis=1,keepdims=True),1e-10);N[lo[1]:hi[1],lo[0]:hi[0]][hit]=z
 cover=idx>=0;UV=np.zeros((n,n,2),np.float32);TL=np.zeros((n,n),np.uint8);DD=[]
 for y in range(0,n,16):
  co=cover[y:y+16];pts=P[y:y+16][co];norm=N[y:y+16][co];U=[];K=[]
  for j in range(0,len(pts),10000):
   u,k,d=projector(pts[j:j+10000],norm[j:j+10000]);U.append(u);K.append(k);DD.append(d[::32])
  if len(U):UV[y:y+16][co]=np.concatenate(U);TL[y:y+16][co]=np.concatenate(K)
  if y%512==0:print(variant,'mapped',y,flush=True)
 print(variant,'covered',cover.sum(),'p95mm',np.quantile(np.concatenate(DD),.95)*1000,flush=True)
 near=distance_transform_edt(~cover,return_distances=False,return_indices=True)
 return UV[near[0],near[1]],TL[near[0],near[1]],idx[near[0],near[1]],cover,metricP,t,uv
def exr(name,k):
 f=OpenEXR.File(str(D/f'{name}.{1001+k}.exr'));a=next(iter(f.channels().values())).pixels.astype(np.float32);return a
for variant in __import__('sys').argv[1:] or ['body','head']:
 n=4096;UV,TL,idx,cover,p,t,uv=mapping(variant,n)
 color=np.zeros((n,n,3),np.uint8);H=np.zeros((n,n),np.float32);rough=np.zeros((n,n),np.uint8)
 for k in range(4):
  m=TL==k;u=np.clip(UV[m,0]-k,0,1)*4095;v=(1-np.clip(UV[m,1],0,1))*4095
  for tag,name in [('color','Light_Skin_Color'),('height','Skin_Height'),('rough','Skin_Roughness')]:
   img=exr(name,k)
   if tag=='color':
    s=np.stack([map_coordinates(img[:,:,j],[v,u],order=1,mode='nearest') for j in range(3)],1);s=np.where(s<=.0031308,12.92*s,1.055*np.maximum(s,0)**(1/2.4)-.055);color[m]=np.uint8(np.clip(s*255+.5,0,255))
   else:
    s=map_coordinates(img,[v,u],order=1,mode='nearest')
    if tag=='height':H[m]=s
    else:rough[m]=np.uint8(np.clip(s*255+.5,0,255))
 # Derive target tangent-space normal from height field with geometry-aware anisotropic metric.
 # source height is artist authored; effective gain of 5 mm per source unit is preview calibration, not measured physical scale.
 e=p[t[:,1]]-p[t[:,0]];f=p[t[:,2]]-p[t[:,0]];du=uv[:,1]-uv[:,0];dv=uv[:,2]-uv[:,0];det=du[:,0]*dv[:,1]-dv[:,0]*du[:,1];det=np.where(abs(det)<1e-10,np.where(det<0,-1e-10,1e-10),det)
 tu=(e*dv[:,1,None]-f*du[:,1,None])/det[:,None];tv=(-e*dv[:,0,None]+f*du[:,0,None])/det[:,None]
 lu=np.maximum(np.linalg.norm(tu,axis=1),1e-5);T=tu/lu[:,None];dot=(tv*T).sum(1);lv=np.maximum(np.linalg.norm(tv-dot[:,None]*T,axis=1),1e-5)
 dy,dx=np.gradient(H);# chart limits: ignore extremely large discontinuities across projected texture seams
 dx=np.clip(dx,-.06,.06);dy=np.clip(dy,-.06,.06)
 normal=np.empty((n,n,3),np.uint8)
 for y in range(0,n,64):
  j=idx[y:y+64];a=dx[y:y+64]*n*.005/lu[j];b=(-dy[y:y+64]*n*.005-a*dot[j])/lv[j];z=np.stack([-a,-b,np.ones_like(a)],2);z/=np.linalg.norm(z,axis=2,keepdims=True);normal[y:y+64]=np.uint8(np.clip((z+1)*127.5+.5,0,255))
 out=R/'SkinStudio/assets'
 for tag,im in [('color',Image.fromarray(color)),('normal',Image.fromarray(normal)),('roughness',Image.fromarray(np.repeat(rough[:,:,None],3,axis=2))),('height',Image.fromarray(np.uint16(np.clip((H+.5)*65535,0,65535))))]:
  path=out/f'vitruvian-{variant}-{tag}.png';im.save(path,compress_level=5);print(path.name,path.stat().st_size,hashlib.sha256(path.read_bytes()).hexdigest(),flush=True)
