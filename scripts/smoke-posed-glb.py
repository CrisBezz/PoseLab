from playwright.sync_api import sync_playwright
from pathlib import Path
from browser_save import save_text
import os,struct,json,tempfile
def native(data):
 j,l,bo,bl=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0]
 def arr(k,fmt):
  a=m[k];return struct.unpack_from('<'+fmt*(a['length']//4),data,bo+a['offset'])
 return m,arr
def glb(data):
 magic,version,size,l,kind=struct.unpack_from('<5I',data)
 assert (magic,version,size,kind)==(0x46546c67,2,len(data),0x4e4f534a)
 j=json.loads(data[20:20+l]);binAt=28+l
 def arr(i):
  a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];c={5123:'H',5125:'I',5126:'f'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
  return struct.unpack_from('<'+c*(a['count']*n),data,binAt+v.get('byteOffset',0))
 return j,arr
def match(g,n):
 j,ga=glb(g);m,na=native(n)
 src,faces,uv,uf=na('vertices','f'),na('faces','i'),na('uvs','f'),na('faces_uv','i')
 # Single canonical or sample group (actual group order checked separately).
 assert len(j['meshes'][0]['primitives'])==1
 pr=j['meshes'][0]['primitives'][0];v=ga(pr['attributes']['POSITION']);t=ga(pr['attributes']['TEXCOORD_0']);ind=ga(pr['indices']);at=0
 for f in range(m['count_face']):
  for c in ([0,1,2,0,2,3] if faces[f*4+3]>=0 else [0,1,2]):
   p=faces[f*4+c];u=uf[f*4+c];q=ind[at];at+=1
   assert v[q*3:q*3+3]==src[p*3:p*3+3]
   assert t[q*2:q*2+2]==uv[u*2:u*2+2]
 assert at==len(ind)
 return len(v)//3
with tempfile.TemporaryDirectory() as d, sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(id):page.locator('#'+id).click()
 def btn(n):page.get_by_role('button',name=n,exact=True).click()
 def export_pair(atlas=False):
  click('export')
  if atlas:page.locator('#uvMode').select_option('atlas')
  with page.expect_download() as a:click('glb')
  g=Path(a.value.path()).read_bytes()
  assert 'triangles' in page.locator('#glbStatus').text_content()
  with page.expect_download() as a:click('nom')
  n=Path(a.value.path()).read_bytes();click('closeExport');return g,n
 btn('Stride');before=save_text(page,real=True)
 for atlas in (False,True):
  g,n=export_pair(atlas);assert match(g,n)==38984
 assert save_text(page)==before
 page.locator('[data-tab=own]').click();click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')")
 click('ownWrists');click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 page.locator('[data-tab=pose]').click();btn('Wave');before=save_text(page)
 g,n=export_pair();count=match(g,n);assert count>=13380
 assert save_text(page)==before
 # Real GLB Files round trip: UV seam splits are represented as distinct
 # vertices; geometry and UVs match the baked exported shape.
 f=Path(d)/'own.glb';f.write_bytes(g);page.locator('[data-tab=own]').click();page.locator('#ownFile').set_input_files(str(f));page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Mesh imported.')")
 imported=json.loads(save_text(page));assert imported['binding'] is None and len(__import__('base64').b64decode(imported['mesh']['positions']))//12==count
 assert not errors,errors
 print('P10.1 browser PASS: GLB original and packed GNM + posed bound Own, exact triangle corner position/UV against NOM, actual reimport, no pose mutation.')
 b.close()
