"""Actual Own tab import, asynchronous bind, posing, native export and project reopen."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os, sys, struct, tempfile, base64
with tempfile.TemporaryDirectory() as folder:
 tmp=Path(folder)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
  page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
  try:page.wait_for_selector('body[data-ready=true]',timeout=120000)
  except:print(page.locator('#loading').inner_text(),errors);raise
  def click(id):page.locator('#'+id).click()
  def save():
   with page.expect_download() as d:click('save')
   return json.loads(Path(d.value.path()).read_text())
  def nom(layer):
   click('export')
   if layer: page.locator('#nomLayer').check()
   with page.expect_download() as d:click('nom')
   data=Path(d.value.path()).read_bytes();click('closeExport');return data
  def native(data):
   j,l,bo,bl=struct.unpack_from('<4Q',data,24)
   meta=json.loads(data[j:j+l]);m=meta['meshes'][0]
   return m,lambda e:data[bo+e['offset']:bo+e['offset']+e['length']]
  original=save()
  page.locator('[data-tab=own]').click();click('ownExample')
  page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')",timeout=30000)
  click('ownWrists');page.screenshot(path='/tmp/poselab-p5-guide.png')
  click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=30000)
  base=save();assert base['format']=='PoseLab own' and base['binding']['report']['coverage']>.85
  source=base64.b64decode(base['mesh']['positions']);m,arr=native(nom(False));assert arr(m['vertices'])==source;assert m['count_vertex']==13380 and m['count_face']==13378
  page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click()
  wave=save();assert wave['driver']['rotations']!=base['driver']['rotations'];assert wave['mesh']==base['mesh']
  page.screenshot(path='/tmp/poselab-p5-wave.png')
  baked=nom(False);layer=nom(True);m,a=native(baked);q,c=native(layer)
  assert a(m['vertices'])==c(q['vertices'])!=source
  assert a(m['faces'])==c(q['faces']) and a(m['faces_uv'])==c(q['faces_uv'])
  assert q['layers'][0]['name']=='POSE'
  floats=lambda b: struct.unpack('<'+'f'*(len(b)//4),b)
  src,posed,delta=map(floats,[source,c(q['vertices']),c(q['layers'][0]['offsets'])])
  assert max(abs(s-(v-d)) for s,v,d in zip(src,posed,delta))<.000002
  page.locator('[data-tab=own]').click();click('ownRestoreBind')
  assert save()['driver']==base['driver'];m,a=native(nom(False));assert a(m['vertices'])==source
  click('undo');assert save()['driver']==wave['driver']
  project=tmp/'character.poselab';project.write_text(json.dumps(wave));page.locator('#projectFile').set_input_files(str(project))
  page.wait_for_function("document.querySelector('#notice').textContent==='Own-character project loaded.'")
  assert save()==wave
  page.locator('#ownWeights').check();page.locator('#ownBone').select_option(label='left hand');page.screenshot(path='/tmp/poselab-p5-weights.png')
  # Actual native import returns saved evaluated geometry, not another layer application.
  nativefile=tmp/'character.nom';nativefile.write_bytes(layer);page.locator('#ownFile').set_input_files(str(nativefile))
  page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Mesh imported.')")
  reimport=save();assert base64.b64decode(reimport['mesh']['positions'])==c(q['vertices']);assert reimport['binding'] is None
  click('ownReturn');assert save()==original
  assert not errors,errors
  print('P5 browser PASS: real MakeHuman sample, worker binding, wave, native layer arithmetic, source restoration, Undo, project reopen, weight inspection, evaluated NOM reimport, return to GNM')
  b.close()
