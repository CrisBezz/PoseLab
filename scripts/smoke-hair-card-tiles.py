"""Actual mobile workflow: visible atlas bands, scope, exact geometry/history and GLB UVs."""
import json,os,struct
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_TILES_URL','http://127.0.0.1:8765/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(q):page.locator(q).tap()
 def dl(id):
  with page.expect_download() as d:tap('#'+id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 tap('[data-page=library]');tap('[data-style=bob]');tap('[data-workspace=cards]');tap('#cardTileGallery summary')
 assert page.locator('#cardTileThumbs button').count()==4
 assert page.locator('#cardTileThumbs canvas').first.evaluate("(c)=>[...c.getContext('2d').getImageData(0,0,c.width,c.height).data].some((v,i)=>i%4===3&&v>0)")
 tap('[data-group=Crown]');before=save()
 page.locator('#cardTileScope').select_option('layer');tap('#cardTileThumbs [data-tile="3"]');after=save()
 assert any(g['group']=='Crown' for g in after['guides'])
 for a,z in zip(before['guides'],after['guides']):
  assert {k:v for k,v in a.items() if k!='tile'}=={k:v for k,v in z.items() if k!='tile'}
  if a['group']=='Crown':assert z['tile']==3
  else:assert a==z
 tap('#undo');assert save()==before
 tap('#redo');assert save()==after
 tap('[data-eye=Back]');before=save()
 page.locator('#cardTileScope').select_option('all');tap('#cardTileThumbs [data-tile="2"]');tiled=save()
 assert all((g.get('tile')==2 if g['group']!='Back' else g==before['guides'][i]) for i,g in enumerate(tiled['guides']))
 tap('#cardTilePreview');tiled=save();tap('#export');raw=dl('glb')
 n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);bin=raw[28+n:]
 for prim in j['meshes'][0]['primitives']:
  a=j['accessors'][prim['attributes']['TEXCOORD_0']];v=j['bufferViews'][a['bufferView']]
  uv=struct.unpack_from('<'+'f'*(a['count']*2),bin,v.get('byteOffset',0)+a.get('byteOffset',0))
  assert min(uv[::2])>.5 and max(uv[::2])<.75
 tap('#closeExport');tap('#cardTileAuto');auto=save()
 assert all(('tile' not in g if g['group']!='Back' else g==before['guides'][i]) for i,g in enumerate(auto['guides']))
 tap('#undo');assert save()==tiled
 assert not errors,errors
 print('PASS visual atlas bands: real alpha thumbnails, layer/all, hidden guide preserved, exact source geometry/undo, actual GLB UVs in tile 3')
 b.close()
