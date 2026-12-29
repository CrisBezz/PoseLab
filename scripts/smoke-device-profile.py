"""Actual current Body viewport and complete private local timing report, online and cold offline."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json
base=os.environ.get('POSEL_PROFILE_URL','http://127.0.0.1:8765/Studio/')
release=json.loads(Path('Studio/offline-manifest.json').read_text())['release']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[]
 def open_(url):
  page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url);page.wait_for_selector('body[data-ready=true]',timeout=90000);return page
 page=open_(base)
 def tap(id):page.locator('#'+id).tap()
 def dl(id):
  with page.expect_download(timeout=90000) as d:tap(id)
  return d.value.path().read_bytes()
 original=dl('save')
 tap('workspace');assert page.locator('#profileSave').is_disabled()
 tap('profileViewport');page.wait_for_selector('#profileOverlay',state='visible');page.wait_for_selector('#profileOverlay',state='hidden',timeout=20000)
 tap('workspace');assert 'FPS' in page.locator('#profileResult').inner_text()
 report=json.loads(dl('profileSave'));assert report['startup']['readyMs']>0 and not report['startup']['prepared'];assert report['release']==release and report['view']['triangles']>10000 and report['view']['fps']>0 and report['view']['frameMs']['p95']>0 and report['view']['cpuSubmitMs']['median']>=0
 assert set(report['view'])=={'context','frames','fps','frameMs','cpuSubmitMs','triangles','drawCalls','pixelWidth','pixelHeight'}
 tap('closeWorkspace');assert dl('save')==original
 page.get_by_role('button',name='Wave',exact=True).tap()
 posed=dl('save');assert posed!=original
 tap('export');page.wait_for_function("!document.querySelector('#nom').disabled");native=dl('nom');tap('closeExport')
 page.locator('#projectFile').set_input_files({'name':'private-name.poselab','mimeType':'application/octet-stream','buffer':posed});page.wait_for_function("document.querySelector('#notice').textContent.toLowerCase().includes('loaded')",timeout=90000)
 assert dl('save')==posed
 # Real worker-backed sample fit, not an injected timer.
 page.locator('[data-stage=shape]').tap();page.get_by_role('button',name='Match physique from photos · beta').tap()
 page.get_by_role('button',name='Try four-view sample').tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Sample:')",timeout=30000)
 page.get_by_role('button',name='Fit physique',exact=True).tap();page.wait_for_function("document.querySelector('.fit-status').textContent.startsWith('Silhouette error')",timeout=120000)
 page.get_by_role('button',name='Close',exact=True).tap();assert dl('save')==posed
 tap('workspace');report=json.loads(dl('profileSave'));names=[x['label'] for x in report['operations']]
 for label in ['Body evaluate','Surface normals','Pose / shape update','Project save preparation','Project open','NOM preparation','Match Physique']:assert any(s.startswith(label+' ·') for s in names),(label,names)
 assert any('Calibrated 4 views' in n for n in names),names
 assert 'private-name' not in json.dumps(report) and 'identity' not in json.dumps(report)
 print('Actual browser viewport',report['view'],'operations',names)
 tap('profileClear');assert page.locator('#profileSave').is_disabled()
 # Cold offline sealed runtime with same benchmark, no network action.
 tap('prepareOffline');page.wait_for_function("rel=>document.querySelector('#offlineStatus').textContent.includes('Prepared '+rel)",arg=release,timeout=180000)
 href=page.locator('#launchOffline').get_attribute('href');ctx.set_offline(True)
 page=open_(href);tap('workspace');tap('profileViewport');page.wait_for_selector('#profileOverlay',state='visible');page.wait_for_selector('#profileOverlay',state='hidden',timeout=20000);tap('workspace')
 off=json.loads(dl('profileSave'));assert off['view']['triangles']>10000 and off['release']==release and off['startup']['prepared'] and off['startup']['readyMs']>0
 tap('closeWorkspace');page.locator('#projectFile').set_input_files({'name':'posed.poselab','mimeType':'application/octet-stream','buffer':posed});page.wait_for_function("document.querySelector('#notice').textContent.toLowerCase().includes('loaded')",timeout=90000)
 tap('export');page.wait_for_function("!document.querySelector('#nom').disabled");assert dl('nom')==native;tap('closeExport')
 page.set_viewport_size({'width':834,'height':1194});tap('workspace');assert page.locator('#profileViewport').is_visible()
 assert not errors,errors
 print('PASS current release live viewport, real pose/save/open/fit/native timings, private report, exact project/export, cold sealed offline and portrait')
 b.close()
