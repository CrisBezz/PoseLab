"""Actual GNM Body/Head transparent guide download and preview, unchanged material."""
import io,os,pathlib,threading,struct,json
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from PIL import Image
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=1,is_mobile=True,has_touch=True,accept_downloads=True)
 c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/SkinStudio/')
 def wait(t):page.wait_for_function('(s)=>document.querySelector("#status").textContent.includes(s)',arg=t,timeout=90000)
 def tap(el):page.locator('#'+el).tap()
 def dl(el):
  with page.expect_download(timeout=90000) as d:tap(el)
  name=d.value.suggested_filename;data=d.value.path().read_bytes();d.value.delete();return name,data
 def validate(data,n):
  i=Image.open(io.BytesIO(data));assert i.mode=='RGBA' and i.size==(n,n)
  alpha=i.getchannel('A');assert alpha.getextrema()[0]==0 and alpha.getextrema()[1]>=240;hist=alpha.histogram();assert hist[0]>n*n*.2 and sum(hist[1:])>n*n*.005
 wait('Skin ready');before=dl('exportNom')[1];assert 'Body UV guide' in page.locator('#saveUVGuide').inner_text()
 tap('toggleUVGuide');assert page.locator('#toggleUVGuide').get_attribute('aria-pressed')=='true'
 assert page.locator('#mapPreview').locator('..').locator('canvas').is_visible()
 name,raw=dl('saveUVGuide');assert name=='GNM-body-skin-UV-guide-2048.png';validate(raw,2048)
 assert dl('exportNom')[1]==before
 tap('headView');wait('Skin ready')
 assert page.locator('#mapPreview').locator('..').locator('canvas').is_visible()
 name,head=dl('saveUVGuide');assert name=='GNM-head-skin-UV-guide-2048.png';validate(head,2048);assert raw!=head
 tap('toggleUVGuide');assert not page.locator('#mapPreview').locator('..').locator('canvas').is_visible()
 page.locator('[data-skin=vitruvian]').tap();wait('Material updated')
 name,hd=dl('saveUVGuide');assert name=='GNM-head-skin-UV-guide-4096.png';validate(hd,4096)
 assert not errors,errors
 print('Actual tablet Body/Head UV guide overlay, exact transparent 2K/4K image, unchanged native material PASS.')
 b.close()
server.shutdown()
