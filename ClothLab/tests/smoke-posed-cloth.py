"""Real Body Studio pose → local handoff → posed Muslin drape → native NOM."""
import os,pathlib,threading,http.server,json,struct
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[2]
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
    def log_message(self,*a):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=httpd.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{httpd.server_port}'
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    context=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=1,is_mobile=True,has_touch=True,accept_downloads=True)
    body=context.new_page();body.on('pageerror',lambda e:errors.append(str(e)))
    body.goto(url+'/Studio/',wait_until='domcontentloaded');body.wait_for_selector('body[data-ready=true]',timeout=120000)
    body.get_by_role('button',name='Wave',exact=True).tap()
    body.tap('#workspace');body.tap('#sendClothBody');body.wait_for_function("document.querySelector('#artistHandoffStatus').textContent.includes('Character ready in ClothLab')")
    page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+'/ClothLab/',wait_until='domcontentloaded');page.wait_for_selector('body[data-ready=true]',timeout=120000)
    page.tap('#use-body');page.wait_for_function("document.querySelector('#status').textContent.includes('Exact Body Studio character loaded')")
    page.tap('#run');page.wait_for_function("!document.querySelector('#run').disabled",timeout=240000)
    assert 'Drape complete' in page.locator('#status').inner_text(),page.locator('#status').inner_text()
    metrics=page.locator('#metric-list').inner_text();print('Wave',metrics,flush=True)
    assert 'Standing sew → posed placement → physical settle' in metrics and '10 closed / 0 left open' in metrics
    assert '0 / 3808' in metrics
    page.tap('#front');page.wait_for_timeout(350);page.locator('#viewport').screenshot(path='/tmp/clothlab-C10-wave.png')
    page.tap('#play');assert page.locator('#play').inner_text()=='Pause replay';page.tap('#final')
    with page.expect_download() as dl:page.tap('#export-nom')
    native=dl.value.path().read_bytes();assert native[:12]==b'Nomad Sculpt'
    _,ja,jl,ba,*_=struct.unpack_from('<7Q',native,16);mesh=json.loads(native[ja:ja+jl])['meshes'][0]
    assert mesh['count_vertex']>500 and struct.unpack_from('<i',native,ba+mesh['faces']['offset']+12)[0]==-1
    assert mesh['count_uv']>=mesh['count_vertex']
    body.tap('#closeWorkspace');body.locator('[data-tab=pose]').first.tap()
    panel=body.locator('details').filter(has=body.locator('summary',has_text='My poses')).first
    if not panel.evaluate('d=>d.open'):panel.locator('summary').tap()
    body.get_by_role('button',name='Browse starter poses').tap();gallery=body.locator('#poseGallery');gallery.get_by_label('Search poses').fill('Seated')
    gallery.get_by_role('button',name='Choose Seated',exact=True).tap();body.get_by_role('button',name='Apply saved pose').tap()
    body.tap('#workspace');body.tap('#sendClothBody');body.wait_for_function("document.querySelector('#artistHandoffStatus').textContent.includes('Character ready in ClothLab')")
    page.bring_to_front();page.tap('#use-body');page.wait_for_function("document.querySelector('#status').textContent.includes('Exact Body Studio character loaded')")
    page.select_option('#garment','skirt');page.tap('#run');page.wait_for_function("!document.querySelector('#run').disabled",timeout=240000)
    assert 'Drape complete' in page.locator('#status').inner_text(),page.locator('#status').inner_text()
    print('Seated skirt',page.locator('#metric-list').inner_text(),flush=True)
    metrics=page.locator('#metric-list').inner_text();assert 'Standing sew → posed placement → physical settle' in metrics and '2 closed / 0 left open' in metrics
    d=metrics.split('Body depth samples\n',1)[1].splitlines()[0];assert int(d.split('/')[0])<=3,metrics
    page.tap('#side');page.wait_for_timeout(350);page.locator('#viewport').screenshot(path='/tmp/clothlab-C10-seated-skirt.png')
    with page.expect_download() as dl:page.tap('#export-nom')
    assert dl.value.path().read_bytes().startswith(b'Nomad Sculpt')
    page.tap('#neutral');assert page.locator('#export-nom').is_disabled()
    assert not errors,errors
    b.close()
httpd.shutdown()
