"""S2.2 very local facial pigmentation blend. Only CC0 S2.1 colour bytes change.
Geodesic blend on existing target skin triangulation (never oral/eye groups),
preserving deliberate central vermilion and dark nostril/mouth recesses.
"""
from register import *
from vitruvian_seam_repair import geom,diffuse,raster,interp,samples,smooth,source_residual,coherence
import hashlib,sys
D=Path(os.environ.get('VITRUVIAN_FACE_REPAIR_DIR','/tmp/skin-s22'));assets=R/'SkinStudio/assets'
SOURCE={'body':'a4ae3d83c9404e31388739ba5ec18d2e0ce8764326064277b89237c515c50b0f','head':'df9f21e4d0d348ab0d3e1b454ffd859a0e50f7f416624a0018d5ff0537161de0'}
def masks(p):
 x,y,z=p.T;x=np.abs(x)
 # Nose wing and side of bridge. Protect central tip and nostril recess separately.
 nose=smooth(.127,.140,z)*smooth(1.550,1.560,y)*(1-smooth(1.583,1.595,y))*(1-smooth(.025,.038,x))
 nose*=.30+.70*smooth(.003,.010,x)
 # Outer vermilion edge; topology follows skin only, never oral/eye materials.
 lips=smooth(.119,.131,z)*smooth(1.512,1.521,y)*(1-smooth(1.542,1.552,y))*(1-smooth(.027,.035,x))
 # Keep center of upper/lower lip, fully feather colour near outer contours.
 core=np.maximum(smooth(1.522,1.525,y)*(1-smooth(1.529,1.531,y)),smooth(1.534,1.536,y)*(1-smooth(1.539,1.541,y)))
 lips*=1-.35*core*(1-smooth(.015,.024,x))
 # Actual helix/pinna vertices. Exclude nearby cheek and neck.
 ear=smooth(.066,.077,x)*smooth(1.535,1.546,y)*(1-smooth(1.604,1.615,y))*smooth(.009,.020,z)*(1-smooth(.054,.067,z))
 return np.stack([nose,lips,ear],1).clip(0,1)
def main(variant):
 p,t,uv,ut=geom(variant);wp=p.copy()
 if variant=='head':
  bridge=json.loads((R/'Studio/head-map.js').read_text().split('export const BRIDGE_DATA=')[1].rstrip().rstrip(';'));wp=g[dec(bridge['map'],'<u2')]
 u=uv[ut];name=f'vitruvian-{variant}-color.png';original=D/'source'/name
 if not original.exists():
  original.parent.mkdir(exist_ok=True);original.write_bytes(b''.join(q.read_bytes() for q in sorted(assets.glob(name+'.*.bin'))))
 assert hashlib.sha256(original.read_bytes()).hexdigest()==SOURCE[variant],'Requires unmodified historical S2.1 input'
 C=np.asarray(Image.open(original)).astype(np.float32)/255;n=C.shape[0]
 area=.5*np.linalg.norm(np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]),axis=1)
 # Sample genuine donor pigmentation only, robust across target triangle interiors.
 bary=np.array([[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6],[.45,.45,.1],[.45,.1,.45],[.1,.45,.45]])
 uvsm=np.einsum('bc,tcd->tbd',bary,u)
 sig=np.median(samples(C,uvsm),1);acc=np.zeros((len(p),3));mass=np.zeros(len(p))
 for j in range(3):np.add.at(acc,t[:,j],sig*area[:,None]);np.add.at(mass,t[:,j],area)
 acc/=np.maximum(mass[:,None],1e-15)
 # Separate mm-scale diffusion fields matched to anatomical detail size.
 fields=[diffuse(p,t,area,acc,sig) for sig in [.0045,.0022,.0038]]
 vm=masks(wp);print(variant,'anatomical vertex counts',[(vm[:,i]>.01).sum() for i in range(3)],flush=True)
 idx,B,cover=raster(t,u,n);M=interp(vm,t,idx,B);weight=M.sum(2)
 # Weighted interpolation remains continuous across UV seams; preserve fine genuine color detail.
 # Do not radically alter dark nostril or mouth-slit pigmentation (existing color recesses).
 luma=C@np.array([.2126,.7152,.0722],np.float32)
 noseProtection=.15+.85*smooth(.26,.48,luma)
 lipProtection=.15+.85*smooth(.23,.43,luma)
 M[:,:,0]*=noseProtection;M[:,:,1]*=lipProtection
 weight=M.sum(2);mask=weight.clip(0,1);inside=mask>1e-5
 out=np.round(C*255).astype(np.uint8);fld=np.zeros(C.shape,np.float32)
 for i,f in enumerate(fields):
  v=interp(f,t,idx,B)
  fld+=v*M[:,:,i,None]
 fld/=np.maximum(weight[:,:,None],1e-8)
 coff=coherence(luma)
 for c in range(3):
  # retain sampled fine pigment and discard dominant oriented discontinuity residual;
  # normal/roughness/height maps carry untouched real pores and material structure.
  resid=source_residual(C[:,:,c],.3,2.1,.024)
  new=fld[:,:,c]+resid*(.26+.74*coff)
  a=np.uint8(np.clip((C[:,:,c]*(1-mask)+new*mask)*255+.5,0,255));out[:,:,c][inside]=a[inside]
 base=np.asarray(Image.open(original));assert np.array_equal(out[~inside],base[~inside])
 changed=np.any(out!=base,axis=2)
 metrics={'source_sha256':SOURCE[variant],'affected_padded_texels':int(inside.sum()),'changed_texels':int(changed.sum()),'unchanged_texels':int((~changed).sum()),'covered_texels':int(cover.sum()),'anatomical_covered_texels':{k:int(((M[:,:,i]>1e-5)&cover).sum()) for i,k in enumerate(['nose','lips','ear'])},'anatomical_vertex_counts':{k:int((vm[:,i]>.01).sum()) for i,k in enumerate(['nose','lips','ear'])}}
 outdir=D/'repaired';outdir.mkdir(exist_ok=True);path=outdir/name;Image.fromarray(out).save(path,compress_level=5);metrics['output_sha256']=hashlib.sha256(path.read_bytes()).hexdigest();metrics['dimensions']=[n,n]
 (D/f'{variant}-metrics.json').write_text(json.dumps(metrics,indent=2));print(metrics,flush=True)
if __name__=='__main__':main(sys.argv[1])
