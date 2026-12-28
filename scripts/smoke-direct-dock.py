"""Viewport Done and left/right hand framing without altering coefficients."""
from workflow_nav import go_tab
import json,os,io
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from browser_save import save_text
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 done=page.locator('#directDone');status=page.locator('#selection');assert not done.is_visible()
 baseline=json.loads(save_text(page,real=True))
 page.locator('[data-tab=shape]').click()
 page.get_by_role('button',name='Skeletal proportions drag · OFF').click()
 assert done.is_visible() and 'Skeletal proportions' in status.inner_text()
 page.locator('.shape-bone-overlay').wait_for(state='visible')
 done.click();assert not done.is_visible() and not page.locator('.shape-bone-overlay').is_visible()
 assert page.get_by_role('button',name='Skeletal proportions drag · OFF').is_visible()
 assert json.loads(save_text(page))==baseline
 go_tab(page,'detail')
 group=page.locator('details[data-pca-group=hand-identity]');group.locator('summary').click()
 group.get_by_role('button',name='Viewport drag · OFF').click()
 assert done.is_visible() and 'Hand identity' in status.inner_text()
 canvas=page.locator('#canvas canvas')
 page.wait_for_timeout(200);a=Image.open(io.BytesIO(canvas.screenshot())).convert('RGB')
 group.get_by_role('button',name='Frame left hand').click();page.wait_for_timeout(200);left=Image.open(io.BytesIO(canvas.screenshot())).convert('RGB')
 assert ImageChops.difference(a,left).getbbox()
 group.get_by_role('button',name='Frame right hand').click();page.wait_for_timeout(200);right=Image.open(io.BytesIO(canvas.screenshot())).convert('RGB')
 assert not ImageChops.difference(a,right).getbbox()
 assert json.loads(save_text(page))==baseline
 # Actual touch-first layout: use portrait iPad and verify Done fully on screen.
 page.set_viewport_size({'width':834,'height':1194});page.wait_for_timeout(150)
 box=done.bounding_box();assert box and box['x']>=0 and box['x']+box['width']<=834
 done.tap();assert not done.is_visible() and group.get_by_role('button',name='Viewport drag · OFF').is_visible()
 page.get_by_role('button',name='Face drag · OFF').click();assert done.is_visible() and 'Facial posing' in status.inner_text()
 done.tap();assert not done.is_visible() and page.get_by_role('button',name='Face drag · OFF').is_visible()
 assert json.loads(save_text(page))==baseline
 assert not errors,errors
 print('Direct viewport Done, named skeleton cleanup, hand framing roundtrip, portrait touch exit and unchanged project state passed.')
 b.close()
