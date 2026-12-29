"""Actual H9 gallery, fourteen true scaffold presets, undo and native export."""
from playwright.sync_api import sync_playwright
import os,json,pathlib,struct
out=pathlib.Path('/tmp/hair-starters-smoke');out.mkdir(exist_ok=True)
url=os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'THREE.WebGLProgram' in m.text else None)
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def dl(id,name):
  with page.expect_download() as d:page.locator('#'+id).click()
  f=out/name;d.value.save_as(f);return f.read_bytes()
 def save(name):return json.loads(dl('save',name+'.posehair'))
 page.locator('#starterLibrary summary').click()
 assert page.locator('[data-artist-style]').count()==14
 sources=page.locator('#artistStyles img').evaluate_all('(els)=>els.map(e=>e.src)')
 assert len(sources)==14 and len(set(sources))==14 and all(x.startswith('data:image/webp;base64,') for x in sources)
 page.locator('#artistStyles img').last.scroll_into_view_if_needed()
 page.wait_for_function("Array.from(document.querySelectorAll('#artistStyles img')).every(e=>e.complete&&e.naturalWidth===224)",timeout=15000)
 styles={}
 for id,count in [('sidepart',228),('centrepart',228),('layers',228),('slickback',224),('curlycrop',224),('ponytail',183)]:
  page.locator('[data-artist-style='+id+']').click();page.wait_for_selector('#loading',state='hidden',timeout=60000)
  page.wait_for_function("n=>document.querySelector('#stats').textContent.startsWith(n+' visible')",arg=count,timeout=60000)
  styles[id]=save(id);assert len(styles[id]['guides'])==count and styles[id]['fitWholeStyle']
  assert len({g['id'] for g in styles[id]['guides']})==count
  assert len(styles[id]['hidden'])==0
 assert len(set(json.dumps(x['guides']) for x in styles.values()))==6
 assert min(p[1] for g in styles['layers']['guides'] for p in g['points'])<min(p[1] for g in styles['slickback']['guides'] for p in g['points'])-.10
 assert styles['curlycrop']['strandSettings']!=styles['slickback']['strandSettings']
 page.locator('#undo').click();assert save('undo')==styles['curlycrop']
 page.locator('#redo').click();assert save('redo')==styles['ponytail']
 page.locator('#side').click();page.locator('#renderToggle').click()
 page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('8,192 fibres')&&!document.querySelector('#captureStudio').disabled",timeout=60000)
 page.locator('#studioTools').evaluate('(el)=>el.open=true')
 dl('captureStudio','ponytail-studio.png')
 page.locator('#renderToggle').click()
 page.locator('#export').click();nom=dl('nomTextured','ponytail.nom');size=struct.unpack_from('<Q',nom,32)[0];meta=json.loads(nom[72:72+size]);assert meta['meshes'][0]['count_face']==sum(g['segments']*2 for g in styles['ponytail']['guides']);page.locator('#closeExport').click()
 page.locator('#projectFile').set_input_files(str(out/'layers.posehair'));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')",timeout=60000)
 assert save('layers-reopened')==styles['layers'];page.locator('#frame').click()
 # H20 dense styles: actual portable geometry, gallery selection and native export.
 dense={}
 for id in ['frenchbob','pixie','pompadour','coils','silk','twintails','lowbun','mohawk']:
  page.locator('[data-artist-style='+id+']').click();page.wait_for_selector('#loading',state='hidden',timeout=90000)
  page.wait_for_function("/^([3-6]\\d\\d) visible/.test(document.querySelector('#stats').textContent)",timeout=60000)
  dense[id]=save(id);assert 300<=len(dense[id]['guides'])<=720 and dense[id]['fitWholeStyle']
  assert len({g['id'] for g in dense[id]['guides']})==len(dense[id]['guides'])
 assert len({json.dumps(x['guides']) for x in dense.values()})==8
 page.locator('#undo').click();assert save('dense-undo')==dense['lowbun']
 page.locator('#redo').click();assert save('dense-redo')==dense['mohawk']
 page.locator('#projectFile').set_input_files(str(out/'silk.posehair'));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')",timeout=90000)
 assert save('silk-reopened')==dense['silk']
 page.locator('#export').click();nom=dl('nomTextured','silk.nom');size=struct.unpack_from('<Q',nom,32)[0];meta=json.loads(nom[72:72+size]);assert meta['meshes'][0]['count_face']==sum(g['segments']*2 for g in dense['silk']['guides']);page.locator('#closeExport').click()
 # Original three presets untouched, still selectable on a shared head.
 page.locator('[data-style=bob]').click();assert '80 visible' in page.locator('#stats').inner_text()
 assert not errors,errors
 print('PASS H20 fourteen real gallery thumbnails and editable distinct hairstyles; exact undo/redo/reopen, whole-style framing, rendered ponytail, textured native quads, old starter retained')
 b.close()
