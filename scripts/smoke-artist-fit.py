from playwright.sync_api import sync_playwright
import os,json,re,hashlib
from browser_save import save_text
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('[data-tab=own]').click();page.locator('#ownIndexedExample').click();page.wait_for_selector('#ownArtistBlend',state='visible',timeout=60000)
 before=json.loads(save_text(page));page.locator('#ownArtistBlend').click();page.get_by_role('button',name='Match blend from photos').click()
 dialog=page.locator('.physique-fit-dialog');dialog.wait_for()
 page.get_by_role('button',name='Try known 62% artist sample').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Controlled sample:')",timeout=30000)
 page.get_by_role('button',name='Fit artist blend',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Artist blend ')",timeout=120000)
 status=page.locator('.fit-status').inner_text();print(status,flush=True);strength=int(re.search(r'Artist blend (\d+)%',status)[1]);assert abs(strength-62)<=3 and 'Full overlap' in status
 assert page.get_by_role('button',name='Use fitted blend strength').is_enabled()
 page.get_by_role('button',name='Review full silhouette').click();review=page.locator('.fit-comparison-dialog');review.wait_for();texts=review.locator('.fit-comparison-grid p').all_text_contents();assert len(texts)==2
 ratios=[float(re.search(r'Overlap ([0-9.]+)%',t)[1]) for t in texts];print('Actual full artist silhouette overlap',ratios,flush=True);assert ratios[1]>ratios[0] and ratios[1]>95
 review.get_by_role('button',name='Back to fit').click()
 page.get_by_role('button',name='Use fitted blend strength').click()
 assert page.get_by_role('slider',name='Artist physique strength').input_value()==str(strength)
 # First fit is only preview; cancel leaves complete project exactly unchanged.
 page.get_by_role('button',name='Cancel blend').click();assert json.loads(save_text(page))==before
 # Re-fit by saving existing reference set and apply committed shape.
 page.locator('#ownArtistBlend').click();page.get_by_role('button',name='Match blend from photos').click()
 page.get_by_role('button',name='Try known 62% artist sample').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Controlled sample:')",timeout=30000)
 with page.expect_download() as dl:page.get_by_role('button',name='Save references').click()
 ref=dl.value.path().read_bytes()
 page.get_by_role('button',name='Fit artist blend',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Artist blend ')",timeout=120000)
 page.get_by_role('button',name='Use fitted blend strength').click();page.get_by_role('button',name='Use blended sculpt').click();after=json.loads(save_text(page));assert after['mesh']['positions']!=before['mesh']['positions'] and after['mesh']['faceIndices']==before['mesh']['faceIndices'] and after['mesh']['uvIndices']==before['mesh']['uvIndices']
 page.locator('#undo').click();assert json.loads(save_text(page))==before
 page.locator('#redo').click();assert json.loads(save_text(page))==after
 page.locator('#ownIndexedFit').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Indexed skeleton fitted')",timeout=60000)
 page.locator('#ownIndexedBind').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Exact original GNM vertex weights bound')")
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click();page.locator('#export').click();page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as dl:page.locator('#nom').click()
 assert dl.value.path().read_bytes().startswith(b'Nomad Sculpt')
 assert not errors,errors
 print('Artist photo fitting recovered known sample, full projection review, preview cancel exact, commit/undo/redo, rig and native layers PASS',flush=True)
 b.close()
