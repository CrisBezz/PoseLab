"""Actual imported posed meshes: real local rendering, MediaPipe, 3D fit, bind."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from browser_save import save_text
import os,json,re,tempfile,struct,base64
with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def wait_status(pattern,timeout=120000):
  page.wait_for_function('(p)=>new RegExp(p).test(document.querySelector("#ownStatus").textContent)',arg=pattern,timeout=timeout)
  return page.locator('#ownStatus').inner_text()
 def bind():
  click('ownBind');page.wait_for_function("!document.querySelector('#ownBound').hidden||!document.querySelector('#ownAccept').hidden||document.querySelector('#ownStatus').textContent.includes('too far')",timeout=60000)
  if page.locator('#ownAccept').is_visible():click('ownAccept')
  assert page.locator('#ownBound').is_visible(),page.locator('#ownStatus').inner_text()
 def native(layer=False):
  click('export');page.locator('#nomLayer').set_checked(layer)
  with page.expect_download() as dl:click('nom')
  data=Path(dl.value.path()).read_bytes();click('closeExport');return data
 def mesh_vertices(data):
  j,l,bo,_=struct.unpack_from('<4Q',data,24);meta=json.loads(data[j:j+l])['meshes'][0];v=meta['vertices'];return data[bo+v['offset']:bo+v['offset']+v['length']]
 page.locator('[data-tab=own]').click();click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')")
 click('ownWrists');bind();base=save(real=True)
 # Make two independently-topologized, articulated source specimens from the
 # actual P5 MakeHuman rig and real NOM export, not supplied detector landmarks.
 fixtures=[]
 for name in ['Wave','Stride']:
  page.locator('[data-tab=pose]').click();page.get_by_role('button',name=name,exact=True).click()
  posed=native();f=Path(folder)/(name+'.nom');f.write_bytes(posed);fixtures.append((name,f,mesh_vertices(posed)))
 for name,f,source in fixtures:
  page.locator('[data-tab=own]').click();page.locator('#ownFile').set_input_files(str(f))
  wait_status('Mesh imported');before=save();assert before['binding'] is None and base64.b64decode(before['mesh']['positions'])==source
  click('ownAutoPose');msg=wait_status(r'Auto fit: (\d+/12 body joints|.*(?:kept|change made|unavailable|orientation|too far|usable))')
  print(name,msg,flush=True)
  match=re.search(r'(\d+)/12 body joints.*?(\d+)% → (\d+)%',msg);assert match,msg
  count,old,new=map(int,match.groups());assert count>=10 and new>old+5
  fitted=save();assert fitted['driver']['rotations']!=before['driver']['rotations'];assert fitted['mesh']==before['mesh'] and fitted['binding'] is None
  click('undo');assert save()==before;click('redo');assert save()==fitted
  # A fitted pose can bind the original posed source without reposing it.
  bind();bound=save();assert bound['mesh']==before['mesh'] and bound['binding']['report']['coverage']>.80
  assert mesh_vertices(native())==source
  page.locator('[data-tab=pose]').click();page.get_by_role('button',name='A Pose',exact=True).click();assert mesh_vertices(native(True))!=source
 # Refusal: nonhuman block is a valid static mesh, but not a character.
 page.locator('[data-tab=own]').click()
 cube=Path(folder)/'block.obj';cube.write_text('v -1 0 -1\nv 1 0 -1\nv 1 2 -1\nv -1 2 -1\nv -1 0 1\nv 1 0 1\nv 1 2 1\nv -1 2 1\nf 1 4 3 2\nf 5 6 7 8\nf 1 2 6 5\nf 3 4 8 7\nf 1 5 8 4\nf 2 3 7 6\n')
 page.locator('#ownFile').set_input_files(str(cube));wait_status('Mesh imported')
 prior=save();click('ownAutoPose');msg=wait_status(r'Auto fit: (Unable to detect|Not enough|Estimated pose did not improve|Detected pose is too far)')
 print('Non-character rejected:',msg,flush=True);assert save()==prior
 click('ownAutoPose');click('ownCancelWork');wait_status('Cancelled');assert save()==prior
 assert not errors,errors
 print('PoseLab auto-fit browser PASS: two posed meshes, exact Undo/Redo and source bind, native posed layers, refusal and cancellation.',flush=True)
 b.close()
