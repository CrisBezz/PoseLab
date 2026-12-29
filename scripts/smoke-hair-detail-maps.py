"""Bake and download maps from the actual mobile HairLab texture page."""
import os, json
from PIL import Image
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_MAPS_URL','http://127.0.0.1:8768/HairLab/?tools=all'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def save():
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())
 before=save()
 page.locator('[data-workspace=guides]').tap()
 page.locator('[data-workspace=cards]').tap()
 page.locator('[data-page=atlas]').tap()
 tap('bakeDetailMaps');page.wait_for_selector('#detailMapResult',state='visible',timeout=60000)
 after=save()
 assert before['guides']==after['guides'] and before['appearance']['imported']!=after['appearance']['imported']
 alphas=[]
 for kind in ['depth','normal','occlusion']:
  page.locator('#detailMapKind').select_option(kind)
  with page.expect_download() as d:tap('downloadDetailMap')
  im=Image.open(d.value.path());assert im.size==(1024,512) and im.mode=='RGBA'
  alphas.append(im.getchannel('A').tobytes())
  assert len(set(im.getchannel('R').getdata()))>10,kind
 assert alphas[0]==alphas[1]==alphas[2]
 tap('undo');assert save()['appearance']==before['appearance'];assert not page.locator('#detailMapResult').is_visible()
 assert not errors,errors
 print('PASS H24 detail texture mobile: exact guide preservation, matching depth / normal / overlap PNG alpha, Undo invalidates transient maps')
 b.close()
