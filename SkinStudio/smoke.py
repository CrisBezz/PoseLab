"""Actual touch viewport, model/skin/eye selection and downloaded exports."""
import hashlib,io,json,os,pathlib,struct,threading,zipfile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
assets=root/'SkinStudio'/'assets'
def readmap(name):
 path=assets/name
 if path.exists():return path.read_bytes()
 return b''.join(p.read_bytes() for p in sorted(assets.glob(name+'.*.bin')))
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=1,is_mobile=True,has_touch=True,accept_downloads=True)
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(base+'/SkinStudio/')
 def wait(text):page.wait_for_function('(s)=>document.querySelector("#status").textContent.includes(s)',arg=text,timeout=90000)
 def tap(id):page.locator('#'+id).tap()
 def get(id):
  with page.expect_download(timeout=90000) as out:tap(id)
  path=out.value.path();data=path.read_bytes();out.value.delete();return data
 def native(raw,variant,preset,eye,counts):
  assert raw[:12]==b'Nomad Sculpt' and struct.unpack_from('<I',raw,12)[0]==7
  ja,jl,ba,bl=struct.unpack_from('<4Q',raw,24);data=json.loads(raw[ja:ja+jl]);assert ba+bl==len(raw)
  assert (sum(x['count_vertex'] for x in data['meshes']),sum(x['count_face'] for x in data['meshes']))==counts
  assert len(data['meshes'])==len(data['materials'])==len(data['images'])==5
  names=[preset+'-'+variant+'-'+s+'.png' for s in ['color','normal','roughness']]+['eye-'+eye+'.png','oral-color.png']
  for m,name in zip(data['images'],names):assert raw[ba+m['offset']:ba+m['offset']+m['length']]==readmap(name)
  return data
 wait('Skin ready');assert '37,105' in page.locator('#badge').inner_text()
 tap('latest');wait('No character sent')
 tap('face');tap('clay');assert page.locator('#clay').get_attribute('aria-pressed')=='true';tap('clay');tap('hand')
 page.locator('[data-skin=deep]').tap();wait('Material updated')
 assert page.locator('[data-skin=deep]').get_attribute('aria-pressed')=='true'
 page.locator('[data-eye=green]').tap();wait('Material updated')
 page.locator('[data-map=normal]').tap()
 # S3 supports object URLs for imported maps. Check the actual decoded
 # preview and exact PNG checksum, rather than an implementation filename.
 expected=hashlib.sha256(readmap('deep-body-normal.png')).hexdigest()
 page.wait_for_function("""async expected=>{const img=document.querySelector('#mapPreview'),src=img.src;if(!img.complete||!img.naturalWidth||document.querySelector('[data-map=normal]').getAttribute('aria-pressed')!=='true')return false;try{await img.decode();if(img.src!==src)return false;const data=await(await fetch(src)).arrayBuffer();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');return img.src===src&&hash===expected}catch{return false}}""",arg=expected,timeout=15000)
 native(get('exportNom'),'body','deep','green',(37105,37000))
 tap('headView');wait('Skin ready');assert '17,821' in page.locator('#badge').inner_text()
 page.locator('[data-skin=light]').tap();wait('Material updated')
 page.locator('[data-eye=blue]').tap();wait('Material updated')
 native(get('exportNom'),'head','light','blue',(17821,17662))
 glb=get('exportGLB');assert glb[:4]==b'glTF'
 jl,=struct.unpack_from('<I',glb,12);gj=json.loads(glb[20:20+jl]);assert len(gj['images'])==5
 assert sum(gj['accessors'][item['indices']]['count']//3 for item in gj['meshes'][0]['primitives'])==35324
 with zipfile.ZipFile(io.BytesIO(get('exportZIP'))) as z:
  assert len(z.namelist())==6
  assert z.read('skin-color.1001.png')==(assets/'light-head-color.png').read_bytes()
  assert z.read('skin-normal.1001.png')==(assets/'light-head-normal.png').read_bytes()
  assert z.read('skin-roughness.1001.png')==(assets/'light-head-roughness.png').read_bytes()
  assert z.read('eyes.png')==(assets/'eye-blue.png').read_bytes()
  assert z.read('oral.png')==(assets/'oral-color.png').read_bytes()
 # Actual authored 4K atlas and normal relief controls, plus independent 16-bit height ZIP.
 page.locator('[data-skin=vitruvian]').tap();wait('Material updated')
 assert '4K' in page.locator('#badge').inner_text()
 tap('face');page.locator('#lighting').select_option('grazing');tap('relief')
 assert page.locator('#relief').get_attribute('aria-pressed')=='true'
 page.locator('#normal').evaluate("(el)=>{el.value=0;el.dispatchEvent(new Event('input'))}")
 page.wait_for_timeout(350);img0=page.locator('#canvas').screenshot()
 page.locator('#normal').evaluate("(el)=>{el.value=3;el.dispatchEvent(new Event('input'))}")
 page.wait_for_timeout(350);img3=page.locator('#canvas').screenshot()
 assert img0!=img3,'normal strength must alter actual 3D viewport'
 if os.environ.get('SKIN_SCREENSHOTS'):
  dst=pathlib.Path(os.environ['SKIN_SCREENSHOTS']);dst.mkdir(exist_ok=True,parents=True)
  (dst/'head-relief-zero.png').write_bytes(img0);(dst/'head-relief-300.png').write_bytes(img3)
 page.locator('#normal').evaluate("(el)=>{el.value=1;el.dispatchEvent(new Event('input'))}")
 tap('relief');page.locator('#lighting').select_option('softbox');tap('face')
 if os.environ.get('SKIN_SCREENSHOTS'):page.locator('#canvas').screenshot(path=str(dst/'head-hd.png'))
 native(get('exportNom'),'head','vitruvian','blue',(17821,17662))
 with zipfile.ZipFile(io.BytesIO(get('exportZIP'))) as z:
  assert len(z.namelist())==7 and z.testzip() is None
  assert z.read('skin-height.1001.png')==readmap('vitruvian-head-height.png')
  assert z.read('skin-height.1001.png')[24]==16
 tap('bodyView');wait('Skin ready');tap('face')
 if os.environ.get('SKIN_SCREENSHOTS'):page.locator('#canvas').screenshot(path=str(dst/'body-face-hd.png'))
 tap('hand')
 if os.environ.get('SKIN_SCREENSHOTS'):page.locator('#canvas').screenshot(path=str(dst/'body-hand-hd.png'))
 tap('frame')
 if os.environ.get('SKIN_SCREENSHOTS'):page.locator('#canvas').screenshot(path=str(dst/'body-hd.png'))
 native(get('exportNom'),'body','vitruvian','blue',(37105,37000))
 page.set_viewport_size({'width':820,'height':1180});tap('togglePanel')
 assert not page.locator('#panel').is_visible();tap('togglePanel')
 assert page.locator('#panel').is_visible()
 assert not errors,errors
 print('Actual Skin Studio touch variants, skin/eyes, map and clay views, exact native/GLB/ZIP downloads and portrait layout passed.')
 b.close()
server.shutdown()
