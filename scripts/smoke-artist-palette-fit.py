from playwright.sync_api import sync_playwright
import os,json,re
from browser_save import save_text
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('[data-tab=own]').click();page.locator('#ownIndexedExample').click();page.wait_for_selector('#ownArtistBlend',state='visible',timeout=60000)
 before=json.loads(save_text(page));page.locator('#ownArtistBlend').click();page.locator('#ownArtistThirdSample').click()
 page.get_by_role('button',name='Match blend from photos').click()
 page.get_by_role('button',name='Try known 35% + 25% artist sample').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Controlled sample:')",timeout=30000)
 page.get_by_role('button',name='Fit artist blend',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Artist blend ')",timeout=120000)
 status=page.locator('.fit-status').inner_text();print(status,flush=True);a,c=map(int,re.search(r'Artist blend (\d+)% \+ (\d+)%',status).groups());assert abs(a-35)<=3 and abs(c-25)<=3
 assert page.get_by_role('button',name='Use fitted blend strength').is_enabled()
 page.get_by_role('button',name='Review full silhouette').click();d=page.locator('.fit-comparison-dialog');texts=d.locator('.fit-comparison-grid p').all_text_contents();ratios=[float(re.search(r'Overlap ([0-9.]+)%',t)[1]) for t in texts];assert ratios[1]>ratios[0] and ratios[1]>98
 d.get_by_role('button',name='Back to fit').click();page.get_by_role('button',name='Use fitted blend strength').click();assert page.locator('#ownArtistStrength').input_value()==str(a) and page.locator('#ownArtistThirdStrength').input_value()==str(c)
 page.get_by_role('button',name='Use blended sculpt').click();after=json.loads(save_text(page));assert after['mesh']['positions']!=before['mesh']['positions'] and after['mesh']['faceIndices']==before['mesh']['faceIndices'] and after['mesh']['uvIndices']==before['mesh']['uvIndices']
 page.locator('#undo').click();assert json.loads(save_text(page))==before
 page.locator('#redo').click();assert json.loads(save_text(page))==after
 page.locator('#ownIndexedFit').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Indexed skeleton fitted')",timeout=60000)
 page.locator('#ownIndexedBind').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Exact original GNM vertex weights bound')")
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click();page.locator('#export').click();page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as dl:page.locator('#nom').click()
 assert dl.value.path().read_bytes().startswith(b'Nomad Sculpt')
 assert not errors,errors
 print('Two-weight artist photo fit, full pixels, exact undo, binding and native layer export PASS')
 b.close()
