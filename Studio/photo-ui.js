import {photoLandmarks,fuseOrthographicPose,editLandmark,landmarkConfidence,LANDMARK_NAMES,LINKS} from './photo-pose.js?v=P34.0';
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
 <button id="manualPhotoPoints" class="wide" hidden>Place points manually (two views)</button>
 <div class="photo-preview" hidden><canvas id="photoCanvas" aria-label="Editable photo landmarks"></canvas></div>
 <div id="photoOptions" hidden>
 <details id="twoViewPose"><summary>Optional two-view depth</summary>
  <p>For the same pose photographed from the front and side, with roughly orthographic, level cameras. Both views need matching landmarks. No depth is invented for hidden landmarks.</p>
  <label id="chooseSidePhoto" class="wide photo-picker"><span>Choose side photo</span>
   <input id="sidePhotoFile" aria-label="Choose side photo" type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.tif,.tiff,.heic,.heif,.avif">
  </label>
  <div class="preset"><button id="photoFrontView">Edit front</button><button id="photoSideView" disabled>Edit side</button></div>
  <p id="activePhotoView">Editing front reference</p>
  <label class="row"><span>Side profile faces</span><select aria-label="Side profile faces" id="sideProfile"><option value="">Choose…</option><option value="right">Right →</option><option value="left">← Left</option></select></label>
  <label class="row"><span>Use side depth for pose</span><input id="useSideDepth" type="checkbox" disabled></label>
  <button class="wide" id="removeSidePhoto" disabled>Remove side photo</button>
  <p>Correct points independently in both views. Low-confidence or inconsistent depth is rejected; use the front photo alone if the side is occluded.</p>
 </details>
 <p id="landmarkSummary"></p>
 <button class="wide accent" id="matchPhoto">Match pose</button>
 <label class="row"><span>Landmark confidence</span><output id="confidenceValue">55%</output></label>
 <input aria-label="Landmark confidence" id="confidence" type="range" min="25" max="90" value="55" step="5">
 <label class="row"><span>Match coarse wrist direction</span><input id="orientWrists" type="checkbox"></label>
 <label class="row"><span>Limit elbow/knee bends</span><input id="limitBends" type="checkbox" checked></label>
 <label class="row"><span>Ground character after match</span><input id="groundPose" type="checkbox" checked></label>
 <div class="preset"><button id="detectAgain">Detect again</button><button id="clearPhoto">Clear</button></div>
 <label class="row"><span>Viewport reference</span><input id="ghostPhoto" type="checkbox"></label>
 <input id="ghostOpacity" aria-label="Reference opacity" type="range" min="10" max="80" value="35">
 <p>Drag a landmark to correct its position. Amber = low confidence, blue = detected, green = manually adjusted. Single-view depth remains estimated. Coarse wrist orientation does not pose individual fingers. Match pose retains your physique; use Pose controls for further edits.</p>
 </div>
 <dialog id="photoEditor" aria-labelledby="photoEditorTitle">
  <div class="photo-editor-toolbar"><div><strong id="photoEditorTitle">Edit reference points</strong><p id="photoEditorSummary"></p></div><button id="donePhoto" autofocus>Done</button></div>
  <label class="row"><span>Place specific point</span><select id="photoPoint" aria-label="Place specific point"><option value="">Drag nearest point</option>${LANDMARK_NAMES.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('')}</select></label>
  <div id="photoEditorStage"></div>
  <p class="photo-editor-tip">Drag points, or choose a named point and tap its location. Green = adjusted. Done returns to the studio; Match pose applies your corrections.</p>
 </dialog>`;
 const $=id=>el.querySelector('#'+id),canvas=$('photoCanvas'),ctx=canvas.getContext('2d'),status=$('photoStatus'),preview=el.querySelector('.photo-preview'),options=$('photoOptions'),fileInput=$('photoFile');
 const ghost=document.getElementById('photoGhost'),editor=$('photoEditor'),stage=$('photoEditorStage');
 const empty=()=>({image:null,data:null,ghostURL:null});
 let refs={front:empty(),side:empty()},view='front',revision=0,active=null,pointer=null,busy=false;
 const current=()=>refs[view];
 const threshold=()=>(+$('confidence').value)/100;
 function setStatus(t){status.textContent=t}
 function enabled(){
  const {image,data}=current();$('expandPhoto').hidden=!data;$('expandPhoto').disabled=busy||!data;$('manualPhotoPoints').hidden=!image||!!data||busy;options.hidden=!refs.front.image&&!refs.side.image;
  $('matchPhoto').disabled=busy||!refs.front.data||($('useSideDepth').checked&&(!refs.side.data||!$('sideProfile').value))||!!(refs.front.data?.manual&&!$('useSideDepth').checked);$('detectAgain').disabled=busy||!image;
  $('photoFrontView').disabled=busy||!refs.front.image;$('photoSideView').disabled=busy||!refs.side.image;
  $('photoFrontView').setAttribute('aria-pressed',String(view==='front'));$('photoSideView').setAttribute('aria-pressed',String(view==='side'));
  $('activePhotoView').textContent='Editing '+view+' reference';$('removeSidePhoto').disabled=busy||!refs.side.image;
  $('useSideDepth').disabled=busy||!refs.side.data;$('sideProfile').disabled=busy||!refs.side.data;
  fileInput.disabled=busy;$('sidePhotoFile').disabled=busy;
  preview.hidden=!image;
 }
 function clearGhost(ref){if(ref.ghostURL)URL.revokeObjectURL(ref.ghostURL);ref.ghostURL=null}
 function updateGhost(){const {image,data,ghostURL}=current();ghost.hidden=!(image&&data&&$('ghostPhoto').checked&&ghostURL);ghost.style.opacity=String(+$('ghostOpacity').value/100);if(ghostURL)ghost.src=ghostURL;else ghost.removeAttribute('src')}
 function reset(){closeEditor();revision++;fileInput.value='';$('sidePhotoFile').value='';for(const ref of Object.values(refs))clearGhost(ref);refs={front:empty(),side:empty()};view='front';active=null;busy=false;preview.hidden=true;canvas.width=canvas.height=1;$('sideProfile').value='';$('ghostPhoto').checked=false;$('useSideDepth').checked=false;updateGhost();setStatus('No reference selected.');enabled()}
 function switchView(slot){if(busy||!refs[slot]?.image||slot===view)return;closeEditor();view=slot;enabled();draw();updateGhost();setStatus('Editing '+slot+' reference. Inspect or adjust landmarks before matching pose.')}
 function removeSide(){if(busy)return;closeEditor();clearGhost(refs.side);refs.side=empty();$('sidePhotoFile').value='';$('sideProfile').value='';$('useSideDepth').checked=false;view='front';enabled();draw();updateGhost();setStatus('Side reference removed. Match pose uses the front photo only.')}
 function endDrag(){if(pointer!==null&&canvas.hasPointerCapture(pointer))canvas.releasePointerCapture(pointer);pointer=null;active=null}
 function restoreCanvas(){endDrag();$('photoPoint').value='';if(canvas.parentElement!==preview)preview.append(canvas);draw()}
 function closeEditor(){if(editor.open)editor.close();restoreCanvas()}
 function draw(){
  const {image,data}=current();if(!image)return;
  canvas.width=image.width;canvas.height=image.height;ctx.drawImage(image,0,0);
  if(!data)return;
  const pts=data.points,rad=Math.max(4,canvas.width/100),cut=threshold();
  const xy=p=>[p.image.x*canvas.width,p.image.y*canvas.height],shown=p=>!data.manual||p.edited;
  ctx.lineWidth=Math.max(2,canvas.width/300);
  for(const [a,b] of LINKS){const p=pts[a],q=pts[b];if(!shown(p)||!shown(q))continue;ctx.strokeStyle=Math.min(landmarkConfidence(p),landmarkConfidence(q))>=cut?'#67cdfa':'#d19b51';ctx.beginPath();ctx.moveTo(...xy(p));ctx.lineTo(...xy(q));ctx.stroke()}
  pts.forEach((p,i)=>{if(!shown(p))return;ctx.fillStyle=p.edited?'#64eea0':landmarkConfidence(p)>=cut?'#67cdfa':'#ffb65c';ctx.strokeStyle='#14202c';ctx.beginPath();ctx.arc(...xy(p),i===active?rad*1.55:rad,0,2*Math.PI);ctx.fill();ctx.stroke();});
  const known=pts.filter(p=>landmarkConfidence(p)>=cut).length;
  const summary=known+' / 33 landmarks above confidence threshold · '+pts.filter(p=>p.edited).length+' adjusted'+(active!==null?' · '+LANDMARK_NAMES[active]:'');
  $('landmarkSummary').textContent=summary;$('photoEditorSummary').textContent=view+' · '+known+' / 33 confident · '+pts.filter(p=>p.edited).length+' adjusted';
 }
 async function runDetection(my,slot=view){
  const ref=refs[slot];if(!ref.image||my!==revision)return;
  view=slot;const input=ref.image;endDrag();ref.data=null;busy=true;$('landmarkSummary').textContent='';updateGhost();enabled();draw();setStatus('Loading pose model / detecting locally…');
  try{
   await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
   if(my!==revision)return;const result=await detectPhoto(input);if(my!==revision)return;
   ref.data=photoLandmarks(result,input.width/input.height);
   if(slot==='side')$('useSideDepth').checked=true;
   setStatus('Person detected. Inspect or adjust '+(slot==='side'?'side':'front')+' landmarks, then Match pose.');draw();updateGhost();
  }catch(e){if(my===revision){if(slot==='side')$('useSideDepth').checked=false;setStatus('Detection unavailable: '+e.message+'. Choose another photo or Detect again.')}}
  finally{if(my===revision){busy=false;enabled();}}
 }
 async function loadReference(f,slot='front'){
  if(!f||busy)return;
  const my=++revision;endDrag();busy=true;enabled();setStatus('Reading reference…');
  const picker=slot==='front'?fileInput:$('sidePhotoFile');
  try{
   const decoded=await decodePhoto(f);if(my!==revision)return;
   // Preserve the previous reference until native file decoding succeeds.
   picker.value='';const ref=refs[slot];clearGhost(ref);view=slot;ref.image=decoded;ref.data=null;if(slot==='side')$('sideProfile').value='';
   $('ghostPhoto').checked=false;preview.hidden=false;enabled();draw();updateGhost();
   try{decoded.toBlob(blob=>{if(refs[slot]!==ref||ref.image!==decoded||!blob)return;ref.ghostURL=URL.createObjectURL(blob);updateGhost()},'image/jpeg',.9)}catch{}
   await runDetection(my,slot);
  }catch(e){if(my===revision){picker.value='';busy=false;enabled();setStatus(e.message+(refs[slot].image?' Previous reference kept.':''));}}
 }
 fileInput.onchange=()=>loadReference(fileInput.files[0],'front');
 $('sidePhotoFile').onchange=()=>loadReference($('sidePhotoFile').files[0],'side');
 $('detectAgain').onclick=()=>{if(current().image&&!busy)runDetection(++revision,view)};$('clearPhoto').onclick=reset;
 $('photoFrontView').onclick=()=>switchView('front');$('photoSideView').onclick=()=>switchView('side');$('removeSidePhoto').onclick=removeSide;
 $('useSideDepth').onchange=()=>{enabled();setStatus($('useSideDepth').checked?'Match pose will check calibrated front/side depth.':'Match pose will use only the front photo.')};
 $('sideProfile').onchange=enabled;
 $('confidence').oninput=()=>{$('confidenceValue').textContent=$('confidence').value+'%';draw()};
 $('ghostPhoto').onchange=updateGhost;$('ghostOpacity').oninput=updateGhost;
 $('matchPhoto').onclick=()=>{
  if(!refs.front.data||busy||$('matchPhoto').disabled)return;
  try{let data=refs.front.data,report=null;if($('useSideDepth').checked){const fused=fuseOrthographicPose(data,refs.side.data,{threshold:threshold(),profile:$('sideProfile').value});data=fused.data;report=fused.report;}
   const result=fit(data,{threshold:threshold(),ground:$('groundPose').checked,limitBends:$('limitBends').checked,orientWrists:$('orientWrists').checked});
   const detail=result.changed.length+' joints matched · '+result.skipped.length+' uncertain directions retained'+(result.limited.length?' · '+result.limited.length+' bends limited':'')+(report?' · two views: '+report.matched+'/33 shared points · '+(report.rms*100).toFixed(1)+'% vertical RMS':'');
   setStatus(detail+($('groundPose').checked&&!result.grounded?' · grounding skipped (uncertain feet)':'')+'. Undo reverses the match.');say(detail);
  }catch(e){setStatus(e.message);say(e.message)}
 };
 function openEditor(){if(!current().data||busy||editor.open)return;endDrag();stage.append(canvas);editor.showModal();draw()}
 $('expandPhoto').onclick=openEditor;
 $('manualPhotoPoints').onclick=()=>{
  const ref=current();if(!ref.image||ref.data||busy)return;
  // No detector result: placeholders are not drawn, counted, or used until
  // the artist explicitly places each point. Manual data has no valid
  // monocular depth; the Match gate requires the two-view calibration.
  ref.data={manual:true,aspect:ref.image.width/ref.image.height,scale:2,points:Array.from({length:33},()=>({image:{x:.5,y:.5,z:0},world:{x:0,y:0,z:0},confidence:0,edited:false}))};
  $('twoViewPose').open=true;if(view==='side'||refs.side.data)$('useSideDepth').checked=true;
  enabled();setStatus('Manual landmarks: choose a named point, then tap it in each view. Two calibrated views required.');openEditor();$('photoPoint').value='11';
 };
 $('photoPoint').onchange=()=>{endDrag();draw()};
 $('donePhoto').onclick=closeEditor;editor.addEventListener('close',()=>{if(!editor.open)restoreCanvas()});
 const coords=e=>{let r=canvas.getBoundingClientRect();return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]};
 canvas.onpointerdown=e=>{
  const {data}=current();if(!data||busy||pointer!==null)return;const [x,y]=coords(e);let best=-1,dist=24,rect=canvas.getBoundingClientRect(),direct=editor.open&&$('photoPoint').value!=='';
  if(direct)best=+$('photoPoint').value;
  else data.points.forEach((p,i)=>{if(data.manual&&!p.edited)return;const d=Math.hypot((p.image.x-x)*rect.width,(p.image.y-y)*rect.height);if(d<dist){best=i;dist=d}});
  if(best<0)return;e.preventDefault();active=best;pointer=e.pointerId;canvas.setPointerCapture(pointer);if(direct)editLandmark(data,best,x,y);draw();
 };
 canvas.onpointermove=e=>{if(active===null||pointer!==e.pointerId||!canvas.hasPointerCapture(e.pointerId))return;const [x,y]=coords(e);editLandmark(current().data,active,x,y);draw()};
 canvas.onpointerup=canvas.onpointercancel=e=>{if(pointer!==e.pointerId)return;endDrag();draw()};
 canvas.onlostpointercapture=e=>{if(pointer===e.pointerId){pointer=null;active=null;draw()}};
 return {element:el,clear:reset,loadReference};
}
