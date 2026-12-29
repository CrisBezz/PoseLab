"""Actual HairLab -> Body attachment, textured native output, pose and portable project."""
from playwright.sync_api import sync_playwright
from PIL import Image
import json,os,pathlib,struct,io,math
from array import array
root=os.environ.get('POSEL_HAIR_BASE','http://127.0.0.1:8765/')
out=pathlib.Path('/tmp/hair-attachment-smoke');out.mkdir(exist_ok=True)
def nom(b):
 assert b[:12]==b'Nomad Sculpt'
 ja,jl,ba,bl=struct.unpack_from('<4Q',b,24);return json.loads(b[ja:ja+jl]),b[ba:ba+bl]
def field(bin,d):return struct.unpack_from('<'+'f'*(d['length']//4),bin,d['offset'])
def image(bin,d):return bin[d['offset']:d['offset']+d['length']]
def verify_nom(b,expected,colour=None,cutoff=None):
 j,bin=nom(b);assert len(j['meshes'])==expected and len(j['images'])==2
 h=j['meshes'][-1];m=j['materials'][h['material']];assert m['material_type']=='blending' and m['two_sided']==1 and m['use_color_opacity']==0
 ct=m['textures']['color'];ot=m['textures']['opacity'];assert ct['projection']=='uv' and ot['projection']=='uv'
 cp=image(bin,j['images'][ct['index']]);op=image(bin,j['images'][ot['index']])
 if colour:assert cp==colour
 c=Image.open(io.BytesIO(cp)).convert('RGBA');o=Image.open(io.BytesIO(op)).convert('RGBA');assert c.size==o.size==(1024,512)
 assert c.getchannel('A').getextrema()==(0,255)
 if cutoff is not None:
  mask=bytes(255 if a>=cutoff*255 else 0 for a in c.getchannel('A').tobytes());assert o.getchannel('R').tobytes()==o.getchannel('A').tobytes()==mask
 assert h['count_uv']==h['count_vertex']
 return j,bin,h
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[]
 def page(url):
  p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(url);return p
 def dl(pg,id,path):
  with pg.expect_download() as d:pg.locator('#'+id).click()
  f=out/path;d.value.save_as(f);return f.read_bytes()
 def save(pg,name):return json.loads(dl(pg,'save',name+'.poselab'))
 hair=page(root+'HairLab/?tools=all');hair.wait_for_selector('#loading',state='hidden',timeout=60000)
 baked=os.environ.get('POSEL_HAIR_BAKED_FIXTURE')
 if baked:
  hair.locator('#projectFile').set_input_files(baked);hair.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')")
 else:hair.locator('[data-style=bob]').click()
 hair.wait_for_timeout(200)
 assert hair.locator('#studioPreview').get_attribute('aria-pressed')=='true'
 studio_before=hair.locator('#canvas canvas').screenshot();hair.locator('#studioPreview').click();hair.wait_for_timeout(150);working=hair.locator('#canvas canvas').screenshot();assert studio_before!=working
 hair.locator('#studioPreview').click();hair.locator('#studioTools summary').click()
 hair.locator('#studioAngle').fill('90');hair.locator('#studioBackground').select_option('light');hair.wait_for_timeout(150)
 png=dl(hair,'captureStudio','studio-render.png');assert Image.open(io.BytesIO(png)).size[0]>400
 hair.locator('#resetStudio').click();hair.locator('#studioTools summary').click();hair.locator('#appearanceTools summary').click()
 if not hair.locator('#hairColour').is_disabled():hair.locator('#hairColour').select_option('Copper')
 hair.locator('#cutoff').fill('0.47');hair.locator('#cutoff').dispatch_event('change')
 raw=dl(hair,'save','hair.posehair')
 hair.locator('#export').click();assert hair.locator('#exportAtlasPreview').is_visible() and 'cutoff' in hair.locator('#exportLookInfo').inner_text();atlas=dl(hair,'atlasPNG','atlas.png');standalone=dl(hair,'nomTextured','hair-textured.nom');j,bin,h=verify_nom(standalone,1,atlas,.47);assert h['count_face']>1000
 hair.locator('#closeExport').click();hair.locator('#sendBody').click();hair.wait_for_function("document.querySelector('#hint').textContent.includes('sent locally')")
 body=page(root+'Studio/');body.wait_for_selector('body[data-ready=true]',timeout=90000)
 body.locator('[data-stage=shape]').click();body.locator('[data-tab=hair]').click()
 body.get_by_role('button',name='Use latest hairstyle',exact=True).click();body.wait_for_function("document.querySelector('#panel').textContent.includes('RGBA + opacity')",timeout=60000)
 assert 'hair' in body.locator('#workflowCharacterInfo').inner_text()
 body.screenshot(path=str(out/'attached.png'))
 source=save(body,'unposed');assert source['format']=='PoseLab hair assembly' and source['hair']==raw.decode()
 body.locator('#export').click();body.wait_for_timeout(150);assert not body.locator('#nom').is_disabled(),body.locator('#nomShareStatus').inner_text()
 assert body.locator('#glb').is_disabled()
 neutral=dl(body,'nom','body-neutral.nom');jn,bn,hn=verify_nom(neutral,2,atlas,.47)
 body.locator('#closeExport').click()
 body.locator('[data-stage=pose]').click();body.get_by_label('Select joint').select_option(label='head')
 body.get_by_label('Bone Y').fill('45');body.get_by_label('Bone X').fill('15')
 posed_project=save(body,'posed');assert posed_project['hair']==source['hair'] and posed_project['body']!=source['body']
 body.locator('#export').click();body.wait_for_timeout(150);assert not body.locator('#nom').is_disabled(),body.locator('#nomShareStatus').inner_text()
 posed=dl(body,'nom','body-posed.nom');jp,bp,hp=verify_nom(posed,2,atlas,.47)
 vp=field(bp,hp['vertices']);vn=field(bn,hn['vertices']);assert max(abs(a-b) for a,b in zip(vp,vn))>.02
 layers=[l for l in hp['layers'] if l['name']=='HAIR POSE'];assert len(layers)==1
 delta=field(bp,layers[0]['offsets']);assert max(abs(a-d-b) for a,d,b in zip(vp,delta,vn))<3e-6
 body.locator('#closeExport').click()
 body.locator('#projectFile').set_input_files(str(out/'posed.poselab'));body.wait_for_function("document.querySelector('#notice').textContent.includes('hairstyle restored')",timeout=60000)
 assert save(body,'reopened')==posed_project
 body.locator('#export').click();body.wait_for_timeout(150);assert not body.locator('#nom').is_disabled(),body.locator('#nomShareStatus').inner_text();assert dl(body,'nom','body-posed-reopened.nom')==posed
 body.locator('#closeExport').click();body.locator('[data-stage=shape]').click();body.locator('[data-tab=hair]').click()
 body.get_by_role('button',name='Remove hair',exact=True).click();assert 'hair assembly' not in save(body,'removed')['format']
 body.locator('#undo').click();assert save(body,'restored')['format']=='PoseLab hair assembly'
 # Fitted Head Studio handoff: mismatched source refusal, explicit source replacement,
 # then exact independent body, fitted head and hair native objects.
 fixture=os.environ.get('POSEL_HAIR_HEAD_FIXTURE')
 if fixture:
  hair.locator('#headTools summary').click();hair.locator('#headFile').set_input_files(fixture);hair.wait_for_function("document.querySelector('#headName').textContent.startsWith('Fitted GNM Head')")
  hair.locator('[data-style=sweep]').click();hair.locator('#sendBody').click();hair.wait_for_function("document.querySelector('#hint').textContent.includes('sent locally')")
  body.get_by_role('button',name='Use latest hairstyle',exact=True).click();body.wait_for_function("document.querySelector('#notice').textContent.includes('matching fitted head')",timeout=60000)
  assert save(body,'mismatch-unchanged')==posed_project
  body.get_by_text('Use source fitted head if needed',exact=True).locator('..').locator('input').check()
  body.get_by_role('button',name='Use latest hairstyle',exact=True).click();body.wait_for_function("document.querySelector('#panel').textContent.includes('fitted-head source')",timeout=60000)
  fitted=save(body,'fitted');inner=json.loads(fitted['body']);assert inner['format']=='PoseLab assembly' and json.loads(inner['body'])==json.loads(posed_project['body'])
  body.locator('#export').click();body.wait_for_timeout(150);assert not body.locator('#nom').is_disabled(),body.locator('#nomShareStatus').inner_text()
  combined=dl(body,'nom','fitted-head-hair.nom');jc,bc,hc=verify_nom(combined,3);assert any(l['name']=='BODY POSE' for l in jc['meshes'][0]['layers']) and any(l['name']=='HAIR POSE' for l in hc['layers'])
  body.locator('#assemblyMode').select_option('unified');body.wait_for_function("!document.querySelector('#nom').disabled")
  unified=dl(body,'nom','fitted-unified-hair.nom');ju,bu,hu=verify_nom(unified,2);assert ju['meshes'][0]['count_vertex']==37105
  body.locator('#closeExport').click()
  body.locator('#projectFile').set_input_files(str(out/'fitted.poselab'));body.wait_for_function("document.querySelector('#notice').textContent.includes('hairstyle restored')",timeout=60000)
  assert save(body,'fitted-reopen')==fitted
 assert not errors,errors
 print('PASS H4 actual HairLab native textured NOM + local handoff, head rotation, separate HAIR POSE endpoint, exact project and native reopen, remove/undo'+(', matched fitted-head separate/unified export' if fixture else ''))
 b.close()
