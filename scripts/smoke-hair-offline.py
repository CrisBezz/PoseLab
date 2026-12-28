"""Sealed Body Studio H4 runtime opens and exports stored hair without network."""
import os,threading,functools,pathlib,json,struct
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
fixture=pathlib.Path(os.environ.get('POSEL_HAIR_OFFLINE_FIXTURE','/tmp/hair-attachment-smoke/posed.poselab'));assert fixture.exists()
root=pathlib.Path(__file__).resolve().parents[1];release=json.loads((root/'Studio/offline-manifest.json').read_text())['release']
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/Studio/'
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  c=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
  errors=[];online=c.new_page();online.on('pageerror',lambda e:errors.append(str(e)));online.goto(base);online.wait_for_selector('body[data-ready=true]',timeout=90000)
  online.locator('#workspace').click();online.locator('#prepareOffline').click();online.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('Prepared "+release+"')",timeout=180000)
  href=online.locator('#launchOffline').get_attribute('href');assert 'offline/'+release in href
  offline=c.new_page();offline.on('pageerror',lambda e:errors.append(str(e)))
  server.shutdown();server.server_close();c.set_offline(True)
  offline.goto(href);offline.wait_for_selector('body[data-ready=true]',timeout=90000)
  offline.locator('#projectFile').set_input_files(str(fixture));offline.wait_for_function("document.querySelector('#notice').textContent.includes('hairstyle restored')",timeout=90000)
  assert 'hair' in offline.locator('#workflowCharacterInfo').inner_text()
  offline.locator('#export').click();assert not offline.locator('#nom').is_disabled(),offline.locator('#nomShareStatus').inner_text()
  with offline.expect_download() as d:offline.locator('#nom').click()
  f=pathlib.Path('/tmp/h4-offline-hair.nom');d.value.save_as(f);raw=f.read_bytes();ja,jl=struct.unpack_from('<2Q',raw,24);j=json.loads(raw[ja:ja+jl]);assert len(j['meshes'])==2 and len(j['images'])==2 and j['materials'][j['meshes'][1]['material']]['textures'].get('opacity')
  assert not errors,errors
  print('PASS H4 offline cold launch, saved hairstyle, native RGBA/opacity export; release',release)
  b.close()
finally:
 try:server.server_close()
 except:pass
