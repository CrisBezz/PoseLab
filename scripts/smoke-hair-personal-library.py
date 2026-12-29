"""H44 actual mobile HairLab: complete-project library, exact native reopen and guarded import."""
import os,json,pathlib,tempfile,subprocess
from playwright.sync_api import sync_playwright
url=os.environ.get('POSEL_HAIR_LIBRARY_URL','http://127.0.0.1:8744/HairLab/')
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as p:
 folder=pathlib.Path(tmp);fixture=folder/'Sculpted-reference.obj'
 subprocess.run(['node','scripts/test-hair-own-head.mjs'],env={**os.environ,'POSEL_OWN_HEAD_FIXTURE':str(fixture)},check=True)
 browser=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 def load():
  page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(q):page.locator(q).tap()
 def stage(a,b):tap('button[data-workspace='+a+']');tap('[data-page='+b+']')
 def dl(id):
  with page.expect_download(timeout=60000) as d:tap('#'+id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def status(phrase):
  page.wait_for_function("s=>document.querySelector('#personalLibraryStatus').textContent.includes(s)",arg=phrase,timeout=60000)
 def library():
  stage('guides','library')
  if not page.locator('#personalLibraryTools').evaluate('(e)=>e.open'):tap('#personalLibraryTools summary')
  page.wait_for_function("!document.querySelector('#personalLibraryRefresh').disabled",timeout=60000)
 def name(value):page.locator('#personalLibraryName').fill(value)
 def save_style(value):
  name(value);tap('#personalLibrarySave');status('Saved '+value)
 def select(value):page.locator('#personalLibrarySelect').select_option(label=value)
 def export_nom():
  tap('#export');data=dl('nomTextured');tap('#closeExport');return data
 def field(id,v):
  page.locator('#'+id).fill(str(v));page.locator('#'+id).dispatch_event('change')
 load();stage('guides','library');tap('[data-style=crop]')
 stage('cards','shape');tap('[data-group=Crown]');tap('#cardLayerMaterial summary');field('cardTint','#ee4411');field('cardRoughness',.2)
 stage('hair','stack');page.locator('#modifierKind').select_option('length');tap('#modifierAdd')
 library();canonical=save();canonical_nom=export_nom();save_style('My crop')
 assert '1 / 24' in page.locator('#personalLibraryCapacity').inner_text()
 assert page.locator('#personalLibraryThumb').is_visible()
 assert json.loads(dl('personalLibraryDownload'))==canonical
 tap('[data-style=bob]');different=save();assert different!=canonical
 library();select('My crop');tap('#personalLibraryOpen');status('Opened My crop')
 assert save()==canonical and export_nom()==canonical_nom
 path=folder/'ordinary.posehair';path.write_text(json.dumps(different));page.locator('#projectFile').set_input_files(str(path))
 # Render completion can replace the transient reopen toast; wait for the project transaction instead.
 page.wait_for_function("!document.querySelector('#open').disabled&&!document.querySelector('#save').disabled",timeout=60000);assert save()==different
 stage('guides','library')
 if not page.locator('#headTools').evaluate('(e)=>e.open'):tap('#headTools summary')
 page.locator('#ownHeadFile').set_input_files(str(fixture))
 page.wait_for_function("document.querySelector('#headName').textContent.startsWith('Own head')&&!document.querySelector('#open').disabled",timeout=60000)
 for _ in range(3):
  tap('#ownHeadX');page.wait_for_function("!document.querySelector('#ownHeadX').disabled",timeout=60000)
 field('ownHeadHeight',38);tap('#ownHeadApplySize');page.wait_for_function("!document.querySelector('#ownHeadX').disabled",timeout=60000)
 tap('[data-style=crop]');custom=save();assert custom['version']==3 and custom['guides']
 custom_nom=export_nom()
 library();save_style('Own sculpt');assert '2 / 24' in page.locator('#personalLibraryCapacity').inner_text()
 name('Own sculpt A');tap('#personalLibraryRename');status('Renamed saved hairstyle to Own sculpt A')
 assert json.loads(dl('personalLibraryDownload'))==custom
 backup=dl('personalLibraryBackup');bundle=json.loads(backup);assert len(bundle['entries'])==2
 malformed=json.loads(backup);bad=json.loads(malformed['entries'][1]['raw']);bad['guides'][0]['points']=[];malformed['entries'][1]['raw']=json.dumps(bad)
 invalid=folder/'invalid.posehairlibrary';invalid.write_text(json.dumps(malformed))
 page.locator('#personalLibraryFile').set_input_files(str(invalid));page.wait_for_function("!document.querySelector('#personalLibraryImport').disabled",timeout=60000)
 assert '2 / 24' in page.locator('#personalLibraryCapacity').inner_text() and save()==custom
 assert dl('personalLibraryBackup')==backup
 page.evaluate("""()=>{window.originalLibraryAdd=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(...x){if(this.name==='projects')throw new DOMException('quota','QuotaExceededError');return window.originalLibraryAdd.apply(this,x)}}""")
 name('Quota failure');tap('#personalLibrarySave');status('Device storage is full')
 page.evaluate("()=>IDBObjectStore.prototype.add=window.originalLibraryAdd")
 tap('#personalLibraryRefresh');status('refreshed');assert '2 / 24' in page.locator('#personalLibraryCapacity').inner_text()
 assert dl('personalLibraryBackup')==backup
 file=folder/'library.posehairlibrary';file.write_bytes(backup);page.locator('#personalLibraryFile').set_input_files(str(file));status('Imported 2 hairstyles')
 assert '4 / 24' in page.locator('#personalLibraryCapacity').inner_text() and save()==custom
 select('My crop (2)');assert json.loads(dl('personalLibraryDownload'))==canonical
 page.reload();page.wait_for_selector('#loading',state='hidden',timeout=60000);library()
 assert '4 / 24' in page.locator('#personalLibraryCapacity').inner_text()
 select('Own sculpt A');tap('#personalLibraryOpen');status('Opened Own sculpt A')
 assert save()==custom and export_nom()==custom_nom
 select('My crop (2)');tap('#personalLibraryDelete');status('Deleted My crop (2)')
 assert '3 / 24' in page.locator('#personalLibraryCapacity').inner_text() and save()==custom
 select('My crop');tap('#personalLibraryOpen');status('Opened My crop')
 assert save()==canonical and export_nom()==canonical_nom
 page.set_viewport_size({'width':820,'height':1180});assert page.locator('#personalLibraryTools').is_visible()
 assert not errors,errors
 print('PASS H44 mobile complete v2/v3 original head, guides, stack and card tint, actual thumbnail, persistent library and native NOM byte parity, rename, no-overwrite backup/import, malformed refusal, atomic quota rollback, delete and original Files open')
 browser.close()
