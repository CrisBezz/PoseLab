"""Pass real Chromium multi-touch contacts through the viewport, not dispatched JS events."""
from playwright.sync_api import sync_playwright
from browser_save import save_text
import hashlib,json,os,sys,time
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
 page.wait_for_selector('body[data-ready=true]',timeout=90000)
 cdp=page.context.new_cdp_session(page)
 def touch(kind,coords,timestamp=None):
  args={'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(coords)]}
  if timestamp is not None:args['timestamp']=timestamp
  cdp.send('Input.dispatchTouchEvent',args)
 def tap(n,coords=None):
  points=coords or [(130+i*57,250+i*20) for i in range(n)]
  t=time.time();touch('touchStart',points,t);page.wait_for_timeout(60);touch('touchEnd',[],t+.06)
 def move(a,z):
  touch('touchStart',a)
  for k in range(1,6):
   touch('touchMove',[(x+(u-x)*k/5,y+(v-y)*k/5) for (x,y),(u,v) in zip(a,z)]);page.wait_for_timeout(20)
  touch('touchEnd',[])
 def click(id):page.locator('#'+id).click()
 def save(real=False):return json.loads(save_text(page,real=real))
 def shot():
  page.wait_for_timeout(250)
  return hashlib.sha256(page.locator('#canvas canvas').screenshot()).hexdigest()
 def disabled(id):return page.locator('#'+id).is_disabled()
 def notice(s):page.wait_for_function('(s)=>document.querySelector("#notice").textContent.includes(s)',arg=s)
 initial=save(real=True)
 page.get_by_role('button',name='Wave',exact=True).click();wave=save()
 page.get_by_role('button',name='Stride',exact=True).click();stride=save()
 assert wave!=initial and stride!=wave
 # A stationary tap commits exactly one step; no picking from either finger.
 page.get_by_label('Select joint').select_option(label='left hand')
 tap(2);notice('Undo · two-finger tap');assert save()==wave
 assert page.get_by_label('Select joint').input_value()!='-1'
 tap(2);assert save()==initial and disabled('undo')
 tap(2);assert disabled('undo')
 tap(3);notice('Redo · three-finger tap');assert save()==wave
 tap(3);assert save()==stride and disabled('redo')
 # Actual camera motion, no pose/history step. Check canvas pixels after
 # damping settles; use distant clear points, not the rig handles.
 for a,z in [
   ([(95,340)],[(185,380)]),
   ([(110,300),(200,300)],[(170,355),(260,355)]),
   ([(135,370),(220,370)],[(70,370),(280,370)])
 ]:
  click('front')
  page.wait_for_timeout(650);before=shot();move(a,z);after=shot()
  assert before!=after,(a,z,'camera did not move')
  assert disabled('redo')
 assert save()==stride
 # Moving, held, four-finger and cancelled gestures do not undo.
 click('front')
 move([(120,270),(170,270),(220,270)],[(160,310),(210,310),(260,310)])
 touch('touchStart',[(120,270),(170,270)]);page.wait_for_timeout(510);touch('touchEnd',[])
 tap(4)
 touch('touchStart',[(120,270),(170,270)]);touch('touchCancel',[])
 assert save()==stride and disabled('redo')
 # Undo from clear viewport while Rotate/IK is selected, and off unchanged
 # on side; existing FK/IK drags are covered by smoke-symmetry.py.
 click('fk');tap(2);assert save()==wave
 click('ik');tap(3);assert save()==stride
 click('orbit')
 # Chords on static header labels are not viewport history commands.
 tap(2,[(68,20),(143,20)]);assert save()==stride
 # Portrait canvas remains functional.
 page.set_viewport_size({'width':834,'height':1194});click('front')
 tap(2);assert save()==wave
 tap(3);assert save(real=True)==stride
 # iPad-like input may be queued while a dense render is busy. The actual
 # 60 ms chord remains a tap even if handling of(pointerup) is delayed.
 page.evaluate("""()=>{document.querySelector('#canvas canvas').addEventListener('pointerup',()=>{const t=performance.now();while(performance.now()-t<600){}},{capture:true,once:true})}""")
 tap(2);assert save()==wave,'short touch chord lost during delayed event processing'
 tap(3);assert save()==stride
 # A physically long chord remains a hold even when delivered close together.
 t=time.time()-.65;touch('touchStart',[(130,250),(187,270)],t);touch('touchEnd',[],t+.65)
 assert save()==stride and disabled('redo')
 assert not errors,errors
 print('PASS: actual CDP two/three-touch taps one history step; empty/held/moved/cancelled/four-touch guards; viewport-only scope; orbit/pan/pinch motion; FK/IK mode taps; portrait.')
 b.close()
