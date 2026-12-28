"""P55 actual local region controls, saved references, guarded GNM solve and native project."""
import gzip,json,os,threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
from browser_save import save_text
url=os.environ.get('POSEL_TEST_URL')
server=None
if not url:
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
 threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
offline=os.environ.get('POSEL_LOCAL_REGIONS_OFFLINE')=='1'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/')
 page.wait_for_selector('body[data-ready=true]',timeout=90000)
 if offline:
  assert server is not None
  page.locator('#workspace').click();page.locator('#prepareOffline').click();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
  page.close();server.shutdown();server.server_close();ctx.set_offline(True);page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000);assert '/offline/' in page.url
 def save():return json.loads(save_text(page))
 def open_fit():page.locator('[data-stage=shape]').tap();page.get_by_role('button',name='Match physique from photos · beta').tap()
 def label(g):return page.get_by_label('Refine '+g,exact=True)
 def sample():
  page.get_by_role('button',name='Try local sculpt sample',exact=True).tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample: genuine GNM')",timeout=30000)
 def wait_fit():
  page.get_by_role('button',name='Fit physique',exact=True).tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=180000)
  txt=page.locator('.fit-status').inner_text();print(txt,flush=True);assert page.get_by_role('button',name='Apply fitted physique').is_enabled();return txt
 def reopen_refs(data):
  page.get_by_label('Open reference set').set_input_files({'name':'Scoped.poserefs','mimeType':'application/octet-stream','buffer':data})
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Reference set restored')",timeout=30000)
 page.get_by_role('button',name='Wave',exact=True).tap();page.get_by_label('X',exact=True).fill('0.08');original=save()
 open_fit();assert not label('chest').is_visible();sample()
 for g in ('chest','waist','hips','arms','legs'):assert label(g).is_checked()
 for g in ('waist','hips','arms','legs'):label(g).uncheck()
 # Cannot silently select zero local fields.
 label('chest').tap();assert label('chest').is_checked();assert 'Choose at least one region' in page.locator('.fit-status').inner_text()
 with page.expect_download() as d:page.get_by_role('button',name='Save references',exact=True).tap()
 ref=Path(d.value.path()).read_bytes();pack=json.loads(gzip.decompress(ref) if ref[:2]==b'\x1f\x8b' else ref);assert pack['settings']['localRegions']==['chest']
 txt=wait_fit();assert 'Local refinement improved realistic fit' in txt and 'Chest' in txt and 'Unselected local fields kept unchanged' in txt
 page.get_by_role('button',name='Apply fitted physique').tap();scoped=save()
 assert scoped['version']==4 and any(abs(x)>.02 for x in scoped['localShape'][:3]) and not any(scoped['localShape'][3:])
 assert scoped['rotations']==original['rotations'] and scoped['translation']==original['translation'] and scoped['expression']==original['expression']
 page.locator('#undo').click();assert save()==original;page.locator('#redo').click();assert save()==scoped;page.locator('#undo').click()
 open_fit();reopen_refs(ref);assert page.get_by_label('Refine with local body sculpt').is_checked()
 assert label('chest').is_checked() and not any(label(g).is_checked() for g in ('waist','hips','arms','legs'))
 txt=wait_fit();assert 'Attempted local regions: Chest' in txt
 # Changing the subset invalidates the fit, then reopening restores exact saved settings.
 label('waist').check();assert page.get_by_role('button',name='Apply fitted physique').is_disabled()
 reopen_refs(ref);wait_fit();page.get_by_role('button',name='Apply fitted physique').tap();assert save()==scoped
 page.locator('#undo').click();open_fit()
 # Older packs have no localRegions: all local groups default selected.
 del pack['settings']['localRegions'];reopen_refs(json.dumps(pack,separators=(',',':')).encode());assert all(label(g).is_checked() for g in ('chest','waist','hips','arms','legs'))
 page.get_by_label('Refine with local body sculpt').uncheck();assert not label('chest').is_visible()
 page.locator('.physique-fit-dialog').get_by_role('button',name='Close',exact=True).tap();assert save()==original
 assert not errors,errors
 print('P55 real iPad-sized Chromium: region selection, no empty set, portable exact reopen, local coefficient isolation, unchanged pose/root/expression, undo/redo and legacy all-default PASS.',flush=True)
 b.close()
