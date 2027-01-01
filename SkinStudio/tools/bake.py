from register import *
from scipy.ndimage import map_coordinates
import hashlib,time
v=np.load(D/'registered.npz')['positions']
h=np.load(D/'gnm_head.npz')
bridge=json.loads((R/'Studio/head-map.js').read_text().split('export const BRIDGE_DATA=')[1].rstrip().rstrip(';'));hm=dec(bridge['map'],'<u2').astype(int)
hq=h['quads'].astype(int);hu=h['quad_uvs'];headskin=h['vertex_groups'][0]>.5;ext=h['vertex_groups'][1]>.5
assert np.array_equal(np.sort(hm[headskin]),np.sort(hm[hm<31750])) and len(hm)==17821
bodyext=np.ones(len(g),bool);bodyext[hm]=ext
hsel=headskin[hq].all(1); hqskin=hq[hsel];htu=np.concatenate([hu[hsel][:,[0,1,2]],hu[hsel][:,[0,2,3]]])
# Actual oriented topology equality on head subset (preverified canonical bridge).
bodyfaces={tuple(np.roll(t,-np.argmin(t))) for t in gqskin}
assert all(tuple(np.roll(hm[t],-np.argmin(hm[t]))) in bodyfaces for t in hqskin)
# Filter the donor's intentionally red-painted interior eye pockets from externally visible skin projection.
# Both bundled source skins use the identical original UV layout.
light=np.asarray(Image.open(D/'young_lightskinned_female_diffuse.png').convert('RGB'))
sourceuv=mu[mtu];mid=sourceuv.mean(1)
colors=light[np.clip(((1-mid[:,1])*light.shape[0]).astype(int),0,light.shape[0]-1),np.clip((mid[:,0]*light.shape[1]).astype(int),0,light.shape[1]-1)].astype(float)
red=(colors[:,0]-colors[:,1]>70)&(colors[:,1]<80)&(m[mt].mean(1)[:,1]>1.5)
src= v[mt]; nsrc=np.cross(src[:,1]-src[:,0],src[:,2]-src[:,0]); area=np.linalg.norm(nsrc,axis=1)
valid=area>1e-10;nsrc/=np.maximum(area[:,None],1e-12)
extidx=np.where(valid&~red)[0];allidx=np.where(valid)[0]
print('source triangles',len(mt),'excluded red eye interiors',int(red.sum()),flush=True)
# Real closest point candidate triangle projection; projected barycentric inside candidate or nearest clamped segment.
def projector(points,norms,tree,ix):
 ds,ids=tree.query(points,k=20);ids=ix[ids];P=points[:,None,:];a,b,c=(src[ids,0],src[ids,1],src[ids,2])
 ab=b-a;ac=c-a;ap=P-a
 d00=(ab*ab).sum(2);d01=(ab*ac).sum(2);d11=(ac*ac).sum(2);d20=(ap*ab).sum(2);d21=(ap*ac).sum(2)
 den=np.maximum(d00*d11-d01*d01,1e-30);u=(d11*d20-d01*d21)/den;w=(d00*d21-d01*d20)/den
 bary=np.stack([1-u-w,u,w],2);proj=a+u[:,:,None]*ab+w[:,:,None]*ac;best=((P-proj)**2).sum(2);best[(bary<0).any(2)]=np.inf
 for k,(s,t) in enumerate([(a,b),(b,c),(c,a)]):
  e=t-s;f=np.clip(((P-s)*e).sum(2)/np.maximum((e*e).sum(2),1e-30),0,1);p=s+f[:,:,None]*e;err=((P-p)**2).sum(2);smaller=err<best;best[smaller]=err[smaller]
  bb=np.zeros_like(bary);bb[:,:,k]=1-f;bb[:,:,(k+1)%3]=f;bary[smaller]=bb[smaller]
 compatible=(norms[:,None,:]*nsrc[ids]).sum(2)
 score=np.sqrt(best)+.0025*np.maximum(0,.8-compatible) # penalty 0–4.5 mm for opposite-facing triangle
 choose=np.argmin(score,axis=1);rows=np.arange(len(points));q=ids[rows,choose];bc=bary[rows,choose]
 uv=(sourceuv[q]*bc[:,:,None]).sum(1)
 return uv,np.sqrt(best[rows,choose]),compatible[rows,choose],q
trees=[cKDTree(src[extidx].mean(1)),cKDTree(src[allidx].mean(1))]
gn=normals(g,gt)
def rasterUV(tri,uv,n):
 # Per UV triangle exact geometry in the neutral GNM body or its canonical head correspondence.
 xy=uv.copy()*n;xy[:,:,1]=n-xy[:,:,1]
 P=np.zeros((n,n,3),np.float32);N=P.copy();idx=np.full((n,n),-1,np.int32)
 hit_count=0
 for i,t in enumerate(tri):
  a,b,c=xy[i];lo=np.maximum(np.floor(np.min([a,b,c],0)).astype(int),0);hi=np.minimum(np.ceil(np.max([a,b,c],0)).astype(int)+1,n)
  if np.any(lo>=hi):continue
  x,y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5)
  s=x-a[0];r=y-a[1];e=b-a;f=c-a;d=e[0]*f[1]-e[1]*f[0]
  if abs(d)<1e-8:continue
  w1=(s*f[1]-r*f[0])/d;w2=(e[0]*r-e[1]*s)/d;w0=1-w1-w2
  hit=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
  if not hit.any():continue
  sub=idx[lo[1]:hi[1],lo[0]:hi[0]];hit_count+=int(np.sum(hit & (sub>=0)));sub[hit]=i
  bary=np.column_stack((w0[hit],w1[hit],w2[hit]))
  P[lo[1]:hi[1],lo[0]:hi[0]][hit]=bary@g[t]
  normal=bary@gn[t];normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-10);N[lo[1]:hi[1],lo[0]:hi[0]][hit]=normal
 cover=idx>=0; pix=idx[cover];d=bodyext[tri[pix]].sum(1)>=2
 print('UV raster',n,'coverage',int(cover.sum()),'overlapping raster hits',hit_count,'interior',int((~d).sum()),flush=True)
 points=P[cover];ns=N[cover]
 UV=np.empty((len(points),2),np.float32);DD=np.empty(len(points),np.float32);CC=np.empty(len(points),np.float32);Q=np.empty(len(points),np.int32)
 for exterior in [True,False]:
  indices=np.flatnonzero(d==exterior);tree=trees[0 if exterior else 1];ix=extidx if exterior else allidx
  for i in range(0,len(indices),12000):
   ids=indices[i:i+12000];uv,dist,compat,q=projector(points[ids],ns[ids],tree,ix);UV[ids]=uv;DD[ids]=dist;CC[ids]=compat;Q[ids]=q
  print('mapped',exterior,len(indices),'dist p95 mm',np.quantile(DD[indices],.95)*1000,flush=True)
 # nearest chart padding across unoccupied space. The source chart pixels are not altered, no unfilled black seams.
 near=distance_transform_edt(~cover,return_distances=False,return_indices=True)
 out=np.zeros((n,n,2),np.float32);out[cover]=UV
 out=out[near[0],near[1]]
 emask=np.zeros((n,n),bool);emask[cover]=d;emask=emask[near[0],near[1]]
 metrics={'resolution':n,'covered_texels':int(cover.sum()),'unique_gnm_skin_triangles':len(tri),'raster_overlap_hits':hit_count,'interior_texels':int((~d).sum()),'projected_distance_mean_mm':float(1000*DD.mean()),'projected_distance_p95_mm':float(1000*np.quantile(DD,.95)),'projected_distance_max_mm':float(1000*DD.max()),'normal_agreement_median':float(np.median(CC))}
 print(metrics,flush=True)
 return out,cover,emask,metrics
outdir=D/'mapped';outdir.mkdir(exist_ok=True)
# Need full-body at 2K and head at 2K, same anatomical UV source correspondence. In contrast to stacked UV layouts, only skin faces enter here.
for variant,tri,uv in [('body',gt,gu[gtu]),('head',hm[qtri(hqskin)],htu)]:
 path=D/f'sample-{variant}.npz'
 if path.exists():
  x=np.load(path);UV=x['uv'];cover=x['cover'];extpix=x['ext'];stats=json.loads(str(x['stats']))
 else:
  UV,cover,extpix,stats=rasterUV(tri,uv,2048)
  np.savez_compressed(path,uv=UV,cover=cover,ext=extpix,stats=json.dumps(stats))
 print('bake',variant,flush=True)
 for name,texture in [('light','young_lightskinned_female_diffuse.png'),('deep','middleage_darkskinned_male_diffuse.png')]:
  image=np.asarray(Image.open(D/texture).convert('RGB')).astype(np.float32)
  u=UV[:,:,0]*(image.shape[1]-1);y=(1-UV[:,:,1])*(image.shape[0]-1)
  arr=np.stack([map_coordinates(image[:,:,i],[y,u],order=1,mode='nearest') for i in range(3)],2)
  # Clean saturated donor eye-pocket pigment selected along the projected surface.
  # Evidence is from the light donor's actual original UV map (same source UVs), not a synthetic skin.
  s=np.stack([map_coordinates(light[:,:,i],[y,u],order=1,mode='nearest') for i in range(3)],2)
  bad=(s[:,:,0]-s[:,:,1]>65)&(s[:,:,1]<95)
  if bad.any():
   nearest=distance_transform_edt(bad,return_distances=False,return_indices=True);arr[bad]=arr[nearest[0][bad],nearest[1][bad]]
  # Tiny generated pore relief/roughness is explicitly approximate, not scan-derived PBR. High-pass actual pigmentation,
  # subdued amplitude, remove low frequency color shifts; no displacement.
  gray=(arr@np.array([.2126,.7152,.0722],dtype=np.float32))/255
  high=gray-gaussian_filter(gray,2.0); high=np.clip(high,-.035,.035)
  dy,dx=np.gradient(high)
  norm=np.stack([-dx*1.6,dy*1.6,np.ones_like(dx)],2);norm/=np.linalg.norm(norm,axis=2,keepdims=True)
  rough=np.clip(.58-gaussian_filter(high,1.0)*.55,.49,.67)
  # RGB roughness supports glTF metallicRoughness green channel, blue=0 metallic.
  roughRGB=np.repeat(rough[:,:,None],3,axis=2)
  for tag,a in [('color',arr),('normal',(norm+1)*127.5),('roughness',roughRGB*255)]:
   Image.fromarray(np.uint8(np.clip(a,0,255))).save(outdir/f'{name}-{variant}-{tag}.png',optimize=True)
  stats['donor_eye_pigment_cleanup_covered_texels']=int((bad&cover).sum())
  stats['donor_eye_pigment_cleanup_including_padding']=int(bad.sum())
  print(variant,name,'bad',bad.sum(),flush=True)
 (outdir/f'{variant}-metrics.json').write_text(json.dumps(stats,indent=2))
