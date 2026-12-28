"""Real P4 browser: expanded GNM, starting presets, measurement slider,
device-local reusable presets, actual physique File Open, v1 migration,
manual mouth/tongue and native NOM."""
from workflow_nav import go_tab
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os, sys, tempfile, struct
with tempfile.TemporaryDirectory() as folder:
 tmp=Path(folder)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
  errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url) if r.url.startswith('https://') or r.method not in ['GET','HEAD','OPTIONS'] else None)
  page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
  try:page.wait_for_selector('body[data-ready=true]',timeout=120000)
  except:print('LOAD',page.locator('#loading').inner_text(),'ERRORS',errors);raise
  def save():
   with page.expect_download() as d:page.locator('#save').click()
   return json.loads(Path(d.value.path()).read_text())
  def shape():page.get_by_role('button',name='Shape',exact=True).click()
  def starter(name):page.get_by_role('button',name=name,exact=True).click()
  initial=save();assert initial['version']==2 and len(initial['identity'])==96 and len(initial['expression'])==43
  page.get_by_role('button',name='Wave',exact=True).click();pose=save()
  shape();page.locator('#front').click();starter('Masculine');male=save();assert male['identity']!=initial['identity'] and male['rotations']==pose['rotations']
  starter('Feminine');female=save();assert female['identity']!=male['identity'] and female['rotations']==pose['rotations']
  assert female['expression']==pose['expression'];page.screenshot(path='/tmp/poselab-p4-feminine.png')
  page.locator('#undo').click();assert save()==male;page.locator('#redo').click();assert save()==female
  # A real touch/mouse UI slider uses the GNM metric, not a coincidental raw basis.
  page.get_by_text('Measurement sliders',exact=True).click();waist=page.get_by_label('Waist width',exact=True);waist.scroll_into_view_if_needed()
  before=float(waist.input_value());target=round(max(float(waist.get_attribute('min'))+.2,before-2),1)
  waist.fill(str(target));adjusted=save();after=float(waist.input_value())
  assert adjusted['identity']!=female['identity'] and adjusted['rotations']==female['rotations'];assert after<before-.2,(before,after,target)
  page.locator('#undo').click();assert save()==female;page.locator('#redo').click();assert save()==adjusted
  # Local reusable shape library and portable physique file.
  page.get_by_text('My physiques',exact=True).click();page.get_by_label('Physique name').fill('Test character')
  page.get_by_role('button',name='Save current',exact=True).click()
  assert 'Test character' in page.get_by_label('Saved physiques').inner_text()
  with page.expect_download() as d:page.get_by_role('button',name='Export physique',exact=True).click()
  preset=tmp/'character.posephysique';d.value.save_as(str(preset));doc=json.loads(preset.read_text());assert doc['identity']==adjusted['identity'];assert 'rotations' not in doc
  starter('Neutral');assert save()['identity']==initial['identity']
  page.get_by_label('Saved physiques').select_option(label='Test character');page.get_by_role('button',name='Apply saved',exact=True).click();assert save()==adjusted
  starter('Neutral');page.locator('.physique-group input[type=file]').set_input_files(str(preset))
  page.wait_for_function("document.querySelector('#notice').textContent.startsWith('Physique loaded')")
  assert save()==adjusted
  # v1 native project migration, with old indices preserved and appended zero.
  legacy={**pose,'version':1,'identity':pose['identity'][:42],'expression':pose['expression'][:16]};legacy.pop('basis')
  legacy['identity'][10]=1.3;legacy['identity'][16]=.42
  old=tmp/'old.poselab';old.write_text(json.dumps(legacy));page.locator('#projectFile').set_input_files(str(old))
  page.wait_for_function("document.querySelector('#notice').textContent==='Project loaded'")
  migrated=save();assert migrated['identity'][:42]==legacy['identity'][:42] or all(abs(x-y)<1e-6 for x,y in zip(migrated['identity'][:42],legacy['identity']))
  assert migrated['identity'][42:]==[0]*54 and migrated['expression'][16:]==[0]*27 and migrated['rotations']==legacy['rotations']
  # New expression controls move genuine basis coefficients; retain physique.
  go_tab(page,'detail');page.get_by_role('button',name='Frame head',exact=True).click()
  assert page.locator('#anatomyView').get_attribute('aria-pressed')=='true';page.locator('#bones').click()
  page.get_by_label('Mouth opening change',exact=True).fill('8');mouth=save();assert mouth['expression']!=migrated['expression'] and mouth['identity']==migrated['identity']
  page.get_by_label('Tongue forward / back',exact=True).fill('10');tongue=save();assert tongue['expression']!=mouth['expression'];assert tongue['identity']==mouth['identity']
  page.screenshot(path='/tmp/poselab-p4-mouth.png')
  page.locator('#undo').click();assert save()==mouth;page.locator('#redo').click();assert save()==tongue
  with page.expect_download() as d:page.locator('#export').click();page.locator('#nom').click()
  data=Path(d.value.path()).read_bytes();version=struct.unpack_from('<I',data,12)[0];offset,length=struct.unpack_from('<QQ',data,24);metadata=json.loads(data[offset:offset+length]);assert version==7
  assert metadata['meshes'][0]['count_vertex']==37105 and metadata['meshes'][0]['count_face']==37000
  page.locator('#closeExport').click();page.locator('#anatomyView').click()
  with page.expect_download() as d:page.locator('#export').click();page.locator('#nom').click()
  assert Path(d.value.path()).read_bytes()==data
  page.locator('#closeExport').click()
  # User-created physique persists locally even after a page reload.
  page.reload();page.wait_for_selector('body[data-ready=true]',timeout=120000);shape()
  page.get_by_text('My physiques',exact=True).click();assert 'Test character' in page.get_by_label('Saved physiques').inner_text()
  page.set_viewport_size({'width':834,'height':1194});page.locator('[data-physique=feminine]').click();assert page.locator('[data-physique=feminine]').get_attribute('aria-pressed')=='true';page.screenshot(path='/tmp/poselab-p4-portrait.png')
  assert not errors,errors;assert not requests,requests
  print('P4 browser PASS: live shape gallery, actual cm slider, undo/redo, custom library and file, v1 migration, mouth/tongue edits, NOM canonical topology, portrait UI.')
  b.close()
