"""H5–H7 real viewport tests: actual guide preview, history, strands and lock exports."""
import os,json,pathlib,struct
from playwright.sync_api import sync_playwright
out=pathlib.Path('/tmp/hair-groom-smoke');out.mkdir(exist_ok=True)
url=os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('THREE.WebGLProgram' in m.text or 'Shader Error' in m.text) else None)
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def dl(id,name):
  with page.expect_download() as d:page.locator('#'+id).click()
  path=out/name;d.value.save_as(path);return path.read_bytes()
 def save(name):return json.loads(dl('save',name+'.posehair'))
 def image(name):
  page.wait_for_timeout(220);data=page.locator('#canvas canvas').screenshot();(out/(name+'.png')).write_bytes(data);return data
 def setrange(id,v):
  page.locator('#'+id).fill(str(v));page.locator('#'+id).dispatch_event('change');page.wait_for_timeout(300)
 def section(id):page.locator('#'+id+' summary').click()
 page.locator('[data-style=bob]').click();base=save('initial');initial=image('original')
 section('groomShapeTools')
 setrange('groomGravity',1);page.wait_for_function("!document.querySelector('#groomApply').disabled");down=image('gravity');assert down!=initial
 assert page.locator('#save').is_disabled()
 setrange('groomGravity',-1);up=image('antigravity');assert up!=down
 page.locator('#groomCancel').click();assert save('cancel')==base
 setrange('groomGravity',.7);setrange('groomX',.4);setrange('groomLift',.3);page.locator('#groomApply').click()
 shaped=save('shaped');assert shaped['guides']!=base['guides']
 for g,h in zip(base['guides'],shaped['guides']):
  assert g['points'][0]==h['points'][0]
  for a,c,x,y in zip(g['points'],g['points'][1:],h['points'],h['points'][1:]):
   import math
   assert abs(math.dist(a,c)-math.dist(x,y))<1e-8
 page.locator('#undo').click();assert save('shape-undo')==base
 page.locator('#redo').click();assert save('shape-redo')==shaped
 # Strand output is actual 3D geometry, distinct rendered screenshots.
 section('strandTools');page.locator('#groomView').select_option('strands')
 page.wait_for_function("document.querySelector('#strandCount').textContent.includes('individual hairs')")
 strands=image('strands');assert strands!=initial
 setrange('strandDensity',28);setrange('strandClump',.6);setrange('strandCurl',.64);setrange('strandFlyaways',.4)
 curls=image('curled');assert curls!=strands
 page.locator('#groomView').select_option('hybrid');hybrid=image('hybrid');assert hybrid!=curls
 groom=save('groom');assert groom['strandSettings']['curl']==.64 and groom['groomView']=='hybrid'
 page.locator('#previewLocks').click();page.wait_for_function("document.querySelector('#strandCount').textContent.includes('locks')");locks=image('locks');assert locks!=hybrid
 page.locator('#export').click()
 nom=dl('lockNOM','sculpt-locks.nom');sz=struct.unpack_from('<Q',nom,32)[0];m=json.loads(nom[72:72+sz])['meshes'][0]
 assert m['count_face']>len(groom['guides'])*20 and m['count_vertex']>len(groom['guides'])*20 and m['count_uv']>m['count_vertex']
 obj=dl('lockOBJ','sculpt-locks.obj').decode();assert sum(x.startswith('f ') for x in obj.splitlines())==m['count_face']
 glb=dl('lockGLB','sculpt-locks.glb');assert glb[:4]==b'glTF'
 page.locator('#closeExport').click()
 # Bake cards and undo: original sculpted guide endpoints and hidden state retained.
 page.locator('#bakeCards').click();baked=save('baked')
 assert baked['guides']!=groom['guides'] and len(baked['guides'])==len(groom['guides'])
 assert [g['points'][0] for g in baked['guides']]==[g['points'][0] for g in groom['guides']]
 assert baked['groomView']=='cards'
 page.locator('#export').click();nom=dl('nomTextured','baked-textured.nom');size=struct.unpack_from('<Q',nom,32)[0];meta=json.loads(nom[72:72+size]);assert meta['meshes'][0]['count_face']==sum(g['segments']*2 for g in baked['guides'])
 page.locator('#closeExport').click();page.locator('#undo').click();restored=save('restored');assert restored['guides']==groom['guides']
 page.locator('#projectFile').set_input_files(str(out/'groom.posehair'));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')")
 assert save('reopened')==groom
 # Actual geometry/appearance is deterministic; ignore the changed state hint.
 from PIL import Image,ImageChops
 import io
 reopened=image('reopened-hybrid')
 a=Image.open(io.BytesIO(hybrid)).crop((0,55,880,660));r=Image.open(io.BytesIO(reopened)).crop((0,55,880,660))
 assert ImageChops.difference(a.convert('RGB'),r.convert('RGB')).getbbox() is None
 # Actual orbit in strand view while all saved guide data remains exact.
 c=page.context.new_cdp_session(page)
 c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':420,'y':200,'id':1}]})
 c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':510,'y':250,'id':1}]})
 c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});c.detach()
 assert image('orbited')!=hybrid and save('orbited')==groom
 # Real Pencil in strand-only view: creating a card regenerates the hair
 # without changing tool/navigation ownership or pre-existing strand settings.
 page.locator('#front').click();page.locator('#clear').click();page.locator('#groomView').select_option('strands');page.locator('[data-mode=draw]').click()
 c=page.context.new_cdp_session(page);pts=[(415,176),(424,178),(435,186),(447,197),(458,214),(470,228),(490,240),(509,232)]
 for i,(x,y) in enumerate(pts):c.send('Input.dispatchMouseEvent',{'type':'mousePressed' if not i else 'mouseMoved','x':x,'y':y,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen'})
 c.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':pts[-1][0],'y':pts[-1][1],'button':'left','buttons':0,'clickCount':1,'pointerType':'pen'});c.detach()
 page.wait_for_function("document.querySelector('#strandCount').textContent.includes('28 individual hairs')")
 drawn=save('pen-strands');assert len(drawn['guides'])==1 and drawn['strandSettings']==groom['strandSettings']
 page.set_viewport_size({'width':820,'height':1180});page.wait_for_timeout(350);image('portrait')
 assert not errors,errors
 print('PASS H5 real gravity preview/cancel/apply/Undo/Redo root-length parity, H6 individual strands+controls, H7 closed textured card & lock NOM/OBJ/GLB, exact groom reopen, finger orbit and portrait')
 b.close()
