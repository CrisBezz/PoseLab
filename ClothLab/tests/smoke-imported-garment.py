"""Actual BL4 tablet viewport, quad OBJ/GLB, placement, true fit and native export."""
import os,pathlib,threading,http.server,json,struct
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[2]
fixtures=pathlib.Path(os.environ.get('CLOTHLAB_NOM_DIR','/tmp/cloth-bl4-fixtures'))
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    context=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=1,is_mobile=True,has_touch=True,accept_downloads=True)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/ClothLab/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
    page.locator('#import-garment-controls').evaluate('(e)=>e.open=true')
    def import_file(name):
        page.set_input_files('#import-garment-file',str(fixtures/name))
        page.wait_for_function("document.querySelector('#status').textContent.includes('Garment imported')",timeout=90000)
    def export_nom():
        with page.expect_download() as d:page.tap('#export-nom')
        data=d.value.path().read_bytes();_,ja,jl,ba,bl,*_=struct.unpack_from('<7Q',data,16);mesh=json.loads(data[ja:ja+jl])['meshes'][0]
        fields=[data[ba+mesh[k]['offset']:ba+mesh[k]['offset']+mesh[k]['length']] for k in ['vertices','faces','uvs','faces_uv']]
        return data,mesh,fields
    import_file('imported-clipped.obj')
    assert page.locator('#run').is_disabled() and page.locator('#pattern-card').is_hidden()
    assert '17 / 888' in page.locator('#metric-list').inner_text()
    raw,m,before=export_nom();assert m['count_vertex']==312 and m['count_face']==288 and m['count_uv']==325
    assert struct.unpack_from('<i',before[1],12)[0]>=0
    page.tap('#import-fit');page.wait_for_function("document.querySelector('#status').textContent.includes('Guarded fit applied')",timeout=90000)
    assert '17 → 0' in page.locator('#metric-list').inner_text()
    assert '0 / 888' in page.locator('#metric-list').inner_text()
    fitted,n,after=export_nom();assert before[0]!=after[0] and before[1:]==after[1:]
    page.tap('#front');page.wait_for_timeout(300);page.locator('#viewport').screenshot(path='/tmp/cloth-bl4-fitted.png')
    page.tap('#import-undo');assert export_nom()[2]==before
    # Live transform is explicitly a preview: export and grab unavailable.
    page.locator('#import-y').fill('3');assert page.locator('#export-nom').is_disabled()
    page.tap('#import-cancel');assert export_nom()[2]==before
    page.locator('#import-y').fill('3');page.tap('#import-place');moved=export_nom()[2]
    assert moved[0]!=before[0] and moved[1:]==before[1:]
    page.tap('#import-undo');assert export_nom()[2]==before
    import_file('imported.obj')
    # Genuine local Pencil grab on quad garment: triangle raycasting/projection
    # is private and original source polygons/UV corners remain exact.
    original=export_nom()[2];page.tap('#front');page.tap('#grab-mode')
    page.wait_for_function("document.querySelector('#status').textContent.includes('Grab on')")
    cv=page.locator('#viewport canvas');box=cv.bounding_box();x=box['x']+box['width']*.5;y=box['y']+box['height']*.55
    pen=context.new_cdp_session(page)
    pen.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':x,'y':y,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen','force':.6})
    assert page.locator('#grab-cancel').is_enabled()
    for i in range(1,7):pen.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':x+10*i/6,'y':y-6*i/6,'button':'left','buttons':1,'pointerType':'pen','force':.6})
    page.wait_for_timeout(250);pen.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':x+10,'y':y-6,'button':'left','buttons':0,'clickCount':1,'pointerType':'pen'})
    page.wait_for_function("document.querySelector('#status').textContent.includes('Grab settled')",timeout=20000)
    grabbed=export_nom()[2];assert grabbed[0]!=original[0] and grabbed[1:]==original[1:]
    page.tap('#grab-undo');assert export_nom()[2]==original
    page.tap('#grab-mode')
    # Same exact current GNM mesh via the authoritative Body Studio handoff;
    # a translated body changes clearance but should not silently move imports.
    page.evaluate("""async()=>{const {neutralGeometry}=await import('./engine.js?v=C8.0');const {writeArtistSnapshot}=await import('../Studio/artist-workspace-handoff.js?v=P64.0');const g=await neutralGeometry();for(let i=0;i<g.positions.length;i+=3)g.positions[i]+=.035;await writeArtistSnapshot('cloth',g.positions,'Translated GNM test');}""")
    page.tap('#use-body');page.wait_for_function("document.querySelector('#status').textContent.includes('Imported garment world placement retained')")
    assert export_nom()[2]==original
    page.tap('#neutral');assert export_nom()[2]==original
    # Actual GNM FK partial Wave vertices generated from the original solver,
    # not an approximate mannequin or a mocked worker.
    exact_pose=json.loads((fixtures/'actual-po.json').read_text())
    page.evaluate("""async v=>{const {writeArtistSnapshot}=await import('../Studio/artist-workspace-handoff.js?v=P64.0');await writeArtistSnapshot('cloth',Float32Array.from(v),'Actual FK partial Wave');}""",exact_pose)
    page.tap('#use-body');page.wait_for_function("document.querySelector('#status').textContent.includes('Imported garment world placement retained')")
    assert export_nom()[2]==original
    page.locator('#import-neutral-confirm').check();assert page.locator('#import-pose-fit').is_enabled()
    page.tap('#import-pose-fit');page.wait_for_function("document.querySelector('#status').textContent.includes('Guarded fit applied')",timeout=90000)
    assert 'Guarded pose transfer' in page.locator('#metric-list').inner_text()
    posed=export_nom()[2];assert posed[0]!=original[0] and posed[1:]==original[1:]
    page.tap('#import-undo');assert export_nom()[2]==original;page.tap('#neutral')
    import_file('imported.glb');data,m,fields=export_nom();assert m['count_face']==576 and m['count_uv']>0
    page.tap('#back-pattern');assert not page.locator('#run').is_disabled() and page.locator('#pattern-card').is_visible()
    assert page.locator('#garment').input_value()=='tshirt-fitted' and page.locator('#export-nom').is_disabled()
    assert not errors,errors
    print('PASS actual tablet import/placement/Cancel/Undo, bounded contact correction, quad Pencil grab/native UVs, current-body refresh preserved geometry, GLB import, return to C10 pattern')
    b.close()
server.shutdown()
