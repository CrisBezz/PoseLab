import {saveBlenderPackage} from '../Studio/blender-package.js?v=BL1';
import {writeArtistSnapshot,clearArtistSnapshot} from '../Studio/artist-workspace-handoff.js?v=P64.0';
import {expressionPresets,mountExpressionGallery} from '../Studio/expression-presets.js?v=P43.0';
import {headFaceZones} from '../Studio/face-zones.js?v=P40.3';
import {installFaceZoneUI} from '../Studio/face-zone-ui.js?v=P51.0';
import {headMap} from '../Studio/head-transfer.js?v=P13.1';
import {EX_IDS} from './head-model.js?v=P12.1';
import * as T from '../Studio/vendor/three.module.js';
import {OrbitControls} from '../Studio/vendor/OrbitControls.js?v=P7.1';
import {decodePhoto,MEDIAPIPE_ROOT} from '../Studio/photo-detector.js?v=P21.0';
import {openTurnaroundSheet} from '../Studio/turnaround-sheet-ui.js?v=P44.0';
import {openHeadCrop} from './head-crop-ui.js?v=P21.0';
import {saveHeadReferenceSet,readHeadReferenceSet} from './head-reference-set.js?v=P22.0';
import {openHeadReview} from './head-review-ui.js?v=P22.0';
import {checkedBytes} from '../Studio/performance-detector.js?v=P3.0';
import {ownOBJ,ownNOM} from '../Studio/own-export.js?v=P12.1';
import {download,downloadNomad} from '../Studio/export.js?v=P6.0';
import {MODEL_URL,MODEL_SHA,GLR_ROOT,GLR_SHA,META_SHA,verifiedAsset,readHeadModel,evaluateHead,headMesh} from './head-model.js?v=P12.1';
import {expressionNOM,blenderHeadNOM} from './head-export.js?v=P52.0';
import {makeHeadPack,writeHeadHandoff,clearHeadHandoff} from '../Studio/head-transfer.js?v=P13.1';
const $=id=>document.getElementById(id),msg=s=>$('status').textContent=s;
function loadingStage(title,detail=''){
 $('loadStage').textContent=title;$('loadDetail').textContent=detail;$('loadProgress').removeAttribute('value');msg(title);
}
function assetProgress(label){
 let last='';
 return ({loaded,total,cached,stage})=>{
  const pc=Math.floor(100*loaded/total),key=stage+pc;if(key===last)return;last=key;
  $('loadStage').textContent=stage==='verify'?'Verifying '+label+'…':stage==='cache'?'Saving '+label+' for later…':(cached?'Reading cached ':'Downloading ')+label+'…';
  $('loadProgress').value=loaded/total;$('loadDetail').textContent=(loaded/1e6).toFixed(1)+' / '+(total/1e6).toFixed(1)+' MB · '+pc+'%'+(cached?' · device cache':' · Google model');
 };
}
const WASM_ROOT='https://cdn.jsdelivr.net/npm/@litertjs/core@2.6.0/wasm/';
let m=null,engine=null,TensorClass=null,faceDetector=null,views=[],selected=-1,fitted=null,worker=null,busy=false,serial=0,loadedExpressionIndex=0,scene,camera,renderer,orbit,display,mesh,latest;
let manualEx=null,faceDrag=false,faceUI=null,faceZones=[],faceUndo=[],faceRedo=[],expressionGallery=null;
const copyManual=()=>manualEx?Array.from(manualEx):null;
const identity=()=>fitted?.id||new Float32Array(m.ni);
function visibleExpression(){return manualEx||Float32Array.from(fitted&&$('expression').checked?fitted.expressions[expressionIndex()]:new Float32Array(m.ne),v=>v*+$('expressionStrength').value)}
function outputExpression(){return manualEx||fitted?.expressions[expressionIndex()]||new Float32Array(m.ne)}
function hasHead(){return !!fitted||!!manualEx}
function syncManual(){expressionGallery?.sync();if(!$('manualUndo'))return;$('manualUndo').disabled=busy||!faceUndo.length;$('manualRedo').disabled=busy||!faceRedo.length;$('manualReset').disabled=busy||!manualEx}
function clearManual(){faceUI?.release();manualEx=null;faceUndo=[];faceRedo=[];expressionGallery?.resetSource();syncManual()}
function recordManual(prior){if(JSON.stringify(prior)===JSON.stringify(manualEx))return;faceUndo.push(prior);if(faceUndo.length>60)faceUndo.shift();faceRedo=[];syncManual()}
function bindExpressionIntensity(input,{apply,update}){
 let pending=false,prior=null;
 const begin=()=>{if(pending||busy)return;faceUI?.release();prior=copyManual();pending=true};
 function finish(){if(!pending)return;pending=false;recordManual(prior);prior=null;update()}
 input.addEventListener('pointerdown',begin);input.addEventListener('keydown',begin);
 input.oninput=()=>{if(busy)return;begin();const a=apply();if(a){manualEx=Array.from(a);updateHead()}};
 input.onchange=finish;input.onblur=finish;input.addEventListener('pointercancel',finish);
}
function manualHistory(redo=false){faceUI?.release();const from=redo?faceRedo:faceUndo,to=redo?faceUndo:faceRedo;if(!from.length)return;to.push(copyManual());manualEx=from.pop();if(!manualEx)expressionGallery?.resetSource();updateHead()}
function reviewAvailable(){return !!fitted?.points?.length&&fitted.points.length===views.length&&views.every(v=>v.detected)}
function reviewControls(){$('reviewHead').hidden=!reviewAvailable();$('reviewHead').disabled=busy;$('saveHeadRefs').disabled=busy||!views.length}
function busyUI(on){if(on)faceUI?.release();busy=on;for(const id of ['prepare','photos','photoFiles','headSheetPhotos','headSheetFiles','largeCrop','removePhoto','openHeadRefs','sample','clear','openHead','cropSize','cropX','cropY','strength','expression','expressionStrength','expressionRef','expressionLayer'])$(id).disabled=on;$('fit').disabled=on||!m||!views.length;$('cancelFit').hidden=!on||!worker;for(const id of ['saveNOM','saveBlenderHead','saveOBJ','saveHead','sendBody','localBody'])$(id).disabled=on||!hasHead();for(const b of $('photoList').querySelectorAll('button'))b.disabled=on;$('expressionStrength').disabled=on||!$('expression').checked;reviewControls();syncManual();faceUI?.sync();}
function createScene(){
 renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0x303943);$('canvas').append(renderer.domElement);
 scene=new T.Scene();camera=new T.PerspectiveCamera(34,1,.005,10);orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.minDistance=.16;orbit.maxDistance=3;scene.add(new T.HemisphereLight(0xeaf1ff,0x776d66,1.5));
 for(const [color,power,pos] of [[0xfff2df,2.2,[2,3,3]],[0xbcd8ff,1.2,[-3,1,2]],[0xffffff,.8,[0,3,-3]]]){const l=new T.DirectionalLight(color,power);l.position.set(...pos);scene.add(l)}
 const geo=new T.BufferGeometry();geo.setIndex(new T.BufferAttribute(Uint16Array.from(m.triangles),1));geo.setAttribute('position',new T.BufferAttribute(m.base.slice(),3));geo.computeVertexNormals();display=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xb6b0a7,roughness:.8,side:T.DoubleSide}));scene.add(display);
 let dirty=true;orbit.addEventListener('change',()=>dirty=true);new ResizeObserver(()=>{const {clientWidth:w,clientHeight:h}=$('canvas');if(w&&h){renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true}}).observe($('canvas'));
 renderer.setAnimationLoop(()=>{orbit.update();if(dirty){renderer.render(scene,camera);dirty=false}});
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();msg('Graphics context lost. Reload Head Studio.')});
 markDirty=()=>dirty=true;faceZones=headFaceZones(m,headMap,EX_IDS);
 faceUI=installFaceZoneUI({canvas:renderer.domElement,camera,scene,orbit,getMesh:()=>display,getZones:()=>faceZones,enabled:()=>faceDrag&&!busy&&!!m,getValues:visibleExpression,begin:copyManual,preview:a=>{manualEx=Array.from(a);updateHead()},finish:(prior,cancel)=>{if(cancel){manualEx=prior;updateHead()}else if(JSON.stringify(prior)!==JSON.stringify(manualEx)){faceUndo.push(prior);if(faceUndo.length>60)faceUndo.shift();faceRedo=[];syncManual()}},notify:markDirty});
 $('faceDragPanel').replaceChildren();faceUI.mount($('faceDragPanel'),{toggle:true,onToggle:()=>{faceDrag=!faceDrag;faceUI.sync()}});
 expressionGallery?.section.remove();expressionGallery=mountExpressionGallery($('faceDragPanel').parentElement,expressionPresets(faceZones,m.ne),{
  model:'head',getValues:()=>m?visibleExpression():null,busy:()=>busy||!m,adjust:bindExpressionIntensity,apply:values=>{faceUI?.release();const prior=copyManual();if(prior&&values.every((v,i)=>Math.abs(v-prior[i])<1e-6))return;manualEx=Array.from(values);updateHead();recordManual(prior)}
 });
 $('faceDragPanel').after(expressionGallery.section);
 frame(0);
}
let markDirty=()=>{};
function frame(a){if(!display)return;faceUI?.release();const box=new T.Box3().setFromBufferAttribute(display.geometry.attributes.position),centre=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),d=Math.max(size.y,size.x/(camera.aspect||1))*.63/Math.tan(camera.fov*Math.PI/360);orbit.target.copy(centre);camera.position.copy(centre).add(new T.Vector3(Math.sin(a)*d,0,Math.cos(a)*d));orbit.update();markDirty();faceUI?.sync()}
function expressionIndex(){return fitted?Math.min(Math.max(loadedExpressionIndex,0),fitted.expressions.length-1):0}
function expressionOptions(){
 const select=$('expressionRef');select.replaceChildren();if(!fitted)return;
 fitted.expressions.forEach((_,i)=>{const o=document.createElement('option');o.value=i;o.textContent='Photo '+(i+1)+(views[i]?' · '+views[i].name:' · saved expression');select.append(o)});
 select.value=String(expressionIndex());
}
function updateHead(){
 if(!m||!display)return;const strength=+$('strength').value,expressionStrength=+$('expressionStrength').value;
 const ex=manualEx||(fitted&&$('expression').checked?fitted.expressions[expressionIndex()]:null);
 latest=hasHead()?evaluateHead(m,identity(),ex,strength,manualEx?1:expressionStrength):m.base.slice();
 display.geometry.attributes.position.array.set(latest);display.geometry.attributes.position.needsUpdate=true;display.geometry.computeVertexNormals();display.geometry.computeBoundingSphere();markDirty();
 $('strengthOut').textContent=Math.round(strength*100)+'%';$('expressionOut').textContent=Math.round(expressionStrength*100)+'%';
 $('expressionStrength').disabled=busy||!$('expression').checked;
 if(manualEx&&!fitted){$('result').hidden=false;$('quality').textContent='Manual expression on the neutral GNM head.'}else if(!hasHead())$('result').hidden=true;
 for(const id of ['saveNOM','saveBlenderHead','saveOBJ','saveHead','sendBody','localBody'])$(id).disabled=busy||!hasHead();syncManual();faceUI?.sync();
 reviewControls();$('viewportHint').textContent=manualEx?'GNM Head · manual facial expression':fitted?'Genuine GNM Head · '+(ex?'expression preview':'neutral fitted identity'):'Neutral GNM Head · choose a photo';
}
async function prepare(){
 if(m||busy)return;busyUI(true);$('headLoading').hidden=false;
 try{
  loadingStage('Loading verified GNM Head geometry…','54 MB · cached on device where available');
  const metadata=JSON.parse(new TextDecoder().decode(await verifiedAsset(GLR_ROOT+'metadata.json',META_SHA,74506)));
  let shapeBytes=await verifiedAsset(MODEL_URL,MODEL_SHA,53838789,120*1024*1024,assetProgress('head geometry'));
  loadingStage('Preparing the GNM head mesh…','Unpacking verified geometry and shape/expression basis');
  m=await readHeadModel(shapeBytes,metadata);shapeBytes=null;mesh=headMesh(m);createScene();
  loadingStage('Initializing the browser AI runtime…','Pinned LiteRT 2.6.0 · on-device processing');
  const lite=await import('./litert.js?v=P12.0');await lite.loadLiteRt(WASM_ROOT);TensorClass=lite.Tensor;
  loadingStage('Loading GLR-Small landmark reader…','33 MB · cached on device where available');
  let bytes=await verifiedAsset(GLR_ROOT+'model.tflite',GLR_SHA,33359088,120*1024*1024,assetProgress('landmark model'));
  loadingStage('Preparing the landmark reader…','Compiling model for local face analysis');
  engine=await lite.loadAndCompile(bytes,{accelerator:'wasm'});bytes=null;
  $('prepare').hidden=true;$('tools').hidden=false;document.body.dataset.ready='true';updateHead();msg('Ready. Choose front and optional three-quarter or side photos, then fit.');
 }catch(e){console.error(e);if(renderer){renderer.setAnimationLoop(null);renderer.dispose();renderer.domElement.remove()}if(display){display.geometry.dispose();display.material.dispose()}m=null;display=null;renderer=null;engine?.delete();engine=null;msg('Could not load Head Studio: '+e.message+' · try again online.')}
 finally{$('headLoading').hidden=true;busyUI(false)}
}
async function autoCrop(c,state){
 try{
  if(!faceDetector){
   const {FilesetResolver,FaceLandmarker}=await import(MEDIAPIPE_ROOT+'vision_bundle.mjs');
   const resolver=await FilesetResolver.forVisionTasks(MEDIAPIPE_ROOT+'wasm'),modelAssetBuffer=await checkedBytes(new URL('../Studio/assets/face_landmarker.task',import.meta.url),'64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff');
   faceDetector=await FaceLandmarker.createFromOptions(resolver,{baseOptions:{modelAssetBuffer,delegate:'CPU'},runningMode:'IMAGE',numFaces:1,minFaceDetectionConfidence:.45});
  }
  const points=faceDetector.detect(c).faceLandmarks[0];if(!points?.length)return false;
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys);
  state.x=T.MathUtils.clamp((x1+x2)/2,0,1);state.y=T.MathUtils.clamp((y1+y2)/2,0,1);state.size=T.MathUtils.clamp(Math.max((x2-x1)*c.width,(y2-y1)*c.height)*1.45/Math.max(c.width,c.height),.28,1.3);return true;
 }catch(e){return false}
}
function crop(v){const c=document.createElement('canvas');c.width=c.height=448;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#777';ctx.fillRect(0,0,448,448);
 const s=v.size*Math.max(v.image.width,v.image.height),scale=448/s,dx=(.5-v.x*v.image.width/s)*448,dy=(.5-v.y*v.image.height/s)*448;
 ctx.drawImage(v.image,dx,dy,v.image.width*scale,v.image.height*scale);return c;}
function refreshPhotos(){
 const list=$('photoList');list.replaceChildren();views.forEach((v,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label','Photo '+(i+1));b.setAttribute('aria-pressed',String(i===selected));const thumb=crop(v);b.append(thumb,document.createTextNode('Photo '+(i+1)));b.onclick=()=>{selected=i;if(fitted){clearManual();loadedExpressionIndex=i;expressionOptions()}refreshPhotos();updateHead()};list.append(b)});
 $('cropControls').hidden=selected<0;const v=views[selected];if(v){$('cropTitle').textContent='Photo '+(selected+1)+' / '+views.length+' · '+v.name;$('cropSize').value=v.size;$('cropX').value=v.x;$('cropY').value=v.y;drawCrop()}
 $('fit').disabled=busy||!views.length;reviewControls();
}
function invalidateFit(){clearManual();fitted=null;$('result').hidden=true;updateHead()}
function drawCrop(){
 const v=views[selected];if(!v)return;const ctx=$('preview').getContext('2d');ctx.drawImage(crop(v),0,0);
 if(v.detected){const {points,variance}=v.detected;ctx.fillStyle='#5aea99';for(let i=0;i<729;i++)if(variance[i]<100){ctx.beginPath();ctx.arc(points[i*2],points[i*2+1],1.45,0,Math.PI*2);ctx.fill()}}
 if(fitted?.points[selected]&&v.detected){const points=fitted.points[selected],w=v.detected.variance;ctx.fillStyle='#ffc473';for(let i=0;i<m.n;i++)if(w[m.active[i]]<100){ctx.beginPath();ctx.arc(points[i*2],points[i*2+1],1.3,0,Math.PI*2);ctx.fill()}}
}
async function addPhotos(files,{sample=false,decoded=false}={}){
 if(!m||busy)return;
 const replacingSample=!sample&&views.length>0&&views.every(v=>v.sample);
 const remaining=Math.max(0,5-(replacingSample?0:views.length));
 if(!remaining){msg('Maximum five photos. Clear photos before adding more.');return}
 if(!files.length)return;
 busyUI(true);const selectedFiles=files.slice(0,remaining),failures=[];let added=0;
 try{
  for(const f of selectedFiles){
   try{
    // Keep the native provider input mounted and unchanged until the local
    // decoder has finished copying its File bytes. Some iPad file providers
    // invalidate the temporary selection if input.value is cleared early.
    msg('Reading '+(f.name||'photo')+'…');
    const canvas=decoded?f.canvas:await decodePhoto(f),v={image:canvas,name:(f.name||'Photo').slice(0,180),x:.5,y:.5,size:Math.min(1,Math.min(canvas.width,canvas.height)/Math.max(canvas.width,canvas.height)),detected:null,sample};
    msg('Preparing '+v.name+'…');await autoCrop(canvas,v);if(replacingSample&&!added)views=[];views.push(v);added++;
   }catch(e){failures.push((f.name||'Photo')+': '+e.message)}
  }
 }finally{try{faceDetector?.close()}catch{}faceDetector=null;busyUI(false)}
 if(added){clearManual();selected=views.length-1;fitted=null;$('result').hidden=true;updateHead();refreshPhotos();}
 let status=views.length?views.length+' photo(s) ready. Adjust crops if necessary; then Fit shared head.':'No photos were added. Try another image.';
 if(failures.length)status+=' '+failures.join(' · ');
 if(files.length>remaining)status+=' Maximum five photos; remaining selection not added.';
 if(!added&&fitted)status+=' Previous fitted head retained.';
 if(added&&replacingSample)status+=' Google sample replaced with your own photo(s).';
 msg(status);
}
async function detect(v){const c=crop(v),rgba=c.getContext('2d').getImageData(0,0,448,448).data,rgb=new Uint8Array(448*448*3);for(let i=0,j=0;i<rgba.length;i+=4,j+=3){rgb[j]=rgba[i];rgb[j+1]=rgba[i+1];rgb[j+2]=rgba[i+2]}
 const input=new TensorClass(rgb,[1,448,448,3]);let out;
 try{out=await engine.run('serving_default',{image:input});const points=Array.from(await out.landmarks_pixel.data()),variance=Array.from(await out.landmarks_variances.data());if(points.length!==1458||variance.length!==729||!points.every(Number.isFinite)||!variance.every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid landmark results.');return {points,variance};}
 finally{input.delete();if(out)Object.values(out).forEach(t=>t.delete())}
}
async function fit(){
 if(!m||busy||!views.length)return;const token=++serial;busyUI(true);try{
  for(let i=0;i<views.length;i++){msg('Detecting 729 GLR landmarks · '+(i+1)+' / '+views.length);views[i].detected=await detect(views[i]);drawCrop();}
  const model={ni:m.ni,ne:m.ne,n:m.n,active:m.active,landmarkBase:m.landmarkBase,landmarkId:m.landmarkId,landmarkEx:m.landmarkEx};
  worker=new Worker('./fit-worker.js?v=P12.0',{type:'module'});$('cancelFit').hidden=false;
  worker.onmessage=e=>{if(token!==serial)return;if(e.data.progress){msg(e.data.progress);return}worker?.terminate();worker=null;
   if(e.data.error){msg(e.data.error);busyUI(false);return}
   clearManual();fitted=e.data.result;loadedExpressionIndex=Math.max(0,selected);expressionOptions();$('strength').value=1;$('expression').checked=false;$('expressionStrength').value=1;$('expressionLayer').checked=true;$('result').hidden=false;
   $('quality').textContent='Landmark RMS '+fitted.rms.toFixed(1)+' px (448px crops); neutral before fitting '+(fitted.neutral.reduce((s,x)=>s+x,0)/fitted.neutral.length).toFixed(1)+' px. This measures reprojection, not exact likeness.';
   updateHead();drawCrop();frame(.35);msg('Fit ready · compare identity strength, rotate and export.');busyUI(false);
  };
  worker.onerror=e=>{if(token!==serial)return;worker?.terminate();worker=null;msg('Fitter worker error: '+e.message);busyUI(false)};
  worker.postMessage({model,views:views.map(v=>v.detected)});
 }catch(e){if(token===serial){msg(e.message);busyUI(false)}}
}
$('prepare').onclick=prepare;
for(const id of ['photos','photoFiles'])$(id).onchange=async e=>{
 const input=e.currentTarget,files=Array.from(input.files||[]);
 // Clear only once decode/import finishes, permitting same-file reselection.
 try{await addPhotos(files)}finally{input.value=''}
};
for(const id of ['headSheetPhotos','headSheetFiles'])$(id).onchange=async e=>{
 const input=e.currentTarget,file=input.files?.[0];if(!file||!m||busy){input.value='';return}
 const replacingSample=views.length>0&&views.every(v=>v.sample),remaining=5-(replacingSample?0:views.length);
 if(!remaining){input.value='';msg('Maximum five photos. Remove a photo before adding a sheet.');return}
 const prior=$('status').textContent;let applied=false;busyUI(true);
 try{msg('Reading local head turnaround sheet…');const canvas=await decodePhoto(file,2048),pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
  const names=Array.from({length:remaining},(_,i)=>'Head '+(i+1));
  openTurnaroundSheet({pixels,names,maxSize:1600,heading:'Split head turnaround sheet',instructions:'Drag around each full head and some surrounding background. Assign up to five views of the same character; hair and accessories are not reconstructed. Only assigned crops will be added.',onClose:()=>{busyUI(false);if(!applied)msg(prior)},onApply:items=>{
   const photos=items.sort((a,b)=>a.index-b.index).map(({index,pixels})=>{const c=document.createElement('canvas');c.width=pixels.width;c.height=pixels.height;c.getContext('2d').putImageData(pixels,0,0);return {canvas:c,name:'Sheet · '+names[index]}});
   applied=true;queueMicrotask(()=>addPhotos(photos,{decoded:true}));
  }});
 }catch(err){busyUI(false);msg(err.message)}finally{input.value=''}
};
$('largeCrop').onclick=()=>{const v=views[selected];if(!v||busy)return;busyUI(true);openHeadCrop({view:v,onClose:()=>busyUI(false),onApply:draft=>{if(v.x!==draft.x||v.y!==draft.y||v.size!==draft.size){Object.assign(v,draft);v.detected=null;if(fitted)invalidateFit();refreshPhotos();msg('Head crop updated. Fit shared head when ready.')}}})};
$('removePhoto').onclick=()=>{if(busy||selected<0)return;views.splice(selected,1);selected=Math.min(selected,views.length-1);invalidateFit();refreshPhotos();msg(views.length?views.length+' photo(s) ready. Fit shared head when ready.':'No photos selected.')};
$('saveHeadRefs').onclick=async()=>{if(busy||!views.length)return;busyUI(true);try{msg('Packing local reference photos and crops…');const text=await saveHeadReferenceSet(views,selected);download(text,'PoseLab-Head-References.poseheadrefs','application/json');msg('Head references saved · photos and crop settings only.')}catch(e){msg(e.message)}finally{busyUI(false)}};
$('openHeadRefs').onchange=async e=>{const input=e.currentTarget,file=input.files?.[0];if(!file||busy||!m){input.value='';return}busyUI(true);try{msg('Reading saved head references locally…');const pack=await readHeadReferenceSet(file,decodePhoto);views=pack.views;selected=pack.selected;invalidateFit();refreshPhotos();msg(views.length+' photo(s) ready. Head references restored with their original crops. Fit again.')}catch(e){msg('Could not open head references: '+e.message+' · previous references and fitted head retained.')}finally{busyUI(false);input.value=''}};
$('reviewHead').onclick=()=>{if(busy||!reviewAvailable())return;busyUI(true);openHeadReview({model:m,views,fitted,selected,crop,onClose:()=>busyUI(false)})};
$('sample').onclick=async()=>{if(busy)return;if(views.length){msg('Clear photos before trying the separate Google sample.');return}busyUI(true);try{const r=await fetch('https://raw.githubusercontent.com/google/GNM/69a73d4e70c0daacdb2af9e71cc8e52260868781/gnm/prediction/fitter/sample_data/same_person_images/set_01/image_01.jpg');if(!r.ok)throw Error('Sample photo unavailable.');const file=new File([await r.blob()],'Google synthetic sample.jpg',{type:'image/jpeg'});busyUI(false);await addPhotos([file],{sample:true})}catch(e){busyUI(false);msg(e.message)}};
$('clear').onclick=()=>{clearManual();views=[];selected=-1;fitted=null;$('result').hidden=true;refreshPhotos();updateHead();msg('Photos cleared.')};
for(const [id,key] of [['cropSize','size'],['cropX','x'],['cropY','y']])$(id).oninput=e=>{const v=views[selected];if(!v)return;v[key]=+e.target.value;v.detected=null;if(fitted)invalidateFit();drawCrop()};
$('fit').onclick=fit;$('cancelFit').onclick=()=>{serial++;worker?.terminate();worker=null;busyUI(false);msg('Fit cancelled; existing head unchanged.')};
$('strength').oninput=updateHead;const photoExpression=()=>{clearManual();updateHead()};$('expression').onchange=photoExpression;$('expressionStrength').oninput=photoExpression;$('expressionRef').onchange=e=>{loadedExpressionIndex=+e.target.value;photoExpression()};
 $('manualUndo').onclick=()=>manualHistory();$('manualRedo').onclick=()=>manualHistory(true);$('manualReset').onclick=photoExpression;
$('front').onclick=()=>frame(0);$('side').onclick=()=>frame(Math.PI/2);$('threeQuarter').onclick=()=>frame(Math.PI/5);
$('wire').onclick=()=>{if(!display)return;display.material.wireframe=!display.material.wireframe;$('wire').setAttribute('aria-pressed',String(display.material.wireframe));markDirty()};
$('saveNOM').onclick=()=>{if(!hasHead()||!latest)return;try{
 const requested=$('expressionLayer').checked,ex=outputExpression(),layer=requested&&ex.some(v=>Math.abs(v)>1e-7),bytes=layer?expressionNOM(m,mesh,identity(),ex,+$('strength').value):ownNOM(mesh,latest);
 downloadNomad(bytes,layer?'PoseLab-Head-Expression.nom':'PoseLab-Head.nom');
 msg(layer?'NOM exported · EXPRESSION layer 0% neutral / 100% selected expression.':requested?'Neutral expression exported as editable mesh; no nonzero expression layer.':'NOM exported · current baked preview.');
 }catch(e){msg(e.message)}};
$('saveBlenderHead').onclick=async()=>{if(!hasHead()||!latest||busy)return;try{
 const bytes=blenderHeadNOM(m,mesh,identity(),outputExpression(),+$('strength').value,{preview:$('expressionLayer').checked?null:latest});
 await saveBlenderPackage({character:bytes},'PoseLab-Head-Blender.zip');msg('Blender package: original head, HEAD FIT and EXPRESSION shape keys (non-zero changes).');
 }catch(e){msg(e.message)}};
$('saveOBJ').onclick=()=>{if(hasHead()&&latest)download(ownOBJ(mesh,latest),'PoseLab-Head.obj','text/plain')};
function currentHeadPack(){
 const neutral=evaluateHead(m,identity(),null,+$('strength').value),matched=evaluateHead(m,identity(),outputExpression(),+$('strength').value,1);
 return JSON.stringify(makeHeadPack(m.base,neutral,matched,m.quads,m.uvs));
}
$('sendSkinHead').onclick=async()=>{if(!latest||busy)return;const button=$('sendSkinHead'),status=$('skinHeadStatus');button.disabled=true;try{const r=await writeArtistSnapshot('skin-head',latest,hasHead()?'Fitted GNM Head':'Neutral GNM Head');status.textContent='Head ready · '+new Date(r.savedAt).toLocaleTimeString()+'. Open Skin Studio and use latest Head Studio result.'}catch(e){status.textContent=e.message}finally{button.disabled=false}};
$('clearSkinHead').onclick=async()=>{try{await clearArtistSnapshot('skin-head');$('skinHeadStatus').textContent='Local skin snapshot cleared. Current head unchanged.'}catch(e){$('skinHeadStatus').textContent=e.message}};
$('localBody').onclick=async()=>{if(!hasHead()||busy)return;try{await writeHeadHandoff(currentHeadPack());msg('Head ready on this device. In Body Studio → Head attach, use latest Head Studio result.')}catch(e){msg(e.message)}};
$('clearHandoff').onclick=async()=>{try{await clearHeadHandoff();msg('Local head handoff cleared. Your current fit is unchanged.')}catch(e){msg(e.message)}};
$('sendBody').onclick=()=>{if(!hasHead())return;try{
 download(currentHeadPack(),'PoseLab-Fitted-Head.poseheadmesh','application/json');msg('Head for Body exported. Open Body Studio → Head attach and choose the .poseheadmesh file.');
 }catch(e){msg(e.message)}};
$('saveHead').onclick=()=>{if(hasHead())download(JSON.stringify({format:'PoseLab Head',version:1,model:MODEL_SHA,id:Array.from(identity()),expressions:fitted?.expressions||[Array.from(new Float32Array(m.ne))],manualExpression:copyManual(),strength:+$('strength').value,expression:$('expression').checked,expressionIndex:expressionIndex(),expressionStrength:+$('expressionStrength').value,expressionLayer:$('expressionLayer').checked}),'PoseLab-Head.posehead','application/json')};
$('openHead').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>128*1024)throw Error('Head parameter file too large');const p=JSON.parse(await f.text());
 if(p.format!=='PoseLab Head'||p.version!==1||p.model!==MODEL_SHA||!Array.isArray(p.expressions)||p.expressions.length<1||p.expressions.length>5||!Number.isFinite(p.strength)||p.strength<0||p.strength>1)throw Error('Unsupported fitted head file');
 evaluateHead(m,p.id);for(const ex of p.expressions)evaluateHead(m,p.id,ex);if(p.manualExpression!=null)evaluateHead(m,p.id,p.manualExpression);clearManual();manualEx=p.manualExpression?Array.from(p.manualExpression):null;
 loadedExpressionIndex=Number.isInteger(p.expressionIndex)&&p.expressionIndex>=0&&p.expressionIndex<p.expressions.length?p.expressionIndex:0;fitted={id:p.id,expressions:p.expressions,points:[]};views=[];selected=-1;refreshPhotos();expressionOptions();$('result').hidden=false;$('strength').value=p.strength;$('expression').checked=!!p.expression;$('expressionStrength').value=Number.isFinite(p.expressionStrength)&&p.expressionStrength>=0&&p.expressionStrength<=1?p.expressionStrength:p.strength;$('expressionLayer').checked=p.expressionLayer!==false;$('quality').textContent='Saved fitted head parameters · source photos not stored.';updateHead();frame(.35);msg('Fitted head restored.')
 }catch(err){msg(err.message)}finally{e.target.value=''}};
window.addEventListener('pagehide',e=>{if(e.persisted)return;worker?.terminate();faceDetector?.close();engine?.delete()});
