"""Seal the actual HairLab local dependency graph, including exact query pins."""
import pathlib,re,json,hashlib,posixpath,sys
root=pathlib.Path(__file__).resolve().parents[1]
base=root/'HairLab'
html=(base/'index.html').read_text()
release=re.search(r'HairLab (H\d+\.\d+)',html).group(1)
pending=['index.html','hair.css?v='+release,'hair.js?v='+release,'gnm-head.bin.gz?v=H2.0','../Studio/assets/poselab-icon-192.png','../Studio/vendor/three.module.js']
seen={}
while pending:
 url=pending.pop()
 if url in seen:continue
 file=(base/url.split('?')[0]).resolve()
 assert file.is_relative_to(root),url
 b=file.read_bytes()
 seen[url]=dict(path=url,bytes=len(b),sha256=hashlib.sha256(b).hexdigest())
 if file.suffix=='.js':
  for match in re.finditer(r'''(?:from\s*|import\s*)['"](\.{1,2}/[^'"]+)['"]''',b.decode()):
   pending.append(posixpath.normpath(posixpath.join(posixpath.dirname(url),match.group(1))))
out=json.dumps(dict(release=release,assets=[seen[k] for k in sorted(seen)]),separators=(',',':'))+'\n'
p=base/'hair-offline-manifest.json'
if '--check' in sys.argv:assert p.read_text()==out
else:p.write_text(out)
print(release,len(seen),sum(a['bytes'] for a in seen.values()))
