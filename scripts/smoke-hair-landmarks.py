"""Actual iPad-size touch picking pairs on both real reference heads."""
import os,json,pathlib,tempfile,subprocess,math
from playwright.sync_api import sync_playwright
url=os.environ.get('POSEL_HAIR_LANDMARK_URL','http://127.0.0.1:8765/HairLab/')
folder=pathlib.Path(tempfile.mkdtemp());src=folder/'source.posehair';tgt=folder/'head.obj';pairs=folder/'pairs.json'
subprocess.run(['node','scripts/test-hair-landmarks.mjs'],env={**os.environ,'POSEL_LANDMARK_FIXTURE':str(tgt),'POSEL_LANDMARK_PROJECT':str(src),'POSEL_LANDMARK_POINTS':str(pairs)},check=True)
data=json.loads(pairs.read_text())
directions={'crown':[0,.9,.55],'forehead':[0,.12,1],'nape':[0,.10,-1],'left':[-.95,.05,.42],'right':[.95,.05,.42]}
def normal(v):
 n=math.sqrt(sum(x*x for x in v));return [x/n for x in v]
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def cross(a,b):return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
with sync_playwright() as p:
 chromium=os.environ.get('POSELAB_CHROMIUM')
 browser=p.chromium.launch(**({'executable_path':chromium} if chromium else {}),args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1180,'height':820},is_mobile=True,has_touch=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def dl(id):
  with page.expect_download(timeout=60000) as d:tap(id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def native():tap('export');b=dl('nomTextured');tap('closeExport');return b
 def open_project(f):
  page.locator('#projectFile').set_input_files(str(f));page.wait_for_function("!document.querySelector('#save').disabled&&!document.querySelector('#open').disabled",timeout=60000)
 def library():
  page.locator('button[data-workspace=guides]').tap();page.locator('[data-page=library]').tap()
  if not page.locator('#headTransplantTools').evaluate('(e)=>e.open'):page.locator('#headTransplantTools > summary').tap()
 def preview():
  page.locator('#transplantHeight').fill('39');page.locator('#transplantFile').set_input_files(str(tgt))
  page.wait_for_function("!document.querySelector('#transplantLandmarkEditor').hidden&&document.querySelector('#headName').textContent.startsWith('Mark source')",timeout=60000)
 def point(side,key):
  page.locator('#transplantLandmarkPoint').select_option(key)
  page.wait_for_timeout(60)
  rect=page.locator('#canvas canvas').bounding_box()
  ref=data['refs'][side];dv=[x-y for x,y in zip(data[side][key],ref['center'])]
  d=normal(directions[key]);r=normal([d[2],0,-d[0]]);u=cross(d,r)
  span=max(ref['size'][1],ref['size'][0]/max(.7,rect['width']/rect['height']))*1.3
  x=rect['x']+rect['width']/2+dot(dv,r)*rect['height']/span
  y=rect['y']+rect['height']/2-dot(dv,u)*rect['height']/span
  page.touchscreen.tap(round(x),round(y))
  msg=page.locator('#transplantStatus').inner_text()
  assert 'marked on '+side in msg,(side,key,msg,x,y)
 open_project(src);original=save();assert len(original['guides'])==32
 nom=native();library();page.locator('#transplantLandmarks').check();preview()
 assert page.locator('#previewApply').is_disabled() and page.locator('#transplantUpdate').is_disabled()
 assert page.locator('#save').is_disabled() and page.locator('#export').is_disabled()
 point('source','crown');assert page.locator('#transplantUpdate').is_disabled()
 # Cancel a partial registration: exact project and native output.
 tap('previewCancel');assert save()==original and native()==nom
 preview()
 for key in directions:point('source',key)
 assert 'Source 5/5' in page.locator('#transplantLandmarkCount').inner_text()
 tap('transplantMarkTarget')
 for key in directions:point('target',key)
 assert 'Target 5/5' in page.locator('#transplantLandmarkCount').inner_text()
 assert page.locator('#previewApply').is_disabled() and page.locator('#transplantUpdate').is_enabled()
 tap('transplantUpdate');message=page.locator('#transplantStatus').inner_text();assert 'landmark RMS' in message,message
 assert page.locator('#previewApply').is_enabled(),message
 # Editing landmarks after a valid preview must prevent stale Apply.
 tap('transplantMarkTarget');assert page.locator('#previewApply').is_disabled()
 point('target','crown');tap('transplantUpdate');assert page.locator('#previewApply').is_enabled()
 tap('previewApply');applied=save();assert applied['version']==3 and len(applied['guides'])==len(original['guides'])
 baked=native();assert baked!=nom
 tap('undo');assert save()==original and native()==nom
 tap('redo');assert save()==applied and native()==baked
 out=folder/'applied.posehair';out.write_text(json.dumps(applied));open_project(out);assert save()==applied and native()==baked
 page.set_viewport_size({'width':820,'height':1180});library();assert page.locator('#transplantLandmarks').is_enabled()
 assert not errors,errors
 print('PASS actual mobile landmark pairs, incomplete guard, exact partial Cancel, preview + repeat refinement, native and cross-head Undo/Redo/reopen:',message)
 browser.close()
