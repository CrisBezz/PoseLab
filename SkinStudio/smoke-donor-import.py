import pathlib,os,threading,io,zipfile,struct,json,gzip,tempfile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from PIL import Image
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
tmp=tempfile.TemporaryDirectory();work=pathlib.Path(tmp.name)
raw=gzip.open(root/'SkinStudio/assets/head.bin.gz','rb').read();_,v,q,u=struct.unpack_from('<4I',raw);off=16
p=struct.unpack_from('<%df'%(v*3),raw,off);off+=v*12
f=struct.unpack_from('<%dH'%(q*4),raw,off);off+=q*8
uv=struct.unpack_from('<%df'%(u*2),raw,off);off+=u*8
uf=struct.unpack_from('<%dI'%(q*4),raw,off);off+=q*16
group=raw[off:]
obj=work/'gnm-donor-test.obj'
with obj.open('w') as o:
 o.write('o GNM_alternate_UV_test_head\n')
 for i in range(0,len(p),3):o.write('v %.9g %.9g %.9g\n'%tuple(p[i:i+3]))
 for i in range(0,len(uv),2):o.write('vt %.9g %.9g\n'%(1-uv[i],uv[i+1]))
 for i in range(q):
  if group[i]==0:o.write('f '+' '.join(f'{f[i*4+k]+1}/{uf[i*4+k]+1}' for k in range(4))+'\n')
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base+'/SkinStudio/')
 def wait(s):page.wait_for_function('(s)=>document.querySelector("#status").textContent.includes(s)',arg=s,timeout=90000)
 def epic(s):page.wait_for_function('(s)=>document.querySelector("#epicStatus").textContent.includes(s)',arg=s,timeout=120000)
 def tap(id):page.locator('#'+id).tap()
 def dl(id):
  with page.expect_download(timeout=90000) as out:tap(id)
  return out.value.path().read_bytes()
 def native(data):
  ja,jl,ba,bl=struct.unpack_from('<4Q',data,24);j=json.loads(data[ja:ja+jl]);imgs=[data[ba+m['offset']:ba+m['offset']+m['length']] for m in j['images']]
  return [{k:data[ba+m[k]['offset']:ba+m[k]['offset']+m[k]['length']] for k in ['vertices','faces','uvs','faces_uv']} for m in j['meshes']],imgs
 wait('Skin ready');tap('headView');wait('Skin ready');g0,im0=native(dl('exportNom'));tap('epicOpen');assert page.locator('#epicFile').get_attribute('accept') is None;assert page.locator('#epicCalibrationFile').get_attribute('accept') is None;page.locator('#epicFile').set_input_files(os.environ.get('DONOR_TEST_FBX') or str(obj));epic('Select matching')
 print('source meshes',page.locator('#epicMesh').inner_text(), 'errors',errors,flush=True)
 def pair(x,y):
  for id in ['epicSource','epicTarget']:
   r=page.locator('#'+id).bounding_box();page.touchscreen.tap(r['x']+r['width']*x/512,r['y']+r['height']*y/512)
 for x,y in [(256,235),(210,200),(300,200),(215,270),(300,270),(256,320),(180,175),(330,175),(256,75)]:pair(x,y)
 page.locator('[data-donor-view="90"]').tap()
 for x,y in [(256,130),(220,95),(275,280),(220,330),(330,215)]:pair(x,y)
 print('count',page.locator('#epicCount').inner_text(),flush=True)
 tap('epicFit');epic('Registered surface');
 calibration=dl('epicSaveCalibration');(work/'calibration.json').write_bytes(calibration)
 tap('epicClose');tap('epicOpen');page.locator('#epicFile').set_input_files(os.environ.get('DONOR_TEST_FBX') or str(obj));epic('Select matching');page.locator('#epicCalibrationFile').set_input_files(str(work/'calibration.json'));epic('Exact donor calibration restored');
 Image.open(root/'SkinStudio/assets/deep-head-color.png').transpose(Image.Transpose.FLIP_LEFT_RIGHT).save(str(work/'gnm-donor-color.png'))
 Image.new('RGB',(2048,2048),(204,128,230)).save(work/'donor-normal.png')
 page.locator('#epicNormal').set_input_files(str(work/'donor-normal.png'));page.locator('#epicNormalConvention').select_option('gl');page.locator('#epicColor').set_input_files(str(work/'gnm-donor-color.png'));page.locator('#epicConfirm').check();tap('epicBake')
 wait('Validated material ready');print(page.locator('#materialReviewInfo').inner_text(),flush=True);tap('previewOnModel');wait('Private material preview');tap('previewApply');wait('Custom GNM skin applied')
 g1,im1=native(dl('exportNom'));assert g0==g1 and im0[0]!=im1[0]
 body=dl('exportZIP')
 with zipfile.ZipFile(io.BytesIO(body)) as z:
  m=json.loads(z.read('SkinStudio.json'));print(m['transfer'],flush=True);assert m['transfer']['mappedTexels']/m['transfer']['coverageTexels']>.95;assert z.read('skin-color.1001.png')==im1[0]
  assert m['transfer']['landmarks']==14 and m['transfer']['normal']=='transported'
  assert z.read('skin-normal.1001.png')!=im0[1]
 assert not errors,errors
 page.screenshot(path='/tmp/s5-donor-result.png')
 b.close()
