"""H43 real HairLab → Body mobile attachment, posed native/GLB, history and offline."""
from playwright.sync_api import sync_playwright
from PIL import Image
import json,os,pathlib,struct,io
import numpy as np
root=os.environ.get('POSEL_H43_BASE','http://127.0.0.1:8765/')
release=json.loads((pathlib.Path(__file__).resolve().parents[1]/'Studio/offline-manifest.json').read_text())['release']
out=pathlib.Path(os.environ.get('POSEL_H43_DIR','/tmp/h43-body-smoke'));out.mkdir(exist_ok=True)
def native(b):
 assert b[:12]==b'Nomad Sculpt'
 ja,jl,ba,bl=struct.unpack_from('<4Q',b,24);return json.loads(b[ja:ja+jl]),b[ba:ba+bl]
def field(bin,d):return np.frombuffer(bin[d['offset']:d['offset']+d['length']],dtype='<f4')
def image(bin,d):return bin[d['offset']:d['offset']+d['length']]
def hair_parts(b,base):
 j,bin=native(b)
 return [(h,bin,j['materials'][h['material']],j) for h in j['meshes'][base:]]
def verify_part(part,appearance,name,atlas):
 h,b,m,j=part;cutoff=appearance['cutoff'];assert m['roughness']==appearance['roughness'] and m['material_type']=='blending' and m['two_sided']==1
 c=np.asarray(Image.open(io.BytesIO(image(b,j['images'][m['textures']['color']['index']]))).convert('RGBA'));o=np.asarray(Image.open(io.BytesIO(image(b,j['images'][m['textures']['opacity']['index']]))).convert('RGBA'))
 assert c.shape==o.shape==atlas.shape
 assert np.array_equal(c[:,:,3],atlas[:,:,3])
 expected=np.where(atlas[:,:,3]>=255*cutoff,255,0).astype(np.uint8)
 assert np.array_equal(o,np.repeat(expected[:,:,None],4,axis=2))
 if name=='Crown':assert np.array_equal(c[:,:,0],atlas[:,:,0]) and c[:,:,1].mean()<atlas[:,:,1].mean()/4
 elif name=='Back':assert np.array_equal(c[:,:,2],atlas[:,:,2]) and c[:,:,0].mean()<atlas[:,:,0].mean()/4
 else:assert np.array_equal(c,atlas)
 assert h['count_face'] and h['count_vertex']==h['count_uv']
def verify_glb(raw,appearance):
 n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);b=raw[28+n:]
 assert len(j['materials'])==4 and len(j['images'])==1 and j['images'][0]['mimeType']=='image/png'
 for prim in j['meshes'][0]['primitives']:
  m=j['materials'][prim['material']];name=m['name'];a=appearance[name]
  assert m['alphaCutoff']==a['cutoff'] and m['alphaMode']=='MASK' and m['pbrMetallicRoughness']['roughnessFactor']==a['roughness']
  if name in ('Crown','Back'):
   color=m['pbrMetallicRoughness']['baseColorFactor'];assert len(color)==4
   assert color[0 if name=='Crown' else 2]==1
   assert color[1]<.003
  if name=='Crown':
   a=j['accessors'][prim['attributes']['TEXCOORD_0']];v=j['bufferViews'][a['bufferView']]
   uv=np.frombuffer(b,dtype='<f4',count=a['count']*2,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,2)
   assert np.allclose([uv[:,0].min(),uv[:,0].max(),uv[:,1].min(),uv[:,1].max()],[301.5/1024,422.5/1024,52.5/512,400.5/512],atol=1e-7,rtol=0)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=browser.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[]
 def page(url):
  p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(url);return p
 def tap(pg,id):pg.locator('#'+id).tap()
 def dl(pg,id,filename):
  with pg.expect_download(timeout=90000) as d:tap(pg,id)
  f=out/filename;d.value.save_as(f);return f.read_bytes()
 def save(pg,name):return json.loads(dl(pg,'save',name))
 def body_nom(pg,name):
  tap(pg,'export');pg.wait_for_function("!document.querySelector('#nom').disabled")
  assert pg.locator('#glb').is_disabled()
  nom=dl(pg,'nom',name);tap(pg,'closeExport');return nom
 def hair_only(pg,kind,name):
  with pg.expect_download(timeout=90000) as d:pg.get_by_role('button',name='Export posed hair only · '+kind,exact=True).tap()
  f=out/name;d.value.save_as(f);return f.read_bytes()
 def screen(pg):
  pg.wait_for_timeout(300);return Image.open(io.BytesIO(pg.locator('#canvas canvas').screenshot())).convert('RGB')
 hair=page(root+'HairLab/');hair.wait_for_selector('#loading',state='hidden',timeout=60000)
 hair.locator('[data-page=library]').tap();hair.locator('[data-style=bob]').tap()
 plain=save(hair,'plain.posehair')
 assert set(g['group'] for g in plain['guides'])=={'Fringe','Sides','Crown','Back'}
 hair.locator('[data-workspace=cards]').tap();hair.locator('[data-page=bake]').tap();tap(hair,'sendBody');hair.wait_for_function("document.querySelector('#hint').textContent.includes('sent locally')")
 body=page(root+'Studio/');body.wait_for_selector('body[data-ready=true]',timeout=90000)
 body.locator('[data-stage=shape]').tap();body.locator('[data-tab=hair]').tap();body.get_by_role('button',name='Use latest hairstyle',exact=True).tap();body.wait_for_function("document.querySelector('#panel').textContent.includes('RGBA + opacity')",timeout=90000)
 before=screen(body)
 unstyled=save(body,'unstyled.poselab');assert json.loads(unstyled['hair'])==plain
 initial_nom=body_nom(body,'unstyled.nom');assert len(hair_parts(initial_nom,1))==1
 # Actual sparse H37 property values, using portable project input. Authoring via
 # the physical card-editor controls is exercised separately by H37's smoke.
 styled={**plain,'cardMaterials':{'Crown':{'tint':'#ff0808','roughness':.2,'cutoff':.47},'Back':{'tint':'#0808ff','roughness':.9,'cutoff':.63}},'cardUVRegions':{str(g['id']):[301,52,423,401] for g in plain['guides'] if g['group']=='Crown'}}
 f=out/'styled.posehair';f.write_text(json.dumps(styled));hair.locator('#projectFile').set_input_files(str(f));hair.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')",timeout=90000)
 tap(hair,'export');atlasraw=dl(hair,'atlasPNG','atlas.png');standalone=dl(hair,'nomTextured','standalone.nom');tap(hair,'closeExport')
 sentraw=dl(hair,'save','styled-actual.posehair')
 tap(hair,'sendBody');hair.wait_for_function("document.querySelector('#hint').textContent.includes('sent locally')")
 body.locator('[data-stage=shape]').tap();body.locator('[data-tab=hair]').tap() if body.locator('[data-tab=hair]').is_visible() else None
 body.get_by_role('button',name='Use latest hairstyle',exact=True).tap();body.wait_for_function("document.querySelector('#panel').textContent.includes('independent card materials')",timeout=90000)
 after=screen(body);pixel_diff=np.abs(np.asarray(before,dtype=int)-np.asarray(after,dtype=int));changed=int(np.count_nonzero(pixel_diff.max(axis=2)>3));assert changed>500,changed
 active=save(body,'neutral.poselab');assert active['hair']==sentraw.decode() and active['body']==unstyled['body']
 tap(body,'undo');assert save(body,'undo.poselab')==unstyled
 tap(body,'redo');assert save(body,'redo.poselab')==active
 corrupt={**styled,'cardUVRegions':{**styled['cardUVRegions'],'999999':[0,0,16,16]}}
 f=out/'bad.posehair';f.write_text(json.dumps(corrupt));body.get_by_label('Open HairLab project',exact=True).set_input_files(str(f));body.wait_for_function("document.querySelector('#notice').textContent.includes('unknown card')",timeout=60000);assert save(body,'after-refusal.poselab')==active
 neutral=body_nom(body,'neutral.nom');assert len(hair_parts(neutral,1))==4
 atlas=np.asarray(Image.open(io.BytesIO(atlasraw)).convert('RGBA'));names=['Fringe','Sides','Crown','Back']
 appearance={name:{**styled['appearance'],**styled['cardMaterials'].get(name,{})} for name in names}
 for name,part in zip(names,hair_parts(neutral,1)):verify_part(part,appearance[name],name,atlas)
 body.locator('[data-stage=pose]').tap();body.get_by_label('Select joint').select_option(label='head');body.get_by_label('Bone Y').fill('45');body.get_by_label('Bone X').fill('15')
 posed_project=save(body,'posed.poselab');assert posed_project['body']!=active['body'] and posed_project['hair']==active['hair']
 posed=body_nom(body,'posed.nom');assert len(hair_parts(posed,1))==4
 for name,n,p in zip(names,hair_parts(neutral,1),hair_parts(posed,1)):
  verify_part(p,appearance[name],name,atlas)
  h,b,m,j=p;v=field(b,h['vertices']);nv=field(n[1],n[0]['vertices']);assert np.max(np.abs(v-nv))>.02
  layers=[l for l in h['layers'] if l['name']=='HAIR POSE'];assert len(layers)==1
  assert np.max(np.abs(v-field(b,layers[0]['offsets'])-nv))<3e-6
 body.locator('[data-stage=shape]').tap();body.locator('[data-tab=hair]').tap()
 single=hair_only(body,'NOM','posed-hair-only.nom');assert len(hair_parts(single,0))==4
 glb=hair_only(body,'GLB','posed-hair-only.glb');verify_glb(glb,appearance)
 body.locator('#projectFile').set_input_files(str(out/'posed.poselab'));body.wait_for_function("document.querySelector('#notice').textContent.includes('hairstyle restored')",timeout=90000)
 assert save(body,'reopened.poselab')==posed_project
 assert body_nom(body,'posed-reopened.nom')==posed
 body.locator('#workspace').tap();tap(body,'prepareOffline');body.wait_for_function("rel=>document.querySelector('#offlineStatus').textContent.includes('Prepared '+rel)",arg=release,timeout=180000)
 href=body.locator('#launchOffline').get_attribute('href');assert 'offline/'+release in href
 off=ctx.new_page();off.on('pageerror',lambda e:errors.append(str(e)));ctx.set_offline(True);off.goto(href);off.wait_for_selector('body[data-ready=true]',timeout=90000)
 off.locator('#projectFile').set_input_files(str(out/'posed.poselab'));off.wait_for_function("document.querySelector('#notice').textContent.includes('hairstyle restored')",timeout=90000)
 assert save(off,'offline.poselab')==posed_project
 assert body_nom(off,'offline-posed.nom')==posed
 assert not errors,errors
 print('PASS H43 real mobile HairLab→Body materials, changed',changed,'pixels; per-layer native POSE, posed GLB and UVs; malformed rejection, actual Undo/Redo, byte-identical reopened and offline native')
 browser.close()
