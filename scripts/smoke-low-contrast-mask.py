"""Real browser default Auto rescue, source alpha holes and exact saved masks."""
import base64,gzip,io,json,os,pathlib
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from browser_save import save_text
source=json.loads(pathlib.Path('Studio/assets/physique-reference-sample.json').read_text())
raw,expected={},{}
for name in ['front','side']:
    img=np.array(Image.open(io.BytesIO(base64.b64decode(source[name]))).convert('RGBA'))
    mask=(np.linalg.norm(img[:,:,:3].astype(float)-[238,236,229],axis=2)>=38).astype(np.uint8)
    # Use opaque low-contrast studio reference with the actual raster outline.
    # Source's enclosed holes are filled by original opaque silhouette method;
    # this fixture checks stability and exact saved mask, not 3D ground truth.
    shades=np.where(mask,134,120).astype(np.uint8);pix=np.empty_like(img);pix[:,:,:3]=shades[:,:,None];pix[:,:,3]=255
    if name=='front':
        pix[:,:,:3]=[180,180,180];pix[:,:,3]=mask*255
        # A deliberate transparent enclosed area; alpha must NOT fill it.
        y,x=int(np.flatnonzero(mask.any(axis=1))[0]+.32*(np.flatnonzero(mask.any(axis=1))[-1]-np.flatnonzero(mask.any(axis=1))[0])),mask.shape[1]//2
        assert mask[y-3:y+4,x-3:x+4].all()
        pix[y-3:y+4,x-3:x+4,3]=0
        expected[name]=(y,x)
    b=io.BytesIO();Image.fromarray(pix).save(b,format='PNG');raw[name]=b.getvalue()
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
offline=os.environ.get('POSEL_LOW_CONTRAST_OFFLINE')=='1'
if offline:
    from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
    from functools import partial
    import threading
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(pathlib.Path(__file__).resolve().parents[1])))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=browser.new_context(viewport={'width':1194,'height':834},is_mobile=True,has_touch=True,accept_downloads=True)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
    if offline:
        page.locator('#workspace').click();page.locator('#prepareOffline').click()
        page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
        page.close();server.shutdown();server.server_close();ctx.set_offline(True)
        page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
        assert '/offline/' in page.url,page.url
        print('Prepared studio reopened with origin disconnected.',flush=True)
    page.locator('[data-tab=shape]').click();page.get_by_role('button',name='Match physique from photos · beta').click()
    for index,name in enumerate(['front','side']):
        page.get_by_label(name.capitalize()+' Files',exact=True).set_input_files({'name':name+'.png','mimeType':'application/octet-stream','buffer':raw[name]})
        page.wait_for_function("i=>document.querySelectorAll('.physique-fit-card p')[i].textContent.startsWith('Silhouette ready')",arg=index,timeout=30000)
    assert 'low contrast' in page.locator('.physique-fit-card p').nth(1).inner_text()
    assert page.get_by_role('button',name='Fit physique',exact=True).is_enabled()
    page.get_by_label('Reference pose').select_option('tpose');page.get_by_label('Side reference direction').select_option('right');page.get_by_label('Character height (cm)').fill(str(source['height']))
    # Explicit tolerance/method remain authoritative; restore default Auto.
    side=page.get_by_label('Side background method');side.select_option('plain');assert not page.get_by_role('button',name='Fit physique',exact=True).is_enabled();side.select_option('auto');assert page.get_by_role('button',name='Fit physique',exact=True).is_enabled()
    with page.expect_download() as result:page.get_by_role('button',name='Save references').click()
    packed=result.value.path().read_bytes();decoded=json.loads(gzip.decompress(packed) if packed[:2]==b'\x1f\x8b' else packed)
    a=np.frombuffer(base64.b64decode(decoded['views'][0]['mask']['data']),dtype=np.uint8).reshape(640,640);y,x=expected['front'];assert not a[y-3:y+4,x-3:x+4].any()
    assert decoded['views'][0]['mask']['method']=='alpha' and decoded['views'][1]['mask']['method']=='plain'
    saved_bytes=packed;page.get_by_label('Open reference set').set_input_files({'name':'corrected.poserefs','mimeType':'application/octet-stream','buffer':saved_bytes})
    page.wait_for_function("document.querySelector('.fit-status').textContent.includes('restored')",timeout=30000)
    assert page.get_by_role('button',name='Fit physique',exact=True).is_enabled()
    page.get_by_role('button',name='Fit physique',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=90000)
    print(page.locator('.fit-status').inner_text());assert page.get_by_role('button',name='Apply fitted physique').is_enabled()
    assert not errors,errors
    print('Low-contrast Auto, explicit method refusal, authoritative alpha hole, native files, exact references and actual GNM fit passed.')
    browser.close()
