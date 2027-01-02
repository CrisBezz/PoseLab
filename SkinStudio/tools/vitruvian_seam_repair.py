"""S2.1 targeted correction of visible donor-chart discontinuities.
Inputs are exact S2.0 sampled CC0 Vitruvian PNGs, NOT replacement textures.
Smooth low-frequency scalar material fields on shared target geometry with
cotangent diffusion and retain actual donor detail in a robust fine-band residual.
Only lower cheek/jaw/neck and inspected thigh/knee regions are affected.
Normal is recomputed in target tangent frame from repaired authored height;
triangle metrics are interpolated per UV owner, chart edges one-sided.
"""
from register import *
from scipy.ndimage import gaussian_filter,median_filter,map_coordinates
import scipy.sparse as sp
import hashlib,sys
D=Path(os.environ.get('VITRUVIAN_REPAIR_DIR','/tmp/skin-s21'))
assets=R/'SkinStudio/assets'
# Exact original S2.0 published inputs. If current checkout is S2.1, supply
# original PNGs reconstructed from c49a1d34cbeb0326e391c2b5aaca0d71a7d5020c.
SOURCE_SHA={'vitruvian-body-color.png': 'f3936d76ba7a67fcf3da847d22e0741f4ea2e67284031548b488befc348c4e54', 'vitruvian-body-height.png': 'ba85cd70d8599a41b1a672cae549808ca269d4119066c448beabc93860a337c1', 'vitruvian-body-normal.png': 'b4a8a797091efd92705fead9ebfc8c79edb9932ded5de3a1c2f6ff9498f5b2fb', 'vitruvian-body-roughness.png': 'ae89b88599b223feff38044883e756470adf78bb7d8eff94c4f7fdcadf04bb13', 'vitruvian-head-color.png': '06d2bf2601b09ec429c6d79db1829f7b136852c7ffe040c8868bebce60961d5c', 'vitruvian-head-height.png': '1da20ff5ab53a10af99f97b2053c30d7b4dc52cdcc576598e7d134d3a1dcf9cc', 'vitruvian-head-normal.png': '7abdd8aec9165380fa63dbafaf826c307b35169008228c587cbf004603658b06', 'vitruvian-head-roughness.png': '64b9d813041dbce67f889b926dba5602b0ffc231bd5002433c0a9624829e758d'}
def smooth(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def readmap(variant,tag):
 name=f'vitruvian-{variant}-{tag}.png'
 import io
 p=D/'source'/name
 if not p.exists():
  p.parent.mkdir(exist_ok=True);p.write_bytes(b''.join(q.read_bytes() for q in sorted(assets.glob(name+'.*.bin'))))
 if hashlib.sha256(p.read_bytes()).hexdigest()!=SOURCE_SHA[name]:raise ValueError('Expected original S2.0 PNG; reconstruct from historical commit: '+name)
 return np.asarray(Image.open(p))
def geom(variant):
 f=gzip.decompress((assets/f'{variant}.bin.gz').read_bytes());V,Q,U=np.frombuffer(f,dtype='<u4',count=3,offset=4);i=16
 p=np.frombuffer(f,dtype='<f4',count=3*V,offset=i).reshape(-1,3).astype(float);i+=12*V
 q=np.frombuffer(f,dtype='<u2',count=Q*4,offset=i).reshape(-1,4);i+=8*Q
 uv=np.frombuffer(f,dtype='<f4',count=U*2,offset=i).reshape(-1,2).astype(float);i+=8*U
 uq=np.frombuffer(f,dtype='<u4',count=Q*4,offset=i).reshape(-1,4);i+=16*Q
 mask=np.frombuffer(f,dtype='u1',count=Q,offset=i)==0
 return p,qtri(q[mask]),uv,qtri(uq[mask])
def region(p,variant):
 x,y,z=p.T
 # exclude eyes, nose, central lips and ear bowl, blend into lateral chin and under-ear neck
 side=smooth(.016,.034,np.abs(x))
 lower=smooth(1.365,1.435,y)*(1-smooth(1.61,1.665,y))
 # medial underchin also participates; central lips untouched
 under=(1-smooth(1.50,1.528,y))*smooth(1.38,1.44,y)
 jaw=np.maximum(side*lower,under)
 ear=smooth(.074,.087,np.abs(x))*smooth(1.525,1.555,y)*(1-smooth(1.615,1.645,y))
 jaw*=1-.88*ear
 # thigh including inner seam + knee. Fade over real distances, not UV coords.
 leg=smooth(.31,.405,y)*(1-smooth(.83,.94,y)) if variant=='body' else np.zeros_like(y)
 return np.clip(jaw,0,1),np.clip(leg,0,1)
def diffuse(p,t,area,signals,sigma):
 E=[];W=[]
 for j in range(3):
  a,b,c=np.roll(t,-j,axis=1).T
  u=p[b]-p[a];v=p[c]-p[a];cot=np.clip((u*v).sum(1)/np.maximum(2*area,1e-12),0,25)*.5
  E.extend([np.stack([b,c],1),np.stack([c,b],1)]);W.extend([cot,cot])
 e=np.concatenate(E);w=np.concatenate(W);A=sp.coo_matrix((w,(e[:,0],e[:,1])),shape=(len(p),len(p))).tocsr()
 L=sp.diags(np.asarray(A.sum(1)).ravel())-A
 mass=np.zeros(len(p))
 for j in range(3):np.add.at(mass,t[:,j],area/3)
 mass=np.maximum(mass,1e-10)
 solve=factorized((sp.diags(mass)+(sigma*sigma/6)*L).tocsc())
 out=signals.copy()
 for i in range(3):out=np.stack([solve(mass*out[:,j]) for j in range(signals.shape[1])],1)
 return out
def samples(im,uv):
 x=uv[...,0]*(im.shape[1])-0.5;y=(1-uv[...,1])*im.shape[0]-.5
 if im.ndim==2:return map_coordinates(im,[y,x],order=1,mode='nearest')
 return np.stack([map_coordinates(im[:,:,c],[y,x],order=1,mode='nearest') for c in range(im.shape[2])],-1)
def raster(t,uv,n):
 xy=uv.copy()*n;xy[:,:,1]=n-xy[:,:,1]
 idx=np.full((n,n),-1,np.int32);B=np.zeros((n,n,2),np.float32)
 for i,a3 in enumerate(xy):
  a,b,c=a3;lo=np.maximum(np.floor(np.min([a,b,c],0)).astype(int),0);hi=np.minimum(np.ceil(np.max([a,b,c],0)).astype(int)+1,n)
  if np.any(lo>=hi):continue
  x,y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5);s=x-a[0];r=y-a[1];e=b-a;f=c-a;d=e[0]*f[1]-e[1]*f[0]
  if abs(d)<1e-8:continue
  b1=(s*f[1]-r*f[0])/d;b2=(e[0]*r-e[1]*s)/d;hit=(b1>=-1e-6)&(b2>=-1e-6)&(b1+b2<=1+1e-6)
  if not hit.any():continue
  idx[lo[1]:hi[1],lo[0]:hi[0]][hit]=i;B[lo[1]:hi[1],lo[0]:hi[0]][hit]=np.stack([b1[hit],b2[hit]],1)
 cover=idx>=0
 near=distance_transform_edt(~cover,return_distances=False,return_indices=True)
 return idx[near[0],near[1]],B[near[0],near[1]],cover
def interp(arr,t,idx,B,block=64):
 out=np.zeros(idx.shape+(arr.shape[1],),np.float32)
 for y in range(0,len(idx),block):
  a=t[idx[y:y+block]];b=B[y:y+block];w=np.concatenate([1-b.sum(2,keepdims=True),b],2);out[y:y+block]=(arr[a]*w[:,:,:,None]).sum(2)
 return out
def source_residual(img,small,large,limit):
 # The finite-band residual preserves actual local donor detail; robustly
 # limit sharp source-map steps and long directional strokes.
 lo=gaussian_filter(img,small);bg=gaussian_filter(img,large);return np.clip(lo-bg,-limit,limit)
def coherence(H):
 # texture-space structure tensor: highly coherent directional stripes are unreliable
 a,b=np.gradient(gaussian_filter(H,.7));xx=gaussian_filter(a*a,4);yy=gaussian_filter(b*b,4);xy=gaussian_filter(a*b,4)
 c=np.sqrt((xx-yy)**2+4*xy*xy)/np.maximum(xx+yy,1e-12)
 return 1-.92*smooth(.56,.91,c)
def main(variant):
 p,t,uv,ut=geom(variant);wp=p.copy()
 if variant=='head':
  bridge=json.loads((R/'Studio/head-map.js').read_text().split('export const BRIDGE_DATA=')[1].rstrip().rstrip(';'));wp=g[dec(bridge['map'],'<u2')]
 u=uv[ut];n=4096
 C=readmap(variant,'color').astype(np.float32)/255;Rough=readmap(variant,'roughness').astype(np.float32)/255;H=readmap(variant,'height').astype(np.float32)/65535-.5
 N=readmap(variant,'normal');area=.5*np.linalg.norm(np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]),axis=1)
 # robust face sample at actual UV barycentric locations (not padding or generated colour)
 bary=np.array([[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6],[.45,.45,.1],[.45,.1,.45],[.1,.45,.45]])
 uvsm=np.einsum('bc,tcd->tbd',bary,u)
 sig=np.column_stack([np.median(samples(C,uvsm),1),np.median(samples(Rough,uvsm),1),np.median(samples(H,uvsm),1)])
 accum=np.zeros((len(p),5));mass=np.zeros(len(p))
 for j in range(3):
  np.add.at(accum,t[:,j],sig*area[:,None]);np.add.at(mass,t[:,j],area)
 accum/=np.maximum(mass[:,None],1e-15)
 facebase=diffuse(p,t,area,accum,.018);legbase=diffuse(p,t,area,accum,.035)
 J,L=region(wp,variant);print(variant,'region vertices',int((J>.01).sum()),int((L>.01).sum()),flush=True)
 idx,B,cover=raster(t,u,n)
 M=interp(np.stack([J,L],1),t,idx,B);mask=M.max(2).clip(0,1);jw=M[:,:,0];lw=M[:,:,1]
 fld=interp(facebase,t,idx,B);fld2=interp(legbase,t,idx,B)
 mix=lw/np.maximum(jw+lw,1e-8);fld=fld*(1-mix[:,:,None])+fld2*mix[:,:,None];del fld2
 # Difference-of-Gaussians of genuine source; retain facial pore detail and
 # selectively attenuate anisotropic projection streaks on legs.
 coh=coherence(H);cCo=coherence(C.mean(2));rCo=coherence(Rough);detailWeight=(1-lw)+lw*coh
 raw_mask=mask>1e-5
 outC=np.uint8(np.round(C*255));outR=np.uint8(np.round(Rough*255))
 for c in range(3):
  resid=source_residual(C[:,:,c],.35,3.5,.025)
  # reduce large jumps on the thighs, retain finer pigment variations around cheek.
  new=fld[:,:,c]+resid*((1-lw)*(.35+.65*cCo)+lw*(.08+.92*cCo*coh))
  outC[:,:,c]=np.uint8(np.clip((C[:,:,c]*(1-mask)+new*mask)*255+.5,0,255))
 resid=source_residual(Rough,.5,3.2,.08)
 new=fld[:,:,3]+resid*detailWeight*(.18+.82*rCo)
 outR=np.uint8(np.clip((Rough*(1-mask)+new*mask)*255+.5,0,255))
 # robust high frequency height from the actual transferred authored height: no new generated texture
 resid=source_residual(H,.5,2.5,.006)
 # on poor leg projection, reject dominant directional streaks, retain genuine isotropic microstructure
 residWeight=(1-lw)*(.45+.55*coh)+lw*(.06+.94*coh)
 newH=fld[:,:,4]+resid*residWeight
 h=H*(1-mask)+newH*mask
 # Build UV-connected charts from unique source chart corner IDs.
 par=np.arange(len(uv))
 def find(a):
  while par[a]!=a:par[a]=par[par[a]];a=par[a]
  return a
 for a,b,c in ut:
  aa=find(a);bb=find(b);cc=find(c);par[bb]=aa;par[cc]=aa
 chartface=np.array([find(a) for a in ut[:,0]],np.int32);chart=chartface[idx]
 # Target tangent metric spatially interpolated on chart-specific UV owners.
 e=p[t[:,1]]-p[t[:,0]];f=p[t[:,2]]-p[t[:,0]];du=u[:,1]-u[:,0];dv=u[:,2]-u[:,0];det=du[:,0]*dv[:,1]-dv[:,0]*du[:,1]
 det=np.where(abs(det)<1e-10,np.where(det<0,-1e-10,1e-10),det)
 tu=(e*dv[:,1,None]-f*du[:,1,None])/det[:,None];tv=(-e*dv[:,0,None]+f*du[:,0,None])/det[:,None]
 lu=np.maximum(np.linalg.norm(tu,axis=1),1e-5);T=tu/lu[:,None];dot=(tv*T).sum(1);lv=np.maximum(np.linalg.norm(tv-dot[:,None]*T,axis=1),1e-5)
 vals=np.stack([lu,lv,dot],1);metric=np.zeros((len(uv),3));wm=np.zeros(len(uv))
 for j in range(3):
  np.add.at(metric,ut[:,j],vals*area[:,None]);np.add.at(wm,ut[:,j],area)
 metric/=np.maximum(wm[:,None],1e-15)
 M=interp(metric,ut,idx,B)
 # One-sided across chart boundary and regular centered derivatives otherwise.
 dx=np.zeros_like(h);dy=np.zeros_like(h)
 right=(chart[:,1:]==chart[:,:-1]);diff=np.where(right,h[:,1:]-h[:,:-1],0);dx[:,:-1]+=diff;dx[:,1:]+=diff
 cnt=np.zeros(h.shape,np.uint8);cnt[:,:-1]+=right;cnt[:,1:]+=right;dx/=np.maximum(cnt,1)
 down=chart[1:]==chart[:-1];diff=np.where(down,h[1:]-h[:-1],0);dy[:-1]+=diff;dy[1:]+=diff;cnt[:]=0;cnt[:-1]+=down;cnt[1:]+=down;dy/=np.maximum(cnt,1)
 # bound anomalous derivatives locally within patch; gain same 5mm per source unit.
 # Do not retain existing normal-map seams where height is repaired.
 outN=N.copy()
 for y in range(0,n,64):
  m=mask[y:y+64];l=M[y:y+64];x0=np.clip(dx[y:y+64],-.012,.012)*n*.005/np.maximum(l[:,:,0],1e-4);y0=(-np.clip(dy[y:y+64],-.012,.012)*n*.005-x0*l[:,:,2])/np.maximum(l[:,:,1],1e-4)
  v=np.stack([-x0,-y0,np.ones_like(x0)],2);v/=np.maximum(np.linalg.norm(v,axis=2,keepdims=True),1e-8)
  old=N[y:y+64].astype(np.float32)/127.5-1;v=v*m[:,:,None]+old*(1-m[:,:,None]);v/=np.maximum(np.linalg.norm(v,axis=2,keepdims=True),1e-8)
  new=np.uint8(np.clip((v+1)*127.5+.5,0,255));target=outN[y:y+64];target[m>1e-5]=new[m>1e-5]
 outH=np.uint16(np.clip((h+.5)*65535+.5,0,65535))
 # enforce exact unchanged bytes (pixels) outside patch rather than incidental roundtrip differences
 outC[~raw_mask]=np.uint8(np.round(C[~raw_mask]*255));outR[~raw_mask]=np.uint8(np.round(Rough[~raw_mask]*255))
 metrics={'covered':int(cover.sum()),'affected_covered':int((raw_mask&cover).sum()),'jaw_pixels':int(((jw>1e-5)&cover).sum()),'leg_pixels':int(((lw>1e-5)&cover).sum()),'affected_padded':int(raw_mask.sum()),'before_height_gradient_p95':float(np.quantile(np.abs(np.gradient(H)[0][raw_mask]),.95)),'after_height_gradient_p95':float(np.quantile(np.abs(dy[raw_mask]),.95))}
 (D/f'{variant}-metrics.json').write_text(json.dumps(metrics,indent=2))
 outdir=D/'repaired';outdir.mkdir(exist_ok=True)
 for tag,img in [('color',outC),('roughness',outR),('height',outH),('normal',outN)]:
  path=outdir/f'vitruvian-{variant}-{tag}.png';Image.fromarray(img).save(path,compress_level=5);print(path.name,path.stat().st_size,hashlib.sha256(path.read_bytes()).hexdigest(),flush=True)
 print(metrics,flush=True)
if __name__=='__main__':main(sys.argv[1])
