"""Combined H35–37 workflow: paired sculpt, card look/UV, modifier and gap repair."""
import os,json,struct,gzip,tempfile,pathlib,math
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('POSEL_HAIR_ARTIST_BUNDLE_URL','http://127.0.0.1:8765/HairLab/'));page.wait_for_selector('#loading',state='hidden',timeout=60000)
 def tap(q):page.locator(q).tap()
 def stage(a,b):tap('button[data-workspace='+a+']');tap('[data-page='+b+']')
 def dl(id):
  with page.expect_download(timeout=60000) as d:tap('#'+id)
  return d.value.path().read_bytes()
 def save():return json.loads(dl('save'))
 def pen(points):
  c=page.context.new_cdp_session(page)
  points=[*points,points[-1]]
  for i,(x,y) in enumerate(points):
   t='mousePressed' if i==0 else 'mouseReleased' if i==len(points)-1 else 'mouseMoved'
   c.send('Input.dispatchMouseEvent',{'type':t,'x':x,'y':y,'button':'none' if t=='mouseMoved' else 'left','buttons':0 if t=='mouseReleased' else 1,'clickCount':1,'pointerType':'pen'})
  c.detach()
 def field(id,v):
  page.locator('#'+id).fill(str(v));page.locator('#'+id).dispatch_event('change')
 data=struct.unpack_from('<'+str(17821*3)+'f',gzip.decompress(pathlib.Path('HairLab/gnm-head.bin.gz').read_bytes()))
 mins=[min(data[i::3]) for i in range(3)];maxs=[max(data[i::3]) for i in range(3)];ctr=[(a+b)/2 for a,b in zip(mins,maxs)]
 def project(pt):
  bb=page.locator('#canvas canvas').bounding_box()
  span=max(maxs[1]-mins[1],(maxs[0]-mins[0])/max(.7,bb['width']/bb['height']))*1.3
  return (bb['x']+bb['width']/2+(pt[0]-ctr[0])*bb['height']/span,bb['y']+bb['height']/2-(pt[1]-ctr[1])*bb['height']/span)
 tap('#front');field('newGuideLength',5);tap('#mirrorDraw');pen([(550,260)])
 base=save();assert len(base['guides'])==2
 tap('[data-mode=edit]');q=project(base['guides'][0]['points'][-1]);pen([q,(q[0]+28,q[1]+10)])
 edited=save()
 for a,z in zip(base['guides'],edited['guides']):assert a['points'][0]==z['points'][0] and a['points']!=z['points'],(base['guides'],edited['guides'])
 stage('cards','shape');tap('[data-group=Crown]')
 tap('#cardLayerMaterial summary');field('cardTint','#ff0808');field('cardRoughness',.2)
 tap('#cardUVEditor summary');page.locator('#cardUVScope').select_option('layer')
 for k,v in [('cardUVLeft',301),('cardUVTop',52),('cardUVRight',423),('cardUVBottom',401)]:field(k,v)
 tap('#cardUVApply');styled=save();assert len(styled['cardUVRegions'])==2
 stage('hair','stack');page.locator('#modifierKind').select_option('length');tap('#modifierAdd')
 modified=save();assert modified['modifierSourceGuides']==edited['guides']
 stage('hair','coverage');tap('[data-region=crown]');field('coverageCount',40);tap('#coverageInspect');tap('#coverageRepair')
 repaired=save();assert len(repaired['guides'])>2,page.locator('#hint').inner_text()
 assert repaired['guides'][:2]==modified['guides'] and repaired['modifierSourceGuides'][:2]==modified['modifierSourceGuides']
 for k in ['cardMaterials','cardUVRegions','modifierStacks']:assert repaired[k]==modified[k],k
 tap('#undo');assert save()==modified;tap('#redo');assert save()==repaired
 tap('#coverageInspect');tap('#export');nom=dl('nomTextured');glb=dl('glb');tap('#closeExport')
 ja,jl=struct.unpack_from('<2Q',nom,24);native=json.loads(nom[ja:ja+jl]);assert len(native['meshes'])==1 and native['materials'][0]['roughness']==.2
 size=struct.unpack_from('<I',glb,12)[0];j=json.loads(glb[20:20+size]);assert j['materials'][0]['pbrMetallicRoughness']['roughnessFactor']==.2
 with tempfile.TemporaryDirectory() as tmp:
  path=pathlib.Path(tmp)/'h37.posehair';path.write_text(json.dumps(repaired))
  page.locator('#projectFile').set_input_files(str(path));page.wait_for_function("document.querySelector('#hint').textContent.includes('reopened')",timeout=60000)
  assert save()==repaired
 tap('#export');assert dl('nomTextured')==nom;tap('#closeExport')
 assert not errors,errors
 print('PASS H35–H37 combined artist workflow:',len(base['guides']),'mirrored originals →',len(repaired['guides']),'guides; custom UV/material, modifier source, history and exact native reopen')
 b.close()
