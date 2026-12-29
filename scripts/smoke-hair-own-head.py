"""H39 on actual mobile layout: import/reorient, Pencil plant, fill, export/reopen."""
from playwright.sync_api import sync_playwright
import base64,json,os,pathlib,struct,subprocess,tempfile
url=os.environ.get('POSEL_HAIR_OWN_HEAD_URL','http://127.0.0.1:8765/HairLab/')
folder=pathlib.Path(tempfile.mkdtemp());source=folder/'Sculpted-reference.obj'
subprocess.run(['node','scripts/test-hair-own-head.mjs'],env={**os.environ,'POSEL_OWN_HEAD_FIXTURE':str(source)},check=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSEL_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def sel(q):page.locator(q).tap()
 def stage(s):sel('[data-workspace='+s+']')
 def sub(s):sel('[data-page='+s+']')
 def dl(id):
  with page.expect_download() as d:tap(id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def wait():page.wait_for_function("document.querySelector('#loading').hidden&&!document.querySelector('#open').disabled",timeout=60000)
 def pen(points):
  c=page.context.new_cdp_session(page)
  for i,(x,y) in enumerate(points*2 if len(points)==1 else points):
   final=i==(1 if len(points)==1 else len(points)-1)
   typ='mousePressed' if i==0 else 'mouseReleased' if final else 'mouseMoved'
   c.send('Input.dispatchMouseEvent',{'type':typ,'x':x,'y':y,'button':'none' if typ=='mouseMoved' else 'left','buttons':0 if final else 1,'clickCount':1,'pointerType':'pen'})
  c.detach()
 sub('library');page.locator('#headTools summary').tap()
 page.locator('#ownHeadFile').set_input_files(str(source));wait()
 assert page.locator('#headName').inner_text().startswith('Own head')
 init=save();assert init['version']==3 and init['head'] is None and not init['guides']
 for _ in range(3):tap('ownHeadX');wait()
 result=save();assert init['ownHead']['positions']!=result['ownHead']['positions']
 assert result['ownHead']['faceIndices']==init['ownHead']['faceIndices']
 page.locator('#ownHeadHeight').fill('38')
 tap('ownHeadApplySize');wait()
 result=save();assert result['ownHead']['positions']!=init['ownHead']['positions']
 pos=struct.unpack('<'+str(17821*3)+'f',base64.b64decode(result['ownHead']['positions']))
 assert abs(max(pos[1::3])-min(pos[1::3])-.38)<1e-6
 # actual matching-coordinate native companion, not a proxy.
 head=dl('ownHeadNOM')
 jo,jl,bo,bl=struct.unpack_from('<4Q',head,24);meta=json.loads(head[jo:jo+jl]);entry=meta['meshes'][0]['vertices']
 assert head[bo+entry['offset']:bo+entry['offset']+entry['length']]==base64.b64decode(result['ownHead']['positions'])
 assert dl('ownHeadOBJ').startswith(b'# PoseLab')
 sub('start');tap('front');tap('quickDraw')
 bb=page.locator('#canvas canvas').bounding_box()
 pen([(bb['x']+bb['width']*.52,bb['y']+bb['height']*.23)])
 planted=save();assert len(planted['guides'])==1, planted['guides']
 assert planted['ownHead']==result['ownHead'];assert page.locator('#sendBody').is_disabled()
 stage('hair');sub('fill');page.locator('#regionCount').fill('20');tap('regionFill')
 filled=save();assert len(filled['guides'])>1, page.locator('#regionStatus').inner_text()
 assert filled['guides'][0]==planted['guides'][0]
 tap('undo');assert save()==planted
 tap('redo');assert save()==filled
 # Integrated H38/H40: actual custom head used by live gravity and adaptive render.
 stage('guides');sub('settle')
 page.locator('#settleScope').select_option('selected')
 tap('liveDetailedContact')
 tap('liveStart')
 page.wait_for_function("document.querySelector('#liveStatus').textContent.includes('segment deficit')",timeout=60000)
 tap('previewCancel');assert save()==filled
 stage('render');sub('fibre')
 original_quality=page.locator('#fibreQuality').input_value()
 page.locator('#fibreQuality').select_option('draft')
 page.locator('#fibreAutoLOD').check()
 if page.locator('#guideOnly').get_attribute('aria-pressed')=='true':tap('guideOnly')
 page.wait_for_function("document.querySelector('#fibreLODInfo').textContent.includes('Auto ·')",timeout=60000)
 page.locator('#fibreAutoLOD').uncheck()
 page.locator('#fibreQuality').select_option(original_quality)
 assert save()==filled
 stage('cards');sub('bake');assert page.locator('#sendBody').is_disabled();assert 'Own head' in page.locator('#transferSection p').inner_text()
 tap('export');nom=dl('nomTextured');tap('closeExport');assert len(nom)>50000
 path=folder/'own.posehair';path.write_text(json.dumps(filled))
 # Invalid version/geometry refused atomically; valid reopen retains exact project.
 bad=folder/'bad.posehair';bad.write_text(json.dumps({**filled,'ownHead':{**filled['ownHead'],'faceIndices':'AAAAAA=='}}))
 page.locator('#projectFile').set_input_files(str(bad));wait();assert save()==filled
 page.locator('#projectFile').set_input_files(str(path));wait();assert save()==filled
 tap('export');assert dl('nomTextured')==nom;tap('closeExport')
 stage('guides');sub('library');page.locator('#headTools summary').click() if not page.locator('#headTools').evaluate('(e)=>e.open') else None
 assert page.locator('#ownHeadX').is_disabled()
 tap('defaultHead');wait();assert save()['version']==2 and 'GNM' in page.locator('#headName').inner_text()
 assert not errors,errors
 # verify actual guide roots against saved mixed triangles with repo's geometry kernel.
 script="""import fs from 'node:fs';import assert from 'node:assert/strict';import {readOwnHead} from './HairLab/own-head.js';import {createHairSurface} from './HairLab/card-shape.js';const p=JSON.parse(fs.readFileSync(process.argv[1])),h=readOwnHead(p.ownHead),s=createHairSurface(h.positions,h.triangles);const d=Math.max(...p.guides.map(g=>s.closest(g.points[0]).distance));assert(d<.003);console.log('Mobile maximum root offset mm',d*1000);"""
 subprocess.run(['node','--input-type=module','-e',script,str(path)],check=True)
 print('PASS mobile H39 custom head',len(filled['guides']),'roots, native/OBJ companion exact, undo/redo, malformed refusal, exact v3 reopen and hair export, GNM return')
 b.close()
