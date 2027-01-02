"""Recompile the known MakeHuman→GNM UV registration and reusable donor lookup.
Run with SKINSTUDIO_INPUT_DIR containing pinned GNM head and original light/deep CC0
MakeHuman diffuse images from getskins.py. Uses the existing bake.py projection.
No new geometry or donor map fitting occurs in the browser."""
from register import *
from scipy.sparse import csr_matrix
import hashlib
prov=json.loads((R/'SkinStudio/provenance.json').read_text())
assert hashlib.sha256((R/'Studio/assets/own-example.obj.gz').read_bytes()).hexdigest()=='6cb3d65c471c33bd1f497d7cf551ff86e269ca3b5d63e829ef5a5ef42cf56b56'
pairs=prov['registration']['landmark_pairs']
S=np.array([a['source'] for a in pairs]);U=np.array([a['target'] for a in pairs]);_,ix=np.unique(np.round(S,4),axis=0,return_index=True);S=S[ix];U=U[ix]
assert len(S)==prov['registration']['landmark_count']
rbf=RBFInterpolator(S,U-S,kernel='thin_plate_spline',smoothing=.000002,neighbors=min(40,len(S)));v=m+rbf(m)
gn=normals(g,gt);tree=cKDTree(g[:31750]);ee=np.unique(np.sort(np.column_stack((mt.ravel(),np.roll(mt,-1,axis=1).ravel())),1),axis=0)
A=coo_matrix((np.ones(len(ee)*2),(np.r_[ee[:,0],ee[:,1]],np.r_[ee[:,1],ee[:,0]])),shape=(len(m),len(m))).tocsr();L=eye(len(m))-diags(1/np.maximum(1,np.asarray(A.sum(1)).ravel()))@A;ltl=L.T@L
dist,ii=cKDTree(m).query(S);w=np.zeros(len(m));np.maximum.at(w,ii,np.where(dist<.008,15,0));ref=v.copy();face=m[:,1]>1.49
for lam,steps in [(18,5),(5,7),(1.5,7)]:
 solver=factorized((eye(len(m))+lam*ltl+diags(w+.05)).tocsc())
 for it in range(steps):
  vn=normals(v,mt);ds,ids=tree.query(v,k=16);compat=(vn[:,None,:]*gn[ids]).sum(2);score=ds+.018*np.maximum(0,.8-compat);pick=np.argmin(score,axis=1);target=g[ids[np.arange(len(m)),pick]];delta=target-v
  delta*=np.minimum(1,np.where(face,.003,.012)/np.maximum(np.linalg.norm(delta,axis=1),1e-12))[:,None]
  rhs=delta+(ref-v)*(w[:,None]+.05);dv=np.stack([solver(rhs[:,k]) for k in range(3)],1);v+=dv*.65
 print(lam,'mean mm',tree.query(v)[0].mean()*1000,flush=True)
d=tree.query(v)[0];metrics=prov['registration']['registered_nearest_vertex'];assert abs(d.mean()*1000-metrics['mean_mm'])<.01
np.savez_compressed(D/'registered.npz',positions=v,source=m)

# The original S1 baker computes the exact canonical surface projection with
# eye-interior filtering, and saves UV samples before colour mapping.
import subprocess,sys,struct
for name,expected in {'gnm_head.npz':prov['gnmHeadModelSHA256'],
 'young_lightskinned_female_diffuse.png':prov['sourceAssets']['skins/young_caucasian_female/young_lightskinned_female_diffuse.png']['sha256'],
 'middleage_darkskinned_male_diffuse.png':prov['sourceAssets']['skins/middleage_african_male/middleage_darkskinned_male_diffuse.png']['sha256']}.items():
 assert hashlib.sha256((D/name).read_bytes()).hexdigest()==expected,name
# Existing cached samples require matching registration/input hashes, and the
# actual builder has no cache version. The reproducible compiler clears them.
for name in ['sample-body.npz','sample-head.npz']:
 (D/name).unlink(missing_ok=True)
subprocess.run([sys.executable,str(R/'SkinStudio/tools/bake.py')],check=True,env={**os.environ,'SKINSTUDIO_INPUT_DIR':str(D)})
subprocess.run([sys.executable,str(R/'SkinStudio/tools/pack_makehuman_transfer.py')],check=True,env={**os.environ,'SKINSTUDIO_INPUT_DIR':str(D)})
