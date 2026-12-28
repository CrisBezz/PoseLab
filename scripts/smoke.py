from playwright.sync_api import sync_playwright
import sys, json, pathlib, os, hashlib
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:print('console',m.text) if m.type=='error' else None)
 page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
 try:page.wait_for_selector('body[data-ready=true]',timeout=90000)
 except Exception:print(page.locator('#loading').inner_text());raise
 page.screenshot(path='/tmp/poselab-start.png')
 page.locator('#front').click();page.get_by_label('Select joint').select_option(label='left hand');page.locator('#ik').click()
 assert not page.locator('#undo').is_enabled()
 page.mouse.move(682,389);page.mouse.down();page.mouse.move(710,365,steps=10);page.mouse.up()
 assert page.locator('#undo').is_enabled(), 'IK gizmo drag must record a pose edit'
 page.locator('#undo').click();page.locator('#orbit').click()

 page.get_by_role('button',name='Wave',exact=True).click();page.get_by_label('Select joint').select_option(label='left elbow');page.get_by_role('button',name='Rotate',exact=True).click()
 page.get_by_label('Bone Y').fill('45');page.get_by_role('button',name='IK',exact=True).click();page.get_by_label('Select joint').select_option(label='left hand')
 page.get_by_role('button',name='Shape',exact=True).click();page.get_by_text('Proportion sliders',exact=True).click();page.get_by_label('Shoulder Width').fill('1.5');page.get_by_role('button',name='↶').click();page.get_by_role('button',name='↷').click()
 page.get_by_role('button',name='Wire',exact=True).click();page.get_by_role('button',name='Grid',exact=True).click();page.screenshot(path='/tmp/poselab-pose.png')
 with page.expect_download() as d:page.get_by_role('button',name='Save',exact=True).click()
 d.value.save_as('/tmp/check.poselab')
 data=json.loads(pathlib.Path('/tmp/check.poselab').read_text());assert data['identity'][10]==1.5 and len(data['rotations'])==192
 page.locator('#projectFile').set_input_files('/tmp/check.poselab')
 page.get_by_role('button',name='Export ▾').click()
 for name,ext in [('OBJ · quad mesh','obj'),('NOM · editable mesh','nom')]:
  with page.expect_download() as d:page.get_by_role('button',name=name).click()
  d.value.save_as('/tmp/check.'+ext)
 # Exercise real export UI and actual File payload with a simulated system
 # share API. Chromium cannot enumerate iPadOS target apps.
 expected=hashlib.sha256(pathlib.Path('/tmp/check.nom').read_bytes()).hexdigest()
 page.evaluate("""() => {
  window.nomShare=[];window.shareMode='cancel';
  Object.defineProperty(navigator,'canShare',{configurable:true,value:d=>window.shareMode!=='blocked' && d.files.length===1});
  Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{
   const file=d.files[0],active=navigator.userActivation.isActive;
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
   window.nomShare.push({name:file.name,type:file.type,hash,active,keys:Object.keys(d)});
   if(window.shareMode==='cancel')throw new DOMException('dismissed','AbortError');
  }});
 }""")
 downloads=[];page.on('download',lambda d:downloads.append(d.suggested_filename))
 page.locator('#share').click();page.wait_for_function("document.querySelector('#nomShareStatus').textContent.includes('dismissed')")
 assert not downloads and page.locator('#alternateShare').is_visible()
 calls=page.evaluate('window.nomShare');assert calls==[{'name':'PoseLab-GNM.nom','type':'application/octet-stream','hash':expected,'active':True,'keys':['files']}],calls
 page.evaluate("window.shareMode='shared'");page.locator('#alternateShare').click();page.wait_for_function("document.querySelector('#nomShareStatus').textContent.includes('handed to the system')")
 calls=page.evaluate('window.nomShare');assert calls[-1]=={'name':'PoseLab-GNM.nom','type':'','hash':expected,'active':True,'keys':['files']},calls
 assert not downloads
 page.evaluate("window.shareMode='blocked'")
 with page.expect_download() as d:page.locator('#share').click()
 assert d.value.suggested_filename=='PoseLab-GNM.nom'
 assert hashlib.sha256(pathlib.Path(d.value.path()).read_bytes()).hexdigest()==expected
 page.wait_for_function("document.querySelector('#nomShareStatus').textContent.includes('download was requested')")
 assert len(downloads)==1
 print('Nomad handoff PASS: byte-identical native download, generic and extension-only share File, fresh activation, cancellation and fallback')
 page.locator('#closeExport').click()
 page.set_viewport_size({'width':834,'height':1194})
 page.locator('#frame').click()
 page.screenshot(path='/tmp/poselab-portrait.png')
 assert not errors,errors
 print('Browser smoke PASS, downloads generated');b.close()
