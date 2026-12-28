"""Project name and actual emitted NOM metadata at the existing artist entry points."""
from workflow_nav import go_tab
import json,os,struct,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_save import save_text
URL=os.environ.get('POSELAB_TEST_URL','http://127.0.0.1:8765/Studio/')
pack=os.environ.get('POSEL_REAL_HEAD_PACK')
def native(raw):
 assert raw.startswith(b'Nomad Sculpt')
 size,ja,jl,ba,bl=struct.unpack_from('<5Q',raw,16)
 assert size==len(raw)
 return json.loads(raw[ja:ja+jl])
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(URL);page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(id):page.locator('#'+id).click()
 def save():
  with page.expect_download() as dl:click('save')
  f=dl.value;return f.suggested_filename,Path(f.path()).read_bytes()
 def workspace_name(name=None):
  click('workspace')
  assert page.evaluate('document.activeElement.id')!='workspaceProjectName'
  inp=page.locator('#workspaceProjectName')
  if name is not None:inp.fill(name)
  result=inp.input_value();click('closeWorkspace');return result
 def project_open(raw,notice):
  page.locator('#projectFile').set_input_files({'name':'generic.poselab','mimeType':'application/octet-stream','buffer':raw})
  page.wait_for_function('(n)=>document.querySelector("#notice").textContent.includes(n)',arg=notice,timeout=30000)
 def export_open(layer=True):
  click('export')
  assert page.evaluate('document.activeElement.id')!='exportProjectName'
  page.locator('#nomLayer').set_checked(layer)
  assert page.locator('#nomPreparedSummary').is_visible(),page.locator('#nomShareStatus').text_content()
 def nom():
  shown=page.locator('#nomPreparedSummary').inner_text()
  with page.expect_download() as dl:click('nom')
  f=dl.value;raw=Path(f.path()).read_bytes();meta=native(raw)
  assert f.suggested_filename==page.locator('#nomPreparedName').inner_text()
  for key,text in [('count_vertex','vertices'),('count_face','faces'),('count_uv','UV vertices')]:assert f"{sum(m[key] for m in meta['meshes']):,} {text}" in shown,shown
  for i,m in enumerate(meta['meshes']):
   row=page.locator('#nomPreparedObjects li').nth(i).inner_text()
   for layer in m['layers']:assert layer['name'] in row,row
   if not m['layers']:assert 'no editable sculpt layers' in row
  click('closeExport');return f.suggested_filename,raw,meta
 page.get_by_role('button',name='Wave',exact=True).click()
 baseline_name,baseline=save();assert baseline_name=='PoseLab-character.poselab'
 export_open();old_nom_name,base_nom,_=nom();assert old_nom_name=='PoseLab-GNM-POSE.nom'
 assert workspace_name('Giant 01')=='Giant 01'
 name,raw=save();assert name=='Giant 01.poselab'
 obj=json.loads(raw);assert obj.pop('projectName')=='Giant 01' and obj==json.loads(baseline)
 export_open();assert page.locator('#exportProjectName').input_value()=='Giant 01'
 n,r,m=nom();assert n=='Giant 01-POSE.nom' and r==base_nom
 # Naming from the drag-safe modal updates only names; save and reopen both.
 export_open();page.locator('#exportProjectName').fill('Giant 02')
 n,r,m=nom();assert n=='Giant 02-POSE.nom' and r==base_nom
 assert workspace_name()=='Giant 02'
 project_open(raw,'Project loaded');assert workspace_name()=='Giant 01'
 project_open(b'{"format":"Not PoseLab","projectName":"bad"}','Not a PoseLab project');assert workspace_name()=='Giant 01'
 project_open(baseline,'Project loaded');assert workspace_name()==''
 assert save_text(page)==baseline.decode()
 # Bound Own: use actual indexed sculpt, not a test mesh.
 page.locator('[data-tab=own]').click();click('ownIndexedExample')
 page.wait_for_selector('#ownIndexedFit',state='visible',timeout=60000)
 click('ownIndexedFit');page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Indexed skeleton fitted')")
 click('ownIndexedBind');page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click()
 workspace_name('Custom giant')
 name,own=save();assert name=='Custom giant.poselab' and json.loads(own)['format']=='PoseLab own' and json.loads(own)['projectName']=='Custom giant'
 export_open();page.locator('#nomPhysique').check();n,r,m=nom()
 assert n=='Custom giant-PHYSIQUE.nom' and [l['name'] for l in m['meshes'][0]['layers']]==['PHYSIQUE','BODY POSE']
 project_open(baseline,'Project loaded');project_open(own,'Own-character project loaded')
 assert workspace_name()=='Custom giant' and json.loads(save_text(page))==json.loads(own)
 if pack:
  # Canonical head pack actual two-mesh output with independent layer lists.
  project_open(baseline,'Project loaded')
  workspace_name('Head study')
  go_tab(page,'attach')
  page.get_by_label('Open fitted head mesh').set_input_files(pack)
  page.get_by_label('Expression preview').wait_for(timeout=30000)
  name,assembly=save();assert name=='Head study.poselab' and json.loads(assembly)['format']=='PoseLab assembly' and json.loads(assembly)['projectName']=='Head study'
  export_open();n,r,m=nom();assert n=='Head study-POSE-BODY-HEAD.nom' and len(m['meshes'])==2
  project_open(baseline,'Project loaded');project_open(assembly,'Assembled head and body restored.')
  assert workspace_name()=='Head study';assert json.loads(save_text(page))==json.loads(assembly)
 # Named project is also part of the automatic local draft, not merely
 # a download label. Compare the settled IDB value then reload and restore.
 workspace_name('Recovery study')
 expected=save_text(page)
 for _ in range(50):
  stored=page.evaluate("""()=>new Promise(resolve=>{let q=indexedDB.open('PoseLab-Studio-recovery-v1',1);q.onerror=()=>resolve(null);q.onsuccess=()=>{let db=q.result,x=db.transaction('draft').objectStore('draft').get('latest');x.onsuccess=()=>{db.close();resolve(x.result?.text||null)};x.onerror=()=>{db.close();resolve(null)}}})""")
  if stored==expected:break
  page.wait_for_timeout(300)
 else:raise AssertionError('Named recovery draft not saved exactly')
 page.reload();page.wait_for_selector('body[data-ready=true]',timeout=90000)
 click('workspace');page.wait_for_function("!document.querySelector('#restoreRecovery').disabled");click('restoreRecovery')
 page.wait_for_function("document.querySelector('#recoveryStatus').textContent.includes('Restored.')")
 assert workspace_name()=='Recovery study' and save_text(page)==expected
 # Other download naming routes retain the same actual data types.
 project_open(baseline,'Project loaded');workspace_name('Mesh study');export_open(False)
 with page.expect_download() as dl:click('obj')
 f=dl.value;assert f.suggested_filename=='Mesh study.obj' and Path(f.path()).read_text().startswith('# PoseLab')
 with page.expect_download() as dl:click('glb')
 f=dl.value;assert f.suggested_filename=='Mesh study.glb' and Path(f.path()).read_bytes()[:4]==b'glTF'
 click('closeExport')
 assert not errors,errors
 print('PASS: actual canonical + named/legacy save/reopen, bad file preserves name, bound indexed Own, native byte/count/layer proof, named recovery and OBJ/GLB'+(' + two-mesh assembly' if pack else ''),flush=True)
 b.close()
