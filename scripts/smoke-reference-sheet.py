from playwright.sync_api import sync_playwright
from browser_save import save_text
from pathlib import Path
import base64,io,os,struct,numpy as np
from PIL import Image

def check_png(data,w,h):
 im=Image.open(io.BytesIO(data)).convert('RGB');assert im.size==(w,h)
 rgb=np.asarray(im)
 for k in range(4):
  x=k%2*w//2;y=k//2*h//2;tile=rgb[y+int(h*.04):y+h//2-5,x+5:x+w//2-5]
  # Real shaded character occupies a substantial central silhouette; no blank tiles.
  bg=tile[5,5];mask=np.max(np.abs(tile.astype(np.int16)-bg.astype(np.int16)),axis=2)>12
  assert .025<mask.mean()<.75,(k,mask.mean())
 return rgb
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(i):page.locator('#'+i).click()
 def btn(n):page.get_by_role('button',name=n,exact=True).click()
 def preview():return base64.b64decode(page.locator('#sheetCanvas').evaluate("c=>c.toDataURL('image/png').split(',')[1]"))
 def sheet():
  click('export');click('referenceSheet');assert page.locator('#sheetDialog').is_visible();assert 'Ready' in page.locator('#sheetStatus').text_content()
 btn('Wave');click('front');page.wait_for_timeout(350);before=save_text(page);view=page.locator('#canvas canvas').screenshot()
 sheet();first=preview();check_png(first,768,960);Path('/tmp/pose-sheet-preview.png').write_bytes(first)
 page.locator('#sheetBackground').select_option('light');light=preview();assert light!=first;check_png(light,768,960)
 page.locator('#sheetWire').check();wire=preview();assert wire!=light;check_png(wire,768,960)
 page.locator('#sheetBones').check();bones=preview();assert bones!=wire;check_png(bones,768,960)
 with page.expect_download() as dl:click('saveSheet')
 image=Path(dl.value.path()).read_bytes();check_png(image,2048,2560);Path('/tmp/pose-sheet-preview-overlay.png').write_bytes(image)
 click('closeSheet');assert save_text(page)==before;page.wait_for_timeout(350)
 after=page.locator('#canvas canvas').screenshot();a=np.asarray(Image.open(io.BytesIO(view))).astype(np.int16);after_pixels=np.asarray(Image.open(io.BytesIO(after))).astype(np.int16);diff=np.max(np.abs(a-after_pixels),axis=2);assert diff.mean()<.05 and np.mean(diff>10)<.0001,'Viewport changed after reference sheet'
 # Independent own mesh sheet, guide hidden regardless of current viewport.
 page.locator('[data-tab=own]').click();click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')")
 sheet();assert not page.locator('#sheetBonesRow').is_visible();check_png(preview(),768,960)
 click('closeSheet');click('ownWrists');click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 page.locator('[data-tab=pose]').click();btn('Stride');before=save_text(page)
 sheet();assert page.locator('#sheetBonesRow').is_visible();check_png(preview(),768,960)
 page.set_viewport_size({'width':834,'height':1194});assert page.locator('#sheetCanvas').is_visible()
 click('closeSheet');assert save_text(page)==before
 assert not errors,errors
 print('P10.3 browser PASS: actual 4-view GNM and Own sheet, dark/light, wire/rig, high-resolution PNG, portrait, exact prior pose and viewport.')
 b.close()
