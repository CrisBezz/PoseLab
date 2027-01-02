"""Actual tablet browser: exact Skin Studio ZIP/PNG material interchange and independent roughness paint."""
import io,json,os,pathlib,struct,threading,zipfile,tempfile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=1,is_mobile=True,has_touch=True,accept_downloads=True)
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base+'/SkinStudio/')
 def wait(t):
  try:page.wait_for_function('(s)=>document.querySelector("#status").textContent.includes(s)',arg=t,timeout=90000)
  except Exception:
   if not page.is_closed():
    try:print('Wait failure',t,page.locator('#status').inner_text(timeout=1000),errors,flush=True)
    except:pass
   raise
 def tap(id):page.locator('#'+id).tap()
 def dl(id):
  with page.expect_download(timeout=90000) as out:tap(id)
  value=out.value.path().read_bytes();out.value.delete();return value
 def files(z):
  with zipfile.ZipFile(io.BytesIO(z)) as a:return {n:a.read(n) for n in a.namelist()}
 def mapbytes(z):return {k:v for k,v in files(z).items() if k.endswith('.png')}
 temp=tempfile.TemporaryDirectory()
 def choose(id,name,bytes,mime='image/png'):
  path=pathlib.Path(temp.name)/name;path.write_bytes(bytes);page.locator('#'+id).set_input_files(str(path))
 def setvalue(id,x):page.locator('#'+id).evaluate('(e,x)=>{e.value=x;e.dispatchEvent(new Event("input",{bubbles:true}))}',str(x))
 def stroke():
  cdp=ctx.new_cdp_session(page);rect=page.locator('#canvas canvas').bounding_box();x=rect['x']+rect['width']*.54;y=rect['y']+rect['height']*.48
  cdp.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':x,'y':y,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen','force':.8})
  for i in range(1,7):cdp.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':x+13*i/6,'y':y+8*i/6,'button':'left','buttons':1,'pointerType':'pen','force':.8})
  cdp.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':x+13,'y':y+8,'button':'left','buttons':0,'clickCount':1,'pointerType':'pen'})
  page.wait_for_function("document.querySelector('#skinPaintCount').textContent.startsWith('1 strokes')",timeout=15000)
 def native_roughness(raw,k):
  if k=='nom':
   ja,jl,ba,bl=struct.unpack_from('<4Q',raw,24);j=json.loads(raw[ja:ja+jl]);m=j['images'][2];assert j['materials'][0]['factorRoughness']==.65;return raw[ba+m['offset']:ba+m['offset']+m['length']]
  jl=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+jl]);ba=28+jl;m=next(x for x in j['images'] if x['name']=='roughness');v=j['bufferViews'][m['bufferView']];assert j['materials'][0]['pbrMetallicRoughness']['roughnessFactor']==.65;return raw[ba+v['byteOffset']:ba+v['byteOffset']+v['byteLength']]
 wait('Skin ready');tap('headView');wait('Skin ready');tap('face')
 hd=os.environ.get('SKIN_PAINT_HD')
 if hd:page.locator('[data-skin=vitruvian]').tap();wait('Material updated')
 raw=mapbytes(dl('exportZIP'));normal=raw['skin-normal.1001.png'];base_col=raw['skin-color.1001.png'];base_rough=raw['skin-roughness.1001.png'];n=4096 if hd else 2048
 # Paint colour first, then independent roughness.
 tap('skinPaintMode');stroke();tap('skinPaintMode');color=mapbytes(dl('exportZIP'))['skin-color.1001.png'];assert color!=base_col
 page.locator('#skinPaintChannel').select_option('roughness');setvalue('skinRoughValue',.02);page.locator('#lighting').select_option('grazing');page.wait_for_timeout(150);litBefore=page.locator('#canvas').screenshot();setvalue('skinPaintFlow',1);tap('skinPaintMode');stroke();tap('skinPaintMode');page.wait_for_timeout(200);litAfter=page.locator('#canvas').screenshot();assert ImageChops.difference(Image.open(io.BytesIO(litBefore)).convert('RGB'),Image.open(io.BytesIO(litAfter)).convert('RGB')).getbbox() is not None
 setvalue('roughness',.65);setvalue('normal',1.25)
 archive=dl('exportEditable');journal=json.loads(files(archive)['SkinPaint.json']);assert set(journal['layers'])=={'color','roughness'};assert mapbytes(archive)==raw
 both=dl('exportZIP');edited=mapbytes(both);rough=edited['skin-roughness.1001.png'];assert rough!=base_rough and edited['skin-color.1001.png']==color and edited['skin-normal.1001.png']==normal
 im=Image.open(io.BytesIO(rough)).convert('RGB');assert im.size==(n,n);r,g,bb=im.split();assert ImageChops.difference(r,g).getbbox() is None and ImageChops.difference(g,bb).getbbox() is None
 original=Image.open(io.BytesIO(base_rough)).convert('RGB');difference=ImageChops.difference(original,im);assert difference.getbbox()
 print('Baked grayscale independent roughness',n,'px',difference.getbbox(),flush=True)
 assert native_roughness(dl('exportNom'),'nom')==rough;assert native_roughness(dl('exportGLB'),'glb')==rough
 layer=dl('skinPaintSave');assert ':roughness:' in json.loads(layer)['source']
 tap('skinPaintUndo');assert mapbytes(dl('exportZIP'))['skin-roughness.1001.png']==base_rough
 tap('skinPaintRedo');assert mapbytes(dl('exportZIP'))['skin-roughness.1001.png']==rough
 tap('skinPaintClear');assert mapbytes(dl('exportZIP'))['skin-roughness.1001.png']==base_rough
 choose('skinPaintFile','roughness.poseskin-paint',layer,'application/json');wait('Editable paint layer restored');assert mapbytes(dl('exportZIP'))['skin-roughness.1001.png']==rough
 tap('skinPaintClear');page.locator('#skinPaintChannel').select_option('color');tap('skinPaintClear');assert mapbytes(dl('exportZIP'))==raw
 # Reopen same variant, retain exact edited map bytes and factors and height.
 page.locator('#customMaterial summary').tap()
 choose('materialZIP','editable.zip',archive,'application/zip');wait('Validated material ready');tap('previewApply');wait('Custom GNM skin applied');assert mapbytes(dl('exportZIP'))==edited
 page.locator('#skinPaintChannel').select_option('roughness');tap('skinPaintUndo');assert mapbytes(dl('exportZIP'))['skin-roughness.1001.png']==base_rough;tap('skinPaintRedo');assert mapbytes(dl('exportZIP'))==edited
 tap('skinPaintClear');page.locator('#skinPaintChannel').select_option('color');tap('skinPaintClear');tap('resetCustom');wait('Material updated')
 choose('materialZIP','material.zip',both,'application/zip');wait('Validated material ready');tap('previewCancel');assert mapbytes(dl('exportZIP'))==raw
 choose('materialZIP','material.zip',both,'application/zip');wait('Validated material ready');tap('previewApply');wait('Custom GNM skin applied')
 reopened=dl('exportZIP');assert mapbytes(reopened)==edited
 manifest=json.loads(files(reopened)['SkinStudio.json']);assert manifest['factors']['normal']==1.25 and manifest['factors']['roughness']==.65 and manifest['preset']=='custom'
 assert native_roughness(dl('exportNom'),'nom')==rough;assert native_roughness(dl('exportGLB'),'glb')==rough
 # Wrong original layer must not apply to custom source.
 page.locator('#skinPaintChannel').select_option('roughness');choose('skinPaintFile','old.poseskin-paint',layer,'application/json');wait('does not match this skin atlas')
 page.locator('#skinPaintChannel').select_option('color');tap('resetCustom');wait('Material updated');assert mapbytes(dl('exportZIP'))==raw
 # Individual PNGs need explicit UV confirmation. Correct image set exact.
 choose('importColor','color.png',edited['skin-color.1001.png']);choose('importNormal','normal.png',edited['skin-normal.1001.png']);choose('importRoughness','rough.png',rough)
 if hd:choose('importHeight','height.png',edited['skin-height.1001.png'])
 tap('reviewMaps');wait('Confirm the maps')
 page.locator('#confirmUV').check();tap('reviewMaps');wait('Validated material ready');tap('previewApply');wait('Custom GNM skin applied');assert mapbytes(dl('exportZIP'))==edited
 tap('resetCustom');wait('Material updated')
 # Correct model-specific manifest: wrong GNM atlas refusal.
 tap('bodyView');wait('Skin ready');choose('materialZIP','wrong-head.zip',both,'application/zip');wait('another GNM atlas')
 assert not errors,errors
 print('Skin custom material and two paint layers: real Pencil, independent exact baked maps, NOM/GLB, undo/redo, layer reopen, ZIP reopen + cancel, PNG set and wrong UV guard PASS',flush=True)
 b.close()
server.shutdown()
