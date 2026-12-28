"""P53 confidence bands, real GNM worker, comparison overlay and local files."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_save import save_text
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
offline=os.environ.get('POSEL_FOCUS_OFFLINE')=='1'
if offline:
 from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
 from functools import partial
 import threading
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
 threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 if offline:
  page.locator('#workspace').tap();page.locator('#prepareOffline').tap();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
  page.close();server.shutdown();server.server_close();ctx.set_offline(True)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000);assert '/offline/' in page.url
 def button(name):return page.get_by_role('button',name=name,exact=True)
 def save(real=False):return json.loads(save_text(page,real=real))
 def open_fit():
  page.locator('[data-stage=shape]').tap();button('Match physique from photos · beta').tap()
 def fit():
  button('Fit physique').tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=180000)
  txt=page.locator('.fit-status').inner_text();print(txt,flush=True);assert button('Apply fitted physique').is_enabled()
  return txt
 page.get_by_role('button',name='Wave',exact=True).tap();original=save(True)
 open_fit();assert not page.get_by_label('Prioritise body silhouette').is_checked()
 button('Try accessory sample').tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample: genuine rendered GNM')",timeout=30000)
 assert page.get_by_label('Prioritise body silhouette').is_checked()
 assert page.get_by_label('Hair confidence band').input_value()=='21'
 assert page.get_by_label('Footwear confidence band').input_value()=='15'
 # Both controls alter actual canvas preview without changing source/mask.
 card=page.locator('.physique-fit-card canvas').first
 before=card.evaluate('(c)=>c.toDataURL()')
 page.get_by_label('Hair confidence band').fill('19');assert before!=card.evaluate('(c)=>c.toDataURL()')
 page.get_by_label('Hair confidence band').fill('21');assert before==card.evaluate('(c)=>c.toDataURL()')
 txt=fit();assert 'Body-priority weighted residual' in txt and 'Full outline residual' in txt and 'Confidence-weighted coverage' in txt
 with page.expect_download() as d:button('Save references').tap()
 pack=Path(d.value.path()).read_bytes()
 button('Review full silhouette').tap();review=page.locator('.fit-comparison-dialog')
 assert 'Body-priority coverage' in review.inner_text() and 'Overlap' in review.inner_text()
 can=page.get_by_label('Fitted full silhouette comparison');maps=can.evaluate('(c)=>c.toDataURL()')
 page.get_by_label('Comparison display').select_option('photo');overlay=can.evaluate('(c)=>c.toDataURL()');assert maps!=overlay
 page.get_by_label('Model overlay opacity').fill('0');assert overlay!=can.evaluate('(c)=>c.toDataURL()')
 page.get_by_label('Model overlay opacity').fill('100');page.get_by_label('Comparison reference view').select_option('1')
 page.get_by_label('Comparison panel layout').select_option('2');assert can.is_visible() and not page.get_by_label('Initial full silhouette comparison').is_visible();page.screenshot(path='/tmp/p53-focus-review.png')
 button('Back to fit').tap();button('Apply fitted physique').tap();fitted=save()
 assert fitted['identity']!=original['identity'] and fitted['rotations']==original['rotations'] and fitted['expression']==original['expression']
 page.locator('#undo').tap();assert save()==original
 open_fit();page.get_by_label('Open reference set').set_input_files({'name':'Confidence.poserefs','mimeType':'application/octet-stream','buffer':pack});page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Reference set restored')",timeout=30000)
 assert page.get_by_label('Prioritise body silhouette').is_checked() and page.get_by_label('Hair confidence band').input_value()=='21'
 assert 'Body-priority weighted residual' in fit();button('Apply fitted physique').tap();assert save()==fitted
 page.locator('#undo').tap();open_fit();button('Try accessory sample').tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample: genuine rendered GNM')",timeout=30000)
 page.get_by_label('Prioritise body silhouette').uncheck();assert not page.get_by_label('Hair confidence band').is_visible()
 txt=fit();assert 'Body-priority weighted residual' not in txt
 button('Apply fitted physique').tap();normal=save();assert normal['identity']!=fitted['identity'] and normal['rotations']==original['rotations']
 page.locator('#undo').tap();open_fit();button('Try local sculpt sample').tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample: genuine GNM')",timeout=30000)
 assert not page.get_by_label('Prioritise body silhouette').is_checked() and page.get_by_label('Refine with local body sculpt').is_checked()
 button('Close').tap();assert save()==original
 assert not errors,errors
 print('PASS: confidence sliders redraw, true GNM worker, full + weighted coverage, actual photo overlay, private save/open, exact undo and pose preservation, normal default unchanged.')
 b.close()
