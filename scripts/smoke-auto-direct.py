"""Automatic real PCA region selection, no preliminary raw slider interaction."""
import json,os
from playwright.sync_api import sync_playwright
from browser_save import save_text
from workflow_nav import go_tab
url=os.getenv('POSEL_TEST_URL','http://127.0.0.1:8765')
groups=[('body-morphs','shape'),('skeletal-pca','shape'),('face-identity','detail'),('hand-identity','detail'),('expression-modes','detail')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,device_scale_factor=1,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=120000)
 cdp=ctx.new_cdp_session(page);canvas=page.locator('#canvas canvas');legend=page.locator('.pca-zone-legend')
 def pose():
  raw=json.loads(save_text(page))
  return {k:raw[k] for k in ['identity','expression','rotations','translation']}
 baseline=pose()
 def touch(kind,x,y):
  cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind in ('touchCancel','touchEnd') else [{'x':x,'y':y,'id':1}]})
 for key,tab in groups:
  go_tab(page,tab);group=page.locator('details[data-pca-group='+key+']')
  if group.get_attribute('open') is None:group.locator(':scope > summary').click()
  group.get_by_role('button',name='Viewport drag · OFF').click()
  assert group.get_by_role('button',name='Auto region pick · ON').is_visible()
  picker=group.locator('.pca-mode-controls select');default=picker.input_value()
  r=canvas.bounding_box();points=[]
  if key=='skeletal-pca':
   page.locator('.pca-bone-overlay:visible circle').first.wait_for()
   points=page.locator('.pca-bone-overlay:visible circle').evaluate_all('els=>els.map(e=>{let b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})')
  else:
   for dy in [.5,.40,.60,.34,.66,.45,.55,.25,.72]:
    for dx in [.5,.42,.58,.34,.66,.46,.54]:
     points.append((r['x']+r['width']*dx,r['y']+r['height']*dy))
  hits={}
  for x,y in points:
   if not (r['x']+30<x<r['x']+r['width']-30 and r['y']+75<y<r['y']+r['height']-70):continue
   page.mouse.move(r['x']+8,r['y']+r['height']*.4);page.mouse.move(x,y)
   if legend.is_visible():
    value=picker.input_value();hits[value]=(x,y)
    # Readout follows the actual auto-selected original slider label.
    assert picker.locator('option:checked').inner_text() in legend.inner_text()
    if len(hits)>=2 and any(k!=default for k in hits):break
  assert len(hits)>=2 and any(k!=default for k in hits),(key,default,hits)
  assert pose()==baseline,(key,'hover changed project')
  target=next(k for k in hits if k!=default);x,y=hits[target]
  # Re-enter without clicking a raw slider or picker. Fresh touch itself selects
  # a region; its initial contact must not change any coefficient.
  group.get_by_role('button',name='Viewport drag · ON').click()
  group.get_by_role('button',name='Viewport drag · OFF').click()
  assert group.get_by_role('button',name='Auto region pick · ON').is_visible()
  touch('touchStart',x,y);assert legend.is_visible();chosen=picker.input_value();field,index=chosen.split(':');index=int(index)
  touch('touchMove',x+18,y);touch('touchCancel',x+18,y);assert pose()==baseline,(key,'cancel failed')
  touch('touchStart',x,y);chosen=picker.input_value();field,index=chosen.split(':');index=int(index)
  touch('touchMove',x+18,y);touch('touchEnd',x+18,y)
  after=pose();changes=[(k,i) for k in baseline for i,(a,v) in enumerate(zip(baseline[k],after[k])) if abs(a-v)>1e-6]
  assert changes==[(field,index)],(key,chosen,changes)
  assert .5<=after[field][index]<=.7,(key,after[field][index])
  page.locator('#undo').click();assert pose()==baseline
  # A deliberate manual picker/lock is still supported, and auto can always return.
  group.get_by_role('button',name='Auto region pick · ON').click()
  assert group.get_by_role('button',name='Auto region pick · OFF').is_visible()
  group.get_by_role('button',name='Auto region pick · OFF').click()
  page.locator('#directDone').click();assert not legend.is_visible() and not page.locator('#directDone').is_visible()
  print(key,'auto-selected',list(hits),'direct touch',chosen,'single coefficient, exact cancel and undo',flush=True)
 assert not errors,errors
 print('All five overlapping PCA families auto-select actual region influences; no raw slider selection required.',flush=True)
 b.close()
