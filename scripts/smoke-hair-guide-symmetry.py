"""H35 actual mobile Pencil paired edits, mirrored brush operations, safe Off and history."""
import os,json,math,gzip,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
url=os.environ.get('POSEL_HAIR_SYMMETRY_URL','http://127.0.0.1:8765/HairLab/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url);page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(id):page.locator('#'+id).tap()
 def mode(m):page.locator('[data-mode='+m+']').tap()
 def save():
  with page.expect_download() as d:tap('save')
  return json.loads(d.value.path().read_text())['guides']
 def pen(points,cancel=False):
  c=page.context.new_cdp_session(page)
  def send(t,x,y):c.send('Input.dispatchMouseEvent',{'type':t,'x':x,'y':y,'button':'none' if t=='mouseMoved' else 'left','buttons':0 if t=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
  send('mousePressed',*points[0])
  for pt in points[1:]:send('mouseMoved',*pt)
  if cancel:
   page.evaluate('window.dispatchEvent(new Event("blur"))')
  send('mouseReleased',*points[-1]);c.detach()
 def slider(id,v):page.locator('#'+id).fill(str(v))
 def length(g):return sum(math.dist(a,b) for a,b in zip(g['points'],g['points'][1:]))
 def shift(g,h,i):return [v-w for v,w in zip(h['points'][i],g['points'][i])]
 def assert_delta(before,after,index,eps=1e-6):
  d=shift(before[0],after[0],index);e=shift(before[1],after[1],index)
  assert math.hypot(*d)>.001,(d,e)
  assert math.dist(d,[-e[0],e[1],e[2]])<eps,(d,e)
 data=struct.unpack_from('<'+str(17821*3)+'f',gzip.decompress(Path('HairLab/gnm-head.bin.gz').read_bytes()))
 mins=[min(data[i::3]) for i in range(3)];maxs=[max(data[i::3]) for i in range(3)]
 ctr=[(a+b)/2 for a,b in zip(mins,maxs)]
 def project(pt):
  bb=page.locator('#canvas canvas').bounding_box()
  span=max(maxs[1]-mins[1],(maxs[0]-mins[0])/max(.7,bb['width']/bb['height']))*1.3
  return (bb['x']+bb['width']/2+(pt[0]-ctr[0])*bb['height']/span,bb['y']+bb['height']/2-(pt[1]-ctr[1])*bb['height']/span)
 def roots(before,after):
  assert len(before)==len(after)
  assert all(a['points'][0]==b['points'][0] for a,b in zip(before,after))
 tap('front');slider('newGuideLength',5);tap('mirrorDraw');pen([(550,260)])
 base=save();assert len(base)==2,base
 assert base[0]['points'][0][0]*base[1]['points'][0][0]<0
 mode('edit');target=project(base[0]['points'][-1]);pen([target,(target[0]+28,target[1]+10)])
 moved=save();roots(base,moved);assert_delta(base,moved,2)
 tap('undo');assert save()==base
 tap('redo');assert save()==moved
 tap('undo');assert save()==base
 # Multi-guide falloff includes the pair on both sides but selected guide drives once.
 slider('softGuide',100);page.locator('#softGuideScope').select_option('all');slider('softGuideRadius',40)
 pen([target,(target[0]+27,target[1]-5)])
 both=save();roots(base,both);assert_delta(base,both,2);assert_delta(base,both,1)
 assert abs(math.hypot(*shift(base[0],both[0],1))/math.hypot(*shift(base[0],both[0],2))-.5)<1e-6
 tap('undo');assert save()==base;slider('softGuide',0)
 # Off preserves the opposite guide byte for byte.
 tap('mirrorDraw');pen([target,(target[0]+30,target[1]+8)])
 one=save();assert one[0]!=base[0] and one[1]==base[1]
 tap('undo');assert save()==base;tap('mirrorDraw')
 # Paired root relocation uses actual scalp raycast on both sides and keeps shape length.
 root=project(base[0]['points'][0]);pen([root,(root[0]+10,root[1]+15)])
 replanted=save();assert len(replanted)==2
 assert all(g['points'][0]!=h['points'][0] for g,h in zip(base,replanted))
 assert abs(replanted[0]['points'][0][0]+replanted[1]['points'][0][0]-2*ctr[0])<.012
 assert all(abs(length(g)-length(h))<1e-8 for g,h in zip(base,replanted))
 tap('undo');assert save()==base
 # Cancel a real Pencil stroke after the actual move via the browser blur recovery.
 pen([target,(target[0]+25,target[1]+5)],cancel=True);assert save()==base
 # Selected guide length slider preserves both roots and proportionally lengthens pair.
 slider('selectedGuideLength',10);longer=save();roots(base,longer)
 assert all(abs(length(g)/length(h)-2)<1e-8 for g,h in zip(longer,base))
 tap('undo');assert save()==base
 # Brush stroke creates a bend from mirrored combing then smoothing modifies both.
 mode('comb');slider('radius',32);slider('strength',1)
 mid=project(base[0]['points'][1]);pen([mid,(mid[0]+16,mid[1]+4)])
 combed=save();roots(base,combed);assert_delta(base,combed,1)
 mode('smooth');mid=project(combed[0]['points'][1]);pen([(mid[0]-4,mid[1]),(mid[0]+8,mid[1])])
 smoothed=save();roots(combed,smoothed)
 assert all(x['points']!=y['points'] for x,y in zip(combed,smoothed)),(combed,smoothed)
 tap('undo');assert save()==combed;tap('undo');assert save()==base
 # Trim brush repeats a single relative length factor on both own curves.
 mode('length');slider('guideLength',-.5);mid=project(base[0]['points'][1]);pen([mid])
 trimmed=save();roots(base,trimmed)
 ratios=[length(h)/length(g) for g,h in zip(base,trimmed)]
 assert max(ratios)<.6 and abs(ratios[0]-ratios[1])<1e-8,ratios
 tap('undo');assert save()==base
 # Mirrored merge retains both roots/IDs, no clone; Undo restores both.
 mode('edit');mid=project(base[0]['points'][1]);tip=project(base[0]['points'][2]);pen([tip,mid])
 merged=save();roots(base,merged);assert all(len(g['points'])==2 for g in merged)
 tap('undo');assert save()==base
 assert not errors,errors
 print('PASS H35 actual mobile symmetry: paired direct edit, multi-soft overlap, symmetry Off exact, comb/smooth/trim, paired merge, root relocation, selected cm, cancel/Undo and pinned roots. Trim fractions',ratios)
 b.close()
