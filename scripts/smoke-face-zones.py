"""Real viewport hover and horizontal pointer drag on GNM surface anchors."""
from workflow_nav import go_tab
import json,math,os,pathlib,io
from PIL import Image
from playwright.sync_api import sync_playwright, expect
data=json.loads(pathlib.Path(os.environ.get('POSEL_FACE_FIXTURE','/tmp/face-fixture.json')).read_text())
assets=pathlib.Path(os.environ.get('GNM_HEAD_ASSETS','/tmp/headAssets'))
runtime=pathlib.Path(os.environ.get('GNM_LITERT_RUNTIME','/tmp/headRuntime/node_modules/@litertjs/core/wasm'))
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
def point(page,kind,key):
    r=page.locator('#canvas canvas').bounding_box()
    fov=33 if kind=='body' else 34
    info=data[kind];c=info['center'];p=info['anchors'][key];tan=math.tan(math.radians(fov/2))
    d=.58 if kind=='body' else max(info['size'][1],info['size'][0]/(r['width']/r['height']))*.63/tan
    scale=r['height']/(2*(c[2]+d-p[2])*tan)
    return r['x']+r['width']/2+(p[0]-c[0])*scale,r['y']+r['height']/2-(p[1]-c[1])*scale
def slider(page,label):return page.get_by_label(label,exact=True)
def value(page,label):return int(slider(page,label).input_value())
def check(page,kind):
    # Every compact visible facial feature is uniquely selectable. The
    # undeformed forehead and spaces outside them remain navigation.
    labels={'right-lid':'Right eyelid','left-lid':'Left eyelid','right-brow':'Right brow','left-brow':'Left brow','right-smile':'Right mouth corner','left-smile':'Left mouth corner','mouth':'Lower lip','pucker':'Upper lip','right-cheek':'Right cheek','left-cheek':'Left cheek','nose':'Nose'}
    legend=page.locator('.face-zone-legend')
    for key,label in labels.items():
        x,y=point(page,kind,key);page.mouse.move(x,y);legend.wait_for(state='visible');assert label in legend.inner_text(),(key,legend.inner_text())
    print(kind,'all eleven actual rendered feature targets resolve individually',flush=True)
    # Hover over actual eye in the rendered model, not over UI slider.
    x,y=point(page,kind,'right-lid');page.mouse.move(20,220);before=page.locator('#canvas canvas').screenshot();page.mouse.move(x,y)
    legend=page.locator('.face-zone-legend');legend.wait_for(state='visible')
    assert 'Right eyelid' in legend.inner_text(),legend.inner_text()
    page.wait_for_timeout(120);after=page.locator('#canvas canvas').screenshot();a=Image.open(io.BytesIO(after)).convert('RGB');b=Image.open(io.BytesIO(before)).convert('RGB');assert sum(1 for px,py in zip(a.getdata(),b.getdata()) if sum(abs(c-d) for c,d in zip(px,py))>25)>100,'visible selected feature shading missing'
    a.save('/tmp/face-hover-'+kind+'.png')
    # Color map and selected target differ; the map can be hidden without disabling drag.
    page.get_by_role('button',name='Show facial zones · ON').click();page.mouse.move(x,y);assert legend.is_visible()
    page.get_by_role('button',name='Show facial zones · OFF').click()
    x,y=point(page,kind,'right-lid')
    page.locator('.face-zone-panel details summary').click()
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+90,y,steps=6);page.mouse.up()
    assert 47<=value(page,'Right eyelid · close')<=53,value(page,'Right eyelid · close')
    assert value(page,'Left eyelid · close')==0
    # Hovering a slider also shows its actual influence, with no mutation.
    slider(page,'Left brow · lift').hover();assert 'Left brow' in legend.inner_text()
    # One pointer gesture is one undo/redo. Body uses existing global history.
    undo='#undo' if kind=='body' else '#manualUndo';redo='#redo' if kind=='body' else '#manualRedo'
    page.locator(undo).click();assert value(page,'Right eyelid · close')==0
    page.locator(redo).click();assert 47<=value(page,'Right eyelid · close')<=53
    # Real touch stream on opposite lid via CDP. No mouse event simulation.
    # Reset before computing anchor projection.
    page.locator(undo).click();
    x,y=point(page,kind,'left-lid');cdp=page.context.new_cdp_session(page)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]})
    for i in range(1,5):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+45*i,'y':y,'id':1}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    assert value(page,'Left eyelid · close')>=95,value(page,'Left eyelid · close')
    assert value(page,'Right eyelid · close')==0
    page.locator(undo).click();x,y=point(page,kind,'left-lid');cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1}]});cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+70,'y':y,'id':1}]});cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel','touchPoints':[]});expect(slider(page,'Left eyelid · close')).to_have_value('0',timeout=3000)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':2}]});cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+180,'y':y,'id':2}]});cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});assert value(page,'Left eyelid · close')>=95
    print(kind,'hover, pointer drag 50%, touch drag 100%, independent opposite eyelid, undo and redo',flush=True)
    page.screenshot(path='/tmp/face-'+kind+'.png')
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,accept_downloads=True)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
    go_tab(page,'detail');page.get_by_role('button',name='Face drag · OFF').click()
    check(page,'body')
    page.locator('[data-tab=pose]').click()
    assert not page.locator('.face-zone-legend').is_visible()
    assert not errors,errors
    if 'head' in data:
        page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
        def route(r):
            name=r.request.url.split('/')[-1].split('?')[0];file=assets/name
            if not file.exists():file=runtime/name
            if file.exists():r.fulfill(path=file,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/javascript' if name.endswith('.js') else 'application/wasm' if name.endswith('.wasm') else 'application/octet-stream'})
            else:r.continue_()
        page.route('https://huggingface.co/**',route);page.route('https://cdn.jsdelivr.net/**',route)
        page.goto(url+'/HeadStudio/');page.locator('#prepare').click();page.wait_for_selector('body[data-ready=true]',timeout=180000)
        page.get_by_role('button',name='Face drag · OFF').click();check(page,'head')
        with page.expect_download() as out:page.locator('#saveHead').click()
        saved=out.value.path().read_bytes();payload=json.loads(saved);assert any(payload['manualExpression'])
        page.locator('#manualReset').click();assert value(page,'Left eyelid · close')==0
        page.locator('#openHead').set_input_files({'name':'Manual.posehead','mimeType':'application/json','buffer':saved})
        page.wait_for_function("document.querySelector('#status').textContent.includes('Fitted head restored')")
        assert value(page,'Left eyelid · close')>=95
        with page.expect_download() as out:page.locator('#saveNOM').click()
        raw=out.value.path().read_bytes();assert raw.startswith(b'Nomad Sculpt')
        print('head manual project reopen and NOM export passed',flush=True)
        assert not errors,errors
    b.close()
