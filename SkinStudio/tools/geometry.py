from register import *
from scipy.ndimage import map_coordinates
import struct,hashlib
out=R/'SkinStudio/assets';h=np.load(D/'gnm_head.npz')
bridge=json.loads((R/'Studio/head-map.js').read_text().split('export const BRIDGE_DATA=')[1].strip().rstrip(';'))
hm=dec(bridge['map'],'<u2').astype(int)
H=h['vertex_group_names'];G=h['vertex_groups'];HQ=h['quads'];HU=h['quad_uvs'];HP=h['template_vertex_positions']
headcls=np.full(len(HP),-1,np.int32)
for i,keys in enumerate([['skin'],['eye_interiors'],['eye_exteriors'],['upper_teeth_and_gums','lower_teeth_and_gums'],['tongue']]):
 sel=np.any([G[list(H).index(k)]>.5 for k in keys],0)
 assert not np.any(headcls[sel]>=0)
 headcls[sel]=i
assert np.all(headcls>=0) and np.all(headcls[HQ]==headcls[HQ[:,:1]])
bodycls=np.zeros(len(g),np.int32);bodycls[hm]=headcls
assert np.all(bodycls[gq]==bodycls[gq[:,:1]])
# Preserve every canonical body UV, face and position. Head official per-corner UVs compacted only if bit-identical.
def savegeom(name,pos,q,uv,fu,fc):
 raw=struct.pack('<4sIII',b'SKN1',len(pos),len(q),len(uv))+np.asarray(pos,dtype='<f4').tobytes()+np.asarray(q,dtype='<u2').tobytes()+np.asarray(uv,dtype='<f4').tobytes()+np.asarray(fu,dtype='<u4').tobytes()+np.asarray(fc,dtype='u1').tobytes()
 (out/f'{name}.bin.gz').write_bytes(gzip.compress(raw,mtime=0,compresslevel=9))
 print(name,len(pos),len(q),len(uv),np.unique(fc,return_counts=True),hashlib.sha256(raw).hexdigest(),(out/f'{name}.bin.gz').stat().st_size,flush=True)
savegeom('body',g,gq,gu,gfu,bodycls[gq[:,0]])
uv,fu=np.unique(HU.reshape(-1,2),axis=0,return_inverse=True)
assert np.array_equal(uv[fu].reshape(HU.shape),HU)
savegeom('head',HP,HQ,uv,fu.reshape(-1,4),headcls[HQ[:,0]])
# Genuine CC0 iris/sclera images remapped to actual canonical ocular UV geometry.
# GNM pupil radius .05, iris radius .185, sclera UV disk radius .461.
N=512;Y,X=np.mgrid[0:N,0:N];dx=(X+.5)/N-.5;dy=(Y+.5)/N-.5;r=np.hypot(dx,dy);ux=dx/np.maximum(r,1e-8);uy=dy/np.maximum(r,1e-8)
def sample(file,x,y):
 a=np.asarray(Image.open(D/file).convert('RGB')).astype(np.float32)
 return np.stack([map_coordinates(a[:,:,i],[np.clip(y,0,1)*(a.shape[0]-1),np.clip(x,0,1)*(a.shape[1]-1)],order=1,mode='nearest') for i in range(3)],2)
sclera=sample('sclera_color.webp',.5+dx/.462*.49,.5+dy/.462*.49)
sclera=sclera*.28+np.array([226,222,210])*.72
for eye in ['brown','green','blue']:
 ir=.166+np.clip((r-.05)/(.185-.05),0,1)*(.492-.166)
 iris=sample(f'iris_color_{eye}.webp',.5+ux*ir,.5+uy*ir)
 iris*=np.clip(1-(np.maximum(0,r-.172)/.013)*.52,.45,1)[:,:,None]
 rgb=np.where((r<.185)[:,:,None],iris,sclera)
 rgb=np.where((r<.05)[:,:,None],np.array([10,7,7]),rgb)
 # 2px feather at iris edge for texture filtering, preserving exact measured center and pupil.
 mix=np.clip((r-.182)/.006,0,1)
 rgb=np.where(((r>=.182)&(r<=.188))[:,:,None],iris*(1-mix[:,:,None])+sclera*mix[:,:,None],rgb)
 Image.fromarray(np.uint8(np.clip(rgb,0,255))).save(out/f'eye-{eye}.png',optimize=True)
# Procedural anatomical oral tile (not scan) uses actual official GNM tooth/gum vertex membership and UV interpolation.
# Same head/body oral UVs, verified geometrically later.
sel=headcls[HQ[:,0]]==3; qo=HQ[sel];uo=HU[sel]
tooth=G[list(H).index('teeth')]>.5; c=np.where(tooth[:,None],np.array([236,226,208]),np.array([157,81,80])).astype(float)
N=512; rgb=np.zeros((N,N,3),np.float32);cover=np.zeros((N,N),bool)
for q,u in zip(qo,uo):
 for t in [[0,1,2],[0,2,3]]:
  z=u[t].copy()*N;z[:,1]=N-z[:,1]
  a,b,d=z;lo=np.maximum(np.floor(z.min(0)).astype(int),0);hi=np.minimum(np.ceil(z.max(0)).astype(int)+1,N)
  if np.any(lo>=hi):continue
  x,y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5);s=x-a[0];r=y-a[1];e=b-a;f=d-a;dd=e[0]*f[1]-e[1]*f[0]
  if abs(dd)<1e-10:continue
  w1=(s*f[1]-r*f[0])/dd;w2=(e[0]*r-e[1]*s)/dd;w0=1-w1-w2;hit=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
  if hit.any():
   uv=np.column_stack([w0[hit],w1[hit],w2[hit]])
   rgb[lo[1]:hi[1],lo[0]:hi[0]][hit]=uv@c[q[t]]
   cover[lo[1]:hi[1],lo[0]:hi[0]][hit]=True
near=distance_transform_edt(~cover,return_distances=False,return_indices=True)
rgb=rgb[near[0],near[1]]
Image.fromarray(np.uint8(rgb)).save(out/'oral-color.png',optimize=True)
print('Generated oral map actual covered pixels',np.sum(cover))
# Verify all internal body/head corresponding quad UVs match via oriented cycles.
byface={tuple(np.roll(q,-np.argmin(q))):np.roll(gu[fu],-np.argmin(q),axis=0) for q,fu in zip(gq,gfu) if bodycls[q[0]]>0}
errors=[]
for q,u in zip(HQ,HU):
 if headcls[q[0]]>0:
  t=hm[q];k=np.argmin(t);bu=byface[tuple(np.roll(t,-k))];errors.append(np.max(np.abs(bu-np.roll(u,-k,axis=0))))
print('Internal corresponding max UV delta',max(errors));assert max(errors)<1e-5
