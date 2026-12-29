"""Actual iPad-size HairLab source/ordered stack UI, saved result, native/GLB/Body export."""
import os,json,struct,pathlib,tempfile
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_MODIFIER_URL','http://127.0.0.1:8794/HairLab/'))
 page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def dl(id):
  with page.expect_download(timeout=60000) as d:tap(id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def set_stage(stage,name):
  page.locator('button[data-workspace='+stage+']').tap()
  page.locator('[data-page='+name+']').tap()
 def add(kind):
  page.locator('#modifierKind').select_option(kind);tap('modifierAdd')
 def export(id):
  tap('export')
  if id=='fibreNOM':tap('exportJumpFibres')
  raw=dl(id);tap('closeExport');return raw
 def native_info(raw):return json.loads(raw[72:72+struct.unpack_from('<Q',raw,32)[0]])['meshes'][0]
 set_stage('guides','library');page.locator('[data-style=crop]').tap()
 set_stage('hair','strand');page.locator('#groomView').select_option('cards')
 set_stage('hair','stack');page.locator('[data-group=Crown]').tap()
 source=save();assert 'modifierStacks' not in source and 'modifierSourceGuides' not in source
 before=export('nom');add('length');add('frizz');add('smooth')
 stacked=save()
 assert len(stacked['modifierStacks']['Crown'])==3 and stacked['modifierSourceGuides']==source['guides']
 assert stacked['guides']!=source['guides']
 assert all(a['points'][0]==z['points'][0] and a['id']==z['id'] and (a['group']=='Crown' or a==z) for a,z in zip(source['guides'],stacked['guides']))
 assert page.locator('#modifierSourceBadge').inner_text().startswith('MODIFIERS')
 field=page.locator('[data-modifier-amount="0"]');field.fill('150');field.dispatch_event('change')
 longer=save();assert longer['modifierStacks']['Crown'][0]['value']==150 and longer['guides']!=stacked['guides']
 tap('undo');assert save()==stacked
 tap('redo');assert save()==longer
 page.locator('[data-modifier-up="2"]').tap();reordered=save();assert [m['kind'] for m in reordered['modifierStacks']['Crown']]==['length','smooth','frizz']
 assert reordered['guides']!=longer['guides']
 tap('undo');assert save()==longer
 page.locator('[data-modifier-toggle="1"]').tap();disabled=save();assert disabled['modifierStacks']['Crown'][1]['enabled'] is False and disabled['guides']!=longer['guides']
 tap('undo');assert save()==longer
 page.locator('[data-group=Back]').tap();add('gravity');multi=save();assert len(multi['modifierStacks'])==2
 assert multi['modifierSourceGuides']==source['guides'] and multi['guides']!=longer['guides']
 result=export('nom');assert result!=before
 m=native_info(result);assert m['count_vertex']>0 and m['count_face']>0
 fibres=export('fibreNOM');f=native_info(fibres);assert f['count_vertex']>1000 and f['colors']['type']=='u8rgbm'
 if os.environ.get('POSEL_MODIFIER_NOM_FIXTURE'):pathlib.Path(os.environ['POSEL_MODIFIER_NOM_FIXTURE']).write_bytes(result)
 # Comparison and Pencil source tool show source but native output still evaluates.
 tap('modifierCompare');assert 'SOURCE' in page.locator('#modifierSourceBadge').inner_text()
 assert export('nom')==result
 tap('modifierCompare');assert page.locator('#modifierSourceBadge').inner_text().startswith('MODIFIERS')
 page.locator('[data-mode=edit]').tap();assert 'SOURCE' in page.locator('#modifierSourceBadge').inner_text()
 page.locator('[data-mode=view]').tap();assert page.locator('#modifierSourceBadge').inner_text().startswith('MODIFIERS')
 set_stage('cards','bake');tap('sendBody')
 page.wait_for_function("document.querySelector('#hint').textContent.includes('Editable cards sent')",timeout=10000)
 handoff=page.evaluate("""async()=>JSON.parse(await (await import('../Studio/hair-handoff.js?v=H19.0')).readHairHandoff())""")
 assert handoff['guides']==multi['guides'] and 'modifierStacks' not in handoff and 'modifierSourceGuides' not in handoff
 # Legacy direct project reader sees evaluated geometry; reopening restores original source and order.
 with tempfile.TemporaryDirectory() as d:
  path=pathlib.Path(d)/'stack.posehair';path.write_text(json.dumps(multi));page.locator('#projectFile').set_input_files(str(path));page.wait_for_function("!document.querySelector('#open').disabled",timeout=60000)
  assert save()==multi
  bad=json.loads(json.dumps(multi));bad['guides'][0]['points'][1][0]+=.01;path.write_text(json.dumps(bad))
  page.locator('#projectFile').set_input_files(str(path));page.wait_for_function("!document.querySelector('#open').disabled",timeout=60000)
  assert 'does not match' in page.locator('#hint').inner_text();assert save()==multi
 set_stage('hair','stack');page.locator('[data-group=Crown]').tap();tap('modifierBake');baked=save()
 assert 'Crown' not in baked['modifierStacks'] and 'Back' in baked['modifierStacks'] and baked['guides']==multi['guides']
 assert all(a==z for a,z in zip(baked['modifierSourceGuides'],multi['guides']) if a['group']=='Crown')
 tap('undo');assert save()==multi
 tap('modifierClear');cleared=save();assert cleared['modifierSourceGuides']==source['guides'] and 'Crown' not in cleared['modifierStacks']
 tap('undo');assert save()==multi
 page.locator('[data-modifier-remove="2"]').tap();assert len(save()['modifierStacks']['Crown'])==2
 tap('undo');assert save()==multi
 assert not errors,errors
 print('PASS ordered live stack: six operations available, UI add/edit/reorder/enable/remove, independent two layers, exact source/root/history/reopen, malformed refusal, native and fibre NOM plus evaluated Body handoff and source comparison; active-layer bake')
 browser.close()
