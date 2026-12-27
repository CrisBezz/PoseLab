"""Actual GNM Body/Head intensity controls, local library and exact photo reset."""
import json,os,pathlib
from playwright.sync_api import sync_playwright
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
assets=pathlib.Path(os.environ.get('GNM_HEAD_ASSETS','/tmp/headAssets'))
runtime=pathlib.Path(os.environ.get('GNM_LITERT_RUNTIME','/tmp/headRuntime/node_modules/@litertjs/core/wasm'))
def download(page,id):
    with page.expect_download() as out:page.locator(id).click()
    return out.value.path().read_bytes()
def same(a,b,tol=1e-6):return len(a)==len(b) and all(abs(x-y)<tol for x,y in zip(a,b))
def check(page,kind):
    g=page.locator('.expression-gallery');slider=g.get_by_label('Expression intensity',exact=True)
    saved=lambda:json.loads(download(page,'#save' if kind=='body' else '#saveHead'))
    coeff=lambda p:p['expression' if kind=='body' else 'manualExpression']
    undo='#undo' if kind=='body' else '#manualUndo';redo='#redo' if kind=='body' else '#manualRedo'
    g.locator('[data-expression-preset=happy]').click()
    full=saved();full_coeff=coeff(full);assert int(slider.input_value())==100
    # One actual range-pointer gesture (several inputs) produces one history item.
    slider.scroll_into_view_if_needed();r=slider.bounding_box();page.mouse.move(r['x']+r['width']*.92,r['y']+r['height']/2);page.mouse.down()
    page.mouse.move(r['x']+r['width']*.72,r['y']+r['height']/2,steps=3);page.mouse.move(r['x']+r['width']*.50,r['y']+r['height']/2,steps=4);page.mouse.up()
    level=int(slider.input_value());assert 45<=level<=55,level
    half=saved();assert same(coeff(half),[v*level/100 for v in full_coeff])
    page.locator(undo).click();assert same(coeff(saved()),full_coeff)
    page.locator(redo).click();assert same(coeff(saved()),coeff(half))
    slider.fill('0');assert all(abs(v)<1e-7 for v in coeff(saved()))
    slider.fill('100');assert same(coeff(saved()),full_coeff)
    # Genuine independent manual facial zone edit detaches the previous base preset.
    page.get_by_role('button',name='Face drag · OFF').click()
    page.locator('.face-zone-panel details summary').click()
    page.get_by_label('Left eyelid · close',exact=True).fill('85')
    assert slider.is_disabled()
    custom=saved();g.get_by_role('button',name='Use current as intensity source').click();assert not slider.is_disabled()
    slider.fill('50');assert same(coeff(saved()),[v*.5 for v in coeff(custom)])
    page.locator(undo).click();assert same(coeff(saved()),coeff(custom))
    # Named expression library saves the exact custom state, not a base approximation.
    library=g.locator('.expression-library');library.locator('summary').click()
    library.get_by_label('Expression name').fill('Custom expression');library.get_by_role('button',name='Save current').click()
    assert 'Saved Custom expression' in library.locator('[role=status]').inner_text()
    backup=download(page,'.expression-library button:has-text("Backup library")')
    payload=json.loads(backup);assert same(payload['records'][0]['values'],coeff(custom))
    g.locator('[data-expression-preset=angry]').click();library.get_by_label('Saved expressions').select_option('0')
    library.get_by_role('button',name='Apply saved').click();assert same(coeff(saved()),coeff(custom))
    page.on('dialog',lambda d:d.accept());library.get_by_role('button',name='Delete saved').click()
    assert same(coeff(saved()),coeff(custom))
    library.locator('input[type=file]').set_input_files({'name':'backup.poseexpressions','mimeType':'application/json','buffer':backup})
    page.wait_for_function("document.querySelector('.expression-library [role=status]').textContent.includes('Imported 1')")
    assert same(coeff(saved()),coeff(custom))
    library.locator('input[type=file]').set_input_files({'name':'backup.poseexpressions','mimeType':'application/json','buffer':backup})
    page.wait_for_function("document.querySelector('.expression-library [role=status]').textContent.includes('Imported 0')")
    if kind=='body':
        final=saved()
        def body_nom():
            page.locator('#export').click();raw=download(page,'#nom');page.locator('#closeExport').click();return raw
        custom_nom=body_nom();assert custom_nom.startswith(b'Nomad Sculpt')
        g.locator('[data-expression-preset=angry]').click();assert body_nom()!=custom_nom
        library.get_by_label('Saved expressions').select_option('0');library.get_by_role('button',name='Apply saved').click();assert body_nom()==custom_nom
        for k in ['identity','rotations','translation']:assert final[k]==full[k],k
    print(kind,'one-gesture intensity Undo/Redo, exact 0/50/100, manual/custom source, saved coefficients, backup/import/no overwrite and preserved pose/identity',flush=True)
    return backup
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,accept_downloads=True)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
    page.get_by_role('button',name='Wave',exact=True).click()
    page.locator('[data-tab=shape]').click();page.locator('[data-physique=athletic]').click()
    page.locator('[data-tab=detail]').click();body_backup=check(page,'body')
    # New tab proves local library is persisted independently of current pose.
    another=ctx.new_page();another.goto(url+'/Studio/');another.wait_for_selector('body[data-ready=true]',timeout=90000)
    another.locator('[data-tab=detail]').click();another.locator('.expression-library summary').click()
    assert 'Custom expression' in another.get_by_label('Saved expressions').inner_text();another.close()
    assert not errors,errors
    if assets.exists() and runtime.exists():
        page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
        def route(r):
            name=r.request.url.split('/')[-1].split('?')[0];file=assets/name
            if not file.exists():file=runtime/name
            if file.exists():r.fulfill(path=file,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/javascript' if name.endswith('.js') else 'application/wasm' if name.endswith('.wasm') else 'application/octet-stream'})
            else:r.continue_()
        page.route('https://huggingface.co/**',route);page.route('https://cdn.jsdelivr.net/**',route)
        page.goto(url+'/HeadStudio/');page.locator('#prepare').click()
        page.wait_for_function("document.body.dataset.ready==='true'||document.querySelector('#status').textContent.startsWith('Could not load')",timeout=180000)
        assert page.locator('body').get_attribute('data-ready')=='true',page.locator('#status').inner_text()
        head_backup=check(page,'head')
        library=page.locator('.expression-library');library.locator('input[type=file]').set_input_files({'name':'body.poseexpressions','mimeType':'application/json','buffer':body_backup})
        page.wait_for_function("document.querySelector('.expression-library [role=status]').textContent.includes('Incompatible')")
        assert json.loads(download(page,'.expression-library button:has-text("Backup library")'))==json.loads(head_backup)
        page.locator('[data-expression-preset=neutral]').click();assert download(page,'#saveNOM').startswith(b'Nomad Sculpt');assert 'no nonzero expression layer' in page.locator('#status').inner_text()
        page.locator('#manualReset').click()
        page.locator('#photos').set_input_files(str(assets/'image_01.jpg'))
        page.wait_for_function("document.querySelector('#status').textContent.includes('1 photo(s) ready')",timeout=90000)
        page.locator('#fit').click()
        page.wait_for_function("document.querySelector('#status').textContent.includes('Fit ready')",timeout=180000)
        original=json.loads(download(page,'#saveHead'));base=download(page,'#saveNOM')
        page.locator('[data-expression-preset=surprised]').click()
        full=json.loads(download(page,'#saveHead'));page.get_by_label('Expression intensity',exact=True).fill('42')
        edit=json.loads(download(page,'#saveHead'))
        assert edit['id']==original['id'] and edit['expressions']==original['expressions']
        assert same(edit['manualExpression'],[v*.42 for v in full['manualExpression']])
        assert download(page,'#saveNOM')!=base
        page.locator('#manualUndo').click();assert same(json.loads(download(page,'#saveHead'))['manualExpression'],full['manualExpression'])
        page.locator('#manualUndo').click();assert download(page,'#saveNOM')==base
        page.locator('#manualRedo').click();page.locator('#manualRedo').click();assert download(page,'#saveNOM')!=base
        page.locator('#manualReset').click();assert download(page,'#saveNOM')==base
        print('Head rejects Body library without replacing data; real photo intensity override preserves identity and original fit; undo/redo/return to photo restore exact native NOM',flush=True)
    assert not errors,errors
    b.close()
