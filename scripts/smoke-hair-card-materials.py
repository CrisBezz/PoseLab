"""Actual mobile card material/atlas editor, undo/reopen, native and GLB exports."""
import io,json,os,pathlib,struct,tempfile
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as td,sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_CARD_MATERIAL_URL','http://127.0.0.1:8799/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(q):page.locator(q).tap()
 def dl(id):
  with page.expect_download(timeout=60000) as d:tap('#'+id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def field(id,v):page.locator('#'+id).fill(v);page.locator('#'+id).dispatch_event('change')
 def screen():
  page.wait_for_timeout(300)
  return Image.open(io.BytesIO(page.locator('#canvas canvas').screenshot())).convert('RGB')
 tap('[data-page=library]');tap('[data-style=bob]');tap('[data-workspace=cards]');tap('#cardTileGallery summary');tap('#cardTilePreview')
 tap('[data-group=Crown]');original=save();old=screen()
 tap('#cardLayerMaterial summary');field('cardTint','#ff0808');field('cardRoughness','0.2');field('cardCutoff','0.47')
 actual=screen();changed=sum(1 for px in ImageChops.difference(old,actual).getdata() if max(px)>3);assert changed>100,(changed,errors)
 tap('[data-group=Back]');assert page.locator('#cardTint').input_value()=='#ffffff';field('cardTint','#0808ff');field('cardRoughness','0.9');field('cardCutoff','0.63')
 styled=save();assert styled['appearance']==original['appearance'] and styled['guides']==original['guides']
 assert styled['cardMaterials']=={'Crown':{'tint':'#ff0808','roughness':.2,'cutoff':.47},'Back':{'tint':'#0808ff','roughness':.9,'cutoff':.63}},styled.get('cardMaterials')
 tap('#cardMaterialReset');assert save()['cardMaterials']=={'Crown':styled['cardMaterials']['Crown']};tap('#undo');assert save()==styled
 tap('#cardLayerMaterial summary');tap('[data-group=Crown]');tap('#cardUVEditor summary');page.locator('#cardUVScope').select_option('layer')
 # Real Pencil-like rectangle draw, then apply a refined arbitrary pixel box.
 box=page.locator('#cardUVCanvas').bounding_box()
 page.mouse.move(box['x']+box['width']*.29,box['y']+box['height']*.09);page.mouse.down();page.mouse.move(box['x']+box['width']*.42,box['y']+box['height']*.78,steps=5);page.mouse.up()
 assert 260<int(page.locator('#cardUVLeft').input_value())<340
 for id,v in [('cardUVLeft','301'),('cardUVTop','52'),('cardUVRight','423'),('cardUVBottom','401')]:field(id,v)
 tap('#cardUVApply');mapped=save();rect=[301,52,423,401]
 assert mapped['cardUVRegions']=={str(g['id']):rect for g in original['guides'] if g['group']=='Crown'}
 assert mapped['guides']==original['guides']
 tap('#undo');assert save()==styled;tap('#redo');assert save()==mapped
 # Hidden group unchanged by all-visible application/reset; then undo to target.
 tap('[data-eye=Back]');before=save();page.locator('#cardUVScope').select_option('all');tap('#cardUVApply');all_=save()
 assert len(all_['cardUVRegions'])==sum(g['group']!='Back' for g in original['guides'])
 tap('#undo');assert save()==before;tap('[data-eye=Back]');assert save()==mapped
 # Legacy band selector clears this layer's custom rectangles; undo restores them.
 page.locator('#cardTileScope').select_option('layer');tap('#cardTileThumbs [data-tile="2"]');assert 'cardUVRegions' not in save()
 tap('#undo');assert save()==mapped
 # Saved project reopens exact; malformed custom region is rejected atomically.
 path=pathlib.Path(td)/'style.posehair';path.write_text(json.dumps(mapped));page.locator('#projectFile').set_input_files(str(path));page.wait_for_function("!document.querySelector('#open').disabled");assert save()==mapped
 wrong=json.loads(json.dumps(mapped));wrong['cardUVRegions']['999999']=[0,0,10,10];path.write_text(json.dumps(wrong));page.locator('#projectFile').set_input_files(str(path));page.wait_for_function("document.querySelector('#hint').textContent.includes('unknown card')");assert save()==mapped
 tap('#export');nom=dl('nomTextured');glb=dl('glb');obj=dl('obj');atlas=dl('atlasPNG');tap('#closeExport')
 assert save()==mapped
 n=struct.unpack_from('<I',glb,12)[0];j=json.loads(glb[20:20+n]);bin=glb[28+n:]
 for prim in j['meshes'][0]['primitives']:
  mat=j['materials'][prim['material']];name=mat['name'];local=mapped['cardMaterials'].get(name,{})
  assert mat['alphaCutoff']==local.get('cutoff',mapped['appearance']['cutoff'])
  assert mat['pbrMetallicRoughness']['roughnessFactor']==local.get('roughness',mapped['appearance']['roughness'])
  color=mat['pbrMetallicRoughness']['baseColorFactor']
  if name=='Crown':
   assert color[0]==1 and color[1]<.003 and color[2]<.003
   a=j['accessors'][prim['attributes']['TEXCOORD_0']];v=j['bufferViews'][a['bufferView']]
   uv=struct.unpack_from('<'+'f'*(a['count']*2),bin,v.get('byteOffset',0)+a.get('byteOffset',0))
   for actual_,expect in [(min(uv[::2]),301.5/1024),(max(uv[::2]),422.5/1024),(min(uv[1::2]),52.5/512),(max(uv[1::2]),400.5/512)]:assert abs(actual_-expect)<1e-6
  if name=='Back':assert color[2]==1 and color[0]<.003 and color[1]<.003
 # Nomad independent reader fixture and original shared atlas.
 if os.environ.get('POSEL_HAIR_CARD_MATERIAL_NOM'):
  file=pathlib.Path(os.environ['POSEL_HAIR_CARD_MATERIAL_NOM']);file.write_bytes(nom);pathlib.Path(str(file)+'.atlas.png').write_bytes(atlas)
 assert len([x for x in obj.decode().splitlines() if x.startswith('vt ')])>100
 # Body handoff refuses lossy local card information; original direct exports work.
 tap('[data-page=bake]');tap('#sendBody');assert 'Body currently supports shared card materials' in page.locator('#hint').inner_text()
 # New-guide default survives workflow switching, applies to planted geometry;
 # a subsequent selected-card rectangle edits only that guide.
 tap('[data-workspace=guides]');tap('[data-page=start]');tap('#clear')
 tap('[data-workspace=cards]');tap('[data-page=shape]') if page.locator('[data-page=shape]').is_visible() else None
 if not page.locator('#cardUVScope').is_visible():tap('#cardUVEditor summary')
 page.locator('#cardUVScope').select_option('selected')
 for id,v in [('cardUVLeft','64'),('cardUVTop','12'),('cardUVRight','200'),('cardUVBottom','370')]:field(id,v)
 tap('#cardUVApply');assert save()['newCardUVRegion']==[64,12,200,370]
 tap('[data-workspace=guides]');tap('[data-page=start]');tap('#quickDraw')
 if page.locator('#guideOnly').get_attribute('aria-pressed')!='true':tap('#guideOnly')
 c=page.context.new_cdp_session(page)
 for typ,buttons in [('mousePressed',1),('mouseReleased',0)]:c.send('Input.dispatchMouseEvent',{'type':typ,'x':535,'y':244,'button':'left','buttons':buttons,'clickCount':1,'pointerType':'pen'})
 c.detach();sample=save();assert len(sample['guides'])==1 and sample['cardUVRegions']=={str(sample['guides'][0]['id']):[64,12,200,370]},sample
 tap('[data-workspace=cards]')
 if not page.locator('#cardUVScope').is_visible():tap('#cardUVEditor summary')
 for id,v in [('cardUVLeft','72'),('cardUVRight','215')]:field(id,v)
 tap('#cardUVApply');assert save()['cardUVRegions']=={str(sample['guides'][0]['id']):[72,12,215,370]} and save()['newCardUVRegion']==[64,12,200,370]
 tap('#undo');assert save()==sample
 assert not errors,errors
 print('PASS actual mobile edited card layer tint/cutoff/roughness, changed',changed,'pixels; free UV rectangle, hidden/legacy scope, exact save/undo/reopen; GLB exact UV/material, native NOM fixture and OBJ')
 b.close()
