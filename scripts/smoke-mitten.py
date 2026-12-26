from playwright.sync_api import sync_playwright
from browser_save import save_text
import os,json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 page.get_by_role('button',name='T Pose',exact=True).click()
 before=save(True);sel=page.get_by_label('Select joint')
 assert sel.locator('option').count()==65
 sel.select_option(label='left hand index 2');click('fk');assert 'index' in page.locator('#selection').text_content()
 click('handPoints');assert page.locator('#handPoints').text_content()=='Mitten'
 assert sel.locator('option').count()==25 and page.locator('#selection').text_content()=='left hand'
 assert save()==before
 click('ik');assert page.locator('#ik').get_attribute('aria-pressed')=='true'
 click('handPoints');assert sel.locator('option').count()==65
 assert save()==before
 sel.select_option(label='left hand index 2');click('fk')
 assert 'index' in page.locator('#selection').text_content()
 page.get_by_label('Bone X').fill('12')
 assert save()['rotations']!=before['rotations']
 click('undo');assert save()==before
 click('workspace');assert page.locator('#headStudioLink').get_attribute('href')=='http://127.0.0.1:8765/HeadStudio/'
 assert not errors,errors
 print('Mitten: 40 finger nodes hidden, selected finger promotes to wrist, FK/IK, re-enable and fine edit, exact pose/undo, Head Studio link.')
 b.close()
