import numpy as np, collections, hashlib, pathlib, argparse, base64, json
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
parser=argparse.ArgumentParser();parser.add_argument('--assets',default='/tmp/headAssets');parser.add_argument('--check',action='store_true');args=parser.parse_args();root=pathlib.Path(args.assets)
for name,sha in [('gnm_body.npz','262c7a3ff1a3b28926b3b251324a58c465eace7a8d1950c9da28f41db3556353'),('gnm_head.npz','89bfb586614cf9baf7afbbe552877d6e96ea9d1877117fb8d01ebca0b0a2fc44')]:assert hashlib.sha256((root/name).read_bytes()).hexdigest()==sha
b=np.load(root/'gnm_body.npz');h=np.load(root/'gnm_head.npz');ids=np.flatnonzero(b['vertex_groups'][list(b['vertex_group_names']).index('head')]>.5)
sel=np.isin(b['quads'],ids).all(1);inv=np.full(len(b['template_vertex_positions']),-1);inv[ids]=np.arange(len(ids));bq=inv[b['quads'][sel]];hq=h['quads'];bu=b['quad_uvs'][sel];hu=h['quad_uvs'];n=len(ids)
def key(uv):return tuple(sorted(tuple(p) for p in np.round(uv*1e5).astype(int)))
bc=collections.defaultdict(list);hc=collections.defaultdict(list)
for i,u in enumerate(bu):bc[key(u)].append(i)
for i,u in enumerate(hu):hc[key(u)].append(i)
mp={}
for k in set(bc)&set(hc):
 if len(bc[k])!=1 or len(hc[k])!=1:continue
 i=hc[k][0];j=bc[k][0]
 for v,uv in zip(hq[i],hu[i]):
  js=np.flatnonzero(np.all(np.isclose(bu[j],uv,atol=1e-5),1))
  if len(js)!=1:continue
  bv=int(bq[j][js[0]])
  if v in mp and mp[v]!=bv:raise ValueError('inconsistent UV seed')
  mp[int(v)]=bv
print('UV seeds',len(mp),flush=True);assert len(set(mp.values()))==len(mp)
def adjacency(q):
 e=[set() for _ in range(n)];o=[set() for _ in range(n)]
 for face in q:
  for i,v in enumerate(face):e[v].update((int(face[(i+1)%4]),int(face[(i-1)%4])));o[v].add(int(face[(i+2)%4]))
 return e,o
he,ho=adjacency(hq);be,bo=adjacency(bq)
c=np.zeros(n,dtype=np.int32);d=c.copy()
for hidx,bidx in mp.items():c[hidx]=d[bidx]=hidx+1
for it in range(40):
 lookup={}
 def refine(colors,e,o):
  out=np.empty(n,dtype=np.int32)
  for i in range(n):
   k=(int(colors[i]),tuple(sorted(int(colors[j]) for j in e[i])),tuple(sorted(int(colors[j]) for j in o[i])))
   out[i]=lookup.setdefault(k,len(lookup))
  return out
 cc=refine(c,he,ho);dd=refine(d,be,bo)
 assert collections.Counter(cc)==collections.Counter(dd),('not isomorphic',it)
 num=len(lookup);print('round',it,'colors',num,flush=True)
 c,d=cc,dd
 if num==n:break
 if it>0 and num==prev:break
 prev=num
groups=collections.defaultdict(list)
for i,col in enumerate(d):groups[int(col)].append(i)
from scipy.optimize import linear_sum_assignment
from scipy.spatial.distance import cdist
from collections import Counter
print('class size',Counter(len(x) for x in groups.values()))
hv=h['template_vertex_positions'];bv=b['template_vertex_positions'][ids]
hc2=collections.defaultdict(list)
for i,v in enumerate(c):hc2[int(v)].append(i)
# fit similarity on unambiguous anchors, use spatial proximity only to disambiguate symmetry classes
hs=np.array(list(mp));bs=np.array([mp[i] for i in hs])
A=hv[hs];B=bv[bs];ac=A.mean(0);bc=B.mean(0)
u,sig,vt=np.linalg.svd((A-ac).T@(B-bc));R=u@vt
scale=sig.sum()/np.sum((A-ac)**2);trans=bc-scale*ac@R;pred=scale*hv@R+trans
print('similarity scale',scale,'translation',trans,'mean seeded err',np.linalg.norm(pred[hs]-bv[bs],axis=1).mean())
mapped=np.full(n,-1,dtype=int)
for k,ls in hc2.items():
 rs=groups[k];cost=cdist(pred[ls],bv[rs]);li,ri=linear_sum_assignment(cost);mapped[np.array(ls)[li]]=np.array(rs)[ri]
mp=mapped
print('complete',np.sum(mp!=-1));assert np.all(mp>=0)
def cycles(q):
 return {min(tuple(np.roll(row,k)) for k in range(4)) for row in q}
print('same cycles', len(cycles(mp[hq])&cycles(bq)))
assert cycles(mp[hq])==cycles(bq)
mapped=ids[mp]
# All 17,662 oriented head faces verified against actual body subset, not
# a nearest-point association. Cross quads each have exactly 2 head vertices.
headMask=np.isin(b['quads'],mapped);cross=headMask.any(1)&~headMask.all(1)
seam=np.unique(b['quads'][cross][headMask[cross]]);inv2=np.full(len(b['template_vertex_positions']),-1);inv2[mapped]=np.arange(len(mapped));seamH=inv2[seam]
assert len(seamH)==110
# A geodesic fade within 6 cm of the cut boundary leaves the matched skull
# unchanged and makes the canonical seam vertices exact. Internal disconnected
# anatomy is not forced toward the body.
edges=np.unique(np.sort(np.column_stack((hq.reshape(-1),np.roll(hq,-1,axis=1).reshape(-1))),axis=1),axis=0)
dist=np.linalg.norm(hv[edges[:,0]]-hv[edges[:,1]],axis=1)
g=coo_matrix((np.r_[dist,dist],(np.r_[edges[:,0],edges[:,1]],np.r_[edges[:,1],edges[:,0]])),shape=(n,n)).tocsr()
distance=dijkstra(g,directed=False,indices=seamH,min_only=True)
fade=np.clip(distance/.06,0,1);fade=fade*fade*(3-2*fade);fade=np.rint(fade*255).astype(np.uint8)
enc=lambda a:base64.b64encode(a.tobytes()).decode()
record={'map':enc(mapped.astype('<u2')),'fade':enc(fade),'seam':enc(seamH.astype('<u2')),'quadSHA':hashlib.sha256(h['quads'].astype('<i4').tobytes()).hexdigest(),'uvSHA':hashlib.sha256(h['quad_uvs'].astype('<f4').tobytes()).hexdigest()}
out='// Verified official GNM v4 body/head correspondence. Generated by scripts/derive-head-map.py.\nexport const BRIDGE_DATA='+json.dumps(record,separators=(',',':'))+';\n'
path=pathlib.Path('Studio/head-map.js')
if args.check:assert path.read_text()==out
else:path.write_text(out)
print('Verified map and seam:',len(mapped),len(seamH),'full match vertices',int((fade==255).sum()),flush=True)
print('map SHA',hashlib.sha256(mapped.astype('<u2').tobytes()).hexdigest())
v=b['template_vertex_positions'][mapped]-h['template_vertex_positions']
print('mean delta',v.mean(0),'std',v.std(0), 'max',abs(v-v.mean(0)).max())
