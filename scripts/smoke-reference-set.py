import json,os,gzip,re
from playwright.sync_api import sync_playwright
from browser_save import save_text
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/'));page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.get_by_role('button',name='Wave',exact=True).click();start=json.loads(save_text(page))
 page.locator('[data-tab=shape]').click();page.get_by_role('button',name='Match physique from photos · beta').click()
 page.get_by_role('button',name='Try four-view sample').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 # Store the unmodified sample silhouette as a manual override, along with
 # per-view angle, camera settings, source image and calibrated height.
 page.get_by_label('Edit front silhouette larger').click()
 page.locator('.mask-editor-dialog').get_by_role('button',name='Use corrected silhouette').click()
 page.get_by_label('View 3 camera angle').fill('40');page.get_by_label('Side background tolerance').fill('42')
 page.get_by_label('Refine camera angles').check()
 page.get_by_label('Character height (cm)').fill('171')
 assert page.get_by_role('button',name='Save references').is_enabled()
 with page.expect_download() as dl:page.get_by_role('button',name='Save references').click()
 f=dl.value.path();raw=f.read_bytes()
 data=json.loads(gzip.decompress(raw) if raw[:2]==b'\x1f\x8b' else raw)
 assert data['format']=='PoseLab physique references' and len(data['views'])==4
 assert data['views'][0]['manual'] and data['views'][0]['mask']['method']=='manual'
 assert data['views'][2]['angle']==40 and data['views'][1]['tolerance']==42 and data['settings']['height']==171
 # Replace with another sample, then use actual unrestricted file input to
 # restore the reference pack; character project remains separate.
 page.get_by_role('button',name='Try sample turnaround').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 assert page.locator('.physique-fit-card:visible').count()==2
 page.get_by_label('Open reference set').set_input_files({'name':'turnaround.poserefs','mimeType':'application/octet-stream','buffer':raw})
 page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Reference set restored')",timeout=30000)
 assert page.locator('.physique-fit-card:visible').count()==4
 assert page.locator('.physique-fit-card p').first.inner_text().find('manually corrected')>=0
 assert page.get_by_label('Front background tolerance').is_disabled() and page.get_by_label('Side background tolerance').input_value()=='42'
 assert page.get_by_label('View 3 camera angle').input_value()=='40' and page.get_by_label('Character height (cm)').input_value()=='171' and page.get_by_label('Refine camera angles').is_checked()
 # Invalid pack is refused with the current references unchanged.
 page.get_by_label('Open reference set').set_input_files({'name':'bad.poserefs','mimeType':'application/octet-stream','buffer':b'{"format":"bad"}'})
 page.wait_for_function("document.querySelector('.fit-status').textContent.includes('Previous references kept')",timeout=30000)
 assert page.locator('.physique-fit-card:visible').count()==4 and page.get_by_label('View 3 camera angle').input_value()=='40'
 with page.expect_download() as dl:page.get_by_role('button',name='Save references').click()
 raw2=dl.value.path().read_bytes();data2=json.loads(gzip.decompress(raw2) if raw2[:2]==b'\x1f\x8b' else raw2);assert data2==data
 page.get_by_role('button',name='Fit physique',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=120000)
 print(page.locator('.fit-status').inner_text(),flush=True)
 assert page.get_by_role('button',name='Apply fitted physique').is_enabled()
 page.get_by_role('button',name='Review full silhouette').click()
 dlg=page.locator('.fit-comparison-dialog');assert dlg.is_visible()
 ratios=[]
 for i in range(4):
  dlg.get_by_label('Comparison reference view').select_option(str(i))
  texts=dlg.locator('.fit-comparison-grid p').all_text_contents()
  assert len(texts)==2,texts
  pair=[float(re.search(r'Overlap ([0-9.]+)%',t)[1]) for t in texts];ratios.append(pair)
  counts=dlg.get_by_label('Fitted full silhouette comparison').evaluate("""c=>{const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=[0,0,0];for(let i=0;i<p.length;i+=4){if(p[i]===111&&p[i+1]===223)n[0]++;else if(p[i]===91&&p[i+1]===183)n[1]++;else if(p[i]===240&&p[i+1]===164)n[2]++}return n}""")
  assert all(n>0 for n in counts),counts
  assert pair[1]>pair[0],(i,pair)
 print('Actual full silhouette overlap before/after:',ratios,flush=True)
 dlg.get_by_role('button',name='Back to fit').click()
 assert not dlg.is_visible()
 page.get_by_role('button',name='Apply fitted physique').click();fitted=json.loads(save_text(page));assert fitted['identity']!=start['identity'] and fitted['rotations']==start['rotations']
 page.locator('#undo').click();assert json.loads(save_text(page))==start
 assert not errors,errors
 print('Reference set actual browser PASS: compressed saved file, exact private image/mask/settings reopen, invalid file atomic, fit and pose unchanged.')
 b.close()
