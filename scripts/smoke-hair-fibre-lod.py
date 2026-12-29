"""Real default mobile HairLab adaptive draw budget, measured actual WebGL triangles."""
from playwright.sync_api import sync_playwright
import os,re,json
from PIL import Image,ImageChops
import io
url=os.environ.get('POSEL_HAIR_LOD_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('THREE.WebGLProgram' in m.text or 'Shader Error' in m.text or 'WebGL' in m.text) else None)
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def dl(id):
  with page.expect_download() as d:tap(id)
  return d.value.path().read_bytes()
 def ready():
  page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')&&!document.querySelector('#captureStudio').disabled",timeout=60000)
 def budget(expected):
  page.wait_for_function("v=>document.querySelector('#fibreLODInfo').textContent.includes(v)",arg=expected,timeout=60000)
 def profile():
  tap('profileViewport');page.wait_for_function("document.querySelector('#profileResult').textContent.includes('rendered triangles')",timeout=60000)
  return int(re.search(r'([\d,]+) rendered triangles',page.locator('#profileResult').inner_text()).group(1).replace(',',''))
 def pinch(start,end):
  c=page.context.new_cdp_session(page)
  def points(radius):return [{'x':450-radius,'y':320,'id':1},{'x':450+radius,'y':320,'id':2}]
  c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':points(start)})
  c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':points(end)})
  c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});c.detach()
 page.locator('button[data-workspace=guides]').tap()
 page.locator('[data-page=library]').tap()
 page.locator('[data-style=bob]').tap()
 page.locator('button[data-workspace=render]').tap();page.locator('[data-page=fibre]').tap()
 if page.locator('#guideOnly').get_attribute('aria-pressed')=='true':tap('guideOnly')
 page.locator('#fibreQuality').select_option('draft');ready()
 assert not page.locator('#fibreAutoLOD').is_checked()
 tap('front')
 before=dl('save')
 # Actual export settings identical before and after camera/LOD change.
 tap('export');page.locator('#fibreBakeSegments').select_option('8');nom=dl('fibreNOM');card=dl('nomTextured');tap('closeExport')
 page.locator('#fibreAutoLOD').check();ready();budget('3,840 / 3,840')
 pinch(160,40);budget('960 / 3,840')
 assert page.locator('#renderToggle').get_attribute('aria-pressed')=='true'
 assert page.locator('#guideOnly').get_attribute('aria-pressed')=='false'
 low=profile()
 auto=Image.open(io.BytesIO(page.locator('#canvas canvas').screenshot())).convert('RGB')
 assert page.locator('#fibreQuality').input_value()=='draft'
 assert dl('save')==before
 # Manual full budget at the exact same camera. Profile reports actual
 # renderer triangles, not inferred geometry metadata or CSS-only labels.
 page.locator('#fibreAutoLOD').uncheck();ready()
 full=profile();manual=Image.open(io.BytesIO(page.locator('#canvas canvas').screenshot())).convert('RGB')
 assert full-low>=115200,(full,low)
 assert ImageChops.difference(auto,manual).getbbox() is not None
 assert dl('save')==before
 tap('export');page.locator('#fibreBakeSegments').select_option('8');assert dl('fibreNOM')==nom;assert dl('nomTextured')==card;tap('closeExport')
 # Re-enable at far zoom; frame returns up, regardless of recent incidental
 # load. No changes to view selection or author state.
 page.locator('#fibreAutoLOD').check();ready();budget('960 / 3,840');tap('front');budget('3,840 / 3,840')
 assert dl('save')==before
 page.set_viewport_size({'width':820,'height':1180})
 assert page.locator('#fibreAutoLOD').is_visible()
 assert not errors,errors
 b.close()
 print('PASS H40 mobile Pencil/finger viewport Auto zoom pinch and full override; actual rendered triangles',full,'→',low,'(reduction',full-low,'); same camera visible difference; project and native fibre/card exports byte exact')
