"""Exact type-in and actual skeletal projected handles in the real app."""
import json,os
from browser_save import save_text
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.get_by_role('button',name='Wave',exact=True).click();before=json.loads(save_text(page,real=True))
 page.locator('[data-tab=shape]').click();page.get_by_label('Shape zone category').select_option('1');page.get_by_role('button',name='Skeleton view · OFF').click()
 overlay=page.locator('.shape-bone-overlay');overlay.wait_for(state='visible');h=overlay.locator('[data-bone-zone="proportion:11"]').first;r=h.bounding_box();assert r
 x=r['x']+r['width']/2;y=r['y']+r['height']/2;page.mouse.move(x,y);assert 'cm' in page.locator('.body-zone-legend').inner_text();page.mouse.click(x,y)
 length=page.get_by_label('Selected bone length in centimetres');assert 'Upper Arm Length' in page.locator('.bone-length-readout label').inner_text()
 old=float(length.input_value());target=round(old+1.5,1);assert target<float(length.get_attribute('max'))
 length.fill(str(target));page.get_by_role('button',name='Set cm').click()
 assert abs(float(length.input_value())-target)<.051
 new=json.loads(save_text(page));assert new['rotations']==before['rotations'] and new['expression']==before['expression']
 assert [i for i,(a,b) in enumerate(zip(new['identity'],before['identity'])) if a!=b]==[11]
 page.screenshot(path='/tmp/skeleton-length.png')
 # Exact invalid request cannot modify prior valid shape.
 length.fill(str(float(length.get_attribute('max'))+10));page.get_by_role('button',name='Set cm').click();assert json.loads(save_text(page))==new
 page.locator('#undo').click();assert abs(float(length.input_value())-old)<.051
 page.locator('#redo').click();assert abs(float(length.input_value())-target)<.051
 page.locator('#side').click();overlay.wait_for(state='visible');assert abs(float(length.input_value())-target)<.051
 assert not errors,errors;print('P40.1 real browser exact cm input, one coefficient only, pose preserved, out-of-range atomic refusal, Undo/Redo and posed side-view measurements passed',flush=True)
 b.close()
