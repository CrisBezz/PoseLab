import {photoLandmarks,editLandmark,landmarkConfidence,LANDMARK_NAMES,LINKS} from './photo-pose.js?v=P2.1';
import {decodePhoto,detectPhoto} from './photo-detector.js?v=P9.1';
// UI state is deliberately session-local: project Save/Open stores only the
// existing character arrays, never the selected private photograph.
export function createPhotoUI({fit,say}){
 const el=document.createElement('section');el.className='photo-controls';
 el.innerHTML=`<h3>Reference photograph</h3>
 <p>Choose a clear full-body photo. Detection runs on this device; the first scan loads the model from PoseLab. Your photo is not uploaded.</p>
 <label id="choosePhoto" class="wide photo-picker"><span>Choose photo</span>
  <input id="photoFile" aria-label="Choose photo" type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.tif,.tiff,.heic,.heif,.avif">
 </label>
 <div class="photo-status" id="photoStatus" role="status">No reference selected.</div>
 <button id="expandPhoto" class="wide" hidden>⤢ Edit photo larger</button>
 <div class="photo-preview" hidden><canvas id="photoCanvas" aria-label="Editable photo landmarks"></canvas></div>
 <div id="photoOptions" hidden>
 <p id="landmarkSummary"></p>
 <button class="wide accent" id="matchPhoto">Match pose</button>
 <label class="row"><span>Landmark confidence</span><output id="confidenceValue">55%</output></label>
 <input aria-label="Landmark confidence" id="confidence" type="range" min="25" max="90" value="55" step="5">
 <label class="row"><span>Limit elbow/knee bends</span><input id="limitBends" type="checkbox" checked></label>
 <label class="row"><span>Ground character after match</span><input id="groundPose" type="checkbox" checked></label>
 <div class="preset"><button id="detectAgain">Detect again</button><button id="clearPhoto">Clear</button></div>
 <label class="row"><span>Viewport reference</span><input id="ghostPhoto" type="checkbox"></label>
 <input id="ghostOpacity" aria-label="Reference opacity" type="range" min="10" max="80" value="35">
 <p>Drag a landmark to correct its position. Amber = low confidence, blue = detected, green = manually adjusted. Depth remains estimated. Match pose retains your physique; use Pose controls for further edits.</p>
 </div>
 <dialog id="photoEditor" aria-labelledby="photoEditorTitle">
  <div class="photo-editor-toolbar"><div><strong id="photoEditorTitle">Edit reference points</strong><p id="photoEditorSummary"></p></div><button id="donePhoto" autofocus>Done</button></div>
  <div id="photoEditorStage"></div>
  <p class="photo-editor-tip">Drag the points directly with your finger or Pencil. Green = adjusted. Done returns to the studio; Match pose applies your corrections.</p>
 </dialog>`;
 const $=id=>el.querySelector('#'+id),canvas=$('photoCanvas'),ctx=canvas.getContext('2d'),status=$('photoStatus'),preview=el.querySelector('.photo-preview'),options=$('photoOptions'),fileInput=$('photoFile');
 const ghost=document.getElementById('photoGhost'),editor=$('photoEditor'),stage=$('photoEditorStage');
 let image=null,data=null,revision=0,active=null,pointer=null,busy=false,ghostURL=null;
 const threshold=()=>(+$('confidence').value)/100;
 function setStatus(t){status.textContent=t}
 function enabled(){$('expandPhoto').hidden=!data;$('expandPhoto').disabled=busy||!data;options.hidden=!data;$('matchPhoto').disabled=busy||!data;$('detectAgain').disabled=busy}
 function clearGhost(){ghost.hidden=true;ghost.removeAttribute('src');if(ghostURL)URL.revokeObjectURL(ghostURL);ghostURL=null;$('ghostPhoto').checked=false}
 function updateGhost(){ghost.hidden=!(image&&data&&$('ghostPhoto').checked&&ghostURL);ghost.style.opacity=String(+$('ghostOpacity').value/100);if(ghostURL)ghost.src=ghostURL}
 function reset(){closeEditor();revision++;fileInput.value='';image=null;data=null;active=null;busy=false;preview.hidden=true;canvas.width=canvas.height=1;clearGhost();setStatus('No reference selected.');enabled()}
 function endDrag(){if(pointer!==null&&canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);pointer=null;active=null}
 function restoreCanvas(){endDrag();if(canvas.parentElement!==preview)preview.append(canvas);draw()}
 function closeEditor(){if(editor.open)editor.close();restoreCanvas()}
 function draw(){
  if(!image)return;
  canvas.width=image.width;canvas.height=image.height;ctx.drawImage(image,0,0);
  if(!data)return;
  const pts=data.points,rad=Math.max(4,canvas.width/100),cut=threshold();
  const xy=p=>[p.image.x*canvas.width,p.image.y*canvas.height];
  ctx.lineWidth=Math.max(2,canvas.width/300);
  for(const [a,b] of LINKS){const p=pts[a],q=pts[b];ctx.strokeStyle=Math.min(landmarkConfidence(p),landmarkConfidence(q))>=cut?'#67cdfa':'#d19b51';ctx.beginPath();ctx.moveTo(...xy(p));ctx.lineTo(...xy(q));ctx.stroke()}
  pts.forEach((p,i)=>{ctx.fillStyle=p.edited?'#64eea0':landmarkConfidence(p)>=cut?'#67cdfa':'#ffb65c';ctx.strokeStyle='#14202c';ctx.beginPath();ctx.arc(...xy(p),i===active?rad*1.55:rad,0,2*Math.PI);ctx.fill();ctx.stroke();});
  const known=pts.filter(p=>landmarkConfidence(p)>=cut).length;
  const summary=known+' / 33 landmarks above confidence threshold · '+pts.filter(p=>p.edited).length+' adjusted'+(active!==null?' · '+LANDMARK_NAMES[active]:'');
  $('landmarkSummary').textContent=summary;$('photoEditorSummary').textContent=known+' / 33 confident · '+pts.filter(p=>p.edited).length+' adjusted';
 }
 async function runDetection(my){
  if(!image||my!==revision)return;
  const input=image;endDrag();data=null;busy=true;$('landmarkSummary').textContent='';updateGhost();enabled();draw();setStatus('Loading pose model / detecting locally…');
  try{
   await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
   if(my!==revision)return;const result=await detectPhoto(input);if(my!==revision)return;
   data=photoLandmarks(result,image.width/image.height);
   setStatus('Person detected. Inspect or adjust landmarks, then Match pose.');draw();updateGhost();
  }catch(e){if(my===revision)setStatus('Detection unavailable: '+e.message+'. Choose another photo or Detect again.')}
  finally{if(my===revision){busy=false;enabled();if(!data){options.hidden=false;$('matchPhoto').disabled=true;}}}
 }
 async function loadReference(f){
  if(!f)return;
  const my=++revision;endDrag();busy=true;enabled();setStatus('Reading reference…');
  try{
   const decoded=await decodePhoto(f);if(my!==revision)return;
   // Keep a previously loaded reference until the replacement is really
   // decoded. Clear the temporary picker only after the bytes have been read.
   fileInput.value='';clearGhost();image=decoded;data=null;preview.hidden=false;enabled();draw();updateGhost();
   try{image.toBlob(blob=>{if(revision!==my||!blob)return;ghostURL=URL.createObjectURL(blob);updateGhost()},'image/jpeg',.9)}catch{}
   await runDetection(my);
  }catch(e){if(my===revision){fileInput.value='';busy=false;enabled();setStatus(e.message+(image?' Previous reference kept.':''));if(image&&!data){options.hidden=false;$('matchPhoto').disabled=true;}}}
 }
 fileInput.onchange=()=>loadReference(fileInput.files[0]);
 $('detectAgain').onclick=()=>{if(image)runDetection(++revision)};$('clearPhoto').onclick=reset;
 $('confidence').oninput=()=>{$('confidenceValue').textContent=$('confidence').value+'%';draw()};
 $('ghostPhoto').onchange=updateGhost;$('ghostOpacity').oninput=updateGhost;
 $('matchPhoto').onclick=()=>{
  if(!data||busy)return;
  try{const result=fit(data,{threshold:threshold(),ground:$('groundPose').checked,limitBends:$('limitBends').checked});
   const detail=result.changed.length+' joints matched · '+result.skipped.length+' uncertain directions retained'+(result.limited.length?' · '+result.limited.length+' bends limited':'');
   setStatus(detail+($('groundPose').checked&&!result.grounded?' · grounding skipped (uncertain feet)':'')+'. Undo reverses the match.');say(detail);
  }catch(e){setStatus(e.message);say(e.message)}
 };
 $('expandPhoto').onclick=()=>{if(!data||busy||editor.open)return;endDrag();stage.append(canvas);editor.showModal();draw()};
 $('donePhoto').onclick=closeEditor;editor.addEventListener('close',()=>{if(!editor.open)restoreCanvas()});
 const coords=e=>{let r=canvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]};
 canvas.onpointerdown=e=>{
  if(!data||busy||pointer!==null)return;const [x,y]=coords(e);let best=-1,dist=24,rect=canvas.getBoundingClientRect();
  data.points.forEach((p,i)=>{const d=Math.hypot((p.image.x-x)*rect.width,(p.image.y-y)*rect.height);if(d<dist){best=i;dist=d}});
  if(best<0)return;e.preventDefault();active=best;pointer=e.pointerId;canvas.setPointerCapture(pointer);draw();
 };
 canvas.onpointermove=e=>{if(active===null||pointer!==e.pointerId||!canvas.hasPointerCapture(e.pointerId))return;const [x,y]=coords(e);editLandmark(data,active,x,y);draw()};
 canvas.onpointerup=canvas.onpointercancel=e=>{if(pointer!==e.pointerId)return;endDrag();draw()};
 canvas.onlostpointercapture=e=>{if(pointer===e.pointerId){pointer=null;active=null;draw()}};
 return {element:el,clear:reset,loadReference};
}
