"""Actual export dialog rig and baked files checked by independent glTF LBS."""
import json,os,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
import numpy as np
from browser_save import save_text

def read(data):
 magic,v,size,l,kind=struct.unpack_from('<5I',data);assert (magic,v,size)==(0x46546c67,2,len(data))
 j=json.loads(data[20:20+l]);start=28+l
 def arr(i):
  a=j['accessors'][i];view=j['bufferViews'][a['bufferView']];count={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
  dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]
  return np.frombuffer(data,dtype=dtype,count=a['count']*count,offset=start+view['byteOffset']).reshape(a['count'],count)
 return j,arr
def evaluate(data):
 j,a=read(data);skin=j['skins'][0];world={}
 def walk(i,parent):
  n=j['nodes'][i];x,y,z,w=n.get('rotation',[0,0,0,1]);r=np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]])
  mat=np.eye(4);mat[:3,:3]=r;mat[:3,3]=n.get('translation',[0,0,0]);world[i]=parent@mat
  for k in n.get('children',[]):walk(k,world[i])
 for r in j['scenes'][0]['nodes']:walk(r,np.eye(4))
 ib=a(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);matrices=np.stack([world[i]@ib[k] for k,i in enumerate(skin['joints'])]);assert len(matrices)==88
 result=[]
 for pr in j['meshes'][0]['primitives']:
  t=pr['attributes'];p=a(t['POSITION']);h=np.concatenate([p,np.ones((len(p),1))],axis=1);out=np.zeros_like(h);sums=np.zeros(len(p))
  for q in range(2):
   key='JOINTS_'+str(q)
   if key not in t:continue
   ids=a(t[key]);w=a(t['WEIGHTS_'+str(q)])
   for k in range(4):out+=(matrices[ids[:,k]]@h[:,:,None])[:,:,0]*w[:,k,None];sums+=w[:,k]
  assert np.abs(sums-1).max()<1e-5
  result.append((out[:,:3],p,a(pr['indices'])))
 return result
def compare(rig,baked):
 j,a=read(baked);r=evaluate(rig)
 for (positions,rest,indices),pr in zip(r,j['meshes'][0]['primitives']):
  assert np.array_equal(indices,a(pr['indices']))
  assert np.max(np.abs(positions-a(pr['attributes']['POSITION'])))<2e-6
 return r
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 def click(i):page.locator('#'+i).click()
 def btn(n):page.get_by_role('button',name=n,exact=True).click()
 def download(i):
  with page.expect_download() as d:click(i)
  return Path(d.value.path()).read_bytes()
 btn('Wave');start=save_text(page)
 click('export');rig=download('rigGLB');baked=download('glb');r=compare(rig,baked)
 assert any(np.max(np.abs(a-b))>.01 for a,b,_ in r)
 page.locator('#rigBindPose').check();bind=download('rigGLB');assert all(np.max(np.abs(a-b))<2e-6 for a,b,_ in evaluate(bind))
 page.locator('#rigBindPose').uncheck();page.locator('#rigFourWeights').check();four=download('rigGLB');j,_=read(four);assert all('JOINTS_1' not in pr['attributes'] for pr in j['meshes'][0]['primitives']);assert 'approximation' in page.locator('#glbStatus').inner_text();evaluate(four)
 click('closeExport');assert save_text(page)==start
 page.locator('[data-tab=own]').click();click('ownExample');page.wait_for_function("document.querySelector('#ownCounts').textContent.includes('13,380')")
 click('export');assert page.locator('#rigGLB').is_disabled();click('closeExport')
 click('ownWrists');click('ownBind');page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 page.locator('[data-tab=pose]').click();btn('Wave');start=save_text(page)
 click('export');rig=download('rigGLB');j,_=read(rig);assert len(j['skins'][0]['joints'])==88
 page.locator('#rigBindPose').check();bind=download('rigGLB');assert all(np.max(np.abs(a-b))<2e-6 for a,b,_ in evaluate(bind))
 click('closeExport');assert save_text(page)==start
 assert any(np.max(np.abs(a-b))>.01 for a,b,_ in evaluate(rig))
 assert not errors,errors
 print('P10.2 browser PASS: actual current/bind and 4-weight rig export, all 88 joints, independent glTF LBS versus baked GNM, Own bind exact and posed, no state mutation, unbound refusal.')
 b.close()
