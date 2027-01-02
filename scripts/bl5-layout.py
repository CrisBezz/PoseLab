# Read Blender's own 64-bit little-endian SDNA schema for a pinned native template.
import struct,json,re,pathlib,hashlib,gzip
p=pathlib.Path('/tmp/bl5/template.blend');data=p.read_bytes();assert data[:12]==b'BLENDER-v403'
blocks=[];i=12
while i<len(data):
 c,l,a,d,n=struct.unpack_from('<4siQii',data,i);blocks.append((c,l,a,d,n,i+24));i+=24+l
 if c==b'ENDB':break
dna=next(b for b in blocks if b[0]==b'DNA1');x=data[dna[-1]:dna[-1]+dna[1]]
def u32(i):return struct.unpack_from('<I',x,i)[0]
def u16(i):return struct.unpack_from('<H',x,i)[0]
def names(i):
 n=u32(i);i+=4;r=[]
 for j in range(n):
  e=x.index(0,i);r.append(x[i:e].decode());i=e+1
 return r,(i+3)//4*4
assert x[:8]==b'SDNANAME';ns,i=names(8);assert x[i:i+4]==b'TYPE';ts,i=names(i+4);assert x[i:i+4]==b'TLEN';i+=4;lens=[u16(i+j*2) for j in range(len(ts))];i=(i+len(ts)*2+3)//4*4;assert x[i:i+4]==b'STRC';n=u32(i+4);i+=8
structs=[]
for _ in range(n):
 t,nf=u16(i),u16(i+2);i+=4;off=0;fields={}
 for j in range(nf):
  ft,fn=u16(i),u16(i+2);i+=4;name=ns[fn];cnt=1
  for k in re.findall(r'\[(\d+)\]',name):cnt*=int(k)
  size=(8 if '*' in name else lens[ft])*cnt
  fields[re.split(r'\[',name.replace('*',''))[0]]=(off,size,ts[ft]);off+=size
 assert off==lens[t],(ts[t],off,lens[t]);structs.append((ts[t],fields))
byname=dict(structs);addr={b[2]:b for b in blocks if b[2]}
def fields(b):return structs[b[3]][1]
def field(b,n):return b[-1]+fields(b)[n][0]
def ptr(b,n):return struct.unpack_from('<Q',data,field(b,n))[0]
def string(b,n):return data[field(b,n):field(b,n)+fields(b)[n][1]].split(b'\0')[0].decode()
# Source native pointers are never invented or moved; only bounded scalar fields are patched.
meta=json.load(open('/tmp/bl5/bones.json')); source=json.load(open('/tmp/bl5/base.json')); bm={string(b,'name'):b for b in blocks if structs[b[3]][0]=='Bone' and b[4]==1};pm={string(b,'name'):b for b in blocks if structs[b[3]][0]=='bPoseChannel' and b[4]==1};keys={string(b,'name'):addr[ptr(b,'data')] for b in blocks if structs[b[3]][0]=='KeyBlock'}
assert len(bm)==len(pm)==152 and len(keys)==3
layout={'version':1,'size':len(data),'sha256':hashlib.sha256(data).hexdigest(),'vertCount':37105,'physique':keys['Physique'][-1],'expression':keys['Expression'][-1],'basis':keys['Basis'][-1],'bones':[]}
for x in meta:
 b=bm[x['name']];pc=pm[x['name']];r={k:x[k] for k in ['name','control','parent','mat','length']}
 c=x['control']; child=[j for j,p in enumerate(source['parents']) if p==c]; r['lengthTarget']=max(child,key=lambda j:sum((source['jBind'][j*3+k]-source['jBind'][c*3+k])**2 for k in range(3))) if child else source['parents'][c];r['lengthScale']=1 if child else .45
 if len(layout['bones'])>=64:r['lengthTarget']=-1
 r['bone']={k:field(b,k) for k in ['head','tail','arm_head','arm_tail','arm_mat','length']}
 r['pose']={k:field(pc,k) for k in ['loc','quat','pose_mat','pose_head','pose_tail','chan_mat']}
 layout['bones'].append(r)
# Validate actual template key data lengths and relative links.
assert all(b[1]==37105*12 for b in keys.values())
root=pathlib.Path('Studio/assets')
packed=gzip.compress(data,compresslevel=6,mtime=0);layout['chunks']=[]
for i in range(0,len(packed),960000):
 name=f'blend-template-{i//960000:02}.bin';part=packed[i:i+960000];(root/name).write_bytes(part);layout['chunks'].append({'name':name,'bytes':len(part),'sha256':hashlib.sha256(part).hexdigest()})
(root/'blend-template.json').write_text(json.dumps(layout,separators=(',',':'))+'\n')
print('template compressed:',len(packed),'chunks',len(layout['chunks']))
