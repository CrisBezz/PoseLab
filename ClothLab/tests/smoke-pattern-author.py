"""Real tablet-size C9 authoring interaction on ClothLab's actual SVG/worker."""
import os,pathlib,threading,http.server,json,struct,math
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[2]
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(root),**kw)
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    context=browser.new_context(viewport={'width':1180,'height':820},device_scale_factor=1.5,is_mobile=True,has_touch=True,accept_downloads=True)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_port}/ClothLab/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
    page.tap('#pattern-toggle');page.tap('#full-pattern');page.tap('#snap-pattern')
    def pattern_download():
        with page.expect_download() as dl:page.tap('#save-pattern')
        return json.loads(dl.value.path().read_text())
    baseline=pattern_download()
    page.tap('#link-lengths');page.tap('#symmetry')
    point=page.locator('circle.pattern-handle[data-piece=front][data-index="2"]')
    box=point.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
    dy=page.locator('#pattern-view').evaluate('(s)=>s.getScreenCTM().d*20')
    pen=context.new_cdp_session(page)
    pen.send('Input.dispatchMouseEvent',{'type':'mousePressed','x':x,'y':y,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen','force':.6})
    for i in range(1,7):pen.send('Input.dispatchMouseEvent',{'type':'mouseMoved','x':x,'y':y-dy*i/6,'button':'left','buttons':1,'pointerType':'pen','force':.6})
    pen.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':x,'y':y-dy,'button':'left','buttons':0,'clickCount':1,'pointerType':'pen'})
    changed=pattern_download()
    def length(q,piece,edge):
        panel=next(x for x in q['pieces'] if x['id']==piece);a=panel['outline']['start']
        for s in panel['outline']['segments']:
            if s['id']==edge:return math.dist(a,s['to'])
            a=s['to']
    assert changed!=baseline
    assert length(changed,'front','side_right')>length(baseline,'front','side_right')+5
    assert abs(length(changed,'front','side_right')-length(changed,'back','side_left'))<.2
    assert abs(length(changed,'front','side_right')-length(changed,'front','side_left'))<.01
    page.screenshot(path='/tmp/clothlab-C9-linked.png')
    page.tap('#undo-pattern');assert pattern_download()==baseline
    # Actual SVG hit selects an edge; exact millimetre typing preserves mate
    # and geometric symmetry, not only the simulated Pencil drag.
    coords=page.locator('path.pattern-edge[data-piece="front"][data-edge="1"]').evaluate('(e)=>{const p=e.getPointAtLength(e.getTotalLength()*.5).matrixTransform(e.getScreenCTM());return [p.x,p.y]}')
    page.touchscreen.tap(*coords);assert '390.00 mm' in page.locator('#edge-info').inner_text()
    page.locator('#edge-length').fill('410');page.tap('#set-edge-length')
    typed=pattern_download();assert abs(length(typed,'front','side_right')-410)<.2;assert abs(length(typed,'back','side_left')-410)<.2
    page.tap('#undo-pattern');assert pattern_download()==baseline
    page.tap('#symmetry');page.tap('#link-lengths')
    # Created panel geometry is authored with actual touch coordinates, not JS
    # inserted fixtures; draw a custom trapezoid skirt, mirror it, sew its edges.
    page.locator('#author-controls').evaluate('(e)=>e.open=true');page.tap('#blank-pattern')
    assert page.locator('#garment').input_value()=='custom'
    # Draw a symmetric half of a body panel using the actual viewport. The
    # second side is constructed exactly about the placement centreline.
    page.select_option('#panel-role','front');page.tap('#draw-half')
    def tap_xy(x,y):
        a=page.locator('#pattern-view').evaluate('(s,p)=>{const q=s.createSVGPoint();q.x=p[0];q.y=-p[1];const t=q.matrixTransform(s.getScreenCTM());return [t.x,t.y]}',[x,y]);page.touchscreen.tap(*a)
    for q in [(-260,0),(0,0),(0,390),(-100,620),(-260,650)]:tap_xy(*q)
    page.tap('#finish-outline');assert page.locator('#pattern-view .pattern-handle').count()==8
    half=pattern_download();points=[half['pieces'][0]['outline']['start']]+[s['to'] for s in half['pieces'][0]['outline']['segments'][:-1]]
    for x,y in points:assert any(abs(t[0]+x+520)<1e-5 and abs(t[1]-y)<1e-5 for t in points)
    page.tap('#undo-pattern');assert '0 panels' in page.locator('#seam-count').inner_text()
    page.select_option('#panel-role','skirt_front');page.tap('#draw-outline')
    for q in [(-555,-380),(0,-380),(-76,235),(-479,235)]:tap_xy(*q)
    page.tap('#finish-outline');assert page.locator('#pattern-view .pattern-handle').count()==4
    assert '1 panels' in page.locator('#seam-count').inner_text()
    page.select_option('#panel-role','skirt_back');page.tap('#mirror-panel')
    assert page.locator('#pattern-view .pattern-handle').count()==8
    page.screenshot(path='/tmp/clothlab-C9-author.png')
    recipe=pattern_download();assert recipe['name']=='ClothLab custom pattern';assert len(recipe['pieces'])==2
    # Pick sewn sides through the actual edge inspector, using screen-space
    # path hits. Then use existing sewing connection workflow.
    def tap_segment(piece,segid):
        idx=next(i for i,s in enumerate(next(x for x in recipe['pieces'] if x['id']==piece)['outline']['segments']) if s['id']==segid)
        coords=page.locator(f'path.pattern-edge[data-piece="{piece}"][data-edge="{idx}"]').evaluate('(e)=>{const p=e.getPointAtLength(e.getTotalLength()*.5).matrixTransform(e.getScreenCTM());return [p.x,p.y]}')
        page.touchscreen.tap(*coords)
    def side(panel,side):
        a=panel['outline']['start'];arr=[]
        for s in panel['outline']['segments']:
            if s['id'] not in ('edge-1','waist'):arr.append(((a[0]+s['to'][0])/2,s['id']))
            a=s['to']
        return sorted(arr)[0 if side=='left' else -1][1]
    front=next(x for x in recipe['pieces'] if x['id']=='skirt_front');back=next(x for x in recipe['pieces'] if x['id']=='skirt_back')
    # Outer sides are clearly separate in plan.
    tap_segment('skirt_front',side(front,'left'));page.tap('#first-edge')
    tap_segment('skirt_back',side(back,'right'));page.tap('#second-edge')
    assert page.locator('#seam-a').input_value()=='skirt_front|'+side(front,'left')
    assert page.locator('#seam-b').input_value()=='skirt_back|'+side(back,'right')
    page.tap('#sew')
    page.select_option('#seam-a','skirt_front|'+side(front,'right'));page.select_option('#seam-b','skirt_back|'+side(back,'left'));page.tap('#sew')
    assert '2 sewn connections' in page.locator('#seam-count').inner_text()
    page.screenshot(path='/tmp/clothlab-C9-sewn.png')
    final=pattern_download();page.set_input_files('#pattern-file',{'name':'my-skirt.muslin','mimeType':'application/json','buffer':json.dumps(final).encode()})
    page.wait_for_function("document.querySelector('#status').textContent.includes('Saved pattern opened')")
    assert pattern_download()==final
    page.tap('#hide-pattern');page.tap('#run')
    page.wait_for_function("document.querySelector('#status').textContent.includes('Drape complete')",timeout=150000)
    metrics=page.locator('#metric-list').inner_text();print(metrics)
    assert '2 closed / 0 left open' in metrics
    assert '0.00 mm' in metrics
    page.tap('#front');page.wait_for_timeout(300);page.locator('#viewport').screenshot(path='/tmp/clothlab-C9-custom-drape.png')
    with page.expect_download() as dl:page.tap('#export-nom')
    raw=dl.value.path().read_bytes();assert raw[:12]==b'Nomad Sculpt';_,ja,jl,ba,bl,*_=struct.unpack_from('<7Q',raw,16);m=json.loads(raw[ja:ja+jl])['meshes'][0];assert m['count_vertex']>100 and m['count_uv']>m['count_vertex']
    assert not errors,errors
    print('PASS C9 tablet SVG Pencil symmetry + linked lengths + Undo, custom touch-drawn polygon + mirror, direct seam inspector, actual Muslin save/reopen/drape/weld/NOM')
    browser.close()
server.shutdown()
