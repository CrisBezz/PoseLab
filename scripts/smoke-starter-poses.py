from playwright.sync_api import sync_playwright
from browser_save import save_text
import os,json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def btn(n):page.get_by_role('button',name=n,exact=True).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def group():
  d=page.locator('details').filter(has=page.locator('summary',has_text='My poses')).first
  if not d.evaluate('d=>d.open'):d.locator('summary').click()
 btn('Wave');initial=save(True);group()
 assert page.get_by_label('Saved poses').locator('option').count()==1
 btn('Browse starter poses');g=page.locator('#poseGallery')
 assert g.locator('.pose-card').count()==6
 g.locator('canvas').nth(5).wait_for(timeout=60000)
 if os.environ.get('STARTER_SCREENSHOTS'):g.screenshot(path='/tmp/starter-first.png')
 imgs=g.locator('canvas').evaluate_all('(xs)=>xs.map(c=>c.toDataURL())')
 assert len(set(imgs))==6
 for i in range(5):
  g.get_by_role('button',name='Next').click();assert g.locator('.pose-card').count()==6
  g.locator('canvas').nth(5).wait_for(timeout=60000)
  if os.environ.get('STARTER_SCREENSHOTS'):g.screenshot(path=f'/tmp/starter-expanded-{i}.png')
  imgs+=g.locator('canvas').evaluate_all('(xs)=>xs.map(c=>c.toDataURL())')
 assert len(set(imgs))==36 and g.get_by_role('button',name='Next').is_disabled()
 g.get_by_label('Search poses').fill('Cross-legged')
 assert g.locator('.pose-card').count()==2
 g.get_by_role('button',name='Choose Cross-legged easy sit').click()
 assert save()==initial
 btn('Apply saved pose');cross=save();assert cross['translation'][1]<-.5 and cross['identity']==initial['identity'] and cross['expression']==initial['expression']
 page.locator('#undo').click();assert save()==initial
 group();btn('Browse starter poses')
 g.get_by_label('Search poses').fill('Yoga');assert g.locator('.pose-card').count()==6
 g.get_by_role('button',name='Choose Yoga tree balance').click();btn('Apply saved pose');tree=save();assert tree['rotations']!=cross['rotations']
 page.locator('#undo').click();assert save()==initial
 group();btn('Browse starter poses')
 g.get_by_label('Search poses').fill('Leaping stride')
 g.get_by_role('button',name='Choose Leaping stride').click();assert save()==initial
 btn('Apply saved pose');leap=save();assert leap['rotations']!=initial['rotations'] and leap['identity']==initial['identity'] and leap['expression']==initial['expression']
 page.locator('#undo').click();assert save()==initial
 page.locator('#redo').click();assert save()==leap
 page.locator('#undo').click();assert save()==initial
 group();btn('Browse starter poses')
 g.get_by_label('Search poses').fill('seated');g.get_by_role('button',name='Choose Seated',exact=True).click()
 assert save()==initial and page.get_by_role('button',name='Rename selected').is_disabled() and page.get_by_role('button',name='Delete pose').is_disabled()
 assert page.get_by_role('button',name='Backup all poses').is_disabled()
 btn('Apply saved pose');seated=save();assert seated['rotations']!=initial['rotations'] and seated['translation'][1]<-.15 and seated['identity']==initial['identity']
 page.locator('#undo').click();assert save()==initial
 group();btn('Blend saved pose');page.get_by_label('Pose strength').fill('50');btn('Cancel blend');assert save()==initial
 group();page.get_by_label('Pose name').fill('My seated');btn('Copy starter to My poses');assert page.get_by_label('Saved poses').input_value()=='My seated'
 with page.expect_download() as dl:btn('Backup all poses')
 archive=json.load(open(dl.value.path()));assert len(archive['poses'])==1 and archive['poses'][0]['name']=='My seated'
 assert archive['poses'][0]['rotations']==seated['rotations'] and archive['poses'][0]['translation']==seated['translation']
 btn('Browse starter poses');g.get_by_label('Search poses').fill('Guard');g.get_by_role('button',name='Choose Guard stance').click()
 assert save()==initial
 page.get_by_label('Pose region').select_option('rightArm');btn('Apply saved pose');partial=save();assert partial['rotations'][:24]==initial['rotations'][:24] and partial['rotations'][96:]==initial['rotations'][96:]
 page.locator('#undo').click();assert save()==initial
 assert not errors,errors
 print('P63: 36 distinct real starter thumbnails, pagination/search, non-mutating selection, Apply/Undo, Blend/Cancel, immutable starter, copy and backup, region apply.')
 b.close()
