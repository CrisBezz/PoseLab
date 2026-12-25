"""Actual dense GLB picker, worker bind and original-topology NOM export near limit."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os,sys,struct,time,numpy as np
fixture=Path(os.environ.get('POSEL_DENSE_FIXTURE','/tmp/poselab-dense.glb'))
assert fixture.exists(),fixture
raw=fixture.read_bytes()
jl=struct.unpack_from('<I',raw,12)[0];meta=json.loads(raw[20:20+jl]);bin_at=28+jl
n=meta['accessors'][0]['count'];tri=meta['accessors'][2]['count']//3
assert n==488412 and tri==963216
source=np.frombuffer(raw,dtype='<f4',count=n*3,offset=bin_at).reshape(-1,3)
indices=np.frombuffer(raw,dtype='<u4',count=tri*3,offset=bin_at+meta['bufferViews'][2]['byteOffset']).reshape(-1,3)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/')
 page.wait_for_selector('body[data-ready=true]',timeout=120000)
 page.locator('[data-tab=own]').click();start=time.monotonic()
 page.locator('#ownFile').set_input_files(str(fixture),timeout=120000)
 page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('488,412')",timeout=120000)
 assert '963,216 faces' in page.locator('#ownCounts').text_content() and 'Dense mesh' in page.locator('#ownWarnings').text_content()
 print('Dense GLB import (cloud Chromium seconds):',round(time.monotonic()-start,2),flush=True)
 page.locator('#ownWrists').click();start=time.monotonic();page.locator('#ownBind').click()
 page.wait_for_selector('#ownBound',state='visible',timeout=240000)
 print('Dense weight bind (cloud Chromium seconds):',round(time.monotonic()-start,2),page.locator('#ownBoundQuality').text_content(),flush=True)
 page.locator('[data-tab=pose]').click();page.get_by_role('button',name='Wave',exact=True).click();page.screenshot(path='/tmp/poselab-dense-wave.png',timeout=120000)
 page.locator('#export').click(timeout=120000);page.locator('#nomLayer').check(timeout=120000)
 with page.expect_download(timeout=120000) as d:page.locator('#nom').click(timeout=120000)
 data=Path(d.value.path()).read_bytes();j,l,bo,bl=struct.unpack_from('<4Q',data,24);m=json.loads(data[j:j+l])['meshes'][0]
 assert (m['count_vertex'],m['count_face'],m['count_uv'])==(n,tri,n)
 def arr(e,dtype):return np.frombuffer(data,dtype=dtype,count=e['length']//np.dtype(dtype).itemsize,offset=bo+e['offset'])
 faces=arr(m['faces'],'<i4').reshape(-1,4);assert np.array_equal(faces[:,:3],indices) and np.all(faces[:,3]==-1)
 posed=arr(m['vertices'],'<f4').reshape(-1,3);delta=arr(m['layers'][0]['offsets'],'<f4').reshape(-1,3)
 assert np.max(np.abs(posed-source))>.2 and np.max(np.abs(posed-delta-source))<3e-6
 assert not errors,errors
 print('P6.1 dense browser PASS:',n,'vertices',tri,'triangles, native layer with unchanged topology/UV and recovered source',flush=True)
 b.close()
