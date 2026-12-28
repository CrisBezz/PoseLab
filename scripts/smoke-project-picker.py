"""P9.2 actual unrestricted native project picker, generic iPad MIME, exact
bound rig restoration + content validation, and related physique picker."""
from playwright.sync_api import sync_playwright
from browser_save import save_text
from pathlib import Path
import os,json,base64
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def saved_file():
  with page.expect_download() as dl:click('save')
  f=dl.value;assert f.suggested_filename.endswith('.poselab')
  return f.suggested_filename,Path(f.path()).read_bytes()
 def open_file(name,typ,buf):
  with page.expect_file_chooser() as chooser:page.locator('#open').tap()
  assert chooser.value.element.get_attribute('accept') is None
  chooser.value.set_files({'name':name,'mimeType':typ,'buffer':buf})
 def notice(s):page.wait_for_function("(s)=>document.querySelector('#notice').textContent.includes(s)",arg=s,timeout=30000)
 initial_name,initial=saved_file()
 page.locator('[data-tab=own]').click();click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')")
 click('ownWrists');click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 baseline=save()
 click('ownPaintWeights');page.locator('#ownBone').select_option(label='left hand');click('front');page.wait_for_timeout(300)
 box=page.locator('#canvas canvas').bounding_box();page.locator('#ownWeightRadius').fill('15');page.touchscreen.tap(box['x']+box['width']*.5,box['y']+box['height']*.31);click('orbit')
 assert save()['binding']['weights']!=baseline['binding']['weights']
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click()
 name,data=saved_file();original=json.loads(data)
 assert original['format']=='PoseLab own' and original['binding']
 open_file('not-a-project.nom','application/octet-stream',b'NOT A PROJECT');notice('Not a readable PoseLab project');assert save()==original
 open_file('wrong.poselab','',b'{"format":"unrelated"}');notice('Not a PoseLab project');assert save()==original
 # Actual picker on a saved project with unknown MIME and same custom extension.
 open_file(initial_name,'application/octet-stream',initial);notice('Project loaded');assert save()==json.loads(initial)
 open_file(name,'application/octet-stream',data);notice('Own-character project loaded');assert save()==original
 # The same saved bytes can be selected twice, and no rebind is performed.
 open_file(name,'',data);notice('Own-character project loaded');assert save()==original
 # Return to canonical and check the related custom physique extension uses
 # an unrestricted file picker while the existing codec remains strict.
 click('ownReturn');page.locator('[data-tab=shape]').click()
 page.get_by_text('My physiques',exact=True).click();page.get_by_text('Proportion sliders',exact=True).click();page.get_by_label('Shoulder Width').fill('1.3')
 expected=save()['identity']
 with page.expect_download() as dl:page.get_by_role('button',name='Export physique',exact=True).click()
 f=dl.value;raw=Path(f.path()).read_bytes();assert f.suggested_filename.endswith('.posephysique')
 page.get_by_label('Shoulder Width').fill('0');assert save()['identity']!=expected
 with page.expect_file_chooser() as ch:page.get_by_role('button',name='Import physique',exact=True).tap()
 assert ch.value.element.get_attribute('accept') is None
 ch.value.set_files({'name':f.suggested_filename,'mimeType':'application/octet-stream','buffer':raw})
 notice('Physique loaded');assert save()['identity']==expected
 assert not errors,errors
 print('P9.2 native picker PASS: exact saved canonical and edited bound Own project with generic/empty MIME, same-name reselection, invalid input unchanged, generic .posephysique imported.',flush=True)
 b.close()
