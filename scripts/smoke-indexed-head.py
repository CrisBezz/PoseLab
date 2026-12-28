from workflow_nav import go_tab
import os,json,pathlib,struct
from playwright.sync_api import sync_playwright
from browser_save import save_text
pack=pathlib.Path(os.environ.get('POSEL_REAL_HEAD_PACK','/tmp/artist-head-pack.poseheadmesh'))
def native(raw):
 size,ja,jl,ba,bl=struct.unpack_from('<5Q',raw,16);assert size==len(raw)
 m=json.loads(raw[ja:ja+jl])['meshes'][0]
 return m,ba
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('[data-tab=own]').click();page.locator('#ownIndexedExample').click();page.wait_for_selector('#ownIndexedTools',state='visible',timeout=60000)
 page.locator('#ownIndexedFit').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Indexed skeleton fitted')",timeout=60000)
 page.locator('#ownIndexedBind').click();page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click()
 prior=json.loads(save_text(page));assert prior['binding']
 # Capture ordinary artist NOM, then ensure removal restores it byte for byte.
 def ordinary():
  page.locator('#export').click();page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
  with page.expect_download() as out:page.locator('#nom').click()
  raw=out.value.path().read_bytes();page.locator('#closeExport').click();return raw
 raw0=ordinary()
 go_tab(page,'attach');assert page.get_by_label('Confirm headless custom body').count()==0
 page.get_by_label('Open fitted head mesh').set_input_files({'name':'head.poseheadmesh','mimeType':'application/octet-stream','buffer':pack.read_bytes()})
 page.get_by_label('Expression preview').wait_for(timeout=30000)
 assert 'Indexed artist body' in page.locator('#panel').inner_text()
 page.get_by_label('Head scale').fill('1.08')
 def assembly():
  page.locator('#export').click();assert page.locator('#nomPhysique').is_visible() and page.locator('#nomLayer').is_checked()
  page.locator('#nomPhysique').check()
  with page.expect_download() as out:page.locator('#nom').click()
  raw=out.value.path().read_bytes();page.locator('#closeExport').click();return raw
 raw=assembly();m,ba=native(raw);assert (m['count_vertex'],m['count_face'],m['count_uv'])==(37105,37000,38655);assert [x['name'] for x in m['layers']]==['PHYSIQUE','BODY POSE','EXPRESSION']
 # Body and head kept in source space. Face/UV arrays remain exact.
 m0,ba0=native(raw0)
 for field in ['faces','faces_uv','uvs']:
  q=m[field];r=m0[field];assert raw[ba+q['offset']:ba+q['offset']+q['length']]==raw0[ba0+r['offset']:ba0+r['offset']+r['length']]
 saved=json.loads(save_text(page));assert saved['format']=='PoseLab assembly' and saved['placement']['indexed'] is True
 assert json.loads(saved['body'])==prior
 page.get_by_role('button',name='Remove attached head').click();assert json.loads(save_text(page))==prior
 assert ordinary()==raw0
 page.locator('#projectFile').set_input_files({'name':'artist-head.poselab','mimeType':'application/octet-stream','buffer':json.dumps(saved,separators=(',',':')).encode()})
 page.get_by_label('Head scale').wait_for(timeout=60000);assert page.get_by_label('Head scale').input_value()=='1.08';assert assembly()==raw
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Stride',exact=True).click();assert assembly()!=raw
 # P59 keeps the indexed mesh as the direct facial editing surface and
 # offers independent HEAD FIT / FACE DETAIL below the original UV topology.
 go_tab(page,'attach');page.get_by_label('Separate HEAD FIT layer').check()
 go_tab(page,'detail');page.get_by_role('button',name='Face drag · OFF').click()
 page.locator('.face-zone-panel details summary').click();page.get_by_label('Right brow · lift',exact=True).fill('55')
 refined=json.loads(save_text(page));assert any(refined['placement']['face']) and refined['placement']['splitFit']
 modified=assembly();m1,b1=native(modified);assert [l['name'] for l in m1['layers']]==['PHYSIQUE','HEAD FIT','BODY POSE','EXPRESSION','FACE DETAIL']
 assert (m1['count_vertex'],m1['count_face'],m1['count_uv'])==(37105,37000,38655)
 for field in ['faces','faces_uv','uvs']:
  q=m1[field];r=m0[field];assert modified[b1+q['offset']:b1+q['offset']+q['length']]==raw0[ba0+r['offset']:ba0+r['offset']+r['length']]
 go_tab(page,'attach');page.get_by_role('button',name='Remove attached head').click()
 page.locator('#projectFile').set_input_files({'name':'artist-face-detail.poselab','mimeType':'application/octet-stream','buffer':json.dumps(refined).encode()})
 page.get_by_label('Head scale').wait_for(timeout=60000);assert assembly()==modified
 print('P59 indexed artist attached face controls, layer names, source topology and exact reopen PASS')
 assert not errors,errors
 print('Indexed artist + Head Studio browser PASS: full shared topology, independent native layers, exact detach, save/open and new pose.')
 b.close()
