import struct,subprocess,zlib,hashlib,pathlib,json,os
root=pathlib.Path(os.environ.get('SKINSTUDIO_INPUT_DIR','/tmp/skin-night')).resolve();root.mkdir(parents=True,exist_ok=True);url='https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip'; data={}
if not (root/'tail.bin').exists(): (root/'tail.bin').write_bytes(subprocess.check_output(['curl','-fsSL','--max-time','120','-r','-65536',url]))
b=(root/'tail.bin').read_bytes();p=b.find(b'PK\x01\x02')
for _ in range(517):
 t=struct.unpack_from('<4s6H3L5H2L',b,p); n,x,c=t[10:13]; name=b[p+46:p+46+n].decode();p+=46+n+x+c
 if not ((name.startswith(('skins/young_caucasian_female/','skins/middleage_african_male/')) and name.endswith(('.png','.mhmat'))) or name=='packs/makehuman_system_assets.json'):continue
 start=t[-1];end=start+30+n+100+t[8]-1; out=root/pathlib.Path(name).name
 if not out.exists():
  span=subprocess.check_output(['curl','-fsSL','--max-time','120','--retry','1','-r',f'{start}-{end}',url]);
  assert len(span)==end-start+1,(len(span),end-start+1)
  assert span[:4]==b'PK\x03\x04'; a,x=struct.unpack_from('<HH',span,26); comp=span[30+a+x:30+a+x+t[8]]; raw=zlib.decompress(comp,-15); assert len(raw)==t[9] and zlib.crc32(raw)==t[7];out.write_bytes(raw)
 data[name]={'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'bytes':out.stat().st_size,'file':out.name};print(name,data[name],flush=True)
(root/'sources.json').write_text(json.dumps(data,indent=2))
