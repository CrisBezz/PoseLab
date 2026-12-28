"""Real VIDEO-mode inference and browser capture gestures.
Public Google fixture photos become short, local videos. Fake camera uses the
body fixture, not the computer's real camera. No sample is published.
"""
from workflow_nav import go_tab
from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os, tempfile, urllib.request, hashlib, subprocess, sys, re
FIXTURES={
 'body':('pose.jpg','c8a830ed683c0276d713dd5aeda28f415f10cd6291972084a40d0d8b934ed62b'),
 'face':('portrait.jpg','a6f11efaa834706db23f275b6115058fa87fc7f14362681e6abe14e82749de3e'),
 'hands':('thumb_up.jpg','5d673c081ab13b8a1812269ff57047066f9c33c07db5f4178089e8cb3fdc0291')
}
def get_fixture(tmp,key):
 filename,sha=FIXTURES[key];p=tmp/filename
 with urllib.request.urlopen('https://storage.googleapis.com/mediapipe-assets/'+filename,timeout=90) as r:p.write_bytes(r.read())
 assert hashlib.sha256(p.read_bytes()).hexdigest()==sha;return p
def video(tmp,key,fmt='webm'):
 p=get_fixture(tmp,key);out=tmp/(key+'.'+fmt)
 vf='scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2:color=gray,setsar=1'
 if key=='face':vf+=",rotate='0.23*min(1,max(0,t-2))':fillcolor=gray"
 args=['ffmpeg','-hide_banner','-loglevel','error','-y','-loop','1','-i',str(p),'-vf',vf,'-t','6','-r','10','-an','-pix_fmt','yuv420p','-threads','2']
 args+=['-c:v','libvpx','-b:v','800k'] if fmt=='webm' else []
 subprocess.run(args+[str(out)],check=True);return out
with tempfile.TemporaryDirectory() as directory:
 tmp=Path(directory);body=video(tmp,'body');face=video(tmp,'face');hand=video(tmp,'hands');cam=video(tmp,'body','y4m')
 with sync_playwright() as p:
  args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+str(cam)]
  b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=args)
  page=b.new_page(viewport={'width':1194,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True,accept_downloads=True,permissions=['camera'])
  errors=[];uploads=[];external=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:uploads.append(r.url) if r.method not in ['GET','HEAD','OPTIONS'] else None);page.on('request',lambda r:external.append(r.url) if r.url.startswith('https://') else None)
  page.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765/Studio/');page.wait_for_selector('body[data-ready=true]',timeout=90000)
  def save():
   with page.expect_download() as d:page.locator('#save').click()
   return json.loads(Path(d.value.path()).read_text())
  def tab():go_tab(page,'capture')
  def choose(*channels):
   for label in ['Body','Face','Hands']:page.locator('#capture'+label).set_checked(label.lower() in channels)
   page.locator('#captureSmooth').fill('0') if page.locator('#captureSmooth').is_visible() else None
  def wait_counts(pattern):
   try:page.wait_for_function('(p)=>new RegExp(p).test(document.querySelector("#captureCounts").textContent)',arg=pattern,timeout=120000)
   except Exception:print('STATUS',page.locator('#captureStatus').inner_text(),'COUNTS',page.locator('#captureCounts').text_content(),'ERRORS',errors);raise
   print(page.locator('#captureCounts').inner_text(),flush=True)
  page.get_by_role('button',name='Shape',exact=True).click();page.get_by_text('Proportion sliders',exact=True).click();page.get_by_label('Shoulder Width').fill('1.3');initial=save()
  tab();choose('body');page.locator('#captureFile').set_input_files(str(body));wait_counts(r'Body [1-9][0-9]* joints')
  assert page.locator('#save').is_disabled();page.locator('#pauseCapture').click();page.locator('#captureTime').fill('2.4');wait_counts(r'Body [1-9][0-9]* joints')
  page.locator('#freezeCapture').click();captured=save();assert captured['identity']==initial['identity'];assert captured['rotations']!=initial['rotations']
  page.locator('#undo').click();assert save()==initial
  page.locator('#redo').click();assert save()==captured
  # Explicit cancel restores the snapshot even after real fake-camera inference.
  page.locator('#startCamera').click();wait_counts(r'Body [1-9][0-9]* joints')
  page.wait_for_function('document.querySelector("#captureVideo").srcObject?.getVideoTracks()[0]?.readyState==="live"')
  page.evaluate('window.testTrack=document.querySelector("#captureVideo").srcObject.getVideoTracks()[0]')
  page.locator('#cancelCapture').click();assert page.evaluate('window.testTrack.readyState==="ended"');assert save()==captured
  # Real camera API with virtual body source. Timer can be armed, cancelled
  # without closing the stream, then armed again. No tap at expiration.
  page.locator('#undo').click();assert save()==initial
  page.locator('#startCamera').click();wait_counts(r'Body [1-9][0-9]* joints')
  page.evaluate('window.timerTrack=document.querySelector("#captureVideo").srcObject.getVideoTracks()[0]')
  page.locator('#captureTimer').select_option('30')
  page.locator('#freezeCapture').click();assert page.locator('#captureCountdown').is_visible()
  assert 'Cancel countdown' in page.locator('#freezeCapture').inner_text()
  page.locator('#freezeCapture').click();assert not page.locator('#captureCountdown').is_visible();assert page.evaluate('window.timerTrack.readyState==="live"')
  page.locator('#captureTimer').select_option('3');page.locator('#freezeCapture').click();page.screenshot(path='/tmp/poselab-countdown.png')
  page.wait_for_function('document.querySelector("#captureStatus").textContent.startsWith("Timed pose captured")',timeout=15000)
  assert page.evaluate('window.timerTrack.readyState==="ended"');assert page.locator('#captureCountdown strong').inner_text()=='Captured!'
  timed=save();assert timed['identity']==initial['identity'] and timed['rotations']!=initial['rotations']
  page.locator('#undo').click();assert save()==initial
  page.locator('#redo').click();assert save()==timed;captured=timed
  # Real hand detector, independently of full-body framing.
  choose('hands');page.locator('#captureFile').set_input_files(str(hand));wait_counts(r'[1-2] hand\(s\)')
  detected=re.search(r'hand\(s\) \((left|right)\)',page.locator('#captureCounts').inner_text());assert detected
  detected=detected.group(1);page.locator('#cancelCapture').click();assert save()==captured
  opposite='right' if detected=='left' else 'left';page.locator('#captureHandSide').select_option(opposite);page.locator('#captureFile').set_input_files(str(hand));wait_counts(r'Body 0 joints · 0 hand\(s\) · no face')
  assert page.locator('#freezeCapture').is_disabled();page.locator('#cancelCapture').click();assert save()==captured
  page.locator('#captureHandSide').select_option(detected);page.locator('#captureFile').set_input_files(str(hand));wait_counts(r'1 hand\(s\) \('+detected+r'\)')
  page.locator('#freezeCapture').click();hands=save();assert hands['identity']==initial['identity']
  other_start=12*3 if detected=='left' else 36*3
  assert hands['rotations'][other_start-3:other_start+60]==captured['rotations'][other_start-3:other_start+60]
  indices=list(range(12,32))+list(range(36,56))
  assert any(abs(hands['rotations'][j*3+k]-captured['rotations'][j*3+k])>.005 for j in indices for k in range(3))
  page.locator('#undo').click();assert save()==captured
  # Real face detector with neutral calibration; rotate the original public
  # portrait within the video, then seek to the changed orientation.
  choose('face');page.locator('#headView').click();page.locator('#captureFile').set_input_files(str(face));wait_counts(r'face ready to calibrate')
  page.locator('#pauseCapture').click();page.locator('#captureTime').fill('0.24');page.wait_for_function('!document.querySelector("#calibrateFace").disabled',timeout=15000)
  page.locator('#calibrateFace').click();wait_counts(r'(face calibrated|head tracked).* [1-2] eyes')
  page.locator('#captureTime').fill('4.5');page.wait_for_function('!document.querySelector("#calibrateFace").disabled',timeout=15000);wait_counts(r'face calibrated|head tracked')
  page.screenshot(path='/tmp/poselab-performance-face.png')
  page.locator('#freezeCapture').click();faced=save();assert faced['identity']==initial['identity'];assert any(abs(x-y)>.01 for x,y in zip(faced['rotations'][15:18],captured['rotations'][15:18]))
  assert faced['expression'][13:]==captured['expression'][13:]
  # A live timer cannot commit an old or uncalibrated face result.
  page.locator('#startCamera').click()
  page.wait_for_function('!document.querySelector("#freezeCapture").disabled && document.querySelector("#captureVideo").srcObject?.active',timeout=120000)
  page.locator('#captureTimer').select_option('3');page.locator('#freezeCapture').click()
  page.wait_for_function('document.querySelector("#captureCountdown strong")?.textContent==="Try again"',timeout=18000)
  assert page.evaluate('document.querySelector("#captureVideo").srcObject.active');assert page.locator('#save').is_disabled()
  page.locator('#cancelCapture').click();assert save()==faced
  # The frozen captured mesh exports through the accepted native owner.
  with page.expect_download() as d:page.locator('#export').click();page.locator('#nom').click()
  assert Path(d.value.path()).stat().st_size>1000000;page.locator('#closeExport').click()
  page.locator('#undo').click();assert save()==captured
  # All three task engines can coexist and produce a real body result.
  choose('body','face','hands');page.locator('#captureHandSide').select_option('both');page.locator('#captureFile').set_input_files(str(body));wait_counts(r'Body [1-9][0-9]* joints')
  page.screenshot(path='/tmp/poselab-performance-combined.png')
  page.get_by_role('button',name='Pose',exact=True).click();assert page.locator('#save').is_enabled()
  tab();page.set_viewport_size({'width':834,'height':1194});assert page.locator('#startCamera').is_visible();assert page.locator('#chooseVideo').is_visible()
  assert not errors,errors;assert not uploads,uploads;assert not external,external
  print('P3.2 browser PASS: actual local body/video, fake-device camera, countdown cancel and auto-freeze/track cleanup, side-filtered hand/video, face/video neutral calibration and rotation, frozen history and NOM export; no upload.')
  b.close()
