from playwright.sync_api import sync_playwright
import os,json,struct,base64
from browser_save import save_text
def positions(p):return struct.unpack('<111315f',base64.b64decode(p['mesh']['positions']))
def f32(x):return struct.unpack('<f',struct.pack('<f',x))[0]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('#export').click()
 with page.expect_download() as dl:page.locator('#artistBase').click()
 neutral=dl.value.path().read_bytes();page.locator('#closeExport').click()
 page.locator('[data-tab=own]').click();page.locator('#ownIndexedExample').click();page.wait_for_selector('#ownArtistBlend',state='visible',timeout=60000)
 def saved():return json.loads(save_text(page))
 def start():page.locator('#ownArtistBlend').click()
 def commit():page.get_by_role('button',name='Use blended sculpt').click()
 def a(t):page.get_by_role('slider',name='Artist physique strength',exact=True).fill(str(t))
 def c(t):page.get_by_role('slider',name='Additional sculpt strength',exact=True).fill(str(t))
 original=saved()
 start();a(0);commit();base=saved();page.locator('#undo').click();assert saved()==original
 start();page.locator('#ownArtistThirdSample').click();c(100);assert page.locator('#ownArtistStrength').input_value()=='0';commit();third=saved();page.locator('#undo').click();assert saved()==original
 start();page.locator('#ownArtistThirdSample').click();a(30);c(45)
 assert 'Base 25%' in page.locator('#ownArtistWeights').inner_text()
 commit();mixed=saved();assert all(abs(x-f32(z+.3*(y-z)+.45*(w-z)))<2e-7 for x,z,y,w in zip(positions(mixed),positions(base),positions(original),positions(third)))
 assert mixed['mesh']['faceIndices']==original['mesh']['faceIndices'] and mixed['mesh']['uvIndices']==original['mesh']['uvIndices']
 page.locator('#undo').click();assert saved()==original
 page.locator('#redo').click();assert saved()==mixed
 page.locator('#undo').click()
 start();page.locator('#ownArtistThirdSample').click();c(60);page.get_by_role('button',name='Cancel blend').click();assert saved()==original
 start();page.locator('#ownArtistThirdFile').set_input_files({'name':'neutral.nom','mimeType':'application/octet-stream','buffer':neutral});page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Sculpt loaded')");assert 'neutral' in page.locator('#ownArtistThirdLabel').inner_text().lower();c(30);page.get_by_role('button',name='Cancel blend').click();assert saved()==original
 assert not errors,errors
 print('Three-sculpt 25/30/45 exact coordinates, clamp, cancel, undo/redo PASS')
 b.close()
