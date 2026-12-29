"""Reference-contract v1 fixture using real HairLab GNM guides; not a Sisir.exe capture."""
import json,os,struct,zlib,math,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(tempfile.mkdtemp(prefix='hair-sirbake-'))
def fixture(path,visible,hidden,offset=0):
 def pad(b):return b+b'\0'*(-len(b)%8)
 def chunk(tag,index,p):return struct.pack('<4sIIIQ',tag,index,0,zlib.crc32(p)&0xffffffff,len(p))+pad(p)
 def guide(paths):
  pts=[p for g in paths for p in g['points']]
  nums=[len(g['points']) for g in paths]
  return pad(struct.pack('<II',len(paths),len(pts))+struct.pack('<'+'I'*len(nums),*nums))+b''.join(struct.pack('<fff',p[0]+offset,p[1],p[2]) for p in pts)
 meta={'formatVersion':1,'sisirVersion':'1.3.0','units':'m','upAxis':'y','guideLayers':[{'name':'Visible','visible':True,'folders':[],'curves':len(visible),'chunk':0},{'name':'Hidden','visible':False,'folders':[],'curves':len(hidden),'chunk':1}]}
 data=struct.pack('<8sIIQQ',b'SIRBAKE\0',1,3,0,0)+chunk(b'META',0,json.dumps(meta).encode())+chunk(b'GUID',0,guide(visible))+chunk(b'GUID',1,guide(hidden))
 path.write_bytes(data);return data
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8771/HairLab/?tools=all'));p.wait_for_selector('#loading',state='hidden',timeout=60000)
 def save():
  with p.expect_download() as d:p.locator('#save').click()
  return json.loads(d.value.path().read_text())
 original=save();g=original['guides'][:3]
 source=out/'aligned-reference.sirbake';data=fixture(source,g[:2],g[2:])
 if os.environ.get('SIRBAKE_REFERENCE_READER'):
  import subprocess
  subprocess.check_call(['python',os.environ['SIRBAKE_REFERENCE_READER'],str(source)])
 p.locator('#specialTools').evaluate('(e)=>e.open=true')
 p.locator('#guideSirBake').set_input_files(str(source));p.wait_for_function("document.querySelector('#hint').textContent.includes('Imported 2 visible baked guides')",timeout=30000)
 after=save();assert after['guides'][:len(original['guides'])]==original['guides']
 assert len(after['guides'])==len(original['guides'])+2
 for a,bb in zip(g,after['guides'][-2:]):
  for i in range(1,len(a['points'])):
   assert math.dist([a['points'][i][k]-a['points'][0][k] for k in range(3)],[bb['points'][i][k]-bb['points'][0][k] for k in range(3)])<1e-6
 p.locator('#undo').click();assert save()['guides']==original['guides']
 p.locator('#redo').click();assert save()['guides']==after['guides']
 corrupt=out/'corrupt.sirbake';bad=bytearray(data);bad[60]^=1;corrupt.write_bytes(bad)
 p.locator('#guideSirBake').set_input_files(str(corrupt));p.wait_for_function("document.querySelector('#hint').textContent.includes('checksum')",timeout=30000);assert save()['guides']==after['guides']
 wrong=out/'unaligned.sirbake';fixture(wrong,g[:2],g[2:],offset=.5)
 p.locator('#guideSirBake').set_input_files(str(wrong));p.wait_for_function("document.querySelector('#hint').textContent.includes('anchored')",timeout=30000);assert save()['guides']==after['guides']
 assert not errors,errors
 print('PASS: real GNM aligned guide import, hidden layers skipped, original guides exact, relative curve shape retained, exact Undo/Redo, CRC/unaligned refusal.')
 b.close()
