"""Actual mobile-browser exercise of the four artist stages and inline export.

The optional POSEL_MULTI_L3 source runs the same verified real Level 3 import,
but the default check exercises the route and the full character/pose/shape
state without the huge synthetic source on ordinary commits.
"""
from pathlib import Path
import json,os,struct
from playwright.sync_api import sync_playwright
from browser_save import save_text
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda e:e.accept())
 page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 stages=page.locator('[data-stage]')
 assert stages.count()==4 and stages.evaluate_all("els=>els.map(e=>e.dataset.stage)")==['character','shape','pose','export']
 for stage in stages.all():assert stage.bounding_box()['height']>=44
 def stage(name):
  page.locator('[data-stage='+name+']').tap();assert page.locator('body').get_attribute('data-workflow-stage')==name
 def click(id):page.locator('#'+id).click()
 baseline=json.loads(save_text(page,real=True))
 # Character is a freely accessible source chooser, not a reset.
 stage('character');assert 'GNM Body v4' in page.locator('#workflowCharacterName').inner_text();assert 'Level 0' in page.locator('#workflowCharacterInfo').inner_text()
 assert page.locator('#chooseGNM').is_visible() and page.locator('#ownImport').is_visible()
 page.locator('#ownMultiPanel > summary').tap();assert page.locator('#ownMultiSource').is_visible() and 'Levels 1–3' in page.locator('#ownMultiPanel > summary').inner_text()
 assert not page.locator('#ownSetup').is_visible();page.screenshot(path='/tmp/p43-workflow-character.png')
 click('chooseGNM');assert page.locator('body').get_attribute('data-workflow-stage')=='shape'
 assert page.locator('[data-physique=neutral]').is_visible() and not page.get_by_label('Waist width',exact=True).is_visible()
 assert page.locator('[data-tab=attach]').is_visible() and not page.locator('[data-tab=capture]').is_visible()
 click('focusSkeleton');page.locator('.shape-bone-overlay').wait_for(state='visible');assert page.locator('#directDone').is_visible();page.screenshot(path='/tmp/p43-workflow-shape.png')
 stage('pose');assert not page.locator('.shape-bone-overlay').is_visible() and not page.locator('#directDone').is_visible()
 assert page.locator('[data-tab=photo]').is_visible() and page.locator('[data-tab=capture]').is_visible() and not page.locator('[data-tab=attach]').is_visible()
 page.get_by_role('button',name='Wave',exact=True).tap();posed=json.loads(save_text(page));assert posed['identity']==baseline['identity'] and posed['rotations']!=baseline['rotations']
 page.locator('[data-tab=detail]').tap();assert page.get_by_role('button',name='Face drag · OFF').is_visible()
 click('focusFace');assert page.locator('#directDone').is_visible();click('directDone');assert not page.locator('#directDone').is_visible()
 stage('shape');page.locator('[data-tab=detail]').tap();assert page.get_by_text('Face & hand identity',exact=True).count()>0;assert not page.get_by_role('button',name='Face drag · OFF').count()
 stage('pose');page.locator('[data-tab=capture]').tap();assert page.locator('body').get_attribute('data-workflow-tab')=='capture'
 stage('pose');page.locator('[data-tab=photo]').tap();assert page.locator('#photoFile').count()==1
 stage('export');assert page.get_by_role('button',name='Export options · formats, layers & UVs').is_visible()
 page.get_by_role('button',name='Export options · formats, layers & UVs').tap()
 assert page.locator('#panel #exportDialog[open]').is_visible() and page.locator('#nomLayer').is_visible()
 assert page.locator('#undo').is_disabled() and page.locator('#open').is_disabled() and page.locator('#fk').is_disabled()
 page.locator('#nomLayer').check();page.wait_for_selector('#nomPreparedSummary',state='visible')
 page.screenshot(path='/tmp/p43-workflow-export.png')
 with page.expect_download() as dl:click('nom')
 raw=Path(dl.value.path()).read_bytes();version=struct.unpack_from('<I',raw,12)[0];offset,length=struct.unpack_from('<QQ',raw,24);metadata=json.loads(raw[offset:offset+length]);assert version==7 and metadata['meshes'][0]['count_vertex']==37105
 click('closeExport');assert not page.locator('#exportDialog').is_visible()
 stage('character');stage('shape');stage('pose');assert json.loads(save_text(page))==posed
 click('export');assert page.locator('#exportDialog[open]').is_visible() and not page.locator('#panel #exportDialog').count();click('closeExport');assert page.locator('#undo').is_enabled()
 # Portrait iPad keeps a dock beside the viewport; Panel toggle frees full viewport.
 page.set_viewport_size({'width':834,'height':1194});page.wait_for_timeout(250)
 a=page.locator('aside').bounding_box();v=page.locator('#viewport').bounding_box();assert a['x']>=v['x']+v['width']-2
 click('togglePanel');assert not page.locator('aside').is_visible() and page.locator('#viewport').bounding_box()['width']>=830
 click('togglePanel');assert page.locator('aside').is_visible();page.screenshot(path='/tmp/p43-workflow-portrait.png')
 # Optional test of actual verified dense source and the same high-resolution export owner.
 source=os.environ.get('POSEL_MULTI_L3')
 if source:
  stage('character');page.locator('#ownMultiPanel > summary').click() if not page.locator('#ownMultiPanel').evaluate('e=>e.open') else None
  page.locator('#ownMultiFile').set_input_files(source);click('ownMultiOpen')
  page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Verified Level 3')",timeout=360000)
  assert 'Level 3' in page.locator('#workflowCharacterInfo').inner_text() and '2,368,763' in page.locator('#workflowCharacterInfo').inner_text()
  stage('pose');page.get_by_role('button',name='Stride',exact=True).tap();stage('export');page.get_by_role('button',name='Export options · formats, layers & UVs').tap();page.wait_for_selector('#nomPreparedSummary',state='visible',timeout=360000)
  assert page.locator('#obj').is_disabled() and '2,368,763' in page.locator('#nomPreparedCounts').inner_text()
  click('closeExport')
 assert not errors,errors
 print('Four stage navigation, current character, mode cleanup, contextual controls, inline native export, exact project retention and portrait panel toggle passed.')
 b.close()
