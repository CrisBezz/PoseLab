"""All Detail modes present, active mesh influence and exact slider/gesture parity."""
import json,math,os,pathlib
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import io
fixture=json.loads(pathlib.Path(os.environ.get('POSEL_DETAIL_PCA_FIXTURE','/tmp/detail-pca-fixture.json')).read_text())
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
groups={'face-identity':('Face identity',24), 'hand-identity':('Hand identity',8),'expression-modes':('Expression modes',43)}
def point(page,key):
    r=page.locator('#canvas canvas').bounding_box();f=fixture[key];c=f['center'];q=f['point']
    scale=r['height']/(2*(c[2]+f['dist']-q[2])*math.tan(math.radians(33/2)))
    return r['x']+r['width']/2+(q[0]-c[0])*scale,r['y']+r['height']/2-(q[1]-c[1])*scale
def save(page):
    with page.expect_download() as out:page.locator('#save').click()
    p=json.loads(out.value.path().read_bytes())
    return {k:p[k] for k in ['identity','expression','rotations','translation']}
def assert_only_change(before,after,key,value):
    f=fixture[key];field=f['field'];index=f['index']
    for k in before:
        for i,a in enumerate(before[k]):
            b=after[k][i]
            assert abs(b-(value if k==field and i==index else a))<1e-6,(key,k,i,a,b)
def check(page,key):
    name,count=groups[key];f=fixture[key]
    group=page.locator(f'details[data-pca-group="{key}"]')
    if group.get_attribute('open') is None:group.locator('summary').click()
    picker=group.get_by_label(name+' mode',exact=True);slider=group.get_by_label(f['label'],exact=True)
    assert picker.locator('option').count()==count
    assert set(picker.locator('option').all_text_contents())==set(group.locator('input[type=range]').evaluate_all('(els)=>els.map(e=>e.getAttribute("aria-label"))'))
    picker.select_option(f['field']+':'+str(f['index']))
    group.get_by_role('button',name='Viewport drag · OFF').click()
    assert group.get_by_role('button',name='Viewport drag · ON').is_visible()
    assert all(page.locator(f'details[data-pca-group="{k}"] button:has-text("Viewport drag · OFF")').count()==1 for k in groups if k!=key)
    assert abs(float(slider.input_value()))<1e-7
    assert picker.input_value()==f['field']+':'+str(f['index'])
    page.wait_for_timeout(120)
    # Compare rendered color map with the same frame and unchanged geometry.
    canvas=page.locator('#canvas canvas');colored=Image.open(io.BytesIO(canvas.screenshot())).convert('RGB')
    group.get_by_role('button',name='Viewport drag · ON').click();page.wait_for_timeout(120)
    plain=Image.open(io.BytesIO(canvas.screenshot())).convert('RGB')
    assert ImageChops.difference(colored,plain).getbbox(),'No viewport color difference'
    group.get_by_role('button',name='Viewport drag · OFF').click()
    before=save(page)
    x,y=point(page,key);page.mouse.move(x,y)
    legend=page.locator('.pca-zone-legend');legend.wait_for(state='visible')
    assert f['label'] in legend.inner_text(),legend.inner_text()
    page.mouse.down();page.mouse.move(x+30,y,steps=5);page.mouse.up()
    v=float(slider.input_value());assert .9<=v<=1.1,(key,v)
    assert_only_change(before,save(page),key,v)
    page.locator('#undo').click();assert abs(float(slider.input_value()))<1e-7
    page.locator('#redo').click();assert abs(float(slider.input_value())-v)<1e-6
    page.locator('#undo').click();assert abs(float(slider.input_value()))<1e-7
    # Touch with native CDP, then cancel; a fresh touch must still work.
    x,y=point(page,key);cdp=page.context.new_cdp_session(page)
    def touch(kind,dx=0):
        points=[] if kind in ['touchCancel','touchEnd'] else [{'x':x+dx,'y':y,'id':1}]
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
    touch('touchStart');touch('touchMove',-18);touch('touchCancel');assert abs(float(slider.input_value()))<1e-7
    touch('touchStart');touch('touchMove',-18);touch('touchEnd')
    v=float(slider.input_value());assert -.7<=v<=-.5,(key,v);assert_only_change(before,save(page),key,v)
    page.locator('#undo').click();assert abs(float(slider.input_value()))<1e-7
    # Existing raw slider hover highlights a specific overlapping mode, no
    # automatic ambiguous anatomical assignment or change of coefficients.
    if group.get_attribute('open') is None:group.locator('summary').click()
    first=group.locator('input[type=range]').first;first.hover()
    assert picker.input_value()==group.locator('option').first.get_attribute('value')
    assert save(page)==before
    group.get_by_role('button',name='Viewport drag · ON').click()
    print(name,count,'modes, actual selected colored mesh drag, coefficient-only state parity, Undo/Redo, touch cancel and repeat, raw slider hover selection',flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
    page.locator('[data-tab=detail]').click()
    # Start without rig nodes so the color overlay screenshot comparison is
    # not merely the rig hiding. The rig is independently restored below.
    if page.locator('#bones').get_attribute('aria-pressed')=='true':page.locator('#bones').click()
    for key in groups:check(page,key)
    # Mutual exclusion: semantic face posing and raw PCA are not competing
    # pointer owners. Leaving Detail releases the mode.
    page.get_by_role('button',name='Face drag · OFF').click()
    group=page.locator('details[data-pca-group="expression-modes"]')
    group.get_by_role('button',name='Viewport drag · OFF').click()
    assert page.get_by_role('button',name='Face drag · OFF').is_visible()
    page.locator('[data-tab=pose]').click();page.locator('[data-tab=detail]').click()
    assert group.get_by_role('button',name='Viewport drag · OFF').is_visible()
    assert not errors,errors
    print('Semantic Face drag and raw Detail mode mutually exclusive; leaving Detail releases pointer owner.',flush=True)
    b.close()
