from workflow_nav import go_tab
from playwright.sync_api import sync_playwright
import os, json, pathlib, struct, io, zipfile
from PIL import Image
assets=pathlib.Path(os.environ.get('GNM_HEAD_ASSETS','/tmp/headAssets'))
runtime=pathlib.Path(os.environ.get('GNM_LITERT_RUNTIME','/tmp/headRuntime/node_modules/@litertjs/core/wasm'))
def native(raw,unified=False):
 assert raw.startswith(b'Nomad Sculpt')
 size,jat,jlen,bat,bsize=struct.unpack_from('<5Q',raw,16)
 m=json.loads(raw[jat:jat+jlen])['meshes'][0]
 v,f,u=(37105,37000,38655) if unified else (17821,17662,17662*4)
 assert size==len(raw) and (m['count_vertex'],m['count_face'],m['count_uv'])==(v,f,u)
 assert m['vertices']['length']==v*3*4 and m['faces']['length']==f*4*4
 def field(desc):return raw[bat+desc['offset']:bat+desc['offset']+desc['length']]
 return m,field
def floats(raw):return struct.unpack('<%df'%(len(raw)//4),raw)
with sync_playwright() as p:
 proxy={'server':os.environ['HTTPS_PROXY'],'bypass':'127.0.0.1,localhost'} if os.environ.get('GNM_HEAD_PROXY')=='1' and os.environ.get('HTTPS_PROXY') else None
 b=p.chromium.launch(proxy=proxy,executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(ignore_https_errors=bool(proxy),viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True);page=ctx.new_page()
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:print(m.type,m.text[:160],flush=True) if m.type in ('warning','error') else None)
 if os.environ.get('GNM_HEAD_LOCAL')=='1':
  def route(r):
   name=r.request.url.split('/')[-1].split('?')[0];file=assets/name
   if not file.exists():file=runtime/name
   if file.exists():r.fulfill(path=file,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/javascript' if name.endswith('.js') else 'application/wasm' if name.endswith('.wasm') else 'application/octet-stream'})
   else:r.continue_()
  page.route('https://huggingface.co/**',route);page.route('https://cdn.jsdelivr.net/**',route);page.route('https://raw.githubusercontent.com/google/GNM/**',route)
 page.goto(os.environ.get('GNM_HEAD_TEST_URL','http://127.0.0.1:8765/HeadStudio/'))
 page.get_by_role('button',name='Load Head Studio').click()
 assert page.locator('#headLoading').is_visible()
 page.wait_for_function("document.body.dataset.ready==='true'||document.querySelector('#status').textContent.startsWith('Could not load')",timeout=180000)
 assert page.locator('body').get_attribute('data-ready')=='true',page.locator('#status').text_content()
 assert not page.locator('#headLoading').is_visible()
 print('Head prepared with visible staged loading',flush=True)
 def choose(id,files,accept):
  inp=page.locator('#'+id)
  assert inp.get_attribute('accept')==accept
  with page.expect_file_chooser() as chooser:inp.tap(position={'x':24,'y':22})
  chooser.value.set_files(files)
 def wait_ready(count):page.wait_for_function("(n)=>document.querySelector('#status').textContent.includes(n+' photo(s) ready')",arg=count,timeout=90000)
 def fit():
  page.locator('#fit').click()
  page.wait_for_function("!document.querySelector('#result').hidden||(!document.querySelector('#fit').disabled && !document.querySelector('#status').textContent.includes('Fitting'))",timeout=180000)
  assert page.locator('#result').is_visible(),page.locator('#status').text_content()
 def download(id):
  with page.expect_download() as out:page.locator('#'+id).click()
  return out.value.path().read_bytes()
 # The built-in demo must not get mixed with own-character photos.
 page.locator('#sample').click();wait_ready(1)
 # Click the actual visible file controls, not a test-only input assignment.
 choose('photos',[str(assets/f'image_{i:02d}.jpg') for i in [1,2,3]],'image/*');wait_ready(3);assert 'Google sample replaced' in page.locator('#status').inner_text()
 choose('photoFiles',{'name':'own-image.jpg','mimeType':'application/octet-stream','buffer':(assets/'image_04.jpg').read_bytes()},None);wait_ready(4)
 assert page.locator('#photoList button').count()==4
 fit();print(page.locator('#quality').text_content(),flush=True)
 page.locator('#threeQuarter').click()
 if os.environ.get('POSEL_REAL_HEAD_PACK'):
  with page.expect_download() as out:page.locator('#sendBody').click()
  pack=out.value.path().read_bytes();assert json.loads(pack)['format']=='PoseLab fitted head mesh';pathlib.Path(os.environ['POSEL_REAL_HEAD_PACK']).write_bytes(pack)
  # Actual browser local handoff across two same-origin tabs; body is already posed.
  body=page.context.new_page();body.goto('http://127.0.0.1:8765/Studio/');body.wait_for_selector('body[data-ready=true]',timeout=90000)
  body.get_by_role('button',name='Wave',exact=True).click()
  page.locator('#localBody').click();page.wait_for_function("document.querySelector('#status').textContent.includes('Head ready on this device')")
  go_tab(body,'attach');body.get_by_role('button',name='Use latest Head Studio result').click();body.get_by_label('Head scale').wait_for(timeout=30000)
  body.locator('#export').click();body.locator('#assemblyMode').select_option('unified')
  with body.expect_download() as out:body.locator('#nom').click()
  m,_=native(out.value.path().read_bytes(),unified=True);assert m['count_vertex']==37105 and m['count_face']==37000 and [l['name'] for l in m['layers']]==['BODY POSE','EXPRESSION']
  body.locator('#closeExport').click();body.get_by_role('button',name='Remove attached head').click()
  page.locator('#clearHandoff').click();page.wait_for_function("document.querySelector('#status').textContent.includes('handoff cleared')")
  body.get_by_role('button',name='Use latest Head Studio result').click();body.wait_for_function("document.body.textContent.includes('No local Head Studio result yet')");body.close()
  print('Actual Head → already posed Body local handoff, unified NOM and clear handoff passed',flush=True)
 page.locator('#strength').fill('0');neutral_obj=download('saveOBJ').decode()
 page.locator('#strength').fill('1');obj=download('saveOBJ').decode()
 assert obj.count('\nv ')==17821 and obj.count('\nf ')==17662 and obj!=neutral_obj
 # Exact current evaluated head geometry passed locally to Skin Studio.
 page.locator('#sendSkinHead').tap();page.wait_for_function("document.querySelector('#skinHeadStatus').textContent.includes('Head ready')")
 skin_receiver=ctx.new_page();skin_receiver.goto('http://127.0.0.1:8765/docs/')
 snapshot=skin_receiver.evaluate("async()=>{let m=await import('/Studio/artist-workspace-handoff.js?v=P64.0');let r=await m.readArtistSnapshot('skin-head');return {kind:r.kind,positions:Array.from(r.positions)}}")
 vv=[float(x) for l in obj.splitlines() if l.startswith('v ') for x in l.split()[1:]]
 assert snapshot['kind']=='gnm-head-v4' and len(vv)==17821*3 and max(abs(a-b) for a,b in zip(vv,snapshot['positions']))<2e-7
 skin_receiver.goto('http://127.0.0.1:8765/SkinStudio/')
 skin_receiver.wait_for_function("document.querySelector('#status').textContent.includes('Skin ready')",timeout=90000)
 skin_receiver.locator('#headView').tap();skin_receiver.wait_for_function("document.querySelector('#badge').textContent.includes('17,821') && document.querySelector('#status').textContent.includes('Skin ready')",timeout=90000)
 skin_receiver.locator('#latest').tap();skin_receiver.wait_for_function("document.querySelector('#status').textContent.includes('Loaded your explicit latest head snapshot')")
 assert 'Fitted GNM Head' in skin_receiver.locator('#source').inner_text()
 page.locator('#clearSkinHead').tap();page.wait_for_function("document.querySelector('#skinHeadStatus').textContent.includes('snapshot cleared')")
 assert skin_receiver.evaluate("async()=>{let m=await import('/Studio/artist-workspace-handoff.js?v=P64.0');try{await m.readArtistSnapshot('skin-head');return false}catch{return true}}")
 skin_receiver.close()
 print('Head Studio → Skin Studio snapshot exact preview geometry, isolated local clear passed.',flush=True)
 page.locator('#expressionRef').select_option('1')
 page.locator('#expressionLayer').uncheck()
 base=download('saveNOM');bm,bfield=native(base);assert not bm['layers']
 page.locator('#expressionLayer').check()
 raw=download('saveNOM');m,field=native(raw)
 with zipfile.ZipFile(io.BytesIO(download('saveBlenderHead'))) as archive:
  bm,_=native(archive.read('character.nom'));assert [x['name'] for x in bm['layers']]==['HEAD FIT','EXPRESSION']
  assert json.loads(archive.read('PoseLabBlender.json'))['format']=='PoseLab Blender Package'

 assert len(m['layers'])==1
 layer=m['layers'][0];assert layer['name']=='EXPRESSION' and layer['factor']==1 and layer['factor_offset']==1 and layer['visible']
 v=floats(field(m['vertices']));offset=floats(field(layer['offsets']));base_v=floats(bfield(bm['vertices']))
 assert max(abs(x-y-z) for x,y,z in zip(v,offset,base_v))<2e-7
 assert max(abs(d) for d in offset)>1e-4
 for k in ['faces','faces_uv','uvs']:assert field(m[k])==bfield(bm[k])
 # Verify full layer matches the actual preview at 100%, not a different head.
 page.locator('#expression').check();page.locator('#expressionStrength').fill('1')
 page.locator('#expressionLayer').uncheck()
 tm,tf=native(download('saveNOM'));assert tf(tm['vertices'])==field(m['vertices'])
 page.locator('#expressionStrength').fill('0.45')
 page.locator('#expressionLayer').check()
 saved=download('saveHead');payload=json.loads(saved)
 assert len(payload['id'])==100 and len(payload['expressions'])==4 and payload['expressionIndex']==1 and payload['expressionStrength']==.45
 page.get_by_label('Open fitted head parameters').set_input_files({'name':'head.posehead','mimeType':'application/octet-stream','buffer':saved})
 page.wait_for_function("document.querySelector('#status').textContent.includes('Fitted head restored')")
 assert page.locator('#expressionRef').input_value()=='1' and page.locator('#expressionStrength').input_value()=='0.45'
 assert download('saveNOM')==raw
 # P38 manual control overlays the current photo preview, but never replaces its fitted coefficients.
 page.get_by_role('button',name='Face drag · OFF').click()
 page.locator('.face-zone-panel details summary').click()
 page.get_by_label('Left eyelid · close',exact=True).fill('90')
 manual=json.loads(download('saveHead'));assert manual['expressions']==payload['expressions'] and manual['id']==payload['id'] and manual['manualExpression']
 assert download('saveNOM')!=raw
 page.locator('#manualReset').click()
 assert download('saveNOM')==raw
 page.get_by_role('button',name='Face drag · ON').click()
 print('P38 manual facial edit on fitted head preserves and restores exact original photo expression',flush=True)
 # Invalid replacement retains fitted head and provides actionable error.
 choose('photoFiles',{'name':'wrong.jpg','mimeType':'application/octet-stream','buffer':b'not a raster'},None)
 page.wait_for_function("document.querySelector('#status').textContent.includes('Previous fitted head retained')")
 assert page.locator('#result').is_visible()
 page.set_viewport_size({'width':834,'height':1194})
 choose('photos',str(assets/'image_01.jpg'),'image/*');wait_ready(1);fit()
 print('Single photo:',page.locator('#quality').text_content(),flush=True)
 # Large source crop: cancel is non-destructive even after a real fit.
 previous=download('saveNOM');page.get_by_role('button',name='Align crop larger').click()
 editor=page.locator('.head-crop-dialog');editor.wait_for();c=editor.get_by_label('Drag the head crop square')
 r=c.bounding_box();cdp=page.context.new_cdp_session(page)
 def drag(x,y,u,v):
  def touch(ty,pts):cdp.send('Input.dispatchTouchEvent',{'type':ty,'touchPoints':[{'x':a,'y':b,'id':0} for a,b in pts]})
  touch('touchStart',[(x,y)]);touch('touchMove',[(u,v)]);touch('touchEnd',[])
 drag(r['x']+r['width']*.5,r['y']+r['height']*.5,r['x']+r['width']*.56,r['y']+r['height']*.55)
 editor.get_by_role('button',name='Cancel',exact=True).click();assert download('saveNOM')==previous
 page.get_by_role('button',name='Align crop larger').click()
 editor=page.locator('.head-crop-dialog');editor.get_by_label('Large head crop size').fill('0.75');editor.get_by_role('button',name='Use crop').click()
 assert page.locator('#cropSize').input_value()=='0.75' and not page.locator('#result').is_visible()
 # Crop a single multi-view sheet using actual mobile pointer events. These
 # are genuine official same-person source images, not fake landmark output.
 page.get_by_role('button',name='Clear photos').click();page.set_viewport_size({'width':1194,'height':834})
 im=[Image.open(assets/f'image_{i:02d}.jpg').convert('RGB') for i in (1,2)]
 side=max(max(x.size) for x in im);sheet=Image.new('RGB',(side*2,side),(90,90,90))
 for i,x in enumerate(im):sheet.paste(x,(i*side+(side-x.width)//2,(side-x.height)//2))
 data=io.BytesIO();sheet.save(data,format='PNG')
 # Chromium's mobile emulation can intermittently suppress a synthesized
 # touch chooser after a viewport resize; the same native file input is
 # exercised with an actual click (not set_input_files). The other native
 # Photo/File choosers and the crop canvas still use real emulated touch.
 inp=page.locator('#headSheetFiles');assert inp.get_attribute('accept') is None
 inp.scroll_into_view_if_needed();assert inp.is_visible() and inp.is_enabled()
 with page.expect_file_chooser() as chooser:inp.click(position={'x':24,'y':22})
 chooser.value.set_files({'name':'head-sheet.png','mimeType':'application/octet-stream','buffer':data.getvalue()})
 editor=page.locator('.turnaround-sheet-dialog');editor.wait_for();c=editor.get_by_label('Draw a reference crop on the turnaround sheet');r=c.bounding_box()
 for i in (0,1):
  drag(r['x']+r['width']*(i*.5+.004),r['y']+r['height']*.004,r['x']+r['width']*(i*.5+.496),r['y']+r['height']*.996)
  editor.get_by_role('button',name='Assign crop').click()
 editor.get_by_role('button',name='Use selected references').click();wait_ready(2)
 assert page.locator('#photoList button').count()==2
 fit();print('Two head sheet crops:',page.locator('#quality').text_content(),flush=True)
 assert len(json.loads(download('saveHead'))['expressions'])==2
 # Review every actual fit view, retaining reference crops and existing native fit.
 fitted_before=download('saveNOM')
 page.get_by_role('button',name='Review fitted landmarks').click()
 review=page.locator('.head-review-dialog');review.wait_for()
 for i in (0,1):
  review.get_by_label('Head review photo').select_option(str(i))
  assert 'RMS' in review.locator('p').last.inner_text() and 'confident' in review.locator('p').last.inner_text()
  assert review.get_by_label('Fitted face landmarks and residuals').evaluate("c=>{const d=c.getContext('2d').getImageData(0,0,448,448).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]===255&&d[i+1]===190&&d[i+2]===99)n++;return n}")>0
 review.get_by_role('button',name='Back to head').click()
 assert download('saveNOM')==fitted_before
 pack=download('saveHeadRefs');payload=json.loads(pack);assert payload['format']=='PoseLab head references' and len(payload['views'])==2 and all(v['w']>0 and v['png'] for v in payload['views'])
 page.get_by_label('Open head reference set').set_input_files({'name':'bad.poseheadrefs','mimeType':'application/json','buffer':b'{"format":"wrong"}'})
 page.wait_for_function("document.querySelector('#status').textContent.includes('previous references and fitted head retained')")
 assert download('saveNOM')==fitted_before
 page.get_by_role('button',name='Clear photos').click()
 page.get_by_label('Open head reference set').set_input_files({'name':'head.poseheadrefs','mimeType':'application/octet-stream','buffer':pack})
 wait_ready(2)
 restored=json.loads(download('saveHeadRefs'));assert restored==payload
 assert not page.locator('#result').is_visible()
 fit();assert len(json.loads(download('saveHead'))['expressions'])==2
 assert download('saveNOM')==fitted_before
 print('P22 private PNG reference pack exact reopen, invalid atomic, per-view landmark review, identical refitted native NOM PASS',flush=True)

 page.get_by_role('button',name='Remove this photo').click();wait_ready(1)
 assert not page.locator('#result').is_visible() and page.locator('#photoList button').count()==1
 fit()
 assert len(json.loads(download('saveHead'))['expressions'])==1
 print('P21 sheet, large crop touch cancel/apply and selected-view removal PASS',flush=True)

 assert not errors,errors
 print('P12.1 actual native Photos + Files, generic MIME, staged loading, genuine NOM EXPRESSION layer 0/100, exact UV/quads, save/reopen/non-destructive error PASS',flush=True)
 b.close()
