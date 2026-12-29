"""Fibre grooming and preview navigation regression using actual GNM and mobile input."""
from playwright.sync_api import sync_playwright
import os,json
url=os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSEL_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def ready():
  page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')&&!document.querySelector('#captureStudio').disabled",timeout=60000)
  assert page.locator('#renderToggle').get_attribute('aria-pressed')=='true'
 def save():
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())
 def open_(id):page.locator('#'+id).evaluate('(el)=>el.open=true')
 def range_(id,value):page.locator('#'+id).evaluate('(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}))}',value)
 def pen(points):
  c=page.context.new_cdp_session(page)
  for i,(x,y) in enumerate(points):
   typ='mousePressed' if i==0 else 'mouseReleased' if i==len(points)-1 else 'mouseMoved'
   c.send('Input.dispatchMouseEvent',{'type':typ,'x':x,'y':y,'button':'none' if typ=='mouseMoved' else 'left','buttons':0 if typ=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
  c.detach()
 open_('studioTools');page.locator('#fibreQuality').select_option('draft');ready()
 page.locator('#fibreCardCore').uncheck();ready()
 base=save()
 open_('scalpTools');tap('maskMode');ready();screen=page.locator('#canvas canvas').screenshot()
 range_('strength',1);pen([(400,190),(420,185),(440,180),(460,185),(480,190)])
 painted=save();assert painted['groomView']=='render' and 'scalpMasks' in painted and painted['guides']==base['guides']
 assert page.locator('#canvas canvas').screenshot()!=screen
 page.locator('#maskHideHair').check();assert 'hidden by choice' in page.locator('#strandCount').inner_text()
 page.locator('#maskHideHair').uncheck();ready()
 tap('maskDone');ready()
 page.locator('[data-group=Crown]').tap();page.locator('[data-mode=comb]').tap();ready()
 pen([(400,190),(420,185),(440,180),(460,185),(480,190)])
 ready();combed=save();assert combed['groomView']=='render' and combed['guides']!=base['guides']
 # Preview intentionally blocks mutations, but summaries, scroll, and View exit remain accessible.
 open_('groomShapeTools');range_('groomGravity',.6)
 page.locator('#previewActions').wait_for(state='visible')
 assert page.locator('#save').is_disabled()
 page.locator('#headTools summary').tap();assert page.locator('#headTools').get_attribute('open') is not None
 page.locator('#localTools summary').tap();assert page.locator('#localTools').get_attribute('open') is not None
 assert page.locator('#previewActions').is_visible()
 page.locator('[data-mode=view]').tap();page.locator('#previewActions').wait_for(state='hidden')
 ready();assert save()['guides']==combed['guides']
 assert page.locator('#defaultHead').evaluate('(el)=>!el.closest("[inert]")')
 # Portrait sticky preview escape with remote owner below the fold.
 page.set_viewport_size({'width':820,'height':1180});open_('cardShapeTools')
 page.locator('#cardShapeScope').select_option('group');range_('cardRidge',.4)
 page.locator('#previewActions').wait_for(state='visible');tap('previewCancel');ready()
 assert save()['guides']==combed['guides'];assert not errors,errors
 print('PASS H19 actual mobile Pencil mask and comb retain fibre rendering, optional bare scalp, preview summary navigation and View exit, portrait sticky Cancel.')
 b.close()
