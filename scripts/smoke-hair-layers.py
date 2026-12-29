"""Real HairLab UI: layer-local strand overrides, exact portable/history behavior."""
import json,os,tempfile,pathlib
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_LAYERS_URL','http://127.0.0.1:8769/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def range_(id,value):page.locator('#'+id).fill(str(value));page.locator('#'+id).dispatch_event('change');page.wait_for_timeout(200)
 def save():
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())
 page.locator('[data-page=library]').tap();page.locator('[data-style=crop]').tap()
 page.locator('[data-workspace=hair]').tap();page.locator('[data-page=strand]').tap()
 page.locator('#groomView').select_option('strands')
 before=save();assert not before.get('layerOverrides')
 page.locator('[data-group=Crown]').tap();page.locator('#strandScope').select_option('layer')
 range_('strandDensity',5);local=save();assert local['layerOverrides']=={'Crown':{'density':5}} and local['strandSettings']==before['strandSettings']
 assert local['guides']==before['guides']
 page.locator('[data-group=Back]').tap();assert page.locator('#strandDensity').input_value()=='16'
 range_('strandCurl',.8);mixed=save();assert mixed['layerOverrides']=={'Crown':{'density':5},'Back':{'curl':.8}}
 page.locator('#strandScope').select_option('global');range_('strandDensity',10)
 page.locator('#strandScope').select_option('layer');assert page.locator('#strandDensity').input_value()=='10'
 page.locator('[data-group=Crown]').tap();assert page.locator('#strandDensity').input_value()=='5'
 snap=save();tap('strandLayerReset');reset=save();assert reset['layerOverrides']=={'Back':{'curl':.8}}
 assert page.locator('#strandDensity').input_value()=='10';tap('undo');assert save()==snap
 tap('redo');assert save()==reset
 with tempfile.TemporaryDirectory() as d:
  path=pathlib.Path(d)/'layers.posehair';path.write_text(json.dumps(snap));page.locator('#projectFile').set_input_files(str(path));page.wait_for_function("!document.querySelector('#open').disabled",timeout=60000);assert save()==snap
 assert not errors,errors
 print('PASS independent Crown/Back strand settings, inheritance, one undo/redo, exact portable reopen and unchanged guides')
 b.close()
