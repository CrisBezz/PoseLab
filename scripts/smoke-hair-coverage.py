"""Actual iPad-size HairLab coverage: inspect, repair, native export, Undo."""
from playwright.sync_api import sync_playwright
import json, os, pathlib, tempfile, re
url=os.environ.get('POSEL_HAIR_COVERAGE_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSEL_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def stage(s):page.locator('[data-workspace='+s+']').tap()
 def sub(s):page.locator('[data-page='+s+']').tap()
 def save():
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())
 def percent():
  text=page.locator('#coverageStatus').inner_text();return float(re.search(r'(\d+\.\d+)% supported',text).group(1))
 sub('library');page.locator('[data-artist-style=curlycrop]').tap();page.wait_for_selector('#loading',state='hidden',timeout=60000)
 full=save();assert len(full['guides'])>180
 # Create a sparse short real GNM-rooted test groom from the actual authored
 # starter. Native library retains unmodified source elsewhere.
 short=full.copy();short['guides']=full['guides'][::3]
 short['guides']=[{**g,'points':[g['points'][0],*[[(v-a)*.28+a for v,a in zip(p,g['points'][0])] for p in g['points'][1:]]]} for g in short['guides']]
 file=pathlib.Path(tempfile.mkdtemp())/'short.posehair';file.write_text(json.dumps(short))
 page.locator('#projectFile').set_input_files(str(file));page.wait_for_function("!document.querySelector('#open').disabled",timeout=60000)
 original=save();assert original['guides']==short['guides']
 stage('hair');sub('coverage');assert page.locator('#regionFill').is_hidden()
 page.locator('[data-region=crown]').tap()
 before=percent()
 assert before<75,before
 assert page.locator('#renderToggle').get_attribute('aria-pressed')=='true'
 tap('coverageInspect');assert 'Scalp inspection' in page.locator('#strandCount').inner_text()
 assert page.locator('#coverageInspect').get_attribute('aria-pressed')=='true'
 image=page.locator('#canvas').screenshot()
 assert save()==original
 tap('coverageRepair');after=percent()
 repaired=save()
 assert len(repaired['guides'])>len(original['guides'])+10
 assert repaired['guides'][:len(original['guides'])]==original['guides']
 assert after>before+15,(before,after)
 assert page.locator('#canvas').screenshot()!=image
 assert {k:v for k,v in repaired.items() if k!='guides'}=={k:v for k,v in original.items() if k!='guides'}
 tap('undo');assert save()==original;assert percent()==before
 tap('redo');assert save()==repaired;assert percent()==after
 tap('coverageInspect');assert page.locator('#coverageInspect').get_attribute('aria-pressed')=='false'
 assert page.locator('#renderToggle').get_attribute('aria-pressed')=='true'
 page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')",timeout=60000)
 tap('coverageInspect');page.locator('[data-mode=view]').tap();assert page.locator('#coverageInspect').get_attribute('aria-pressed')=='false'
 tap('coverageInspect');stage('render');assert page.locator('#coverageInspect').get_attribute('aria-pressed')=='false'
 assert page.locator('#renderToggle').get_attribute('aria-pressed')=='true'
 tap('export')
 with page.expect_download() as download:tap('nomTextured')
 assert download.value.path().stat().st_size>50000
 tap('closeExport')
 stage('hair');sub('coverage');page.set_viewport_size({'width':820,'height':1180})
 page.locator('#coverageInspect').scroll_into_view_if_needed();tap('coverageInspect');assert page.locator('#coverageInspect').get_attribute('aria-pressed')=='true'
 tap('coverageInspect');assert save()==repaired
 assert not errors,errors
 print('PASS mobile coverage workflow: root support',before,'→',after,'%;',len(original['guides']),'→',len(repaired['guides']),'guides; exact inspect/Undo/Redo/source state, render restoration, native NOM, portrait')
 b.close()
