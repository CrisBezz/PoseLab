"""Interrupted real viewport touches must never leave gizmo/orbit ownership stuck."""
from playwright.sync_api import sync_playwright
from browser_save import save_text
from pathlib import Path
import hashlib,json,os,subprocess,tempfile
with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 cdp=page.context.new_cdp_session(page);canvas=page.locator('#canvas canvas')
 def click(id):page.locator('#'+id).click()
 def save(real=False):return save_text(page,real=real)
 def touch(kind,coords):
  cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(coords)]})
 def shot():
  page.wait_for_timeout(400);return hashlib.sha256(canvas.screenshot()).hexdigest()
 def move(a,z):
  touch('touchStart',a)
  for k in range(1,7):
   touch('touchMove',[(x+(u-x)*k/6,y+(v-y)*k/6) for (x,y),(u,v) in zip(a,z)])
   page.wait_for_timeout(15)
  touch('touchEnd',[])
 def navigation():
  # Explicitly exercise each actual view gesture after the interruption.
  for a,z in [([(95,340)],[(185,380)]), ([(110,300),(200,300)],[(170,355),(260,355)]), ([(135,370),(220,370)],[(70,370),(280,370)])]:
   click('front');page.wait_for_timeout(500);before=shot();move(a,z);assert before!=shot(),('camera locked',a,z)
 def ring():
  click('front');page.get_by_label('Select joint').select_option(label='left elbow');click('fk')
  page.wait_for_timeout(400)
  f=Path(folder)/'pose.poselab';f.write_text(save());box=canvas.bounding_box()
  return json.loads(subprocess.check_output(['node','scripts/check-screen-ring.mjs','coords',str(f),'front','left_elbow',*[str(box[k]) for k in ['x','y','width','height']]],text=True))
 # Track real capture lifecycle for the outside-canvas interruption case.
 canvas.evaluate("""el=>{window.touchContact=null;window.lostContacts=[];el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.isPrimary)window.touchContact=e.pointerId});el.addEventListener('lostpointercapture',e=>window.lostContacts.push(e.pointerId))}""")
 initial=save(real=True)
 def start_drag():
  pts=ring();touch('touchStart',[pts[0]])
  for point in pts[1:4]:touch('touchMove',[point]);page.wait_for_timeout(30)
  # Let Chromium deliver the last coalesced pointermove before observing state.
  page.wait_for_timeout(180)
  return pts
 def verify_recovered(label):
  edited=save();assert edited!=initial,label+' did not edit actual pose'
  # No mode change to release the gizmo: the next clear-space pinch must
  # work immediately, with Rotate still selected.
  assert page.locator('#fk').get_attribute('aria-pressed')=='true'
  before=shot();move([(135,370),(220,370)],[(70,370),(280,370)]);assert before!=shot(),label+' left first pinch locked'
  before=shot();move([(110,300),(200,300)],[(170,355),(260,355)]);assert before!=shot(),label+' left pan locked'
  assert save()==edited,label+' navigation altered the pose'
  click('undo');assert save()==initial,label+' did not commit exactly one step'
  click('redo');assert save()==edited;click('undo');assert save()==initial
  print(label+' recovered: last visible pose, exact history, immediate pinch and pan',flush=True)
 start_drag()
 touch('touchCancel',[])
 print('Cancelled a real interrupted FK gesture',flush=True)
 verify_recovered('pointercancel')
 start_drag()
 # Reproduce Safari-like release/loss without a pointerup on the canvas.
 id=page.evaluate('window.touchContact')
 assert canvas.evaluate('(el,id)=>el.hasPointerCapture(id)',id),'initial drag did not own pointer'
 canvas.evaluate('(el,id)=>el.releasePointerCapture(id)',id)
 touch('touchMove',[(1100,450)])
 page.wait_for_function('(id)=>window.lostContacts.includes(id)',arg=id)
 touch('touchEnd',[])
 verify_recovered('lost capture outside canvas')
 start_drag()
 page.evaluate("window.dispatchEvent(new Event('blur'))")
 touch('touchMove',[(1100,450)]);touch('touchEnd',[])
 verify_recovered('window blur')
 # Simulate an OS/browser delivering none of the three end notifications.
 # Suppress them only for the interrupted contact, then use a real next pinch.
 start_drag()
 page.evaluate("""()=>{window.skipEnds=e=>{if(e.pointerId===window.touchContact)e.stopImmediatePropagation()};for(const k of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(k,window.skipEnds,true)}""")
 touch('touchCancel',[]);page.wait_for_timeout(120)
 page.evaluate("""()=>{for(const k of ['pointerup','pointercancel','lostpointercapture'])document.removeEventListener(k,window.skipEnds,true)}""")
 verify_recovered('missing end events / fresh primary')
 # Observe actual Save bytes without moving the primary pointer onto a
 # button. The second finger alone must not change an active rotation.
 def snapshot_during_drag():
  return page.evaluate("""async()=>{const original=HTMLAnchorElement.prototype.click;let pending;HTMLAnchorElement.prototype.click=function(...args){if(this.download.endsWith('.poselab')){pending=fetch(this.href).then(r=>r.text());return}return original.apply(this,args)};try{document.getElementById('save').click();if(!pending)throw Error('No Save blob');return await pending}finally{HTMLAnchorElement.prototype.click=original}}""")
 pts=start_drag();last=pts[3];single=snapshot_during_drag();assert single!=initial
 touch('touchStart',[last,(150,250)])
 touch('touchMove',[last,(240,320)])
 touch('touchEnd',[])
 pair=save()
 a,bp=json.loads(single),json.loads(pair)
 max_delta=max(abs(x-y) for x,y in zip(a['rotations'],bp['rotations']))
 assert max_delta<1e-6 and all(a[k]==bp[k] for k in a if k!='rotations'),('second contact changed the rotation owner',max_delta)
 print('Second finger isolation maximum rotation delta',max_delta,flush=True)
 click('undo');assert save()==initial
 navigation()
 assert save(real=True)==initial and not errors,errors
 print('P7.1 touch recovery PASS: all interrupted contacts, single owner, fresh navigation and exact history',flush=True)
 b.close()
