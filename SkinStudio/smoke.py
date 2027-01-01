"""Actual touch viewport, model/skin/eye selection and downloaded exports."""
import io,json,os,pathlib,struct,threading,zipfile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
assets=root/'SkinStudio'/'assets'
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
  return out.value.path().read_bytes()
 def native(raw,variant,preset,eye,counts):
  assert raw[:12]==b'Nomad Sculpt' and struct.unpack_from('<I',raw,12)[0]==7
  ja,jl,ba,bl=struct.unpack_from('<4Q',raw,24);data=json.loads(raw[ja:ja+jl]);assert ba+bl==len(raw)
  assert (sum(x['count_vertex'] for x in data['meshes']),sum(x['count_face'] for x in data['meshes']))==counts
  assert len(data['meshes'])==len(data['materials'])==len(data['images'])==5
  names=[preset+'-'+variant+'-'+s+'.png' for s in ['color','normal','roughness']]+['eye-'+eye+'.png','oral-color.png']
  for m,name in zip(data['images'],names):assert raw[ba+m['offset']:ba+m['offset']+m['length']]==(assets/name).read_bytes()
  return data
 wait('Skin ready');assert '37,105' in page.locator('#badge').inner_text()
 tap('latest');wait('No character sent')
 tap('face');tap('clay');assert page.locator('#clay').get_attribute('aria-pressed')=='true';tap('clay');tap('hand')
 page.locator('[data-skin=deep]').tap();wait('Material updated')
 assert page.locator('[data-skin=deep]').get_attribute('aria-pressed')=='true'
 page.locator('[data-eye=green]').tap();wait('Material updated')
 page.locator('[data-map=normal]').tap();assert 'deep-body-normal.png' in page.locator('#mapPreview').get_attribute('src')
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
 page.set_viewport_size({'width':820,'height':1180});tap('togglePanel')
 assert not page.locator('#panel').is_visible();tap('togglePanel')
 assert page.locator('#panel').is_visible()
 assert not errors,errors
 print('Actual Skin Studio touch variants, skin/eyes, map and clay views, exact native/GLB/ZIP downloads and portrait layout passed.')
 b.close()
server.shutdown()
