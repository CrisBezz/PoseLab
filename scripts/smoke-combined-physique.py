"""P54–P56 integrated: calibration, scoped fit, true preview and native export."""
import gzip,json,os,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_save import save_text
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def button(name):return page.get_by_role('button',name=name,exact=True)
 def field(name):return page.get_by_label(name,exact=True)
 def save(real=False):return json.loads(save_text(page,real=real))
 button('Wave').tap();field('X').fill('0.08');base=save(True)
 page.locator('[data-stage=shape]').tap();button('Match physique from photos · beta').tap();button('Try local sculpt sample').tap()
 page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample: genuine GNM')",timeout=30000)
 for g in ['waist','hips','arms','legs']:field('Refine '+g).uncheck()
 side=page.locator('.physique-fit-card').nth(1);side.locator('summary').tap();field('Side custom confidence bands').check();field('Side upper confidence band').fill('10');field('Side lower confidence band').fill('4')
 with page.expect_download() as d:button('Save references').tap()
 raw=Path(d.value.path()).read_bytes();pack=json.loads(gzip.decompress(raw) if raw[:2]==b'\x1f\x8b' else raw)
 assert pack['settings']['localRegions']==['chest'] and pack['views'][1]['focusOverride']=={'top':10,'bottom':4}
 button('Fit physique').tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=180000)
 status=page.locator('.fit-status').inner_text();print(status,flush=True)
 assert 'Local refinement improved realistic fit' in status and 'Attempted local regions: Chest' in status and 'Confidence-weighted coverage' in status
 button('Preview fitted physique in 3D').tap();field('Fit strength').fill('50');button('Back to match · cancel preview').tap();assert page.locator('.fit-status').inner_text()==status
 button('Preview fitted physique in 3D').tap();field('Fit strength').fill('50');button('Apply preview strength').tap()
 fitted=save();assert fitted['version']==4 and fitted['rotations']==base['rotations'] and fitted['translation']==base['translation'] and fitted['expression']==base['expression']
 assert any(abs(v)>1e-4 for v in fitted['localShape'][:3]) and not any(fitted['localShape'][3:]);page.locator('#undo').tap();assert save()==base;page.locator('#redo').tap();assert save()==fitted
 page.locator('#export').tap();page.locator('#nomPhysique').check();page.locator('#nomLayer').check()
 with page.expect_download() as d:page.locator('#nom').tap()
 data=Path(d.value.path()).read_bytes();j,l,_,_=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0]
 assert (m['count_vertex'],m['count_face'])==(37105,37000) and [x['name'] for x in m['layers']]==['PHYSIQUE','BODY POSE']
 assert not errors,errors
 print('P54–P56 integrated browser PASS: per-view weights + selected chest field + preview cancel/apply, exact history, GNM topology and layered NOM.',flush=True)
 b.close()
