from playwright.sync_api import sync_playwright
from browser_save import save_text
import os,json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def btn(n): page.get_by_role('button',name=n,exact=True).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def group():
  d=page.locator('details').filter(has=page.locator('summary',has_text='My poses')).first
  if not d.evaluate('d=>d.open'):d.locator('summary').click()
 btn('Wave');wave=save(True);group();page.get_by_label('Pose name').fill('Wave');btn('Save pose')
 btn('Stride');stride=save();group();page.get_by_label('Pose name').fill('Stride');btn('Save pose')
 # actual gallery card pixels must be distinct and nonblank.
 btn('Browse poses visually');g=page.locator('#poseGallery');g.locator('canvas').nth(1).wait_for(timeout=30000)
 imgs=g.locator('canvas').evaluate_all('(xs)=>xs.map(c=>({data:c.toDataURL(),colours:new Set(c.getContext("2d").getImageData(0,0,c.width,c.height).data).size}))')
 assert imgs[0]['data']!=imgs[1]['data'] and min(i['colours'] for i in imgs)>50,imgs
 g.get_by_label('Search poses').fill('wave');assert g.locator('.pose-card').count()==1
 g.get_by_role('button',name='Choose Wave').click();assert not g.is_visible()
 assert page.get_by_label('Saved poses').input_value()=='Wave' and save()==stride
 page.get_by_label('Pose region').select_option('all');btn('Apply saved pose');assert save()==wave
 page.locator('#undo').click();assert save()==stride
 group();page.get_by_label('Pose name').fill('Wave revised');btn('Rename selected');assert page.get_by_label('Saved poses').input_value()=='Wave revised'
 with page.expect_download() as dl:btn('Backup all poses')
 path=dl.value.path();data=json.load(open(path));assert data['format']=='PoseLab pose library' and len(data['poses'])==2
 # Add a new entry, then reimport it without proliferating duplicates.
 data['poses'].append({**data['poses'][0],'name':'Another wave'})
 file=page.get_by_label('Import pose library file')
 def import_pack(data,expected):
  file.set_input_files({'name':'backup.posepack','mimeType':'application/octet-stream','buffer':json.dumps(data).encode()})
  page.wait_for_function("expected=>document.querySelector('#notice').textContent.includes(expected)",arg=expected)
 import_pack(data,'1 new poses imported');assert page.get_by_label('Saved poses').locator('option').count()==4
 import_pack(data,'0 new poses imported');assert page.get_by_label('Saved poses').locator('option').count()==4
 data['poses'][0]['translation'][0]+=.1;import_pack(data,'Name conflict');assert page.get_by_label('Saved poses').locator('option').count()==4
 assert save()==stride
 data['poses'][0]['translation'][0]-=.1
 data['poses'][0]['translation'][0]=json.load(open(path))['poses'][0]['translation'][0]
 data['poses'] += [{**data['poses'][1],'name':f'Practice {i}'} for i in range(6)]
 import_pack(data,'6 new poses imported')
 btn('Browse poses visually');g.get_by_role('button',name='Next').click();assert g.locator('.pose-card').count()==3
 g.get_by_label('Search poses').fill('Practice 5');assert g.locator('.pose-card').count()==1
 g.get_by_role('button',name='Done').click();assert save()==stride
 page.set_viewport_size({'width':834,'height':1194});btn('Browse poses visually');g.locator('canvas').first.wait_for(timeout=30000);g.get_by_role('button',name='Done').click()
 assert save()==stride and not errors,errors
 print('P11 browser: actual distinct GNM thumbnails, search and select, no pose mutation, apply/undo, rename, backup and merge, portrait.')
 b.close()
