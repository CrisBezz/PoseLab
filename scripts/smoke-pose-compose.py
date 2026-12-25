from playwright.sync_api import sync_playwright
from browser_save import save_text
import os, json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(id):page.locator('#'+id).click()
 def btn(n):page.get_by_role('button',name=n,exact=True).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def group(n):
  d=page.locator('details').filter(has=page.locator('summary',has_text=n)).first
  if not d.evaluate('d=>d.open'):d.locator('summary').click()
 btn('Wave');wave=save(True)
 group('My poses');page.get_by_label('Pose name').fill('Wave');btn('Save pose')
 btn('Stride');stride=save();page.get_by_label('Pose region').select_option('rightArm')
 btn('Apply saved pose');mixed=save()
 arm=slice(8*3,32*3)
 assert mixed['rotations'][arm]==wave['rotations'][arm] and mixed['rotations'][:8*3]==stride['rotations'][:8*3] and mixed['rotations'][32*3:]==stride['rotations'][32*3:]
 assert mixed['translation']==stride['translation'] and mixed['identity']==stride['identity']
 click('undo');assert save()==stride
 btn('Blend saved pose');page.get_by_label('Pose strength').fill('50');btn('Apply blend');half=save()
 assert half['rotations'][arm]!=stride['rotations'][arm] and half['rotations'][arm]!=wave['rotations'][arm] and half['rotations'][:24]==stride['rotations'][:24] and half['rotations'][96:]==stride['rotations'][96:]
 click('undo');assert save()==stride
 group('Pose editing');btn('Flip pose');flipped=save();assert flipped['rotations']!=stride['rotations'] and flipped['translation']==stride['translation']
 click('undo');assert save()==stride
 btn('Copy left → right');copied=save();assert copied['rotations'][96:168]==stride['rotations'][96:168] and copied['rotations'][180:]==stride['rotations'][180:] and copied['rotations']!=stride['rotations']
 click('undo');assert save()==stride
 page.get_by_label('Reset region',exact=True).select_option('rightArm');btn('Reset region');reset=save()
 assert all(x==0 for x in reset['rotations'][arm]) and reset['rotations'][:24]==stride['rotations'][:24] and reset['rotations'][96:]==stride['rotations'][96:]
 click('undo');assert save()==stride
 page.locator('[data-pin=left_foot]').click();group('Pose editing');btn('Flip pose');assert 'Unpin' in page.locator('#notice').inner_text();assert save()==stride
 page.locator('[data-pin=left_foot]').click()
 page.set_viewport_size({'width':834,'height':1194});group('My poses');assert page.get_by_label('Pose region').is_visible()
 assert not errors,errors
 print('P10.0 browser PASS: partial apply/blend/reset, flip/copy, exact untouched regions, undo and pinned refusal, portrait.')
 b.close()
