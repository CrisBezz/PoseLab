"""Actual touch/hover shaping through the existing GNM identity controls."""
from workflow_nav import go_tab
import json,math,os,pathlib
from playwright.sync_api import sync_playwright
fixture=json.loads(pathlib.Path(os.environ.get('POSEL_BODY_ZONE_FIXTURE','/tmp/body-zones-fixture.json')).read_text())
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
def screen(page,entry):
 r=page.locator('#canvas canvas').bounding_box();p=entry['point'];view=entry['view']
 center=fixture['headCenter'] if view=='head' else fixture['bodyCenter'];tan=math.tan(math.radians(33/2))
 size=fixture['bodySize'];d=.58 if view=='head' else max(size[1],size[0]/(r['width']/r['height']),.4)*.62/tan
 if view in ('front','head'):x,y,z=p[0]-center[0],p[1]-center[1],d+center[2]-p[2]
 elif view=='rear':x,y,z=-(p[0]-center[0]),p[1]-center[1],d+p[2]-center[2]
 else:x,y,z=-(p[2]-center[2]),p[1]-center[1],d+center[0]-p[0]
 scale=r['height']/(2*z*tan);return r['x']+r['width']/2+x*scale,r['y']+r['height']/2-y*scale
def check_group(page,key):
 for entry in fixture['groups'][key].values():
  x,y=screen(page,entry);page.mouse.move(x,y);legend=page.locator('.body-zone-legend')
  legend.wait_for(state='visible');assert entry['label'] in legend.inner_text(),(entry['label'],legend.inner_text())
 print(key,len(fixture['groups'][key]),'actual surface controls independently hover-selectable',flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,device_scale_factor=1,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.locator('[data-tab=shape]').click();page.get_by_role('button',name='Shape drag · OFF').click()
 page.screenshot(path='/tmp/body-zones-map.png')
 check_group(page,'physique')
 # Grow a real chest width with horizontal drag; the existing measured slider
 # and direct percentage control both must reflect the same identity array.
 chest=fixture['groups']['physique']['measure:Chest width'];original=page.get_by_label('Chest width',exact=True);before=float(original.input_value());x,y=screen(page,chest)
 page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+45,y,steps=8);page.mouse.up()
 after=float(original.input_value());assert after>before+1.1,(before,after)
 page.locator('#undo').click();assert abs(float(original.input_value())-before)<.15
 page.locator('#redo').click();assert abs(float(original.input_value())-after)<.15
 page.locator('#undo').click()
 # Test visible shape-map toggle: pointer hover remains active.
 page.get_by_role('button',name='Show shape zones · ON').click();page.mouse.move(x,y);assert 'Chest width' in page.locator('.body-zone-legend').inner_text();page.get_by_role('button',name='Show shape zones · OFF').click()
 # Touch a thigh; cancellation restores the true original measured value.
 th=fixture['groups']['physique']['measure:Thigh thickness'];x,y=screen(page,th);orig=page.get_by_label('Thigh thickness',exact=True);old=float(orig.input_value());cdp=ctx.new_cdp_session(page)
 def touch(t,points):cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':a,'y':b,'id':1} for a,b in points]})
 touch('touchStart',[(x,y)]);touch('touchMove',[(x+42,y)]);touch('touchCancel',[]);assert abs(float(orig.input_value())-old)<.15
 touch('touchStart',[(x,y)]);touch('touchMove',[(x+42,y)]);touch('touchEnd',[]);assert float(orig.input_value())>old+1
 page.locator('#undo').click();assert abs(float(orig.input_value())-old)<.15
 # Skeletal and face maps cover the remaining 21 named controls.
 page.get_by_label('Shape zone category').select_option('1');page.screenshot(path='/tmp/body-proportions-map.png');check_group(page,'proportions')
 shoulder=fixture['groups']['proportions']['proportion:10'];x,y=screen(page,shoulder);s=page.get_by_label('Shoulder Width',exact=True);old=float(s.input_value())
 page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+30,y,steps=5);page.mouse.up();assert float(s.input_value())>old+.4
 page.locator('#undo').click();assert abs(float(s.input_value())-old)<.06
 page.get_by_label('Shape zone category').select_option('2');page.screenshot(path='/tmp/body-face-map.png');check_group(page,'face')
 # Save a real directly shaped GNM project, reopen, and verify the exact
 # identity through the original slider. Pose rotations must remain neutral.
 page.get_by_label('Shape zone category').select_option('0');chest=fixture['groups']['physique']['measure:Chest width'];x,y=screen(page,chest)
 page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+45,y,steps=6);page.mouse.up()
 expected=float(page.get_by_label('Chest width',exact=True).input_value())
 with page.expect_download() as dl:page.locator('#save').click()
 data=dl.value.path().read_bytes();project=json.loads(data);assert any(project['identity']) and not any(project['rotations'])
 page.locator('#projectFile').set_input_files({'name':'direct-shape.poselab','mimeType':'application/json','buffer':data})
 page.locator('[data-tab=shape]').click();assert abs(float(page.get_by_label('Chest width',exact=True).input_value())-expected)<.15
 assert not page.locator('.body-zone-legend').is_visible()
 go_tab(page,'detail');page.get_by_role('button',name='Face drag · OFF').click()
 assert page.locator('.face-zone-panel').is_visible()
 assert not errors,errors
 print('P39 direct drag, cancellable touch, exact slider sync, one history edit, category maps and preserved face mode passed',flush=True)
 b.close()
