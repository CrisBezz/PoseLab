"""Cross-feature proof: authored modifier source, live gravity, layer paint, tile and actual export."""
import os,json,struct,pathlib,tempfile
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_BUNDLE_URL','http://127.0.0.1:8765/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(q):page.locator(q).tap()
 def stage(a,b):tap('[data-workspace='+a+']');tap('[data-page='+b+']')
 def dl(id):
  with page.expect_download(timeout=60000) as d:tap('#'+id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 c=page.context.new_cdp_session(page)
 for t,x,y in [('mousePressed',508,233),('mouseReleased',508,233),('mousePressed',535,244),('mouseMoved',555,250),('mouseMoved',578,269),('mouseMoved',605,305),('mouseMoved',635,345),('mouseReleased',645,380)]:
  c.send('Input.dispatchMouseEvent',{'type':t,'x':x,'y':y,'button':'none' if t=='mouseMoved' else 'left','buttons':0 if t=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
 c.detach()
 initial=save();assert len(initial['guides'])==2
 stage('hair','stack');tap('[data-group=Crown]')
 page.locator('#modifierKind').select_option('length');tap('#modifierAdd')
 stage('render','colour');tap('[data-group=Crown]')
 page.locator('#fibreLayerBase').fill('#ff0808');page.locator('#fibreLayerBase').dispatch_event('change')
 palette=save();assert len(palette['modifierStacks']['Crown'])==1 and palette['modifierSourceGuides']==initial['guides']
 assert palette['fibreMaterials']['Crown']['base']=='#ff0808'
 stage('guides','settle');page.locator('#settleScope').select_option('group')
 tap('#liveStart');page.wait_for_function("document.querySelector('#liveStatus').textContent.includes('step ')",timeout=60000);page.wait_for_timeout(700);tap('#previewApply')
 settled=save();assert settled['modifierStacks']==palette['modifierStacks'] and settled['fibreMaterials']==palette['fibreMaterials']
 assert settled['modifierSourceGuides']!=palette['modifierSourceGuides'] and settled['guides']!=palette['guides']
 assert all(a['points'][0]==z['points'][0] for a,z in zip(initial['guides'],settled['modifierSourceGuides']))
 stage('cards','shape');tap('#cardTileGallery summary');page.locator('#cardTileScope').select_option('layer');tap('#cardTileThumbs [data-tile="2"]')
 tiled=save();assert tiled['modifierStacks']==settled['modifierStacks'] and tiled['fibreMaterials']==settled['fibreMaterials']
 assert all(g['tile']==2 for g in tiled['guides'] if g['group']=='Crown')
 assert all(g['tile']==2 for g in tiled['modifierSourceGuides'] if g['group']=='Crown')
 tap('#export');tap('#exportJumpFibres');nom=dl('fibreNOM');tap('#closeExport')
 count=struct.unpack_from('<Q',nom,32)[0];j=json.loads(nom[72:72+count]);assert j['meshes'][0]['colors']['type']=='u8rgbm'
 with tempfile.TemporaryDirectory() as tmp:
  path=pathlib.Path(tmp)/'bundle.posehair';path.write_text(json.dumps(tiled));page.locator('#projectFile').set_input_files(str(path));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')",timeout=60000)
  assert save()==tiled
 tap('#export');tap('#exportJumpFibres');assert dl('fibreNOM')==nom;tap('#closeExport')
 assert not errors,errors
 print('PASS cross-feature artist bundle: live raw guide edit with persistent stack, material and UV band, exact reload and actual coloured NOM parity')
 browser.close()
