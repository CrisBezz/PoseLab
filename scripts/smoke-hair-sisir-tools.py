"""H10–H14 real HairLab viewport and portable/export state regression."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,os,struct
out=Path('/tmp/hair-sisir-smoke');out.mkdir(exist_ok=True)
url=os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'THREE.WebGLProgram' in m.text else None)
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def click(id):page.locator('#'+id).click()
 def expand(id):page.locator('#'+id).evaluate('(el)=>el.open=true')
 def slider(id,v):page.locator('#'+id).evaluate('(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}',v)
 def dl(id,name):
  with page.expect_download() as d:click(id)
  f=out/name;d.value.save_as(f);return f.read_bytes()
 def save(name):return json.loads(dl('save',name+'.posehair'))
 def penStroke(points):
  cdp=page.context.new_cdp_session(page)
  def dispatch(typ,pt):
   cdp.send('Input.dispatchMouseEvent',{'type':typ,'x':pt[0],'y':pt[1],'button':'left' if typ!='mouseMoved' else 'none','buttons':0 if typ=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
  dispatch('mousePressed',points[0])
  for pt in points[1:]:dispatch('mouseMoved',pt)
  dispatch('mouseReleased',points[-1])
 initial=save('initial')
 expand('scalpTools');click('maskMode');page.wait_for_timeout(120)
 page.screenshot(path=str(out/'scalp-neutral.png'))
 page.locator('#maskChannel').select_option('length');click('maskHigh')
 slider('strength',1)
 penStroke([(400,190),(420,185),(440,180),(460,185),(480,190)])
 page.wait_for_timeout(200)
 painted=save('painted');assert 'scalpMasks' in painted and painted['guides']==initial['guides'],page.locator('#hint').inner_text()
 page.screenshot(path=str(out/'scalp-painted.png'))
 click('undo');assert 'scalpMasks' not in save('mask-undo')
 click('redo');assert save('mask-redo')['scalpMasks']==painted['scalpMasks']
 # Portable pending masks must reopen exactly before any geometry edit.
 page.locator('#projectFile').set_input_files(str(out/'painted.posehair'))
 page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')",timeout=60000)
 assert save('reopened-mask')['scalpMasks']==painted['scalpMasks']
 click('maskApply');changed=save('length-applied');assert 'scalpMasks' not in changed and changed['guides']!=initial['guides']
 assert {g['id']:g['points'][0] for g in changed['guides']}=={g['id']:g['points'][0] for g in initial['guides']}
 click('undo');assert save('length-undo')['scalpMasks']==painted['scalpMasks']
 click('redo');assert save('length-redo')['guides']==changed['guides']
 # Density paint can explicitly remove guides; reset to original afterwards.
 click('maskMode');page.locator('#maskChannel').select_option('density');click('maskLow')
 penStroke([(395,190),(420,185),(440,180),(460,185),(485,190)])
 page.locator('#maskRemove').check();click('maskApply')
 fewer=save('density-applied');assert len(fewer['guides'])<len(changed['guides']),(len(fewer['guides']),page.locator('#hint').inner_text())
 page.locator('#maskRemove').uncheck();click('undo');click('undo')
 assert save('density-undo')['guides']==changed['guides']
 # Direct Trim / Grow uses the visible guide itself and one undo.
 page.locator('[data-group=Crown]').click();page.locator('[data-mode=length]').click()
 penStroke([(400,190),(420,185),(440,180),(460,185),(480,190)])
 trimmed=save('brush-trim');assert trimmed['guides']!=changed['guides'],page.locator('#hint').inner_text()
 assert all(a['points'][0]==bb['points'][0] for a,bb in zip(trimmed['guides'],changed['guides']))
 click('undo');assert save('brush-trim-undo')['guides']==changed['guides'];page.locator('[data-mode=view]').click()
 print('H10 PASS real Pencil geodesic mask, separate fields, exact portable reopen, root-pinned length edit and explicit density prune, Undo/Redo',flush=True)
 # H11 group card preview remains non-destructive until explicit Apply.
 expand('cardShapeTools');page.locator('#cardShapeScope').select_option('group');page.locator('#cardTipLock').check();slider('cardRidge',.6)
 assert page.locator('#save').is_disabled() and page.locator('#cardShapeApply').is_enabled()
 click('cardShapeCancel');assert save('card-cancel')['guides']==changed['guides']
 slider('cardRidge',.8);click('cardShapeApply')
 shaped=save('card-applied');assert shaped['guides']!=changed['guides']
 assert all(a['points'][0]==bb['points'][0] and a['points'][-1]==bb['points'][-1] for a,bb in zip(shaped['guides'],changed['guides']))
 print('H11 PASS group ridge live preview, Cancel/Apply and locked roots/tips',flush=True)
 # H12 build texture from actual fibres, native export retains geometry.
 expand('strandTools');click('bakeAtlas');baked=save('atlas-baked');assert baked['appearance']['imported'] and baked['guides']==shaped['guides']
 click('export');nom=dl('nomTextured','groom-baked.nom');assert nom.startswith(b'Nomad Sculpt')
 size=struct.unpack_from('<Q',nom,32)[0];meta=json.loads(nom[72:72+size]);assert meta['meshes'][0]['count_face']==sum(g['segments']*2 for g in shaped['guides']);click('closeExport')
 click('undo');assert save('atlas-undo')['appearance']==shaped['appearance']
 click('redo');assert save('atlas-redo')['appearance']==baked['appearance']
 print('H12 PASS actual atlas bytes, preserved guide geometry and native textured NOM, Undo/Redo',flush=True)
 # H13 real view-only lighting controls and exact native geometry/atlas.
 click('renderToggle');page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')&&!document.querySelector('#captureStudio').disabled",timeout=60000)
 expand('studioTools');base=page.locator('#canvas canvas').screenshot();slider('fibreRootBlend',0);slider('fibreScatter',1);slider('fibreContact',1)
 page.wait_for_timeout(150);after=page.locator('#canvas canvas').screenshot();assert after!=base
 render=save('render');assert render['renderSettings']['rootBlend']==0 and render['renderSettings']['scatter']==1 and render['renderSettings']['contact']==1
 assert render['appearance']==baked['appearance'] and render['guides']==baked['guides']
 dl('captureStudio','polished.png');click('renderToggle')
 print('H13 PASS real rendered pixels and settings, no mutation of exported atlas/guides',flush=True)
 # H14 choose a long hairstyle for coherent active group, tie then braid.
 expand('starterLibrary');page.locator('[data-artist-style=layers]').click();page.wait_for_selector('#loading',state='hidden',timeout=60000)
 page.locator('[data-group=Back]').click();before=save('long-before')
 expand('specialTools');click('tieGuides');tied=save('tie')
 assert tied['guides']!=before['guides'] and all(a['points'][0]==bb['points'][0] for a,bb in zip(tied['guides'],before['guides'])),page.locator('#hint').inner_text()
 click('undo');assert save('tie-undo')['guides']==before['guides']
 click('braidGuides');braided=save('braid');assert braided['guides']!=before['guides'],page.locator('#hint').inner_text()
 assert all(a['points'][0]==bb['points'][0] for a,bb in zip(braided['guides'],before['guides']))
 ply=dl('savePLY','braid.ply');assert b'comment sisir_unit m' in ply
 click('clear');page.locator('#guidePLY').set_input_files(str(out/'braid.ply'));page.wait_for_function("document.querySelector('#hint').textContent.includes('Imported')",timeout=60000)
 imported=save('ply-return');assert len(imported['guides'])==len(braided['guides'])
 print('H14 PASS active-group real tie/braid and Sisir-format guide PLY return, rooted guides',flush=True)
 assert not errors,errors
 b.close()
