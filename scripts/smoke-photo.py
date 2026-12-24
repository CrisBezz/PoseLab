"""Actual browser MediaPipe inference using upstream versioned assets and public test photo."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import hashlib, json, os, sys, tempfile, urllib.request
PHOTO='https://storage.googleapis.com/mediapipe-assets/pose.jpg'
def download(url,path,sha=None):
 if not path.exists():
  with urllib.request.urlopen(url,timeout=90) as r:path.write_bytes(r.read())
 if sha:assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
 return path
with tempfile.TemporaryDirectory() as dest:
 tmp=Path(dest)
 sample=download(PHOTO,tmp/'pose.jpg','c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b')
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
  errors=[];posts=[];external=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:posts.append(r.url) if r.method not in ['GET','HEAD','OPTIONS'] else None);page.on('request',lambda r:external.append(r.url) if r.url.startswith('https://') else None)
  page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
  page.wait_for_selector('body[data-ready=true]',timeout=90000)
  def save():
   with page.expect_download() as d:page.locator('#save').click()
   return json.loads(Path(d.value.path()).read_text())
  page.get_by_role('button',name='Shape',exact=True).click();page.get_by_label('Shoulder Width').fill('1.3')
  initial=save()
  page.get_by_role('button',name='Photo',exact=True).click()
  page.locator('#photoFile').set_input_files(str(sample))
  try:page.wait_for_function("document.querySelector('#photoStatus').textContent.startsWith('Person detected') || document.querySelector('#photoStatus').textContent.startsWith('Detection unavailable')",timeout=180000)
  except Exception:print('Photo status:',page.locator('#photoStatus').inner_text());raise
  print('Photo status:',page.locator('#photoStatus').inner_text());print(page.locator('#landmarkSummary').inner_text())
  assert 'Person detected' in page.locator('#photoStatus').inner_text()
  page.locator('#matchPhoto').click()
  assert 'joints matched' in page.locator('#photoStatus').inner_text(),page.locator('#photoStatus').inner_text()
  fitted=save();assert fitted['identity']==initial['identity'] and fitted['expression']==initial['expression'];assert fitted['rotations']!=initial['rotations']
  page.screenshot(path='/tmp/poselab-photo-fit.png')
  page.locator('#undo').click();assert save()==initial
  page.locator('#redo').click();assert save()==fitted
  # Open actual full-screen editor; one canvas and shared point data.
  canvas=page.locator('#photoCanvas');canvas.scroll_into_view_if_needed();small=canvas.bounding_box()
  before=canvas.evaluate('c=>c.toDataURL()')
  page.locator('#expandPhoto').click()
  assert page.locator('#photoEditor').is_visible()
  assert page.locator('#photoEditorStage #photoCanvas').count()==1
  box=canvas.bounding_box()
  def check_layout(box):
   actual=canvas.evaluate('c=>c.width/c.height')
   assert abs(box['width']/box['height']-actual)<.02,(box,actual)
   assert box['width']*box['height']>small['width']*small['height']*2
   done=page.locator('#donePhoto').bounding_box()
   vp=page.viewport_size
   assert box['x']>=0 and box['y']>=0 and box['x']+box['width']<=vp['width']+1 and box['y']+box['height']<=vp['height']+1
   assert done['y']>=0 and done['y']+done['height']<=vp['height']
  check_layout(box)
  page.screenshot(path='/tmp/poselab-photo-editor.png')
  # Actual touch drag at an elbow in the public sample. Use CDP rather
  # than synthetic DOM events so real pointer capture is exercised.
  cdp=page.context.new_cdp_session(page)
  for x,y in [(.36,.48),(.65,.48),(.45,.48),(.55,.48),(.33,.47),(.66,.47)]:
   cx=round(box['x']+box['width']*x);cy=round(box['y']+box['height']*y)
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx,'y':cy}]})
   cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx,'y':cy-36}]})
   cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
   if '0 adjusted' not in page.locator('#photoEditorSummary').inner_text():break
  assert '0 adjusted' not in page.locator('#photoEditorSummary').inner_text()
  edited=canvas.evaluate('c=>c.toDataURL()');assert edited!=before
  page.locator('#donePhoto').click()
  assert not page.locator('#photoEditor').is_visible()
  assert page.locator('.photo-preview #photoCanvas').count()==1
  assert canvas.evaluate('c=>c.toDataURL()')==edited
  assert save()==fitted # Done does not apply pose or modify character history.
  # The same edited points survive orientation change and reopening.
  page.set_viewport_size({'width':834,'height':1194})
  page.locator('#expandPhoto').click();check_layout(canvas.bounding_box())
  assert canvas.evaluate('c=>c.toDataURL()')==edited
  page.screenshot(path='/tmp/poselab-photo-editor-portrait.png')
  page.keyboard.press('Escape');page.wait_for_selector('#photoEditor',state='hidden')
  page.wait_for_selector('.photo-preview #photoCanvas')
  assert canvas.evaluate('c=>c.toDataURL()')==edited
  page.set_viewport_size({'width':1194,'height':834})
  page.locator('#matchPhoto').click();corrected=save();assert corrected['identity']==initial['identity'];assert corrected['rotations']!=fitted['rotations']
  # Reference ghost is local and optional.
  page.locator('#ghostPhoto').check();assert page.locator('#photoGhost').is_visible();page.locator('#ghostPhoto').uncheck();assert not page.locator('#photoGhost').is_visible()
  # Foot locks retain ankle positions for reachable root movement. A large
  # movement is refused, Undo clears session-only pins and restores exact pose.
  page.get_by_role('button',name='Pose',exact=True).click()
  page.get_by_role('button',name='A Pose',exact=True).click();neutral=save()
  page.locator('[data-pin=left_foot]').click();page.locator('[data-pin=right_foot]').click()
  page.get_by_label('Y',exact=True).fill('-0.06');locked=save()
  assert abs(locked['translation'][1]+.06)<1e-6 and locked['rotations']!=neutral['rotations']
  page.get_by_label('Y',exact=True).fill('1.5');assert save()==locked
  page.locator('#undo').click();assert save()==neutral
  assert page.locator('[data-pin=left_foot]').get_attribute('aria-pressed')=='false'
  # Return to the photo fit, export actual baked NOM and verify project file.
  page.get_by_role('button',name='Photo',exact=True).click();page.locator('#matchPhoto').click();final=save();assert final['identity']==initial['identity'];assert 'photo' not in final
  with page.expect_download() as d:
   page.locator('#export').click();page.locator('#nom').click()
  assert Path(d.value.path()).stat().st_size>1000000;page.locator('#closeExport').click()
  page.locator('#clearPhoto').click();assert save()==final;assert not page.locator('#photoCanvas').is_visible()
  # A blank image must not invent landmark data or modify the rig.
  import base64
  blank=tmp/'blank.png';blank.write_bytes(base64.b64decode(page.evaluate("(()=>{let c=document.createElement('canvas');c.width=c.height=256;c.getContext('2d').fillRect(0,0,256,256);return c.toDataURL().split(',')[1]})()")))
  page.locator('#photoFile').set_input_files(str(blank))
  page.wait_for_function("document.querySelector('#photoStatus').textContent.startsWith('Detection unavailable')",timeout=30000)
  assert page.locator('#matchPhoto').is_disabled();assert not page.locator('#expandPhoto').is_visible();assert save()==final
  # Actual native File Open of a matched project restores the character
  # exactly and clears the session-only source/locks.
  project=tmp/'matched.poselab';project.write_text(json.dumps(final))
  page.get_by_role('button',name='Pose',exact=True).click();page.get_by_role('button',name='A Pose',exact=True).click();assert save()!=final
  page.locator('#projectFile').set_input_files(str(project))
  page.wait_for_function("document.querySelector('#notice').textContent==='Project loaded'")
  assert save()==final
  page.set_viewport_size({'width':834,'height':1194});page.get_by_role('button',name='Photo',exact=True).click()
  assert not page.locator('#photoCanvas').is_visible();assert page.locator('#choosePhoto').is_visible()
  assert not posts,posts;assert not external,external;assert not errors,errors
  print('P2.1 browser PASS: real photo inference, full-size portrait/landscape editor, touch landmark correction, shared canvas and unchanged pose on Done, GNM match, private photo, shape preservation, pin limits, Undo/Redo, NOM')
  b.close()
