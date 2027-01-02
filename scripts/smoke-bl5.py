"""Tablet Chromium: genuine direct Blender download from the production export entry point."""
import pathlib,os,threading,json
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path('/tmp/bl5');out.mkdir(exist_ok=True)
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(srv.server_port)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 page=c.new_page();page.on('dialog',lambda x:x.accept());errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base+'/Studio/')
 page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('#projectFile').set_input_files(str(out/'fixture.poselab'))
 page.wait_for_function("!document.querySelector('#loading') || document.querySelector('#loading').hidden")
 page.wait_for_timeout(1500)
 with page.expect_download(timeout=60000) as d:page.locator('#save').tap()
 before=d.value.path().read_bytes();(out/'browser.poselab').write_bytes(before)
 page.get_by_role('button',name='Export ▾').click()
 assert page.locator('#nativeBlend').is_enabled()
 with page.expect_download(timeout=90000) as d:page.locator('#nativeBlend').tap()
 assert d.value.suggested_filename.endswith('.blend')
 file=d.value.path().read_bytes();assert file[:12]==b'BLENDER-v403';(out/'browser.blend').write_bytes(file)
 assert page.locator('#nativeBlendReady').is_visible()
 # Original NOM still works after direct export.
 page.locator('#nomLayer').check()
 with page.expect_download(timeout=60000) as d:page.locator('#nom').tap()
 assert d.value.path().read_bytes()[:12]==b'Nomad Sculpt'
 page.locator('#closeExport').tap()
 with page.expect_download(timeout=60000) as d:page.locator('#save').tap()
 assert d.value.path().read_bytes()==before
 assert not errors,errors
 # Test sealed cold offline: no origin or network, original project snapshot restored explicitly.
 page.locator('#workspace').tap();page.locator('#prepareOffline').tap();print('Preparing sealed offline copy',flush=True)
 page.wait_for_function("/stored on this device|Preparation incomplete/.test(document.querySelector('#offlineStatus').textContent)",timeout=180000)
 assert 'stored on this device' in page.locator('#offlineStatus').inner_text(),page.locator('#offlineStatus').inner_text()
 print(page.locator('#offlineStatus').inner_text(),flush=True)
 page.close();srv.shutdown();srv.server_close();c.set_offline(True);page=c.new_page();page.goto(base+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('#projectFile').set_input_files(str(out/'fixture.poselab'));page.wait_for_timeout(1500)
 page.get_by_role('button',name='Export ▾').click()
 with page.expect_download(timeout=90000) as d:page.locator('#nativeBlend').tap()
 assert d.value.path().read_bytes()==file
 print('BL5 exact cold-offline BLEND bytes')
 print('BL5 tablet: genuine native .blend download, unchanged project and NOM export',len(file))
 b.close()
