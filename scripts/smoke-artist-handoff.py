"""Exercise the actual Body Studio handoff, keeping the source model unchanged.
The receiving tab uses the same public module as Skin Studio and ClothLab."""
from pathlib import Path
import json, os
from playwright.sync_api import sync_playwright
from browser_save import save_text
url=os.environ.get('POSEL_TEST_URL','http://127.0.0.1:8765')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=browser.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
    source=ctx.new_page();errors=[];source.on('pageerror',lambda e:errors.append(str(e)))
    source.goto(url+'/Studio/');source.wait_for_selector('body[data-ready=true]',timeout=90000)
    source.get_by_role('button',name='Wave',exact=True).tap()
    before=json.loads(save_text(source,real=True))
    source.locator('#workspace').tap()
    assert source.locator('#skinStudioLink').get_attribute('href')==url+'/SkinStudio/'
    assert source.locator('#clothLabLink').get_attribute('href')==url+'/ClothLab/'
    source.locator('#workspaceProjectName').fill('Artist proof')
    source.locator('#sendClothBody').tap();source.wait_for_function("document.querySelector('#artistHandoffStatus').textContent.includes('Character ready in ClothLab')")
    source.locator('#sendSkinBody').tap();source.wait_for_function("document.querySelector('#artistHandoffStatus').textContent.includes('Character ready in Skin Studio')")
    receiver=ctx.new_page();receiver.goto(url+'/docs/')
    result=receiver.evaluate("""async()=>{const {readArtistSnapshot}=await import('/Studio/artist-workspace-handoff.js?v=P64.0');return Object.fromEntries(await Promise.all(['cloth','skin-body'].map(async k=>{const r=await readArtistSnapshot(k);return [k,{...r,positions:Array.from(r.positions)}]})))}""")
    assert result['cloth']['kind']==result['skin-body']['kind']=='gnm-body-v4'
    assert result['cloth']['positions']==result['skin-body']['positions'] and len(result['cloth']['positions'])==37105*3
    assert result['cloth']['name']=='Artist proof'
    # Actual new workspace opens its user-facing import control and must show
    # the same named canonical character (not an anonymous neutral figure).
    cloth=ctx.new_page();cloth.on('pageerror',lambda e:errors.append(str(e)))
    cloth.goto(url+'/ClothLab/');cloth.wait_for_selector('body[data-ready=true]',timeout=90000)
    cloth.locator('#use-body').tap();cloth.wait_for_function("document.querySelector('#status').textContent.includes('Exact Body Studio character loaded')")
    assert 'Artist proof' in cloth.locator('#body-label').inner_text()
    cloth.close()
    skin=ctx.new_page();skin.on('pageerror',lambda e:errors.append(str(e)))
    skin.goto(url+'/SkinStudio/');skin.wait_for_function("document.querySelector('#status').textContent.includes('Skin ready')",timeout=90000)
    skin.locator('#latest').tap();skin.wait_for_function("document.querySelector('#status').textContent.includes('Loaded your explicit latest body snapshot')")
    assert 'Artist proof' in skin.locator('#source').inner_text()
    skin.close()
    source.locator('#closeWorkspace').tap()
    source.locator('#export').tap()
    with source.expect_download() as d:source.locator('#obj').tap()
    v=[float(x) for l in Path(d.value.path()).read_text().splitlines() if l.startswith('v ') for x in l.split()[1:]]
    assert v==result['cloth']['positions']
    source.locator('#closeExport').tap()
    after=json.loads(save_text(source));assert before['identity']==after['identity'] and before['rotations']==after['rotations']
    source.get_by_role('button',name='Stride',exact=True).tap();source.locator('#workspace').tap()
    source.locator('#sendClothBody').tap();source.wait_for_function("document.querySelector('#artistHandoffStatus').textContent.includes('Character ready in ClothLab')")
    different=receiver.evaluate("""async()=>{const {readArtistSnapshot}=await import('/Studio/artist-workspace-handoff.js?v=P64.0');return Array.from((await readArtistSnapshot('cloth')).positions)}""")
    assert different!=v
    assert receiver.evaluate("""async()=>{const {readArtistSnapshot}=await import('/Studio/artist-workspace-handoff.js?v=P64.0');return Array.from((await readArtistSnapshot('skin-body')).positions)}""")==v
    source.locator('#clearArtistBody').tap();source.wait_for_function("document.querySelector('#artistHandoffStatus').textContent.includes('snapshots cleared')")
    assert receiver.evaluate("""async()=>{const {readArtistSnapshot}=await import('/Studio/artist-workspace-handoff.js?v=P64.0');return (await Promise.allSettled(['cloth','skin-body'].map(readArtistSnapshot))).every(x=>x.status==='rejected')}""")
    assert not errors,errors
    print('Actual Wave → both workspaces exact 37,105 vertex OBJ parity; Stride writes Cloth only; source pose preserved; separate snapshot clear passed.')
    browser.close()
