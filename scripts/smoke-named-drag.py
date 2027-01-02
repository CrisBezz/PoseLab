"""Explicit per-group drag entry points and genuine coloured bone manipulation."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')+'/Studio/')
 page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('[data-tab=shape]').click()
 sel=page.get_by_label('Shape zone category')
 def toggle(label,on=False):
  page.get_by_role('button',name=label+' drag · '+('ON' if on else 'OFF'),exact=True).click()
 def active(label):
  assert page.get_by_role('button',name=label+' drag · ON',exact=True).get_attribute('aria-pressed')=='true'
 toggle('Body measurements');active('Body measurements');assert sel.input_value()=='0'
 toggle('Skeletal proportions');active('Skeletal proportions');assert sel.input_value()=='1'
 overlay=page.locator('.shape-bone-overlay');overlay.wait_for(state='visible')
 page.get_by_role('button',name='Isolate skeleton · OFF').click();overlay.wait_for(state='visible')
 assert page.get_by_role('button',name='Show skin · OFF').is_visible()
 page.get_by_role('button',name='Isolate skeleton · ON').click()
 assert len(set(overlay.locator('[data-bone-zone]').evaluate_all('nodes=>nodes.map(n=>n.dataset.boneZone)')))==16
 # The SVG is regenerated on render frames. Sample the live node and its screen
 # rectangle atomically, instead of holding an element that may be detached.
 h=overlay.locator('[data-bone-zone="proportion:11"]').first
 h.wait_for(state='visible',timeout=10000)
 point=page.wait_for_function("""()=>{const n=document.querySelector('.shape-bone-overlay:not([hidden]) [data-bone-zone="proportion:11"]');if(!n)return false;const r=n.getBoundingClientRect();return r.width&&r.height?{x:r.x+r.width/2,y:r.y+r.height/2}:false}""",timeout=10000).json_value()
 x,y=point['x'],point['y']
 slider=page.get_by_label('Upper Arm Length',exact=True);old=float(slider.input_value())
 page.mouse.move(x,y);assert 'Upper Arm Length' in page.locator('.body-zone-legend').inner_text()
 page.mouse.down();page.mouse.move(x+30,y,steps=5);page.mouse.up();assert float(slider.input_value())>old+.6
 page.locator('#undo').click();assert abs(float(slider.input_value())-old)<.06
 page.locator('#redo').click();assert float(slider.input_value())>old+.6
 page.locator('#undo').click()
 face=page.locator('details.physique-group').filter(has=page.locator('summary',has_text='Face measurements'))
 face.locator(':scope > summary').click();toggle('Facial measurements');active('Facial measurements');assert sel.input_value()=='2'
 assert not overlay.is_visible()
 toggle('Facial measurements',True);assert page.get_by_role('button',name='Shape drag · OFF').is_visible()
 toggle('Skeletal proportions');overlay.wait_for(state='visible')
 page.locator('[data-tab=pose]').click();assert not overlay.is_visible()
 assert not errors,errors
 print('Named Body, Skeletal and Facial drag modes, real bone shortening/lengthening owner, exclusive switching, Undo/Redo and exit verified.')
 b.close()
