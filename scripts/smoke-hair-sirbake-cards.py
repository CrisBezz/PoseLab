"""Actual mobile browser static CARD import, local assets, exact exports."""
from pathlib import Path
import io,json,struct,os,tempfile,subprocess
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
folder=Path(tempfile.mkdtemp(prefix='h41-browser-'))
subprocess.run(['python','scripts/make-hair-sirbake-cards-fixture.py',str(folder)],check=True)
if os.environ.get('SIRBAKE_REFERENCE_READER'):subprocess.check_call(['python',os.environ['SIRBAKE_REFERENCE_READER'],str(folder/'gnm-cards.sirbake')])
def readnom(data):
    ja,jl,ba,bl=struct.unpack_from('<4Q',data,24);return json.loads(data[ja:ja+jl]),data[ba:ba+bl]
def readglb(data):
    jl=struct.unpack_from('<I',data,12)[0];return json.loads(data[20:20+jl]),data[28+jl:]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1180,'height':820},has_touch=True,is_mobile=True,device_scale_factor=1,accept_downloads=True)
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text) if m.type=='error' and ('THREE.WebGLProgram' in m.text or 'Shader Error' in m.text) else None)
    p.goto(os.environ.get('POSEL_SIR_CARDS_URL','http://127.0.0.1:8741/HairLab/'));p.wait_for_selector('#loading',state='hidden',timeout=60000)
    def tap(id):p.locator('#'+id).tap()
    def stage(s):p.locator('button[data-workspace='+s+']').tap()
    def sub(s):p.locator('button[data-page='+s+']').tap()
    def dl(id):
        with p.expect_download() as d:tap(id)
        return d.value.path().read_bytes()
    def save():return dl('save')
    def has(id,text):p.wait_for_function("(p)=>document.getElementById(p[0]).textContent.includes(p[1])",arg=[id,text],timeout=60000)
    def snap():return Image.open(io.BytesIO(p.locator('#canvas canvas').screenshot())).convert('RGB')
    # Real editable guide remains separate from the static imported object.
    tap('quickDraw');c=p.context.new_cdp_session(p)
    for typ,x,y,buttons in [('mousePressed',508,233,1),('mouseMoved',530,200,1),('mouseMoved',550,180,1),('mouseReleased',570,170,0)]:
        c.send('Input.dispatchMouseEvent',{'type':typ,'x':x,'y':y,'button':'none' if typ=='mouseMoved' else 'left','buttons':buttons,'clickCount':1,'pointerType':'pen'})
    c.detach();assert len(json.loads(save())['guides'])==1
    stage('cards');sub('sisir');original=save();assert p.locator('#sirCardFile').is_visible()
    p.locator('#sirCardFile').set_input_files(str(folder/'gnm-cards.sirbake'))
    has('sirCardState','2 visible raw layers');assert p.locator('#sirCardGLB').is_disabled();assert p.locator('#sirCardNOM').is_disabled()
    assert 'crown-colour.png' in p.locator('#sirCardAssetsInfo').inner_text()
    tap('sirCardFrame');untextured=snap()
    p.locator('#sirCardAssets').set_input_files(str(folder/'crown-colour.png'))
    has('sirCardMessage','1 matching');assert p.locator('#sirCardGLB').is_disabled()
    p.locator('#sirCardAssets').set_input_files(str(folder/'crown-mask.png'))
    has('sirCardAssetsInfo','All referenced');assert 'normalTexture' in p.locator('#sirCardAssetsInfo').inner_text()
    textured=snap();assert ImageChops.difference(untextured,textured).getbbox() is not None
    p.locator('#sirCardShow').uncheck();hidden=snap();assert ImageChops.difference(textured,hidden).getbbox() is not None
    p.locator('#sirCardShow').check();p.wait_for_timeout(300)
    glb=dl('sirCardGLB');nom=dl('sirCardNOM');obj=dl('sirCardOBJ');geom=dl('sirCardNOMGeometry')
    nj,nb=readnom(nom);gj,gb=readglb(glb);assert len(nj['meshes'])==2 and len(nj['images'])==2 and len(gj['meshes'])==2 and len(gj['images'])==1
    assert nj['meshes'][0]['count_vertex']==5 and nj['meshes'][0]['count_face']==2
    assert nj['materials'][0]['material_type']=='blending' and gj['materials'][0]['alphaMode']=='MASK'
    assert struct.unpack('<8i',nb[nj['meshes'][0]['faces']['offset']:nj['meshes'][0]['faces']['offset']+32])==(0,1,2,3,3,2,4,-1)
    assert b'f 1/1/1 2/2/2 3/3/3 4/4/4\n' in obj
    assert 'images' not in readnom(geom)[0];assert save()==original
    p.locator('#sirCardVariant').select_option('smooth');has('sirCardState','1 visible smooth layers');sm=readnom(dl('sirCardNOM'))[0];assert len(sm['meshes'])==1 and sm['meshes'][0]['count_face']==3
    p.locator('#sirCardVariant').select_option('raw');has('sirCardState','2 visible raw layers');assert dl('sirCardGLB')==glb
    for name,error in [('bad.sirbake','checksum'),('bad-face.sirbake','triangle or quad')]:
        p.locator('#sirCardFile').set_input_files(str(folder/name));has('sirCardMessage',error);assert dl('sirCardNOM')==nom
    sub('bake')
    assert not p.locator('#sendBody').is_disabled()
    tap('sendBody');has('hint','Sisir baked CARDs stay separate')
    assert save()==original
    sub('sisir');tap('sirCardDemo');has('sirCardMessage','Loaded generated reference-contract');assert dl('sirCardNOM')==nom
    p.set_viewport_size({'width':820,'height':1180});assert p.locator('#sirCardState').is_visible()
    tap('sirCardClear');assert save()==original
    assert p.locator('#sirCardGLB').is_disabled() and not errors,errors
    if os.environ.get('POSEL_SIR_CARDS_NOM'):Path(os.environ['POSEL_SIR_CARDS_NOM']).write_bytes(nom)
    if os.environ.get('POSEL_SIR_CARDS_GLB'):Path(os.environ['POSEL_SIR_CARDS_GLB']).write_bytes(glb)
    print('PASS mobile H41 static cards from actual Files picker, real colour/mask preview and visible changes, raw/smooth switch, mixed faces in native, textured GLB, exact guide project and unsupported Body guard, invalid refusal, sample and portrait.')
    b.close()
