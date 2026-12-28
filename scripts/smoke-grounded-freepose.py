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
window.__floorProbe=()=>{const heights={};for(const n of ['left_foot','right_foot']){let y=Infinity;for(let i=0;i<solver.numVertices;i++){let w=0;for(let k=0;k<5;k++){const name=solver.jointNames[solver.rigCtrlIdx[solver.sparseJ[i*5+k]]];if(name===n||name===n.replace('_foot','_toe_base'))w+=solver.sparseW[i*5+k]}if(w>.5)y=Math.min(y,solver.vOut[i*3+1])}heights[n]=y}return heights};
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
    click('freepose');assert page.locator('#groundFeet').is_visible()
    click('groundFeet');assert page.locator('#groundFeet').get_attribute('aria-pressed')=='true'
    def floor():return page.evaluate('window.__floorProbe()')
    def grounded():assert min(floor().values())>=-.0015,floor()
    grounded();start=save();before=measure()
    assert all(page.locator('[data-pin='+n+']').get_attribute('aria-pressed')=='false' for n in ['left_foot','right_foot'])
    drag('hips',0,100);crouch=save();after=measure();grounded()
    assert before['hips']['p'][1]-after['hips']['p'][1]>.15
    for n in ['left_foot','right_foot']:assert math.dist(before[n]['p'],after[n]['p'])<.002
    print('Grounded touch crouch',before['hips']['p'][1]-after['hips']['p'][1],floor(),flush=True)
    drag('hips',0,-35,True);assert save()==crouch;grounded()
    # A foot is not a manual pin; on-screen dragging can lift and slide it.
    drag('left_foot',30,-42);lifted=save();grounded();assert floor()['left_foot']>.04,floor()
    drag('left_foot',15,74);landed=save();grounded();assert floor()['left_foot']<.004,floor()
    click('undo');assert save()==lifted;grounded()
    click('redo');assert save()==landed;grounded()
    # Root Y also uses floor constraint, not raw root translation.
    root=page.get_by_role('slider',name='Y',exact=True)
    root.evaluate("(e)=>{e.value=Number(e.value)-.05;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}")
    grounded()
    for n in ['left_foot','right_foot']:assert page.locator('[data-pin='+n+']').get_attribute('aria-pressed')=='false'
    click('groundFeet');assert page.locator('#groundFeet').get_attribute('aria-pressed')=='false'
    drag('hips',0,45);assert min(floor().values())<-.05,floor()
    click('groundFeet');grounded()
    click('orbit');assert not page.locator('#groundFeet').is_visible()
    page.set_viewport_size({'width':834,'height':1194});click('freepose')
    assert page.locator('#groundFeet').is_visible() and page.locator('#groundFeet').get_attribute('aria-pressed')=='false'
    click('groundFeet');grounded();assert not errors,errors
    b.close()
    print('Ground contact real touch: no manual pin, crouch, lift/land, cancel, history, root slider, OFF, snap, portrait PASS.')
