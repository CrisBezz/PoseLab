"""Offline anatomical registration, only actual licensed Vitruvian data.
Run after extracting donor and raster correspondence previews with the canonical register.raster().
"""
from register import *
D=Path(os.environ.get('VITRUVIAN_DIR','/tmp/vit'))
x=np.load(D/'normalized.npz'); v=x['p']; tri=x['t']; uv=x['uv']; tile=x['tile']
sv=np.unique(tri); S=[];T=[]
def pair(view,a,b,mirror=True):
 A=np.load(D/f'vit-{view}.npy',mmap_mode='r');B=np.load(D/f'gnm-{view}.npy',mmap_mode='r')
 def find(P,x):
  i,j=x;arr=P[max(j-10,0):j+11,max(i-10,0):i+11];w=np.argwhere(np.isfinite(arr).all(2))
  if not len(w):raise ValueError(x)
  u=w[np.argmin(((w-[min(j,10),min(i,10)])**2).sum(1))];return arr[tuple(u)]
 try:a,b=find(A,a),find(B,b)
 except ValueError:return
 S.append(a);T.append(b)
 if mirror and abs(a[0])>.002:S.append(a*[-1,1,1]);T.append(b*[-1,1,1])
# matched exterior features on exact orthographic neutral donor/target images
for a,b in [
((300,31),(300,31)),((300,102),(300,102)),((254,133),(251,132)),((251,151),(241,153)),((220,168),(213,167)),((187,198),(176,198)),((146,239),(135,241)),((135,251),(121,253)),((117,278),(95,281)),((128,265),(111,267)),
((279,171),(278,181)),((263,198),(256,201)),((300,235),(300,237)),((262,236),(255,239)),((256,276),(244,283)),((286,296),(288,315)),((274,342),(273,350)),((267,391),(269,397)),((255,443),(257,441)),((242,489),(242,486)),((235,540),(242,541)),((234,564),(236,566)),
((300,115),(300,112)),((300,292),(300,323)),((285,315),(282,339))
]:pair('body',a,b)
for a,b in [
((286,34),(307,34)),((272,76),(285,75)),((322,72),(346,72)),((315,97),(336,97)),((262,130),(277,130)),((307,173),(339,173)),((321,208),(350,208)),((321,235),(350,235)),((253,278),(264,278)),((317,291),(349,291)),((313,345),(337,345)),((303,392),(318,392)),((270,446),(278,446)),((282,492),(289,492)),((282,548),(281,548)),((344,564),(341,564))
]:pair('side',a,b,True)
for a,b in [
((300,83),(300,83)),((300,190),(300,190)),((249,246),(246,242)),((220,270),(221,260)),((273,270),(269,260)),((244,263),(244,253)),((244,277),(244,268)),((216,293),(213,285)),((281,291),(280,286)),((300,288),(300,282)),((300,337),(300,333)),((275,337),(274,329)),((286,350),(285,342)),((300,369),(300,367)),((300,385),(300,379)),((257,387),(259,380)),((300,400),(300,387)),((300,450),(300,450)),((200,414),(202,408)),((160,279),(157,273)),((165,318),(163,319)),((178,351),(175,352)),((208,468),(205,471)),((237,515),(230,515))
]:pair('head',a,b)
for a,b in [
((240,83),(360,83)),((100,224),(217,224)),((149,432),(259,432)),((175,515),(292,515)),((405,200),(524,200)),((394,266),(515,258)),((455,327),(570,322)),((438,347),(549,342)),((432,377),(551,372)),((430,398),(550,391)),((422,447),(535,445)),((239,289),(355,280)),((247,326),(359,319)),((264,350),(375,346))
]:pair('headside',a,b,True)
S=np.array(S);T=np.array(T);_,ix=np.unique(np.round(S,4),axis=0,return_index=True);S=S[ix];T=T[ix]
q=v+RBFInterpolator(S,T-S,kernel='thin_plate_spline',neighbors=min(32,len(S)),smoothing=1e-6)(v)
# Only donor skin triangles are fitted; disconnected eyes, teeth etc omitted.
tree=cKDTree(g[:31750]);gn=normals(g,gt)
edges=np.unique(np.sort(np.column_stack([tri.ravel(),np.roll(tri,-1,axis=1).ravel()]),axis=1),axis=0)
A=coo_matrix((np.ones(len(edges)*2),(np.r_[edges[:,0],edges[:,1]],np.r_[edges[:,1],edges[:,0]])),shape=(len(v),len(v))).tocsr()
L=eye(len(v))-diags(1/np.maximum(1,np.asarray(A.sum(1)).ravel()))@A
dist,ii=cKDTree(v).query(S);w=np.zeros(len(v));np.maximum.at(w,ii,np.where(dist<.009,18,0));ref=q.copy()
def stats(p):d,_=tree.query(p[sv]);return [float(d.mean()*1000),float(np.quantile(d,.95)*1000)]
print('landmarks',len(S),'base/mm',stats(v),'warp',stats(q),flush=True)
for lam,steps in [(18,4),(5,6),(1.5,5)]:
 solve=factorized((eye(len(v))+lam*(L.T@L)+diags(w+.12)).tocsc())
 for i in range(steps):
  nv=normals(q,tri);ds,ids=tree.query(q,k=12);compat=(nv[:,None,:]*gn[ids]).sum(2);p=ids[np.arange(len(q)),np.argmin(ds+.018*np.maximum(0,.8-compat),axis=1)];d=g[p]-q;l=np.linalg.norm(d,axis=1);d*=np.minimum(1,np.where(v[:,1]>1.48,.003,.013)/np.maximum(l,1e-12))[:,None];rhs=d+(ref-q)*(w[:,None]+.12);q+=.65*np.stack([solve(rhs[:,i]) for i in range(3)],1)
 print('fit',lam,stats(q),flush=True)
np.savez_compressed(D/'vit-fit.npz',p=q,tri=tri,uv=uv,tile=tile,S=S,T=T,stats=np.array(stats(q)))
