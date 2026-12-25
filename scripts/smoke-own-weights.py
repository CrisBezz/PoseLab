"""P9 actual touch brush, normalized weights and exact project / native outputs."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from browser_save import save_text
import os,json,base64,struct,math,tempfile
with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 cdp=page.context.new_cdp_session(page)
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def touch(kind,pts):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
 def drag(a,b,cancel=False):
  touch('touchStart',[a])
  for k in range(1,6):
   touch('touchMove',[(a[0]+(b[0]-a[0])*k/5,a[1]+(b[1]-a[1])*k/5)]);page.wait_for_timeout(35)
  touch('touchCancel' if cancel else 'touchEnd',[]);page.wait_for_timeout(100)
 def tap(pos):touch('touchStart',[pos]);touch('touchEnd',[]);page.wait_for_timeout(100)
 def chord(n):
  pts=[(380+i*24,295+i*5) for i in range(n)];touch('touchStart',pts);page.wait_for_timeout(65);touch('touchEnd',[]);page.wait_for_timeout(120)
 def floats(x):d=base64.b64decode(x);return struct.unpack('<'+'f'*(len(d)//4),d)
 def native(layer=False):
  click('export');page.locator('#nomLayer').set_checked(layer)
  with page.expect_download() as dl:click('nom')
  data=Path(dl.value.path()).read_bytes();click('closeExport')
  j,l,bo,_=struct.unpack_from('<4Q',data,24);meta=json.loads(data[j:j+l])['meshes'][0];v=meta['vertices'];return data[bo+v['offset']:bo+v['offset']+v['length']]
 page.locator('[data-tab=own]').click();click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')")
 click('ownWrists');click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 original=save(real=True);assert native()==base64.b64decode(original['mesh']['positions'])
 click('ownPaintWeights');page.locator('#ownBone').select_option(label='left hand');click('front');page.wait_for_timeout(600)
 # Align actual source-space mesh to guide coordinates and project the front
 # surface near the chest; choosing an unrelated bone gives a strong test.
 src=floats(original['mesh']['positions']);m=original['alignment']['matrix'];xyz=[[] for _ in range(3)]
 for x,y,z in zip(src[::3],src[1::3],src[2::3]):
  for i in range(3):xyz[i].append(m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i])
 ctr=[(max(v)+min(v))/2 for v in xyz];sz=[max(v)-min(v) for v in xyz]
 box=page.locator('#canvas canvas').bounding_box();w,h=box['width'],box['height'];f=h/2/math.tan(math.pi*33/360);dist=max(sz[1],sz[0]/(w/h),.4)*.62/math.tan(math.pi*33/360)
 pos=[box['x']+w/2,box['y']+h/2-f*(1.28-ctr[1])/(dist+ctr[2]-.10)]
 drag(pos,[pos[0]+15,pos[1]+6]);painted=save()
 assert painted['mesh']==original['mesh'] and painted['driver']==original['driver']
 assert painted['binding']['weights']!=original['binding']['weights']
 fw=floats(painted['binding']['weights']);ow=floats(original['binding']['weights'])
 assert all(abs(sum(fw[i:i+8])-1)<1e-5 for i in range(0,len(fw),8))
 changed=sum(fw[i:i+8]!=ow[i:i+8] for i in range(0,len(fw),8));assert 5<changed<900,changed
 print('Actual brush changed',changed,'normalized source-vertex rows',flush=True)
 # Same control owner and no touch navigation cross-talk.
 chord(2);assert save()==original
 chord(3);assert save()==painted
 page.locator('#ownWeightOp').select_option('remove');tap(pos);removed=save();assert removed['binding']['weights']!=painted['binding']['weights']
 click('undo');assert save()==painted
 page.locator('#ownWeightOp').select_option('smooth');drag(pos,[pos[0]+8,pos[1]+3],cancel=True);smoothed=save();assert smoothed['binding']['weights']!=painted['binding']['weights']
 click('undo');assert save()==painted
 # Pose after weight correction, native output changes when only the brush
 # patch is undone, but the original source and texture coordinates do not.
 click('orbit');assert page.locator('#ownPaintWeights').inner_text()=='Paint weights'
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click();posed=save();assert posed['binding']['weights']==painted['binding']['weights']
 newNative=native(True);assert newNative!=base64.b64decode(original['mesh']['positions'])
 click('undo');click('undo');assert save()==original
 page.get_by_role('button',name='Wave',exact=True).click();assert native(True)!=newNative
 # Actual saved weight data reopens and deforms identically.
 project=Path(folder)/'painted.poselab';project.write_text(json.dumps(posed,separators=(',',':')))
 page.locator('#projectFile').set_input_files(str(project));page.wait_for_function("document.querySelector('#ownStatus')?.textContent.includes('project loaded')")
 assert save(real=True)==posed and native(True)==newNative
 click('ownRestoreBind');assert native()==base64.b64decode(original['mesh']['positions'])
 assert not errors,errors
 print('P9 actual touch PASS: brush Add, Subtract, Smooth, interrupted stroke, 2/3-finger history, pose, native output, saved weight round trip.',flush=True);b.close()
