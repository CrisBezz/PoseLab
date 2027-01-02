"""Real tablet-size garment, BoxLab map set review/apply/cancel and native map export."""
import io,json,os,pathlib,struct,threading,zipfile
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from PIL import Image
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[2]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
def png(rgb):
 out=io.BytesIO();im=Image.new('RGB',(32,32),rgb)
 if rgb==(178,77,58):
  im.paste((30,110,170),(0,0,16,32))
 im.save(out,format='PNG');return out.getvalue()
maps={'color':png((178,77,58)),'normal':png((128,128,255)),'roughness':png((160,160,160)),'opacity':png((255,255,255))}
names={'color':'Base-colour.png','normal':'Normal-OpenGL.png','roughness':'Roughness.png','opacity':'Opacity.png'}
factors={'roughness':.65,'normal':.7,'metalness':0,'emissive':0,'opacity':.8,'displacement':0,'displacementMid':.5}
manifest={'version':1,'description':'BoxLab baked UV material. RGB colour/emissive are sRGB; other maps are linear. Normal is OpenGL +Y. Height is displacement data, not baked geometry.','factors':factors,'maps':names}
blob=io.BytesIO()
with zipfile.ZipFile(blob,'w',compression=zipfile.ZIP_STORED) as z:
 for k,v in maps.items():z.writestr(names[k],v)
 z.writestr('Material.json',json.dumps(manifest))
fixture=blob.getvalue()
if os.environ.get('BOXLAB_REAL_MAPSET'):
 fixture=pathlib.Path(os.environ['BOXLAB_REAL_MAPSET']).read_bytes()
 with zipfile.ZipFile(io.BytesIO(fixture)) as z:
  manifest=json.loads(z.read('Material.json'));maps={k:z.read(v) for k,v in manifest['maps'].items()};factors=manifest['factors']
def native(raw):
 ja,jl,ba,bl=struct.unpack_from('<4Q',raw,24);j=json.loads(raw[ja:ja+jl]);m=j['meshes'][0]
 fields=[raw[ba+m[k]['offset']:ba+m[k]['offset']+m[k]['length']] for k in ['vertices','faces','uvs','faces_uv']]
 return j,ba,fields
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1180,'height':820},device_scale_factor=1,is_mobile=True,has_touch=True,accept_downloads=True)
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(base+'/ClothLab/')
 page.wait_for_selector('body[data-ready=true]',timeout=90000)
 page.select_option('#garment','tunic');page.tap('#run')
 page.wait_for_function("document.querySelector('#status').textContent.includes('Drape complete')",timeout=150000)
 page.locator('#finish-seams').check()
 def dl(i):
  with page.expect_download(timeout=90000) as out:page.tap('#'+i)
  return out.value.path().read_bytes()
 original=dl('export-nom');_,_,original_fields=native(original)
 page.locator('details:has(> #map-status)').evaluate("(e)=>e.open=true")
 def select_zip(content):
  page.locator('#boxlab-maps-file').set_input_files({'name':'BoxLab-maps.zip','mimeType':'application/zip','buffer':content})
 select_zip(fixture);page.wait_for_selector('#boxlab-maps-review:not([hidden])',timeout=90000)
 info=page.locator('#boxlab-maps-info').inner_text();assert 'Opacity' in info and 'will NOT be imported' in info
 assert 'Normal 70%' in info and 'roughness 65%' in info
 # Review does not mutate actual exported garment.
 assert dl('export-nom')==original
 page.tap('#boxlab-maps-cancel');assert dl('export-nom')==original
 broken=bytearray(fixture);broken[50]^=1;select_zip(bytes(broken))
 page.wait_for_function("document.querySelector('#status').textContent.includes('Damaged')");assert dl('export-nom')==original
 select_zip(fixture);page.wait_for_selector('#boxlab-maps-review:not([hidden])',timeout=90000)
 page.tap('#boxlab-maps-apply');page.wait_for_function("document.querySelector('#status').textContent.includes('BoxLab fabric maps applied')")
 textured=dl('export-nom');j,ba,fields=native(textured);assert fields==original_fields
 material=j['materials'][0]
 assert material['factorNormal']==factors['normal'] and material['factorRoughness']==factors['roughness']
 assert set(material['textures'])=={'color','normal','roughness'}
 for k,slot in material['textures'].items():
  im=j['images'][slot['index']];assert textured[ba+im['offset']:ba+im['offset']+im['length']]==maps[k]
 glb=dl('export-glb');jl,=struct.unpack_from('<I',glb,12);g=json.loads(glb[20:20+jl]);m=g['materials'][0];assert m['normalTexture']['scale']==factors['normal'] and m['pbrMetallicRoughness']['roughnessFactor']==factors['roughness']
 page.tap('#reset-maps');assert dl('export-nom')==original
 select_zip(fixture);page.wait_for_selector('#boxlab-maps-review:not([hidden])',timeout=90000)
 page.select_option('#boxlab-repeat','4');page.select_option('#boxlab-resolution','1024')
 page.locator('#boxlab-rough').evaluate("(e)=>{e.value=42;e.dispatchEvent(new Event('input'))}")
 page.locator('#boxlab-normal').evaluate("(e)=>{e.value=125;e.dispatchEvent(new Event('input'))}")
 page.tap('#boxlab-maps-apply');page.wait_for_function("document.querySelector('#status').textContent.includes('4 × 4 repeat baked')")
 tiled=dl('export-nom');j,ba,fields=native(tiled);assert fields==original_fields
 material=j['materials'][0];assert material['factorNormal']==1.25 and material['factorRoughness']==.42
 im=j['images'][material['textures']['color']['index']];color=Image.open(io.BytesIO(tiled[ba+im['offset']:ba+im['offset']+im['length']])).convert('RGB')
 assert color.size==(1024,1024)
 for k in range(4):
  assert color.getpixel((k*256+64,100))==(30,110,170);assert color.getpixel((k*256+192,100))==(178,77,58)
 glb=dl('export-glb');jl,=struct.unpack_from('<I',glb,12);g=json.loads(glb[20:20+jl]);m=g['materials'][0];assert m['normalTexture']['scale']==1.25 and m['pbrMetallicRoughness']['roughnessFactor']==.42
 for image in g['images']:
  view=g['bufferViews'][image['bufferView']];data=glb[28+jl+view['byteOffset']:28+jl+view['byteOffset']+view['byteLength']]
  assert Image.open(io.BytesIO(data)).size==(1024,1024)
 page.tap('#reset-maps');assert dl('export-nom')==original
 assert not errors,errors
 print('Actual tablet browser tunic + original material archive exact maps, repeated 4x baked pixels, changed strength/roughness, NOM/GLB and reset PASS')
 b.close()
server.shutdown()
