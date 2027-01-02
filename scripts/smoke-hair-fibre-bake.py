"""Actual mobile-workspace fibre exports, non-destructive & budget controls."""
import json,struct,os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_FIBRE_BAKE_URL','http://127.0.0.1:8767/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def dl(id):
  with page.expect_download() as d:page.locator('#'+id).tap()
  return d.value.path().read_bytes()
 def nom_info(raw):return json.loads(raw[72:72+struct.unpack_from('<Q',raw,32)[0]])['meshes'][0]
 def glb_info(raw):return json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
 c=page.context.new_cdp_session(page)
 for t,button in [('mousePressed','left'),('mouseReleased','left')]:
  c.send('Input.dispatchMouseEvent',{'type':t,'x':508,'y':233,'button':button,'buttons':1 if t=='mousePressed' else 0,'clickCount':1,'pointerType':'pen'})
 c.detach()
 before=json.loads(dl('save'));assert len(before['guides'])==1
 page.locator('#export').tap()
 page.locator('#exportJumpFibres').tap()
 assert page.locator('#exportDialog').evaluate('(d)=>d.scrollTop')>0
 page.locator('#fibreBakeSegments').select_option('20')
 raw=dl('fibreNOM');
 if os.environ.get('POSEL_FIBRE_NOM_FIXTURE'):
  __import__('pathlib').Path(os.environ['POSEL_FIBRE_NOM_FIXTURE']).write_bytes(raw)
 mesh=nom_info(raw);assert mesh['count_vertex']==48*84 and mesh['count_face']==48*82 and mesh['count_uv']==0
 assert mesh['colors']['type']=='u8rgbm' and mesh['colors']['count']==mesh['count_vertex']
 page.locator('#fibreBakeBudget').select_option('2200000');assert 'estimated NOM' in page.locator('#fibreBakeInfo').inner_text()
 page.locator('#fibreBakeColour').uncheck();assert 'colors' not in nom_info(dl('fibreNOM'))
 page.locator('#fibreBakeColour').check()
 page.locator('#fibreBakeQuality').select_option('studio')
 bigger=glb_info(dl('fibreGLB'));assert all('COLOR_0' in f['attributes'] for f in bigger['meshes'][0]['primitives']);assert sum(bigger['accessors'][f['indices']]['count'] for f in bigger['meshes'][0]['primitives'])==96*82*6
 page.locator('#fibreBakeQuality').select_option('draft');page.locator('#fibreBakeDiameter').fill('0.84')
 thick=dl('fibreNOM');assert thick!=raw and nom_info(thick)['count_vertex']==mesh['count_vertex']
 # Optional Blender bridge exports: same live groom as the preceding
 # thick fibre bake, but with full UVs and native curve metadata.
 blender=nom_info(dl('blenderFibreNOM'));assert blender['count_face']==mesh['count_face'] and blender['count_uv']==113 and blender['faces_uv']['count']==mesh['count_face']
 curves=json.loads(dl('blenderFibreJSON'));assert curves['format']=='PoseLab HairLab Blender Curves' and len(curves['curves'])==48
 assert all(len(c['path'])==105 and len(c['rgba'])==84 for c in curves['curves'])
 page.locator('#closeExport').tap()
 assert json.loads(dl('save'))==before
 assert not errors,errors
 b.close()
 print('PASS mobile guide-to-fibre NOM and GLB actual file counts, density and diameter, source groom exact')
