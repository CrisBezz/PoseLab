"""Actual browser: front/side gizmo node fitting and real bound project."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from browser_save import save_text
import os,json,math,base64,struct,re,tempfile
with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 cdp=page.context.new_cdp_session(page)
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def position(label):
  page.locator('#ownFitJoint').select_option(label=label)
  return [float(v)/100 for v in re.findall(r'[-+]?\d+\.\d+',page.locator('#ownFitPosition').inner_text())]
 def touch(kind,pts):
  cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
 def move(p,q):
  touch('touchStart',[p])
  for k in range(1,9):
   touch('touchMove',[(p[0]+k*(q[0]-p[0])/8,p[1]+k*(q[1]-p[1])/8)]);page.wait_for_timeout(25)
  touch('touchEnd',[]);page.wait_for_timeout(250)
 page.locator('[data-tab=own]').click();click('ownExample')
 page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')")
 base=save(real=True)
 # Establish actual frame box from the imported source and its saved similarity transform.
 src=struct.unpack('<'+'f'*(len(base64.b64decode(base['mesh']['positions']))//4),base64.b64decode(base['mesh']['positions']))
 m=base['alignment']['matrix'];xyz=[[] for _ in range(3)]
 for x,y,z in zip(src[::3],src[1::3],src[2::3]):
  for i in range(3):xyz[i].append(m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i])
 ctr=[(min(v)+max(v))/2 for v in xyz];sz=[max(v)-min(v) for v in xyz]
 def project(pos,view):
  box=page.locator('#canvas canvas').bounding_box();w,h=box['width'],box['height']
  dist=max(sz[1],sz[0]/(w/h),.4)*.62/math.tan(math.pi*33/360);f=h/2/math.tan(math.pi*33/360)
  dep=dist+ctr[2]-pos[2] if view=='front' else dist+ctr[0]-pos[0]
  right=pos[0]-ctr[0] if view=='front' else ctr[2]-pos[2]
  return [box['x']+w/2+f*right/dep,box['y']+h/2-f*(pos[1]-ctr[1])/dep]
 click('ownFitNodes');assert page.locator('#fit').get_attribute('aria-pressed')=='true'
 click('front');page.wait_for_timeout(600)
 other0=position('left hand')
 r0=position('right elbow');l0=position('left elbow')
 xy=project(l0,'front');move(xy,[xy[0]+16,xy[1]-13])
 l1=position('left elbow');r1=position('right elbow')
 print('Front fit',l0,l1,r0,r1,flush=True)
 assert abs(l1[0]-l0[0])>.015 and abs(l1[1]-l0[1])>.012 and abs(l1[2]-l0[2])<.003
 assert abs(l1[1]-r1[1])<.003 and abs(l1[2]-r1[2])<.003 and abs((l1[0]-l0[0])+(r1[0]-r0[0]))<.006
 assert max(abs(a-b) for a,b in zip(position('left hand'),other0))<.003
 # Actual wrist-centre drag transports every finger, including opposite
 # hand with mirror enabled; one Undo restores the existing elbow edit.
 elbowFit=save();lw0=position('left hand');lt0=position('left hand index 4');rt0=position('right hand index 4');rw0=position('right hand');position('left hand')
 assert page.locator('#ownFitWholeHand').is_checked()
 xy=project(lw0,'front');move(xy,[xy[0]+8,xy[1]-5])
 lw1=position('left hand');lt1=position('left hand index 4');rt1=position('right hand index 4');rw1=position('right hand')
 d=[a-b for a,b in zip(lw1,lw0)];dr=[a-b for a,b in zip(rw1,rw0)]
 assert max(abs(v) for v in d)>.01,(lw0,lw1)
 assert max(abs(a-b-c) for a,b,c in zip(lt1,lt0,d))<.003
 assert max(abs(a-b-c) for a,b,c in zip(rt1,rt0,dr))<.003
 handFit=save();assert handFit!=elbowFit
 click('undo');assert save()==elbowFit
 click('redo');assert save()==handFit
 click('undo');assert save()==elbowFit
 # Disable mirror for independent hand positioning and preserve the other.
 page.locator('#ownFitMirror').uncheck();position('left hand');xy=project(lw0,'front');move([xy[0]+24,xy[1]],[xy[0]+30,xy[1]])
 assert max(abs(a-b) for a,b in zip(position('right hand index 4'),rt0))<.003
 assert max(abs(a-b) for a,b in zip(position('left hand index 4'),lt0))>.01
 click('undo');assert save()==elbowFit
 # Wrist-only switch holds fingertip positions while adjusting the wrist.
 page.locator('#ownFitWholeHand').uncheck();position('left hand');xy=project(lw0,'front');move([xy[0]+24,xy[1]],[xy[0]+27,xy[1]])
 assert max(abs(a-b) for a,b in zip(position('left hand index 4'),lt0))<.003
 assert max(abs(a-b) for a,b in zip(position('left hand'),lw0))>.004
 click('undo');assert save()==elbowFit
 page.locator('#ownFitWholeHand').check();page.locator('#ownFitMirror').check()
 print('P8.1 browser hand move: mirrored and independent groups, exact history and wrist-only toggle.',flush=True)
 first=save();assert first['version']==2 and any(abs(x)>.001 for x in first['fitOffsets'])
 page.locator('#ownFitMirror').uncheck()
 click('side');page.wait_for_timeout(650);r1=position('right elbow');xy=project(r1,'side');move(xy,[xy[0]+14,xy[1]])
 r2=position('right elbow');l2=position('left elbow')
 print('Side fit',r1,r2,l1,l2,flush=True)
 assert abs(r2[2]-r1[2])>.012 and abs(r2[0]-r1[0])<.003 and abs(r2[1]-r1[1])<.003
 assert max(abs(a-b) for a,b in zip(l1,l2))<.003
 second=save();assert second!=first
 click('undo');assert save()==first
 click('redo');assert save()==second
 position('right elbow');click('ownFitReset')
 assert save()!=second;assert max(abs(a-b) for a,b in zip(position('left elbow'),l2))<.003
 click('undo');assert save()==second
 f=Path(folder)/'fitted.poselab';f.write_text(json.dumps(second,separators=(',',':')))
 page.locator('#projectFile').set_input_files(str(f));page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('project loaded')")
 assert save()==second
 # Actual bind with fitted reference and original source topology.
 click('ownBind');page.wait_for_function("!document.querySelector('#ownBound').hidden||!document.querySelector('#ownAccept').hidden||document.querySelector('#ownStatus').textContent.includes('too far')",timeout=60000)
 if page.locator('#ownAccept').is_visible():click('ownAccept')
 assert page.locator('#ownBound').is_visible(),page.locator('#ownStatus').inner_text()
 bound=save();assert bound['fitOffsets']==second['fitOffsets'] and bound['binding'] and bound['mesh']==base['mesh']
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click()
 posed=save();assert posed['driver']['rotations']!=bound['driver']['rotations'] and posed['fitOffsets']==bound['fitOffsets']
 click('export');page.locator('#nomLayer').check()
 with page.expect_download() as dl:click('nom')
 assert Path(dl.value.path()).stat().st_size>500000
 click('closeExport');page.locator('[data-tab=own]').click();click('ownRestoreBind');assert save()['driver']==bound['driver']
 click('ownReturn');assert save(real=True)['format']=='PoseLab'
 assert not errors,errors
 print('P8 browser PASS: actual touch gizmo front mirrored, side asymmetric, fixed neighbours, Undo/Redo, saved fit, actual bind and NOM layer.',flush=True)
 b.close()
