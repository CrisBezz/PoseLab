from playwright.sync_api import sync_playwright
import os,json,base64,io,gzip
from PIL import Image
from pathlib import Path
from browser_save import save_text
sample=json.loads(Path('Studio/assets/physique-reference-multi.json').read_text())
images=[sample['front'],sample['side'],*[x['image'] for x in sample['extra']]]
sheet=Image.new('RGBA',(1280,1280))
for i,text in enumerate(images):sheet.paste(Image.open(io.BytesIO(base64.b64decode(text))).convert('RGBA'),(640*(i%2),640*(i//2)))
out=io.BytesIO();sheet.save(out,format='PNG');raw=out.getvalue()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.get_by_role('button',name='Wave',exact=True).click();prior=json.loads(save_text(page))
 page.locator('[data-tab=shape]').click();page.get_by_role('button',name='Match physique from photos · beta').click()
 def open_sheet():
  page.get_by_label('Sheet · Files',exact=True).set_input_files({'name':'turnaround.png','mimeType':'application/octet-stream','buffer':raw})
  d=page.locator('.turnaround-sheet-dialog');d.wait_for(state='visible');return d
 d=open_sheet();c=d.get_by_label('Draw a reference crop on the turnaround sheet')
 cdp=page.context.new_cdp_session(page)
 def crop(i):
  r=c.bounding_box();left=(i%2)*.5;top=(i//2)*.5
  # Actual viewport touch with the exact crop boundary, to within one source pixel.
  x=r['x']+(left+.001)*r['width'];y=r['y']+(top+.001)*r['height']
  u=r['x']+(left+.499)*r['width'];v=r['y']+(top+.499)*r['height']
  def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':a,'y':b,'id':0} for a,b in points]})
  touch('touchStart',[(x,y)])
  for k in range(1,5):touch('touchMove',[(x+(u-x)*k/4,y+(v-y)*k/4)])
  touch('touchEnd',[])
  d.get_by_role('button',name='Assign crop').click()
 crop(0);d.get_by_role('button',name='Cancel',exact=True).click()
 assert page.locator('.physique-fit-card:visible').count()==2 and page.get_by_role('button',name='Fit physique',exact=True).is_disabled()
 d=open_sheet();c=d.get_by_label('Draw a reference crop on the turnaround sheet')
 for i in range(4):crop(i)
 if os.environ.get('POSELAB_SHEET_SCREENSHOT'):page.screenshot(path='/tmp/p20-sheet-demo.png')
 d.get_by_role('button',name='Use selected references').click()
 page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Assigned 4 turnaround crops')")
 assert page.locator('.physique-fit-card:visible').count()==4
 page.get_by_label('Side reference direction').select_option('right')
 page.get_by_label('Character height (cm)').fill(str(sample['height']))
 page.get_by_label('View 3 camera angle').fill(str(sample['extra'][0]['angle']))
 page.get_by_label('View 4 camera angle').fill(str(sample['extra'][1]['angle']))
 with page.expect_download() as f:page.get_by_role('button',name='Save references').click()
 pack=json.loads(gzip.decompress(f.value.path().read_bytes()))
 assert len(pack['views'])==4 and all(v['pixels'] and v['mask'] for v in pack['views'])
 assert all(630<=v['pixels']['w']<=640 and 630<=v['pixels']['h']<=640 for v in pack['views'])
 page.get_by_role('button',name='Fit physique',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=120000)
 print(page.locator('.fit-status').inner_text(),flush=True)
 assert page.get_by_role('button',name='Apply fitted physique').is_enabled()
 page.get_by_role('button',name='Review full silhouette').click();assert page.locator('.fit-comparison-dialog').is_visible()
 page.get_by_role('button',name='Back to fit').click()
 page.get_by_role('button',name='Apply fitted physique').click();fit=json.loads(save_text(page));assert fit['identity']!=prior['identity'] and fit['rotations']==prior['rotations']
 page.locator('#undo').click();assert json.loads(save_text(page))==prior
 assert not errors,errors
 print('Four-view turnaround sheet real touch crop/cancel, exact local reference set, genuine fitted pose-preserving shape PASS',flush=True)
 b.close()
