"""iPad-sized Chromium: actual viewport gestures, exported mesh bytes and portable project."""
from playwright.sync_api import sync_playwright
import json, pathlib, os, struct, sys
base=os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/')
out=pathlib.Path('/tmp/hairlab-smoke');out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(base);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 stats=lambda:page.locator('#stats').inner_text()
 assert '85 visible / 85 cards' in stats(),stats()
 assert page.locator('#headName').inner_text().startswith('GNM Body v4')
 def save(name):
  with page.expect_download() as d:page.locator('#save').click()
  p=out/(name+'.posehair');d.value.save_as(p);return json.loads(p.read_text())
 def mode(name):page.locator('[data-mode='+name+']').click()
 def pen(points,cancel=False):
  c=page.context.new_cdp_session(page)
  for i,(x,y) in enumerate(points):
   c.send('Input.dispatchMouseEvent',{'type':'mousePressed' if not i else 'mouseMoved','x':x,'y':y,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen'})
  if cancel:page.evaluate("window.dispatchEvent(new Event('blur'))")
  x,y=points[-1];c.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':x,'y':y,'button':'left','buttons':0,'clickCount':1,'pointerType':'pen'})
  c.detach()
 def finger(points):
  c=page.context.new_cdp_session(page)
  for i,(x,y) in enumerate(points):c.send('Input.dispatchTouchEvent',{'type':'touchStart' if not i else 'touchMove','touchPoints':[{'x':x,'y':y,'id':1}]})
  c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});c.detach()
 def view_image():
  page.wait_for_timeout(180)
  return page.locator('#canvas canvas').screenshot()
 # Actual mesh gallery and one-step history.
 start=save('initial')
 page.locator('[data-style=bob]').click();bob=save('bob');assert len(bob['guides'])>30 and bob['guides']!=start['guides']
 page.locator('#undo').click();assert save('undo')['guides']==start['guides'];page.locator('#redo').click();assert save('redo')['guides']==bob['guides']
 page.locator('[data-style=sweep]').click();assert save('sweep')['guides']!=bob['guides']
 page.locator('#clear').click();assert '0 visible' in stats()
 # Real CDP pen stroke starts on genuine visible head.
 mode('draw')
 # Finger always orbits in Draw, even when started on actual scalp.
 initial=save('finger-before');image=view_image()
 finger([(415,176),(460,200),(515,212)])
 assert save('finger-after')==initial and view_image()!=image
 assert page.locator('[data-mode=draw]').get_attribute('aria-pressed')=='true'
 page.locator('#front').click()
 # Pencil starting in clear background orbits and remains navigation even
 # when crossing the head. A genuine scalp start can extend off the head.
 image=view_image();pen([(100,260),(200,270),(415,176)])
 assert save('pen-background')==initial and view_image()!=image
 page.locator('#front').click()
 pen([(415,176),(424,178),(435,186),(447,197),(458,214),(470,228),(490,240),(509,232)])
 assert '1 visible / 1 cards' in stats(),stats()
 g=save('draw')['guides'][0];assert len(g['points'])>=3
 # Editable real width and segments; one history transaction.
 page.locator('#width').fill('0.065');page.locator('#width').dispatch_event('change')
 page.locator('#segments').fill('24');page.locator('#segments').dispatch_event('change')
 assert '48 quads' in stats(),stats()
 adjusted=save('adjusted')['guides'][0];assert adjusted['segments']==24 and abs(adjusted['width']-.065)<1e-6
 page.locator('#undo').click();assert save('undo-segments')['guides'][0]['segments']==g['segments'];page.locator('#redo').click()
 # Direct edit of last visible guide point in screen plane.
 mode('edit');pen([(509,232),(522,222),(536,210),(545,197)])
 edited=save('edited')['guides'][0];assert edited['points']!=adjusted['points'],(edited,adjusted)
 assert edited['points'][0]==adjusted['points'][0]
 # Soft brush comb and smooth retain root, change real path.
 mode('comb');pen([(446,205),(454,209),(482,223),(504,241),(520,254)])
 combed=save('combed')['guides'][0];assert combed['points']!=edited['points'] and combed['points'][0]==edited['points'][0]
 mode('smooth');pen([(430,194),(445,207),(470,224),(480,230)])
 smoothed=save('smoothed')['guides'][0];assert smoothed['points']!=combed['points'] and smoothed['points'][0]==combed['points'][0] and smoothed['points'][-1]==combed['points'][-1]
 # Finger and background Pencil do not modify hair in any grooming mode.
 for tool in ['select','edit','comb','smooth']:
  mode(tool);page.locator('#front').click();state=save('nav-'+tool);image=view_image()
  finger([(415,176),(470,215),(510,230)])
  assert save('finger-'+tool)==state and view_image()!=image,tool
  page.locator('#front').click();image=view_image()
  pen([(100,260),(170,280),(240,290)])
  assert save('background-'+tool)==state and view_image()!=image,tool
 # Mirror/duplicate/distribute are actual distinct roots.
 page.locator('#mirror').click();m=save('mirrored');assert len(m['guides'])==2 and m['guides'][0]['points'][0]!=m['guides'][1]['points'][0]
 page.locator('#duplicate').click();assert len(save('duplicated')['guides'])==3
 page.locator('#distribute').click();d=save('distributed');assert len(d['guides'])>3
 assert len(set(tuple(h['points'][0]) for h in d['guides']))==len(d['guides'])
 page.locator('#cardGroup').select_option('Back');grouped=save('grouped');assert any(g['group']=='Back' for g in grouped['guides'])
 page.locator('[data-eye=Back]').click();hidden=save('hidden');assert 'Back' in hidden['hidden']
 # Roundtrip, topology counts and exact positions from the browser exporters.
 page.locator('#projectFile').set_input_files(str(out/'hidden.posehair'));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')")
 assert save('reopen')==hidden
 visible=[g for g in hidden['guides'] if g['group'] not in hidden['hidden']]
 expected=sum(2*g['segments'] for g in visible)
 page.locator('#export').click()
 for key in ['obj','nom','glb']:
  with page.expect_download() as d:page.locator('#'+key).click()
  path=out/('cards.'+key);d.value.save_as(path)
  if key=='obj':assert len([x for x in path.read_text().splitlines() if x.startswith('f ') and len(x.split())==5])==expected
  elif key=='nom':
   data=path.read_bytes();length=struct.unpack_from('<Q',data,32)[0];m=json.loads(data[72:72+length])['meshes'][0];assert m['count_face']==expected and m['count_uv']==m['count_vertex']
  else:
   data=path.read_bytes();assert data[:4]==b'glTF';size=struct.unpack_from('<I',data,12)[0];j=json.loads(data[20:20+size]);assert sum(j['accessors'][x['indices']]['count'] for x in j['meshes'][0]['primitives'])==expected*6
 page.locator('#closeExport').click()
 # Symmetric draw, cancellation, camera and portrait.
 page.locator('#clear').click();page.locator('#front').click();page.locator('#mirrorDraw').click();mode('draw')
 pen([(395,175),(383,192),(364,220),(343,250)])
 assert '2 visible / 2 cards' in stats(),stats()
 before=save('symmetry');pen([(459,176),(490,191),(535,211)],cancel=True);assert save('cancel')==before
 # Multi-finger tap calls one undo/redo with no stray stroke.
 def chord(n):
  c=page.context.new_cdp_session(page)
  pts=[{'x':280+42*i,'y':440,'id':i+1} for i in range(n)]
  c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':pts})
  c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});c.detach()
 chord(2);assert '0 visible' in stats(),stats()
 chord(3);assert save('chord-redo')==before
 # A two-finger pan/pinch in grooming mode must not modify cards.
 c=page.context.new_cdp_session(page)
 c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':320,'y':455,'id':1},{'x':550,'y':455,'id':2}]})
 c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':310,'y':475,'id':1},{'x':580,'y':475,'id':2}]})
 c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});c.detach()
 assert save('navigation')==before
 mode('view');page.locator('#side').click();page.locator('#wire').click();page.locator('#panelToggle').click();page.locator('#panelToggle').click()
 page.set_viewport_size({'width':820,'height':1180});page.wait_for_timeout(400);page.screenshot(path=str(out/'portrait.png'));assert page.locator('#modes').is_visible()
 # Optional genuine Head Studio fixture from its existing verified model tests.
 fit=os.environ.get('POSEL_HAIR_HEAD_FIXTURE')
 if fit:
  page.locator('#headTools summary').click();page.locator('#headFile').set_input_files(fit)
  page.wait_for_function("document.querySelector('#headName').textContent.startsWith('Fitted GNM Head')")
  page.locator('[data-style=bob]').click();fitted=save('fitted');assert json.loads(fitted['head'])['format']=='PoseLab fitted head mesh' and len(fitted['guides'])>30
  page.locator('#projectFile').set_input_files(str(out/'fitted.posehair'));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')")
  assert save('fitted-reopen')==fitted
  # Existing same-origin handoff reader accepts the same authentic Head Studio pack.
  page.evaluate("async raw=>{const m=await import('../Studio/head-transfer.js?v=P13.1');await m.writeHeadHandoff(raw)}",fitted['head'])
  page.locator('#latestHead').click();page.wait_for_function("document.querySelector('#stats').textContent.startsWith('0 visible')")
  page.locator('[data-style=bob]').click();assert save('latest')['head']==fitted['head']
 assert not errors,errors
 print('PASS HairLab actual mobile viewport draw/edit/comb/smooth, symmetry, distribution, group visibility, Undo/Redo, project roundtrip, OBJ/NOM/GLB geometry, portrait'+(', verified fitted head' if fit else ''))
 b.close()
