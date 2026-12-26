from playwright.sync_api import sync_playwright
import os,json,struct
from browser_save import save_text
def native(raw):
 size,ja,jl,ba,bl=struct.unpack_from('<5Q',raw,16);m=json.loads(raw[ja:ja+jl])['meshes'][0]
 assert size==len(raw)
 return m,ba
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.get_by_role('button',name='Wave',exact=True).click();start=json.loads(save_text(page))
 page.locator('#export').click()
 with page.expect_download() as dl:page.locator('#artistBase').click()
 raw=dl.value.path().read_bytes();m,ba=native(raw);assert (m['count_vertex'],m['count_face'],m['count_uv'])==(37105,37000,38655) and not m['layers']
 page.locator('#closeExport').click();assert json.loads(save_text(page))==start
 page.locator('[data-tab=own]').click()
 # Untouched native base exported through actual user entry point.
 page.locator('#ownFile').set_input_files({'name':'Untouched-GNM-Base.nom','mimeType':'application/octet-stream','buffer':raw})
 page.wait_for_selector('#ownIndexedTools',state='visible',timeout=60000)
 assert not page.locator('#ownRestoreOrder').is_visible()
 if os.environ.get('POSEL_REORDER_NATIVE'):
  # A similarly-sized sculpt with one altered UV must refuse without changing it.
  page.locator('#ownFile').set_input_files(os.environ['POSEL_REORDER_NATIVE']+'.bad.nom')
  page.wait_for_selector('#ownRestoreOrder',state='visible',timeout=60000)
  bad=save_text(page);page.locator('#ownRestoreOrder').click()
  page.wait_for_function("document.querySelector('#ownStatus').textContent.toLowerCase().includes('no repair applied')||document.querySelector('#ownStatus').textContent.toLowerCase().includes('no exact correspondence')",timeout=60000)
  assert save_text(page)==bad and not page.locator('#ownIndexedTools').is_visible()
  page.locator('#ownFile').set_input_files(os.environ['POSEL_REORDER_NATIVE'])
  page.wait_for_selector('#ownRestoreOrder',state='visible',timeout=60000)
  assert not page.locator('#ownIndexedTools').is_visible()
  page.locator('#ownRestoreOrder').click()
  page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Original GNM indexing restored')",timeout=60000)
  assert page.locator('#ownIndexedTools').is_visible() and not page.locator('#ownRestoreOrder').is_visible()
  # Export unbound recovered shape. Native quad and UV arrays are back to the canonical order.
  page.locator('#export').click()
  with page.expect_download() as rec:page.locator('#nom').click()
  repaired,rb=native(rec.value.path().read_bytes())
  assert (repaired['count_vertex'],repaired['count_face'],repaired['count_uv'])==(37105,37000,38655)
  page.locator('#closeExport').click()
  print('Actual untouched native file import and scrambled native file restoration PASS',flush=True)
 else:page.locator('#ownIndexedExample').click()
 page.wait_for_function("!document.querySelector('#ownIndexedTools').hidden",timeout=60000)
 page.locator('#ownIndexedFit').click()
 page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Indexed skeleton fitted')",timeout=60000)
 print(page.locator('#ownStatus').inner_text(),flush=True)
 fitted=json.loads(save_text(page));assert fitted['version']==2 and not fitted['binding']
 page.locator('#undo').click();assert json.loads(save_text(page))['version']==1
 page.locator('#redo').click();assert json.loads(save_text(page))['fitOffsets']==fitted['fitOffsets']
 page.locator('#ownIndexedBind').click()
 page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Exact original GNM vertex weights bound')",timeout=60000)
 bound=json.loads(save_text(page));assert bound['binding']['report']['method']=='indexed-gnm'
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click()
 posed=json.loads(save_text(page));assert posed['driver']['rotations']!=bound['driver']['rotations']
 page.locator('#export').click();assert page.locator('#nomPhysique').is_visible();page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as dl:page.locator('#nom').click()
 raw=dl.value.path().read_bytes();m,ba=native(raw);assert [x['name'] for x in m['layers']]==['PHYSIQUE','BODY POSE'];assert (m['count_vertex'],m['count_face'],m['count_uv'])==(37105,37000,38655)
 page.locator('#nomLayer').uncheck()
 with page.expect_download() as dl:page.locator('#nom').click()
 m2,_=native(dl.value.path().read_bytes());assert [x['name'] for x in m2['layers']]==['PHYSIQUE']
 page.locator('#closeExport').click();assert json.loads(save_text(page))==posed
 # Save/open keeps inferred nodes, exact weights and source shape.
 with page.expect_download() as dl:page.locator('#save').click()
 saved=dl.value.path()
 page.get_by_role('button',name='Stride',exact=True).click();assert json.loads(save_text(page))['driver']['rotations']!=posed['driver']['rotations']
 page.locator('#projectFile').set_input_files(saved)
 page.wait_for_function("document.querySelector('#ownBound')&&!document.querySelector('#ownBound').hidden",timeout=60000)
 page.wait_for_timeout(500)
 assert json.loads(save_text(page))==posed
 # Noncanonical ordinary sample does not expose indexed controls or artist morph.
 page.locator('[data-tab=own]').click();page.locator('#ownExample').click()
 page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')",timeout=60000)
 assert not page.locator('#ownIndexedTools').is_visible()
 page.locator('#export').click();assert not page.locator('#nomPhysique').is_visible();page.locator('#closeExport').click()
 assert not errors,errors
 print('Indexed artist browser PASS: native base export preserving working pose, exact indexed skeleton, bind, posed NOM layers, save/open and noncanonical refusal.')
 b.close()
