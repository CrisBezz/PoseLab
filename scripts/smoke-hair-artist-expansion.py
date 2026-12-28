"""H15–H18: real GNM face roots, selectable card bridge, local brush, environments."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,math,os,re
out=Path('/tmp/hair-artist-expansion');out.mkdir(exist_ok=True)
url=os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'THREE.WebGLProgram' in m.text else None)
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def click(id):page.locator('#'+id).click()
 def expand(id):page.locator('#'+id).evaluate('(el)=>el.open=true')
 def slider(id,v):page.locator('#'+id).evaluate('(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}',v)
 def dl(id,name):
  with page.expect_download() as d:click(id)
  f=out/name;d.value.save_as(f);return f.read_bytes()
 def save(name):return json.loads(dl('save',name+'.posehair'))
 init=save('initial');expand('specialTools');page.locator('[data-facial-style=brows]').click()
 brows=save('brows');assert len(brows['guides'])==len(init['guides'])+44 and brows['guides'][:len(init['guides'])]==init['guides']
 page.locator('[data-facial-style=moustache]').click();stache=save('moustache');assert len(stache['guides'])==len(brows['guides'])+38
 click('undo');assert save('undo-moustache')['guides']==brows['guides']
 page.locator('#replaceFacial').check();page.locator('[data-facial-style=beard]').click();beard=save('beard');assert len(beard['guides'])==96
 click('renderToggle');page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')",timeout=60000)
 expand('studioTools');dl('captureStudio','beard.png');click('renderToggle')
 expand('specialTools');page.locator('[data-facial-style=goatee]').click();assert len(save('goatee')['guides'])==44
 page.locator('#replaceFacial').uncheck();click('undo')
 print('H15 PASS four actual facial hair presets, additive and explicit replace, undo and rendered beard',flush=True)
 # H16 use original visible crop and make two actual viewport selections.
 page.locator('[data-style=crop]').click();click('front');base=save('bridge-base')
 page.locator('[data-mode=select]').click();expand('cardShapeTools')
 lookup={g['id']:g for g in base['guides']}
 seen=[]
 def selected():
  m=re.search(r'Selected card (\d+)',page.locator('#selection').inner_text());return int(m.group(1)) if m else None
 def distance(a,b):return math.dist(lookup[a]['points'][0],lookup[b]['points'][0])
 first=None;second=None
 # Actual pen/mouse hits at crown and fringe, choose nearby distinct source roots.
 for y in [160,180,200,220,240,260]:
  for x in range(340,541,20):
   page.mouse.click(x,y);v=selected()
   if v is None or v in seen:continue
   if first is None:
    first=v;click('bridgeMark');seen.append(v)
   elif .016<distance(first,v)<.08:
    second=v;break
   else:seen.append(v)
  if second is not None:break
 assert first and second,(first,second,seen)
 slider('bridgeCount',1);click('bridgeApply')
 bridged=save('bridged');assert len(bridged['guides'])==len(base['guides'])+1,page.locator('#hint').inner_text()
 assert bridged['guides'][:len(base['guides'])]==base['guides']
 click('undo');assert save('bridge-undo')['guides']==base['guides']
 print('H16 PASS viewport two-card pick, actual new rooted bridge, exact originals and Undo',flush=True)
 # H17 actual preview then explicit commit; active group roots stay exact.
 page.locator('[data-group=Crown]').click();expand('localTools');page.locator('#localKind').select_option('frizz');click('localPreview')
 assert page.locator('#localApply').is_enabled() and page.locator('#save').is_disabled()
 click('localCancel');assert save('local-cancel')['guides']==base['guides']
 click('localPreview');click('localApply');frizz=save('frizz');assert frizz['guides']!=base['guides']
 assert all(a['points'][0]==bb['points'][0] and (a['group']=='Crown' or a==bb) for a,bb in zip(frizz['guides'],base['guides']))
 click('undo');assert save('local-undo')['guides']==base['guides']
 # Direct local brush via CDP pen, then one undo.
 click('localBrush');c=page.context.new_cdp_session(page)
 for t,x,y in [('mousePressed',400,190),('mouseMoved',420,185),('mouseMoved',440,180),('mouseMoved',460,185),('mouseReleased',480,190)]:
  c.send('Input.dispatchMouseEvent',{'type':t,'x':x,'y':y,'button':'left' if t!='mouseMoved' else 'none','buttons':0 if t=='mouseReleased' else 1,'pointerType':'pen','clickCount':1})
 local=save('local-brush');assert local['guides']!=base['guides'];click('undo');assert save('local-brush-undo')['guides']==base['guides'];click('localBrush')
 print('H17 PASS live preview / Cancel, exact non-target groups and root positions; direct local Pencil brush and Undo',flush=True)
 # H18 actual environment on PBR cards and fibre shader, save/reopen.
 expand('studioTools');page.locator('#studioEnvironment').select_option('off');before=page.locator('#canvas canvas').screenshot()
 page.locator('#studioEnvironment').select_option('softbox');page.wait_for_timeout(300);after=page.locator('#canvas canvas').screenshot();assert before!=after
 click('renderToggle');page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')",timeout=60000)
 warm0=page.locator('#canvas canvas').screenshot();page.locator('#studioEnvironment').select_option('warm');page.wait_for_timeout(300);warm=page.locator('#canvas canvas').screenshot();assert warm!=warm0
 page.locator('#studioEnvironment').select_option('cool');slider('studioEnvironmentStrength',55);page.wait_for_timeout(300);cool=page.locator('#canvas canvas').screenshot();assert cool!=warm
 env=save('environment');assert env['studioEnvironment']=={'environment':'cool','environmentStrength':55} and env['guides']==base['guides']
 dl('captureStudio','cool.png');page.locator('#projectFile').set_input_files(str(out/'environment.posehair'));page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')&&!document.querySelector('#captureStudio').disabled",timeout=60000)
 assert save('environment-reopen')==env
 print('H18 PASS procedural HDR PBR and fibre environment changes actual pixels, portable settings, geometry unchanged',flush=True)
 assert not errors,errors
 b.close()
