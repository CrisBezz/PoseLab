"""Mobile custom UV region projection, exact ZIP/native/GLB and safe refusal."""
import io,json,os,pathlib,struct,zipfile
from PIL import Image
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_CUSTOM_ATLAS_URL','http://127.0.0.1:8745/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(q):page.locator(q).tap()
 def dl(id):
  with page.expect_download(timeout=60000) as d:tap('#'+id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def field(id,v):
  l=page.locator('#'+id);l.fill(str(v));l.dispatch_event('change')
 def card_editor():
  tap('[data-page=shape]')
  if not page.locator('#cardUVScope').is_visible():tap('#cardUVEditor summary')
 def assign(scope,rect):
  page.locator('#cardUVScope').select_option(scope)
  # Expand the draft first so moving an edge cannot violate its old bounds.
  ids=['cardUVLeft','cardUVTop','cardUVRight','cardUVBottom']
  for id,v in zip(ids,[0,0,1024,512]):field(id,v)
  for id,v in zip(ids,rect):field(id,v)
  assert [int(page.locator('#'+id).input_value()) for id in ids]==rect
  tap('#cardUVApply')
 def status(id,text):
  page.wait_for_function("(args)=>document.getElementById(args[0]).textContent.includes(args[1])",arg=[id,text],timeout=60000)
 tap('[data-page=library]');tap('[data-style=bob]');tap('[data-workspace=cards]')
 card_editor();rectA=[32,32,992,250];rectB=[32,250,992,480]
 assign('all',rectA);tap('[data-group=Crown]');assign('layer',rectB)
 mapped=save();assert len(mapped['cardUVRegions'])==len(mapped['guides'])
 for g in mapped['guides']:assert mapped['cardUVRegions'][str(g['id'])]==(rectB if g['group']=='Crown' else rectA)
 tap('[data-page=atlas]');tap('#bakeAtlas');status('groomAtlasStatus','Groom-specific RGBA atlas baked.')
 ordinary=save();assert ordinary['appearance']['imported']!=mapped['appearance']['imported'] and ordinary['guides']==mapped['guides']
 tap('#bakeDetailMaps');page.wait_for_selector('#detailMapResult',state='visible',timeout=60000)
 baked=save();assert baked==ordinary
 zip_bytes=dl('downloadDetailBundle')
 with zipfile.ZipFile(io.BytesIO(zip_bytes)) as archive:
  kinds=['atlas','opacity','cutout','depth','normal','occlusion'];assert archive.testzip() is None and set(archive.namelist())=={'HairLab-'+k+'.png' for k in kinds}
  bundled={k:archive.read('HairLab-'+k+'.png') for k in kinds}
 maps={k:Image.open(io.BytesIO(v)) for k,v in bundled.items()}
 assert all(im.mode=='RGBA' and im.size==(1024,512) for im in maps.values())
 alpha=maps['atlas'].getchannel('A').tobytes()
 for k in ['depth','normal','occlusion']:assert maps[k].getchannel('A').tobytes()==alpha
 counts=[0,0]
 for y in range(512):
  for x in range(1024):
   v=alpha[y*1024+x]
   if not (32<=x<992 and 32<=y<480):assert v==0,(x,y,v)
   elif v>=128:counts[int(y>=250)]+=1
 assert min(counts)>500,counts
 assert maps['opacity'].getchannel('R').tobytes()==alpha
 cutout=bytes(255 if x>=255*baked['appearance']['cutoff'] else 0 for x in alpha)
 for k in 'RGBA':assert maps['cutout'].getchannel(k).tobytes()==cutout
 tap('#export');nom=dl('nomTextured');glb=dl('glb');assert dl('atlasPNG')==bundled['atlas'];tap('#closeExport')
 ja,jl,ba,bl=struct.unpack_from('<4Q',nom,24);n=json.loads(nom[ja:ja+jl]);bin=nom[ba:]
 im=n['images'][n['materials'][0]['textures']['color']['index']];assert bin[im['offset']:im['offset']+im['length']]==bundled['atlas']
 im=n['images'][n['materials'][0]['textures']['opacity']['index']];assert bin[im['offset']:im['offset']+im['length']]==bundled['cutout']
 jl=struct.unpack_from('<I',glb,12)[0];g=json.loads(glb[20:20+jl]);gb=glb[28+jl:];im=g['bufferViews'][g['images'][0]['bufferView']];assert gb[im['byteOffset']:im['byteOffset']+im['byteLength']]==bundled['atlas']
 for prim in g['meshes'][0]['primitives']:
  mat=g['materials'][prim['material']];r=rectB if mat['name']=='Crown' else rectA
  ac=g['accessors'][prim['attributes']['TEXCOORD_0']];view=g['bufferViews'][ac['bufferView']]
  uv=struct.unpack_from('<'+'f'*(ac['count']*2),gb,view.get('byteOffset',0)+ac.get('byteOffset',0))
  for actual,expected in [(min(uv[::2]),(r[0]+.5)/1024),(max(uv[::2]),(r[2]-.5)/1024),(min(uv[1::2]),(r[1]+.5)/512),(max(uv[1::2]),(r[3]-.5)/512)]:assert abs(actual-expected)<1e-6,(mat['name'],actual,expected)
 assert save()==baked
 # Change only Crown's assigned rectangle. Stale ZIP must be unavailable;
 # overlap must reject before replacing the prior successfully baked atlas.
 card_editor();tap('[data-group=Crown]');assign('layer',[40,120,900,400]);conflict=save()
 tap('[data-page=atlas]');assert page.locator('#downloadDetailBundle').is_disabled()
 tap('#bakeDetailMaps');status('hint','Overlapping different UV regions')
 assert save()==conflict and conflict['appearance']==baked['appearance']
 tap('#undo');assert save()==baked
 tap('#bakeDetailMaps');page.wait_for_selector('#detailMapResult',state='visible',timeout=60000)
 assert dl('downloadDetailBundle')==zip_bytes
 if os.environ.get('POSEL_H45_NOM'):
  file=pathlib.Path(os.environ['POSEL_H45_NOM']);file.write_bytes(nom);pathlib.Path(str(file)+'.atlas.png').write_bytes(bundled['atlas']);pathlib.Path(str(file)+'.cutout.png').write_bytes(bundled['cutout'])
 assert not errors,errors
 print('PASS H45 actual mobile two touching custom rectangles, original guide geometry and UV mapping, six exact PNGs/GLB/native NOM, stale-on-UV-edit and atomic overlapping refusal; covered pixels',counts)
 b.close()
