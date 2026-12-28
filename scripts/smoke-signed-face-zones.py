"""Actual real-mesh negative facial preset refinement in Body and Head."""
from workflow_nav import go_tab
import json,math,os,pathlib
from playwright.sync_api import sync_playwright
data=json.loads(pathlib.Path(os.environ.get('POSEL_FACE_FIXTURE','/tmp/face-fixture.json')).read_text())
assets=pathlib.Path(os.environ.get('GNM_HEAD_ASSETS','/tmp/headAssets'))
runtime=pathlib.Path(os.environ.get('GNM_LITERT_RUNTIME','/tmp/headRuntime/node_modules/@litertjs/core/wasm'))
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
def point(page,kind,key):
    r=page.locator('#canvas canvas').bounding_box();fov=33 if kind=='body' else 34
    info=data[kind];c=info['center'];p=info['anchors'][key];tan=math.tan(math.radians(fov/2))
    d=.58 if kind=='body' else max(info['size'][1],info['size'][0]/(r['width']/r['height']))*.63/tan
    scale=r['height']/(2*(c[2]+d-p[2])*tan)
    return r['x']+r['width']/2+(p[0]-c[0])*scale,r['y']+r['height']/2-(p[1]-c[1])*scale
def check(page,kind):
    panel=page.locator('.face-zone-panel');toggle=page.get_by_role('button',name='Opposite direction · OFF')
    page.get_by_role('button',name='Face drag · OFF').click()
    page.locator('[data-expression-preset=angry]').click()
    panel.locator('details summary').click()
    input=page.get_by_label('Left brow · lift',exact=True);mouth=page.get_by_label('Lower lip · mouth open',exact=True)
    undo=page.locator('#undo' if kind=='body' else '#manualUndo');redo=page.locator('#redo' if kind=='body' else '#manualRedo')
    prior=int(input.input_value());assert -50<prior<-35,prior
    assert int(input.get_attribute('min'))<=prior<0
    # Actual surface hover, touch-down and tiny drag: previous negative value
    # must be the start, not clamped to a neutral zero then abruptly positive.
    page.get_by_label('Facial zone picker').select_option('left-brow')
    x,y=point(page,kind,'left-brow');page.mouse.move(x,y)
    legend=page.locator('.face-zone-legend');legend.wait_for(state='visible');assert 'Left brow' in legend.inner_text()
    page.mouse.down();assert int(input.input_value())==prior
    page.mouse.move(x+18,y,steps=4);page.mouse.up()
    result=int(input.input_value());assert prior+7<=result<=prior+13 and result<0,(prior,result)
    undo.click();assert int(input.input_value())==prior
    redo.click();assert int(input.input_value())==result
    # Genuine touch stream, not a synthetic mouse alias. Another tiny drag
    # continues from the signed current value; Undo returns to that value.
    x,y=point(page,kind,'left-brow');cdp=page.context.new_cdp_session(page)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
    for dx in [3,6,9]:cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx,'y':y,'id':1}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    touched=int(input.input_value());assert result+3<=touched<=result+7 and touched<0,(result,touched)
    undo.click();assert int(input.input_value())==result
    # OFF cannot extend the existing negative value; touching and returning
    # to the start does not create a deformation or alter the saved value.
    x,y=point(page,kind,'left-brow');page.mouse.move(x,y);page.mouse.down();page.mouse.move(x-20,y,steps=4);page.mouse.up()
    assert int(input.input_value())==result
    toggle.click();assert int(input.get_attribute('min'))==-55
    if not input.is_visible():panel.locator('details summary').click()
    input.fill('-55');assert -56<=int(input.input_value())<=-54
    page.get_by_role('button',name='Opposite direction · ON').click();assert int(input.input_value())<=-54
    # Existing negative mouth aperture may be recovered, but never extended.
    page.locator('[data-expression-preset=neutral]').click()
    page.get_by_role('button',name='Opposite direction · OFF').click()
    assert int(mouth.get_attribute('min'))==0
    if not mouth.is_visible():panel.locator('details summary').click()
    mouth.fill('60');assert 59<=int(mouth.input_value())<=61
    eyelid=page.get_by_label('Left eyelid · close',exact=True);assert int(eyelid.get_attribute('min'))==-18
    eyelid.fill('-18');assert int(eyelid.input_value())==-18
    page.get_by_role('button',name='Opposite direction · ON').click();assert int(eyelid.input_value())==-18
    eyelid.fill('-8');assert int(eyelid.input_value())==-8
    print(kind,'real negative angry brow drag moved',prior,'→',result,'without jumping; actual touch +5%, Undo/Redo, bounded OFF/ON, mouth positive and eyelid reverse passed',flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,accept_downloads=True)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000);go_tab(page,'detail');check(page,'body')
    page.locator('[data-tab=shape]').click();assert not page.get_by_role('button',name='Opposite direction · OFF').count();assert not errors,errors
    if 'head' in data:
        page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
        def route(r):
            name=r.request.url.split('/')[-1].split('?')[0];file=assets/name
            if not file.exists():file=runtime/name
            if file.exists():r.fulfill(path=file,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/javascript' if name.endswith('.js') else 'application/wasm' if name.endswith('.wasm') else 'application/octet-stream'})
            else:r.continue_()
        page.route('https://huggingface.co/**',route);page.route('https://cdn.jsdelivr.net/**',route)
        page.goto(url+'/HeadStudio/');page.locator('#prepare').click();page.wait_for_function("document.body.dataset.ready==='true'||document.querySelector('#status').textContent.startsWith('Could not load')",timeout=180000)
        assert page.locator('body').get_attribute('data-ready')=='true',page.locator('#status').inner_text()
        check(page,'head')
        page.locator('#manualReset').click();page.locator('#photos').set_input_files(str(assets/'image_01.jpg'))
        page.wait_for_function("document.querySelector('#status').textContent.includes('1 photo(s) ready')",timeout=90000);page.locator('#fit').click()
        page.wait_for_function("document.querySelector('#status').textContent.includes('Fit ready')",timeout=180000)
        def nom():
            with page.expect_download() as out:page.locator('#saveNOM').click()
            return out.value.path().read_bytes()
        prior=nom()
        rows=page.locator('.face-zone-panel details input')
        negative=next((r for r in rows.all() if int(r.input_value())<-5),None)
        row=negative if negative is not None else page.get_by_label('Left brow · lift',exact=True)
        old=int(row.input_value());target=old+5 if old<=95 else old-5;row.fill(str(target));assert abs(int(row.input_value())-target)<=1;assert nom()!=prior
        page.locator('#manualUndo').click();assert nom()==prior
        page.locator('#manualRedo').click();assert nom()!=prior
        page.locator('#manualReset').click();assert nom()==prior
        print('Real fitted photo '+('negative ' if negative is not None else '(no strongly negative zones) ')+'coefficient adjusted gradually; native NOM exact after Undo and Return to photo',flush=True)
        assert not errors,errors
    b.close()
