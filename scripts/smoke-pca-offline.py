"""Cold disconnected release load and direct PCA control using installed cache."""
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
import threading,json
base=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(base)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/Studio/'
release=json.loads((base/'Studio/offline-manifest.json').read_text())['release']
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,accept_downloads=True)
 page=ctx.new_page();page.goto(url);page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('#workspace').click()
 page.locator('#prepareOffline').click()
 page.wait_for_function("document.getElementById('offlineStatus').textContent.includes('stored on this device')",timeout=180000)
 assert release in page.locator('#offlineStatus').inner_text()
 page.close();server.shutdown();server.server_close()
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url);page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('[data-tab=shape]').click()
 group=page.locator('details[data-pca-group=body-morphs]');group.locator('summary').click();group.locator('.pca-mode-controls select').select_option(label='Body 1');group.get_by_role('button',name='Viewport drag · OFF').click();assert group.get_by_role('button',name='Auto region pick · OFF').is_visible()
 slider=group.get_by_label('Body 1',exact=True);before=float(slider.input_value())
 r=page.locator('#canvas canvas').bounding_box();legend=page.locator('.pca-zone-legend')
 hit=None
 for dx,dy in [(a,b) for b in [.42,.5,.58,.34,.66] for a in [.5,.46,.54,.42,.58]]:
  x,y=r['x']+r['width']*dx,r['y']+r['height']*dy
  page.mouse.move(r['x']+5,r['y']+5);page.mouse.move(x,y)
  if legend.is_visible():hit=(x,y);break
 assert hit
 x,y=hit;page.mouse.down();page.mouse.move(x+36,y,steps=5);page.mouse.up()
 assert float(slider.input_value())>before+.5
 with page.expect_download() as out:page.locator('#save').click()
 data=json.loads(out.value.path().read_text());assert abs(data['identity'][16]-float(slider.input_value()))<1e-6
 page.locator('#undo').click();assert abs(float(slider.input_value())-before)<.001
 assert not errors,errors
 print(release,'actual cold disconnected viewport PCA drag, native project save, Undo passed',flush=True)
 b.close()
