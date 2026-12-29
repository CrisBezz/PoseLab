"""H21 mobile Pencil tap/drop, free path, guide-only, direct length and node merge."""
import os,json,math,gzip,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def mode(m):page.locator('[data-mode='+m+']').tap()
 def open_(id):page.locator('#'+id).evaluate('(el)=>el.open=true')
 def save():
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())
 def ready():page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')&&!document.querySelector('#captureStudio').disabled",timeout=60000)
 def pen(points,snap=False):
  c=page.context.new_cdp_session(page)
  def send(t,x,y):c.send('Input.dispatchMouseEvent',{'type':t,'x':x,'y':y,'button':'none' if t=='mouseMoved' else 'left','buttons':0 if t=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
  send('mousePressed',*points[0])
  for pt in points[1:]:send('mouseMoved',*pt)
  if snap:assert 'Snap' in page.locator('#hint').inner_text()
  send('mouseReleased',*points[-1]);c.detach()
 def length(g):return sum(math.dist(a,b) for a,b in zip(g['points'],g['points'][1:]))
 open_('studioTools');tap('clear');tap('front');tap('guideOnly')
 page.locator('#newGuideLength').fill('6');mode('draw');pen([(415,220)])
 planted=save();assert len(planted['guides'])==1, page.locator('#hint').inner_text()
 g=planted['guides'][0];assert len(g['points'])==3 and abs(length(g)-.06)<1e-8
 # Input a genuine new selected length and preserve root and point count.
 fld=page.locator('#selectedGuideLength');fld.fill('20');fld.dispatch_event('change')
 longer=save();lg=longer['guides'][0];assert abs(length(lg)-.2)<1e-8 and lg['points'][0]==g['points'][0] and len(lg['points'])==3
 tap('undo');assert save()['guides']==planted['guides'];tap('redo');assert save()['guides']==longer['guides']
 # Actual camera projection: front view, original head bounds, orthographic scale.
 data=struct.unpack_from('<'+str(17821*3)+'f',gzip.decompress(Path('HairLab/gnm-head.bin.gz').read_bytes()))
 mins=[min(data[i::3]) for i in range(3)];maxs=[max(data[i::3]) for i in range(3)]
 ctr=[(a+b)/2 for a,b in zip(mins,maxs)];bb=page.locator('#canvas canvas').bounding_box()
 span=max(maxs[1]-mins[1],(maxs[0]-mins[0])/max(.7,bb['width']/bb['height']))*1.3
 def project(pt):return (bb['x']+bb['width']/2+(pt[0]-ctr[0])*bb['height']/span,bb['y']+bb['height']/2-(pt[1]-ctr[1])*bb['height']/span)
 # Merge point 2 onto point 1; choose a shorter guide if it is too tall for viewport.
 tap('undo');g=save()['guides'][0];a,bp=map(project,g['points'][1:])
 assert all(0<=pt[0]<=bb['width'] and bb['y']+55<=pt[1]<bb['y']+bb['height']-70 for pt in (a,bp)),(a,bp,bb)
 mode('edit');pen([bp,a],snap=True)
 merged=save()['guides'][0];assert merged['points']==g['points'][:2]
 tap('undo');assert save()['guides'][0]==g
 # Soft selection: actual Pencil drag from a tip moves middle by smooth falloff,
 # and never changes the root, node count or other guides. Undo restores exactly.
 slider=page.locator('#softGuide');slider.fill('100')
 assert page.locator('#softGuideOut').inner_text()=='100%'
 pen([bp,(bp[0]+35,bp[1]-5)])
 soft=save()['guides'][0]
 assert soft['points'][0]==g['points'][0] and len(soft['points'])==3
 tip_delta=math.dist(soft['points'][2],g['points'][2])
 middle_delta=math.dist(soft['points'][1],g['points'][1])
 assert tip_delta>.005 and abs(middle_delta/tip_delta-.5)<1e-6,(tip_delta,middle_delta)
 tap('undo');assert save()['guides'][0]==g
 tap('redo');assert save()['guides'][0]==soft
 tap('undo');assert save()['guides'][0]==g
 slider.fill('0')
 # Plant neighboring and distant paths through the actual selected-guide workflow.
 mode('draw');pen([(430,230)])
 baseline=save()['guides'];assert len(baseline)==2
 primary=baseline[-1];other=baseline[0]
 bp=project(primary['points'][-1])
 mode('edit');slider.fill('100')
 page.locator('#softGuideScope').select_option('layer')
 page.locator('#softGuideRadius').fill('40')
 pen([bp,(bp[0]+24,bp[1]-5)])
 moved=save()['guides']
 assert len(moved)==len(baseline)
 assert all(a['points'][0]==b['points'][0] for a,b in zip(moved,baseline))
 assert all(a['points']!=b['points'] for a,b in zip(moved,baseline)),(baseline,moved)
 tip_delta=math.dist(moved[1]['points'][-1],primary['points'][-1])
 other_delta=math.dist(moved[0]['points'][-1],other['points'][-1])
 assert 0<other_delta<tip_delta
 tap('undo');assert save()['guides']==baseline
 tap('redo');assert save()['guides']==moved
 tap('undo');assert save()['guides']==baseline
 tap('undo');assert save()['guides']==[g]
 assert not errors,errors
 print('PASS H25 actual Pencil edit weighted two guides, fixed roots, exact Undo/Redo, H23 single guide+merge protected')
 # Default guide-first workspace and real multi-guide regional population.
 page.goto(os.environ.get('POSEL_HAIR_WORKFLOW_URL','http://127.0.0.1:8765/HairLab/'))
 page.wait_for_selector('#loading',state='hidden',timeout=60000)
 tap('front');page.locator('#newGuideLength').fill('4');pen([(508,233)])
 first=save()['guides'];assert len(first)==1
 tap('quickFill');page.locator('#regionSource').select_option('selected')
 page.locator('#regionCount').fill('30');tap('regionFill')
 many=save()['guides'];assert len(many)>=20
 page.locator('[data-workspace=guides]').tap();tap('guideShowOnly');tap('quickEdit')
 page.locator('#softGuide').fill('100');page.locator('#softGuideScope').select_option('all');page.locator('#softGuideRadius').fill('40')
 bb=page.locator('#canvas canvas').bounding_box();span=max(maxs[1]-mins[1],(maxs[0]-mins[0])/max(.7,bb['width']/bb['height']))*1.3
 # Guide is selected from the original source and its tip may run above the viewport;
 # use its middle point in the visible canvas.
 target=project(first[0]['points'][-1])
 pen([target,(target[0]+20,target[1]),(target[0]+35,target[1]-5)])
 changed=save()['guides'];affected=sum(a['points']!=b['points'] for a,b in zip(many,changed))
 assert affected>=10,(affected,target,bb,page.locator('#hint').inner_text())
 assert all(a['points'][0]==b['points'][0] for a,b in zip(many,changed))
 tap('undo');assert save()['guides']==many
 assert not errors,errors
 print('PASS default workflow, actual regional population and',affected,'simultaneous guide edits')
 b.close()
