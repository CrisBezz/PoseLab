"""H38 actual mobile browser opt-in detailed scalp and guide segment contact."""
from playwright.sync_api import sync_playwright
import os, json, math
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSEL_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_CONTACT_URL','http://127.0.0.1:8795/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def save():
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())
 def value(id,v):page.locator('#'+id).evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}))}',v)
 def pen(c,typ,x,y):
  c.send('Input.dispatchMouseEvent',{'type':typ,'x':x,'y':y,'button':'none' if typ=='mouseMoved' else 'left','buttons':0 if typ=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
 def stroke(points):
  for i,(x,y) in enumerate(points):pen(c,'mousePressed' if i==0 else 'mouseReleased' if i==len(points)-1 else 'mouseMoved',x,y)
 def waitlive(enabled=True):
  page.wait_for_function("(flag)=>{const t=document.querySelector('#liveStatus').textContent;return t.includes('step ')&&(!flag||t.includes('segment deficit')&&t.includes('segment pairs'))}",arg=enabled,timeout=60000)
 def arc(g):return sum(math.dist(a,b) for a,b in zip(g['points'],g['points'][1:]))
 c=page.context.new_cdp_session(page)
 stroke([(508,233),(510,253),(538,274),(595,320),(635,345),(645,380)])
 stroke([(535,244),(550,260),(565,280),(580,310),(595,345),(620,380)])
 original=save();assert len(original['guides'])==2
 tap('quickGravity');page.locator('#settleScope').select_option('all');value('settleGravity',0);value('settleStiff',0)
 assert not page.locator('#liveDetailedContact').is_checked()
 tap('liveStart');waitlive(False)
 assert 'segment deficit' not in page.locator('#liveStatus').inner_text()
 tap('previewCancel');assert save()==original
 tap('liveDetailedContact');tap('settleGuideContact');value('settleGap',8)
 tap('liveStart');waitlive()
 assert page.locator('#liveDetailedContact').is_disabled() and page.locator('#settleGuideContact').is_disabled()
 page.wait_for_timeout(350)
 tap('livePause')
 # Apply/cancel controls remain sticky even when the enhanced solver is paused.
 assert page.locator('#previewActions').is_visible()
 tap('previewCancel');assert save()==original
 tap('liveStart');waitlive();value('settleGravity',1);page.wait_for_timeout(1200)
 tap('previewApply');applied=save()
 for a,g in zip(original['guides'],applied['guides']):
  assert a['points'][0]==g['points'][0]
  assert abs(arc(a)-arc(g))<arc(a)*.008
 assert original['guides']!=applied['guides']
 tap('undo');assert save()==original
 tap('redo');assert save()==applied
 assert not page.locator('#liveDetailedContact').is_disabled()
 tap('liveDetailedContact');tap('settleGuideContact')
 assert not page.locator('#liveDetailedContact').is_checked() and not page.locator('#settleGuideContact').is_checked()
 assert not errors,errors
 c.detach();b.close()
 print('PASS H38 mobile Pencil-authored guides, optional live segment and bundle contact, retained roots/arc, sticky Apply/Cancel and exact Undo/Redo.')
