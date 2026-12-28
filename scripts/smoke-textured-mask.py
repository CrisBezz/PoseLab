"""Actual Match Physique textured mode on nonprivate real GNM recoloured rasters."""
import base64,gzip,io,json,os,pathlib
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
from browser_save import save_text
sample=json.loads(pathlib.Path('Studio/assets/physique-reference-sample.json').read_text());synthetic={}
for name in ['front','side']:
    img=np.array(Image.open(io.BytesIO(base64.b64decode(sample[name]))).convert('RGBA'));h,w=img.shape[:2];truth=np.linalg.norm(img[:,:,:3].astype(float)-[238,236,229],axis=2)>=38;y,x=np.indices((h,w));ys=np.where(truth)[0];y0,y1=ys.min(),ys.max();t=(y-y0)/(y1-y0+1);bg=140+20*y/h+4*x/w
    shaded=bg-22*np.exp(-((x-w*.48)**2/(w*.18)**2+(y-(y1-3))**2/19**2));pix=np.empty_like(img);pix[:,:,3]=255
    pattern=np.where((x//3+y//3)%2,19,-19)
    for channel,offset in enumerate((-48,-22,-18)):pix[:,:,channel]=np.where(truth,np.where(t<.15,bg+offset,np.where(t>.89,bg+42,bg+pattern)),shaded).astype(np.uint8)
    out=io.BytesIO();Image.fromarray(pix).save(out,format='PNG');synthetic[name]={'name':name+'.png','mimeType':'application/octet-stream','buffer':out.getvalue()}
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
offline=os.environ.get('POSEL_TEXTURE_OFFLINE')=='1'
if offline:
    from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
    from functools import partial
    import threading
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(pathlib.Path(__file__).resolve().parents[1])))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);ctx=browser.new_context(viewport={'width':1194,'height':834},is_mobile=True,has_touch=True,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
    if offline:
        page.locator('#workspace').click();page.locator('#prepareOffline').click();page.wait_for_function("document.querySelector('#offlineStatus').textContent.includes('stored on this device')",timeout=180000)
        page.close();server.shutdown();server.server_close();ctx.set_offline(True)
        page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
        assert '/offline/' in page.url,page.url
        print('Prepared studio reopened with origin disconnected.',flush=True)
    def open_fit():page.locator('[data-tab=shape]').click();page.get_by_role('button',name='Match physique from photos · beta').click()
    def load(name,source):
        i=['front','side'].index(name);page.get_by_label(name.capitalize()+' Files',exact=True).set_input_files(source);page.wait_for_function("i=>!document.querySelectorAll('.fit-view-tuning select')[i].disabled",arg=i,timeout=30000)
        card=page.locator('.physique-fit-card').nth(i);mode=page.get_by_label(name.capitalize()+' background method');assert mode.input_value()=='auto'
        if i==0:assert 'Try Textured studio photo' in card.locator('p').inner_text()
        mode.select_option('texture');assert 'textured studio photo' in card.locator('p').inner_text();assert card.get_by_role('button',name='View photo').is_visible()
    def fit():
        page.get_by_role('button',name='Fit physique',exact=True).click();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error') || document.querySelector('.fit-status').textContent.includes('outside')",timeout=90000);return page.locator('.fit-status').inner_text()
    original=json.loads(save_text(page));open_fit()
    for n in ['front','side']:load(n,synthetic[n])
    page.get_by_label('Reference pose').select_option('tpose');page.get_by_label('Side reference direction').select_option('right');page.get_by_label('Character height (cm)').fill(str(sample['height']))
    assert page.get_by_role('button',name='Fit physique',exact=True).is_enabled()
    with page.expect_download() as dl:page.get_by_role('button',name='Save references').click()
    packed=dl.value.path().read_bytes();decoded=json.loads(gzip.decompress(packed) if packed[:2]==b'\x1f\x8b' else packed);assert all(v['mode']=='texture' and v['mask']['method']=='texture' for v in decoded['views'])
    page.get_by_label('Open reference set').set_input_files({'name':'test.poserefs','mimeType':'application/octet-stream','buffer':packed});page.wait_for_function("document.querySelector('.fit-status').textContent.includes('restored')",timeout=30000)
    assert page.locator('.physique-fit-card').nth(0).get_by_role('button',name='View photo').is_visible() and page.locator('.physique-fit-card').nth(1).get_by_role('button',name='View photo').is_visible()
    with page.expect_download() as dl:page.get_by_role('button',name='Save references').click()
    packed2=dl.value.path().read_bytes();decoded2=json.loads(gzip.decompress(packed2) if packed2[:2]==b'\x1f\x8b' else packed2);assert decoded==decoded2
    print('Controlled textured input:',fit(),flush=True);assert page.get_by_role('button',name='Apply fitted physique').is_enabled();page.get_by_role('button',name='Apply fitted physique').click();new=json.loads(save_text(page));assert new['identity']!=original['identity'] and new['rotations']==original['rotations'] and new['expression']==original['expression']
    # Optional actual device-reported source crop paths are private local input.
    if os.environ.get('POSEL_TEXTURE_PRIVATE_FRONT') and os.environ.get('POSEL_TEXTURE_PRIVATE_SIDE'):
        page.locator('#undo').click();open_fit();load('front',os.environ['POSEL_TEXTURE_PRIVATE_FRONT']);load('side',os.environ['POSEL_TEXTURE_PRIVATE_SIDE']);page.get_by_label('Reference pose').select_option('standing');page.get_by_label('Side reference direction').select_option('right');page.get_by_label('Character height (cm)').fill('167')
        assert page.get_by_role('button',name='Fit physique',exact=True).is_enabled();print('Private turnaround:',fit(),'Apply enabled',page.get_by_role('button',name='Apply fitted physique').is_enabled(),flush=True)
    assert not errors,errors
    print('Texture method explicitly selected, overlay displayed, exact .poserefs restore, actual GNM fit and preserved pose/expression PASS.');browser.close()
