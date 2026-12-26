from playwright.sync_api import sync_playwright
import os, json, pathlib, struct
from urllib.request import urlopen
assets=pathlib.Path(os.environ.get('GNM_HEAD_ASSETS','/tmp/headAssets'))
runtime=pathlib.Path(os.environ.get('GNM_LITERT_RUNTIME','/tmp/headRuntime/node_modules/@litertjs/core/wasm'))
with sync_playwright() as p:
 proxy={'server':os.environ['HTTPS_PROXY'],'bypass':'127.0.0.1,localhost'} if os.environ.get('GNM_HEAD_PROXY')=='1' and os.environ.get('HTTPS_PROXY') else None
 b=p.chromium.launch(proxy=proxy,executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(ignore_https_errors=bool(proxy),viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:print(m.type,m.text[:160],flush=True) if m.type in ('warning','error') else None)
 if os.environ.get('GNM_HEAD_LOCAL')=='1':
  def route(r):
   name=r.request.url.split('/')[-1].split('?')[0];file=assets/name
   if not file.exists():file=runtime/name
   if file.exists():r.fulfill(path=file,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/javascript' if name.endswith('.js') else 'application/wasm' if name.endswith('.wasm') else 'application/octet-stream'})
   else:r.continue_()
  page.route('https://huggingface.co/**',route);page.route('https://cdn.jsdelivr.net/**',route)
 page.goto(os.environ.get('GNM_HEAD_TEST_URL','http://127.0.0.1:8765/HeadStudio/'))
 page.get_by_role('button',name='Load Head Studio').click()
 page.wait_for_function("document.body.dataset.ready==='true'||document.querySelector('#status').textContent.startsWith('Could not load')",timeout=180000)
 assert page.locator('body').get_attribute('data-ready')=='true',page.locator('#status').text_content()
 print('Head prepared',flush=True)
 page.get_by_label('Choose head photos').set_input_files([str(assets/f'image_{i:02d}.jpg') for i in [1,2,3,4]])
 page.wait_for_function("document.querySelector('#status').textContent.includes('4 photo(s) ready')",timeout=90000)
 page.locator('#fit').click()
 page.wait_for_function("!document.querySelector('#result').hidden||(!document.querySelector('#fit').disabled && !document.querySelector('#status').textContent.includes('Fitting'))",timeout=180000)
 assert page.locator('#result').is_visible(),page.locator('#status').text_content()
 print(page.locator('#quality').text_content(),flush=True)
 page.screenshot(path='/tmp/HeadStudio-fit.png')
 page.locator('#threeQuarter').click()
 page.locator('#strength').fill('0')
 with page.expect_download() as out:page.locator('#saveOBJ').click()
 neutral=out.value.path().read_text()
 page.locator('#strength').fill('1')
 with page.expect_download() as out:page.locator('#saveOBJ').click()
 obj=out.value.path().read_text();assert obj.count('\nv ')==17821 and obj.count('\nf ')==17662 and obj!=neutral
 with page.expect_download() as out:page.locator('#saveNOM').click()
 raw=out.value.path().read_bytes();assert raw.startswith(b'Nomad Sculpt')
 size,jat,jlen,bat,bsize=struct.unpack_from('<5Q',raw,16)
 native=json.loads(raw[jat:jat+jlen])['meshes'][0]
 assert size==len(raw) and native['count_vertex']==17821 and native['count_face']==17662 and native['count_uv']==17662*4
 assert native['vertices']['length']==17821*3*4 and native['faces']['length']==17662*4*4
 with page.expect_download() as out:page.locator('#saveHead').click()
 saved=out.value.path().read_bytes();payload=json.loads(saved);assert len(payload['id'])==100 and len(payload['expressions'])==4 and max(abs(x) for x in payload['id'])>.1
 page.get_by_label('Open fitted head parameters').set_input_files({'name':'head.posehead','mimeType':'application/octet-stream','buffer':saved})
 page.wait_for_function("document.querySelector('#status').textContent.includes('Fitted head restored')")
 with page.expect_download() as out:page.locator('#saveNOM').click()
 assert out.value.path().read_bytes()==raw
 page.set_viewport_size({'width':834,'height':1194});assert page.locator('#saveNOM').is_visible() or page.locator('#saveNOM').count()==1
 assert not errors,errors
 page.get_by_label('Choose head photos').set_input_files(str(assets/'image_01.jpg'))
 page.wait_for_function("document.querySelector('#status').textContent.includes('1 photo(s) ready')",timeout=90000)
 page.locator('#fit').click()
 page.wait_for_function("!document.querySelector('#result').hidden||(!document.querySelector('#fit').disabled && !document.querySelector('#status').textContent.includes('Fitting'))",timeout=180000)
 assert page.locator('#result').is_visible(),page.locator('#status').text_content()
 print('Single photo:',page.locator('#quality').text_content(),flush=True)
 print('Head Studio actual four-photo GLR+fit, real 17,821 vertex mesh, NOM/OBJ and exact parameter restore PASS',flush=True)
 b.close()
