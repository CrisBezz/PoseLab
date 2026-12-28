from workflow_nav import go_tab
from playwright.sync_api import sync_playwright
import json,os,pathlib,struct,base64,tempfile,io
from PIL import Image
from browser_save import save_text
sample=json.loads(pathlib.Path('Studio/assets/physique-reference-sample.json').read_text())
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.get_by_role('button',name='Wave',exact=True).click();original=json.loads(save_text(page))
 def open_fit():
  page.locator('[data-tab=shape]').click();page.get_by_role('button',name='Match physique from photos · beta').click()
 def sample_fit():
  page.get_by_role('button',name='Try sample turnaround').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 def run_fit():
  page.get_by_role('button',name='Fit physique',exact=True).click()
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=90000)
  print(page.locator('.fit-status').inner_text(),flush=True)
  assert page.get_by_role('button',name='Apply fitted physique').is_enabled()
 open_fit();sample_fit()
 # Actual touch input into the full-size draft editor. Interior erasure is
 # deliberately retained by manual validation, not filled back in.
 page.get_by_label('Edit front silhouette larger').click()
 ed=page.locator('.mask-editor-dialog');canvas=ed.get_by_label('Front silhouette paint canvas')
 page.wait_for_function("document.querySelector('.mask-editor-holder canvas').getContext('2d').getImageData(0,0,1,1).data[3]===255")
 def raster():return canvas.evaluate("(c)=>c.toDataURL()")
 original_mask=raster();box=canvas.bounding_box();assert box and box['height']>260
 ed.get_by_role('button',name='Erase',exact=True).click()
 cdp=page.context.new_cdp_session(page)
 def stroke(x,y,x2,y2):
  cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
  cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x2,'y':y2}]})
  cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  page.wait_for_timeout(100)
 stroke(box['x']+box['width']*.5,box['y']+box['height']*.36,box['x']+box['width']*.53,box['y']+box['height']*.36)
 # Ring appearance is mode-independent after release; wait for rerender.
 edited_mask=raster();assert edited_mask!=original_mask
 ed.get_by_role('button',name='Undo stroke').click();page.wait_for_timeout(100);assert raster()==original_mask
 ed.get_by_role('button',name='Redo stroke').click();page.wait_for_timeout(100);assert raster()==edited_mask
 ed.get_by_role('button',name='Use corrected silhouette').click();assert not ed.count()
 assert 'manually corrected' in page.locator('.physique-fit-card p').first.inner_text()
 assert page.get_by_label('Front background tolerance').is_disabled()
 assert page.get_by_label('Side background tolerance').is_enabled()
 # Reopen, cancel edits and keep corrected mask; reset the automatic original.
 page.get_by_label('Edit front silhouette larger').click();ed=page.locator('.mask-editor-dialog')
 ed.get_by_role('button',name='Reset draft').click();ed.get_by_role('button',name='Cancel',exact=True).click()
 assert 'manually corrected' in page.locator('.physique-fit-card p').first.inner_text()
 run_fit();page.get_by_role('button',name='Apply fitted physique').click()
 manual_fit=json.loads(save_text(page));assert manual_fit['identity']!=original['identity'] and manual_fit['rotations']==original['rotations']
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 open_fit();sample_fit();page.get_by_label('Edit front silhouette larger').click()
 ed=page.locator('.mask-editor-dialog');ed.get_by_role('button',name='Use corrected silhouette').click()
 page.locator('.physique-fit-card').first.get_by_role('button',name='Restore automatic mask').click()
 assert page.get_by_label('Front background tolerance').is_enabled()
 run_fit()
 if os.environ.get('POSEL_PHYSIQUE_SCREENSHOT'):page.screenshot(path='/tmp/p14-fit-dialog.png')
 page.get_by_role('button',name='Apply fitted physique').click();fitted=json.loads(save_text(page))
 assert fitted['identity']!=original['identity'] and fitted['rotations']==original['rotations'] and fitted['expression']==original['expression']
 assert fitted['identity'][24:42]==original['identity'][24:42] and fitted['identity'][82:]==original['identity'][82:]
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 page.locator('#redo').click();assert json.loads(save_text(page))==fitted
 # Actual file chooser controls for native Photos and generic MIME Files.
 page.locator('#undo').click();open_fit()
 for v,source,mime in [('front','Photos','image/png'),('side','Files','application/octet-stream')]:
  inp=page.get_by_label(v.capitalize()+' '+source,exact=True)
  with page.expect_file_chooser() as fc:inp.tap(position={'x':20,'y':12})
  fc.value.set_files({'name':v+'.png','mimeType':mime,'buffer':base64.b64decode(sample[v])})
  page.wait_for_function("(i)=>document.querySelectorAll('.physique-fit-card p')[i].textContent.startsWith('Silhouette ready')",arg=0 if v=='front' else 1,timeout=30000)
 page.get_by_label('Reference pose').select_option(sample['pose']);page.get_by_label('Character height (cm)').fill(str(sample['height']));run_fit();page.get_by_role('button',name='Apply fitted physique').click()
 fromfiles=json.loads(save_text(page));assert fromfiles==fitted
 # Real tightly trimmed alpha cutouts: crop the independent rendered sample to
 # the complete figure, keeping the exact silhouette and no surrounding margin.
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 open_fit()
 for v in ['front','side']:
  photo=Image.open(io.BytesIO(base64.b64decode(sample[v]))).convert('RGBA')
  alpha=Image.new('L',photo.size)
  alpha.putdata([255 if sum((a-b)**2 for a,b in zip(px[:3],(238,236,229)))>=38**2 else 0 for px in photo.getdata()])
  photo.putalpha(alpha);photo=photo.crop(alpha.getbbox());buf=io.BytesIO();photo.save(buf,format='PNG')
  inp=page.get_by_label(v.capitalize()+' Files',exact=True)
  inp.set_input_files({'name':v+'.png','mimeType':'application/octet-stream','buffer':buf.getvalue()})
  page.wait_for_function("(i)=>document.querySelectorAll('.physique-fit-card p')[i].textContent.includes('tightly trimmed transparent PNG')",arg=0 if v=='front' else 1,timeout=30000)
 page.get_by_label('Reference pose').select_option(sample['pose']);page.get_by_label('Character height (cm)').fill(str(sample['height']));run_fit()
 page.get_by_role('button',name='Apply fitted physique').click();assert json.loads(save_text(page))==fitted
 # Two synthetic shaded studio images on the same underlying sample;
 # automatic per-view sign, independent tolerance, and diagnostic overlay.
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 open_fit()
 for i,v in enumerate(['front','side']):
  photo=Image.open(io.BytesIO(base64.b64decode(sample[v]))).convert('RGB');w,h=photo.size
  sign=1 if i==0 else -1
  data=[]
  for k,px in enumerate(photo.getdata()):
   y,x=divmod(k,w);bg=100+20*y/(h-1)+6*x/(w-1)
   fg=sum((a-b)**2 for a,b in zip(px,(238,236,229)))>=38**2
   shade=round(bg+sign*60) if fg else round(bg)
   data.append((shade,shade,shade))
  photo.putdata(data);buf=io.BytesIO();photo.save(buf,format='PNG')
  page.get_by_label(v.capitalize()+' Files',exact=True).set_input_files({'name':v+'.png','mimeType':'image/png','buffer':buf.getvalue()})
  page.wait_for_function("(i)=>document.querySelectorAll('.physique-fit-card p')[i].textContent.includes('figure on shaded background')",arg=i,timeout=30000)
  assert page.get_by_label(v.capitalize()+' background method').input_value()=='auto'
 card=page.locator('.physique-fit-card').first
 card.get_by_role('button',name='View overlay').click();assert card.get_by_role('button',name='View photo').is_visible()
 card.get_by_role('button',name='View photo').click();card.get_by_role('button',name='View silhouette').click()
 page.get_by_label('Front background tolerance').fill('49');assert page.get_by_label('Side background tolerance').input_value()=='38'
 page.get_by_label('Front background tolerance').fill('38')
 page.get_by_label('Side background method').select_option('dark')
 page.get_by_label('Reference pose').select_option(sample['pose']);page.get_by_label('Character height (cm)').fill(str(sample['height']));run_fit()
 page.get_by_role('button',name='Apply fitted physique').click()
 shaded_fit=json.loads(save_text(page));assert shaded_fit['rotations']==original['rotations'] and shaded_fit['identity']!=original['identity']
 page.locator('#undo').click();page.locator('#redo').click()
 # Restore the exact earlier sample shape for the existing native gate.
 page.locator('#undo').click();open_fit();sample_fit();run_fit();page.get_by_role('button',name='Apply fitted physique').click();assert json.loads(save_text(page))==fitted
 # Actual fitted reference shape exported as native PHYSIQUE + BODY POSE; original topology unchanged.
 page.locator('#export').click();page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as out:page.locator('#nom').click()
 raw=out.value.path().read_bytes();size,ja,jl,ba,bl=struct.unpack_from('<5Q',raw,16);m=json.loads(raw[ja:ja+jl])['meshes'][0]
 assert size==len(raw) and (m['count_vertex'],m['count_face'],m['count_uv'])==(37105,37000,38655)
 assert [l['name'] for l in m['layers']]==['PHYSIQUE','BODY POSE']
 page.locator('#closeExport').click();assert json.loads(save_text(page))==fitted
 # Relaxed standing sample estimates nuisance reference stance only; output pose stays as existing Wave.
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 open_fit();page.get_by_role('button',name='Try relaxed standing sample').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 assert page.get_by_label('Reference pose').input_value()=='standing'
 run_fit();assert 'Reference stance estimated' in page.locator('.fit-status').inner_text()
 page.get_by_role('button',name='Apply fitted physique').click();relaxed=json.loads(save_text(page));assert relaxed['identity']!=original['identity'] and relaxed['rotations']==original['rotations'] and relaxed['expression']==original['expression']
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 page.locator('#redo').click();assert json.loads(save_text(page))==relaxed
 fitted=relaxed
 # Cancel leaves exact current state; sample loading alone never mutates.
 open_fit();sample_fit();page.get_by_role('button',name='Fit physique',exact=True).click();page.get_by_role('button',name='Cancel fit').click();assert json.loads(save_text(page))==fitted
 # Optional 3/4-view workflow, actual generated independent raster references.
 # Four views produce calibrated per-view diagnostics and one accepted change.
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 open_fit();page.get_by_role('button',name='Try four-view sample').click()
 page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 assert page.locator('.physique-fit-card:visible').count()==4
 assert page.get_by_label('View 3 camera angle').input_value()=='42'
 assert page.get_by_label('View 4 camera angle').input_value()=='-48'
 run_fit();assert 'View residuals:' in page.locator('.fit-status').inner_text()
 assert 'View 3' in page.locator('.fit-status').inner_text() and 'View 4' in page.locator('.fit-status').inner_text()
 page.get_by_role('button',name='Apply fitted physique').click()
 multi_fit=json.loads(save_text(page));assert multi_fit['identity']!=original['identity'] and multi_fit['rotations']==original['rotations']
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 open_fit();sample_fit();page.get_by_role('button',name='＋ Add reference view').click()
 assert page.locator('.physique-fit-card:visible').count()==3 and page.get_by_role('button',name='Fit physique',exact=True).is_disabled()
 multi=json.loads(pathlib.Path('Studio/assets/physique-reference-multi.json').read_text())
 page.get_by_label('View 3 Files',exact=True).set_input_files({'name':'extra.png','mimeType':'application/octet-stream','buffer':base64.b64decode(multi['extra'][0]['image'])})
 page.wait_for_function("document.querySelectorAll('.physique-fit-card p')[2].textContent.startsWith('Silhouette ready')",timeout=30000)
 page.get_by_label('View 3 camera angle').fill('42');assert page.get_by_label('View 3 camera angle').input_value()=='42'
 page.locator('.physique-fit-card').nth(2).get_by_role('button',name='Remove view 3').click()
 assert page.locator('.physique-fit-card:visible').count()==2 and page.get_by_role('button',name='Fit physique',exact=True).is_enabled()
 # Cancel optional view changes and restore the earlier relaxed shape for private tests.
 page.get_by_role('button',name='Close',exact=True).click();page.locator('#redo').click();assert json.loads(save_text(page))==multi_fit
 # Deliberately rotated cameras: run actual known-offset sample with bounded
 # extra camera refinement, verify pose untouched and per-view status.
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 open_fit();page.get_by_role('button',name='Try angled camera sample').click()
 page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 assert page.get_by_label('Refine camera angles').is_checked()
 assert 'Estimated facing right' in page.locator('.fit-side-hint').first.inner_text()
 run_fit();assert 'Estimated camera yaw:' in page.locator('.fit-status').inner_text()
 page.get_by_role('button',name='Apply fitted physique').click();camera_fit=json.loads(save_text(page))
 assert camera_fit['identity']!=original['identity'] and camera_fit['rotations']==original['rotations']
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 # A front view in the profile slot has no toe extension: no guessing.
 open_fit();sample_fit();page.get_by_label('Side Files',exact=True).set_input_files({'name':'not-profile.png','mimeType':'image/png','buffer':base64.b64decode(sample['front'])})
 page.wait_for_function("document.querySelector('.fit-side-hint').textContent.includes('Direction uncertain')",timeout=30000)
 page.get_by_role('button',name='Fit physique',exact=True).click();assert 'Side direction uncertain' in page.locator('.fit-status').inner_text()
 page.get_by_role('button',name='Close',exact=True).click();page.locator('#redo').click();assert json.loads(save_text(page))==camera_fit
 # Optional private local device-reported case, never checked into repo.
 if os.environ.get('POSEL_PRIVATE_FRONT') and os.environ.get('POSEL_PRIVATE_SIDE'):
  page.locator('#undo').click();open_fit()
  for i,v in enumerate(['front','side']):
   page.get_by_label(v.capitalize()+' Files',exact=True).set_input_files(os.environ['POSEL_PRIVATE_'+v.upper()])
   page.wait_for_function("(i)=>document.querySelectorAll('.physique-fit-card p')[i].textContent.includes('tightly trimmed transparent PNG')",arg=i,timeout=30000)
  page.get_by_label('Reference pose').select_option('standing')
  assert page.get_by_label('Side reference direction').input_value()=='auto'
  assert 'Estimated facing left' in page.locator('.fit-side-hint').first.inner_text()
  page.get_by_label('Character height (cm)').fill('170');run_fit()
  page.get_by_role('button',name='Apply fitted physique').click()
  private_fit=json.loads(save_text(page));assert private_fit['rotations']==original['rotations'] and private_fit['identity']!=original['identity']
 if os.environ.get('POSEL_PRIVATE_SHADED_FRONT') and os.environ.get('POSEL_PRIVATE_SHADED_SIDE'):
  page.locator('#undo').click();open_fit()
  for i,v in enumerate(['front','side']):
   page.get_by_label(v.capitalize()+' Files',exact=True).set_input_files(os.environ['POSEL_PRIVATE_SHADED_'+v.upper()])
   page.wait_for_function("(i)=>document.querySelectorAll('.physique-fit-card p')[i].textContent.includes('light figure on shaded background')",arg=i,timeout=30000)
  assert page.get_by_label('Side reference direction').input_value()=='auto'
  assert 'Estimated facing left' in page.locator('.fit-side-hint').first.inner_text()
  page.get_by_label('Character height (cm)').fill('170');run_fit()
  assert '1.07%' in page.locator('.fit-status').inner_text()
  page.get_by_role('button',name='Apply fitted physique').click()
  private_shaded=json.loads(save_text(page));assert private_shaded['rotations']==original['rotations'] and private_shaded['identity']!=original['identity']
 # Explicit shape + stance and front reference handoff. Keep a single
 # shape/stance transaction, and a separate deliberate Photo match.
 page.locator('#undo').click();open_fit()
 page.get_by_role('button',name='Try relaxed standing sample').click()
 page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 run_fit();page.get_by_role('button',name='Apply shape + reference stance').click()
 both=json.loads(save_text(page));assert both['identity']!=original['identity'] and both['rotations']!=original['rotations'] and both['expression']==original['expression']
 page.locator('#export').click();page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as out:page.locator('#nom').click()
 raw=out.value.path().read_bytes();size,ja,jl,ba,bl=struct.unpack_from('<5Q',raw,16);m=json.loads(raw[ja:ja+jl])['meshes'][0]
 assert size==len(raw) and (m['count_vertex'],m['count_face'],m['count_uv'])==(37105,37000,38655)
 assert [l['name'] for l in m['layers']]==['PHYSIQUE','BODY POSE']
 page.locator('#closeExport').click()
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 page.locator('#redo').click();assert json.loads(save_text(page))==both
 page.locator('#undo').click();open_fit()
 page.get_by_role('button',name='Try relaxed standing sample').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 run_fit();page.get_by_role('button',name='Apply shape → Photo pose').click()
 page.wait_for_selector('.photo-preview:not([hidden])',timeout=30000)
 page.wait_for_function("document.querySelector('#photoStatus').textContent.startsWith('Person detected')||document.querySelector('#photoStatus').textContent.startsWith('Detection unavailable')",timeout=120000)
 photo_fit=json.loads(save_text(page));assert photo_fit['identity']==both['identity'] and photo_fit['rotations']==original['rotations']
 assert page.locator('[data-tab=photo]').get_attribute('aria-pressed')=='true'
 print('Direct reference handoff:',page.locator('#photoStatus').inner_text(),flush=True)
 if page.locator('#matchPhoto').is_enabled():
  page.locator('#matchPhoto').click();matched=json.loads(save_text(page));assert matched['identity']==photo_fit['identity'] and matched['rotations']!=photo_fit['rotations']
  page.locator('#undo').click();assert json.loads(save_text(page))==photo_fit
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 # Region constraints are actual separated front intervals, not extra
 # hand-picked points. Same model with explicit detailed-fit checkbox.
 open_fit();page.get_by_role('button',name='Try four-view sample').click()
 page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 page.locator('.physique-fit-card').nth(2).get_by_role('button',name='Remove view 3').click()
 page.locator('.physique-fit-card').nth(3).get_by_role('button',name='Remove view 4').click()
 assert page.get_by_label('Fit anatomical limb gaps').is_enabled()
 page.get_by_label('Fit anatomical limb gaps').check()
 page.locator('.physique-fit-card').first.get_by_role('button',name='View overlay').click()
 run_fit();assert 'Anatomical interval error' in page.locator('.fit-status').inner_text()
 page.get_by_role('button',name='Apply fitted physique').click()
 detailed_fit=json.loads(save_text(page));assert detailed_fit['identity']!=original['identity'] and detailed_fit['rotations']==original['rotations']
 page.locator('#undo').click();assert json.loads(save_text(page))==original
 assert not errors,errors
 print('Real browser P14: sample and actual native Photos/Files, worker fit, precise state/pose preservation, one Undo/Redo and Cancel passed.')
 b.close()
