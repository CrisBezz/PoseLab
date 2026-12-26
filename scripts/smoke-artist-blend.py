from playwright.sync_api import sync_playwright
import os,json,struct,base64,hashlib
from browser_save import save_text
def native(raw):
 _,ja,jl,ba,_=struct.unpack_from('<5Q',raw,16);m=json.loads(raw[ja:ja+jl])['meshes'][0];return m,ba
def source(raw):
 m,ba=native(raw);v=m['vertices'];return struct.unpack('<%df'%(v['length']//4),raw[ba+v['offset']:ba+v['offset']+v['length']])
def positions(p):return struct.unpack('<111315f',base64.b64decode(p['mesh']['positions']))
def f32(x):return struct.unpack('<f',struct.pack('<f',x))[0]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('#export').click()
 with page.expect_download() as dl:page.locator('#artistBase').click()
 raw=dl.value.path().read_bytes();neutral=source(raw);page.locator('#closeExport').click()
 page.locator('[data-tab=own]').click();page.locator('#ownIndexedExample').click();page.wait_for_selector('#ownArtistBlend',state='visible',timeout=60000)
 before=json.loads(save_text(page));original=positions(before)
 page.locator('#ownArtistBlend').click();page.wait_for_selector('#ownArtistBlendControls',state='visible')
 assert page.locator('#save').is_disabled() and page.locator('#export').is_disabled()
 img=hashlib.sha256(page.locator('#canvas canvas').screenshot()).hexdigest()
 page.get_by_role('slider',name='Artist physique strength').fill('50');page.wait_for_timeout(300)
 assert hashlib.sha256(page.locator('#canvas canvas').screenshot()).hexdigest()!=img
 page.get_by_role('button',name='Cancel blend').click();assert json.loads(save_text(page))==before
 page.locator('#ownArtistBlend').click()
 page.locator('#ownArtistTargetFile').set_input_files({'name':'Neutral-GNM-Base.nom','mimeType':'application/octet-stream','buffer':raw})
 page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Sculpt loaded in its original source coordinates')")
 page.get_by_role('slider',name='Artist physique strength').fill('25')
 page.get_by_role('button',name='Use blended sculpt').click()
 after=json.loads(save_text(page));actual=positions(after)
 assert all(abs(a-f32(x+.25*(y-x)))<2e-7 for a,x,y in zip(actual,neutral,original))
 assert after['mesh']['faceIndices']==before['mesh']['faceIndices'] and after['mesh']['uvIndices']==before['mesh']['uvIndices'] and after['mesh']['uvs']==before['mesh']['uvs']
 page.locator('#undo').click();assert json.loads(save_text(page))==before
 page.locator('#redo').click();assert json.loads(save_text(page))==after
 page.locator('#ownIndexedFit').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Indexed skeleton fitted')",timeout=60000)
 page.locator('#ownIndexedBind').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Exact original GNM vertex weights bound')")
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click();page.locator('#export').click();page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as dl:page.locator('#nom').click()
 m,ba=native(dl.value.path().read_bytes());assert [x['name'] for x in m['layers']]==['PHYSIQUE','BODY POSE'] and (m['count_vertex'],m['count_face'],m['count_uv'])==(37105,37000,38655)
 assert not errors,errors
 print('Actual live artist morph visual preview, cancel exact, alternate neutral source, exact .25 blend, undo/redo, native two layers and bind PASS',flush=True)
 b.close()
