from playwright.sync_api import sync_playwright
import os,json,gzip,struct
from browser_save import save_text
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('[data-tab=own]').click();page.locator('#ownIndexedExample').click();page.wait_for_selector('#ownArtistBlend',state='visible',timeout=60000)
 original=json.loads(save_text(page));page.locator('#ownArtistBlend').click();page.locator('#ownArtistThirdSample').click();page.locator('#ownArtistStrength').fill('30');page.locator('#ownArtistThirdStrength').fill('45')
 with page.expect_download() as dl:page.locator('#ownPaletteSave').click()
 payload=dl.value.path().read_bytes();blob=gzip.decompress(payload) if payload[:2]==b'\x1f\x8b' else payload;pack=json.loads(blob);assert pack['weights']==[30,45] and pack['third'] and pack['format']=='PoseLab artist palette'
 print('Palette file bytes',len(payload),flush=True)
 with page.expect_download() as dl:page.locator('#ownArtistLayers').click()
 native=dl.value.path().read_bytes();_,ja,jl,ba,_=struct.unpack_from('<5Q',native,16);meta=json.loads(native[ja:ja+jl])['meshes'][0]
 assert [l['name'] for l in meta['layers']]==['ARTIST A 30%','ARTIST B 45%']
 assert (meta['count_vertex'],meta['count_face'],meta['count_uv'])==(37105,37000,38655)
 assert page.locator('#ownArtistStrength').input_value()=='30' and page.locator('#ownArtistThirdStrength').input_value()=='45'

 page.locator('#ownArtistApply').click();expected=json.loads(save_text(page));import base64;v=meta['vertices'];assert native[ba+v['offset']:ba+v['offset']+v['length']]==base64.b64decode(expected['mesh']['positions'])
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 # Replacing with a totally different character exercises independent reopening.
 page.locator('#ownExample').click();page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')",timeout=60000)
 generic=save_text(page)
 bad={**pack,'weights':[70,80]}
 page.locator('#ownPaletteFile').set_input_files({'name':'bad.posemorphs','mimeType':'application/octet-stream','buffer':json.dumps(bad).encode()})
 page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Could not open palette')");assert save_text(page)==generic
 page.locator('#ownPaletteFile').set_input_files({'name':'sculpt.posemorphs','mimeType':'application/octet-stream','buffer':payload})
 page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Artist palette reopened')",timeout=60000)
 assert page.locator('#ownArtistStrength').input_value()=='30' and page.locator('#ownArtistThirdStrength').input_value()=='45'
 assert 'Base 25%' in page.locator('#ownArtistWeights').inner_text()
 page.locator('#ownArtistApply').click();actual=json.loads(save_text(page));assert actual==expected
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 assert not errors,errors
 print('Portable palette exact compressed restore, different source, invalid refusal, blend and undo PASS',flush=True)
 b.close()
