"""Actual HairLab mobile Render/Colour workflow and independent native/GLB material payloads."""
import io,json,os,pathlib,struct,tempfile
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as td,sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('THREE.WebGLProgram' in m.text or 'Shader Error' in m.text) else None)
 page.goto(os.environ.get('POSEL_HAIR_MATERIALS_URL','http://127.0.0.1:8789/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def dl(id):
  with page.expect_download() as d:tap(id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def field(id,v):
  page.locator('#'+id).fill(v);page.locator('#'+id).dispatch_event('change')
 def ready():
  page.wait_for_function("document.querySelector('#fibreStatus').textContent.includes('fibres ·')&&!document.querySelector('#captureStudio').disabled",timeout=60000);page.wait_for_timeout(300)
 def screen():return Image.open(io.BytesIO(page.locator('#canvas canvas').screenshot())).convert('RGB')
 page.locator('[data-page=library]').tap();page.locator('[data-style=crop]').tap();page.locator('[data-workspace=render]').tap();page.locator('[data-page=fibre]').tap();page.locator('#fibreQuality').select_option('draft');page.locator('#fibreCardCore').uncheck();ready()
 page.locator('[data-page=colour]').tap();page.locator('[data-group=Crown]').tap();ready();original=save();old=screen()
 field('fibreLayerBase','#ff0808');field('fibreLayerHighlight','#ff0808');field('fibreLayerRoughness','0.2');ready();actual=screen()
 changed=sum(1 for px in ImageChops.difference(old,actual).getdata() if max(px)>3);assert changed>100,(changed,errors)
 page.locator('[data-group=Back]').tap();ready();assert page.locator('#fibreLayerBase').input_value()==original['appearance']['base']
 field('fibreLayerBase','#0808ff');field('fibreLayerHighlight','#0808ff');field('fibreLayerRoughness','0.9');ready()
 styled=save();assert styled['appearance']==original['appearance'] and styled['guides']==original['guides']
 assert styled['fibreMaterials']=={'Crown':{'base':'#ff0808','highlight':'#ff0808','roughness':.2},'Back':{'base':'#0808ff','highlight':'#0808ff','roughness':.9}},styled.get('fibreMaterials')
 tap('resetFibreLayerMaterial');assert save()['fibreMaterials']=={'Crown':styled['fibreMaterials']['Crown']};tap('undo');assert save()==styled;tap('redo');assert 'Back' not in save()['fibreMaterials'];tap('undo');assert save()==styled
 path=pathlib.Path(td)/'style.posehair';path.write_text(json.dumps(styled));page.locator('#projectFile').set_input_files(str(path));ready();assert save()==styled
 tap('export');tap('exportJumpFibres');nom=dl('fibreNOM');glb=dl('fibreGLB');page.locator('#closeExport').tap()
 assert save()==styled
 n=json.loads(nom[72:72+struct.unpack_from('<Q',nom,32)[0]])['meshes'][0];assert n['roughness']['type']=='u8' and n['roughness']['count']==n['count_vertex']
 glen=struct.unpack_from('<I',glb,12)[0];j=json.loads(glb[20:20+glen]);at=28+glen
 for primitive in j['meshes'][0]['primitives']:
  mat=j['materials'][primitive['material']];name=mat['name'];roughness=styled['fibreMaterials'].get(name,{}).get('roughness',styled['appearance']['roughness']);assert mat['pbrMetallicRoughness']['roughnessFactor']==roughness
  if name not in ('Crown','Back'):continue
  accessor=j['accessors'][primitive['attributes']['COLOR_0']];view=j['bufferViews'][accessor['bufferView']];data=glb[at+view['byteOffset']:at+view['byteOffset']+view['byteLength']];r=sum(data[::4]);blue=sum(data[2::4]);assert r>blue*2 if name=='Crown' else blue>r*2,(name,r,blue)
 if os.environ.get('POSEL_FIBRE_MATERIAL_NOM'):pathlib.Path(os.environ['POSEL_FIBRE_MATERIAL_NOM']).write_bytes(nom)
 assert not errors,errors
 print('PASS actual mobile dense layer-material shading changed',changed,'pixels, independent local/inherited settings, exact reset undo/redo/reopen, actual coloured roughness NOM and GLB')
 b.close()
