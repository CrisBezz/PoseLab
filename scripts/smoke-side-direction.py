"""Actual iPad-size Match Physique side control after assigning a sheet, in both orientations.

Use the official existing real-rig rendered fixture; mirror only the side photo
for the left-facing pass and verify manual choices survive exported references.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
from PIL import Image, ImageOps
import base64,gzip,io,json,os,re
sample=json.loads(Path('Studio/assets/physique-reference-sample.json').read_text())
front=Image.open(io.BytesIO(base64.b64decode(sample['front']))).convert('RGBA')
side=Image.open(io.BytesIO(base64.b64decode(sample['side']))).convert('RGBA')
def make_sheet(facing):
    image=Image.new('RGBA',(front.width+side.width,max(front.height,side.height)))
    image.paste(front,(0,0));image.paste(side if facing=='right' else ImageOps.mirror(side),(front.width,0));data=io.BytesIO();image.save(data,format='PNG');return data.getvalue()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    context=browser.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
    page.locator('[data-tab=shape]').click();page.get_by_role('button',name='Match physique from photos · beta').click()
    dialog=page.locator('.physique-fit-dialog');direction=dialog.get_by_label('Side reference direction',exact=True);hint=dialog.locator('.fit-direction-bar .fit-side-hint')
    cdp=context.new_cdp_session(page)
    def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':0} for x,y in points]})
    def assert_visible_at_current_scroll():
        r=dialog.bounding_box();d=direction.bounding_box();v=page.viewport_size
        assert d and r and d['height']>=44 and d['y']>=max(0,r['y'])-1 and d['y']+d['height']<=min(v['height'],r['y']+r['height'])+1,(v,d,r)
        assert direction.evaluate("e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return hit===e||e.contains(hit)}")
    def load_sheet(facing):
        dialog.get_by_label('Sheet · Files',exact=True).set_input_files({'name':f'{facing}.png','mimeType':'application/octet-stream','buffer':make_sheet(facing)})
        sheet=page.locator('.turnaround-sheet-dialog');sheet.wait_for(state='visible');canvas=sheet.get_by_label('Draw a reference crop on the turnaround sheet');split=front.width/(front.width+side.width)
        for lo,hi in ((0,split),(split,1)):
            canvas.scroll_into_view_if_needed();page.wait_for_timeout(100)
            r=canvas.bounding_box();x,y=r['x']+r['width']*(lo+.008),r['y']+r['height']*.008;u,v=r['x']+r['width']*(hi-.008),r['y']+r['height']*.992
            touch('touchStart',[(x,y)])
            for k in range(1,5):touch('touchMove',[(x+(u-x)*k/4,y+(v-y)*k/4)])
            touch('touchEnd',[]);
            if not sheet.get_by_role('button',name='Assign crop').is_enabled():
                page.screenshot(path='/tmp/p46-direction-crop-fail.png');print('crop failed',facing,page.viewport_size,r,(x,y,u,v),flush=True)
            sheet.get_by_role('button',name='Assign crop').click()
        sheet.get_by_role('button',name='Use selected references').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Assigned 2 turnaround crops')")
        assert_visible_at_current_scroll()
    def fit(facing):
        # Exercise both explicit opposite direction and Auto, without changing
        # geometry or any reference pixels, then set the intended choice.
        direction.select_option('left' if facing=='right' else 'right');assert 'manual' in hint.inner_text()
        direction.select_option('auto');assert 'manual' not in hint.inner_text()
        direction.select_option(facing);assert hint.inner_text()==f'Facing {facing} (manual).'
        dialog.get_by_label('Character height (cm)').fill(str(sample['height']))
        dialog.get_by_label('Reference pose').select_option(sample['pose'])
        with page.expect_download() as out:dialog.get_by_role('button',name='Save references').click()
        raw=out.value.path().read_bytes();assert json.loads(gzip.decompress(raw))['settings']['side']==facing
        direction.select_option('left' if facing=='right' else 'right')
        dialog.get_by_label('Open reference set').set_input_files({'name':'restored.poselabrefs','mimeType':'application/octet-stream','buffer':raw});page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Reference set restored')")
        assert direction.input_value()==facing and hint.inner_text()==f'Facing {facing} (manual).'
        dialog.get_by_role('button',name='Fit physique',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=120000)
        status=dialog.locator('.fit-status').inner_text();assert dialog.get_by_role('button',name='Apply fitted physique').is_enabled(),status
        final=float(re.search(r'→ ([\d.]+)%',status).group(1));assert final<.5,status
        print(facing,status,flush=True);return final
    load_sheet('right');assert_visible_at_current_scroll();dialog.evaluate('d=>d.scrollTop=d.scrollHeight');assert_visible_at_current_scroll();right=fit('right')
    page.set_viewport_size({'width':834,'height':1194});dialog.evaluate('d=>d.scrollTop=0');page.wait_for_timeout(150);assert_visible_at_current_scroll();load_sheet('left');dialog.evaluate('d=>d.scrollTop=d.scrollHeight');assert_visible_at_current_scroll();left=fit('left')
    assert abs(right-left)<.2,(right,left)
    assert not errors,errors
    print('Side direction remains visible and usable in both iPad orientations after sheet assignment/scroll, Auto and manual settings saved/restored, correct mirrored fit PASS',flush=True)
    browser.close()
