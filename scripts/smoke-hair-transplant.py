"""H42 actual mobile preview, target changes, cancellation and native roundtrip."""
import os,json,struct,tempfile,pathlib,subprocess,math
from PIL import Image,ImageChops
import io
from playwright.sync_api import sync_playwright
url=os.environ.get('POSEL_HAIR_TRANSPLANT_URL','http://127.0.0.1:8765/HairLab/')
folder=pathlib.Path(tempfile.mkdtemp());source=folder/'source.posehair';target=folder/'sculpted.obj'
subprocess.run(['node','scripts/test-hair-transplant.mjs'],env={**os.environ,'POSEL_TRANSPLANT_FIXTURE':str(target),'POSEL_TRANSPLANT_PROJECT':str(source)},check=True)
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(q):page.locator(q).tap()
 def dl(id):
  with page.expect_download(timeout=60000) as d:tap('#'+id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def opened(path):
  page.locator('#projectFile').set_input_files(str(path));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')",timeout=60000)
 def library():
  tap('button[data-workspace=guides]');tap('[data-page=library]')
  for q in ['#headTools','#headTransplantTools']:
   if not page.locator(q).evaluate('(e)=>e.open'):tap(q+' > summary')
 def slider(id,v):
  page.locator('#'+id).fill(str(v))
 def preview():
  page.locator('#transplantFile').set_input_files(str(target));page.wait_for_function("document.querySelector('#headName').textContent.startsWith('Preview')&&!document.querySelector('#previewActions').hidden&&!document.querySelector('#transplantUpdate').disabled",timeout=60000)
 def native():
  tap('#export');data=dl('nomTextured');tap('#closeExport');return data
 opened(source);original=save();assert len(original['guides'])>20 and original['modifierStacks'] and original['scalpMasks']
 oldnom=native();library();tap('#front');before_view=Image.open(io.BytesIO(page.locator('#canvas canvas').screenshot())).convert('RGB')
 # Explicit incompatible size refuses without modifying original project.
 slider('transplantHeight',12);page.locator('#transplantFile').set_input_files(str(target))
 page.wait_for_function("document.querySelector('#transplantStatus').textContent.includes('proportions')",timeout=60000)
 assert save()==original
 slider('transplantHeight',36);preview()
 assert page.locator('#save').is_disabled() and page.locator('#export').is_disabled()
 assert 'matched' in page.locator('#transplantStatus').inner_text()
 tap('#front');target_view=Image.open(io.BytesIO(page.locator('#canvas canvas').screenshot())).convert('RGB');assert ImageChops.difference(before_view,target_view).getbbox() is not None
 tap('#side')
 slider('transplantY',2);assert page.locator('#previewApply').is_disabled()
 tap('#transplantUpdate');assert not page.locator('#previewApply').is_disabled(),page.locator('#transplantStatus').inner_text()
 tap('#previewCancel');assert save()==original;assert native()==oldnom
 # Commit same actual target, preserve all metadata and modifier authorship.
 preview();tap('#previewApply');page.wait_for_function("document.querySelector('#headName').textContent.startsWith('Own head')&&!document.querySelector('#open').disabled",timeout=60000)
 applied=save();assert applied['version']==3 and applied['head'] is None and applied['ownHead'];assert 'scalpMasks' not in applied
 for key in ['modifierStacks','cardMaterials','cardUVRegions','hidden','appearance','strandSettings']:assert applied[key]==original[key],key
 assert len(applied['guides'])==len(original['guides'])
 def arc(g):return sum(math.dist(a,b) for a,b in zip(g['points'],g['points'][1:]))
 for old,new in zip(original['modifierSourceGuides'],applied['modifierSourceGuides']):
  assert old['id']==new['id'] and old['group']==new['group']
  assert abs(arc(old)-arc(new))<1e-10
 assert page.locator('#sendBody').is_disabled()
 tap('#undo');assert save()==original;assert native()==oldnom
 tap('#redo');assert save()==applied
 nom=native();assert nom!=oldnom
 path=folder/'target.posehair';path.write_text(json.dumps(applied))
 opened(path);assert save()==applied;assert native()==nom
 # Cross-topology roots measured against actual saved triangle mesh.
 script="""import fs from 'node:fs';import assert from 'node:assert/strict';import {readOwnHead} from './HairLab/own-head.js';import {createHairSurface} from './HairLab/card-shape.js';const p=JSON.parse(fs.readFileSync(process.argv[1])),h=readOwnHead(p.ownHead),s=createHairSurface(h.positions,h.triangles);const d=Math.max(...p.guides.map(g=>s.closest(g.points[0]).distance));assert(d<.005);console.log('Mobile maximum root offset mm',d*1000);"""
 subprocess.run(['node','--input-type=module','-e',script,str(path)],check=True)
 library();tap('#transplantReset');tap('#transplantNeutral');page.wait_for_function("document.querySelector('#headName').textContent.startsWith('Preview')",timeout=60000)
 tap('#previewApply');page.wait_for_function("document.querySelector('#headName').textContent.startsWith('GNM Body')",timeout=60000)
 returned=save();assert returned['version']==2 and 'ownHead' not in returned and len(returned['guides'])==len(original['guides'])
 tap('#undo');assert save()==applied
 page.set_viewport_size({'width':820,'height':1180});library();assert page.locator('#transplantFile').is_enabled()
 assert not errors,errors
 print('PASS H42 mobile actual changed viewport, own head preflight refusal, corrected preview, exact Cancel, paired cross-head Undo/Redo, v3 modifier project reload, native bytes, '+str(len(applied['guides']))+' roots; return to GNM and portrait')
 b.close()
