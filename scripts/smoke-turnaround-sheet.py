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
 def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':a,'y':b,'id':0} for a,b in points]})
 def screen(x,y):
  r=c.bounding_box();return r['x']+x*r['width'],r['y']+y*r['height']
 def drag(a,b,end='touchEnd'):
  x,y=screen(*a);u,v=screen(*b)
  touch('touchStart',[(x,y)])
  for k in range(1,5):touch('touchMove',[(x+(u-x)*k/4,y+(v-y)*k/4)])
  touch(end,[])
 def tap(a):
  touch('touchStart',[screen(*a)]);touch('touchEnd',[])
 def crop(i):
  left=(i%2)*.5;top=(i//2)*.5
  drag((left+.001,top+.001),(left+.499,top+.499))
  d.get_by_role('button',name='Assign crop').click()
 crop(0);d.get_by_role('button',name='Cancel',exact=True).click()
 assert page.locator('.physique-fit-card:visible').count()==2 and page.get_by_role('button',name='Fit physique',exact=True).is_disabled()
 d=open_sheet();c=d.get_by_label('Draw a reference crop on the turnaround sheet')
 assign=d.get_by_role('button',name='Assign crop');use=d.get_by_role('button',name='Use selected references');select=d.get_by_label('Assign crop to reference')
 # Draw a deliberately undersized crop; move the centre, then resize its corner.
 drag((.032,.032),(.46,.46));assert assign.is_enabled() and use.is_disabled()
 drag((.24,.24),(.21,.21))
 drag((.43,.43),(.499,.499))
 assign.click();assert select.input_value()=='1'
 for i in range(1,4):crop(i)
 assert use.is_enabled()
 # Tap the already-assigned front rectangle. A cancelled move must leave the
 # old assignment intact; a mouse edge edit must need explicit assignment.
 tap((.25,.25));assert select.input_value()=='0' and assign.is_disabled()
 drag((.25,.25),(.30,.30),'touchCancel');assert assign.is_disabled() and use.is_enabled()
 x,y=screen(.499,.25);u,v=screen(.475,.25);page.mouse.move(x,y);page.mouse.down();page.mouse.move(u,v,steps=4);page.mouse.up()
 assert assign.is_enabled() and use.is_disabled()
 d.get_by_role('button',name='Reset crop edit').click();assert assign.is_disabled() and use.is_enabled()
 drag((.25,.25),(.256,.25));assert assign.is_enabled() and use.is_disabled();assign.click();assert use.is_enabled()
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
 # Confirm actual persisted crop data, not only status: exact alpha bytes match
 # the requested moved/refined source rectangle and three untouched quadrants,
 # allowing subpixel touch-coordinate rounding at the scaled iPad viewport.
 for i,view in enumerate(pack['views']):
  pix=view['pixels'];w,h=pix['w'],pix['h'];alpha=base64.b64decode(pix['rgba'])[3::4]
  x0=(i%2)*640;y0=(i//2)*640
  xs=range(5,17) if i==0 else range(x0,x0+6)
  matches=[(x,y) for x in xs for y in range(y0,y0+7) if sheet.crop((x,y,x+w,y+h)).getchannel('A').tobytes()==alpha]
  assert matches,(i,w,h,'crop alpha did not match expected edited source region')
 print('Verified edited front and three preserved crops against source alpha bytes',flush=True)
 page.get_by_role('button',name='Fit physique',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=120000)
 print(page.locator('.fit-status').inner_text(),flush=True)
 assert page.get_by_role('button',name='Apply fitted physique').is_enabled()
 page.get_by_role('button',name='Review full silhouette').click();assert page.locator('.fit-comparison-dialog').is_visible()
 page.get_by_role('button',name='Back to fit').click()
 page.get_by_role('button',name='Apply fitted physique').click();fit=json.loads(save_text(page));assert fit['identity']!=prior['identity'] and fit['rotations']==prior['rotations']
 page.locator('#undo').click();assert json.loads(save_text(page))==prior
 assert not errors,errors
 print('Four-view turnaround sheet real touch draw/move/resize/cancel/reselect, exact local reference set, genuine fitted pose-preserving shape PASS',flush=True)
 b.close()
