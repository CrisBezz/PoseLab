"""Exercise actual preset controls, history and export in the real app."""
from workflow_nav import go_tab
import json,os,pathlib
from playwright.sync_api import sync_playwright
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
assets=pathlib.Path(os.environ.get('GNM_HEAD_ASSETS','/tmp/headAssets'))
runtime=pathlib.Path(os.environ.get('GNM_LITERT_RUNTIME','/tmp/headRuntime/node_modules/@litertjs/core/wasm'))
def check(page,kind):
    g=page.locator('.expression-gallery')
    assert g.locator('[data-expression-preset]').count()==22
    happy=g.locator('[data-expression-preset=happy]');sad=g.locator('[data-expression-preset=sad]')
    undo='#undo' if kind=='body' else '#manualUndo';redo='#redo' if kind=='body' else '#manualRedo'
    def selected(b):return b.get_attribute('aria-pressed')=='true'
    smile=g.locator('[data-expression-preset=smirk-left]');yawn=g.locator('[data-expression-preset=yawn]')
    smile.click();assert selected(smile)
    yawn.click();assert selected(yawn)
    page.locator(undo).click();assert selected(smile)
    happy.click();assert selected(happy)
    sad.click();assert selected(sad) and not selected(happy)
    page.locator(undo).click();assert selected(happy)
    page.locator(redo).click();assert selected(sad)
    g.locator('[data-expression-preset=surprised]').click()
    assert selected(g.locator('[data-expression-preset=surprised]'))
    print(kind,'22 genuine expression starts selectable; preset switches, undo and redo',flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,accept_downloads=True)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
    go_tab(page,'detail');check(page,'body')
    assert not errors,errors
    if assets.exists() and runtime.exists():
        page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
        def route(r):
            name=r.request.url.split('/')[-1].split('?')[0];file=assets/name
            if not file.exists():file=runtime/name
            if file.exists():r.fulfill(path=file,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/javascript' if name.endswith('.js') else 'application/wasm' if name.endswith('.wasm') else 'application/octet-stream'})
            else:r.continue_()
        page.route('https://huggingface.co/**',route);page.route('https://cdn.jsdelivr.net/**',route)
        page.goto(url+'/HeadStudio/');page.locator('#prepare').click();page.wait_for_function("document.body.dataset.ready==='true'||document.querySelector('#status').textContent.startsWith('Could not load')",timeout=180000)
        assert page.locator('body').get_attribute('data-ready')=='true',(page.locator('#status').inner_text(),errors)
        check(page,'head')
        with page.expect_download() as out:page.locator('#saveHead').click()
        payload=json.loads(out.value.path().read_bytes());assert any(payload['manualExpression'])
        page.locator('#manualReset').click();assert page.locator('[data-expression-preset=neutral]').get_attribute('aria-pressed')=='true'
        page.locator('#openHead').set_input_files({'name':'Manual.posehead','mimeType':'application/json','buffer':json.dumps(payload).encode()})
        page.wait_for_function("document.querySelector('#status').textContent.includes('Fitted head restored')")
        assert page.locator('[data-expression-preset=surprised]').get_attribute('aria-pressed')=='true'
        with page.expect_download() as out:page.locator('#saveNOM').click()
        assert out.value.path().read_bytes().startswith(b'Nomad Sculpt')
        assert not errors,errors
        print('Head saved manual preset, return to neutral, exact reopen, NOM export',flush=True)
        page.locator('#photos').set_input_files(str(assets/'image_01.jpg'))
        page.wait_for_function("document.querySelector('#status').textContent.includes('1 photo(s) ready')",timeout=90000)
        page.locator('#fit').click()
        page.wait_for_function("document.querySelector('#status').textContent.includes('Fit ready')",timeout=180000)
        def download(id):
            with page.expect_download() as out:page.locator('#'+id).click()
            return out.value.path().read_bytes()
        original=json.loads(download('saveHead'));base=download('saveNOM')
        page.locator('[data-expression-preset=angry]').click()
        edit=json.loads(download('saveHead'))
        assert edit['id']==original['id'] and edit['expressions']==original['expressions']
        assert edit['manualExpression'] and download('saveNOM')!=base
        page.locator('#manualUndo').click();assert download('saveNOM')==base
        page.locator('#manualRedo').click();assert download('saveNOM')!=base
        page.locator('#manualReset').click();assert download('saveNOM')==base
        print('Real fitted photo: preset override, undo, redo and Return to photo restore the exact original NOM bytes',flush=True)
    b.close()
