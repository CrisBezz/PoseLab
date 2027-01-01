"""Mobile entry point, real Nomad bytes, and non-destructive export."""
import json,struct,os,pathlib
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_FIBRE_BAKE_URL','http://127.0.0.1:8767/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def dl(id):
  with page.expect_download(timeout=90000) as d:page.locator('#'+id).tap()
  return d.value.path().read_bytes()
 c=page.context.new_cdp_session(page)
 for t,button in [('mousePressed','left'),('mouseReleased','left')]:
  c.send('Input.dispatchMouseEvent',{'type':t,'x':508,'y':233,'button':button,'buttons':1 if t=='mousePressed' else 0,'clickCount':1,'pointerType':'pen'})
 c.detach()
 before=json.loads(dl('save'));assert len(before['guides'])==1
 page.locator('#export').tap();page.locator('#exportJumpFibres').tap()
 page.locator('#liveTubeCap').select_option('128')
 assert '48 / 48' in page.locator('#liveTubeInfo').inner_text()
 raw=dl('liveTubeNOM')
 j=json.loads(raw[72:72+struct.unpack_from('<Q',raw,32)[0]])
 assert len(j['scene'])==1 and len(j['scene'][0]['children'])==len(j['meshes'])==48
 assert j['scene'][0]['group']==0 and 'mesh' not in j['scene'][0]
 assert all(n['name'].startswith(j['scene'][0]['name']+' fibre ') for n in j['scene'][0]['children'])
 assert all(m['mesh_type']=='tube' and len(m['config_tube']['radiuses'])==13 and m['config_tube']['radiuses'][-1]<.12*m['config_tube']['radiuses'][0] for m in j['meshes'])
 assert [n['mesh'] for n in j['scene'][0]['children']]==list(range(48))
 page.locator('#fibreBakeDiameter').fill('0.84');wide=dl('liveTubeNOM')
 w=json.loads(wide[72:72+struct.unpack_from('<Q',wide,32)[0]])
 assert abs(w['meshes'][0]['config_tube']['radiuses'][0]/j['meshes'][0]['config_tube']['radiuses'][0]-2)<.01
 if os.environ.get('LIVE_TUBE_BROWSER_FIXTURE'):pathlib.Path(os.environ['LIVE_TUBE_BROWSER_FIXTURE']).write_bytes(raw)
 page.locator('#closeExport').tap();assert json.loads(dl('save'))==before
 assert not errors,errors
 print('PASS live Tube tap, independent native structures, taper, diameter and unchanged groom')
 b.close()
