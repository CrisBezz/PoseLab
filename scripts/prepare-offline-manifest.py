"""Generate the complete release-specific runtime manifest from shipped assets."""
import hashlib,json,pathlib,re,sys
root=pathlib.Path(__file__).resolve().parents[1]/'Studio'
release=re.search(r'Studio · (P\d+\.\d+)',(root/'index.html').read_text()).group(1)
assets=[]
for p in sorted(root.rglob('*')):
    if not p.is_file() or p.name in ('offline-sw.js','offline-manifest.json') or p.suffix.lower() in ('.md','.txt'):
        continue
    b=p.read_bytes()
    assets.append(dict(path=p.relative_to(root).as_posix(),bytes=len(b),sha256=hashlib.sha256(b).hexdigest()))
out=json.dumps(dict(release=release,assets=assets),separators=(',',':'))+'\n'
p=root/'offline-manifest.json'
if '--check' in sys.argv:
    assert p.read_text()==out, 'offline manifest is stale'
else:
    p.write_text(out)
print(release, len(assets),sum(a['bytes'] for a in assets))
