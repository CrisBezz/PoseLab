"""Actual feathered local sculpt direct touch, measured slider, native project and export."""
import json,math,os,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_save import save_text
fixture=json.loads(Path(os.environ.get('POSEL_BODY_ZONE_FIXTURE','/tmp/body-zones-fixture.json')).read_text())
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
offline=os.environ.get('POSEL_LOCAL_OFFLINE')=='1'
if offline:
 from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
 from functools import partial
 import threading
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
 threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}'
def screen(page,entry):
 r=page.locator('#canvas canvas').bounding_box();p=entry['point'];view=entry['view'];center=fixture['headCenter'] if view=='head' else fixture['bodyCenter'];tan=math.tan(math.radians(33/2))
 size=fixture['bodySize'];d=.58 if view=='head' else max(size[1],size[0]/(r['width']/r['height']),.4)*.62/tan
 if view in ('front','head'):x,y,z=p[0]-center[0],p[1]-center[1],d+center[2]-p[2]
 elif view=='rear':x,y,z=-(p[0]-center[0]),p[1]-center[1],d+p[2]-center[2]
 else:x,y,z=-(p[2]-center[2]),p[1]-center[1],d+center[0]-p[0]
 scale=r['height']/(2*z*tan);return r['x']+r['width']/2+x*scale,r['y']+r['height']/2-y*scale
labels=['Chest width','Chest depth','Chest projection','Waist width','Waist depth','Hip width','Hip depth','Upper arm thickness','Forearm thickness','Thigh thickness','Calf thickness','Cheek width','Jaw width','Nose width','Mouth width','Face height']
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 if offline:
  page.locator('#workspace').click();page.locator('#prepareOffline').click();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
  page.close();server.shutdown();server.server_close();ctx.set_offline(True)
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
  assert '/offline/' in page.url,page.url
  print('P51 sealed offline Studio reopened with origin disconnected.',flush=True)
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def measurements():return {l:float(page.get_by_label(l,exact=True).input_value()) for l in labels}
 def drift(a,b,target):
  keys=['Hip width','Hip depth','Waist width','Waist depth'] if target.startswith('Chest') else ['Chest width','Chest depth','Chest projection'];error=max(abs(b[k]-a[k]) for k in keys);assert error<.15,(target,error);return error
 page.locator('[data-stage=shape]').tap();original=save(True);assert original['version']==2
 before=measurements()
 click('stylisedMode');page.get_by_role('button',name='Shape drag · OFF').click();click('front')
 # Touch actual visible mesh surface hotspot, not a simulated coefficient.
 e=fixture['groups']['physique']['measure:Chest projection'];x,y=screen(page,e)
 if e['view']=='side':click('side');x,y=screen(page,e)
 cdp=ctx.new_cdp_session(page)
 def touch(t,pts):cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':a,'y':b,'id':1} for a,b in pts]})
 touch('touchStart',[(x,y)]);touch('touchMove',[(x+100,y)]);touch('touchEnd',[])
 after=measurements();print('direct',before['Chest projection'],after['Chest projection'], 'other cm',drift(before,after,'Chest projection'),flush=True)
 assert after['Chest projection']>before['Chest projection']+.7
 one=save();assert one['version']==4 and one['identity']==original['identity'] and sum(abs(x)>1e-6 for x in one['localShape'])==1;click('undo');assert measurements()==before;click('redo');assert save()==one
 # Existing raw measured slider in Shape uses the same local surface solver.
 page.locator('summary').filter(has_text='Measurement sliders').filter(has_not_text='Facial').click()
 hip=page.get_by_label('Hip width',exact=True);hip.fill(str(after['Hip width']+3));two=measurements();assert two['Hip width']>after['Hip width']+2;print('Hip',after['Hip width'],two['Hip width'],'other cm',drift(after,two,'Hip width'),flush=True)
 waist=page.get_by_label('Waist width',exact=True);waist.fill(str(two['Waist width']-4));three=measurements();assert three['Waist width']<two['Waist width']-3;print('Waist',two['Waist width'],three['Waist width'],'other cm',drift(two,three,'Waist width'),flush=True)
 final=save();assert final['rotations']==original['rotations'] and final['translation']==original['translation'] and final['identity']==original['identity'] and sum(abs(x)>1e-6 for x in final['localShape'])==3
 click('front');page.screenshot(path='/tmp/p51-local-front.png');click('side');page.screenshot(path='/tmp/p51-local-side.png')
 page.locator('#projectFile').set_input_files({'name':'Independent.poselab','mimeType':'application/octet-stream','buffer':json.dumps(final).encode()});page.wait_for_function("document.querySelector('#notice').textContent.includes('Project loaded')",timeout=30000);assert save(True)==final
 # Combined new owners: automatic raw PCA hover/touch must preserve the independent local layer.
 page.locator('[data-stage=shape]').tap();click('front')
 group=page.locator('details[data-pca-group=body-morphs]')
 if group.get_attribute('open') is None:group.locator(':scope > summary').click()
 group.get_by_role('button',name='Viewport drag · OFF').click()
 assert group.get_by_role('button',name='Auto region pick · ON').is_visible()
 rect=page.locator('#canvas canvas').bounding_box();legend=page.locator('.pca-zone-legend');point=None
 for dy in [.5,.4,.6,.34,.66]:
  for dx in [.5,.42,.58,.34,.66]:
   px,py=rect['x']+rect['width']*dx,rect['y']+rect['height']*dy;page.mouse.move(rect['x']+8,rect['y']+rect['height']*.4);page.mouse.move(px,py)
   if legend.is_visible():point=(px,py);break
  if point:break
 assert point is not None and save()==final
 x,y=point;touch('touchStart',[(x,y)]);touch('touchMove',[(x+8,y)]);touch('touchEnd',[])
 pca=save();assert pca['localShape']==final['localShape'] and sum(abs(a-b)>1e-6 for a,b in zip(pca['identity'],final['identity']))==1
 click('undo');assert save()==final;click('directDone')
 print('Auto PCA touch retains exact local sculpt coefficients; single-coefficient edit and undo PASS',flush=True)
 click('export');page.locator('#nomPhysique').check()
 with page.expect_download() as d:click('nom')
 data=Path(d.value.path()).read_bytes();j,l,_,_=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0];assert (m['count_vertex'],m['count_face'])==(37105,37000);assert m['layers'][0]['name']=='PHYSIQUE'
 click('closeExport');click('export');
 with page.expect_download() as dl:click('glb')
 assert Path(dl.value.path()).read_bytes()[:4]==b'glTF';click('closeExport');stage=page.locator('[data-stage=shape]');stage.tap();click('stylisedMode');assert 'Normalize' in page.locator('#notice').inner_text();assert save()==final;click('resetLocalSculpt');assert save()['version']==3;click('undo');assert save()==final;click('normalizeStylised');assert save()['version']==2;click('undo');assert save()==final
 assert not errors,errors
 print('Local touch chest, hip/waist sliders, distant dimensions fixed, exact local history/project/NOM/GLB, Normalize and Undo PASS')
 b.close()
