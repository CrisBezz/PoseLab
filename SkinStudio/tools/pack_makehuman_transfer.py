"""Package exact S1 MakeHuman UV correspondence for browser donor transfer.
Input: sample-body/head.npz from pinned original bake.py, registered fit, actual
light/deep donor PNGs. Only registered target->source UV field is distributed.
"""
from register import *
from scipy.ndimage import map_coordinates
import struct,hashlib
assets=R/'SkinStudio/assets'
prov=json.loads((R/'SkinStudio/provenance.json').read_text())
light_u8=np.asarray(Image.open(D/'young_lightskinned_female_diffuse.png').convert('RGB'));light=light_u8.astype(np.float32)
deep=np.asarray(Image.open(D/'middleage_darkskinned_male_diffuse.png').convert('RGB')).astype(np.float32)
def digest(b):return hashlib.sha256(b).hexdigest()
for source_file,key in [('young_lightskinned_female_diffuse.png','skins/young_caucasian_female/young_lightskinned_female_diffuse.png'),('middleage_darkskinned_male_diffuse.png','skins/middleage_african_male/middleage_darkskinned_male_diffuse.png')]:
 assert digest((D/source_file).read_bytes())==prov['sourceAssets'][key]['sha256'],source_file
def chunk(name,raw):
 paths=[]
 for i,off in enumerate(range(0,len(raw),2500000)):
  path=f'{name}.{i:02d}.bin';(assets/path).write_bytes(raw[off:off+2500000]);paths.append(path)
 return {'bytes':len(raw),'sha256':digest(raw),'parts':paths}
manifest={'format':'MakeHuman base UV correspondence / MHT1','version':1,'registeredLandmarks':prov['registration']['landmark_count'],'registeredSourceNearestVertexMeanMM':prov['registration']['registered_nearest_vertex']['mean_mm'],'sourceMesh':'Studio/assets/own-example.obj.gz','sourceMeshGzipSHA256':digest((R/'Studio/assets/own-example.obj.gz').read_bytes()),'sourceUV':'MakeHuman standard v1.2 base/body UV (CC0). Other UV sets not supported. Neutral GNM v4 exact skin faces only.','targetResolution':2048,'sourceCoordinateEncoding':'Unsigned normalized 16-bit U,V, row delta encoded modulo 65536. Y reversed when sampling.','variants':{}}
for variant in ['body','head']:
 data=np.load(D/f'sample-{variant}.npz');UV=data['uv'];cover=data['cover'];stats=json.loads(str(data['stats']));n=len(UV);assert n==2048
 previous=json.loads((R/'SkinStudio'/f'{variant}-metrics.json').read_text());assert stats['covered_texels']==previous['covered_texels'] and abs(stats['projected_distance_p95_mm']-previous['projected_distance_p95_mm'])<.01
 u=UV[:,:,0]*(light.shape[1]-1);y=(1-UV[:,:,1])*(light.shape[0]-1)
 # Match the original S1 baker's uint8 sampled reference threshold exactly.
 sample=np.stack([map_coordinates(light_u8[:,:,i],[y,u],order=1,mode='nearest') for i in range(3)],2)
 bad=(sample[:,:,0]-sample[:,:,1]>65)&(sample[:,:,1]<95)
 if bad.any():
  near=distance_transform_edt(bad,return_distances=False,return_indices=True)
  UV=UV.copy();UV[bad]=UV[near[0][bad],near[1][bad]]
 # Preserve the exact source location of original projected samples within 1/65535.
 q=np.uint16(np.clip(np.rint(UV*65535),0,65535))
 du=q.copy();du[:,1:]=q[:,1:]-q[:,:-1]
 raw=struct.pack('<4sIII',b'MHT1',n,n,int(cover.sum()))+np.ascontiguousarray(du[:,:,0],dtype='<u2').tobytes()+np.ascontiguousarray(du[:,:,1],dtype='<u2').tobytes()
 compressed=gzip.compress(raw,compresslevel=9,mtime=0)
 files=chunk(f'mh-transfer-{variant}.mht.gz',compressed)
 # Independent parity proof versus original accepted source bake, including fixed eye pocket correction.
 errors={}
 for label,source in [('light',light),('deep',deep)]:
  x=q[:,:,0].astype(np.float32)/65535*(source.shape[1]-1);y=(1-q[:,:,1].astype(np.float32)/65535)*(source.shape[0]-1)
  mapped=np.uint8(np.clip(np.stack([map_coordinates(source[:,:,k],[y,x],order=1,mode='nearest') for k in range(3)],2),0,255))
  old=np.asarray(Image.open(assets/f'{label}-{variant}-color.png').convert('RGB'))
  diff=np.abs(mapped.astype(np.int16)-old.astype(np.int16));assert diff.max()<=3,('unexpected original-bake drift',variant,label,diff.max());errors[label]={'meanAbs8bit':float(diff[cover].mean()),'p99Abs8bit':float(np.quantile(diff[cover],.99)),'maxAbs8bit':int(diff[cover].max())}
  Image.fromarray(mapped).save(D/f'mh-transfer-{variant}-{label}.png')
 manifest['variants'][variant]={**files,'rawBytes':len(raw),'rawSHA256':digest(raw),'coverageTexels':int(cover.sum()),'coverageAtlasPercent':float(cover.mean()*100),'stats':stats,'correctedEyePocketTexels':int(bad.sum()),'parityVsPublishedS1':errors}
 print(variant,'compressed',len(compressed),'chunks',len(files['parts']),'stats',stats,'parity',errors,flush=True)
# Artist wire-reference generated from exact source MakeHuman face-corner UVs.
# Omit duplicate edges; highlight true UV chart boundaries, finer internal grid.
N=2048;im=Image.new('RGBA',(N,N),(0,0,0,0));d=ImageDraw.Draw(im)
E={}
for f in mfu:
 for a,b in zip(f,np.roll(f,-1)):
  key=tuple(sorted((int(a),int(b))));E[key]=E.get(key,0)+1
for (a,b),count in E.items():
 p=mu[[a,b]].copy();p[:,1]=1-p[:,1];p=np.clip(np.rint(p*(N-1)),0,N-1).astype(int)
 d.line([tuple(p[0]),tuple(p[1])],fill=(222,222,222,150) if count>1 else (255,151,64,255),width=1 if count>1 else 2)
guide=assets/'makehuman-source-uv.png';im.save(guide,optimize=True);manifest['guide']={'sha256':digest(guide.read_bytes()),'bytes':guide.stat().st_size,'file':guide.name}
# One genuine local MakeHuman source example; optional lazy fetch, exact CC0 bytes.
source=(D/'middleage_darkskinned_male_diffuse.png').read_bytes();manifest['example']={**chunk('makehuman-example.png',source),'name':'middleage_darkskinned_male_diffuse.png'}
preview=Image.fromarray(np.uint8(deep));preview.thumbnail((384,384));preview.save(assets/'makehuman-source-preview.jpg',quality=87)
(R/'SkinStudio/makehuman-transfer.json').write_text(json.dumps(manifest,indent=2)+'\n')
