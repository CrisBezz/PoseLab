"""H46 actual touch-first static gravity, finite-width card correction and exact history."""
import json, math, os, pathlib, subprocess, tempfile
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as d, sync_playwright() as p:
 fixture=pathlib.Path(d)/'long-card.posehair'
 subprocess.run(['node','scripts/test-hair-precision-drape.mjs'],env={**os.environ,'POSEL_H46_FIXTURE':str(fixture)},check=True)
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_PRECISION_URL','http://127.0.0.1:8796/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def save():
  page.wait_for_function("!document.getElementById('save').disabled")
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())
 def value(id,v):page.locator('#'+id).evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}))}',v)
 def arc(g):return sum(math.dist(a,b) for a,b in zip(g['points'],g['points'][1:]))
 page.locator('#projectFile').set_input_files(str(fixture));page.wait_for_function("!document.getElementById('save').disabled")
 original=save();assert len(original['guides'])==2
 tap('quickGravity');page.locator('#settleScope').select_option('all');value('settleStiff',.25)
 assert not page.locator('#precisionDrape').is_checked()
 tap('settleApply');page.wait_for_function("document.getElementById('settleStatus').textContent.includes('settled')",timeout=60000)
 legacy=save();assert legacy!=original and 'card-width deficit' not in page.locator('#settleStatus').inner_text()
 tap('undo');assert save()==original
 tap('precisionDrape');tap('settleApply');page.wait_for_function("document.getElementById('settleStatus').textContent.includes('card-width deficit')",timeout=60000)
 fixed=save();assert fixed!=original and fixed!=legacy
 status=page.locator('#settleStatus').inner_text();print(status)
 for before,after in zip(original['guides'],fixed['guides']):
  assert before['points'][0]==after['points'][0]
  assert abs(arc(after)/arc(before)-1)<.008
  assert {k:v for k,v in before.items() if k!='points'}=={k:v for k,v in after.items() if k!='points'}
 tap('undo');assert save()==original;tap('redo');assert save()==fixed
 tap('settleCollision');tap('settleApply')
 assert 'Precision drape needs Head collision' in page.locator('#settleStatus').inner_text()
 assert save()==fixed
 tap('settleCollision');tap('settleGuideContact');tap('settleApply')
 assert 'Precision drape needs Head collision' in page.locator('#settleStatus').inner_text()
 assert save()==fixed
 tap('settleGuideContact');tap('precisionDrape')
 page.set_viewport_size({'width':820,'height':1180});assert page.locator('#precisionDrape').is_visible()
 assert not errors,errors
 print('PASS H46 actual touch gravity toggle, finite-width sampled correction on two real GNM long guides, exact before/after Undo/Redo, incompatible-constraint refusal, and portrait.')
 b.close()
