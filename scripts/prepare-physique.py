"""Build P4's compact supplemental genuine GNM v4 morph library.

Inputs: official v4 body NPZ (pinned checksum) and unchanged P1 interactive
asset parts. Keep legacy 42/16 modes byte-identical; append quantized actual
basis columns, plus numerical measurement gradients / preset coefficients.
No source person scans, invented mesh, or demographic labels.
"""
import base64,gzip,glob,hashlib,json,pathlib,sys
import numpy as np
root=pathlib.Path(__file__).resolve().parents[1]
archive=pathlib.Path(sys.argv[1])
assert hashlib.sha256(archive.read_bytes()).hexdigest()=='262c7a3ff1a3b28926b3b251324a58c465eace7a8d1950c9da28f41db3556353'
d=np.load(archive,allow_pickle=False)
raw=json.loads(gzip.decompress(b''.join(p.read_bytes() for p in sorted((root/'Studio/assets').glob('model-*.bin')))).decode().split('window.GNM_BODY_DATA = ')[1].strip().rstrip(';'))
def dec(s,t):return np.frombuffer(base64.b64decode(s),dtype=t)
def enc(a):return base64.b64encode(a.tobytes()).decode()
v=dec(raw['templateVertices'],'<f4').reshape(-1,3);j=dec(raw['templateJointPositions'],'<f4').reshape(-1,3)
assert np.array_equal(v,d['template_vertex_positions']) and np.array_equal(j,d['template_joint_positions'])
assert raw['numIdentityInteractive']==42 and raw['numExpressionInteractive']==16
V=len(v);J=len(j)
def unpack(b):
 ids=dec(b['indices'],'<u2');vals=dec(b['deltas'],'<i2').reshape(-1,3);n=len(b['counts'])
 out=np.zeros((n,V,3),np.float32);p=0
 for k,(c,scale) in enumerate(zip(b['counts'],b['scales'])):
  out[k,ids[p:p+c]]=vals[p:p+c]*scale;p+=c
 return out
def pack(arr):
 idx=[];vals=[];counts=[];scales=[];exact=[]
 for a in arr:
  scale=float(np.max(np.abs(a)))/32767
  assert scale>0
  q=np.clip(np.round(a/scale),-32767,32767).astype('<i2');ii=np.flatnonzero(np.any(q!=0,axis=1)).astype('<u2')
  idx.append(ii);vals.append(q[ii]);counts.append(len(ii));scales.append(scale);exact.append((q*scale).astype(np.float32))
 return dict(counts=counts,scales=scales,indices=enc(np.concatenate(idx)),deltas=enc(np.concatenate(vals))),np.stack(exact)
legacy=unpack(raw['identityBasis']);legacy_j=dec(raw['jointIdentityBasis'],'<f4').reshape(42,J,3)
idnames=list(d['identity_names']);en=list(d['expression_names'])
basis=d['vertex_identity_basis'];jb=d['joint_identity_basis'];mapping=d['skeletal_pca_mapping']
# Verify alignment of the existing interactive mode prefixes with the source.
for i,k in [(16+i,61+i) for i in range(8)]+[(24+i,161+i) for i in range(10)]+[(34+i,341+i) for i in range(8)]:
 assert np.max(np.abs(legacy[i]-basis[k]))<=raw['identityBasis']['scales'][i]*.505+1e-10
extra=[];extra_j=[];labels=[];kinds=[];provenance=[]
def add(label,kind,mode,delta,jdelta):
 extra.append(np.asarray(delta,np.float32));extra_j.append(np.asarray(jdelta,np.float32));labels.append(label);kinds.append(kind);provenance.append(mode)
# 8 more correlated skeletal modes using official mapping, without replacing
# the accepted first 8 PCA modes or original direct proportion controls.
for k in range(8,16):
 w=mapping[k];add('Skeleton '+str(k+1),'skeletal','skeletal_pca_mapping row '+str(k),np.tensordot(w,basis[:61],axes=1),np.tensordot(w,jb[:61],axes=1))
# Local bone-length proportion groups scaled by marginal 1-sigma GNM values.
sd=np.linalg.norm(mapping,axis=0)
boneGroups=[
 ('Clavicle span',['skel_left_shoulder','skel_right_shoulder']),
 ('Lower torso height',['skel_spine_1']),
 ('Upper torso height',['skel_spine_2','skel_spine_3']),
 ('Neck base length',['skel_neck']),
 ('Foot length',['skel_left_toe_base','skel_right_toe_base']),
 ('Palm length',[f'skel_{side}_hand_{f}_1' for side in ('left','right') for f in ('index','middle','ring','pinky')]),
 ('Finger length',[f'skel_{side}_hand_{f}_{k}' for side in ('left','right') for f in ('index','middle','ring','pinky') for k in (2,3,4)]),
 ('Thumb length',[f'skel_{side}_hand_thumb_{k}' for side in ('left','right') for k in (2,3,4)])
]
for label,group in boneGroups:
 indices=np.array([idnames.index(n) for n in group]);w=sd[indices]
 add(label,'proportion',group,np.tensordot(w,basis[indices],axes=1),np.tensordot(w,jb[indices],axes=1))
for k in range(8,32):add('Body '+str(k+1),'body',idnames[61+k],basis[61+k],jb[61+k])
for k in range(10,24):add('Face '+str(k+1),'face',idnames[161+k],basis[161+k],jb[161+k])
ipack,extra_exact=pack(extra);all_id=np.concatenate([legacy,extra_exact]);N=len(all_id);all_j=np.concatenate([legacy_j,np.stack(extra_j)])
# Expanded expression ranks kept after existing 16. Preserve legacy capture
# indices. Add 6 extra eyelid modes each, 8 lower-face and 7 tongue modes.
expr_indices=[en.index(f'{side}_eye_region_{k:03d}') for side in ('left','right') for k in range(4,10)]+[en.index(f'lower_face_region_{k:03d}') for k in range(5,13)]+[en.index(f'tongue_{k:03d}') for k in range(1,8)]
ebasis=d['expression_basis'];epack,exexact=pack([ebasis[k] for k in expr_indices]);all_ex=np.concatenate([unpack(raw['expressionBasis']),exexact])
# Actual neutral landmark support. All dimensions are linear distances between
# averaged extremal vertices on the neutral GNM mesh, along declared axes.
dominant=d['skinning_weights'].argmax(axis=0);gn=list(d['vertex_group_names']);groups=d['vertex_groups'];gm={n:groups[i]>.5 for i,n in enumerate(gn)}
joint_names=list(d['joint_names']);skin=gm['skin_exterior'];metrics=[]
body_idx=[*range(16,24),*[42+i for i,k in enumerate(kinds) if k=='body']]
face_idx=[*range(24,34),*[42+i for i,k in enumerate(kinds) if k=='face']]
def band(y0,y1):return skin&(v[:,1]>=y0)&(v[:,1]<=y1)&np.isin(dominant,[0,1,2,3,4])
def pair(mask,axis,fraction=.08):
 ii=np.flatnonzero(mask);assert len(ii)>=8,len(ii)
 p=v[ii]@axis;n=max(3,int(len(ii)*fraction))
 return ii[np.argsort(p)[:n]],ii[np.argsort(p)[-n:]]
def row(label,region,pairs,axes,weights=None):
 weights=weights or [1/len(pairs)]*len(pairs)
 val=0.;grad=np.zeros(N);terms=[]
 for (lo,hi),axis,w in zip(pairs,axes,weights):
  dv=(v[hi].mean(0)-v[lo].mean(0))@axis;val+=w*dv
  grad+=w*((all_id[:,hi].mean(1)-all_id[:,lo].mean(1))@axis)
  terms.append(dict(lo=lo.tolist(),hi=hi.tolist(),axis=np.asarray(axis).tolist(),weight=w))
 assert val>0 and np.linalg.norm(grad)>1e-5,(label,val)
 metrics.append(dict(label=label,region=region,base=float(val),gradient=grad.tolist(),terms=terms))
X=np.array([1,0,0],np.float64);Y=np.array([0,1,0],np.float64);Z=np.array([0,0,1],np.float64)
row('Chest width','body',[pair(band(1.24,1.30),X)],[X])
# Depth of the upper-front chest at the lateral pectoral/breast region.
chest=band(1.23,1.30)&(abs(v[:,0])>.035)&(abs(v[:,0])<.145)
row('Chest depth','body',[pair(chest,Z)],[Z])
# Anterior chest prominence relative to the upper chest, distinct from
# whole cross-section depth. This is an artistic silhouette measurement.
upper=band(1.33,1.36)&(abs(v[:,0])>.035)&(abs(v[:,0])<.145)
lo=pair(upper,Z)[1];hi=pair(chest,Z)[1]
row('Chest projection','body',[(lo,hi)],[Z])
row('Waist width','body',[pair(band(1.07,1.15),X)],[X])
row('Waist depth','body',[pair(band(1.07,1.15),Z)],[Z])
row('Hip width','body',[pair(band(.90,.97),X)],[X])
row('Hip depth','body',[pair(band(.90,.97),Z)],[Z])
def limb(label,top,bottom):
 pairs=[];axes=[]
 for side in ('left','right'):
  a=joint_names.index(side+'_'+top);b=joint_names.index(side+'_'+bottom);p=j[a];q=j[b];delta=q-p;along=delta/np.linalg.norm(delta)
  t=(v-p)@along/np.linalg.norm(delta)
  mask=skin&(t>.36)&(t<.64)&np.isin(dominant,[a,b])
  # Two orthogonal directions perpendicular to bone. Average two
  # directional thicknesses and both sides (not a circumference).
  z=Z-along*np.dot(along,Z);z/=np.linalg.norm(z);cross=np.cross(along,z);cross/=np.linalg.norm(cross)
  for axis in (cross,z):pairs.append(pair(mask,axis));axes.append(axis)
 row(label,'body',pairs,axes)
limb('Upper arm thickness','arm','elbow');limb('Forearm thickness','elbow','hand');limb('Thigh thickness','leg','knee');limb('Calf thickness','knee','foot')
row('Cheek width','face',[pair(gm['left_zygomatic_region']|gm['right_zygomatic_region'],X)],[X])
jaw=gm['hockey_mask']&(v[:,1]>1.488)&(v[:,1]<1.535)
row('Jaw width','face',[pair(jaw,X)],[X])
row('Nose width','face',[pair(gm['nose_region'],X)],[X])
row('Mouth width','face',[pair(gm['upper_lip']|gm['lower_lip'],X)],[X])
row('Face height','face',[pair(gm['hockey_mask'],Y)],[Y])
# Independent region control gradients. An actual measured dimension (metres)
# is the value; a regularized least-squares direction alters genuine PCA weights.
for region,indices in [('body',body_idx),('face',face_idx)]:
 selected=[m for m in metrics if m['region']==region]
 A=np.stack([np.array(m['gradient'])[indices]/m['base'] for m in selected])
 # Minimum norm, dampened to avoid extreme coefficients for poorly conditioned axes.
 ridge=.0018 if region=='body' else .00035
 inv=A.T@np.linalg.inv(A@A.T+ridge*np.eye(len(selected)))
 for n,m in enumerate(selected):
  direction=inv[:,n];gain=A[n]@direction;assert gain>.03,(m['label'],gain)
  # Direction per 1 unit relative dimension. Keep a bounded practical UI range.
  direction/=gain;out=np.zeros(N);out[indices]=direction
  max_delta=min(.65 if m['label']=='Chest projection' else .25,2.6/max(abs(direction)))
  m['direction']=out.tolist();m['min']=float(m['base']*(1-max_delta));m['max']=float(m['base']*(1+max_delta))
  print(m['label'],round(m['base']*100,2),'cm range',round(m['min']*100,1),round(m['max']*100,1))
# Solve artist-authored starting silhouettes using actual GNM measurements.
# No claim that these correspond to a demographic or a sex-classifier.
configs={
 'neutral':({},{},{},'Neutral'),
 'masculine':({10:1.1,13:-.55},{'Chest width':.10,'Chest depth':-.06,'Chest projection':-.58,'Waist width':-.02,'Waist depth':-.035,'Hip width':-.07,'Hip depth':-.08,'Upper arm thickness':.16,'Forearm thickness':.09,'Thigh thickness':.025,'Calf thickness':.05},{'Jaw width':.10,'Cheek width':.045,'Nose width':.08,'Face height':.025},'Masculine'),
 'feminine':({10:-.65,13:.65},{'Chest width':-.055,'Chest depth':.10,'Chest projection':.35,'Waist width':-.11,'Waist depth':-.06,'Hip width':.10,'Hip depth':.08,'Upper arm thickness':-.10,'Forearm thickness':-.10,'Thigh thickness':.025,'Calf thickness':-.02},{'Jaw width':-.09,'Cheek width':-.015,'Nose width':-.07,'Face height':-.04},'Feminine'),
 'lean':({14:.35,15:.3},{'Chest width':-.075,'Chest depth':-.08,'Chest projection':-.15,'Waist width':-.10,'Waist depth':-.09,'Hip width':-.08,'Hip depth':-.09,'Upper arm thickness':-.13,'Forearm thickness':-.08,'Thigh thickness':-.13,'Calf thickness':-.10},{'Jaw width':-.04},'Lean'),
 'athletic':({10:1.15},{'Chest width':.10,'Chest depth':.025,'Chest projection':-.25,'Waist width':-.09,'Waist depth':-.07,'Hip width':-.015,'Hip depth':-.025,'Upper arm thickness':.17,'Forearm thickness':.12,'Thigh thickness':.12,'Calf thickness':.12},{},'Athletic'),
 'stocky':({10:.35,14:-.45,15:-.45},{'Chest width':.14,'Chest depth':.14,'Chest projection':.10,'Waist width':.15,'Waist depth':.16,'Hip width':.11,'Hip depth':.12,'Upper arm thickness':.14,'Forearm thickness':.09,'Thigh thickness':.13,'Calf thickness':.10},{'Jaw width':.06,'Cheek width':.04},'Stocky'),
}
presets=[]
for key,(skel,body,face,label) in configs.items():
 a=np.zeros(N)
 for k,value in skel.items():a[k]=value
 for region,desired,indices in [('body',body,body_idx),('face',face,face_idx)]:
  if not desired:continue
  chosen=[m for m in metrics if m['region']==region];A=np.stack([np.asarray(m['gradient'])[indices]/m['base'] for m in chosen])
  b=np.array([desired.get(m['label'],0)-np.dot(m['gradient'],a)/m['base'] for m in chosen])
  # L2 regularization, then bound the independent coefficient vector.
  sol=A.T@np.linalg.solve(A@A.T+.0015*np.eye(len(chosen)),b)
  a[indices]+=np.clip(sol,-2.5,2.5)
 assert np.max(abs(a))<=3
 presets.append(dict(key=key,label=label,identity=np.round(a,6).tolist()))
 print(label, 'max coeff',round(float(np.max(abs(a))),2),[(m['label'],round(100*np.dot(m['gradient'],a)/m['base'],1)) for m in metrics[:6]])
# Tongue extension is an actual relative anterior centroid measurement over
# the visible anterior part of the GNM tongue group, via tongue PCA only.
ii=np.flatnonzero(gm['tongue']);p=v[ii,2];front=ii[np.argsort(p)[-max(5,len(ii)//8):]]
tongue_indices=[13,14]+[16+i for i,k in enumerate(expr_indices) if en[k].startswith('tongue_')]
# Direction of tongue-tip forward movement (not a detector or guaranteed protrusion).
tgrad=all_ex[:,front,2].mean(1);tdir=np.zeros(len(all_ex));tg=tgrad[tongue_indices];tdir[tongue_indices]=tg/np.dot(tg,tg)
tRange=min(.025,2.4/max(abs(tdir)))
print('tongue anterior movement range mm',tRange*1000)
# Round metadata only; gradients and directions retain adequate numerical precision.
def tidy(m):
 return dict(label=m['label'],region=m['region'],base=m['base'],min=m['min'],max=m['max'],gradient=np.round(m['gradient'],10).tolist(),direction=np.round(m['direction'],10).tolist(),terms=m['terms'])
result=dict(format='PoseLab-GNM-P4',baseModelSha='34e16a846e3aa5ed3ea1dce156a1cedd27ea0ef09a991142304697ccffea2691',sourceSHA='262c7a3ff1a3b28926b3b251324a58c465eace7a8d1950c9da28f41db3556353',identityLabels=labels,identityKinds=kinds,identityProvenance=provenance,identityBasis=ipack,jointIdentityBasis=enc(np.asarray(extra_j,dtype='<f4')),expressionLabels=[en[k] for k in expr_indices],expressionBasis=epack,measurements=[tidy(m) for m in metrics],presets=presets,tongue=dict(gradient=np.round(tgrad,10).tolist(),direction=np.round(tdir,10).tolist(),range=tRange,vertices=front.tolist()))
encoded=json.dumps(result,separators=(',',':'),ensure_ascii=True).encode()
out=root/'Studio/assets/physique-v1.json.gz';out.write_bytes(gzip.compress(encoded,compresslevel=6,mtime=0))
print('P4 identity',N,'expression',len(all_ex),'gzip',out.stat().st_size,'sha',hashlib.sha256(out.read_bytes()).hexdigest())
# Actual central upper/lower lip vertex groups for manual mouth opening.
mouth={k:np.flatnonzero(gm[k]&(abs(v[:,0])<.016)).tolist() for k in ('upper_lip','lower_lip')}
(root/'Studio/assets/mouth-support.json').write_text(json.dumps(mouth,separators=(',',':'))+'\n')
# Exact official anatomical vertex groups for optional preview-only colours.
colours={k:np.flatnonzero(gm[k]).tolist() for k in ('scleras','irises','pupils','teeth','gums','tongue')}
(root/'Studio/assets/anatomy-groups.json').write_text(json.dumps(colours,separators=(',',':'))+'\n')
