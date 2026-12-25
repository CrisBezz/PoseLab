"""P9.1 native file-chooser path with actual bound Own mesh, generic photo
provider MIME, invalid image refusal, retained reference and native posing."""
from playwright.sync_api import sync_playwright
from browser_save import save_text
from pathlib import Path
import os,urllib.request,hashlib,json,base64,struct,tempfile
with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
 image=urllib.request.urlopen('https://storage.googleapis.com/mediapipe-assets/pose.jpg',timeout=90).read()
 assert hashlib.sha256(image).hexdigest()=='c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b'
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];posts=[];external=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.on('request',lambda r:posts.append(r.url) if r.method not in ['GET','HEAD','OPTIONS'] else None);page.on('request',lambda r:external.append(r.url) if r.url.startswith('https://') else None)
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def status(x,timeout=120000):page.wait_for_function('(p)=>document.querySelector("#photoStatus")?.textContent.includes(p)',arg=x,timeout=timeout)
 def choose(name,typ,buf):
  with page.expect_file_chooser() as chooser:page.locator('#choosePhoto').tap()
  chooser.value.set_files({'name':name,'mimeType':typ,'buffer':buf})
 def native(layer=False):
  click('export');page.locator('#nomLayer').set_checked(layer)
  with page.expect_download() as dl:click('nom')
  data=Path(dl.value.path()).read_bytes();click('closeExport')
  j,l,bo,_=struct.unpack_from('<4Q',data,24);meta=json.loads(data[j:j+l])['meshes'][0];v=meta['vertices']
  return data[bo+v['offset']:bo+v['offset']+v['length']]
 page.locator('[data-tab=own]').click();click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')")
 click('ownWrists');click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 baseline=save(real=True)
 # Use a real modified-weight rig, then retain its exact binding throughout.
 click('ownPaintWeights');page.locator('#ownBone').select_option(label='left hand');click('front');page.wait_for_timeout(300)
 box=page.locator('#canvas canvas').bounding_box();page.locator('#ownWeightRadius').fill('15')
 page.touchscreen.tap(box['x']+box['width']*.5,box['y']+box['height']*.31);click('orbit')
 base=save();assert base['binding']['weights']!=baseline['binding']['weights']
 source=base64.b64decode(base['mesh']['positions']);assert native()==source
 page.locator('[data-tab=photo]').click()
 # Routine pin updates must not physically replace the native file chooser.
 page.evaluate("window.savedPhotoInput=document.querySelector('#photoFile')")
 page.locator('[data-pin=left_foot]').click();assert page.evaluate("window.savedPhotoInput===document.querySelector('#photoFile')")
 page.locator('[data-pin=left_foot]').click()
 # The actual previous app rejected these identical valid JPEG bytes.
 choose('reference.jpg','application/octet-stream',image);status('Person detected')
 assert page.locator('#photoCanvas').is_visible();assert page.locator('#matchPhoto').is_enabled()
 assert save()==base
 reference=page.locator('#photoCanvas').evaluate('c=>c.toDataURL()')
 # Re-select with a misleading extension and a generic/empty MIME, proving
 # header-based validation rather than the file label. Actual decoding.
 choose('reference.heic','',image);status('Person detected')
 assert page.locator('#photoCanvas').evaluate('c=>c.toDataURL()')==reference
 # Unsupported replacement leaves the last working photo and own rig intact.
 choose('bad.jpg','image/jpeg',b'<html>invalid raster</html>');status('Previous reference kept.')
 assert page.locator('#photoCanvas').evaluate('c=>c.toDataURL()')==reference
 assert page.locator('#matchPhoto').is_enabled();assert save()==base
 click('matchPhoto');status('joints matched')
 fitted=save();assert fitted['driver']['rotations']!=base['driver']['rotations']
 assert fitted['mesh']==base['mesh'] and fitted['binding']==base['binding']
 posed=native(True);assert posed!=source
 click('undo');assert save()==base;click('redo');assert save()==fitted
 # Reopen Photo after pose tab changes and keep the reference.
 page.locator('[data-tab=pose]').click();page.locator('[data-tab=photo]').click()
 assert page.locator('#photoCanvas').is_visible()
 click('clearPhoto');assert not page.locator('#photoCanvas').is_visible();assert save()==fitted
 # Re-pick same image after clear. Scan again, Match enabled, same data.
 choose('reference.jpg','application/octet-stream',image);status('Person detected')
 assert page.locator('#matchPhoto').is_enabled()
 page.locator('[data-tab=own]').click();click('ownRestoreBind');assert native()==source
 assert not posts,posts;assert not external,external;assert not errors,errors
 print('P9.1 bound Own Photo PASS: actual native chooser, generic/empty mismatched MIME, retained valid preview after invalid replacement, private inference, exact edited weights/mesh, Match, Undo/Redo and NOM.',flush=True);b.close()
