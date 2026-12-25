"""Actual P6 Pose Library, blending, hands, branding, IK hints and native layer exports."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from browser_save import save_text
import json,os,sys,tempfile,struct,base64
with tempfile.TemporaryDirectory() as folder:
 tmp=Path(folder)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
  page.wait_for_selector('body[data-ready=true]',timeout=90000)
  def click(id):page.locator('#'+id).click()
  def save(real=False):return json.loads(save_text(page,real=real))
  def btn(n):page.get_by_role('button',name=n,exact=True).click()
  def open_group(n):
   d=page.locator('details').filter(has=page.locator('summary',has_text=n)).first
   if not d.evaluate('d=>d.open'):d.locator('summary').click()
  assert page.locator('.brand-icon').evaluate('i=>i.complete&&i.naturalWidth===192')
  assert page.locator('link[rel=manifest]').get_attribute('href')=='./manifest.webmanifest'
  assert page.locator('link[rel=apple-touch-icon]').get_attribute('href').endswith('poselab-icon-192.png')
  click('front');click('ik')
  assert page.get_by_text('Purple · draggable wrists and ankles').is_visible()
  page.screenshot(path='/tmp/poselab-p6-ik.png')
  click('orbit');initial=save(real=True)
  btn('Wave');wave=save()
  open_group('My poses');page.get_by_label('Pose name').fill('Cris wave');btn('Save pose')
  assert page.get_by_label('Saved poses').input_value()=='Cris wave'
  with page.expect_download() as d:btn('Export pose')
  path=tmp/'Cris wave.posepreset';d.value.save_as(str(path));r=json.loads(path.read_text());assert r['rotations']==wave['rotations'] and r['translation']==wave['translation'] and 'identity' not in r and 'expression' not in r
  page.locator('[data-tab=shape]').click();btn('Masculine');page.locator('[data-tab=pose]').click();btn('Stride')
  stride=save();assert stride['identity']!=wave['identity']
  open_group('My poses');page.get_by_label('Saved poses').select_option('Cris wave');btn('Blend saved pose')
  assert page.locator('#save').is_disabled() and page.locator('#undo').is_disabled() and page.locator('[data-tab=shape]').is_disabled()
  page.get_by_label('Pose strength').fill('0');page.screenshot(path='/tmp/poselab-p6-blend-zero.png')
  page.get_by_label('Pose strength').fill('50');page.screenshot(path='/tmp/poselab-p6-blend.png');btn('Cancel blend')
  assert save()==stride
  btn('Blend saved pose');page.get_by_label('Pose strength').fill('50');btn('Apply blend')
  mid=save();assert mid['rotations']!=stride['rotations'] and mid['rotations']!=wave['rotations'] and mid['identity']==stride['identity'] and mid['expression']==stride['expression']
  click('undo');assert save()==stride;click('redo');assert save()==mid
  btn('Apply saved pose');applied=save();assert applied['rotations']==wave['rotations'] and applied['identity']==stride['identity'] and applied['expression']==stride['expression']
  open_group('Hand poses');page.get_by_label('Hand pose side').select_option('left');btn('Fist');fist=save()
  assert fist['rotations'][36*3:56*3]!=applied['rotations'][36*3:56*3] and fist['rotations'][:36*3]==applied['rotations'][:36*3] and fist['rotations'][56*3:]==applied['rotations'][56*3:]
  click('undo');assert save()==applied
  # Pose library remains device-local after reload; no automatic pose apply.
  page.reload();page.wait_for_selector('body[data-ready=true]',timeout=90000)
  open_group('My poses');assert 'Cris wave' in page.get_by_label('Saved poses').inner_text()
  page.get_by_label('Saved poses').select_option('Cris wave');btn('Delete pose');assert 'Cris wave' not in page.get_by_label('Saved poses').inner_text()
  page.locator('details').filter(has=page.locator('summary',has_text='My poses')).locator('input[type=file]').set_input_files(str(path))
  page.wait_for_function("document.querySelector('#notice').textContent.startsWith('Imported pose:')")
  assert page.get_by_label('Saved poses').input_value()=='Cris wave'
  neutral=save();assert neutral['rotations']==initial['rotations']
  def nom(layer=False,atlas=False):
   click('export')
   if atlas:page.locator('#uvMode').select_option('atlas')
   if layer:page.locator('#nomLayer').check()
   with page.expect_download() as d:click('nom')
   data=Path(d.value.path()).read_bytes();click('closeExport');return data
  def native(data):
   jo,jl,bo,bl=struct.unpack_from('<4Q',data,24);m=json.loads(data[jo:jo+jl])['meshes'][0]
   return m,lambda e:data[bo+e['offset']:bo+e['offset']+e['length']]
  nm,na=native(nom());assert nm['count_uv']==38655
  btn('Apply saved pose');pose=save();m,a=native(nom());layered=nom(True);q,c=native(layered)
  assert q['layers'][0]['name']=='POSE' and c(q['vertices'])==a(m['vertices'])!=na(nm['vertices'])
  assert c(q['faces_uv'])==a(m['faces_uv'])==na(nm['faces_uv'])
  f=lambda x:struct.unpack('<'+'f'*(len(x)//4),x)
  src,posed,delta=map(f,[na(nm['vertices']),c(q['vertices']),c(q['layers'][0]['offsets'])])
  assert max(abs(v-d-s) for s,v,d in zip(src,posed,delta))<2e-7
  assert save()==pose
  _,at=native(nom(True,True));assert _['count_uv']==38984 and at(_['vertices'])==c(q['vertices'])
  # NOM file chooser no custom extension filter; real generated native file
  # picked through the public Own input and evaluated vertices retained.
  page.locator('[data-tab=own]').click();assert page.locator('#ownFile').get_attribute('accept') is None
  nativefile=tmp/'Character.nom';nativefile.write_bytes(layered);page.locator('#ownFile').set_input_files(str(nativefile))
  page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Mesh imported.')",timeout=30000)
  own=save(real=True);assert base64.b64decode(own['mesh']['positions'])==c(q['vertices'])
  assert own['binding'] is None;click('ownReturn');assert save()==pose
  page.set_viewport_size({'width':834,'height':1194});open_group('My poses');assert page.locator('.brand-icon').is_visible()
  assert not errors,errors
  print('P6 browser PASS: real logo, IK targets, pose-only Save/Import/Export, blend cancel/one Undo, shape retention, left hand, canonical NOM layer with original/atlas, Own NOM import, portrait.')
  b.close()
