"""H51 actual mobile browser: composer transaction, live shape, native export, cold offline."""
from playwright.sync_api import sync_playwright
import os,json,pathlib,struct
out=pathlib.Path('/tmp/h51-make-style');out.mkdir(exist_ok=True)
url=os.environ.get('POSEL_H51_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 c=b.new_context(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=90000)
 def dl(id,name):
  with page.expect_download(timeout=90000) as d:page.locator('#'+id).click()
  f=out/name;d.value.save_as(f);return f.read_bytes()
 def save(name):return json.loads(dl('save',name+'.posehair'))
 def wait_style():
  page.wait_for_function("document.querySelector('#composeStatus').textContent.includes('editable guides')&&!document.querySelector('#previewApply').disabled",timeout=120000)
 def select_zone(zone,choice):
  page.locator('[data-zone='+zone+']').tap();page.locator('[data-choice='+choice+']').tap();wait_style()
 page.locator('[data-page=library]').click()
 page.locator('[data-style=crop]').click();old=save('old')
 page.locator('[data-page=compose]').click();page.locator('#composeStart').click();wait_style()
 assert page.locator('#save').is_disabled() and page.locator('#export').is_disabled()
 assert '408 preview guides' in page.locator('#stats').inner_text()
 assert page.locator('#composeCards img').count()==5
 page.wait_for_function("[...document.querySelectorAll('#composeCards img')].every(i=>i.complete&&i.naturalWidth===224)")
 page.screenshot(path=str(out/'composer.png'))
 page.locator('#previewCancel').click();assert save('cancel')==old
 page.locator('#composeStart').click();wait_style()
 select_zone('fringe','blunt');select_zone('crown','raised');select_zone('left','long');select_zone('right','shaved');select_zone('back','flowing')
 page.locator('[data-zone=left]').click()
 page.locator('#composeLength').evaluate("(el)=>{el.value='1.4';el.dispatchEvent(new Event('input',{bubbles:true}))}")
 wait_style()
 page.locator('#previewApply').click();styled=save('styled')
 assert 250<len(styled['guides'])<=720
 assert {g['group'] for g in styled['guides']}=={'Fringe','Sides','Back','Crown'}
 assert len({g['id'] for g in styled['guides']})==len(styled['guides'])
 page.locator('#undo').click();assert save('undo')==old
 page.locator('#redo').click();assert save('redo')==styled
 page.locator('#side').click();page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')",timeout=90000)
 page.screenshot(path=str(out/'style.png'))
 page.locator('#export').click();nom=dl('nomTextured','style.nom');size=struct.unpack_from('<Q',nom,32)[0];meta=json.loads(nom[72:72+size]);assert meta['meshes'][0]['count_face']==sum(g['segments']*2 for g in styled['guides']);glb=dl('glb','style.glb');assert glb[:4]==b'glTF'
 page.locator('#closeExport').click()
 page.locator('#projectFile').set_input_files(str(out/'styled.posehair'));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')",timeout=90000)
 assert save('reopened')==styled
 page.locator('[data-page=compose]').click();page.locator('#hairPrepareOffline').click();page.wait_for_function("document.querySelector('#hairOfflineStatus').textContent.includes('Prepared H51.0')",timeout=120000)
 cold=c.new_page();cold.on('pageerror',lambda e:errors.append(str(e)));c.set_offline(True);cold.goto(url);cold.wait_for_selector('#loading',state='hidden',timeout=90000)
 cold.locator('[data-page=compose]').click();cold.locator('#composeStart').click()
 cold.wait_for_function("document.querySelector('#composeStatus').textContent.includes('editable guides')",timeout=120000)
 cold.locator('#previewApply').click()
 assert not cold.locator('#save').is_disabled()
 assert not errors,errors
 print('PASS H51 independent composer cards, preview/cancel, mixed zones, length, native quads, exact Undo/Redo/Open, cold offline composer.')
 b.close()
