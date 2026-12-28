"""P56 actual Fit Physique -> main 3D viewport -> Cancel/Apply and file exchange."""
import json,os,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_save import save_text
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
offline=os.environ.get('POSEL_PHYSIQUE_PREVIEW_OFFLINE')=='1'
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
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def open_fit(sample='Try sample turnaround'):
  page.locator('[data-stage=shape]').tap();button('Match physique from photos · beta').tap()
  assert not button('Preview fitted physique in 3D').is_enabled()
  button(sample).tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
  # Fit worker quality gate governs both direct Apply and preview.
  button('Fit physique').tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=180000)
  print(page.locator('.fit-status').inner_text(),flush=True);assert button('Apply fitted physique').is_enabled() and button('Preview fitted physique in 3D').is_enabled()
 def preview():
  button('Preview fitted physique in 3D').tap();page.get_by_label('Fit strength',exact=True).wait_for()
  assert not page.locator('.physique-fit-dialog').is_visible()
  for id in ['save','open','export','undo','redo','workspace','togglePanel']:assert page.locator('#'+id).is_disabled(),id
 def strength(n):
  page.get_by_label('Fit strength',exact=True).fill(str(n));assert page.get_by_label('Fit strength',exact=True).input_value()==str(n)
 def cancel():
  button('Back to match · cancel preview').tap();page.locator('.physique-fit-dialog').wait_for();assert button('Preview fitted physique in 3D').is_enabled()
 def apply():button('Apply preview strength').tap();page.get_by_label('Fit strength',exact=True).wait_for(state='detached')
 def unchanged_pose(a,b):
  for field in ['rotations','translation','expression']:assert a[field]==b[field],field
 def image():
  page.wait_for_timeout(120)
  return page.locator('#canvas canvas').screenshot()
 button('Wave').tap();page.get_by_label('X',exact=True).fill('0.08');original=save(True)
 open_fit();source=page.locator('.physique-fit-card canvas').first.evaluate('(c)=>c.toDataURL()')
 preview();click('front');fittedView=image();strength(0);initialView=image();assert fittedView!=initialView
 strength(50);midView=image();assert midView!=initialView and midView!=fittedView
 strength(100);assert image()==fittedView
 # Actual touch orbit around the rendered GNM, then restore the side view.
 canvas=page.locator('#canvas canvas');box=canvas.bounding_box();cx=box['x']+box['width']*.5;cy=box['y']+box['height']*.5
 client=ctx.new_cdp_session(page);client.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx,'y':cy}]})
 for i in range(1,8):client.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx+i*12,'y':cy+i*2}]})
 client.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 assert image()!=fittedView
 cancel();assert source==page.locator('.physique-fit-card canvas').first.evaluate('(c)=>c.toDataURL()')
 button('Close').tap();assert save()==original
 # Test cancellation and half-strength Apply from the retained fit. No rerun.
 open_fit();preview();strength(34);cancel();preview();strength(50);apply();half=save()
 unchanged_pose(original,half);assert half['identity']!=original['identity'] and half['version']==2
 click('undo');assert save()==original;click('redo');assert save()==half
 # Export the actual applied half-strength mesh in independent native layers.
 click('export');page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as d:click('nom')
 data=Path(d.value.path()).read_bytes();j,l,_,_=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0]
 assert (m['count_vertex'],m['count_face'])==(37105,37000);assert [x['name'] for x in m['layers']]==['PHYSIQUE','BODY POSE'];click('closeExport')
 click('undo');assert save()==original;open_fit();preview();strength(100);apply();fitted=save()
 assert all(abs(h-(a+z)*.5)<1e-6 for a,z,h in zip(original['identity'],fitted['identity'],half['identity']))
 unchanged_pose(original,fitted);click('undo');assert save()==original
 # Local-geometry mode has exact independently blended fields and reopens.
 open_fit('Try local sculpt sample');assert 'Local refinement improved realistic fit' in page.locator('.fit-status').inner_text()
 preview();strength(100);apply();local=save();assert local['version']==4 and any(local['localShape']);unchanged_pose(original,local)
 page.locator('#projectFile').set_input_files({'name':'PreviewLocal.poselab','mimeType':'application/octet-stream','buffer':json.dumps(local).encode()})
 page.wait_for_function("document.querySelector('#notice').textContent.includes('Project loaded')",timeout=30000);assert save()==local
 # Refit from a previously sculpted character; old fields retained precisely on
 # Cancel and 0%. No hidden normalization or new history edit.
 open_fit();preview();strength(44);cancel();preview();strength(0);apply();assert save()==local
 assert not errors,errors
 print('PASS: true 3D preview at 0/50/100, touch orbit, all edit/save/undo locks, retained reference result, one-step Apply Undo/Redo, exact local metadata and original pose/root/expression, layered NOM export and project reopen.')
 b.close()
