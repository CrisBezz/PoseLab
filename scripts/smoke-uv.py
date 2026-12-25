"""P5.1 UI: actual packed/source native exports and downloadable UV guide."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os,sys,struct,gzip,base64
t=json.loads(gzip.decompress(Path('Studio/assets/topology.json.gz').read_bytes()))
source_uv=struct.unpack('<'+'f'*(len(base64.b64decode(t['uvs']))//4),base64.b64decode(t['uvs']))
source_faces=base64.b64decode(t['uvFaces'])
geom_faces=struct.pack('<'+'i'*148000,*struct.unpack('<'+'H'*148000,base64.b64decode(t['quads'])))
def native(data):
 j,l,bo,bl=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0]
 return m,lambda e:data[bo+e['offset']:bo+e['offset']+e['length']]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
 page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def dl(id):
  with page.expect_download() as d:page.locator('#'+id).click()
  return Path(d.value.path()).read_bytes()
 before=dl('save');page.locator('#export').click()
 assert page.locator('#uvMode').input_value()=='original' and 'Original GNM UVs' in page.locator('#uvStatus').text_content()
 default_source=dl('nom');page.locator('#uvMode').select_option('atlas');assert '52 original' in page.locator('#uvStatus').text_content()
 packed=dl('nom');m,a=native(packed);assert m['count_vertex']==37105 and m['count_face']==37000 and m['count_uv']==38984
 assert a(m['faces'])==geom_faces
 uv=struct.unpack('<'+'f'*(m['count_uv']*2),a(m['uvs']));assert all(0<=i<=1 for i in uv)
 obj=dl('obj').decode();assert sum(x.startswith('vt ') for x in obj.splitlines())==38984
 page.locator('#uvInspect summary').click();page.wait_for_selector('#uvCanvas',state='visible');page.screenshot(path='/tmp/poselab-p51-atlas.png')
 atlas_png=dl('uvGuide');assert atlas_png[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>II',atlas_png,16)==(2048,2048)
 atlas_preview=page.locator('#uvCanvas').evaluate('c=>c.toDataURL()')
 page.locator('#uvMode').select_option('original');assert 'Original GNM UVs' in page.locator('#uvStatus').text_content()
 assert page.locator('#uvCanvas').evaluate('c=>c.toDataURL()')!=atlas_preview
 old=dl('nom');assert old==default_source;o,c=native(old);assert o['count_uv']==38655 and c(o['faces_uv'])==source_faces
 assert c(o['vertices'])==a(m['vertices']) and c(o['faces'])==a(m['faces'])
 src=struct.unpack('<'+'f'*(o['count_uv']*2),c(o['uvs']))
 for i,(v,w) in enumerate(zip(src,source_uv)):assert abs(v-(1-w if i%2 else w))<6e-8
 assert sum(x.startswith('vt ') for x in dl('obj').decode().splitlines())==38655
 page.locator('#uvMode').select_option('atlas');assert dl('nom')==packed
 page.locator('#closeExport').click();assert dl('save')==before
 page.get_by_role('button',name='Wave',exact=True).click();page.locator('#export').click();assert page.locator('#uvMode').input_value()=='original';page.locator('#uvMode').select_option('atlas')
 posed,pa=native(dl('nom'));assert pa(posed['vertices'])!=a(m['vertices'])
 assert pa(posed['uvs'])==a(m['uvs']) and pa(posed['faces_uv'])==a(m['faces_uv'])
 page.locator('#closeExport').click();page.set_viewport_size({'width':834,'height':1194})
 page.locator('#export').click();page.locator('#uvInspect summary').click();assert page.locator('#uvCanvas').is_visible();page.locator('#closeExport').click()
 assert not errors,errors
 print('P5.1 browser PASS: original default and optional atlas NOM & OBJ, 2048 PNG, original UV option, pose-stable UV bytes and project, portrait controls.')
 b.close()
