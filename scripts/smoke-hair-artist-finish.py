"""H50 real iPad-sized scratch groom → save/reopen → attach → pose → native export."""
import json, math, os, pathlib, struct
from playwright.sync_api import sync_playwright
root=os.environ.get('POSEL_H50_BASE','http://127.0.0.1:8765/')
out=pathlib.Path(os.environ.get('POSEL_H50_DIR','/tmp/h50-artist-finish'));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[]
 def init(pg):pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept())
 hair=ctx.new_page();init(hair);hair.goto(root+'HairLab/');hair.wait_for_selector('#loading',state='hidden',timeout=90000)
 def tap(pg,id):pg.locator('#'+id).tap()
 def page_(pg,stage,sub):
  pg.locator('button[data-workspace='+stage+']').tap();pg.locator('button[data-page='+sub+']').tap()
 def dl(pg,id,filename):
  with pg.expect_download(timeout=90000) as d:tap(pg,id)
  path=out/filename;d.value.save_as(path);return path.read_bytes()
 def pen(points):
  c=ctx.new_cdp_session(hair)
  if len(points)==1:points=points*2
  for i,(x,y) in enumerate(points):
   typ='mousePressed' if i==0 else 'mouseReleased' if i==len(points)-1 else 'mouseMoved'
   c.send('Input.dispatchMouseEvent',{'type':typ,'x':x,'y':y,'button':'none' if typ=='mouseMoved' else 'left','buttons':0 if typ=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
  c.detach()
 def range_(pg,id,v):pg.locator('#'+id).evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))}',v)
 def await_ready(pg):pg.wait_for_function("!document.querySelector('#save').disabled && !document.querySelector('#open').disabled",timeout=90000)
 assert json.loads(dl(hair,'save','blank.posehair'))['guides']==[]
 page_(hair,'render','finish');assert hair.locator('#finishExport').is_disabled() and hair.locator('#finishLibrary').is_disabled()
 page_(hair,'guides','start');tap(hair,'quickDraw')
 if hair.locator('#guideOnly').get_attribute('aria-pressed')!='true':tap(hair,'guideOnly')
 hair.locator('[data-region=crown]').tap();pen([(508,233)])
 pen([(535,244),(555,250),(578,269),(605,305),(635,345),(645,380)])
 raw=json.loads(dl(hair,'save','planted.posehair'));assert len(raw['guides'])==2
 tap(hair,'quickGravity');hair.locator('#settleScope').select_option('selected');tap(hair,'settleApply');hair.wait_for_selector('#loading',state='hidden',timeout=90000)
 settled=json.loads(dl(hair,'save','settled.posehair'));assert settled['guides'][0]==raw['guides'][0];assert settled['guides'][1]['points']!=raw['guides'][1]['points']
 page_(hair,'hair','fill');hair.locator('#regionSource').select_option('selected');range_(hair,'regionCount',30);range_(hair,'regionSpacing',8);tap(hair,'regionFill')
 populated=json.loads(dl(hair,'save','populated.posehair'));assert len(populated['guides'])>=20 and populated['guides'][:2]==settled['guides']
 page_(hair,'render','finish');tap(hair,'finishReview')
 assert hair.locator('#finishCounts').inner_text().startswith(str(len(populated['guides']))+' visible guides')
 assert 'GNM reference' in hair.locator('#finishCompatibility').inner_text()
 # Hidden layer preflight: genuine export gate, no change to authored guides.
 hair.locator('[data-eye=Crown]').tap();assert hair.locator('#finishExport').is_disabled();assert 'All guides hidden' in hair.locator('#finishCounts').inner_text()
 hair.locator('[data-eye=Crown]').tap();assert hair.locator('#finishExport').is_enabled()
 original=dl(hair,'finishSave','authored.posehair')
 tap(hair,'finishExport');standalone=dl(hair,'nomTextured','standalone.nom');tap(hair,'closeExport')
 tap(hair,'finishLibrary');assert hair.locator('#personalLibraryTools').evaluate('(e)=>e.open')
 hair.locator('#personalLibraryName').fill('Hand-planted crown');tap(hair,'personalLibrarySave')
 hair.wait_for_function("document.querySelector('#personalLibraryStatus').textContent.includes('Saved Hand-planted crown')",timeout=90000)
 assert dl(hair,'personalLibraryDownload','saved.posehair')==original
 hair.reload();hair.wait_for_selector('#loading',state='hidden',timeout=90000)
 page_(hair,'guides','library');hair.locator('#personalLibraryTools summary').tap()
 hair.wait_for_function("!document.querySelector('#personalLibraryOpen').disabled",timeout=90000)
 tap(hair,'personalLibraryOpen');hair.wait_for_function("document.querySelector('#personalLibraryStatus').textContent.includes('Opened Hand-planted crown')",timeout=90000)
 await_ready(hair);assert json.loads(dl(hair,'save','reopened.posehair'))==json.loads(original)
 page_(hair,'render','finish');tap(hair,'finishExport');assert dl(hair,'nomTextured','reopened-hair.nom')==standalone;tap(hair,'closeExport')
 tap(hair,'sendBody');hair.wait_for_function("document.querySelector('#finishTransferStatus').textContent.includes('Sent locally')",timeout=90000)
 with ctx.expect_page(timeout=30000) as b:tap(hair,'finishOpenBody')
 body=b.value;init(body);body.wait_for_selector('body[data-ready=true]',timeout=90000)
 body.locator('[data-stage=shape]').tap();body.locator('[data-tab=hair]').tap();body.get_by_role('button',name='Use latest hairstyle',exact=True).tap()
 body.wait_for_function("document.querySelector('#panel').textContent.includes('RGBA + opacity')",timeout=90000)
 project=json.loads(dl(body,'save','neutral.poselab'));uploaded=json.loads(project['hair'])
 assert uploaded['guides']==populated['guides']
 def body_nom(name):
  tap(body,'export');body.wait_for_function("!document.querySelector('#nom').disabled",timeout=90000);r=dl(body,'nom',name);tap(body,'closeExport');return r
 neutral=body_nom('neutral.nom')
 body.locator('[data-stage=pose]').tap();body.get_by_label('Select joint').select_option(label='head');body.get_by_label('Bone Y').fill('45');body.get_by_label('Bone X').fill('15')
 posed_project=json.loads(dl(body,'save','posed.poselab'));assert project['body']!=posed_project['body'] and project['hair']==posed_project['hair']
 posed=body_nom('posed.nom');assert posed!=neutral
 body.locator('#projectFile').set_input_files(str(out/'posed.poselab'));body.wait_for_function("document.querySelector('#notice').textContent.includes('hairstyle restored')",timeout=90000)
 assert body_nom('posed-reopened.nom')==posed
 hair.set_viewport_size({'width':834,'height':1194});assert hair.locator('#finishCounts').is_visible() and hair.locator('#finishExport').is_visible()
 assert not errors,errors
 print('PASS H50 scratch Pencil roots + gravity +',len(populated['guides']),'guides filled; real finish preflight; library exact; actual attachment, head pose and native reopen; portrait')
 browser.close()
