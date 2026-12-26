"""Real service worker, complete verified cache, failed update, offline cold boot,
local pose/image/worker/export and transactional recovery across browser tabs."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from browser_save import save_text
import os,tempfile,urllib.request,json,hashlib,subprocess,re,threading,socket,time,io,base64
from PIL import Image
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
# Chromium's per-page offline emulation does not reliably block network fetches
# from service workers (observed on hosted Chromium). Use a dedicated origin
# and shut its actual listener down before offline assertions.
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(__file__).resolve().parents[1])))
port=server.server_port
threading.Thread(target=server.serve_forever,daemon=True).start()
root=f'http://127.0.0.1:{port}/Studio/'
release=json.loads((Path(__file__).resolve().parents[1]/'Studio/offline-manifest.json').read_text())['release']
with tempfile.TemporaryDirectory() as d:
 sample=Path(d)/'pose.jpg'
 sample.write_bytes(urllib.request.urlopen('https://storage.googleapis.com/mediapipe-assets/pose.jpg',timeout=90).read())
 assert hashlib.sha256(sample.read_bytes()).hexdigest()=='c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b'
 # Real short video files for all three VIDEO-mode engines.
 clips={}
 for channel,name,digest in [('body','pose.jpg','c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b'),('face','portrait.jpg','a6f11efaa834706db23f275b6115058fa87fc7f14362681e6abe14e82749de3e'),('hands','thumb_up.jpg','5d673c081ab13b8a1812269ff57047066f9c33c07db5f4178089e8cb3fdc0291')]:
  photo=Path(d)/name
  if not photo.exists():photo.write_bytes(urllib.request.urlopen('https://storage.googleapis.com/mediapipe-assets/'+name,timeout=90).read())
  assert hashlib.sha256(photo.read_bytes()).hexdigest()==digest
  clip=Path(d)/(channel+'.webm')
  subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-loop','1','-i',str(photo),'-vf','scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2:color=gray,setsar=1','-t','5','-r','10','-an','-pix_fmt','yuv420p','-threads','2','-c:v','libvpx','-b:v','800k',str(clip)],check=True)
  clips[channel]=clip
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  c=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
  errors=[]
  def open_page(url):
   page=c.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda x:x.accept());page.on('console',lambda m:print('BROWSER',m.text,flush=True) if m.type=='error' else None)
   page.goto(url);print('Navigation',page.url,flush=True)
   try:page.wait_for_selector('body[data-ready=true]',timeout=60000)
   except Exception:print('Loading:',page.locator('#loading').text_content(),errors,flush=True);raise
   return page
  def click(page,id):page.locator('#'+id).click()
  def status(page,id,substring,timeout=30000):page.wait_for_function('(a)=>document.getElementById(a[0])?.textContent.includes(a[1])',arg=[id,substring],timeout=timeout)
  def wait_draft(page,expected):
   # A Promise returned from wait_for_function can be truthy before IDB
   # resolves. Explicitly await each transaction and match exact bytes.
   deadline=time.monotonic()+30
   while time.monotonic()<deadline:
    equal=page.evaluate("""expected=>new Promise(resolve=>{const r=indexedDB.open('PoseLab-Studio-recovery-v1');r.onsuccess=()=>{const db=r.result,q=db.transaction('draft').objectStore('draft').get('latest');q.onsuccess=()=>{db.close();resolve(q.result?.text===expected)};q.onerror=()=>{db.close();resolve(false)}};r.onerror=()=>resolve(false)})""",expected)
    if equal:return
    page.wait_for_timeout(300)
   raise AssertionError('Recovery did not store the exact expected project')
  page=open_page(root)
  page.get_by_role('button',name='Wave',exact=True).click();wave=save_text(page,real=True)
  click(page,'workspace');wait_draft(page,wave);status(page,'recoveryStatus','Local only;')
  click(page,'prepareOffline');status(page,'offlineStatus','stored on this device',120000)
  assert page.locator('#launchOffline').is_visible()
  print('Prepared',page.locator('#offlineStatus').inner_text(),flush=True)
  # Fail the first requested asset during a re-prepare; previously sealed cache remains.
  page.route('**/Studio/assets/anatomy-groups.json',lambda r:r.fulfill(status=200,content_type='application/json',body='{}'))
  click(page,'prepareOffline');status(page,'offlineStatus','Preparation incomplete',30000)
  assert 'checksum mismatch' in page.locator('#offlineStatus').inner_text(),page.locator('#offlineStatus').inner_text()
  print('Corrupt preparation refused',flush=True)
  assert page.locator('#launchOffline').is_visible()
  page.unroute('**/Studio/assets/anatomy-groups.json')
  # Close online tab; a fresh offline navigation through normal root falls
  # back to the prepared release, without HTTP cache or an already-running app.
  page.close();server.shutdown();server.server_close()
  try:
   with socket.create_connection(('127.0.0.1',port),timeout=2):pass
  except OSError:print('Origin listener unavailable: real offline transport',flush=True)
  else:raise AssertionError('Offline origin still reachable')
  c.set_offline(True)
  page=open_page(root)
  print('Cold offline root loaded',flush=True)
  assert f'/offline/{release}/' in page.url,page.url
  click(page,'workspace');status(page,'offlineStatus','installed files only');status(page,'recoveryStatus','Restore or discard')
  click(page,'restoreRecovery');status(page,'recoveryStatus','Restored.');assert save_text(page)==wave
  page.get_by_role('button',name='Stride',exact=True).click();stride=save_text(page)
  click(page,'workspace');wait_draft(page,stride);status(page,'recoveryStatus','Local only;')
  # Simulate storage quota error, ensure previous exact draft survives.
  page.evaluate("""()=>{const original=IDBObjectStore.prototype.put;window.oldPut=original;IDBObjectStore.prototype.put=function(...a){if(this.name==='draft')throw new DOMException('Test quota','QuotaExceededError');return original.apply(this,a)}}""")
  click(page,'closeWorkspace');page.get_by_role('button',name='A Pose',exact=True).click()
  click(page,'workspace');status(page,'recoveryStatus','Recovery paused')
  page.close();page=open_page(root);click(page,'workspace');click(page,'restoreRecovery');status(page,'recoveryStatus','Restored.');assert save_text(page)==stride
  print('Quota-guard exact draft restored',flush=True)
  # Actual offline MediaPipe photo inference after cold boot.
  page.get_by_role('button',name='Photo',exact=True).click();page.locator('#photoFile').set_input_files(str(sample))
  status(page,'photoStatus','Person detected',180000);click(page,'matchPhoto')
  assert 'joints matched' in page.locator('#photoStatus').inner_text()
  print('Offline Photo inference passed',flush=True)
  # Cold VIDEO tasks also load their real model and WASM under the virtual path.
  page.get_by_role('button',name='Capture',exact=True).click()
  for channel,pattern in [('body',r'Body [1-9][0-9]* joints'),('face',r'face ready to calibrate'),('hands',r'[1-2] hand\(s\)')]:
   for k in ['body','face','hands']:page.locator('#capture'+k.title()).set_checked(k==channel)
   page.locator('#captureFile').set_input_files(str(clips[channel]))
   page.wait_for_function('(p)=>new RegExp(p).test(document.querySelector("#captureCounts").textContent)||document.querySelector("#captureStatus").textContent.startsWith("Capture unavailable")',arg=pattern,timeout=120000)
   assert re.search(pattern,page.locator('#captureCounts').text_content()),page.locator('#captureStatus').inner_text()
   print(channel,page.locator('#captureCounts').inner_text(),flush=True)
   click(page,'cancelCapture')
  print('Offline real Body, Face and Hands inference PASS',flush=True)
  # Real physique-fit worker and local sample from the fully sealed offline release.
  page.get_by_role('button',name='Shape',exact=True).click();prior=save_text(page)
  page.get_by_role('button',name='Match physique from photos · beta').click()
  # Split a real artist turnaround sheet with the origin listener disconnected.
  rs=json.loads((Path(__file__).resolve().parents[1]/'Studio/assets/physique-reference-multi.json').read_text())
  sheet=Image.new('RGBA',(1280,640))
  for i,key in enumerate(['front','side']):sheet.paste(Image.open(io.BytesIO(base64.b64decode(rs[key]))).convert('RGBA'),(640*i,0))
  buf=io.BytesIO();sheet.save(buf,format='PNG')
  page.get_by_label('Sheet · Files',exact=True).set_input_files({'name':'offline-sheet.png','mimeType':'application/octet-stream','buffer':buf.getvalue()})
  ed=page.locator('.turnaround-sheet-dialog');ed.wait_for(state='visible');canvas=ed.get_by_label('Draw a reference crop on the turnaround sheet')
  for i in range(2):
   box=canvas.bounding_box();x=box['x']+(.5*i+.005)*box['width'];y=box['y']+.005*box['height'];u=box['x']+(.5*i+.495)*box['width'];v=box['y']+.995*box['height']
   page.mouse.move(x,y);page.mouse.down();page.mouse.move(u,v,steps=5);page.mouse.up()
   ed.get_by_role('button',name='Assign crop').click()
  ed.get_by_role('button',name='Use selected references').click()
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Assigned 2 turnaround crops')")
  assert page.get_by_role('button',name='Fit physique',exact=True).is_enabled()
  print('Offline turnaround sheet crop PASS',flush=True)
  page.get_by_role('button',name='Try angled camera sample').click()
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
  page.get_by_label('Edit front silhouette larger').click()
  editor=page.locator('.mask-editor-dialog')
  editor.get_by_role('button',name='Use corrected silhouette').click()
  assert 'manually corrected' in page.locator('.physique-fit-card p').first.inner_text()
  with page.expect_download() as ref_out:page.get_by_role('button',name='Save references').click()
  ref_raw=Path(ref_out.value.path()).read_bytes()
  page.get_by_role('button',name='Try sample turnaround').click()
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
  page.get_by_label('Open reference set').set_input_files({'name':'offline.poserefs','mimeType':'application/octet-stream','buffer':ref_raw})
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Reference set restored')",timeout=30000)
  assert page.locator('.physique-fit-card:visible').count()==4
  assert 'manually corrected' in page.locator('.physique-fit-card p').first.inner_text()
  print('Offline portable reference set PASS',flush=True)
  if page.get_by_label('Fit anatomical limb gaps').is_enabled():page.get_by_label('Fit anatomical limb gaps').check()
  page.get_by_role('button',name='Fit physique',exact=True).click()
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=120000)
  page.get_by_role('button',name='Review full silhouette').click()
  compare=page.locator('.fit-comparison-dialog')
  assert 'Overlap' in compare.locator('.fit-comparison-grid p').first.inner_text()
  compare.get_by_label('Comparison reference view').select_option('3')
  assert 'Overlap' in compare.locator('.fit-comparison-grid p').last.inner_text()
  compare.get_by_role('button',name='Back to fit').click()
  print('Offline full silhouette comparison PASS',flush=True)
  page.get_by_role('button',name='Apply fitted physique').click()
  fit=save_text(page);assert json.loads(fit)['identity']!=json.loads(prior)['identity'] and json.loads(fit)['rotations']==json.loads(prior)['rotations']
  click(page,'export');page.locator('#nomPhysique').check()
  assert page.locator('#nom').is_enabled()
  with page.expect_download() as out:click(page,'nom')
  assert Path(out.value.path()).read_bytes()[:12]==b'Nomad Sculpt'
  click(page,'closeExport');click(page,'undo');assert save_text(page)==prior
  print('Offline genuine four-view physique fit and native PHYSIQUE layer PASS',flush=True)
  # Transfer the exact local front image to the existing offline Photo owner.
  page.get_by_role('button',name='Match physique from photos · beta').click()
  page.get_by_role('button',name='Try relaxed standing sample').click()
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
  page.get_by_role('button',name='Fit physique',exact=True).click()
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=120000)
  page.get_by_role('button',name='Apply shape → Photo pose').click()
  page.wait_for_selector('.photo-preview:not([hidden])',timeout=30000)
  page.wait_for_function("document.querySelector('#photoStatus').textContent.startsWith('Person detected')||document.querySelector('#photoStatus').textContent.startsWith('Detection unavailable')",timeout=120000)
  assert json.loads(save_text(page))['identity']!=json.loads(prior)['identity']
  click(page,'undo');assert save_text(page)==prior
  print('Offline local reference transfer PASS',flush=True)

  # Exact GNM sculpt topology, joint fitting, bind and independent layers
  # remain available from the sealed release, including generated local sample.
  page.get_by_role('button',name='Own',exact=True).click()
  if os.environ.get('POSEL_REORDER_NATIVE'):
   page.locator('#ownFile').set_input_files(os.environ['POSEL_REORDER_NATIVE'])
   page.wait_for_selector('#ownRestoreOrder',state='visible',timeout=60000)
   click(page,'ownRestoreOrder');status(page,'ownStatus','Original GNM indexing restored',60000)
   print('Offline exact indexed-order worker PASS',flush=True)
   tagged=os.environ['POSEL_REORDER_NATIVE']+'.tagged.nom'
   if Path(tagged).exists():
    page.locator('#ownFile').set_input_files(tagged)
    status(page,'ownStatus','GNM INDEX tag verified',60000)
    assert page.locator('#ownIndexedTools').is_visible()
    print('Offline tagged GNM mesh auto-restore PASS',flush=True)
    # Return to established fixture to keep all following known sample expectations.
    page.locator('#ownFile').set_input_files(os.environ['POSEL_REORDER_NATIVE'])
    page.wait_for_selector('#ownRestoreOrder',state='visible',timeout=60000)
    click(page,'ownRestoreOrder');status(page,'ownStatus','Original GNM indexing restored',60000)
  else:click(page,'ownIndexedExample')
  page.wait_for_selector('#ownIndexedTools',state='visible',timeout=60000)
  source_before=save_text(page);click(page,'ownArtistBlend');click(page,'ownArtistPhotoFit')
  page.get_by_role('button',name='Try known 62% artist sample').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Controlled sample:')",timeout=30000)
  page.get_by_role('button',name='Fit artist blend',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Artist blend ')",timeout=120000)
  strength=int(re.search(r'Artist blend (\d+)%',page.locator('.fit-status').inner_text())[1]);assert abs(strength-62)<=3
  page.get_by_role('button',name='Use fitted blend strength').click();assert int(page.get_by_role('slider',name='Artist physique strength').input_value())==strength
  click(page,'ownArtistCancel');assert save_text(page)==source_before
  print('Offline authored artist silhouette fit and atomic preview cancel PASS',flush=True)
  source_before=save_text(page);click(page,'ownArtistBlend');page.get_by_role('slider',name='Artist physique strength').fill('50');click(page,'ownArtistCancel');assert save_text(page)==source_before
  click(page,'ownArtistBlend');page.get_by_role('slider',name='Artist physique strength').fill('50');click(page,'ownArtistApply');assert save_text(page)!=source_before
  click(page,'undo');assert save_text(page)==source_before
  print('Offline live artist morph and exact cancel/undo PASS',flush=True)
  click(page,'ownArtistBlend');click(page,'ownArtistThirdSample');page.get_by_role('slider',name='Artist physique strength',exact=True).fill('30');page.get_by_role('slider',name='Additional sculpt strength',exact=True).fill('45')
  assert 'Base 25%' in page.locator('#ownArtistWeights').inner_text();click(page,'ownArtistApply');assert save_text(page)!=source_before;click(page,'undo');assert save_text(page)==source_before
  print('Offline three-sculpt palette and exact undo PASS',flush=True)
  click(page,'ownArtistBlend');click(page,'ownArtistThirdSample');click(page,'ownArtistPhotoFit');page.get_by_role('button',name='Try known 35% + 25% artist sample').click()
  page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Controlled sample:')",timeout=30000)
  page.get_by_role('button',name='Fit artist blend',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Artist blend ')",timeout=120000)
  am,bm=map(int,re.search(r'Artist blend (\d+)% \+ (\d+)%',page.locator('.fit-status').inner_text()).groups());assert abs(am-35)<=3 and abs(bm-25)<=3
  page.get_by_role('button',name='Use fitted blend strength').click();assert int(page.locator('#ownArtistStrength').input_value())==am and int(page.locator('#ownArtistThirdStrength').input_value())==bm
  click(page,'ownArtistCancel');assert save_text(page)==source_before
  print('Offline three-sculpt calibrated photo fit PASS',flush=True)
  click(page,'ownArtistBlend');click(page,'ownArtistThirdSample');click(page,'ownArtistPhotoFit')
  page.get_by_role('button',name='Try offset camera artist sample').click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Controlled sample:')",timeout=30000)
  assert page.get_by_label('Refine camera angles').is_checked()
  page.get_by_role('button',name='Fit artist blend',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Artist blend ')",timeout=180000)
  assert 'Estimated yaw' in page.locator('.fit-status').inner_text()
  page.get_by_role('button',name='Use fitted blend strength').click();click(page,'ownArtistCancel');assert save_text(page)==source_before
  print('Offline artist camera refinement PASS',flush=True)

  click(page,'ownArtistBlend');click(page,'ownArtistThirdSample');page.locator('#ownArtistStrength').fill('30');page.locator('#ownArtistThirdStrength').fill('45')
  with page.expect_download() as palette_dl:click(page,'ownPaletteSave')
  palette_bytes=Path(palette_dl.value.path()).read_bytes()
  with page.expect_download() as mix_dl:click(page,'ownArtistLayers')
  import struct
  mix_raw=Path(mix_dl.value.path()).read_bytes();_,ja,jl,_,_=struct.unpack_from('<5Q',mix_raw,16);mix_meta=json.loads(mix_raw[ja:ja+jl])['meshes'][0];assert [x['name'] for x in mix_meta['layers']]==['ARTIST A 30%','ARTIST B 45%']
  click(page,'ownArtistCancel');assert save_text(page)==source_before
  print('Offline native independent artist mix layers PASS',flush=True)
  page.locator('#ownPaletteFile').set_input_files({'name':'offline.posemorphs','mimeType':'application/octet-stream','buffer':palette_bytes})
  status(page,'ownStatus','Artist palette reopened',60000);assert page.locator('#ownArtistStrength').input_value()=='30' and page.locator('#ownArtistThirdStrength').input_value()=='45'
  click(page,'ownArtistCancel');assert save_text(page)==source_before
  print('Offline portable artist palette exact reopen PASS',flush=True)
  click(page,'ownArtistBlend');click(page,'ownArtistThirdSample');page.locator('#ownArtistStrength').fill('30');page.locator('#ownArtistThirdStrength').fill('45');click(page,'ownArtistApply')
  assert json.loads(save_text(page))['version']==3





  click(page,'ownIndexedFit');status(page,'ownStatus','Indexed skeleton fitted',60000)
  click(page,'ownIndexedBind');status(page,'ownStatus','Exact original GNM vertex weights bound',60000)
  page.get_by_role('button',name='Pose',exact=True).click();page.get_by_role('button',name='Wave',exact=True).click()
  click(page,'export');page.locator('#nomArtistMix').check()
  with page.expect_download() as artist_dl:click(page,'nom')
  raw=Path(artist_dl.value.path()).read_bytes();import struct
  _,ja,jl,_,_=struct.unpack_from('<5Q',raw,16);am=json.loads(raw[ja:ja+jl])['meshes'][0];assert [x['name'] for x in am['layers']]==['ARTIST A 30%','ARTIST B 45%','BODY POSE']
  print('Offline posed artist A/B component layers PASS',flush=True)
  page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
  with page.expect_download() as out:click(page,'nom')
  assert Path(out.value.path()).read_bytes()[:12]==b'Nomad Sculpt'
  click(page,'closeExport')
  if os.environ.get('POSEL_OFFLINE_HEAD_PACK'):
   page.locator('[data-tab=attach]').click()
   page.get_by_label('Open fitted head mesh').set_input_files(os.environ['POSEL_OFFLINE_HEAD_PACK'])
   page.get_by_label('Expression preview').wait_for(timeout=30000)
   click(page,'export');page.locator('#nomPhysique').check()
   with page.expect_download() as out:click(page,'nom')
   raw=Path(out.value.path()).read_bytes();import struct
   _,ja,jl,_,_=struct.unpack_from('<5Q',raw,16);m=json.loads(raw[ja:ja+jl])['meshes'][0]
   assert [x['name'] for x in m['layers']]==['PHYSIQUE','BODY POSE','EXPRESSION']
   click(page,'closeExport');page.get_by_role('button',name='Remove attached head').click()
   print('Offline indexed artist head and three native layers PASS',flush=True)
  page.get_by_role('button',name='Own',exact=True).click();click(page,'ownReturn')
  print('Offline indexed sculpt fit, bind and native artist layers PASS',flush=True)
  # Actual offline sample and Worker binding, native export, own recovery.
  page.get_by_role('button',name='Own',exact=True).click();click(page,'ownExample')
  status(page,'ownCounts','13,380');click(page,'ownWrists');click(page,'ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=60000)
  page.get_by_role('button',name='Pose',exact=True).click();page.get_by_role('button',name='Wave',exact=True).click()
  own=save_text(page);assert json.loads(own)['binding']
  details=page.locator('details').filter(has=page.locator('summary',has_text='My poses')).first
  if not details.evaluate('d=>d.open'):details.locator('summary').click()
  page.get_by_role('button',name='Browse starter poses',exact=True).click()
  page.locator('#poseGallery canvas').first.wait_for(timeout=30000)
  page.get_by_role('button',name='Choose Relaxed standing',exact=True).click()
  assert save_text(page)==own
  page.get_by_label('Pose name').fill('Offline wave');page.get_by_role('button',name='Save pose',exact=True).click()
  page.get_by_role('button',name='Browse poses visually',exact=True).click()
  page.locator('#poseGallery canvas').first.wait_for(timeout=30000)
  assert page.locator('#poseGallery canvas').first.evaluate('c=>new Set(c.getContext("2d").getImageData(0,0,c.width,c.height).data).size')>50
  page.get_by_role('button',name='Choose Offline wave',exact=True).click()
  assert save_text(page)==own
  print('Offline visual library on bound Own PASS',flush=True)
  click(page,'export');page.locator('#nomLayer').check()
  with page.expect_download() as out:click(page,'nom')
  assert Path(out.value.path()).stat().st_size>500000
  posed_path=Path(d)/'posed-own.nom';posed_path.write_bytes(Path(out.value.path()).read_bytes())
  with page.expect_download() as out:click(page,'glb')
  assert Path(out.value.path()).read_bytes()[:4]==b'glTF'
  with page.expect_download() as out:click(page,'rigGLB')
  assert Path(out.value.path()).read_bytes()[:4]==b'glTF'
  click(page,'referenceSheet');assert 'Ready' in page.locator('#sheetStatus').text_content()
  with page.expect_download() as out:click(page,'saveSheet')
  assert Path(out.value.path()).read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
  click(page,'closeSheet');click(page,'workspace');wait_draft(page,own);status(page,'recoveryStatus','Local only;')
  # Verify exact stored own project before closing, then reopen via direct URL.
  actual=page.evaluate("""()=>new Promise((resolve,reject)=>{const r=indexedDB.open('PoseLab-Studio-recovery-v1');r.onsuccess=()=>{const q=r.result.transaction('draft').objectStore('draft').get('latest');q.onsuccess=()=>resolve(q.result.text);q.onerror=()=>reject(q.error)};r.onerror=()=>reject(r.error)})""")
  assert actual==own, [k for k in json.loads(own) if json.loads(own)[k]!=json.loads(actual).get(k)]
  page.close();page=open_page(root+f'offline/{release}/');click(page,'workspace');click(page,'restoreRecovery');status(page,'recoveryStatus','Restored.');assert save_text(page)==own
  # Change only skin weights, not driver pose/mesh, and prove the local
  # revision signature captures the new in-place binding arrays.
  page.get_by_role('button',name='Own',exact=True).click();click(page,'ownRestoreBind');source=save_text(page)
  click(page,'ownPaintWeights');page.locator('#ownBone').select_option(label='left hand');click(page,'front');page.wait_for_timeout(300)
  page.locator('#ownWeightMirror').check();assert '100%' in page.locator('#ownMirrorCoverage').inner_text()
  box=page.locator('#canvas canvas').bounding_box();x=box['x']+box['width']*.55;y=box['y']+box['height']*.31
  page.locator('#ownWeightRadius').fill('15');page.touchscreen.tap(x,y);click(page,'orbit')
  painted=save_text(page);before=json.loads(source);after=json.loads(painted)
  assert before['mesh']==after['mesh'] and before['driver']==after['driver'] and before['binding']['weights']!=after['binding']['weights']
  click(page,'workspace');wait_draft(page,painted)
  page.close();page=open_page(root+f'offline/{release}/');click(page,'workspace');click(page,'restoreRecovery');status(page,'recoveryStatus','Restored.');assert save_text(page)==painted
  print('Offline edited weights recovery PASS',flush=True)
  # Native Photo picker on the actual bound, painted Own rig: generic MIME
  # bytes must decode and match with the origin genuinely disconnected.
  page.get_by_role('button',name='Photo',exact=True).click()
  with page.expect_file_chooser() as chooser:page.locator('#choosePhoto').tap()
  chooser.value.set_files({'name':'reference.jpg','mimeType':'application/octet-stream','buffer':sample.read_bytes()})
  status(page,'photoStatus','Person detected',120000);click(page,'matchPhoto');status(page,'photoStatus','joints matched')
  matched=json.loads(save_text(page));orig=json.loads(painted)
  assert matched['mesh']==orig['mesh'] and matched['binding']==orig['binding'] and matched['driver']['rotations']!=orig['driver']['rotations']
  print('Offline generic-MIME bound Own photo match PASS',flush=True)
  # Reopen exact earlier custom project with native chooser while offline.
  # A provider may present neither recognized extension type nor JSON MIME.
  with page.expect_file_chooser() as project:page.locator('#open').tap()
  assert project.value.element.get_attribute('accept') is None
  project.value.set_files({'name':'existing.poselab','mimeType':'application/octet-stream','buffer':painted.encode()})
  status(page,'ownStatus','Own-character project loaded')
  assert save_text(page)==painted
  print('Offline unrestricted project picker PASS',flush=True)


  # The just-exported posed own NOM can also be detected and fitted entirely offline.
  page.get_by_role('button',name='Own',exact=True).click()
  page.locator('#ownFile').set_input_files(str(posed_path));status(page,'ownStatus','Mesh imported')
  click(page,'ownAutoPose');status(page,'ownStatus','body joints',120000)
  assert 'Inspect front/side' in page.locator('#ownStatus').inner_text()
  print('Offline posed-mesh auto-fit PASS',flush=True)
  assert not errors,errors
  print('P7 offline PASS: sealed cache, corrupt update refusal, cold launch, exact canonical and Own recovery, quota preservation, actual local photo and Worker, native NOM',flush=True)
  b.close()
