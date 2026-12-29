"""Bake and download maps from the actual mobile HairLab texture page."""
import os, json, io, zipfile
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
 alphas=[]; singles={}
 for kind in ['depth','normal','occlusion']:
  page.locator('#detailMapKind').select_option(kind)
  with page.expect_download() as d:tap('downloadDetailMap')
  singles[kind]=d.value.path().read_bytes()
  im=Image.open(io.BytesIO(singles[kind]));assert im.size==(1024,512) and im.mode=='RGBA'
  alphas.append(im.getchannel('A').tobytes())
  assert len(set(im.getchannel('R').getdata()))>10,kind
 assert alphas[0]==alphas[1]==alphas[2]
 # Download a single ZIP from the actual Texture Studio button. Python's
 # independent ZIP and PNG readers validate CRC, names, and exact pixel data.
 with page.expect_download() as d:tap('downloadDetailBundle')
 assert d.value.suggested_filename=='HairLab-texture-maps.zip'
 zip_bytes=d.value.path().read_bytes()
 with zipfile.ZipFile(io.BytesIO(zip_bytes)) as archive:
  kinds=['atlas','opacity','cutout','depth','normal','occlusion']
  assert archive.testzip() is None and set(archive.namelist())=={'HairLab-'+k+'.png' for k in kinds}
  bundled={k:archive.read('HairLab-'+k+'.png') for k in kinds}
 for kind in singles:assert bundled[kind]==singles[kind],kind
 maps={k:Image.open(io.BytesIO(v)) for k,v in bundled.items()}
 assert all(im.mode=='RGBA' and im.size==(1024,512) for im in maps.values())
 alpha=maps['atlas'].getchannel('A').tobytes();assert alpha==alphas[0]
 assert maps['opacity'].getchannel('R').tobytes()==alpha
 assert maps['opacity'].getchannel('G').tobytes()==alpha
 assert maps['opacity'].getchannel('B').tobytes()==alpha
 assert maps['opacity'].getchannel('A').tobytes()==b'\xff'*len(alpha)
 expected_cutout=bytes(255 if a>=255*after['appearance']['cutoff'] else 0 for a in alpha)
 for c in 'RGBA':assert maps['cutout'].getchannel(c).tobytes()==expected_cutout
 # Existing individual export bytes remain authoritative.
 tap('export')
 for kind,id in [('atlas','atlasPNG'),('opacity','maskPNG')]:
  with page.expect_download() as d:tap(id)
  assert d.value.path().read_bytes()==bundled[kind],kind
 tap('closeExport')
 assert save()==after
 width=page.locator('#atlasFibreWidth').input_value()
 page.locator('#atlasFibreWidth').evaluate('(el)=>{el.value=Number(el.value)+.2;el.dispatchEvent(new Event("input",{bubbles:true}))}')
 assert not page.locator('#detailMapResult').is_visible() and page.locator('#downloadDetailBundle').is_disabled()
 page.locator('#atlasFibreWidth').evaluate('(el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}))}',width)
 assert page.locator('#downloadDetailBundle').is_visible()
 tap('undo');assert save()['appearance']==before['appearance'];assert not page.locator('#detailMapResult').is_visible() and page.locator('#downloadDetailBundle').is_disabled()
 assert not errors,errors
 print('PASS H30 detail texture mobile: six independently decoded ZIP maps, exact PNG/alpha/native cutoff, original project unchanged, stale ZIP disabled')
 b.close()
