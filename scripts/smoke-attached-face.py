"""P59 real attached-head viewport, history and independent native layers."""
import json,math,os,pathlib,struct
from playwright.sync_api import sync_playwright
from workflow_nav import go_tab
from browser_save import save_text
pack=pathlib.Path(os.environ.get('POSEL_REAL_HEAD_PACK','/tmp/head-pack.poseheadmesh'))
fixture=json.loads(pathlib.Path(os.environ.get('POSEL_ATTACHED_FACE_FIXTURE','/tmp/p59-face-fixture.json')).read_text())
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
offline=os.environ.get('POSEL_ATTACHED_FACE_OFFLINE')=='1'
if offline:
 from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
 from functools import partial
 import threading
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(pathlib.Path(__file__).resolve().parents[1])))
 threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
def native(raw):
 assert raw.startswith(b'Nomad Sculpt')
 size,ja,jl,ba,bl=struct.unpack_from('<5Q',raw,16);assert size==len(raw)
 p=json.loads(raw[ja:ja+jl])
 def array(d):return raw[ba+d['offset']:ba+d['offset']+d['length']]
 return p,array
def floats(data):return tuple(x[0] for x in struct.iter_unpack('<f',data))
def endpoints(raw):
 p,array=native(raw);m=p['meshes'][0];layers={l['name']:floats(array(l['offsets'])) for l in m['layers']}
 return m,floats(array(m['vertices'])),layers,array(m['faces']),array(m['faces_uv']),array(m['uvs'])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 if offline:
  page.locator('#workspace').click();page.locator('#prepareOffline').click();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
  page.close();server.shutdown();server.server_close();ctx.set_offline(True)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000);assert '/offline/' in page.url
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def open_project(doc):
  page.locator('#projectFile').set_input_files({'name':'AttachedFace.poselab','mimeType':'application/octet-stream','buffer':json.dumps(doc).encode()})
  page.wait_for_function("document.querySelector('#notice').textContent.includes('Assembled head and body restored')",timeout=40000)
 def nom(unified=True,physique=False,layer=True):
  click('export')
  if unified:page.locator('#assemblyMode').select_option('unified')
  if physique:page.locator('#nomPhysique').check()
  if not layer:page.locator('#nomLayer').uncheck()
  assert page.locator('#nom').is_enabled(),page.locator('#nomShareStatus').text_content()
  with page.expect_download() as out:click('nom')
  raw=out.value.path().read_bytes();click('closeExport');return raw
 page.get_by_role('button',name='Wave',exact=True).click();body=save()
 go_tab(page,'attach');page.get_by_label('Open fitted head mesh').set_input_files(str(pack));page.get_by_label('Expression preview').wait_for(timeout=40000)
 original=save(True);assert json.loads(original['body'])==body and 'face' not in original['placement']
 legacy=nom();assert list(endpoints(legacy)[2])==['BODY POSE','EXPRESSION']
 # Open attached expressions through the actual Pose workflow.
 go_tab(page,'detail');page.get_by_role('button',name='Face drag · OFF').click()
 page.locator('.face-zone-panel details summary').click()
 r=page.locator('#canvas canvas').bounding_box();fov=math.radians(33);c=fixture['center'];size=fixture['size'];pt=fixture['anchors']['right-brow'];dist=max(.35,max(size[1],size[0]/(r['width']/r['height']),.2)*.62/math.tan(fov/2))
 k=r['height']/(2*(c[2]+dist-pt[2])*math.tan(fov/2));x=r['x']+r['width']/2+(pt[0]-c[0])*k;y=r['y']+r['height']/2-(pt[1]-c[1])*k
 legend=page.locator('.face-zone-legend');page.mouse.move(x,y)
 legend.wait_for(state='visible');assert 'Right brow' in legend.inner_text(),legend.inner_text()
 page.mouse.down();page.mouse.move(x+90,y,steps=6);page.mouse.up()
 brow=page.get_by_label('Right brow · lift',exact=True);assert 47<=int(brow.input_value())<=53,brow.input_value()
 edited=save();assert len(edited['placement']['face'])==43 and any(edited['placement']['face']);assert edited['body']==original['body'] and edited['head']==original['head']
 click('undo');assert save()==original
 click('redo');assert save()==edited
 click('undo');assert save()==original
 # Native touch cancellation keeps exactly the preceding assembly.
 cdp=page.context.new_cdp_session(page)
 cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
 cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+80,'y':y,'id':1}]})
 cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]})
 assert save()==original
 cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':2}]})
 cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+90,'y':y,'id':2}]})
 cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 assert any(save()['placement']['face'])
 click('undo');assert save()==original
 page.get_by_role('button',name='Happy',exact=True).click();happy=save();assert happy['placement']['face'] and happy['body']==original['body']
 page.get_by_label('Expression intensity').fill('50');half=save();assert all(abs(a*.5-b)<1e-6 for a,b in zip(happy['placement']['face'],half['placement']['face']))
 click('undo');assert save()==happy
 click('redo');assert save()==half
 # The photo match and manual face detail remain independently editable.
 page.get_by_role('button',name='Neutral photo base',exact=True).click();no_photo=save()
 assert no_photo['placement']['expression']==0 and no_photo['placement']['face']==half['placement']['face']
 baked=nom(layer=False);_,bv,bl,_,_,_=endpoints(baked);assert not bl
 layered=nom();_,lv,ll,_,_,_=endpoints(layered)
 assert list(ll)==['BODY POSE','EXPRESSION','FACE DETAIL'] and max(abs(x-y-z) for x,y,z in zip(lv,ll['EXPRESSION'],bv))<1e-6
 click('undo');assert save()==half
 # Shape studio still drives fitted body proportions while attached head remains.
 go_tab(page,'shape');page.get_by_role('button',name='Masculine',exact=True).click();shaped=save()
 assert json.loads(shaped['body'])['identity']!=json.loads(half['body'])['identity'] and shaped['head']==half['head'] and shaped['placement']==half['placement']
 go_tab(page,'attach');page.get_by_label('Separate HEAD FIT layer').check();saved=save(True);assert saved['placement']['splitFit']
 final=nom(physique=True);m,vertices,layers,faces,faceuv,uv=endpoints(final)
 assert (m['count_vertex'],m['count_face'],m['count_uv'])==(37105,37000,38655)
 assert list(layers)==['PHYSIQUE','HEAD FIT','BODY POSE','EXPRESSION','FACE DETAIL']
 assert any(abs(v)>1e-4 for v in layers['FACE DETAIL']) and any(abs(v)>1e-4 for v in layers['HEAD FIT'])
 # Unchecking the separate HEAD FIT merges it into the old PHYSIQUE layer.
 page.get_by_label('Separate HEAD FIT layer').uncheck();legacy_shaped=nom(physique=True);_,v0,l0,f0,fu0,u0=endpoints(legacy_shaped)
 assert v0==vertices and f0==faces and fu0==faceuv and u0==uv
 assert list(l0)==['PHYSIQUE','BODY POSE','EXPRESSION','FACE DETAIL']
 assert max(abs(a+b-c) for a,b,c in zip(layers['PHYSIQUE'],layers['HEAD FIT'],l0['PHYSIQUE']))<2e-7
 assert all(l0[k]==layers[k] for k in ['BODY POSE','EXPRESSION','FACE DETAIL'])
 # Separate native head/body retain independent layers and original topology.
 page.get_by_label('Separate HEAD FIT layer').check();sep=nom(unified=False,physique=True);sp,arr=native(sep)
 assert [z['count_vertex'] for z in sp['meshes']]==[19394,17821]
 assert [l['name'] for l in sp['meshes'][0]['layers']]==['PHYSIQUE','BODY POSE']
 assert [l['name'] for l in sp['meshes'][1]['layers']]==['PHYSIQUE','HEAD FIT','BODY POSE','EXPRESSION','FACE DETAIL']
 # Exact project restore, including all attached face coefficients and export choice.
 page.get_by_role('button',name='Remove attached head').click();open_project(saved);assert save()==saved and nom(physique=True)==final
 # Invalid coefficient state refused atomically.
 invalid=json.loads(json.dumps(saved));invalid['placement']['face'][0]=4
 page.locator('#projectFile').set_input_files({'name':'Invalid.poselab','mimeType':'application/octet-stream','buffer':json.dumps(invalid).encode()})
 page.wait_for_function("document.querySelector('#notice').textContent.includes('Invalid attached facial refinement')",timeout=40000);assert save()==saved
 assert not errors,errors
 print('P59 actual assembled head direct hover/drag and touch, cancellation, single undo/redo, expression gallery, body shaping, exact restored project, atomic invalid input, separate/unified native FACE DETAIL and opt-in HEAD FIT PASS.',flush=True)
 b.close()
