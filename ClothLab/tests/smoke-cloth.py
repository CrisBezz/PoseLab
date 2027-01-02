"""Actual tablet-size ClothLab entry, core, controls and downloads.
Run from repository root; optional POSELAB_CHROMIUM executable."""
import os, pathlib, threading, http.server, tempfile, json, struct
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[2]
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
    def log_message(self,*a):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=httpd.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{httpd.server_port}/ClothLab/'
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    context=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=1.5,is_mobile=True,has_touch=True,accept_downloads=True)
    page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url,wait_until='domcontentloaded')
    page.wait_for_selector('body[data-ready=true]',timeout=90000)
    assert '37,105' in page.locator('#body-info').inner_text()
    page.tap('#use-body');page.wait_for_function("document.querySelector('#status').textContent.includes('No character sent')")
    assert page.locator('#garment').input_value()=='tshirt-fitted' and page.locator('#finish-seams').is_checked()
    assert '32.0 cm' in page.locator('#cuff-value').inner_text()
    page.tap('#pattern-toggle')
    page.locator('#cuff').evaluate("(e)=>{e.value='105';e.dispatchEvent(new Event('input'))}")
    assert '33.6 cm' in page.locator('#cuff-value').inner_text()
    page.tap('#apply-size');assert '33.6 cm' in page.locator('#cuff-value').inner_text()
    page.tap('#undo-pattern');assert page.locator('#cuff').input_value()=='105'
    page.locator('#cuff').evaluate("(e)=>{e.value='100';e.dispatchEvent(new Event('input'))}")
    with page.expect_download() as dl:page.tap('#save-pattern')
    pat=json.loads(dl.value.path().read_text());assert pat['name']=='ClothLab fitted T-shirt'
    page.set_input_files('#pattern-file',{'name':'fitted.muslin','mimeType':'application/json','buffer':json.dumps(pat).encode()})
    page.wait_for_function("document.querySelector('#status').textContent.includes('Saved pattern opened')")
    assert page.locator('#garment').input_value()=='tshirt-fitted'
    page.tap('#hide-pattern');page.tap('#run');page.wait_for_function("document.querySelector('#status').textContent.includes('Drape complete')",timeout=150000)
    assert '10 closed / 0 left open' in page.locator('#metric-list').inner_text()
    assert '35 → 0' in page.locator('#metric-list').inner_text()
    page.tap('#front');page.wait_for_timeout(350);page.locator('#viewport').screenshot(path='/tmp/clothlab-C8-fitted.png')
    with page.expect_download() as dl:page.tap('#export-nom')
    fit_before=dl.value.path().read_bytes();_,ja,jl,ba,bl,*_=struct.unpack_from('<7Q',fit_before,16);fm=json.loads(fit_before[ja:ja+jl])['meshes'][0]
    page.tap('#grab-mode');page.wait_for_function("document.querySelector('#status').textContent.includes('Grab on')")
    cv=page.locator('#viewport canvas');bb=cv.bounding_box();xx=bb['x']+bb['width']*.5;yy=bb['y']+bb['height']*.45
    pen=context.new_cdp_session(page)
    pen.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':xx,'y':yy,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen','force':.6})
    assert page.locator('#grab-cancel').is_enabled()
    for i in range(1,7):pen.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':xx+12*i/6,'y':yy-8*i/6,'button':'left','buttons':1,'pointerType':'pen','force':.6})
    page.wait_for_timeout(300);pen.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':xx+12,'y':yy-8,'button':'left','buttons':0,'clickCount':1,'pointerType':'pen'})
    page.wait_for_function("document.querySelector('#status').textContent.includes('Grab settled')",timeout=15000)
    with page.expect_download() as dl:page.tap('#export-nom')
    fit_after=dl.value.path().read_bytes()
    def fit_fields(data):
        _,ja,jl,ba,bl,*_=struct.unpack_from('<7Q',data,16);m=json.loads(data[ja:ja+jl])['meshes'][0]
        return [data[ba+m[k]['offset']:ba+m[k]['offset']+m[k]['length']] for k in ['vertices','faces','uvs','faces_uv']]
    a1,a2=fit_fields(fit_before),fit_fields(fit_after);assert a1[0]!=a2[0] and a1[1:]==a2[1:]
    page.tap('#grab-undo')
    with page.expect_download() as dl:page.tap('#export-nom')
    assert fit_fields(dl.value.path().read_bytes())==a1
    page.select_option('#garment','tshirt')
    page.tap('#run')
    page.wait_for_function("document.querySelector('#status').textContent.includes('Drape complete')",timeout=150000)
    print('neutral tee',page.locator('#metric-list').inner_text())
    assert 'Sewing constraints' in page.locator('#metric-list').inner_text()
    assert page.locator('#export-nom').is_enabled()
    page.tap('#front');page.wait_for_timeout(350);page.locator('#viewport').screenshot(path='/tmp/clothlab-neutral-tee-front.png')
    page.tap('#frame');page.wait_for_timeout(350);page.locator('#viewport').screenshot(path='/tmp/clothlab-neutral-tee.png')
    page.tap('#play');assert page.locator('#play').inner_text()=='Pause replay';page.tap('#final')
    page.tap('#inspect');assert page.locator('#inspect').get_attribute('aria-pressed')=='true'
    with page.expect_download() as dl:page.tap('#export-nom')
    data=dl.value.path().read_bytes();assert data[:12]==b'Nomad Sculpt'
    ver,=struct.unpack_from('<I',data,12);assert ver==7
    _,ja,jl,ba,bl,*_=struct.unpack_from('<7Q',data,16)
    native=json.loads(data[ja:ja+jl]);m=native['meshes'][0];assert m['count_vertex']>100 and m['count_face']>100 and m['count_uv']==m['count_vertex']
    assert struct.unpack_from('<i',data,ba+m['faces']['offset']+12)[0]==-1
    for ext,magic in [('obj',b'# PoseLab'),('glb',b'glTF')]:
        with page.expect_download() as dl:page.tap('#export-'+ext)
        assert dl.value.path().read_bytes().startswith(magic)
    page.locator('#finish-seams').check()
    with page.expect_download() as dl:page.tap('#export-nom')
    finished=dl.value.path().read_bytes();_,ja,jl,ba,bl,*_=struct.unpack_from('<7Q',finished,16);native=json.loads(finished[ja:ja+jl]);m=native['meshes'][0];assert m['count_uv']>m['count_vertex']
    assert '10 closed / 0 left open' in page.locator('#metric-list').inner_text();assert '333 faces corrected' in page.locator('#metric-list').inner_text();assert '161 → 0' in page.locator('#metric-list').inner_text()
    page.tap('#front');page.wait_for_timeout(350);page.locator('#viewport').screenshot(path='/tmp/clothlab-C5-finished.png');page.tap('#grab-mode');page.wait_for_function("document.querySelector('#status').textContent.includes('Grab on')")
    cv=page.locator('#viewport canvas');box=cv.bounding_box();x=box['x']+box['width']*.5;y=box['y']+box['height']*.45
    cdp=context.new_cdp_session(page)
    cdp.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':x,'y':y,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen','force':.6})
    assert page.locator('#grab-cancel').is_enabled()
    for i in range(1,7):cdp.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':x+14*i/6,'y':y-10*i/6,'button':'left','buttons':1,'pointerType':'pen','force':.6})
    page.wait_for_timeout(300)
    page.locator('#viewport').screenshot(path='/tmp/clothlab-C6-grab.png')
    cdp.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':x+14,'y':y-10,'button':'left','buttons':0,'clickCount':1,'pointerType':'pen'});page.wait_for_function("document.querySelector('#status').textContent.includes('Grab settled')",timeout=15000)
    assert page.locator('#grab-undo').is_enabled();page.locator('#viewport').screenshot(path='/tmp/clothlab-C6-released.png')
    def buf_fields(data):
        _,ja,jl,ba,bl,*_=struct.unpack_from('<7Q',data,16);m=json.loads(data[ja:ja+jl])['meshes'][0]
        return [data[ba+m[k]['offset']:ba+m[k]['offset']+m[k]['length']] for k in ['vertices','faces','uvs','faces_uv']]
    with page.expect_download() as dl:page.tap('#export-nom')
    grabbed=dl.value.path().read_bytes()
    a,edited_fields=buf_fields(finished),buf_fields(grabbed);assert a[0]!=edited_fields[0] and a[1:]==edited_fields[1:]
    page.tap('#grab-undo')
    with page.expect_download() as dl:page.tap('#export-nom')
    assert buf_fields(dl.value.path().read_bytes())==a
    # Hold mode is intentional artist placement. Cancel leaves exact prior mesh.
    page.locator('#grab-hold').check();page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+8,y-6,steps=4);page.wait_for_timeout(200);page.mouse.up()
    page.wait_for_function("document.querySelector('#status').textContent.includes('Grab settled')",timeout=15000)
    with page.expect_download() as dl:page.tap('#export-nom')
    held_fields=buf_fields(dl.value.path().read_bytes());assert held_fields[0]!=a[0] and held_fields[1:]==a[1:]
    page.tap('#grab-reset')
    with page.expect_download() as dl:page.tap('#export-nom')
    assert buf_fields(dl.value.path().read_bytes())==a
    page.tap('#grab-undo')
    with page.expect_download() as dl:page.tap('#export-nom')
    assert buf_fields(dl.value.path().read_bytes())==held_fields
    page.tap('#grab-undo');page.locator('#grab-hold').uncheck()
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+7,y-7,steps=4);page.wait_for_timeout(100)
    # Dispatch native pointer cancellation (e.g. stylus interrupted).
    cv.dispatch_event('pointercancel',{'pointerId':1,'pointerType':'mouse'});page.mouse.up()
    page.wait_for_function("document.querySelector('#status').textContent.includes('Grab cancelled')")
    assert page.locator('#export-nom').is_enabled()
    with page.expect_download() as dl:page.tap('#export-nom')
    assert buf_fields(dl.value.path().read_bytes())==a
    page.tap('#grab-mode')
    page.tap('#play');page.tap('#final')
    # Real Muslin surface bake and an actual third garment.
    page.select_option('#garment','vest');page.select_option('#print','checks');page.tap('#run')
    page.wait_for_function("document.querySelector('#status').textContent.includes('Drape complete')",timeout=150000)
    assert '4 closed' in page.locator('#metric-list').inner_text()
    page.tap('#front');page.wait_for_timeout(500);page.locator('#viewport').screenshot(path='/tmp/clothlab-c3-vest.png')
    with page.expect_download() as dl:page.tap('#export-nom')
    tex=dl.value.path().read_bytes();_,ja,jl,ba,bl,*_=struct.unpack_from('<7Q',tex,16);native=json.loads(tex[ja:ja+jl]);im=native['images'][0]
    assert tex[ba+im['offset']:ba+im['offset']+8]==b'\x89PNG\r\n\x1a\n'
    page.locator('details').filter(has_text='Material maps').evaluate("(e)=>e.open=true")
    import base64
    normal=base64.b64decode(page.evaluate('''()=>{const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.fillStyle='rgb(128,128,255)';x.fillRect(0,0,16,16);return c.toDataURL().split(',')[1]}'''))
    rough=base64.b64decode(page.evaluate('''()=>{const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.fillStyle='rgb(90,90,90)';x.fillRect(0,0,16,16);return c.toDataURL().split(',')[1]}'''))
    page.set_input_files('#normal-file',{'name':'normal.png','mimeType':'image/png','buffer':normal});page.wait_for_function("document.querySelector('#map-status').textContent.includes('normal')")
    page.set_input_files('#roughness-file',{'name':'roughness.png','mimeType':'image/png','buffer':rough});page.wait_for_function("document.querySelector('#map-status').textContent.includes('roughness')")
    with page.expect_download() as dl:page.tap('#export-nom')
    tex=dl.value.path().read_bytes();_,ja,jl,ba,bl,*_=struct.unpack_from('<7Q',tex,16);native=json.loads(tex[ja:ja+jl])
    for slot,expected in [('normal',normal),('roughness',rough)]:
        im=native['images'][native['materials'][0]['textures'][slot]['index']]
        assert tex[ba+im['offset']:ba+im['offset']+im['length']]==expected
    with page.expect_download() as dl:page.tap('#export-glb')
    tex=dl.value.path().read_bytes();jl,=struct.unpack_from('<I',tex,12);j=json.loads(tex[20:20+jl]);assert all('normalTexture' in m and 'metallicRoughnessTexture' in m['pbrMetallicRoughness'] for m in j['materials'])
    page.locator('#finish-seams').uncheck();page.select_option('#print','none')
    page.select_option('#garment','skirt');page.tap('#pattern-toggle')
    assert page.locator('#pattern-view .pattern-handle').count()==8
    assert '2 panels · 2' in page.locator('#seam-count').inner_text()
    page.locator('#width').evaluate("(e)=>{e.value='106';e.dispatchEvent(new Event('input'))}")
    page.tap('#apply-size');assert page.locator('#width').input_value()=='100'
    page.tap('#undo-pattern');assert page.locator('#width').input_value()=='106'
    page.tap('#apply-size')
    # Stylus-like pointer drag on an actual visible endpoint; pointer capture
    # and inverse SVG CTM are shared with the Pencil/finger path.
    handle=page.locator('#pattern-view .pattern-handle').first
    box=handle.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
    old=handle.get_attribute('cx')
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+7,y,steps=4);page.mouse.up()
    assert handle.get_attribute('cx')!=old
    page.tap('#undo-pattern');assert handle.get_attribute('cx')==old
    with page.expect_download() as dl:page.tap('#save-pattern')
    recipe=json.loads(dl.value.path().read_text());assert len(recipe['pieces'])==2 and len(recipe['sewing'])==2 and len(recipe['pins'])==2
    # Saved starter-family pattern opens atomically via actual core validation.
    page.set_input_files('#pattern-file', {'name':'saved.muslin','mimeType':'application/json','buffer':json.dumps(recipe).encode()})
    page.wait_for_function("document.querySelector('#status').textContent.includes('Saved pattern opened')")
    page.locator('#sewing-controls').evaluate("(e)=>e.open=true")
    page.select_option('#remove-choice','skirt-left');page.tap('#remove-seam');assert '2 panels · 1' in page.locator('#seam-count').inner_text()
    page.select_option('#seam-a','skirt_front|side_left');page.select_option('#seam-b','skirt_back|side_right');page.tap('#sew');assert '2 panels · 2' in page.locator('#seam-count').inner_text()
    page.tap('#hide-pattern')
    page.tap('#run');page.wait_for_function("document.querySelector('#status').textContent.includes('Drape complete')",timeout=150000)
    print('neutral skirt',page.locator('#metric-list').inner_text())
    page.tap('#inspect');page.tap('#front');page.wait_for_timeout(350);page.locator('#viewport').screenshot(path='/tmp/clothlab-neutral-skirt-front.png')
    page.tap('#frame');page.wait_for_timeout(350);page.locator('#viewport').screenshot(path='/tmp/clothlab-neutral-skirt.png')
    # Real GNM evaluated body handed off through the same root-owned module.
    page.evaluate("""async()=>{const {neutralGeometry}=await import('./engine.js?v=C1.0');const {writeArtistSnapshot}=await import('../Studio/artist-workspace-handoff.js?v=P64.0');
      const body=await neutralGeometry();for(let i=0;i<body.positions.length;i+=3){body.positions[i]+=.12;body.positions[i+1]+=.04;}
      await writeArtistSnapshot('cloth',body.positions,'Translated GNM test');}""")
    page.tap('#use-body');page.wait_for_function("document.querySelector('#body-label').textContent.includes('Translated GNM test')")
    assert page.locator('#export-nom').is_disabled()
    page.tap('#run');page.tap('#cancel');page.wait_for_function("document.querySelector('#status').textContent.includes('Ready')")
    assert page.locator('#export-glb').is_disabled()
    page.select_option('#spacing','45');page.select_option('#steps','80');page.tap('#run')
    page.wait_for_function("document.querySelector('#status').textContent.includes('Drape complete')",timeout=150000)
    assert page.locator('#export-glb').is_enabled()
    assert not errors,errors
    print('PASS tablet-size actual cloth worker, touch controls, replay, garment tri NOM/GLB/OBJ, pattern drag/undo/save, explicit snapshot and cancel')
    b.close()
httpd.shutdown()
