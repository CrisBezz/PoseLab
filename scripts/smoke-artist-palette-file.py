from workflow_nav import go_tab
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
 page.locator('#redo').click();page.locator('#ownIndexedFit').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Indexed skeleton fitted')",timeout=60000)
 page.locator('#ownIndexedBind').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Exact original GNM vertex weights bound')")
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click();posed=json.loads(save_text(page));assert posed['version']==3 and posed['artistMix']['a']==30 and posed['artistMix']['b']==45
 def layers(raw):
  _,ja,jl,ba,_=struct.unpack_from('<5Q',raw,16);m=json.loads(raw[ja:ja+jl])['meshes'][0];return [l['name'] for l in m['layers']],m,ba
 def export_components():
  page.locator('#export').click();assert page.locator('#nomArtistMix').is_visible();page.locator('#nomPhysique').check();page.locator('#nomArtistMix').check();assert not page.locator('#nomPhysique').is_checked() and page.locator('#nomLayer').is_checked()
  with page.expect_download() as dl:page.locator('#nom').click()
  raw=dl.value.path().read_bytes();assert layers(raw)[0]==['ARTIST A 30%','ARTIST B 45%','BODY POSE'];page.locator('#closeExport').click();return raw
 posed_raw=export_components()
 with page.expect_download() as dl:page.locator('#save').click()
 project=dl.value.path().read_bytes();page.get_by_role('button',name='Stride',exact=True).click()
 page.locator('#projectFile').set_input_files({'name':'components.poselab','mimeType':'application/octet-stream','buffer':project})
 page.wait_for_function("document.querySelector('#ownBound')&&!document.querySelector('#ownBound').hidden",timeout=60000)
 page.wait_for_timeout(400);assert json.loads(save_text(page))==posed
 assert export_components()==posed_raw
 if os.environ.get('POSEL_REAL_HEAD_PACK'):
  go_tab(page,'attach')
  page.get_by_label('Open fitted head mesh').set_input_files(os.environ['POSEL_REAL_HEAD_PACK'])
  page.get_by_label('Expression preview').wait_for(timeout=30000)
  assert page.get_by_role('link',name='Open Head Studio in another tab ↗').get_attribute('target')=='_blank'
  page.get_by_role('button',name='Neutral face').click();assert page.get_by_label('Expression preview').input_value()=='0'
  page.get_by_role('button',name='Matched expression').click();assert page.get_by_label('Expression preview').input_value()=='1'
  page.locator('#export').click()
  assert page.locator('#nomArtistMix').is_visible()
  page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
  with page.expect_download() as dl:page.locator('#nom').click()
  legacy=dl.value.path().read_bytes();assert layers(legacy)[0]==['PHYSIQUE','BODY POSE','EXPRESSION']
  page.locator('#nomArtistMix').check();assert not page.locator('#nomPhysique').is_checked()
  with page.expect_download() as dl:page.locator('#nom').click()
  components=dl.value.path().read_bytes();names,cm,cba=layers(components)
  assert names==['ARTIST A 30%','ARTIST B 45%','HEAD FIT','BODY POSE','EXPRESSION']
  assert dl.value.suggested_filename=='PoseLab-Artist-Components-and-Head.nom'
  # Combined P35/P36: summary is exactly the five layer names and
  # named output must retain byte-identical geometry.
  summary=page.locator('#nomPreparedSummary').inner_text()
  assert all(name in summary for name in names) and '37,105 vertices' in summary and '38,655 UV vertices' in summary
  page.locator('#exportProjectName').fill('Artist Five Layers');page.locator('#exportProjectName').blur()
  assert page.locator('#nomPreparedName').inner_text()=='Artist Five Layers-ARTIST-COMPONENTS-BODY-HEAD.nom'
  with page.expect_download() as named:page.locator('#nom').click()
  assert named.value.suggested_filename=='Artist Five Layers-ARTIST-COMPONENTS-BODY-HEAD.nom' and named.value.path().read_bytes()==components
  _,lm,lba=layers(legacy);_,pm,pba=layers(posed_raw)
  def data(raw,m,at,key):
   e=m[key];return raw[at+e['offset']:at+e['offset']+e['length']]
  for key in ['vertices','faces','faces_uv','uvs']:assert data(components,cm,cba,key)==data(legacy,lm,lba,key)
  for i in range(2):assert data(components,cm['layers'][i],cba,'offsets')==data(posed_raw,pm['layers'][i],pba,'offsets')
  page.locator('#nomLayer').uncheck();assert not page.locator('#nomArtistMix').is_checked()
  with page.expect_download() as dl:page.locator('#nom').click()
  assert layers(dl.value.path().read_bytes())[0]==[]
  page.locator('#closeExport').click()
  with page.expect_download() as dl:page.locator('#save').click()
  assembled=dl.value.path().read_bytes()
  assert dl.value.suggested_filename=='Artist Five Layers.poselab' and json.loads(assembled)['projectName']=='Artist Five Layers'
  page.get_by_role('button',name='Remove attached head').click()
  page.locator('#projectFile').set_input_files({'name':'assembled.poselab','mimeType':'application/octet-stream','buffer':assembled})
  page.get_by_label('Expression preview').wait_for(timeout=30000)
  page.locator('#export').click();page.locator('#nomArtistMix').check()
  assert page.locator('#exportProjectName').input_value()=='Artist Five Layers'
  with page.expect_download() as dl:page.locator('#nom').click()
  assert dl.value.path().read_bytes()==components
  page.locator('#closeExport').click()
  page.get_by_role('button',name='Remove attached head').click()
  assert export_components()==posed_raw
  print('Head assembly: old PHYSIQUE + new five editable layers, exact shared topology, endpoint and source component reopen PASS',flush=True)
 print('Bound artist A/B + BODY POSE native layers and exact v3 project reopen PASS',flush=True)
 assert not errors,errors
 print('Portable palette exact compressed restore, different source, invalid refusal, blend and undo PASS',flush=True)
 b.close()
