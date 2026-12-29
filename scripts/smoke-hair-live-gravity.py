"""H33 real mobile browser incremental gravity, Pencil grab, pause, apply/cancel."""
from playwright.sync_api import sync_playwright
import os, json, math, struct
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSEL_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_LIVE_URL','http://127.0.0.1:8795/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def save():
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())
 def value(id,v):page.locator('#'+id).evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}))}',v)
 def pen(c,typ,x,y):
  c.send('Input.dispatchMouseEvent',{'type':typ,'x':x,'y':y,'button':'none' if typ=='mouseMoved' else 'left','buttons':0 if typ=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
 def until_live():
  page.wait_for_function("document.querySelector('#liveStatus').textContent.includes('step ')",timeout=60000)
 def arc(g):return sum(math.dist(a,b) for a,b in zip(g['points'],g['points'][1:]))
 c=page.context.new_cdp_session(page)
 for t,x,y in [('mousePressed',508,233),('mouseReleased',508,233),('mousePressed',535,244),('mouseMoved',555,250),('mouseMoved',578,269),('mouseMoved',605,305),('mouseMoved',635,345),('mouseReleased',645,380)]:pen(c,t,x,y)
 original=save();assert len(original['guides'])==2
 tap('quickGravity');page.locator('#settleScope').select_option('selected');value('settleGravity',0)
 tap('liveStart');until_live();assert page.locator('#previewActions').is_visible() and page.locator('#save').is_disabled()
 # The last authored tip is at the end of the freshly drawn free-space path.
 pen(c,'mousePressed',635,345);page.wait_for_timeout(120)
 assert 'Pencil grab' in page.locator('#hint').inner_text(),page.locator('#hint').inner_text()
 for x,y in [(625,335),(610,320),(595,300)]:pen(c,'mouseMoved',x,y);page.wait_for_timeout(120)
 pen(c,'mouseReleased',595,300)
 value('settleGravity',1);page.wait_for_timeout(800);tap('livePause')
 assert 'Paused' in page.locator('#liveStatus').inner_text()
 tap('livePause');until_live();tap('previewCancel')
 assert save()==original
 tap('liveStart');until_live();page.wait_for_timeout(800);tap('previewApply')
 applied=save();assert applied['guides'][0]==original['guides'][0]
 a,bguide=original['guides'][1],applied['guides'][1]
 assert a['points'][0]==bguide['points'][0] and a['points']!=bguide['points']
 assert abs(arc(a)-arc(bguide))<arc(a)*.008
 tap('undo');assert save()==original
 tap('redo');assert save()==applied
 tap('export')
 with page.expect_download() as d:tap('nomTextured')
 raw=d.value.path().read_bytes();meta=json.loads(raw[72:72+struct.unpack_from('<Q',raw,32)[0]])['meshes'][0];assert meta['count_face']>0
 tap('closeExport')
 assert not errors,errors
 c.detach();b.close()
 print('PASS H33 mobile Pencil grab/release, pause/resume, exact Cancel and Undo/Redo, actual native NOM, preserved unrelated root/guide and arc.')
