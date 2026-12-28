from playwright.sync_api import sync_playwright
from browser_save import save_text
import json,os
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.get_by_role('button',name='Wave',exact=True).click();pose=json.loads(save_text(page,real=True))
 page.locator('[data-tab=shape]').click();slider=page.get_by_label('Masculine to Feminine physique')
 assert slider.input_value()=='50'
 page.get_by_role('button',name='Masculine',exact=True).click();male=json.loads(save_text(page));assert slider.input_value()=='0'
 page.get_by_role('button',name='Feminine',exact=True).click();female=json.loads(save_text(page));assert slider.input_value()=='100'
 slider.fill('0');assert json.loads(save_text(page))['identity']==male['identity']
 slider.fill('50');neutral=json.loads(save_text(page));assert neutral['identity']==pose['identity'];assert neutral['rotations']==pose['rotations']
 slider.fill('100');assert json.loads(save_text(page))['identity']==female['identity']
 slider.fill('25');text=save_text(page);quarter=json.loads(text)
 assert all(abs(a-(m+n)/2)<1e-6 for a,m,n in zip(quarter['identity'],male['identity'],neutral['identity']));assert quarter['rotations']==pose['rotations'] and quarter['expression']==pose['expression']
 page.locator('#undo').click();assert slider.input_value()=='100';page.locator('#redo').click();assert slider.input_value()=='25'
 # Real slider touch from quarter toward feminine; entire gesture one undo.
 slider.scroll_into_view_if_needed();r=slider.bounding_box();cdp=ctx.new_cdp_session(page);x=r['x']+r['width']*.25;y=r['y']+r['height']/2
 def touch(ty,pts):cdp.send('Input.dispatchTouchEvent',{'type':ty,'touchPoints':[{'x':a,'y':b,'id':1} for a,b in pts]})
 touch('touchStart',[(x,y)])
 for j in range(1,6):touch('touchMove',[(x+r['width']*.5*j/5,y)])
 touch('touchEnd',[]);assert 65<=int(slider.input_value())<=85,slider.input_value()
 page.locator('#undo').click();assert slider.input_value()=='25'
 # Fine-tuning after starter changes actual physique; slider warns before replacing it.
 page.get_by_text('Measurement sliders',exact=True).click();waist=page.get_by_label('Waist width',exact=True);v=float(waist.input_value());waist.fill(format(round(v-1,1),'g'))
 assert 'Custom' in page.locator('.starting-blend p').inner_text()
 page.locator('#undo').click();assert slider.input_value()=='25'
 # Existing file format stores only the actual identity, and restores slider from coefficients.
 page.locator('#projectFile').set_input_files({'name':'Quarter.poselab','mimeType':'application/json','buffer':text.encode()});page.locator('[data-tab=shape]').click()
 assert slider.input_value()=='25';assert json.loads(save_text(page))['identity']==quarter['identity']
 page.locator('#front').click();slider.scroll_into_view_if_needed();page.screenshot(path='/tmp/starting-blend.png')
 assert not errors,errors
 print('P39.1 browser PASS: exact three endpoints, live touch blend, one undo, custom refinement, save/reopen, existing pose/expression.')
 b.close()
