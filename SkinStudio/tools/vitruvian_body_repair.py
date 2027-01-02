"""Repair conspicuous low-frequency donor UV seam colour steps around thighs.
Keep actual sampled high-frequency skin detail; use donor-derived smooth
anatomical mean only for low-frequency colour, taper at edges. No fake pores.
"""
from register import *
from scipy.ndimage import gaussian_filter
D=Path(os.environ.get('VITRUVIAN_DIR','/tmp/vit'));im=np.asarray(Image.open(D/'full/vitruvian-body-color.png').convert('RGB'))
n=im.shape[0]; P=np.zeros((n,n,3),np.float32);mask=np.zeros((n,n),bool)
xy=gu[gtu]*n;xy[:,:,1]=n-xy[:,:,1]
for i,t in enumerate(gt):
 a,b,c=xy[i];lo=np.maximum(np.floor(np.min([a,b,c],0)).astype(int),0);hi=np.minimum(np.ceil(np.max([a,b,c],0)).astype(int)+1,n)
 if np.any(lo>=hi):continue
 x,y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5);s=x-a[0];r=y-a[1];e=b-a;f=c-a;d=e[0]*f[1]-e[1]*f[0]
 if abs(d)<1e-8:continue
 q=(s*f[1]-r*f[0])/d;w=(e[0]*r-e[1]*s)/d;b0=1-q-w;hit=(b0>=-1e-6)&(q>=-1e-6)&(w>=-1e-6)
 if not hit.any():continue
 xyz=np.column_stack([b0[hit],q[hit],w[hit]])@g[t];P[lo[1]:hi[1],lo[0]:hi[0]][hit]=xyz;mask[lo[1]:hi[1],lo[0]:hi[0]][hit]=1
# neutral thigh starts below crotch ~0.76m, continue toward knee ~0.46m
y=P[:,:,1];x=P[:,:,0];z=P[:,:,2];th=mask&(y>.42)&(y<.86)&(np.abs(x)>.035)
# region colour samples averaged over exact target surface height, not UV distance, using source colors.
edges=np.linspace(.42,.86,45);centers=.5*(edges[:-1]+edges[1:]);arr=np.empty((44,3))
for i in range(44):
 sel=th&(y>=edges[i])&(y<edges[i+1]);arr[i]=np.median(im[sel],axis=0) if sel.any() else arr[max(0,i-1)]
arr=gaussian_filter(arr,(3,0))
# smooth blend towards coherent donor skin color; preserve some subtle coarse tone and genuine pore detail.
w=np.clip((y-.43)/.07,0,1)*np.clip((.86-y)/.08,0,1)*th;w=w*w*(3-2*w)
near=distance_transform_edt(~mask,return_distances=False,return_indices=True);w=w[near[0],near[1]];Y=y[near[0],near[1]]
out=im.copy()
for c in range(3):
 f=im[:,:,c].astype(np.float32);low=gaussian_filter(f,2.0);detail=np.clip(f-low,-4.,4.);target=np.interp(Y,centers,arr[:,c]).astype(np.float32);new=.12*low+.88*target+detail
 out[:,:,c]=np.uint8(np.clip(f*(1-w)+new*w+.5,0,255))
Image.fromarray(out).save(D/'full/vitruvian-body-color-repair.png',compress_level=5)
print('Repaired body colour',int((w>0).sum()),'texels; raw donor preserved outside padded thigh region',flush=True)
