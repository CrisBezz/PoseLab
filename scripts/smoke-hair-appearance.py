"""Actual viewport/material, atlas PNG import/export, v1 migration, glTF embedded image and UV proof."""
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
import json,pathlib,os,struct,io,base64,math
from array import array
out=pathlib.Path('/tmp/hair-appearance-smoke');out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_URL','http://127.0.0.1:8765/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def save(name):
  with page.expect_download() as d:page.locator('#save').click()
  f=out/(name+'.posehair');d.value.save_as(f);return json.loads(f.read_text())
 def download(key,name):
  with page.expect_download() as d:page.locator('#'+key).click()
  path=out/name;d.value.save_as(path);return path.read_bytes()
 def png(b):return Image.open(io.BytesIO(b)).convert('RGBA')
 def glb(b):
  assert b[:4]==b'glTF' and struct.unpack_from('<I',b,8)[0]==len(b)
  n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),b[28+n:]
 start=save('start');assert start['version']==2 and start['appearance']['preview'] and len(start['guides'])==85
 page.wait_for_timeout(250);first=page.locator('#canvas canvas').screenshot()
 page.locator('#texturePreview').click();page.wait_for_timeout(200);solid=page.locator('#canvas canvas').screenshot()
 assert ImageChops.difference(png(first).convert('RGB'),png(solid).convert('RGB')).getbbox() is not None
 page.locator('#texturePreview').click()
 page.locator('[data-style=bob]').click();page.locator('#appearanceTools summary').click()
 page.locator('#hairColour').select_option('Copper');page.locator('#density').fill('0.76');page.locator('#density').dispatch_event('change')
 page.locator('#cutoff').fill('0.47');page.locator('#cutoff').dispatch_event('change');page.locator('#roughness').fill('0.55');page.locator('#roughness').dispatch_event('change')
 changed=save('copper');assert changed['appearance']['base']=='#74321d' and changed['appearance']['density']==.76 and changed['appearance']['cutoff']==.47 and changed['appearance']['roughness']==.55
 page.locator('#undo').click();assert save('undo')['appearance']['roughness']!=.55;page.locator('#redo').click();assert save('redo')==changed
 page.locator('#reseed').click();assert save('variation')['appearance']['seed']!=changed['appearance']['seed']
 page.locator('#undo').click();assert save('same-seed')==changed
 page.locator('#export').click()
 atlas=download('atlasPNG','atlas.png');opacity=download('maskPNG','opacity.png');image=png(atlas);mask=png(opacity);assert image.size==(1024,512) and mask.size==image.size
 assert image.getchannel('A').getextrema()==(0,255);assert mask.getchannel('R').tobytes()==image.getchannel('A').tobytes() and mask.getchannel('A').getextrema()==(255,255)
 textured=download('glb','bob-textured.glb');j,bin=glb(textured);iv=j['bufferViews'][j['images'][0]['bufferView']]
 assert bin[iv['byteOffset']:iv['byteOffset']+iv['byteLength']]==atlas
 for m in j['materials']:assert m['alphaMode']=='MASK' and m['alphaCutoff']==.47 and m['doubleSided'] and m['pbrMetallicRoughness']['roughnessFactor']==.55 and m['pbrMetallicRoughness']['baseColorTexture']['index']==0
 # Every primitive has a readable TEXCOORD_0, glTF root is V=near zero.
 for prim in j['meshes'][0]['primitives']:
  a=j['accessors'][prim['attributes']['TEXCOORD_0']];v=j['bufferViews'][a['bufferView']];values=struct.unpack_from('<'+'f'*(a['count']*2),bin,v.get('byteOffset',0)+a.get('byteOffset',0));assert min(values[1::2])<.02 and max(values[1::2])>.98
  assert all(0<x<1 for x in values[::2])
 page.locator('#closeExport').click()
 # Reopen H2 v1 exactly, retaining the opaque editing appearance until explicitly enabled.
 v1={k:v for k,v in changed.items() if k!='appearance'};v1['version']=1
 (out/'legacy.posehair').write_text(json.dumps(v1));page.locator('#projectFile').set_input_files(str(out/'legacy.posehair'));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')")
 legacy=save('legacy-restored');assert legacy['guides']==v1['guides'] and not legacy['appearance']['preview']
 page.locator('#texturePreview').click();page.locator('#clear').click();page.locator('[data-mode=draw]').click()
 # Draw one card, select explicit atlas tile, and confirm original 3-D geometry unchanged.
 c=page.context.new_cdp_session(page)
 pts=[(415,176),(424,178),(435,186),(447,197),(458,214),(470,228),(490,240),(509,232)]
 for i,(x,y) in enumerate(pts):c.send('Input.dispatchMouseEvent',{'type':'mousePressed' if not i else 'mouseMoved','x':x,'y':y,'button':'left','buttons':1,'clickCount':1,'pointerType':'pen'})
 c.send('Input.dispatchMouseEvent',{'type':'mouseReleased','x':pts[-1][0],'y':pts[-1][1],'button':'left','buttons':0,'clickCount':1,'pointerType':'pen'});c.detach()
 drawn=save('drawn');assert len(drawn['guides'])==1
 page.locator('#cardTile').select_option('3');tiled=save('tiled');assert tiled['guides'][0]['tile']==3 and tiled['guides'][0]['points']==drawn['guides'][0]['points']
 page.locator('#export').click()
 mapped=download('glb','tile3.glb');tj,tb=glb(mapped);prim=tj['meshes'][0]['primitives'][0];ta=tj['accessors'][prim['attributes']['TEXCOORD_0']];tv=tj['bufferViews'][ta['bufferView']];uv=struct.unpack_from('<'+'f'*(ta['count']*2),tb,tv.get('byteOffset',0));assert min(uv[::2])>.75 and max(uv[::2])<1
 nom=download('nom','atlas-quads.nom');obj=download('obj','atlas-quads.obj');u=[float(s.split()[1]) for s in obj.decode().splitlines() if s.startswith('vt ')];assert min(u)>.75 and max(u)<1
 page.locator('#atlasUVExport').uncheck();raw=download('obj','raw-quads.obj');u=[float(s.split()[1]) for s in raw.decode().splitlines() if s.startswith('vt ')];assert min(u)==0 and max(u)==1
 page.locator('#closeExport').click()
 # Local artist PNG import and exact normalized pixel persistence. Use actual exported atlas.
 if page.locator('#appearanceTools').get_attribute('open') is None:page.locator('#appearanceTools summary').click()
 image.save(out/'import.png')
 page.locator('#atlasFile').set_input_files(str(out/'import.png'));page.wait_for_function("document.querySelector('#appearanceStatus').textContent.includes('Imported PNG atlas')")
 imp=save('imported');assert isinstance(imp['appearance']['imported'],str) and len(base64.b64decode(imp['appearance']['imported']))==1024*512*4
 page.locator('#export').click();imp_png=download('atlasPNG','imported.png');assert png(imp_png).tobytes()==base64.b64decode(imp['appearance']['imported']);page.locator('#closeExport').click()
 page.locator('#undo').click();assert save('undo-import')['appearance']['imported'] is None
 page.locator('#redo').click();assert save('redo-import')==imp
 page.locator('#projectFile').set_input_files(str(out/'imported.posehair'));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')")
 assert save('reopen-import')==imp
 # Invalid opaque file refuses without modifying active project.
 Image.new('RGBA',(1024,512),(255,0,0,255)).save(out/'opaque.png')
 page.locator('#atlasFile').set_input_files(str(out/'opaque.png'));page.wait_for_function("document.querySelector('#hint').textContent.includes('both transparent')")
 assert save('after-refusal')==imp
 page.locator('#useProcedural').click();assert save('procedural-again')['appearance']['imported'] is None
 assert not errors,errors
 print('PASS H3 actual texture vs solid viewport, hair colours, sliders/history, exact RGBA/opacity PNG and embedded GLB, per-card UV tile, legacy migration, custom PNG save/reopen and rejection')
 b.close()
