"""Actual touch-first known-pose sample, edit landmarks, fit and exact pose retention."""
import json,os,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_save import save_text
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8957')
offline=os.environ.get('POSEL_POSED_FIT_OFFLINE')=='1'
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
  page.locator('#workspace').tap();page.locator('#prepareOffline').tap();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
  page.close();server.shutdown();server.server_close();ctx.set_offline(True)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000);assert '/offline/' in page.url
 def btn(name):return page.get_by_role('button',name=name,exact=True)
 def save(real=False):return json.loads(save_text(page,real=real))
 btn('Wave').tap();page.get_by_label('X',exact=True).fill('0.08');original=save(True)
 page.locator('[data-stage=shape]').tap();btn('Match physique in current pose · beta').tap();assert not btn('Fit known-pose physique').is_enabled()
 btn('Try known-pose sample').tap();page.wait_for_function("document.querySelector('#posedPhysiqueDialog .fit-status').textContent.startsWith('Real GNM sample')",timeout=90000)
 assert btn('Fit known-pose physique').is_enabled()
 # Actual landmark editor touch opens, modifies draft, cancels without data loss.
 btn('Edit front joint centres').tap()
 page.get_by_label('Joint centre to place').select_option('left_elbow')
 page.get_by_label('Front anatomical landmark canvas').tap(position={'x':120,'y':120})
 btn('Cancel').tap();assert btn('Fit known-pose physique').is_enabled()
 # A real edited subset stays calibratable; selective omission is supported.
 btn('Edit side joint centres').tap();page.get_by_label('Joint centre to place').select_option('left_hand');btn('Clear selected').tap();btn('Use landmarks').tap()
 assert '11 / 12 marked' in page.locator('#posedPhysiqueDialog .physique-fit-card').nth(1).inner_text()
 page.get_by_label('Estimate separate reference pose').check();assert not btn('Fit known-pose physique').is_enabled();page.get_by_label('Estimate separate reference pose').uncheck();assert btn('Fit known-pose physique').is_enabled()
 btn('Fit known-pose physique').tap();page.wait_for_function("document.querySelector('#posedPhysiqueDialog .fit-status').textContent.startsWith('Outline')",timeout=180000)
 print(page.locator('#posedPhysiqueDialog .fit-status').inner_text());assert btn('Apply fitted physique (keep pose)').is_enabled()
 btn('Review full silhouette').tap();assert page.locator('.fit-comparison-dialog').is_visible();page.get_by_label('Comparison reference view').select_option('1');page.get_by_role('button',name='Back to fit').tap()
 btn('Apply fitted physique (keep pose)').tap()
 fitted=save();assert fitted['identity']!=original['identity'];assert fitted['rotations']==original['rotations'] and fitted['translation']==original['translation'] and fitted['expression']==original['expression']
 page.locator('#undo').tap();assert save()==original
 page.locator('#redo').tap();assert save()==fitted
 page.locator('#export').tap();page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as d:page.locator('#nom').tap()
 data=Path(d.value.path()).read_bytes();j,l,_,_=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0]
 assert (m['count_vertex'],m['count_face'])==(37105,37000);assert [x['name'] for x in m['layers']]==['PHYSIQUE','BODY POSE']
 page.locator('#closeExport').tap();page.locator('#undo').tap();assert save()==original
 # Different reference-only pose: actual current scene remains A-pose.
 page.locator('[data-stage=pose]').tap();btn('A Pose').tap();page.get_by_label('X',exact=True).fill('0.03');base=save()
 page.locator('[data-stage=shape]').tap();btn('Match physique in current pose · beta').tap();btn('Try different-pose sample').tap()
 page.wait_for_function("document.querySelector('#posedPhysiqueDialog .fit-status').textContent.startsWith('Real GNM sample in different')",timeout=90000)
 assert page.get_by_label('Estimate separate reference pose').is_checked()
 btn('Fit known-pose physique').tap();page.wait_for_function("document.querySelector('#posedPhysiqueDialog .fit-status').textContent.startsWith('Estimated reference-only pose frozen')",timeout=180000)
 print(page.locator('#posedPhysiqueDialog .fit-status').inner_text());assert btn('Apply fitted physique (keep pose)').is_enabled()
 btn('Apply fitted physique (keep pose)').tap();different=save();assert different['identity']!=base['identity'];assert different['rotations']==base['rotations'] and different['translation']==base['translation'] and different['expression']==base['expression']
 page.locator('#undo').tap();assert save()==base
 assert not errors,errors
 print('Actual known-pose reference UI, manual touch draft cancellation, omission, genuine fit and exact pose/root/expression; NOM layers and Undo/Redo PASS.')
 b.close()
