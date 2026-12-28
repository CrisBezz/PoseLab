"""Actual local two-view editing, calibrated match, and refusal with manual landmark diagrams."""
from workflow_nav import go_tab
from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image,ImageDraw
import json, os, subprocess, sys, tempfile
from browser_save import save_text

with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    fixture=root/'points.json'
    subprocess.run(['node','scripts/test-photo-two-view.mjs'],check=True,env={**os.environ,'POSEL_TWO_VIEW_FIXTURE':str(fixture)})
    points=json.loads(fixture.read_text())
    # An explicitly manual diagram drawn from the genuine GNM target used
    # by the numeric proof; no mock detector results or hidden state injection.
    images={}
    for name,size in [('front',(650,500)),('side',(450,500))]:
        img=Image.new('RGB',size,(29,35,43));draw=ImageDraw.Draw(img)
        for point in points[name]:
            x,y=point['x']*size[0],point['y']*size[1]
            draw.ellipse((x-2,y-2,x+2,y+2),fill=(225,221,202))
        images[name]=root/(name+'.png');img.save(images[name])
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
        errors=[];posts=[];external=[]
        page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:posts.append(r.url) if r.method not in ['GET','HEAD','OPTIONS'] else None);page.on('request',lambda r:external.append(r.url) if r.url.startswith('https://') else None)
        page.goto(sys.argv[1] if len(sys.argv)>1 else os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'))
        page.wait_for_selector('body[data-ready=true]',timeout=90000)
        page.get_by_role('button',name='Shape',exact=True).click();page.get_by_text('Proportion sliders',exact=True).click();page.get_by_label('Shoulder Width').fill('1.3')
        initial=save_text(page)
        go_tab(page,'photo')
        def open_manual(name):
            page.locator('#photoFile' if name=='front' else '#sidePhotoFile').set_input_files(str(images[name]))
            page.wait_for_function("document.querySelector('#photoStatus').textContent.startsWith('Detection unavailable')",timeout=180000)
            assert page.locator('#manualPhotoPoints').is_visible()
            page.locator('#manualPhotoPoints').click()
            assert page.locator('#photoEditor').is_visible()
            assert '0 / 33 confident' in page.locator('#photoEditorSummary').inner_text()
        def put_points(name):
            box=page.locator('#photoCanvas').bounding_box()
            for point in points[name]:
                page.locator('#photoPoint').select_option(str(point['id']))
                page.touchscreen.tap(box['x']+box['width']*point['x'],box['y']+box['height']*point['y'])
            assert ('%s / 33 confident'%len(points[name])) in page.locator('#photoEditorSummary').inner_text()
            page.locator('#donePhoto').click()
            assert save_text(page)==initial
        open_manual('front');put_points('front')
        assert page.locator('#matchPhoto').is_disabled(),'Manual single view has no depth'
        open_manual('side');put_points('side')
        assert page.locator('#matchPhoto').is_disabled(),'Side profile sign requires explicit choice'
        page.locator('#sideProfile').select_option('right')
        page.locator('#orientWrists').check();page.locator('#groundPose').uncheck()
        page.locator('#matchPhoto').click()
        status=page.locator('#photoStatus').inner_text();print(status,flush=True)
        assert 'two views: 22/33 shared points' in status and 'joints matched' in status
        fitted=save_text(page);a,b=json.loads(initial),json.loads(fitted)
        assert b['rotations']!=a['rotations'] and b['identity']==a['identity'] and b['expression']==a['expression'] and 'photo' not in b
        # Corrections are independently retained when switching references.
        canvas=page.locator('#photoCanvas');side_before=canvas.evaluate('c=>c.toDataURL()')
        page.locator('#photoFrontView').click();front_before=canvas.evaluate('c=>c.toDataURL()');assert front_before!=side_before
        page.locator('#photoSideView').click();assert canvas.evaluate('c=>c.toDataURL()')==side_before
        # Produce knowingly incompatible vertical alignment. Must not mutate
        # the current pose; no hidden fallback to the single-view matcher.
        page.locator('#expandPhoto').click()
        point=next(x for x in points['side'] if x['id']==25)
        box=canvas.bounding_box();page.locator('#photoPoint').select_option('25')
        page.touchscreen.tap(box['x']+box['width']*point['x'],box['y']+box['height']*(point['y']-.22))
        page.locator('#donePhoto').click();page.locator('#matchPhoto').click()
        assert 'disagree vertically' in page.locator('#photoStatus').inner_text()
        assert save_text(page)==fitted
        page.locator('#undo').click();assert save_text(page)==initial
        page.locator('#redo').click();assert save_text(page)==fitted
        page.locator('#removeSidePhoto').click();assert page.locator('#matchPhoto').is_disabled()
        page.locator('#clearPhoto').click();assert save_text(page)==fitted and not page.locator('#photoCanvas').is_visible()
        assert not errors,errors;assert not posts,posts;assert not external,external
        browser.close()
        print('Actual two-view manual point editor, profile calibration, same-pose fit, refusal, exact Undo/Redo, private references and clear PASS')
