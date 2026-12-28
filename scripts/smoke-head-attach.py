from workflow_nav import go_tab
import os, json, pathlib, struct, base64
from playwright.sync_api import sync_playwright
from browser_save import save_text
pack=pathlib.Path(os.environ.get('POSEL_REAL_HEAD_PACK','/tmp/head-pack.poseheadmesh'))
headless=pathlib.Path(os.environ.get('POSEL_HEADLESS_FIXTURE','/tmp/p13-headless.obj'))
def native(raw):
 assert raw.startswith(b'Nomad Sculpt')
 size,ja,jl,ba,bl=struct.unpack_from('<5Q',raw,16);assert size==len(raw)
 p=json.loads(raw[ja:ja+jl])
 def fields(m,k):d=m[k];return raw[ba+d['offset']:ba+d['offset']+d['length']]
 return p,fields
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 page.on('dialog',lambda d:d.accept());errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(id):page.locator('#'+id).click()
 def attach():
  go_tab(page,'attach')
  chooser=page.get_by_label('Open fitted head mesh');assert chooser.get_attribute('accept') is None
  if page.get_by_label('Confirm headless custom body').count():page.get_by_label('Confirm headless custom body').check()
  with page.expect_file_chooser() as fc:chooser.tap(position={'x':22,'y':20})
  fc.value.set_files({'name':'head.poseheadmesh','mimeType':'application/octet-stream','buffer':pack.read_bytes()})
  page.get_by_label('Expression preview').wait_for(timeout=30000)
 def nom(unified=False,atlas=False,physique=False):
  click('export');assert page.locator('#nomLayer').is_checked() and page.locator('#obj').is_disabled()
  if unified:page.locator('#assemblyMode').select_option('unified')
  if atlas:page.locator('#uvMode').select_option('atlas')
  if physique:page.locator('#nomPhysique').check()
  assert page.locator('#nom').is_enabled(),page.locator('#nomShareStatus').text_content()
  with page.expect_download() as out:click('nom')
  raw=out.value.path().read_bytes();click('closeExport');return raw
 # actual Body pose then attach separately from head
 page.get_by_role('button',name='Wave',exact=True).click()
 attach();page.get_by_label('Head scale').fill('1.1')
 canonical=nom();p0,f0=native(canonical);assert len(p0['meshes'])==2
 assert [m['count_vertex'] for m in p0['meshes']]==[19394,17821]
 assert [m['count_face'] for m in p0['meshes']]==[19338,17662]
 assert [l['name'] for l in p0['meshes'][1]['layers']]==['BODY POSE','EXPRESSION']
 assert [l['name'] for l in p0['meshes'][0]['layers']]==['BODY POSE']
 unified=nom(unified=True);u,uf=native(unified);assert len(u['meshes'])==1
 um=u['meshes'][0];assert (um['count_vertex'],um['count_face'],um['count_uv'])==(37105,37000,38655) and [l['name'] for l in um['layers']]==['BODY POSE','EXPRESSION']
 atlas=nom(unified=True,atlas=True);am,af=native(atlas);assert am['meshes'][0]['count_uv']==38984
 assert uf(um,'vertices')==af(am['meshes'][0],'vertices') and uf(um,'faces')==af(am['meshes'][0],'faces')
 three=nom(unified=True,physique=True);t,tf=native(three);tm=t['meshes'][0]
 assert [l['name'] for l in tm['layers']]==['PHYSIQUE','BODY POSE','EXPRESSION'] and tf(tm,'vertices')==uf(um,'vertices') and tf(tm,'faces_uv')==uf(um,'faces_uv')
 sep=nom(physique=True);sp,sf=native(sep);assert [l['name'] for l in sp['meshes'][1]['layers']]==['PHYSIQUE','BODY POSE','EXPRESSION']
 # Initial neutral body has exactly zero PHYSIQUE offsets; only its nonzero pose layer remains.
 assert [l['name'] for l in sp['meshes'][0]['layers']]==['BODY POSE']
 if os.environ.get('P13_SCREENSHOTS'):page.screenshot(path='/tmp/p13-canonical.png')
 with page.expect_download() as out:click('save')
 saved=out.value.path().read_bytes();j=json.loads(saved);assert j['format']=='PoseLab assembly' and j['placement']['scale']==1.1
 page.get_by_role('button',name='Remove attached head').click();page.locator('#projectFile').set_input_files({'name':'assembled.poselab','mimeType':'application/octet-stream','buffer':saved})
 page.get_by_label('Head scale').wait_for(timeout=30000);assert page.get_by_label('Head scale').input_value()=='1.1'
 assert nom()==canonical
 # headless own body: actual MakeHuman topology trimmed by fixture tool
 page.get_by_role('button',name='Remove attached head').click()
 page.locator('[data-tab=own]').click();page.locator('#ownFile').set_input_files(str(headless))
 page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Mesh imported')",timeout=30000)
 page.locator('#ownScale').fill('84');click('ownWrists');click('ownBind')
 page.wait_for_function("!document.querySelector('#ownBound').hidden || !document.querySelector('#ownAccept').hidden",timeout=120000)
 if page.locator('#ownAccept').is_visible():click('ownAccept')
 page.locator('#ownBound').wait_for(state='visible',timeout=30000)
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Stride',exact=True).click()
 attach();page.get_by_label('Offset Y (cm)').fill('-0.02')
 custom=nom();p1,f1=native(custom)
 assert [m['count_vertex'] for m in p1['meshes']]==[9077,17821] and [m['count_face'] for m in p1['meshes']]==[9052,17662]
 assert [l['name'] for l in p1['meshes'][1]['layers']]==['BODY POSE','EXPRESSION']
 if os.environ.get('P13_SCREENSHOTS'):page.screenshot(path='/tmp/p13-custom.png')
 # original custom geometry remains independently saved; head has exact own topology
 with page.expect_download() as out:click('save')
 saved=out.value.path().read_bytes();j=json.loads(saved);assert j['placement']['custom'] and json.loads(j['body'])['format']=='PoseLab own'
 page.get_by_role('button',name='Remove attached head').click();page.locator('#projectFile').set_input_files({'name':'custom-assembly.poselab','mimeType':'application/octet-stream','buffer':saved})
 page.get_by_label('Head scale').wait_for(timeout=30000)
 assert nom()==custom
 # P59 supports facial detail on the verified separate head of a
 # headless custom body, but never claims an original shared-head fit layer.
 assert page.get_by_label('Separate HEAD FIT layer').count()==0
 go_tab(page,'detail');page.get_by_role('button',name='Happy',exact=True).click()
 refined=json.loads(save_text(page));assert any(refined['placement']['face']) and refined['placement']['custom']
 refined_bytes=nom();rp,rf=native(refined_bytes)
 assert [l['name'] for l in rp['meshes'][1]['layers']]==['BODY POSE','EXPRESSION','FACE DETAIL']
 assert rf(rp['meshes'][0],'vertices')==f1(p1['meshes'][0],'vertices')
 go_tab(page,'attach');page.get_by_role('button',name='Remove attached head').click()
 page.locator('#projectFile').set_input_files({'name':'custom-face-detail.poselab','mimeType':'application/octet-stream','buffer':json.dumps(refined).encode()})
 page.get_by_label('Head scale').wait_for(timeout=30000);assert nom()==refined_bytes
 print('P59 custom headless body unchanged; independent separate FACE DETAIL and exact reopen PASS')
 assert not errors,errors
 print('P13 actual browser: canonical separate body/head seam + custom headless MakeHuman, intact independent topology/layers and exact project restore.')
 b.close()
