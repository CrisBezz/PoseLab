"""Real Body Studio advanced skin/skeletal direct modes and the existing sliders."""
import os
from playwright.sync_api import sync_playwright

url=os.getenv('POSEL_TEST_URL','http://127.0.0.1:8765')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('POSEL_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1194,'height':834},has_touch=True,device_scale_factor=1)
 page=ctx.new_page();page.goto(url+'/Studio/',wait_until='domcontentloaded');page.wait_for_selector('body[data-ready=true]',timeout=120000)
 canvas=page.locator('#canvas canvas');page.locator('[data-tab=shape]').click()
 cdp=ctx.new_cdp_session(page)
 def drag(x,y,cancel=False):
  for typ,pts in [('touchStart',[(x,y)]),('touchMove',[(x-31,y)]),('touchCancel' if cancel else 'touchEnd',[])]:
   cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':a,'y':b,'id':1} for a,b in pts]})
 for key,count,label in [('body-morphs',32,'Body 1'),('skeletal-pca',16,'Skeleton 1')]:
  group=page.locator('details[data-pca-group="'+key+'"]')
  group.locator('summary').click();group.locator('.pca-mode-controls select').select_option(label=label);group.get_by_role('button',name='Viewport drag · OFF').click();assert group.get_by_role('button',name='Auto region pick · OFF').is_visible()
  assert group.locator('select option').count()==count
  original=group.get_by_label(label,exact=True);before=float(original.input_value())
  if key=='skeletal-pca':
   group.get_by_role('button',name='Isolate PCA skeleton · OFF').click();assert group.get_by_role('button',name='Isolate PCA skeleton · ON').is_visible()
   circle=page.locator('svg.pca-bone-overlay:visible circle').first;circle.wait_for()
   x,y=circle.evaluate("e=>{let r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}")
  else:
   r=canvas.bounding_box();hit=None;legend=page.locator('.pca-zone-legend')
   for dx,dy in [(a,b) for b in [.42,.5,.58,.34,.66] for a in [.5,.46,.54,.42,.58]]:
    x,y=r['x']+r['width']*dx,r['y']+r['height']*dy
    page.mouse.move(r['x']+5,r['y']+5);page.mouse.move(x,y)
    if legend.is_visible():hit=(x,y);break
   assert hit,'No actual body influence ray found'
  drag(x,y,True);assert abs(float(original.input_value())-before)<.001
  drag(x,y);after=float(original.input_value());assert after<before-.05,(label,before,after)
  page.locator('#undo').click();assert abs(float(original.input_value())-before)<.001
  page.locator('#redo').click();assert abs(float(original.input_value())-after)<.001
  page.locator('#undo').click();group.get_by_role('button',name='Viewport drag · ON').click()
  assert not page.locator('.pca-zone-legend').is_visible()
 print('Advanced body and skeletal PCA true viewport drag, negative values, touch cancellation, precise slider parity, one Undo/Redo, and off passed.')
 browser.close()
