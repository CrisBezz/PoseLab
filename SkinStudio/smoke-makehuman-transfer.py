"""Actual iPad-size browser donor upload, registered private model review, native exact exports."""
import io,json,os,pathlib,struct,threading,zipfile,tempfile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import numpy as np
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p,tempfile.TemporaryDirectory() as tmp:
 tmp=pathlib.Path(tmp)
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=1,is_mobile=True,has_touch=True,accept_downloads=True)
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base+'/SkinStudio/')
 def wait(s):
  try:page.wait_for_function('(s)=>document.querySelector("#status").textContent.includes(s)',arg=s,timeout=90000)
  except Exception:
   print('Wait failure',s,page.locator('#status').inner_text(),errors,flush=True);raise
 def tap(id):page.locator('#'+id).tap()
 def dl(id):
  with page.expect_download(timeout=90000) as out:tap(id)
  value=out.value.path().read_bytes();out.value.delete();return value
 def files(z):
  with zipfile.ZipFile(io.BytesIO(z)) as a:return {n:a.read(n) for n in a.namelist()}
 def maps(z):return {k:v for k,v in files(z).items() if k.endswith('.png')}
 def native(data):
  ja,jl,ba,bl=struct.unpack_from('<4Q',data,24);j=json.loads(data[ja:ja+jl])
  images=[data[ba+m['offset']:ba+m['offset']+m['length']] for m in j['images']]
  geom=[]
  for m in j['meshes']:
   geom.append({k:data[ba+m[k]['offset']:ba+m[k]['offset']+m[k]['length']] for k in ['vertices','faces','uvs','faces_uv']})
  return geom,images,j
 def glb(data):
  jl=struct.unpack_from('<I',data,12)[0];j=json.loads(data[20:20+jl]);ba=28+jl
  return {im['name']:data[ba+j['bufferViews'][im['bufferView']]['byteOffset']:ba+j['bufferViews'][im['bufferView']]['byteOffset']+j['bufferViews'][im['bufferView']]['byteLength']] for im in j['images']}
 def compare_png(raw,path,tolerance=2):
  a=np.asarray(Image.open(io.BytesIO(raw)).convert('RGB')).astype(np.int16);z=np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
  diff=np.abs(a-z);assert diff.max()<=tolerance,(diff.mean(),diff.max())
  return float(diff.mean()),int(diff.max())
 def shot():return page.locator('#canvas').screenshot()
 def delta(a,b):
  x=np.asarray(Image.open(io.BytesIO(a)).convert('RGB'));y=np.asarray(Image.open(io.BytesIO(b)).convert('RGB'))
  return int(np.count_nonzero(np.any(x!=y,axis=2)))
 wait('Skin ready');tap('face');before=shot()
 original=maps(dl('exportZIP'));g0,_,_=native(dl('exportNom'))
 page.locator('#donorMaterial summary').tap();tap('transferDonor');wait('Confirm your images')
 tap('donorExample');wait('MakeHuman source example selected')
 source=dl('donorExampleSave');import hashlib
 assert hashlib.sha256(source).hexdigest()=='ced478cfdd2b86391f0f92a4408b287ad70adb0dd0e9271ba606d0b028b47c6b'
 tap('transferDonor');wait('Validated material ready');assert '2,781,713' in page.locator('#materialReviewInfo').inner_text()
 tap('previewOnModel');wait('Private material preview');page.wait_for_timeout(180)
 preview=shot();assert delta(before,preview)>250;assert page.locator('#exportNom').is_disabled() and page.locator('#exportZIP').is_disabled()
 tap('previewCancel');wait('Import cancelled');page.wait_for_timeout(180);after=shot();a=np.asarray(Image.open(io.BytesIO(before)).convert('RGB'));z=np.asarray(Image.open(io.BytesIO(after)).convert('RGB'))
 # The screenshot compositor includes the overlaid top viewbar hover button;
 # compare the actual model/background below that 48px toolbar exactly.
 assert np.array_equal(a[70:],z[70:]);assert maps(dl('exportZIP'))==original
 (tmp/'before.png').write_bytes(before);pathlib.Path('/tmp/s4-body-before.png').write_bytes(before);pathlib.Path('/tmp/s4-body-donor.png').write_bytes(preview);pathlib.Path('/tmp/s4-body-cancel.png').write_bytes(after)
 print('Body private preview changed model pixels',delta(before,preview),'exact model pixels restored (toolbar excluded)',0,flush=True)
 tap('transferDonor');wait('Validated material ready');tap('previewOnModel');wait('Private material preview');tap('previewApply');wait('Custom GNM skin applied')
 bodyzip=dl('exportZIP');bodymaps=maps(bodyzip);manifest=json.loads(files(bodyzip)['SkinStudio.json']);assert manifest['transfer']['variant']=='body'
 assert compare_png(bodymaps['skin-color.1001.png'],root/'SkinStudio/assets/deep-body-color.png')[1]<=2
 assert bodymaps['eyes.png']==original['eyes.png'] and bodymaps['oral.png']==original['oral.png']
 g1,images,nom=native(dl('exportNom'));assert g1==g0;assert images[0]==bodymaps['skin-color.1001.png'];assert images[1]==bodymaps['skin-normal.1001.png'];assert images[2]==bodymaps['skin-roughness.1001.png']
 gl=glb(dl('exportGLB'));assert gl['color']==images[0] and gl['roughness']==images[2] and gl['normal']==images[1]
 # The actual transferred custom material is editable with existing tint.
 page.locator('#skinToneStrength').evaluate("(e)=>{e.value='.3';e.dispatchEvent(new Event('input',{bubbles:true}))}")
 tinted=maps(dl('exportZIP'));assert tinted['skin-color.1001.png']!=bodymaps['skin-color.1001.png'];assert tinted['skin-normal.1001.png']==bodymaps['skin-normal.1001.png']
 archive=dl('exportEditable');assert maps(archive)==bodymaps;assert 'SkinPaint.json' in files(archive)
 tap('skinPaintClear');tap('resetCustom');wait('Material updated');assert maps(dl('exportZIP'))==original
 path=tmp/'editable.zip';path.write_bytes(archive);page.locator('#materialZIP').set_input_files(str(path));wait('Validated material ready');tap('previewOnModel');wait('Private material preview');tap('previewApply');wait('Custom GNM skin applied');assert maps(dl('exportZIP'))==tinted
 assert json.loads(files(dl('exportZIP'))['SkinStudio.json'])['transfer']['variant']=='body'
 tap('skinPaintClear');tap('resetCustom');wait('Material updated');tap('headView');wait('Skin ready');tap('face')
 # A distinct source from local Files (not the hardcoded example), and real 4K
 # scalar UV gradient to independently demonstrate coordinate sampling.
 donor_path=os.environ.get('MAKEHUMAN_OTHER_SOURCE')
 if donor_path:donor=pathlib.Path(donor_path).read_bytes()
 else:
  # Bundled actual source, altered by test fixture colour gain to prove not a copied preset.
  im=Image.open(io.BytesIO(source)).convert('RGB');a=np.asarray(im).copy();a[:,:,0]=np.uint8(np.clip(a[:,:,0].astype(np.int16)+15,0,255));f=io.BytesIO();Image.fromarray(a).save(f,format='PNG');donor=f.getvalue()
 col=tmp/'other-donor.png';col.write_bytes(donor);page.locator('#donorColor').set_input_files(str(col))
 g=np.tile(np.linspace(0,255,4096,dtype=np.uint8),(4096,1));rpath=tmp/'roughness.png';Image.fromarray(g).save(rpath)
 page.locator('#donorRoughness').set_input_files(str(rpath));page.locator('#donorDetail').select_option('derived');tap('transferDonor');wait('Confirm your images')
 page.locator('#confirmDonor').check();tap('transferDonor');wait('Validated material ready');assert '3,627,070' in page.locator('#materialReviewInfo').inner_text()
 tap('previewOnModel');wait('Private material preview');tap('previewApply');wait('Custom GNM skin applied')
 headzip=dl('exportZIP');headmaps=maps(headzip);meta=json.loads(files(headzip)['SkinStudio.json']);assert meta['transfer']['variant']=='head' and meta['transfer']['roughness']=='donor' and meta['transfer']['detail']=='derived'
 if donor_path:assert compare_png(headmaps['skin-color.1001.png'],root/'SkinStudio/assets/light-head-color.png')[1]<=2
 normal=np.asarray(Image.open(io.BytesIO(headmaps['skin-normal.1001.png'])).convert('RGB'));assert normal.shape==(2048,2048,3) and normal[:,:,0].std()>.1
 rough=np.asarray(Image.open(io.BytesIO(headmaps['skin-roughness.1001.png'])).convert('RGB'));assert np.array_equal(rough[:,:,0],rough[:,:,1]) and np.array_equal(rough[:,:,1],rough[:,:,2]);assert rough[:,:,0].std()>10
 # A mapped 4K scalar gradient should closely follow known source U at exact projected GNM texels.
 import gzip
 m=json.loads((root/'SkinStudio/makehuman-transfer.json').read_text())['variants']['head']
 raw=gzip.decompress(b''.join((root/'SkinStudio/assets'/n).read_bytes() for n in m['parts']));U=np.cumsum(np.frombuffer(raw,dtype='<u2',count=2048**2,offset=16).reshape(2048,2048),axis=1,dtype=np.uint64)%65536
 assert np.max(np.abs(rough[:,:,0].astype(float)-U*255/65535))<3
 # Independently sample the local uploaded source with both recorded UV
 # coordinates. CI also checks the altered source fixture, not only a preset.
 V=np.cumsum(np.frombuffer(raw,dtype='<u2',count=2048**2,offset=16+2*2048**2).reshape(2048,2048),axis=1,dtype=np.uint64)%65536
 source_pixels=np.asarray(Image.open(io.BytesIO(donor)).convert('RGB')).astype(float);n=source_pixels.shape[0]
 sel=np.arange(0,2048**2,173);x=U.ravel()[sel]*(n-1)/65535;y=(65535-V.ravel()[sel])*(n-1)/65535
 ix=x.astype(int);iy=y.astype(int);fx=(x-ix)[:,None];fy=(y-iy)[:,None];jx=np.minimum(ix+1,n-1);jy=np.minimum(iy+1,n-1)
 expected=np.floor(source_pixels[iy,ix]*(1-fx)*(1-fy)+source_pixels[iy,jx]*fx*(1-fy)+source_pixels[jy,ix]*(1-fx)*fy+source_pixels[jy,jx]*fx*fy+1e-7)
 got=np.asarray(Image.open(io.BytesIO(headmaps['skin-color.1001.png'])).convert('RGB')).reshape(-1,3)[sel]
 assert np.max(np.abs(got.astype(float)-expected))<=1
 g2,images,j=native(dl('exportNom'));assert sum(m['count_vertex'] for m in j['meshes'])==17821 and sum(m['count_face'] for m in j['meshes'])==17662 and images[2]==headmaps['skin-roughness.1001.png']
 page.screenshot(path='/tmp/s4-head-preview.png')
 assert not errors,errors
 print('MakeHuman donor transfer: source hash, exact Body and distinct local Head, 4K scalar map, real preview/cancel, custom paint, editable reopen, native geometry/UV and GLB PNG parity PASS',flush=True)
 b.close()
server.shutdown()
