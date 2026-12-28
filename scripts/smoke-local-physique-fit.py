"""Actual private photo fitting, optional local refinement, exact pose and exports."""
import json,os,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_save import save_text
fixture=os.environ.get('POSEL_LOCAL_FIT_FIXTURE','/tmp/p52-fit-fixture')
config=json.loads(Path(fixture+'.json').read_text())
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8952')
offline=os.environ.get('POSEL_LOCAL_FIT_OFFLINE')=='1'
if offline:
 from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
 from functools import partial
 import threading
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
 threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 if offline:
  page.locator('#workspace').click();page.locator('#prepareOffline').click();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
  page.close();server.shutdown();server.server_close();ctx.set_offline(True)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000);assert '/offline/' in page.url
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def open_fit():
  page.locator('[data-stage=shape]').tap();page.get_by_role('button',name='Match physique from photos · beta').tap()
 def load_files():
  for i,v in enumerate(['front','side']):
   page.get_by_label(v.capitalize()+' Files',exact=True).set_input_files(fixture+'-'+v+'.png')
   page.wait_for_function("(i)=>document.querySelectorAll('.physique-fit-card p')[i].textContent.startsWith('Silhouette ready')",arg=i,timeout=30000)
  page.get_by_label('Reference pose').select_option(config['pose']);page.get_by_label('Side reference direction').select_option('right');page.get_by_label('Character height (cm)').fill(str(config['height']))
 def fit():
  page.get_by_role('button',name='Fit physique',exact=True).tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=180000)
  text=page.locator('.fit-status').inner_text();print(text,flush=True);assert page.get_by_role('button',name='Apply fitted physique').is_enabled()
  return text
 page.get_by_role('button',name='Wave',exact=True).tap();page.get_by_label('X',exact=True).fill('0.08');original=save(True)
 open_fit();load_files();assert not page.get_by_label('Refine with local body sculpt').is_checked();fit();page.get_by_role('button',name='Apply fitted physique').tap()
 normal=save();assert normal['version']==2 and normal['rotations']==original['rotations']
 click('undo');assert save()==original
 open_fit();load_files();page.get_by_label('Refine with local body sculpt').check()
 text=fit();assert 'Local refinement improved realistic fit' in text and 'Applying enters Stylised mode' in text
 # Local settings travel with the explicitly saved private references.
 with page.expect_download() as d:page.get_by_role('button',name='Save references',exact=True).tap()
 ref=Path(d.value.path()).read_bytes()
 page.get_by_role('button',name='Review full silhouette').click();page.wait_for_selector('.fit-comparison-dialog',timeout=10000);page.screenshot(path='/tmp/p52-fit-review.png');page.locator('.fit-comparison-dialog').get_by_role('button',name='Back to fit',exact=True).click()
 page.get_by_role('button',name='Apply fitted physique').tap();local=save()
 assert local['version']==4 and local['identity']==normal['identity'] and local['rotations']==original['rotations'] and local['translation']==original['translation'] and local['expression']==original['expression']
 assert sum(abs(x)>1e-6 for x in local['localShape'][:11])>1 and not any(local['localShape'][11:])
 click('undo');assert save()==original;click('redo');assert save()==local
 page.locator('#projectFile').set_input_files({'name':'FittedLocal.poselab','mimeType':'application/octet-stream','buffer':json.dumps(local).encode()});page.wait_for_function("document.querySelector('#notice').textContent.includes('Project loaded')",timeout=30000);assert save(True)==local
 click('export');page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as d:click('nom')
 data=Path(d.value.path()).read_bytes();j,l,_,_=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0]
 assert (m['count_vertex'],m['count_face'])==(37105,37000);assert [x['name'] for x in m['layers']]==['PHYSIQUE','BODY POSE']
 click('closeExport')
 # Refit is available with an existing local result when the underlying
 # GNM coefficients are normal-range. Cancel leaves the previous shape exact.
 open_fit();assert page.get_by_label('Refine with local body sculpt').is_checked();assert 'previous local sculpt is preserved until Apply' in page.locator('.physique-fit-dialog').inner_text()
 page.locator('.physique-fit-dialog').get_by_role('button',name='Close',exact=True).click();assert save()==local
 open_fit();load_files();page.get_by_label('Refine with local body sculpt').uncheck();fit();page.get_by_role('button',name='Apply fitted physique').tap();plain=save();assert plain['version']==2 and 'localShape' not in plain;click('undo');assert save()==local
 # Open the original normal state, reopen references and verify option.
 page.locator('#projectFile').set_input_files({'name':'Original.poselab','mimeType':'application/octet-stream','buffer':json.dumps(original).encode()});page.wait_for_function("document.querySelector('#notice').textContent.includes('Project loaded')",timeout=30000)
 open_fit();page.get_by_label('Open reference set').set_input_files({'name':'Local.poserefs','mimeType':'application/octet-stream','buffer':ref});page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Reference set restored')",timeout=30000);assert page.get_by_label('Refine with local body sculpt').is_checked();fit()
 page.get_by_role('button',name='Apply fitted physique').tap();assert save()==local
 page.locator('#projectFile').set_input_files({'name':'Original.poselab','mimeType':'application/octet-stream','buffer':json.dumps(original).encode()});page.wait_for_function("document.querySelector('#notice').textContent.includes('Project loaded')",timeout=30000)
 open_fit();page.get_by_label('Refine with local body sculpt').check();page.get_by_role('button',name='Try sample turnaround',exact=True).tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000);assert not page.get_by_label('Refine with local body sculpt').is_checked();page.get_by_role('button',name='Try local sculpt sample',exact=True).tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample: genuine GNM')",timeout=30000);assert page.get_by_label('Refine with local body sculpt').is_checked();assert 'Local refinement improved realistic fit' in fit();page.get_by_role('button',name='Apply fitted physique').tap();assert save()['version']==4
 assert not errors,errors
 print('Default-off realistic fit unchanged, local exact GNM base identity, pose/root/expression preserved, reference settings roundtrip, actual NOM layers and project/Undo/Redo PASS.',flush=True)
 b.close()
