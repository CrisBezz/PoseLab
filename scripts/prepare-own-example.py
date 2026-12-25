"""Prepare the official CC0 MakeHuman HM08 body-only demonstration mesh.
Only the published helper-hidden body group is copied; the original body
triangles/quads and UV corner order are unchanged. This is a demo asset,
not a transformation applied to user imports.
"""
import gzip,hashlib,pathlib,sys
src=pathlib.Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(src).hexdigest()=='8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c'
v=[];uv=[];faces=[];g=''
for line in src.decode().splitlines():
 a=line.split()
 if not a:continue
 if a[0]=='v':v.append(a[1:4])
 elif a[0]=='vt':uv.append(a[1:3])
 elif a[0]=='g':g=a[1]
 elif a[0]=='f' and g=='body':faces.append([tuple(int(n)-1 for n in x.split('/')[:2]) for x in a[1:]])
vused=sorted({i for f in faces for i,j in f});uused=sorted({j for f in faces for i,j in f})
vm={i:k+1 for k,i in enumerate(vused)};um={i:k+1 for k,i in enumerate(uused)}
assert len(vused)==13380 and len(faces)==13378
out=['# MakeHuman HM08 body-only example, CC0 1.0, pinned a8bc2d54ff0ac92e78ff71431b1023eda42bf482','# Original body surface and UV indices remapped only to omit hidden construction helpers.','o MakeHuman_HM08_body']
out+=['v '+' '.join(v[i]) for i in vused];out+=['vt '+' '.join(uv[i]) for i in uused];out+=['g body'];out+=['f '+' '.join(f'{vm[i]}/{um[j]}' for i,j in f) for f in faces]
text=('\n'.join(out)+'\n').encode()
path=pathlib.Path(__file__).resolve().parents[1]/'Studio/assets/own-example.obj.gz'
path.write_bytes(gzip.compress(text,compresslevel=6,mtime=0));print('example raw',hashlib.sha256(text).hexdigest(),'gzip',hashlib.sha256(path.read_bytes()).hexdigest(),path.stat().st_size)
