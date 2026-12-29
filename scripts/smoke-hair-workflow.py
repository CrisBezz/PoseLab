"""Actual contextual HairLab guide → gravity → region fill → cards/render workflow.
Existing all-tools browser suites still exercise the older layout and functions."""
from playwright.sync_api import sync_playwright
import json, os, math, pathlib
url=os.environ.get('POSEL_HAIR_WORKFLOW_URL','http://127.0.0.1:8765/HairLab/')
def length(g):
 return sum(math.dist(a,b) for a,b in zip(g['points'],g['points'][1:]))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSEL_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def sel(q):page.locator(q).tap()
 def stage(s):sel('[data-workspace='+s+']')
 def sub(s):sel('[data-page='+s+']')
 def save():
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())
 def range_(id,v):page.locator('#'+id).evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))}',v)
 def pen(points):
  c=page.context.new_cdp_session(page)
  if len(points)==1:points=points*2
  for i,(x,y) in enumerate(points):
   typ='mousePressed' if i==0 else 'mouseReleased' if i==len(points)-1 else 'mouseMoved'
   c.send('Input.dispatchMouseEvent',{'type':typ,'x':x,'y':y,'button':'none' if typ=='mouseMoved' else 'left','buttons':0 if typ=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
  c.detach()
 def no_scroll():
  wh=page.locator('#panel').evaluate('(e)=>[e.scrollHeight,e.clientHeight]')
  assert wh[0]-wh[1]<=6,wh
 assert page.locator('body').get_attribute('data-workspace')=='guides'
 # Browser long-press/drag guard, without suppressing native editable controls.
 guard=page.evaluate('''() => {
  const canvas=document.querySelector('#canvas canvas'),label=document.querySelector('#workflowTitle');
  const trigger=(el,type)=>!el.dispatchEvent(new Event(type,{bubbles:true,cancelable:true}));
  const input=document.createElement('input');input.type='text';document.body.append(input);
  const out={canvasSelect:getComputedStyle(canvas).userSelect,labelSelect:getComputedStyle(label).userSelect,
    context:trigger(canvas,'contextmenu'),select:trigger(label,'selectstart'),drag:trigger(canvas,'dragstart'),
    inputSelect:getComputedStyle(input).userSelect,inputBlocked:trigger(input,'selectstart')};input.remove();return out;
 }''')
 assert guard=={'canvasSelect':'none','labelSelect':'none','context':True,'select':True,'drag':True,'inputSelect':'text','inputBlocked':False},guard
 assert page.locator('#layerRail').is_visible()
 assert save()['guides']==[];no_scroll()
 # Symmetry is reachable from every workspace and remains the same switch.
 assert page.locator('#mirrorDraw').is_visible()
 assert page.locator('#mirrorDraw').inner_text()=='Symmetry: Off'
 stage('hair');tap('mirrorDraw');assert page.locator('#mirrorDraw').get_attribute('aria-pressed')=='true'
 stage('cards');assert page.locator('#mirrorDraw').is_visible()
 stage('render');assert page.locator('#mirrorDraw').inner_text()=='Symmetry: On'
 stage('guides');sub('start');tap('quickDraw')
 if page.locator('#guideOnly').get_attribute('aria-pressed')!='true':tap('guideOnly')
 pen([(535,244)]);paired=save()['guides'];assert len(paired)==2,paired
 assert paired[0]['points'][0][0]*paired[1]['points'][0][0]<0,paired
 tap('undo');assert save()['guides']==[]
 tap('mirrorDraw');assert page.locator('#mirrorDraw').inner_text()=='Symmetry: Off'
 # Crown highlighting, root planting, free drawing, selected guide and real length.
 sel('[data-region=crown]');assert page.locator('#regionPreview').get_attribute('aria-pressed')=='true'
 pen([(508,233)]);a=save();assert len(a['guides'])==1,a['guides'];assert abs(length(a['guides'][0])-.12)<1e-7
 pen([(535,244),(555,250),(578,269),(605,305),(635,345),(645,380)]);c=save();assert len(c['guides'])==2
 second=c['guides'][1];assert second['group']=='Crown'
 # Selected gravity: first guide remains exact; second root and arc preserved.
 tap('quickGravity');page.locator('#settleScope').select_option('selected')
 tap('settleApply');page.wait_for_selector('#loading',state='hidden',timeout=60000)
 d=save();assert d['guides'][0]==c['guides'][0]
 assert d['guides'][1]['points'][0]==second['points'][0]
 assert abs(length(d['guides'][1])-length(second))<1e-6
 assert d['guides'][1]['points']!=second['points'],page.locator('#settleStatus').inner_text()
 tap('undo');assert save()['guides']==c['guides'];tap('redo');assert save()['guides']==d['guides']
 # Selected source copied onto actual indexed region; existing authored guides untouched.
 stage('hair');assert page.locator('#regionFill').is_visible();no_scroll()
 page.locator('#regionSource').select_option('selected');range_('regionCount',30);range_('regionSpacing',8)
 tap('regionFill');filled=save();assert len(filled['guides'])>=20, page.locator('#regionStatus').inner_text()
 assert filled['guides'][:2]==d['guides'];assert len(set(g['id'] for g in filled['guides']))==len(filled['guides'])
 # Collective contact is optional and applies across the entire selected layer,
 # not just the individual batches of eight. Preserve actual roots and Undo.
 stage('guides');sub('settle')
 assert not page.locator('#settleGuideContact').is_checked()
 page.locator('#settleScope').select_option('all')
 range_('settleGravity',0)
 page.locator('#settleGuideContact').check();range_('settleGap',14)
 tap('settleApply');page.wait_for_selector('#loading',state='hidden',timeout=60000)
 assert 'bundle contact pairs' in page.locator('#settleStatus').inner_text()
 spread=save();assert len(spread['guides'])==len(filled['guides'])
 for original,new in zip(filled['guides'],spread['guides']):
  assert original['points'][0]==new['points'][0]
  assert abs(length(original)-length(new))<1e-6
 if spread['guides']!=filled['guides']:
  tap('undo');assert save()['guides']==filled['guides']
 page.locator('#settleGuideContact').uncheck();range_('settleGravity',1)
 stage('hair');sub('fill')
 # Paint a custom surface region and fill only it, from explicit source.
 tap('regionPaint');assert page.locator('#scalpSection').is_visible()
 range_('maskRadius',80);range_('maskStrength',1);page.locator('#maskHideHair').check()
 pen([(437,300),(450,275),(468,265),(474,277)])
 painted=save();assert 'scalpMasks' in painted
 tap('fillPainted');assert page.locator('[data-region=custom]').get_attribute('aria-pressed')=='true'
 page.locator('#regionSource').select_option('selected');range_('regionCount',20);range_('regionSpacing',5)
 tap('regionFill');more=save();assert len(more['guides'])>len(filled['guides']),page.locator('#regionStatus').inner_text()
 assert more['guides'][:len(filled['guides'])]==filled['guides']
 # Stage-specific controls, actual fibre preview and native export; no scroll to next stage.
 stage('cards');assert page.locator('#width').is_visible() and not page.locator('#settleApply').is_visible()
 sub('bake');assert page.locator('#bakeCards').is_visible()
 stage('render');sub('fibre');page.locator('#fibreQuality').select_option('draft')
 page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')",timeout=60000)
 assert page.locator('#renderToggle').get_attribute('aria-pressed')=='true'
 tap('profileViewport')
 page.wait_for_function("document.querySelector('#profileResult').textContent.includes('fps')",timeout=60000)
 assert 'rendered triangles' in page.locator('#profileResult').inner_text()
 assert save()['guides']==more['guides']
 tap('export')
 with page.expect_download() as download:tap('nomTextured')
 assert download.value.path().stat().st_size>50000
 tap('closeExport')
 # Returning to Guides retains fibre display until Guides only is explicitly chosen.
 stage('guides');sub('start');assert page.locator('#renderToggle').get_attribute('aria-pressed')=='true'
 assert page.locator('#guideOnly').get_attribute('aria-pressed')=='false'
 tap('guideShowOnly');assert page.locator('#guideOnly').get_attribute('aria-pressed')=='true'
 tap('guideShowOnly');assert page.locator('#guideOnly').get_attribute('aria-pressed')=='false'
 # Layout on portrait keeps contextual region and guide actions side by side.
 page.set_viewport_size({'width':820,'height':1180})
 page.wait_for_timeout(200)
 assert page.locator('#regionSection').bounding_box()['x']<page.locator('#guideEditSection').bounding_box()['x']
 # Original full inspector remains accessible and can switch back without losing data.
 page.locator('[data-workspace=all]').tap();assert not page.locator('#layerRail').is_visible();assert page.locator('#cardControlSection').is_visible()
 page.locator('[data-workspace=guides]').tap();assert page.locator('#layerRail').is_visible()
 assert save()['guides']==more['guides']
 # A saved custom groom reopens with identical original geometry and chosen render.
 import tempfile
 tmp=pathlib.Path(tempfile.mkdtemp())/'custom.posehair';tmp.write_text(json.dumps(more))
 page.locator('#projectFile').set_input_files(str(tmp));page.wait_for_function("!document.querySelector('#open').disabled",timeout=60000)
 assert save()['guides']==more['guides']
 # The starter library remains available in the new layout, previews real hair,
 # and Start empty is reversible rather than accumulating unused masks.
 sub('library')
 if page.locator('#starterLibrary').get_attribute('open') is None:page.locator('#starterLibrary summary').tap()
 page.locator('[data-artist-style=pixie]').tap();page.wait_for_selector('#loading',state='hidden',timeout=60000)
 starter=save();assert len(starter['guides'])==370
 assert page.locator('#guideOnly').get_attribute('aria-pressed')=='false'
 sub('start');tap('clear');assert save()['guides']==[];tap('undo');assert save()['guides']==starter['guides']
 assert not errors,errors
 print('PASS guide-first actual mobile workflow: planted/free guides, settled selected, indexed region fill',len(filled['guides']),', custom paint fill',len(more['guides']),', card/render, native textured export, portrait, legacy access, exact history.')
 b.close()
