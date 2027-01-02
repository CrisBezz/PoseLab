"""Real tablet-size viewport, Pencil/mouse UV-layer edits, Undo, and native export."""
import io,json,os,pathlib,struct,threading,zipfile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=1,is_mobile=True,has_touch=True,accept_downloads=True)
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base+'/SkinStudio/')
 def wait(t):page.wait_for_function('(s)=>document.querySelector("#status").textContent.includes(s)',arg=t,timeout=90000)
 def tap(id):page.locator('#'+id).tap()
 def dl(id):
  try:
   with page.expect_download(timeout=90000) as out:tap(id)
  except Exception:
   print('Download failure',id,page.locator('#status').inner_text(),errors,flush=True);raise
  return out.value.path().read_bytes()
 def color():
  with zipfile.ZipFile(io.BytesIO(dl('exportZIP'))) as z:return z.read('skin-color.1001.png')
 wait('Skin ready');print('Body ready',flush=True);tap('headView');page.wait_for_function("document.querySelector('#badge').textContent.includes('17,821')",timeout=90000);wait('Skin ready');tap('face');print('Head ready',flush=True)
 preset='vitruvian' if os.environ.get('SKIN_PAINT_HD') else 'light'
 if preset!='light':page.locator('[data-skin='+preset+']').tap();wait('Material updated')
 raw=color();print('Original ZIP',len(raw),flush=True);tap('skinPaintMode')
 rect=page.locator('#canvas canvas').bounding_box()
 # Front camera, choose actual cheek rather than an eye or mouth material.
 x=rect['x']+rect['width']*.54;y=rect['y']+rect['height']*.48
 cdp=ctx.new_cdp_session(page)
 cdp.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':x,'y':y,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen','force':.8})
 for i in range(1,7):cdp.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':x+15*i/6,'y':y+12*i/6,'button':'left','buttons':1,'pointerType':'pen','force':.8})
 cdp.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':x+15,'y':y+12,'button':'left','buttons':0,'clickCount':1,'pointerType':'pen'})
 print('Paint status',page.locator('#status').inner_text(),page.locator('#skinPaintCount').inner_text(),flush=True);page.screenshot(path='/tmp/skin-paint-test.png');page.wait_for_function("document.querySelector('#skinPaintCount').textContent.startsWith('1 strokes')",timeout=10000)
 baked=color();assert baked!=raw
 a=Image.open(io.BytesIO(raw)).convert('RGB');c=Image.open(io.BytesIO(baked)).convert('RGB');assert a.size==c.size and ImageChops.difference(a,c).getbbox() is not None
 tap('skinPaintUndo');assert color()==raw
 tap('skinPaintRedo');assert color()==baked
 page.locator('[data-eye=blue]').tap();wait('Material updated');assert color()==baked
 page.locator('[data-skin=deep]').tap();wait('Save your edited maps first');assert page.locator('[data-skin='+preset+']').get_attribute('aria-pressed')=='true'
 nom=dl('exportNom');ja,jl,ba,bl=struct.unpack_from('<4Q',nom,24);data=json.loads(nom[ja:ja+jl]);m=data['images'][0];assert nom[ba+m['offset']:ba+m['offset']+m['length']]==baked
 assert sum(m['count_vertex'] for m in data['meshes'])==17821 and sum(m['count_face'] for m in data['meshes'])==17662
 saved=dl('skinPaintSave');assert json.loads(saved)['strokes']
 tap('skinPaintClear');assert color()==raw
 page.locator('#skinPaintFile').set_input_files({'name':'repeat.poseskin-paint','mimeType':'application/json','buffer':saved});wait('Editable paint layer restored');assert color()==baked
 # A finger gesture remains navigation only and does not add another paint stroke.
 tap('skinPaintMode');page.touchscreen.tap(x,y);assert page.locator('#skinPaintCount').inner_text().startswith('1 strokes');tap('skinPaintMode')
 tap('skinPaintClear');assert color()==raw
 if preset=='vitruvian':
  old=json.loads(saved);old['source']='head:vitruvian:06d2bf2601b09ec429c6d79db1829f7b136852c7ffe040c8868bebce60961d5c'
  page.locator('#skinPaintFile').set_input_files({'name':'s2-old.poseskin-paint','mimeType':'application/json','buffer':json.dumps(old).encode()});wait('restored on corrected Vitruvian base');assert color()==baked
  tap('skinPaintClear');assert color()==raw
 if preset=='vitruvian':
  old=json.loads(saved);old['source']='head:vitruvian:df9f21e4d0d348ab0d3e1b454ffd859a0e50f7f416624a0018d5ff0537161de0'
  page.locator('#skinPaintFile').set_input_files({'name':'s21-old.poseskin-paint','mimeType':'application/json','buffer':json.dumps(old).encode()});wait('restored on corrected Vitruvian base');assert color()==baked
  tap('skinPaintClear');assert color()==raw
 page.locator('#skinToneStrength').evaluate("(e)=>{e.value='.6';e.dispatchEvent(new Event('input',{bubbles:true}))}")
 tint=color();assert tint!=raw
 tap('relief');assert color()==tint;tap('relief');assert color()==tint
 tap('skinPaintClear');assert color()==raw
 assert not errors,errors
 print('Skin paint browser: real model stroke, undo/redo, eye change, guarded switch, edited NOM pixels, exact original restore PASS')
 b.close()
server.shutdown()
