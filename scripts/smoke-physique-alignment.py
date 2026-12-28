"""P54 real GNM per-reference guide fit, source bytes preserved and compare."""
import gzip,json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_save import save_text
fixture=os.environ.get('POSEL_ALIGN_FIXTURE','/tmp/p54-fixture')
config=json.loads(Path(fixture+'.json').read_text())
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
offline=os.environ.get('POSEL_ALIGN_OFFLINE')=='1'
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
 def button(name):return page.get_by_role('button',name=name,exact=True)
 def field(name):return page.get_by_label(name,exact=True)
 def save(real=False):return json.loads(save_text(page,real=real))
 def open_fit():page.locator('[data-stage=shape]').tap();button('Match physique from photos · beta').tap()
 def pack():
  with page.expect_download() as d:button('Save references').tap()
  raw=Path(d.value.path()).read_bytes();return raw,json.loads(gzip.decompress(raw) if raw[:2]==b'\x1f\x8b' else raw)
 page.get_by_role('button',name='Wave',exact=True).tap();original=save(True)
 open_fit()
 for i,name in enumerate(['front','side']):
  field(name.capitalize()+' Files').set_input_files(fixture+'-'+name+'.png')
  page.wait_for_function("i=>document.querySelectorAll('.physique-fit-card p')[i].textContent.startsWith('Silhouette ready')",arg=i,timeout=30000)
 field('Reference pose').select_option(config['pose']);field('Side reference direction').select_option('right');field('Character height (cm)').fill(str(config['height']))
 raw,initial=pack()
 cards=page.locator('.physique-fit-card')
 front=cards.nth(0).locator('canvas');side=cards.nth(1).locator('canvas')
 front_before=front.evaluate('(c)=>c.toDataURL()');side_before=side.evaluate('(c)=>c.toDataURL()')
 cards.nth(1).locator('summary').tap()
 for name,k in [('Crown','crown'),('Sole','sole'),('Centre','centre')]:field('Side '+name+' guide').fill(str(config['guides'][k]))
 field('Side custom confidence bands').check();field('Side upper confidence band').fill(str(config['focus'][1]['top']));field('Side lower confidence band').fill(str(config['focus'][1]['bottom']))
 assert side.evaluate('(c)=>c.toDataURL()')!=side_before and front.evaluate('(c)=>c.toDataURL()')==front_before
 # Guide is directly draggable on the photo in touch mode; use ordinary pointer
 # input as a second path and compare the exact slider's new offset.
 box=side.bounding_box();side.scroll_into_view_if_needed();box=side.bounding_box()
 # Locate cyan crown line via raster bytes to avoid assuming photo/canvas scale.
 point=side.evaluate("""c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let y=1;y<c.height;y++)for(let x=25;x<100;x++){const k=(y*c.width+x)*4;if(d[k]<110&&d[k+1]>185&&d[k+2]>220&&d[k+1]>d[k]+70)return [x,y]}return null}""")
 assert point
 ds=min(box['width']/280,box['height']/320);x=box['x']+(box['width']-280*ds)/2+point[0]*ds;y=box['y']+(box['height']-320*ds)/2+point[1]*ds
 # Drag approximately eight canvas pixels down. If a CSS object-fit front
 # margin interferes, the actual cyan pixel location still reaches the guide.
 page.mouse.move(x,y);page.mouse.down();page.mouse.move(x,y+9,steps=5);page.mouse.up()
 assert field('Side Crown guide').input_value()!=str(config['guides']['crown'])
 field('Side Crown guide').fill(str(config['guides']['crown']))
 focused_raw,focused=pack()
 assert initial['views'][0]['pixels']==focused['views'][0]['pixels'] and initial['views'][1]['pixels']==focused['views'][1]['pixels']
 assert initial['views'][0]['mask']==focused['views'][0]['mask'] and initial['views'][1]['mask']==focused['views'][1]['mask']
 assert focused['views'][1]['guides']==config['guides'] and focused['views'][1]['focusOverride']==config['focus'][1]
 assert 'guides' not in focused['views'][0] and 'focusOverride' not in focused['views'][0]
 def fit():
  button('Fit physique').tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=180000)
  text=page.locator('.fit-status').inner_text();print(text,flush=True);assert 'Edited crown / sole / centre registration used' in text and 'Confidence-weighted coverage' in text and button('Apply fitted physique').is_enabled()
 fit()
 button('Review full silhouette').tap();review=page.locator('.fit-comparison-dialog')
 assert 'Body-priority coverage' not in review.inner_text()
 field('Comparison reference view').select_option('1');assert 'Body-priority coverage' in review.inner_text()
 field('Comparison display').select_option('photo');field('Comparison panel layout').select_option('2')
 page.screenshot(path='/tmp/p54-review.png')
 button('Back to fit').tap();button('Apply fitted physique').tap();fitted=save()
 assert fitted['identity']!=original['identity'] and fitted['rotations']==original['rotations'] and fitted['expression']==original['expression']
 page.locator('#undo').tap();assert save()==original
 open_fit();field('Open reference set').set_input_files({'name':'Calibration.poserefs','mimeType':'application/octet-stream','buffer':focused_raw})
 page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Reference set restored')",timeout=30000)
 page.locator('.physique-fit-card').nth(1).locator('summary').tap()
 assert field('Side Crown guide').input_value()==str(config['guides']['crown']) and field('Side custom confidence bands').is_checked()
 fit();button('Apply fitted physique').tap();assert save()==fitted
 page.locator('#undo').tap();open_fit();button('Try accessory sample').tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample: genuine rendered GNM')",timeout=30000)
 page.locator('.physique-fit-card').nth(1).locator('summary').tap();field('Side custom confidence bands').check();field('Side upper confidence band').fill('0');field('Side lower confidence band').fill('0')
 _,cleared=pack();assert cleared['settings']['focus']['top']>0 and cleared['views'][1]['focusOverride']=={'top':0,'bottom':0}
 page.locator('.physique-fit-card').nth(1).get_by_role('button',name='Reset this view calibration').tap();assert not field('Side custom confidence bands').is_checked() and field('Side Crown guide').input_value()=='0'
 button('Close').tap();assert save()==original;assert not errors,errors
 print('P54 browser PASS: per-view guides and focus are independently editable, source bytes unchanged, real worker + overlay, one Undo and exact saved-reference refit, legacy shared defaults and explicit zero override.')
 b.close()
