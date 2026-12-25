"""Actual native touch mirror brush on a bound and subsequently posed Own mesh."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from browser_save import save_text
import os,json,base64,struct,math,tempfile,gzip
raw=gzip.decompress(b''.join(Path('Studio/assets/model-'+str(i).zfill(2)+'.bin').read_bytes() for i in range(9))).decode().split('window.GNM_BODY_DATA = ')[1].strip().removesuffix(';')
rig=json.loads(raw);mapping=rig['rigControlJointIndices'];left=rig['jointNames'].index('left_hand');right=rig['jointNames'].index('right_hand')
with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 cdp=page.context.new_cdp_session(page)
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def touch(kind,pts):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
 def drag(a,z):
  touch('touchStart',[a])
  for k in range(1,6):
   touch('touchMove',[(a[0]+(z[0]-a[0])*k/5,a[1]+(z[1]-a[1])*k/5)]);page.wait_for_timeout(35)
   if k>=3:assert page.locator('#weightBrush').is_visible() and page.locator('#mirrorWeightBrush').is_visible()
  touch('touchEnd',[]);page.wait_for_timeout(100)
 def floats(x):return struct.unpack('<'+'f'*(len(x)//4),x)
 def positions(obj,raw=None):
  src=floats(raw if raw is not None else base64.b64decode(obj['mesh']['positions']));m=obj['alignment']['matrix'];xyz=[[] for _ in range(3)]
  for x,y,z in zip(src[::3],src[1::3],src[2::3]):
   for i in range(3):xyz[i].append(m[i]*x+m[4+i]*y+m[8+i]*z+m[12+i])
  return xyz
 def projected(xyz,x,y,z):
  ctr=[(max(v)+min(v))/2 for v in xyz];sz=[max(v)-min(v) for v in xyz]
  box=page.locator('#canvas canvas').bounding_box();w,h=box['width'],box['height'];f=h/2/math.tan(math.pi*33/360);dist=max(sz[1],sz[0]/(w/h),.4)*.62/math.tan(math.pi*33/360)
  return [box['x']+w/2+f*(x-ctr[0])/(dist+ctr[2]-z),box['y']+h/2-f*(y-ctr[1])/(dist+ctr[2]-z)]
 def weights(obj,j):
  w=floats(base64.b64decode(obj['binding']['weights']));ids=base64.b64decode(obj['binding']['joints'])
  return [sum(w[i+k] for k in range(8) if mapping[ids[i+k]]==j) for i in range(0,len(w),8)]
 def native():
  click('export')
  with page.expect_download() as dl:click('nom')
  data=Path(dl.value.path()).read_bytes();click('closeExport')
  j,l,bo,_=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0]['vertices'];return data[bo+m['offset']:bo+m['offset']+m['length']]
 page.locator('[data-tab=own]').click();click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')")
 click('ownWrists');click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 base=save(real=True);xyz=positions(base);ctr=(max(xyz[0])+min(xyz[0]))/2
 click('ownPaintWeights');page.locator('#ownBone').select_option(label='left hand');click('front');page.wait_for_timeout(400)
 assert not page.locator('#ownWeightMirror').is_checked()
 page.locator('#ownWeightMirror').check()
 assert page.locator('#symmetry').get_attribute('aria-pressed')=='true'
 assert '100%' in page.locator('#ownMirrorCoverage').inner_text()
 # Upper left chest is well away from sagittal seam. Mirroring must add
 # real left-hand weights on one side and right-hand weights to the other.
 pos=projected(xyz,ctr+.13,1.28,.10)
 drag(pos,[pos[0]+8,pos[1]+5]);mirrored=save()
 assert mirrored['mesh']==base['mesh'] and mirrored['driver']==base['driver']
 a=weights(base,left);z=weights(base,right);al=weights(mirrored,left);zr=weights(mirrored,right)
 leftChanged=[i for i,(x,y) in enumerate(zip(a,al)) if y>x+1e-5 and xyz[0][i]>ctr+.01]
 rightChanged=[i for i,(x,y) in enumerate(zip(z,zr)) if y>x+1e-5 and xyz[0][i]<ctr-.01]
 assert len(leftChanged)>5 and len(rightChanged)>5,(len(leftChanged),len(rightChanged))
 print('Mirrored actual rows, left/right:',len(leftChanged),len(rightChanged),flush=True)
 click('undo');assert save()==base;click('redo');assert save()==mirrored
 # Turn off from bottom Symmetry button, then paint same location using
 # independent subtraction; opposite hemisphere must remain byte exact.
 click('symmetry');assert not page.locator('#ownWeightMirror').is_checked()
 page.locator('#ownWeightOp').select_option('remove');page.touchscreen.tap(*pos);single=save()
 assert single['binding']['weights']!=mirrored['binding']['weights']
 assert all(a==b for i,(a,b) in enumerate(zip(weights(single,right),weights(mirrored,right))) if xyz[0][i]<ctr-.01)
 click('undo');assert save()==mirrored
 page.locator('#ownWeightOp').select_option('add');page.locator('#ownWeightMirror').check()
 click('orbit');page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click()
 posed=save();beforeNative=native();posedXYZ=positions(posed,beforeNative)
 page.locator('[data-tab=own]').click();click('ownPaintWeights');assert page.locator('#ownWeightMirror').is_checked()
 click('front');page.wait_for_timeout(400)
 # Find actual posed position of a selected source vertex. This proves the
 # second brush follows its bind-space pair rather than reflecting current pose.
 k=min(leftChanged,key=lambda i:abs(xyz[0][i]-(ctr+.13))+abs(xyz[1][i]-1.28)-xyz[2][i]*.03)
 point=[posedXYZ[d][k] for d in range(3)];q=projected(posedXYZ,*point)
 page.locator('#ownWeightRadius').fill('12');page.locator('#ownWeightOp').select_option('remove');page.touchscreen.tap(*q)
 editedPose=save();assert editedPose['driver']==posed['driver'] and editedPose['mesh']==posed['mesh']
 assert editedPose['binding']['weights']!=posed['binding']['weights']
 assert weights(editedPose,right)!=weights(posed,right)
 click('orbit');assert native()!=beforeNative
 # Reopen exact edited pose and compare true source topology and weights.
 path=Path(folder)/'mirrored.poselab';path.write_text(json.dumps(editedPose,separators=(',',':')))
 page.locator('#projectFile').set_input_files(str(path));page.wait_for_function("document.querySelector('#ownStatus')?.textContent.includes('project loaded')")
 assert save(real=True)==editedPose
 click('ownRestoreBind');assert native()==base64.b64decode(base['mesh']['positions'])
 assert not errors,errors
 print('P9.3 browser PASS: actual two-sided touch edits, independent off, exact undo/redo, asymmetric posed brush, native export and project reopen.',flush=True);b.close()
