"""H47 actual tablet viewport: Pencil set selection, lock isolation, restricted shaping, full native export."""
import os,json,math,gzip,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
 page.goto(os.environ.get('POSEL_HAIR_LOCK_URL','http://127.0.0.1:8765/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def mode(m):page.locator('[data-mode='+m+']').tap()
 def field(id,v):
  page.locator('#'+id).fill(str(v));page.locator('#'+id).dispatch_event('change')
 def dl(id):
  with page.expect_download(timeout=60000) as d:tap(id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def pen(points,cancel=False):
  c=page.context.new_cdp_session(page)
  def send(t,x,y):c.send('Input.dispatchMouseEvent',{'type':t,'x':x,'y':y,'button':'none' if t=='mouseMoved' else 'left','buttons':0 if t=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
  send('mousePressed',*points[0])
  for pt in points[1:]:send('mouseMoved',*pt)
  if cancel:page.evaluate('window.dispatchEvent(new Event("blur"))')
  send('mouseReleased',*points[-1]);c.detach()
 def count(n):assert page.locator('#lockCount').inner_text().startswith(str(n)+' marked'),page.locator('#lockCount').inner_text()
 data=struct.unpack_from('<'+str(17821*3)+'f',gzip.decompress(Path('HairLab/gnm-head.bin.gz').read_bytes()))
 mins=[min(data[i::3]) for i in range(3)];maxs=[max(data[i::3]) for i in range(3)];ctr=[(a+b)/2 for a,b in zip(mins,maxs)]
 def project(pt):
  bb=page.locator('#canvas canvas').bounding_box();span=max(maxs[1]-mins[1],(maxs[0]-mins[0])/max(.7,bb['width']/bb['height']))*1.3
  return (bb['x']+bb['width']/2+(pt[0]-ctr[0])*bb['height']/span,bb['y']+bb['height']/2-(pt[1]-ctr[1])*bb['height']/span)
 def length(g):return sum(math.dist(a,b) for a,b in zip(g['points'],g['points'][1:]))
 def native():
  tap('export');n=dl('nomTextured');tap('closeExport');return n
 tap('front');field('newGuideLength',5)
 # Actual three independent scalp hits in two visible layers.
 pen([(420,260)]);pen([(495,260)]);page.locator('[data-group=Sides]').tap();pen([(550,260)])
 base=save();assert len(base['guides'])==3,base['guides']
 tips=[project(g['points'][-1]) for g in base['guides']]
 original_native=native()
 tap('lockBegin');count(1) # seed existing primary guide
 tap('lockClear');count(0)
 pen([tips[0],tips[1]]);count(2)
 assert save()==base
 tap('lockRemove');pen([tips[1]]);count(1)
 tap('lockAdd');pen([tips[1]],cancel=True);count(1)
 pen([tips[2]]);count(2)
 # Exactly chosen guides are isolated; original project + full native bytes remain identical.
 x,y=tips[1]
 clip={'x':x-15,'y':y-15,'width':30,'height':30}
 visible_pixels=page.screenshot(clip=clip)
 tap('lockIsolate');assert 'isolated' in page.locator('#lockCount').inner_text()
 page.wait_for_timeout(160)
 assert page.screenshot(clip=clip)!=visible_pixels, 'unselected guide remained visible'
 assert save()==base and native()==original_native
 mode('edit')
 field('selectedGuideLength',10)
 scaled=save();aa=scaled['guides'];bb=base['guides']
 assert aa[1]==bb[1], 'unselected guide changed'
 assert all(aa[i]['points'][0]==bb[i]['points'][0] and abs(length(aa[i])/length(bb[i])-2)<1e-7 for i in [0,2])
 tap('undo');assert save()==base
 # Direct soft-node dragging uses the frozen marked set, including the other layer.
 pen([tips[0]])
 field('softGuide',100);page.locator('#softGuideScope').select_option('all');field('softGuideRadius',40)
 pen([tips[0],(tips[0][0]+25,tips[0][1]+8)])
 soft=save();assert soft['guides'][1]==bb[1] and all(soft['guides'][i]!=bb[i] for i in [0,2])
 assert all(a['points'][0]==z['points'][0] for a,z in zip(soft['guides'],bb))
 tap('undo');assert save()==base;field('softGuide',0)
 # Guide-only isolation is a display choice. Soft and brush operations retain set.
 # Show all to make the unrelated guide visible during a large-radius comb.
 tap('lockIsolate');mode('comb');field('radius',160);field('strength',1)
 mid=project(bb[0]['points'][1]);pen([mid,(mid[0]+27,mid[1]+12)])
 comb=save();assert comb['guides'][1]==bb[1] and comb['guides'][0]!=bb[0]
 assert all(a['points'][0]==z['points'][0] for a,z in zip(comb['guides'],bb))
 mode('smooth');mid=project(comb['guides'][0]['points'][1]);pen([mid,(mid[0]+15,mid[1]+3)])
 smoothed=save();assert smoothed['guides'][1]==bb[1] and smoothed['guides'][0]!=comb['guides'][0]
 tap('undo');assert save()==comb;tap('undo');assert save()==base
 mode('length');field('guideLength',-.5);mid=project(bb[0]['points'][1]);pen([mid])
 trimmed=save()
 assert trimmed['guides'][1]==bb[1] and length(trimmed['guides'][0])<length(bb[0])
 tap('undo');assert save()==base
 mode('select');page.locator('[data-group=Crown]').tap();tap('lockLayer');count(3)
 page.locator('[data-eye=Sides]').tap();count(2);page.locator('[data-eye=Sides]').tap();count(2)
 tap('lockDone');assert page.locator('#lockDock').is_hidden()
 # Selection state must not reopen from project or change visibility.
 assert save()==base
 assert not errors,errors
 print('PASS H47 mobile; Pencil paint add/remove/cancel, isolation full project+NOM parity, group-crossing length, brush scope, hide prunes, Done and exact Undo.')
 b.close()
