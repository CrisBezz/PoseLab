"""Real H49 touch control, viewport A/B and exact export parity."""
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import io,json,os,pathlib,tempfile

url=os.environ.get('POSEL_HAIR_ARTIST_FINISH_URL','http://127.0.0.1:8765/HairLab/')
with tempfile.TemporaryDirectory() as temp,sync_playwright() as p:
 out=pathlib.Path(temp)
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('THREE.WebGLProgram' in m.text or 'Shader Error' in m.text or 'WebGL' in m.text) else None)
 def tap(id):page.locator('#'+id).tap()
 def ready():page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')&&!document.querySelector('#captureStudio').disabled",timeout=60000)
 def dl(id):
  with page.expect_download() as d:tap(id)
  return d.value.path().read_bytes()
 def screenshot():
  page.wait_for_timeout(400)
  return Image.open(io.BytesIO(page.locator('#canvas canvas').screenshot())).convert('RGB')
 def changed(a,b):
  return sum(1 for rgb in ImageChops.difference(a,b).getdata() if max(rgb)>2)
 def export():
  tap('export');page.locator('#fibreBakeSegments').select_option('8')
  files=[dl('nomTextured'),dl('fibreNOM'),dl('fibreGLB')]
  tap('closeExport');return files
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 page.locator('button[data-workspace=guides]').tap()
 page.locator('[data-page=library]').tap()
 page.locator('[data-style=bob]').tap()
 page.locator('button[data-workspace=render]').tap()
 page.locator('[data-page=fibre]').tap()
 page.locator('#fibreQuality').select_option('draft');ready()
 # A/B isolate actual strands; do not test the card-core material instead.
 page.locator('#fibreCardCore').uncheck()
 tap('front')
 slider=page.locator('#fibreArtistFinish')
 assert slider.input_value()=='0'
 initial=dl('save');old=json.loads(initial)
 bytesBefore=export();base=screenshot()
 # Use the real touch range control (no shader state injected).
 slider.scroll_into_view_if_needed()
 box=slider.bounding_box()
 slider.tap(position={'x':box['width']-4,'y':box['height']/2})
 page.wait_for_function("document.querySelector('#fibreArtistFinish').valueAsNumber>.9")
 val=float(slider.input_value());new=json.loads(dl('save'))
 assert new['renderSettings']['finish']==val
 after=screenshot();pixels=changed(base,after)
 assert pixels>200,(pixels,val)
 assert old['renderSettings']['finish']==0
 new['renderSettings']['finish']=0
 assert new==old,'finish must change only preview settings, not guide geometry or materials'
 assert export()==bytesBefore,'finish must not change native or GLB files'
 # Zero restores original lighting at the same camera (before reopen).
 slider.scroll_into_view_if_needed();box=slider.bounding_box()
 slider.tap(position={'x':1,'y':box['height']/2})
 page.wait_for_function("document.querySelector('#fibreArtistFinish').valueAsNumber===0")
 back=screenshot()
 assert changed(base,back)<max(10,pixels*.03),(pixels,changed(base,back))
 assert export()==bytesBefore
 # Saved full project restores the optional setting and source. Reopen may
 # frame the head anew, so compare exact portable data rather than assuming
 # the saved project contains a camera (it does not).
 new['renderSettings']['finish']=val
 variant=out/'finish.posehair';variant.write_text(json.dumps(new))
 page.locator('#projectFile').set_input_files(str(variant))
 ready();page.wait_for_function("document.querySelector('#fibreArtistFinish').valueAsNumber>.9")
 assert json.loads(dl('save'))==new
 assert export()==bytesBefore
 # Save image pair if explicitly requested (for visual inspection, not project).
 if os.environ.get('POSEL_H49_IMAGE_DIR'):
  target=pathlib.Path(os.environ['POSEL_H49_IMAGE_DIR']);target.mkdir(exist_ok=True,parents=True)
  base.save(target/'before.png');after.save(target/'after.png')
 page.set_viewport_size({'width':820,'height':1180})
 assert slider.is_visible()
 assert not errors,errors
 b.close()
 print('PASS H49 mobile range touch; real dense fibre A/B',pixels,'changed pixels; restored Off',changed(base,back),'pixels; exact source/card NOM/coloured fibre NOM+GLB bytes unchanged, portable restore and portrait valid')
