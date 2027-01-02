"""H51 actual mobile browser: composer transaction, live shape, native export, cold offline."""
from playwright.sync_api import sync_playwright
import os,json,pathlib,struct
release=json.loads((pathlib.Path(__file__).resolve().parents[1]/'HairLab/hair-offline-manifest.json').read_text())['release']
out=pathlib.Path('/tmp/h52-make-style');out.mkdir(exist_ok=True)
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
 # Keep actual dense fibre geometry but use supported Draft/no shadows in software WebGL
 # to prevent renderer contention from timing out screenshots on CI.
 page.locator('[data-workspace=render]').click();page.locator('[data-page=fibre]').click()
 page.locator('#fibreQuality').select_option('draft');page.locator('#fibreShadow').uncheck()
 page.locator('[data-workspace=guides]').click();page.locator('[data-page=library]').click()
 page.locator('[data-style=crop]').click();old=save('old')
 page.locator('[data-page=compose]').click();page.locator('#composeStart').click();wait_style()
 assert page.locator('#save').is_disabled() and page.locator('#export').is_disabled()
 assert '408 preview guides' in page.locator('#stats').inner_text()
 assert page.locator('#composeCards img').count()==5
 page.wait_for_function("[...document.querySelectorAll('#composeCards img')].every(i=>i.complete&&i.naturalWidth===224)")
 page.screenshot(path=str(out/'composer.png'),timeout=120000)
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
 page.screenshot(path=str(out/'style.png'),timeout=120000)
 page.locator('#export').click();nom=dl('nomTextured','style.nom');size=struct.unpack_from('<Q',nom,32)[0];meta=json.loads(nom[72:72+size]);assert meta['meshes'][0]['count_face']==sum(g['segments']*2 for g in styled['guides']);glb=dl('glb','style.glb');assert glb[:4]==b'glTF'
 page.locator('#closeExport').click()
 page.locator('#projectFile').set_input_files(str(out/'styled.posehair'));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')&&!document.querySelector('#save').disabled",timeout=90000)
 assert save('reopened')==styled
 # H52: saved recipe is metadata only. Reopening it after actual manual guide
 # edits is a preview; cancel and one undo must restore the current geometry.
 saved=styled['makeStyleRecipe']
 assert saved['recipe']['left']['length']==1.4 and saved['recipe']['right']['choice']=='shaved'
 page.locator('[data-page=compose]').click()
 page.locator('#composeEdit').click();wait_style()
 assert page.locator('[data-zone=right] small').inner_text()=='Shaved'
 page.locator('[data-zone=left]').click();assert float(page.locator('#composeLength').input_value())==1.4
 page.locator('#previewCancel').click();assert save('recipe-cancel')==styled
 # Simulate an artist's independently sculpted control positions supplied by Files;
 # opening must honor the true saved guide coordinates, not rebuild from recipe.
 edited=json.loads(json.dumps(styled));edited['guides'][0]['points'][-1][0]+=.003
 edited_path=out/'manual.posehair';edited_path.write_text(json.dumps(edited))
 page.locator('#projectFile').set_input_files(str(edited_path))
 page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')&&!document.querySelector('#save').disabled",timeout=90000)
 assert save('edited')==edited
 page.locator('#composeEdit').click();wait_style();page.locator('#previewCancel').click()
 assert save('edited-cancel')==edited
 page.locator('#composeEdit').click();wait_style();page.locator('[data-zone=left]').click()
 page.locator('#composeLength').evaluate("(el)=>{el.value='.7';el.dispatchEvent(new Event('input',{bubbles:true}))}");wait_style()
 page.locator('#previewApply').click();new=save('recipe-applied')
 assert new['makeStyleRecipe']['recipe']['left']['length']==.7 and new['guides']!=edited['guides']
 page.locator('#undo').click();assert save('recipe-undo')==edited
 page.locator('#redo').click();assert save('recipe-redo')==new
 # Invalid metadata refuses atomically, never edits guide authority.
 malformed=json.loads(json.dumps(new));malformed['makeStyleRecipe']['blend']=2
 bad=out/'bad.posehair';bad.write_text(json.dumps(malformed))
 page.locator('#projectFile').set_input_files(str(bad))
 page.wait_for_function("document.querySelector('#hint').textContent.includes('Invalid saved Make-a-Style recipe')",timeout=90000)
 assert save('malformed-refusal')==new
 page.locator('#composeCombinations summary').click()
 assert page.locator('#composeCombinationCards img').count()==6
 page.wait_for_function("[...document.querySelectorAll('#composeCombinationCards img')].every(i=>i.complete&&i.naturalWidth===224)")
 page.screenshot(path=str(out/'combinations.png'),timeout=120000)
 page.locator('[data-combination=quiff-cut]').tap();wait_style()
 assert page.locator('[data-zone=right] small').inner_text()=='Shaved' and page.locator('[data-zone=left] small').inner_text()=='Shaved'
 page.locator('#previewApply').click();combo=save('combo')
 assert combo['makeStyleRecipe']['recipe']['crown']['choice']=='raised'
 page.locator('#undo').click();assert save('combo-undo')==new
 page.locator('#redo').click();assert save('combo-redo')==combo
 page.locator('#hairPrepareOffline').click();page.wait_for_function("release=>document.querySelector('#hairOfflineStatus').textContent.includes('Prepared '+release)",arg=release,timeout=120000)
 cold=c.new_page();cold.on('pageerror',lambda e:errors.append(str(e)));c.set_offline(True);cold.goto(url);cold.wait_for_selector('#loading',state='hidden',timeout=90000)
 cold.locator('[data-page=compose]').click();cold.locator('#composeStart').click()
 cold.wait_for_function("document.querySelector('#composeStatus').textContent.includes('editable guides')",timeout=120000)
 cold.locator('#previewApply').click()
 assert not cold.locator('#save').is_disabled()
 cold.locator('#projectFile').set_input_files(str(out/'combo.posehair'));cold.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')&&!document.querySelector('#save').disabled",timeout=90000)
 cold.locator('#composeEdit').click();cold.wait_for_function("document.querySelector('#composeStatus').textContent.includes('editable guides')",timeout=120000)
 cold.locator('#previewCancel').click();assert cold.locator('#composeEdit').is_visible()
 assert not errors,errors
 print('PASS H51/H52 independent composer cards, preview/cancel, mixed zones, length, native quads, exact Undo/Redo/Open, cold offline composer; saved recipe re-edit, authoritative independent guide edits, gallery and invalid recipe refusal.')
 b.close()
