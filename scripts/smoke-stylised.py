"""Actual touch-first stylised shape controls, history, codecs and exports."""
from playwright.sync_api import sync_playwright
from browser_save import save_text
from pathlib import Path
import json,os,struct
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
offline=os.environ.get('POSEL_STYLISED_OFFLINE')=='1'
if offline:
 from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
 from functools import partial
 import threading
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 if offline:
  page.locator('#workspace').click();page.locator('#prepareOffline').click();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
  page.close();server.shutdown();server.server_close();ctx.set_offline(True)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
  assert '/offline/' in page.url,page.url
  print('Prepared studio reopened with origin disconnected.',flush=True)
 def save(real=False):return json.loads(save_text(page,real=real))
 def click(id):page.locator('#'+id).click()
 def stage(name):page.locator('[data-stage='+name+']').tap()
 page.get_by_role('button',name='Wave',exact=True).tap();page.get_by_label('X',exact=True).fill('0.08')
 orig=save(True);assert orig['version']==2
 stage('shape');click('stylisedMode');assert save()['version']==3
 assert page.get_by_role('button',name='Match physique from photos · beta').is_disabled()
 page.get_by_label('Shape zone category').select_option('1')
 page.get_by_role('button',name='Skeleton view · OFF').click();overlay=page.locator('.shape-bone-overlay');overlay.wait_for(state='visible')
 page.get_by_role('button',name='Show skin · ON').click()
 # Actual CDP touch on a projected bone segment, not synthetic slider fill.
 h=overlay.locator('[data-bone-zone="proportion:11"]').first;r=h.bounding_box()
 x=r['x']+r['width']/2;y=r['y']+r['height']/2
 cdp=ctx.new_cdp_session(page)
 def touch(t,pts):cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':a,'y':b,'id':1} for a,b in pts]})
 touch('touchStart',[(x,y)]);touch('touchMove',[(x+140,y)]);touch('touchEnd',[])
 q=save();print('touch',q['identity'][11],flush=True);assert q['identity'][11]>3
 assert page.locator('#normalizeStylised').is_visible()
 cm=page.locator('#boneLengthValue');target=float(cm.get_attribute('max'))-.3;cm.fill(str(round(target,1)));page.get_by_role('button',name='Set cm').click()
 r=save();print('cm',r['identity'][11],flush=True);assert r['identity'][11]>3 and r['identity'][11]!=q['identity'][11]
 page.get_by_role('button',name='Skeleton view · ON').click();page.locator('summary').filter(has_text='Proportion sliders').click();page.get_by_label('Shin Length',exact=True).fill('5')
 wide=save();assert wide['identity'][15]>3 and wide['rotations']==orig['rotations'] and wide['translation']==orig['translation']
 click('stylisedMode');assert 'Normalize to normal' in page.locator('#notice').inner_text();assert save()==wide
 click('normalizeStylised');normal=save();assert normal['version']==2 and max(map(abs,normal['identity']))<=3
 click('undo');assert save()==wide;click('redo');assert save()==normal;click('undo');assert save()==wide
 page.locator('#projectFile').set_input_files({'name':'Stylised.poselab','mimeType':'application/octet-stream','buffer':json.dumps(wide).encode()})
 page.wait_for_function("document.querySelector('#notice').textContent.includes('Project loaded')",timeout=30000);assert save(True)==wide
 def nom():
  click('export');page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
  with page.expect_download() as dl:click('nom')
  data=Path(dl.value.path()).read_bytes();click('closeExport');return data
 data=nom();j,l,_,_=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0];assert (m['count_vertex'],m['count_face'])==(37105,37000);assert [v['name'] for v in m['layers']]==['PHYSIQUE','BODY POSE']
 click('export')
 with page.expect_download() as dl:click('glb')
 assert Path(dl.value.path()).read_bytes()[:4]==b'glTF';click('closeExport')
 assert save()==wide
 click('front');page.screenshot(path='/tmp/p48-stylised.png')
 page.locator('#projectFile').set_input_files({'name':'Normal.poselab','mimeType':'application/octet-stream','buffer':json.dumps(orig).encode()})
 page.wait_for_function("document.querySelector('#notice').textContent.includes('Project loaded')",timeout=30000);assert save()==orig
 stage('shape');assert page.locator('#stylisedMode').get_attribute('aria-pressed')=='false'
 # New grounded mode, actual offline panel/root control, no instrumentation.
 stage('pose');page.get_by_role('button',name='A Pose',exact=True).tap();click('freepose');click('groundFeet')
 seated=save();page.get_by_label('Y',exact=True).fill('-0.22');crouch=save()
 assert crouch['translation'][1]<seated['translation'][1]-.15 and crouch['rotations']!=seated['rotations']
 click('undo');assert save()==seated;click('redo');assert save()==crouch
 click('groundFeet');assert page.locator('#groundFeet').get_attribute('aria-pressed')=='false'
 print('P49 offline ground button and crouch via root Y, Undo/Redo passed.',flush=True)
 assert not errors,errors
 print('Stylised actual touch bone drag > normal, cm solve, raw slider, mode off guard, normalize/Undo/Redo, exact v3 reload, real NOM and GLB, normal v2 reload PASS.')
 b.close()
