"""Prepare exact neutral donor and GNM orthographic surface landmark previews."""
from register import *
D=Path(os.environ.get('VITRUVIAN_DIR','/tmp/vit'))
a=np.load(D/'donor.npz');p=a['p'];t=a['t'];uv=a['uv'][a['inds']];tile=np.floor(uv.mean(1)).astype(int)[:,0];keep=(tile>=0)&(tile<4);p-=np.array([0,p[:,1].min(),0]);p*= (g[:,1].max()-g[:,1].min())/p[:,1].max();p[:,1]+=g[:,1].min()
np.savez(D/'normalized.npz',p=p,t=t[keep],uv=uv[keep],tile=tile[keep])
for n,v,tri in [('vit',p,t[keep]),('gnm',g,gt)]:
 for s,xy,z,c,span in [('body',(0,1),2,(0,.85),1.9),('side',(2,1),0,(0,.85),1.9),('head',(0,1),2,(0,1.58),.35),('headside',(2,1),0,(0,1.58),.35)]:
  rgb,P,ids=raster(v,tri,xy=xy,z=z,center=c,span=span,n=600);Image.fromarray(rgb).save(D/f'{n}-{s}.png');np.save(D/f'{n}-{s}.npy',P)
