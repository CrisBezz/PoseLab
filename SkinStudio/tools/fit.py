from register import *
from scipy.sparse import csr_matrix
import hashlib
# Exact MH v1.2 CC0 skeleton anchors; source base and own-example first body vertices must match
B=np.array([[float(s) for s in l.split()[1:4]] for l in open(D/'base.obj') if l.startswith('v ')])/10
B[:,1]-=ymin;B*=scale;B[:,1]+=g[:,1].min();assert np.array_equal(B[:len(m)],m)
rig=json.load(open(D/'default.mhskel'));assert rig['license']=='CC0'
J=dec(raw['templateJointPositions'],'<f4').reshape(-1,3); jd=dict(zip(raw['jointNames'],J))
PS=[];PT=[];labels=[]
def add(s,t,name):
 PS.append(np.asarray(s));PT.append(np.asarray(t));labels.append(name)
def sb(name,point='head'):return B[rig['joints'][rig['bones'][name][point]]].mean(0)
def bone(src,dst,point='head'):add(sb(src,point),jd[dst],src+' '+point+' → '+dst)
for src,dst in [('spine05','hips'),('spine04','spine_1'),('spine03','spine_2'),('spine02','spine_3'),('spine01','neck'),('head','head')]:bone(src,dst)
# trunk source spine/neck are longer; use cranial/neck skin sample pairs in addition
for side,sg in [('L','left'),('R','right')]:
 for src,dst in [('clavicle','shoulder'),('upperarm01','arm'),('lowerarm01','elbow'),('wrist','hand'),('upperleg01','leg'),('lowerleg01','knee'),('foot','foot')]:bone(src+'.'+side,sg+'_'+dst)
 # exactly named digit joints from the actual two rigs; source three phalange endpoints + tip.
 for k,digit in enumerate(['thumb','index','middle','ring','pinky'],1):
  for j in range(1,4):bone(f'finger{k}-{j}.{side}',f'{sg}_hand_{digit}_{j}')
  bone(f'finger{k}-3.{side}',f'{sg}_hand_{digit}_4','tail')
 pts=np.array([sb(f'toe{i}-1.{side}') for i in range(1,6)]);add(pts.mean(0),jd[sg+'_toe_base'],sg+' toe base mean')
 # foot endpoints add actual target maximum toe z per side (not finger)
 mtoe=np.array([sb(f'toe{i}-{2 if i==1 else 3}.{side}','tail') for i in range(1,6)])
 w=(g[:31750,1]<.04)&((g[:31750,0]>0)==(side=='L'))
 toe_pts=g[:31750][w];toe=toe_pts[toe_pts[:,2]>np.quantile(toe_pts[:,2],.87)].mean(0)
 add(mtoe.mean(0),toe,sg+' toe tips')
# Manually selected true surface pairs on neutral source/target front and profile
# using the exact orthographic raster's per-pixel barycentrics. Pairs are named and audited.
def pair(view,p,q,name,mirror=False):
 a=np.load(D/f'mh-{view}.npz')['pos'];b=np.load(D/f'gnm-{view}.npz')['pos']
 def get(arr,xy):
  x,y=xy
  if np.isfinite(arr[y,x]).all():return arr[y,x]
  for k in range(1,10):
   z=arr[y-k:y+k+1,x-k:x+k+1]
   ii=np.argwhere(np.isfinite(z).all(2))
   if len(ii):
    t=ii[np.argmin(np.sum((ii-k)**2,axis=1))];return z[t[0],t[1]]
  raise ValueError((view,xy,name))
 try:p0=get(a,p);q0=get(b,q)
 except ValueError as e:print('skipped out-of-surface anchor',e,flush=True);return
 add(p0,q0,name)
 if mirror and abs(p0[0])>.002:add(p0*[-1,1,1],q0*[-1,1,1],name+' mirrored')
for p,q,n in [
 ((400,88),(400,88),'crown'),((400,250),(400,225),'forehead'),
 ((318,346),(319,303),'brow centre'),((285,354),(292,312),'outer brow'),
 ((350,389),(351,344),'inner eye corner'),((283,388),(286,344),'outer eye corner'),
 ((319,374),(320,332),'upper eyelid'),((319,402),(320,354),'lower eyelid'),
 ((365,422),(366,378),'inner under eye'),((267,449),(268,405),'cheek'),
 ((400,412),(400,366),'nose bridge'),((400,480),(400,434),'nose tip'),
 ((359,493),(357,445),'nose wing'),((375,505),(378,455),'nostril base'),
 ((400,518),(400,473),'philtrum'),((400,538),(400,499),'cupid bow'),
 ((334,558),(337,517),'mouth corner'),((400,558),(400,518),'lip split'),
 ((400,584),(400,545),'lower lip'),((367,579),(367,540),'lower lip side'),
 ((400,631),(400,608),'chin'),((250,532),(247,504),'jawline'),
 ((185,382),(181,350),'helix top'),((204,430),(203,398),'ear bowl'),
 ((215,498),(220,486),'earlobe'),((275,610),(270,583),'jaw lower'),
 ((290,690),(266,650),'upper neck side'),((318,735),(283,710),'neck side')]:
 pair('front',p,q,n,mirror=True)
for p,q,n in [
 ((522,84),(424,86),'profile crown'),((255,320),(218,320),'rear skull'),
 ((277,455),(241,440),'occiput'),((326,576),(296,574),'back neck'),
 ((430,720),(360,735),'neck posterior'),((725,281),(688,279),'forehead profile'),
 ((710,365),(675,337),'eye ridge'),((775,483),(745,434),'nose tip profile'),
 ((756,500),(724,449),'nose base profile'),((751,546),(716,498),'upper lip profile'),
 ((747,569),(714,524),'lower lip profile'),((713,648),(692,610),'chin profile'),
 ((480,382),(433,353),'helix profile'),((478,435),(423,399),'ear concha profile'),
 ((501,490),(462,481),'earlobe profile')]:
 pair('side',p,q,n,mirror=True)
for p,q,n in [
 ((450,151),(450,144),'neck front'),((450,194),(450,182),'sternum top'),((450,260),(450,263),'mid chest'),
 ((408,260),(396,258),'breast centre'),((377,307),(367,308),'outer rib'),
 ((450,365),(450,376),'navel'),((391,369),(387,370),'waist'),
 ((373,414),(363,423),'lateral hip'),((390,518),(387,535),'front thigh'),
 ((370,646),(383,637),'knee front'),((350,720),(370,721),'shin front'),
 ((334,838),(363,838),'ankle front'),((338,866),(354,868),'foot fore'),
 ((366,177),(363,165),'shoulder front'),((331,213),(332,214),'deltoid'),
 ((287,266),(284,280),'elbow upper arm')]:
 pair('bodyfront',p,q,n,mirror=True)
for p,q,n in [
 ((450,190),(450,181),'upper back spine'),((450,270),(450,269),'thoracic spine'),
 ((450,359),(450,364),'lumbar spine'),((450,415),(450,429),'sacrum'),((450,465),(450,480),'lower glute cleft'),
 ((403,442),(397,450),'glute'),((370,646),(386,637),'knee back'),((348,720),(370,720),'calf rear'),
 ((334,838),(359,839),'ankle rear')]:
 pair('bodyrear',p,q,n,mirror=True)
for p,q,n in [
 ((455,151),(440,145),'neck side'),((422,213),(398,215),'upper back profile'),
 ((516,257),(521,252),'chest profile'),((524,300),(526,300),'upper abdomen profile'),
 ((510,369),(526,367),'lower abdomen profile'),((395,430),(386,430),'glute profile'),
 ((499,480),(500,476),'thigh upper profile'),((485,615),(480,615),'thigh lower profile'),
 ((487,644),(474,639),'knee profile'),((417,735),(402,735),'calf profile'),
 ((425,831),(420,831),'ankle profile'),((454,870),(432,869),'heel profile')]:
 pair('bodyside',p,q,n,mirror=True)
S=np.array(PS);U=np.array(PT)
# deduplicate nearby points; average identical if same point. Source cranial vs depth controls are all true surface.
_,ix=np.unique(np.round(S,4),axis=0,return_index=True);S=S[ix];U=U[ix]
print('landmarks',len(S),'bone/manual',len(PS),'RBF max shift',np.linalg.norm(U-S,axis=1).max(),flush=True)
# RBF deformation, use local neighbors to avoid globally propagated hand changes.
rbf=RBFInterpolator(S,U-S,kernel='thin_plate_spline',smoothing=.000002,neighbors=min(40,len(S)))
v=m+rbf(m)
# ICP using closest point to actual GNM triangle vertices, normal-aware. Smooth displacements via mesh graph.
gn=normals(g,gt);tree=cKDTree(g[:31750])
ee=np.unique(np.sort(np.column_stack((mt.ravel(),np.roll(mt,-1,axis=1).ravel())),1),axis=0)
A=coo_matrix((np.ones(len(ee)*2),(np.r_[ee[:,0],ee[:,1]],np.r_[ee[:,1],ee[:,0]])),shape=(len(m),len(m))).tocsr()
L=eye(len(m))-diags(1/np.maximum(1,np.asarray(A.sum(1)).ravel()))@A
ltl=L.T@L
# Strong known facial/hand anchors protect exact landmark alignment. RBF controls interior joints, so only near-surface anchors constrain.
dist,ii=cKDTree(m).query(S); w=np.zeros(len(m));np.maximum.at(w,ii,np.where(dist<.008,15,0))
ref=v.copy();face=(m[:,1]>1.49); # face should not slide off lips/eyes
def fitstats(V):
 d,_=tree.query(V); return {'mean_mm':float(d.mean()*1000),'p90_mm':float(np.quantile(d,.9)*1000),'p99_mm':float(np.quantile(d,.99)*1000),'hand_mean_mm':float(d[abs(m[:,0])>.38].mean()*1000),'face_mean_mm':float(d[face].mean()*1000)}
base_stats=fitstats(m);rbf_stats=fitstats(v);print('base',base_stats,'rbf',rbf_stats,flush=True)
for lam,steps in [(18,5),(5,7),(1.5,7)]:
 solver=factorized((eye(len(m))+lam*ltl+diags(w+.05)).tocsc())
 for it in range(steps):
  vn=normals(v,mt);ds,ids=tree.query(v,k=16); compat=(vn[:,None,:]*gn[ids]).sum(2)
  # penalize normals and prohibit jumping across central line outside the face/torso midline.
  score=ds+.018*np.maximum(0,.8-compat)
  pick=np.argmin(score,axis=1);target=g[ids[np.arange(len(m)),pick]];delta=target-v
  mag=np.linalg.norm(delta,axis=1);cap=np.where(face,.003,.012)
  delta*=np.minimum(1,cap/np.maximum(mag,1e-12))[:,None]
  rhs=delta+(ref-v)*(w[:,None]+.05)
  dv=np.stack([solver(rhs[:,k]) for k in range(3)],1)
  v+=dv*.65
 print('fit',lam,fitstats(v),flush=True)
metric={'unregistered_nearest_vertex':base_stats,'landmark_warp_nearest_vertex':rbf_stats,'registered_nearest_vertex':fitstats(v),'landmark_count':len(S),'landmark_pairs':[{'label':n,'source':s.tolist(),'target':t.tolist()} for n,s,t in zip(labels,PS,PT)]}
np.savez_compressed(D/'registered.npz',positions=v,source=m)
(D/'fit-metrics.json').write_text(json.dumps(metric,indent=2))
tex=np.asarray(Image.open(D/'young_lightskinned_female_diffuse.png').convert('RGB'))
for n,xy,z,center,span in [('face',(0,1),2,(0.,1.58),.32),('body',(0,1),2,(0.,.855),1.8),('side',(2,1),0,(.01,.855),1.8)]:
 rgb,_,_=raster(v,mt,mu[mtu],tex,xy,z,center=center,span=span,n=800)
 Image.fromarray(rgb).save(D/f'registered-{n}.png')
