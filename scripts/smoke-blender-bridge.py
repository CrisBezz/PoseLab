"""Real tablet browser file selection, Body export and combined portable package."""
import pathlib,os,threading,io,zipfile,json,hashlib
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1];fixtures=pathlib.Path(os.environ.get('POSEL_BLENDER_FIXTURES','/tmp/bl-fixtures'))
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(srv.server_port)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base+'/Studio/')
 page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.get_by_role('button',name='Wave',exact=True).click()
 page.get_by_role('button',name='Export ▾').click()
 page.locator('#nomLayer').check()
 with page.expect_download(timeout=60000) as d:page.locator('#nom').tap()
 native=d.value.path().read_bytes()
 with page.expect_download(timeout=60000) as d:page.locator('#blenderPackage').tap()
 with zipfile.ZipFile(d.value.path()) as z:
  assert z.read('character.nom')==native
  m=json.loads(z.read('PoseLabBlender.json'));assert m['roles'][0]['summary']['layers']>=1
  assert m['roles'][0]['sha256']==hashlib.sha256(native).hexdigest()
 page.goto(base+'/BlenderBridge/')
 page.locator('#character').set_input_files(str(fixtures/'body.nom'))
 page.wait_for_function("document.querySelector('#character').parentElement.textContent.includes('layers')")
 page.locator('#bodySkin').set_input_files(str(fixtures/'body-light.zip'));page.wait_for_function("document.querySelector('#bodySkin').parentElement.textContent.includes('MiB')")
 page.locator('#rig').set_input_files(str(fixtures/'GNM-rigged.glb'));page.wait_for_function("document.querySelector('#rig').parentElement.textContent.includes('MiB')")
 with page.expect_download(timeout=60000) as d:page.locator('#export').tap()
 with zipfile.ZipFile(d.value.path()) as z:
  assert z.read('body-skin.zip')==(fixtures/'body-light.zip').read_bytes()
  assert z.read('character.nom')==(fixtures/'body.nom').read_bytes()
  assert z.read('rig.glb')==(fixtures/'GNM-rigged.glb').read_bytes()
  assert len(json.loads(z.read('PoseLabBlender.json'))['roles'])==3
 page.locator('#character').set_input_files({'name':'wrong.txt','mimeType':'text/plain','buffer':b'wrong'})
 page.wait_for_function("document.querySelector('#status').textContent.includes('Choose a PoseLab NOM')")
 assert not errors,errors
 print('BL1–BL4 browser: one-tap Body package matches actual NOM with layer; combination exact; wrong file refused.')
 b.close()
