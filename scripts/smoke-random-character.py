"""Actual mobile Shape randomiser, exact history, pose/pins, projects and NOM."""
from pathlib import Path
import json,os,struct
from playwright.sync_api import sync_playwright
from browser_save import save_text
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
offline=os.environ.get('POSEL_RANDOM_OFFLINE')=='1'
if offline:
 from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
 from functools import partial
 import threading
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda e:e.accept())
 page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 if offline:
  page.locator('#workspace').click();page.locator('#prepareOffline').click();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
  page.close();server.shutdown();server.server_close();ctx.set_offline(True)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda e:e.accept());page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
  assert '/offline/' in page.url,page.url
  print('Prepared studio reopened with origin disconnected.',flush=True)
 def stage(name):page.locator('[data-stage='+name+']').tap()
 def save(real=False):return json.loads(save_text(page,real=real))
 def randomise():
  page.get_by_role('button',name='Randomise character',exact=True).tap();page.wait_for_function("document.querySelector('#notice').textContent.includes('New random character')",timeout=15000)
 def click(id):page.locator('#'+id).click()
 def nom():
  click('export')
  with page.expect_download() as dl:click('nom')
  data=Path(dl.value.path()).read_bytes();click('closeExport');return data
 # Existing non-neutral pose and translation must be byte-exact after many
 # edits; ankle pin blocks randomise instead of implicitly adjusting pose.
 page.get_by_role('button',name='Wave',exact=True).tap();page.get_by_label('X',exact=True).fill('0.08')
 original=save(real=True);assert original['translation'][0]>.07
 page.locator('[data-pin=left_foot]').tap();stage('shape');page.locator('#randomCharacter').tap()
 assert 'Unpin the ankles' in page.locator('#notice').inner_text();assert save()==original
 stage('pose');assert page.locator('[data-pin=left_foot]').get_attribute('aria-pressed')=='true';page.locator('[data-pin=left_foot]').tap()
 stage('shape');click('focusSkeleton');page.locator('.shape-bone-overlay').wait_for(state='visible');assert page.locator('#directDone').is_visible()
 randomise();first=save();assert not page.locator('.shape-bone-overlay').is_visible() and not page.locator('#directDone').is_visible()
 assert sum(abs(x)>1e-6 for x in first['identity'])==96 and sum(abs(x)>1e-6 for x in first['expression'])==43
 assert first['rotations']==original['rotations'] and first['translation']==original['translation']
 randomise();second=save();assert first['identity']!=second['identity'] and first['expression']!=second['expression'];assert second['rotations']==original['rotations'] and second['translation']==original['translation']
 click('undo');assert save()==first;click('undo');assert save()==original;click('redo');assert save()==first;click('redo');assert save()==second
 # Real native exported vertices differ from neutral and survive exact project reopen.
 baked=nom();assert baked.startswith(b'Nomad Sculpt');j,l,bo,bl=struct.unpack_from('<4Q',baked,24);m=json.loads(baked[j:j+l])['meshes'][0];assert m['count_vertex']==37105 and m['count_face']==37000
 randomise();assert save()!=second
 page.locator('#projectFile').set_input_files({'name':'Random Character.poselab','mimeType':'application/octet-stream','buffer':json.dumps(second).encode()})
 page.wait_for_function("document.querySelector('#notice').textContent.includes('Project loaded')",timeout=30000)
 assert save(real=True)==second;assert nom()==baked
 # Four actual UI-generated characters, same A pose, for visual inspection.
 stage('pose');page.get_by_role('button',name='A Pose',exact=True).tap();stage('shape');click('front')
 for i in range(4):
  randomise();click('front');page.wait_for_timeout(150)
  if os.environ.get('POSEL_RANDOM_SCREENSHOTS'):page.locator('#viewport').screenshot(path=f'/tmp/p45-random-body-{i}.png');click('headView');page.wait_for_timeout(100);page.locator('#viewport').screenshot(path=f'/tmp/p45-random-face-{i}.png')
 # Own fitting driver and bound imported character explicitly cannot randomise.
 stage('character');click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')",timeout=30000);stage('shape')
 assert page.locator('#randomCharacter').is_disabled() and 'unattached GNM' in page.locator('.random-character-hint').inner_text()
 stage('character');click('ownWrists');click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=30000);stage('shape')
 assert page.locator('#randomCharacter').is_disabled() and 'unattached GNM' in page.locator('.random-character-hint').inner_text()
 assert not errors,errors
 print('Actual randomise tap, all identity/expression coefficients, direct-mode exit, locked-ankle refusal, exact Undo/Redo, pose/root preserved, native NOM roundtrip and Own guards PASS.')
 browser.close()
