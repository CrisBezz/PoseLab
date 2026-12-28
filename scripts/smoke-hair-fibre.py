"""Actual H8 WebGL fibre/shadow preview, export invariance and H7 workflow."""
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import os,pathlib,json,io,time
out=pathlib.Path('/tmp/hair-fibre-smoke');out.mkdir(exist_ok=True)
url=os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('THREE.WebGLProgram' in m.text or 'Shader Error' in m.text or 'WebGL' in m.text) else None)
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def dl(id,name):
  with page.expect_download() as d:page.locator('#'+id).click()
  f=out/name;d.value.save_as(f);return f.read_bytes()
 def save(name):return json.loads(dl('save',name+'.posehair'))
 def image(name):
  page.wait_for_timeout(450);data=page.locator('#canvas canvas').screenshot();(out/(name+'.png')).write_bytes(data);return Image.open(io.BytesIO(data)).convert('RGB').crop((0,55,880,660))
 def neq(a,b):return ImageChops.difference(a,b).getbbox() is not None
 def ready(expected):
  page.wait_for_function("v=>document.querySelector('#fibreStatus').textContent.includes(v)&&!document.querySelector('#captureStudio').disabled",arg=expected,timeout=60000)
 def range_(id,val):
  page.locator('#'+id).fill(str(val));page.locator('#'+id).dispatch_event('change');page.wait_for_timeout(220)
 page.locator('[data-style=bob]').click();page.locator('#front').click()
 base=save('before');cards=image('cards')
 page.locator('#export').click();nom=dl('nomTextured','before.nom');page.locator('#closeExport').click()
 t=time.monotonic();page.locator('#renderToggle').click();ready('7,680 fibres');default=image('studio-render');elapsed=time.monotonic()-t
 assert neq(cards,default)
 assert page.locator('#renderToggle').get_attribute('aria-pressed')=='true'
 if page.locator('#studioTools').get_attribute('open') is None:page.locator('#studioTools summary').click()
 # Render density increase yields a truly new on-screen render and actual packed geometry.
 page.locator('#fibreQuality').select_option('fine');ready('15,360 fibres');fine=image('fine');assert neq(fine,default)
 assert '614,400 triangles' in page.locator('#fibreStatus').inner_text()
 # Fibre-only pass does not depend on cards casting shadows.
 page.locator('#fibreCardCore').uncheck();fibres=image('fibre-only');assert neq(fine,fibres)
 page.locator('#fibreShadow').uncheck();unshadowed=image('fibres-shadow-off');assert neq(fibres,unshadowed)
 page.locator('#fibreShadow').check();page.locator('#fibreCardCore').check()
 # Actual directional shader and thickness/coverage (not just UI labels).
 range_('studioAngle',90);angle=image('light-angle');assert neq(fine,angle)
 range_('fibreDiameter',.68);thick=image('thick');assert neq(thick,angle)
 range_('fibreGloss',.15);gloss=image('gloss');assert neq(gloss,thick)
 range_('fibreCoverage',.25);ready('15,360 fibres');coverage=image('coverage');assert neq(coverage,gloss)
 # Keep tests responsive; restore draft, orbit and check frozen author data.
 page.locator('#fibreQuality').select_option('draft');ready('3,840 fibres')
 before=save('render');assert before['guides']==base['guides'] and before['appearance']==base['appearance'] and before['strandSettings']==base['strandSettings']
 assert before['renderSettings']['diameter']==.68 and before['groomView']=='render'
 page.locator('#export').click();assert dl('nomTextured','after.nom')==nom;page.locator('#closeExport').click()
 shot=dl('captureStudio','clean-render.png');assert Image.open(io.BytesIO(shot)).size[0]>400
 c=page.context.new_cdp_session(page);a=image('before-orbit')
 c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':420,'y':230,'id':1}]})
 c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':505,'y':260,'id':1}]})
 c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});c.detach()
 assert neq(a,image('orbit')) and save('orbit')==before
 page.locator('#projectFile').set_input_files(str(out/'render.posehair'));ready('3,840 fibres');assert save('reopened')==before
 page.locator('[data-mode=draw]').click();assert page.locator('#renderToggle').get_attribute('aria-pressed')=='false'
 assert page.locator('[data-mode=draw]').get_attribute('aria-pressed')=='true'
 after=save('back-to-groom');assert after['guides']==base['guides'] and after['strandSettings']==base['strandSettings']
 page.set_viewport_size({'width':820,'height':1180});page.locator('#renderToggle').click();ready('3,840 fibres');page.wait_for_timeout(350);page.screenshot(path=str(out/'portrait.png'))
 assert not errors,errors
 print('PASS H8 actual WebGL fibre render, Fine density, fibre-only shadows, thickness/gloss/coverage, studio light, PNG, exact NOM bytes and saved author data, gesture exit and portrait; default build+first screenshot %.2fs cloud software GPU'%elapsed)
 b.close()
