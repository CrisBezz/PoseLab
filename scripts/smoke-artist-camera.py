from playwright.sync_api import sync_playwright
import os,json,re
from browser_save import save_text
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('[data-tab=own]').click();page.locator('#ownIndexedExample').click();page.wait_for_selector('#ownArtistBlend',state='visible',timeout=60000)
 before=save_text(page);page.locator('#ownArtistBlend').click();page.locator('#ownArtistThirdSample').click();page.get_by_role('button',name='Match blend from photos').click()
 page.get_by_role('button',name='Try offset camera artist sample').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Controlled sample:')",timeout=30000)
 cam=page.get_by_label('Refine camera angles');assert cam.is_checked()
 def fit():
  page.get_by_role('button',name='Fit artist blend',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Artist blend ')",timeout=180000)
  return page.locator('.fit-status').inner_text()
 cam.uncheck();fixed=fit();cam.check();refined=fit()
 def residual(status):return float(re.search(r'silhouette error [0-9.]+% → ([0-9.]+)%',status)[1])
 a,c=map(int,re.search(r'Artist blend (\d+)% \+ (\d+)%',refined).groups());print('Fixed:',fixed,'Refined:',refined,flush=True)
 assert residual(refined)<residual(fixed)*.3 and abs(a-35)<=3 and abs(c-25)<=3 and 'Estimated yaw' in refined
 assert page.get_by_role('button',name='Use fitted blend strength').is_enabled()
 page.get_by_role('button',name='Use fitted blend strength').click();assert int(page.locator('#ownArtistStrength').input_value())==a and int(page.locator('#ownArtistThirdStrength').input_value())==c
 page.get_by_role('button',name='Cancel blend').click();assert save_text(page)==before
 assert not errors,errors
 print('Actual artist off-angle camera refinement, correct palette and exact cancel PASS')
 b.close()
