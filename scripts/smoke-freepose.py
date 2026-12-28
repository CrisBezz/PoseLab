"""Actual iPad-sized touch drag of pelvis and Freepose targets, with read-only rig measurement."""
from playwright.sync_api import sync_playwright
from browser_save import save_text
import json,os,sys,math

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    # As in smoke-node-size, test-only read-only projection. All edits use
    # actual touch targets / panel controls; no kinematic state injection.
    def instrument(route):
        res=route.fetch()
        route.fulfill(response=res,body=res.text()+"""
window.__freeProbe=()=>{camera.updateMatrixWorld();const rect=renderer.domElement.getBoundingClientRect();return Object.fromEntries(dots.map((d,j)=>{const p=vectorAt(solver.worldT,j),v=p.clone().project(camera);return [solver.jointNames[j],{x:rect.left+(v.x+1)*rect.width/2,y:rect.top+(1-v.y)*rect.height/2,p:p.toArray(),r:Array.from(solver.worldR.slice(j*9,j*9+9)),colour:d.material.color.getHex()}]}))};
""")
    page.route("**/Studio/studio.js?*",instrument)
    page.goto(sys.argv[1] if len(sys.argv)>1 else os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'))
    page.wait_for_selector('body[data-ready=true]',timeout=90000)
    cdp=page.context.new_cdp_session(page)
    def touch(kind,points):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'id':i,'x':x,'y':y} for i,(x,y) in enumerate(points)]})
    def click(id):page.locator('#'+id).click()
    def save():return json.loads(save_text(page))
    def measure():return page.evaluate('window.__freeProbe()')
    def drag(n,dx,dy,cancel=False):
        q=measure()[n];x,y=q['x'],q['y'];touch('touchStart',[(x,y)])
        for k in range(1,7):
            touch('touchMove',[(x+dx*k/6,y+dy*k/6)]);page.wait_for_timeout(40)
        touch('touchCancel' if cancel else 'touchEnd',[]);page.wait_for_timeout(100)
    page.locator('[data-tab=pose]').click()
    page.get_by_role('button',name='A Pose',exact=True).click();click('front')
    initial=save();before=measure()
    for n in ['left_foot','right_foot']:page.locator('[data-pin='+n+']').click()
    click('ik')
    assert measure()['hips']['colour']==0xffc473 or measure()['hips']['colour']==0xa99bff
    drag('hips',0,105)
    crouched=save();after=measure()
    assert crouched['translation'][1]<initial['translation'][1]-.15,(initial['translation'],crouched['translation'])
    assert after['hips']['p'][1]<before['hips']['p'][1]-.15
    for n in ['left_foot','right_foot']:
        assert math.dist(after[n]['p'],before[n]['p'])<.0002,(n,after[n]['p'],before[n]['p'])
        assert max(abs(a-b) for a,b in zip(after[n]['r'],before[n]['r']))<1e-5
        assert page.locator('[data-pin='+n+']').get_attribute('aria-pressed')=='true'
    print('Touch pelvis drop',before['hips']['p'][1]-after['hips']['p'][1], 'ankle max residual',max(math.dist(after[n]['p'],before[n]['p']) for n in ['left_foot','right_foot']),flush=True)
    # Cancellation explicitly restores the pose at pointerdown and pins, not
    # a history entry. A normal completed drag remains exactly one history step.
    drag('hips',0,-40,True);assert save()==crouched
    for n in ['left_foot','right_foot']:assert math.dist(measure()[n]['p'],before[n]['p'])<.0002
    # Simulate the OS losing all release/cancel notifications during direct
    # movement. A fresh primary must recover and use the current pose/history.
    q=measure()['hips'];touch('touchStart',[(q['x'],q['y'])]);touch('touchMove',[(q['x'],q['y']+24)])
    page.wait_for_timeout(80)
    page.evaluate("""()=>{window.skipDirectEnd=e=>e.stopImmediatePropagation();for(const k of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(k,window.skipDirectEnd,true)}""")
    touch('touchCancel',[]);page.wait_for_timeout(90)
    page.evaluate("""()=>{for(const k of ['pointerup','pointercancel','lostpointercapture'])document.removeEventListener(k,window.skipDirectEnd,true)}""")
    touch('touchStart',[(150,240)]);touch('touchMove',[(175,260)]);touch('touchEnd',[]);page.wait_for_timeout(100)
    assert save()['translation'][1]<crouched['translation'][1]-.02
    click('undo');assert save()==crouched
    click('undo');assert save()==initial
    click('redo');assert save()==crouched
    # Undo/Redo intentionally clears session pins (existing policy).
    click('freepose');assert page.locator('#freepose').get_attribute('aria-pressed')=='true'
    assert page.locator('#symmetry').is_disabled()
    for n in ['left_foot','right_foot']:page.locator('[data-pin='+n+']').click()
    pins=measure()
    # Drag knee directly, not through FK sliders, retaining both locked feet.
    assert measure()['left_knee']['colour']==0xa99bff
    drag('left_knee',45,0)
    kneel=save();assert kneel!=crouched
    for n in ['left_foot','right_foot']:assert math.dist(measure()[n]['p'],pins[n]['p'])<.0002
    drag('left_elbow',18,-42);elbow=save();assert elbow!=kneel
    drag('head',30,15);head=save();assert head!=elbow
    click('undo');assert save()==elbow
    click('redo');assert save()==head
    click('orbit');assert page.locator('#symmetry').is_enabled();assert page.locator('#freepose').get_attribute('aria-pressed')=='false'
    click('fk');assert page.locator('#fk').get_attribute('aria-pressed')=='true'
    click('orbit')
    page.set_viewport_size({'width':834,'height':1194})
    assert page.locator('#freepose').is_visible()
    click('freepose');assert page.locator('#freepose').get_attribute('aria-pressed')=='true'
    click('orbit');assert not errors,errors
    b.close()
    print('P47 real touch Freepose PASS: direct pelvis crouch, exact ankle lock and orientation, cancellation, one Undo, pinned knee/elbow/head dragging, mode switching and portrait.')
