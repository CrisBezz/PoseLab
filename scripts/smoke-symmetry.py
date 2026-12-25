"""Actual viewport symmetry control: sliders, rotation ring, IK, history and own character."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,sys,json,tempfile
with tempfile.TemporaryDirectory() as folder:
 tmp=Path(folder)
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
  page.wait_for_selector('body[data-ready=true]',timeout=90000)
  def click(id):page.locator('#'+id).click()
  def select(n):page.get_by_label('Select joint').select_option(label=n)
  def save():
   try:
    with page.expect_download() as d:click('save')
   except Exception:
    print('SAVE FAILED',errors,page.locator('#notice').text_content(),flush=True);page.screenshot(path='/tmp/sym-smoke-fail.png');raise
   return json.loads(Path(d.value.path()).read_text())
  def joint(p,j):
   if 'driver' in p:p=p['driver']
   return p['rotations'][j*3:j*3+3]
  def moved(a,b,j):return joint(a,j)!=joint(b,j) and any(abs(x-y)>.01 for x,y in zip(joint(a,j),joint(b,j)))
  def drag(x,y,u,v):
   page.mouse.move(x,y);page.mouse.down();page.mouse.move(u,v,steps=10);page.mouse.up()
  initial=save();assert page.locator('#symmetry').get_attribute('aria-pressed')=='false'
  click('front');select('left elbow');click('symmetry');assert save()==initial and page.locator('#symmetry').get_attribute('aria-pressed')=='true'
  assert 'left elbow ↔ right elbow' in page.locator('#selection').text_content()
  page.get_by_label('Bone X',exact=True).fill('42');both=save();assert moved(both,initial,34) and moved(both,initial,10)
  assert all(joint(both,j)==joint(initial,j) for j in range(64) if j not in (34,10))
  click('undo');assert save()==initial;click('redo');assert save()==both
  click('symmetry');assert save()==both
  page.get_by_label('Bone Y',exact=True).fill('25');fine=save();assert moved(fine,both,34) and joint(fine,10)==joint(both,10)
  click('symmetry');assert save()==fine
  page.get_by_role('button',name='Reset joint',exact=True).click();assert save()==initial
  # Centre bones remain independently editable.
  select('head');page.get_by_label('Bone Y',exact=True).fill('23');centre=save();assert moved(centre,initial,5)
  assert all(joint(centre,j)==joint(initial,j) for j in range(64) if j!=5)
  page.get_by_role('button',name='A Pose',exact=True).click();assert save()==initial
  # Real rotation-gizmo ring drag, not merely the numeric sliders.
  select('left elbow');click('fk');page.screenshot(path='/tmp/poselab-p52-symmetry.png')
  drag(570,388,602,375);ring=save()
  assert moved(ring,initial,34) and moved(ring,initial,10),(joint(ring,34),joint(ring,10))
  click('undo');assert save()==initial;click('orbit')
  # Actual IK gizmo drag, same protected front-view wrist handle as P1.
  select('left hand');click('ik');drag(682,389,710,365);ik=save()
  assert any(moved(ik,initial,j) for j in (33,34)) and any(moved(ik,initial,j) for j in (9,10))
  click('undo');assert save()==initial;click('orbit')
  # Opposite ankle pin must not be overwritten by mirrored leg edits.
  page.locator('[data-pin=right_foot]').click();select('left foot')
  page.get_by_label('Bone X',exact=True).fill('40');assert save()==initial
  assert 'Unpin both ankles' in page.locator('#notice').text_content()
  page.locator('[data-pin=right_foot]').click()
  # Presets are not silently symmetrized (Wave remains asymmetric).
  page.get_by_role('button',name='Wave',exact=True).click();wave=save();assert joint(wave,33)!=joint(wave,9)
  # Save/open keeps the edited pose but does not serialize the session toggle.
  path=tmp/'pose.poselab';path.write_text(json.dumps(wave));page.locator('#projectFile').set_input_files(str(path))
  page.wait_for_function("document.querySelector('#notice').textContent==='Project loaded'");assert save()==wave and 'symmetry' not in wave
  # A bound imported character follows the same genuine mirrored pose driver.
  page.locator('[data-tab=own]').click();click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')",timeout=30000)
  click('ownWrists');click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=30000)
  base=save();page.locator('[data-tab=pose]').click();select('right elbow');page.get_by_label('Bone X',exact=True).fill('50');own=save()
  assert own['mesh']==base['mesh'] and moved(own,base,10) and moved(own,base,34)
  page.set_viewport_size({'width':834,'height':1194});assert page.locator('#symmetry').is_visible()
  click('symmetry');assert page.locator('#symmetry').get_attribute('aria-pressed')=='false'
  assert not errors,errors
  print('P5.2 browser PASS: toggle no edit, mirrored sliders/reset, actual FK ring and IK drag, exact Undo/Redo, independent side, centre pose, pin guard, own bound driver and portrait.')
  b.close()
