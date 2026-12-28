"""Verify real H13 shader changes on a groom saved through HairLab."""
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
import os, json, io, pathlib, tempfile
url=os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/')
with tempfile.TemporaryDirectory() as temp, sync_playwright() as p:
 out=pathlib.Path(temp)
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('THREE.WebGLProgram' in m.text or 'Shader Error' in m.text or 'WebGL' in m.text) else None)
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 page.locator('[data-style=bob]').click();page.locator('#front').click()
 page.locator('#renderToggle').click()
 def ready():
  page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')&&!document.querySelector('#captureStudio').disabled",timeout=60000)
  page.wait_for_timeout(400)
 ready()
 page.locator('#fibreQuality').select_option('draft');ready()
 with page.expect_download() as d:page.locator('#save').click()
 project=out/'source.posehair';d.value.save_as(project);base=json.loads(project.read_bytes())
 def screenshot():
  page.locator('#front').click()
  page.wait_for_timeout(450)
  data=page.locator('#canvas canvas').screenshot()
  return Image.open(io.BytesIO(data)).convert('RGB').crop((105,75,740,450))
 def apply(**settings):
  raw={**base,'renderSettings':{**base['renderSettings'],**settings}}
  path=out/'variant.posehair';path.write_text(json.dumps(raw))
  page.locator('#projectFile').set_input_files(str(path))
  page.wait_for_timeout(400);ready()
  return screenshot()
 for key,a,z in [('rootBlend',0,1),('scatter',0,1),('contact',0,1),('adaptive',False,True)]:
  # same lights, same camera, same source, no geometric change
  before=apply(**{key:a});after=apply(**{key:z})
  diff=ImageChops.difference(before,after);n=sum(1 for r,g,b in diff.getdata() if max(r,g,b)>2)
  assert n>(0 if key=='rootBlend' else 15),(key,n)
  print(key,n,'changed pixels in actual groom screenshot')
 assert not errors,errors
 b.close()
 print('PASS H13 independent saved controls change WebGL output')
