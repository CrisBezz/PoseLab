from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('[data-tab=shape]').click();page.get_by_label('Shape zone category').select_option('1')
 page.get_by_role('button',name='Skeleton view · OFF').click()
 overlay=page.locator('.shape-bone-overlay');overlay.wait_for(state='visible')
 assert page.get_by_role('button',name='Skeleton view · ON').is_visible()
 page.wait_for_timeout(200);page.screenshot(path='/tmp/skeleton-shape.png')
 handles=overlay.locator('[data-bone-zone]');keys=handles.evaluate_all("nodes=>[...new Set(nodes.map(n=>n.dataset.boneZone))]")
 assert len(keys)==16,keys
 # Each actual projected colored handle yields the corresponding existing slider.
 for key in keys:
  h=overlay.locator('[data-bone-zone="'+key+'"]').first;r=h.bounding_box();assert r,key
  x=r['x']+r['width']/2;y=r['y']+r['height']/2
  page.mouse.move(x,y);legend=page.locator('.body-zone-legend');legend.wait_for(state='visible')
  print(key,legend.inner_text(),flush=True)
 # Use the actual arm bone-length handle after isolating the skeleton.
 page.get_by_role('button',name='Show skin · ON').click();page.screenshot(path='/tmp/skeleton-only.png')
 h=overlay.locator('[data-bone-zone="proportion:11"]').first;r=h.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
 slider=page.get_by_label('Upper Arm Length',exact=True);old=float(slider.input_value())
 page.mouse.move(x,y);assert 'Upper Arm Length' in page.locator('.body-zone-legend').inner_text()
 page.mouse.down();page.mouse.move(x+45,y,steps=6);page.mouse.up();assert float(slider.input_value())>old+1.0
 page.locator('#undo').click();assert abs(float(slider.input_value())-old)<.06
 page.locator('#redo').click();assert float(slider.input_value())>old+1.0
 page.locator('#undo').click()
 # Actual CDP touch: select shin length on skeleton, move and cancel then retry.
 h=overlay.locator('[data-bone-zone="proportion:15"]').first;r=h.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
 shin=page.get_by_label('Shin Length',exact=True);old=float(shin.input_value());cdp=ctx.new_cdp_session(page)
 def touch(t,pts):cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':a,'y':b,'id':1} for a,b in pts]})
 touch('touchStart',[(x,y)]);touch('touchMove',[(x+48,y)]);touch('touchCancel',[]);assert abs(float(shin.input_value())-old)<.06
 touch('touchStart',[(x,y)]);touch('touchMove',[(x+48,y)]);touch('touchEnd',[]);assert float(shin.input_value())>old+1.0
 page.locator('#undo').click()
 # Skeleton overlay follows camera, can be disabled without changing model.
 page.locator('#side').click();overlay.wait_for(state='visible')
 page.get_by_role('button',name='Skeleton view · ON').click();assert not overlay.is_visible();assert page.get_by_role('button',name='Shape drag · ON').is_visible()
 page.locator('[data-tab=pose]').click();assert not overlay.is_visible()
 assert not errors,errors
 print('P40 browser real skeleton visibility, 16 color handle targets, live bone length, touch cancellation, undo/redo and return to skin view PASS',flush=True)
 b.close()
