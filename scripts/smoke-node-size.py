"""Actual body viewport marker projection retains CSS-pixel size across zoom/orbit/resize."""
from playwright.sync_api import sync_playwright
import os, json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=2,has_touch=True,is_mobile=True,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 # Expose read-only projection measurements only in this test's served script.
 # Camera positions are adjusted to isolate a hand close-up, not app state.
 def instrument(route):
  res=route.fetch()
  route.fulfill(response=res,body=res.text()+"""
window.__nodeProbe={
 focus:(name,distance,angle=0)=>{const j=solver.jointMap[name],c=dots[j].position;orbit.target.copy(c);camera.position.copy(c).add(new T.Vector3(Math.sin(angle)*distance,0,Math.cos(angle)*distance));orbit.update();dirty=true},
 measure:()=>{const rect=renderer.domElement.getBoundingClientRect();camera.updateMatrixWorld();
 return dots.filter(d=>d.visible).map(d=>{const x=d.position.clone().project(camera),a=new T.Vector3(-1,0,0).applyMatrix4(d.matrixWorld).project(camera),b=new T.Vector3(1,0,0).applyMatrix4(d.matrixWorld).project(camera);return {name:solver.jointNames[d.userData.joint],x:rect.left+(x.x+1)*rect.width/2,y:rect.top+(1-x.y)*rect.height/2,z:x.z,diam:Math.hypot((a.x-b.x)*rect.width/2,(a.y-b.y)*rect.height/2)}})}
};
""")
 page.route("**/Studio/studio.js?*",instrument)
 page.goto('http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
 joint='left_hand_thumb_2'
 def measure(d,angle=0):
  page.evaluate("([j,d,a])=>window.__nodeProbe.focus(j,d,a)",[joint,d,angle]);page.wait_for_timeout(400)
  m={x['name']:x for x in page.evaluate('window.__nodeProbe.measure()')};return m
 # Existing mesh, full hand nodes. The final case frames the hand about 15x closer.
 page.locator('#front').click()
 for dist,ang in [(3.5,0),(.6,.35),(.23,0)]:
  m=measure(dist,ang);assert abs(m[joint]['diam']-8)<.10,m[joint];assert abs(m['left_hand']['diam']-10)<.10,m['left_hand']
  print('Zoom depth',dist,'finger diameter',m[joint]['diam'],'body diameter',m['left_hand']['diam'],flush=True)
 m=measure(.23);n=m[joint]
 # Probe real pointer hit testing at the selected centre rather than setting UI state.
 page.touchscreen.tap(n['x'],n['y']);page.wait_for_timeout(250)
 assert 'left hand thumb 2' in page.locator('#selection').inner_text(), page.locator('#selection').inner_text()
 m=measure(.23);assert abs(m[joint]['diam']-12)<.1,m[joint]
 page.screenshot(path='/tmp/poselab-node-size-hand.png')
 page.set_viewport_size({'width':834,'height':1194});m=measure(.23,.25);assert abs(m[joint]['diam']-12)<.1
 page.locator('#handPoints').click();m=measure(.23);assert joint not in m
 # Bound own characters use the same renderer and picking ownership.
 page.locator('[data-tab=own]').click();page.locator('#ownIndexedExample').click();page.wait_for_selector('#ownIndexedFit',state='visible',timeout=60000)
 page.locator('#ownIndexedFit').click();page.wait_for_function("document.querySelector('#ownStatus').textContent.includes('Indexed skeleton fitted')",timeout=60000)
 page.locator('#ownIndexedBind').click();page.wait_for_selector('#ownBound',state='visible',timeout=60000)
 page.locator('#handPoints').click()
 for d in [3.5,.23]:
  m=measure(d);assert abs(m[joint]['diam']-8)<.1,m[joint]
 assert not errors,errors
 print('Fixed CSS-pixel marker diameters, real touch selection, portrait, mitten and bound indexed Own PASS')
 b.close()
