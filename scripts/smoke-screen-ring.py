"""Actual browser grey E-ring drags at front and angled camera views."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from browser_save import save_text
import json,os,sys,tempfile,subprocess
with tempfile.TemporaryDirectory() as folder:
 tmp=Path(folder)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
  page.wait_for_selector('body[data-ready=true]',timeout=90000)
  def click(id):page.locator('#'+id).click()
  def save(path,real=False):
   text=save_text(page,real=real);path.write_text(text);return json.loads(text)
  before=tmp/'before.poselab';after=tmp/'after.poselab';restored=tmp/'restored.poselab'
  initial=save(before,real=True)
  page.get_by_label('Select joint').select_option(label='left elbow');click('fk')
  box=page.locator('#canvas canvas').bounding_box()
  for i,mode in enumerate(['front','angle']):
   click('front' if mode=='front' else 'frame')
   if i:click('symmetry')
   assert page.locator('#symmetry').get_attribute('aria-pressed')==('true' if i else 'false')
   points=json.loads(subprocess.check_output(['node','scripts/check-screen-ring.mjs','coords',str(before),mode,'left_elbow',*[str(box[k]) for k in ['x','y','width','height']]],text=True))
   page.wait_for_timeout(300);page.mouse.move(20,20)
   page.screenshot(path='/tmp/poselab-p54-'+mode+'-ring.png')
   page.mouse.move(*points[0]);page.mouse.down()
   for point in points[1:]:page.mouse.move(*point,steps=2)
   page.mouse.up()
   posed=save(after);assert posed!=initial
   subprocess.run(['node','scripts/check-screen-ring.mjs','verify',str(before),mode,'left_elbow',str(after),'mirror' if i else 'single'],check=True)
   click('undo');assert save(restored)==initial
   click('redo');assert save(restored)==posed
   click('undo');assert save(restored)==initial
  click('symmetry');click('front');page.wait_for_timeout(300)
  pts=json.loads(subprocess.check_output(['node','scripts/check-screen-ring.mjs','center',str(before),'front','left_elbow',*[str(box[k]) for k in ['x','y','width','height']]],text=True))
  page.mouse.move(*pts[0]);page.mouse.down();page.mouse.move(*pts[1],steps=10);page.mouse.up()
  free=save(after);assert free!=initial
  subprocess.run(['node','scripts/check-screen-ring.mjs','verifyfree',str(before),'front','left_elbow',str(after),'single'],check=True)
  click('undo');assert save(restored,real=True)==initial
  assert not errors,errors
  print('P5.4 browser PASS: grey E ring at front and angled views, true camera-axis roll, preserved symmetry, centre free rotation, exact Undo/Redo.')
  b.close()
