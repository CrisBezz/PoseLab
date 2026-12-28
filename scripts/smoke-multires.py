"""Actual touch-first multires import + posing, full native exports and project reopen."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import ctypes,json,os,struct,tempfile,numpy as np
from browser_save import save_text
P1=Path(os.environ.get('POSEL_MULTI_L1','/tmp/multi1.nom'))
P2=Path(os.environ.get('POSEL_MULTI_L2','/tmp/multi2.nom'))
REF=os.environ.get('POSEL_MULTI_REF')
UNTAGGED=os.environ.get('POSEL_MULTI_UNTAGGED')
P3=os.environ.get('POSEL_MULTI_L3')
URL=os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/')
offline=os.environ.get('POSEL_MULTI_OFFLINE')=='1'
if offline:
 from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
 from functools import partial
 from threading import Thread
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
 Thread(target=server.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{server.server_port}/Studio/'

def native(raw):
 jo,jl,bo,bl=struct.unpack_from('<4Q',raw,24);m=json.loads(raw[jo:jo+jl])['meshes'][0]
 def field(e,dtype,dim):
  b=raw[bo+e['offset']:bo+e['offset']+e['length']]
  if e.get('lz4'):
   lz=ctypes.CDLL('liblz4.so.1');lz.LZ4_decompress_safe.argtypes=[ctypes.c_void_p,ctypes.c_void_p,ctypes.c_int,ctypes.c_int];parts=[];at=0
   while at<len(b):
    un,co=struct.unpack_from('<II',b,at);at+=8;out=ctypes.create_string_buffer(un);assert lz.LZ4_decompress_safe(b[at:at+co],out,co,un)==un;parts.append(out.raw);at+=co
   b=b''.join(parts)
  return np.frombuffer(b,dtype=dtype).reshape(-1,dim)
 return m,field
with tempfile.TemporaryDirectory() as td,sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(URL);page.wait_for_selector('body[data-ready=true]',timeout=360000)
 if offline:
  page.locator('#workspace').click();page.locator('#prepareOffline').click();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=360000)
  page.close();server.shutdown();server.server_close();ctx.set_offline(True)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.goto(URL);page.wait_for_selector('body[data-ready=true]',timeout=360000);assert '/offline/' in page.url
  print('Disconnected prepared Studio reopened',page.url,flush=True)

 def click(id):page.locator('#'+id).click()
 def wait_ready(level):
  try:page.wait_for_function('(l)=>document.querySelector("#ownStatus")?.textContent.includes("Verified Level "+l)',arg=level,timeout=360000)
  except:print('status',page.locator('#ownStatus').inner_text(),errors,flush=True);raise
 def choose(path,level,reference=None):
  page.locator('[data-tab=own]').click()
  if not page.locator('#ownMultiPanel').evaluate('(e)=>e.open'):page.locator('#ownMultiPanel > summary').click()
  page.locator('#ownMultiFile').set_input_files(str(path))
  if reference:page.locator('#ownMultiRefFile').set_input_files(str(reference))
  click('ownMultiOpen');wait_ready(level)
  assert page.locator('#ownMultiBound').is_visible() and '37,105' in page.locator('#ownCounts').inner_text()
 def export():
  click('export')
  try:page.wait_for_selector('#nomPreparedSummary',state='visible',timeout=360000)
  except:print('export status',page.locator('#nomShareStatus').inner_text(),errors);raise
  assert page.locator('#obj').is_disabled() and page.locator('#glb').is_disabled()
  with page.expect_download(timeout=360000) as dl:click('nom')
  raw=Path(dl.value.path()).read_bytes();click('closeExport');return raw
 def wave():
  page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click()
 def check(source,raw,count):
  m,a=native(source.read_bytes());n,f=native(raw)
  assert n['count_vertex']==count and n['count_face']==m['count_face']
  assert np.array_equal(a(m['faces'],'<i4',4),f(n['faces'],'<i4',4))
  assert np.array_equal(a(m['faces_uv'],'<i4',4),f(n['faces_uv'],'<i4',4))
  assert np.array_equal(a(m['uvs'],'<f4',2),f(n['uvs'],'<f4',2))
  for l in m['layers']:
   if l['name'] in ['BODY POSE','POSE','PoseLab GNM INDEX v1 - DO NOT EDIT'] or not l.get('offsets'):continue
   out=next(x for x in n['layers'] if x['name']==l['name'])
   assert np.array_equal(a(l['offsets'],'<f4',3),f(out['offsets'],'<f4',3))
  pose=next(l for l in n['layers'] if l['name']=='BODY POSE');v=f(n['vertices'],'<f4',3);delta=f(pose['offsets'],'<f4',3)
  assert np.max(abs(v-delta-a(m['vertices'],'<f4',3)))<2e-6 and np.max(abs(delta))>.15
  assert n['layers'][-1]['factor']==0 and n['layers'][-1]['visible'] is False
  print('browser native',count,'vertices exact topology, UV and sculpt layers, pose zero endpoint',flush=True)
 if os.environ.get('POSEL_MULTI_ONLY_L3')!='1':
  page.locator('[data-stage=shape]').click();click('stylisedMode')
  page.locator('summary').filter(has_text='Measurement sliders').filter(has_not_text='Facial').click()
  chest=page.get_by_label('Chest projection',exact=True);chest.fill(str(float(chest.input_value())+1.5));prior=json.loads(save_text(page));assert prior['version']==4 and any(prior['localShape'])
  page.locator('[data-tab=own]').click()
  page.locator('#ownMultiPanel > summary').click()
  with page.expect_download(timeout=120000) as base_download:click('ownMultiBase')
  base_raw=Path(base_download.value.path()).read_bytes();base_meta,_=native(base_raw)
  assert base_meta['count_vertex']==37105 and base_meta['layers'][-1]['name']=='PoseLab GNM INDEX v1 - DO NOT EDIT' and base_meta['layers'][-1]['factor']==0
  print('Character · recoverable Artist Base download contains hidden tag',flush=True)
  choose(P1,1);assert 'INDEX tag found' in page.locator('#ownMultiCheck').inner_text();wave();raw1=export();check(P1,raw1,148199)
  page.locator('[data-tab=own]').click();click('ownReturn');assert json.loads(save_text(page))==prior
  print('Return to GNM restores exact previous local sculpt without normalization',flush=True)
  choose(P2,2,REF);wave();raw2=export();check(P2,raw2,592387)
  click('workspace');page.locator('#workspaceProjectName').fill('Level 2 Artist');click('closeWorkspace')
  with page.expect_download(timeout=360000) as dl:click('save')
  project=Path(td)/dl.value.suggested_filename;dl.value.save_as(str(project));assert project.read_bytes().startswith(b'PoseLab multires')
  page.locator('[data-tab=own]').click();click('ownMultiRestore')
  page.locator('#projectFile').set_input_files(str(project));wait_ready(2)
  raw3=export();assert raw3==raw2
  if UNTAGGED:
   source=Path(UNTAGGED);choose(source,2);assert 'No INDEX tag' in page.locator('#ownMultiCheck').inner_text();assert 'original UV / oriented topology' in page.locator('#ownStatus').inner_text()
   wave();recovered=export();check(source,recovered,592387)
   m1,f1=native(recovered);m2,f2=native(raw2);assert np.array_equal(f1(m1['vertices'],'<f4',3),f2(m2['vertices'],'<f4',3));assert np.array_equal(f1(m1['layers'][-1]['offsets'],'<f4',3),f2(m2['layers'][-1]['offsets'],'<f4',3))
   print('Untouched UV hierarchy recovers exact untagged sculpt and regenerated INDEX',flush=True)
   # An invalid candidate reference can be cleared without replacing the rig.
   page.locator('[data-tab=own]').click()
   page.locator('#ownMultiRefFile').set_input_files(str(P2))
   page.wait_for_function("document.querySelector('#ownMultiRefCheck').textContent.includes('Choose a Level 1')")
   assert page.locator('#ownMultiOpen').is_disabled();click('ownMultiRefClear');assert page.locator('#ownMultiOpen').is_enabled()
   assert page.locator('#ownMultiBound').is_visible()
 if P3:
  if os.environ.get('POSEL_MULTI_ONLY_L3')!='1':del raw1,raw2,raw3
  P3=Path(P3);no_tag=os.environ.get('POSEL_MULTI_NO_TAG')=='1';choose(P3,3,None if no_tag else P1)
  if no_tag:assert 'No INDEX tag' in page.locator('#ownMultiCheck').inner_text() and 'original UV / oriented topology' in page.locator('#ownStatus').inner_text()
  wave();raw=export();check(P3,raw,2368763)
  with page.expect_download(timeout=360000) as dl:click('save')
  project=Path(td)/'Level3.poselab';dl.value.save_as(str(project));assert project.stat().st_size>P3.stat().st_size
  # Free the old high-res worker before re-opening the project.
  page.locator('[data-tab=own]').click();click('ownReturn')
  page.locator('#projectFile').set_input_files(str(project));wait_ready(3)
  assert export()==raw
  del raw
  if os.environ.get('POSEL_MULTI_MEMORY_GUARD')=='1':
   page.locator('[data-tab=own]').click()
   if not page.locator('#ownMultiPanel').evaluate('(e)=>e.open'):page.locator('#ownMultiPanel > summary').click()
   page.locator('#ownMultiFile').set_input_files(str(P3));click('ownMultiOpen')
   page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Return to GNM before opening another')")
   assert page.locator('#ownMultiBound').is_visible()
 # Bad source has no effect on existing scene. Verify project remains high.
 page.locator('[data-tab=own]').click();page.locator('#ownMultiFile').set_input_files({'name':'invalid.nom','mimeType':'application/octet-stream','buffer':b'bad'})
 page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('NOM v7')")
 assert page.locator('#ownMultiOpen').is_disabled() and page.locator('#ownMultiBound').is_visible()
 assert not errors,errors
 print('Multires browser PASS: actual native bytes, saved/reopened exact pose and invalid import preservation',flush=True)
 b.close()
