"""Actual local ML and adaptive limb-length fit on independently tessellated GNM."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from browser_save import save_text
import os,json,re,struct,base64,tempfile
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
fixture=os.environ.get('POSEL_PROPORTION_FIXTURE','/tmp/p60-stylised.obj')
with tempfile.TemporaryDirectory() as folder,sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def wait_status(pattern,timeout=120000):
  page.wait_for_function('(p)=>new RegExp(p).test(document.querySelector("#ownStatus").textContent)',arg=pattern,timeout=timeout)
  return page.locator('#ownStatus').inner_text()
 def native(layer=False):
  click('export');page.locator('#nomLayer').set_checked(layer)
  with page.expect_download() as dl:click('nom')
  data=Path(dl.value.path()).read_bytes();click('closeExport');return data
 def mesh_vertices(data):
  j,l,bo,_=struct.unpack_from('<4Q',data,24);meta=json.loads(data[j:j+l])['meshes'][0];v=meta['vertices'];return data[bo+v['offset']:bo+v['offset']+v['length']]
 page.locator('[data-tab=own]').click();page.locator('#ownFile').set_input_files(fixture)
 wait_status('Mesh imported');before=save();assert before['binding'] is None
 print('Imported fixture',page.locator('#ownCounts').inner_text(),flush=True)
 click('ownAutoProportions');msg=wait_status(r'Auto fit (lengths: \d+ observed|: (?:Unable|Not enough|Limb-length|Detected|Estimated))|Auto fit: (?:Unable|Not enough|Limb-length|Detected|Estimated)')
 print('Adaptive ML',msg,flush=True)
 assert 'observed limb segments' in msg,msg
 fitted=save();assert fitted['driver']['rotations']!=before['driver']['rotations'] and fitted['mesh']==before['mesh'] and fitted['binding'] is None and fitted['fitOffsets']!=before.get('fitOffsets')
 click('undo');assert save()==before;click('redo');assert save()==fitted
 print('Exact pose/length Undo/Redo',flush=True)
 click('ownBind');page.wait_for_function("!document.querySelector('#ownBound').hidden||!document.querySelector('#ownAccept').hidden||document.querySelector('#ownStatus').textContent.includes('too far')",timeout=180000)
 if page.locator('#ownAccept').is_visible():click('ownAccept')
 assert page.locator('#ownBound').is_visible(),page.locator('#ownStatus').inner_text()
 bound=save(real=True);assert bound['mesh']==before['mesh'] and bound['binding']['report']['coverage']>.80
 source=base64.b64decode(before['mesh']['positions']);assert mesh_vertices(native())==source
 print('Bound original source, coverage',bound['binding']['report']['coverage'],flush=True)
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='A Pose',exact=True).click()
 moved=native(True);assert mesh_vertices(moved)!=source
 posed=save(real=True);file=Path(folder)/'adaptive.poselab';file.write_text(json.dumps(posed))
 page.locator('#projectFile').set_input_files(str(file));page.wait_for_function("document.querySelector('#ownStatus')?.textContent.includes('project loaded')",timeout=180000);assert save()==posed
 print('Posed native layer and bound project reopen exact',flush=True)
 page.locator('[data-tab=own]').click();cube=Path(folder)/'block.obj';cube.write_text('v -1 0 -1\nv 1 0 -1\nv 1 2 -1\nv -1 2 -1\nv -1 0 1\nv 1 0 1\nv 1 2 1\nv -1 2 1\nf 1 4 3 2\nf 5 6 7 8\nf 1 2 6 5\nf 3 4 8 7\nf 1 5 8 4\nf 2 3 7 6\n')
 page.locator('#ownFile').set_input_files(str(cube));wait_status('Mesh imported')
 prior=save();click('ownAutoProportions');msg=wait_status(r'Auto fit: (Unable to detect|Not enough|Limb-length estimate|Detected pose is too far)')
 print('Non-character rejected:',msg,flush=True);assert save()==prior
 click('ownAutoProportions');click('ownCancelWork');wait_status('Cancelled');assert save()==prior
 assert not errors,errors
 print('P60 browser PASS: actual five-view ML, original source bind, exact Undo/Redo/project, new pose and NOM layer, refusal and cancellation.',flush=True)
 b.close()
