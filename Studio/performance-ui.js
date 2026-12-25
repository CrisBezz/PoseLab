import {createVideoDetector,checkedBytes} from './performance-detector.js?v=P3.0';
import {observeFace,selectedHands,canFreezeTimed} from './performance-pose.js?v=P5.1';
const BINDING_SHA='5017504c8aa4d6fdcae8ed7dc6004d6fe49401b8f639541b8e03479ee073402b';
const bodyLinks=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[27,31],[24,26],[26,28],[28,32]];
const handLinks=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[17,0]];
export function createPerformanceUI({begin,sample,finish,prepareFace,neutralFace,say}){
 const el=document.createElement('section');el.className='capture-controls';
 el.innerHTML=`<h3>Performance capture</h3>
 <p>Pose your existing character from your camera or a local video. Nothing is uploaded. Choose one channel for best responsiveness or combine them.</p>
 <div class="capture-channels">
 <label><input type="checkbox" id="captureBody" checked> Body</label>
 <label><input type="checkbox" id="captureFace"> Face</label>
 <label><input type="checkbox" id="captureHands"> Hands</label></div>
 <label class="row" id="handSideRow" hidden><span>Track hands</span><select id="captureHandSide" aria-label="Hands to track"><option value="both">Both</option><option value="left">Left only</option><option value="right">Right only</option></select></label>
 <label class="row"><span>Camera</span><select id="cameraFacing" aria-label="Camera facing"><option value="user">Front</option><option value="environment">Rear</option></select></label>
 <div class="preset"><button id="startCamera" class="accent">Start camera</button><button id="chooseVideo">Choose video</button></div>
 <input type="file" id="captureFile" accept="video/*" hidden>
 <div id="captureStatus" class="photo-status" role="status">Ready to capture.</div>
 <div id="captureActions" hidden><label class="row" id="captureTimerRow" hidden><span>Capture timer</span><select id="captureTimer" aria-label="Capture timer"><option value="0">Off</option><option value="3">3 sec</option><option value="5">5 sec</option><option value="10">10 sec</option><option value="15">15 sec</option><option value="30">30 sec</option></select></label><button class="wide accent" id="freezeCapture" disabled>Freeze pose / keep snapshot</button><div class="preset"><button id="pauseCapture">Pause input</button><button id="cancelCapture">Cancel capture</button></div></div>
 <div id="capturePreview" hidden><video id="captureVideo" muted playsinline preload="auto"></video><canvas id="captureOverlay"></canvas></div>
 <div id="captureRunning" hidden>
 <p id="captureCounts" aria-live="off">Waiting for landmarks…</p>
 <label class="row"><span>Smoothing</span><output id="captureSmoothValue">65%</output></label>
 <input id="captureSmooth" type="range" min="0" max="90" value="65" step="5" aria-label="Capture smoothing">
 <label class="row"><span>Target scan rate</span><select id="captureRate" aria-label="Target scan rate"><option value="4">4 / sec</option><option value="8" selected>8 / sec</option><option value="12">12 / sec</option></select></label>
 <label class="row"><span>Ground body</span><input id="captureGround" type="checkbox" checked></label>
 <div id="faceCaptureOptions" hidden><p>Face: look forward with a relaxed expression, then tap Calibrate neutral. Facial motion is approximate and uses the actual 13 GNM eye / lower-face basis channels.</p><button class="wide" id="calibrateFace" disabled>Calibrate neutral</button><label class="row"><span>Track gaze / eyes</span><input id="captureEyes" type="checkbox" checked></label><label class="row"><span>Expression strength</span><output id="captureStrengthValue">100%</output></label><input type="range" id="captureStrength" min="25" max="180" step="5" value="100" aria-label="Expression strength"></div>
 <div id="videoTimeRow" hidden><label class="row"><span>Video position</span><output id="captureTimeValue"></output></label><input id="captureTime" type="range" aria-label="Video position" min="0" max="1" step=".02" value="0"></div>
 <p>Freeze keeps the captured sculpt as one Undo step and stops the camera. Afterwards use Pose, Detail, Save or Export to Nomad.</p>
 </div>`;
 const $=id=>el.querySelector('#'+id),video=$('captureVideo'),overlay=$('captureOverlay'),ctx=overlay.getContext('2d');
 const countdown=document.getElementById('captureCountdown');
 const input=document.createElement('canvas'),inputCtx=input.getContext('2d',{alpha:false});
 let generation=0,active=false,starting=false,stream=null,url=null,engines={},raf=0,paused=false,lastTime=-1,lastScan=0,faceFit=null,neutral=null,lastFace=null,lastFrame=0,applied=false,sourceKind=null,sourceChoices=[],handSide='both',deadline=null,resultNotice=0;
 const channels=()=>['body','face','hands'].filter(n=>$('capture'+n[0].toUpperCase()+n.slice(1)).checked);
 const status=s=>$('captureStatus').textContent=s;
 const known=()=>active||starting;
 const seconds=()=>sourceKind==='camera'?+$('captureTimer').value:0;
 function updateFreeze(){
  $('freezeCapture').textContent=deadline!==null?'Cancel countdown':seconds()>0?'Start '+seconds()+'s countdown':'Freeze pose / keep snapshot';
  $('freezeCapture').disabled=!active||(deadline===null&&(seconds()>0?paused:!applied));
  $('captureTimer').disabled=deadline!==null;
 }
 function clearCountdown(){clearTimeout(resultNotice);resultNotice=0;deadline=null;countdown.hidden=true;countdown.replaceChildren();updateFreeze()}
 function showTimerResult(title,tip){
  clearTimeout(resultNotice);const h=document.createElement('strong'),p=document.createElement('span');h.textContent=title;p.textContent=tip;countdown.replaceChildren(h,p);countdown.hidden=false;
  resultNotice=setTimeout(()=>{if(deadline===null){countdown.hidden=true;countdown.replaceChildren()}resultNotice=0},3200);
 }
 function showCountdown(remaining){
  const text=remaining>0?String(Math.ceil(remaining/1000)):'Hold pose';
  if(countdown.firstChild?.textContent===text)return;
  const number=document.createElement('strong'),tip=document.createElement('span');
  number.textContent=text;tip.textContent=remaining>0?'Strike your pose':'Waiting for selected landmarks';
  countdown.replaceChildren(number,tip);countdown.hidden=false;
 }
 function armCountdown(){
  if(!active||paused||!seconds())return;
  clearCountdown();deadline=performance.now()+seconds()*1000;showCountdown(seconds()*1000);updateFreeze();
  status('Countdown started. Move into frame and hold your pose.');
 }

 function controls(){
  for(const id of ['captureBody','captureFace','captureHands','captureHandSide','cameraFacing','startCamera','chooseVideo'])$(id).disabled=known();
  $('captureRunning').hidden=!known();$('captureActions').hidden=!known();$('capturePreview').hidden=!known();
  $('faceCaptureOptions').hidden=!sourceChoices.includes('face');$('videoTimeRow').hidden=sourceKind!=='file';
  $('handSideRow').hidden=!$('captureHands').checked;$('captureTimerRow').hidden=sourceKind!=='camera';updateFreeze();$('pauseCapture').disabled=!active;
  $('calibrateFace').disabled=!active||!lastFace;
 }
 function release(){
  cancelAnimationFrame(raf);raf=0;video.pause();if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
  video.srcObject=null;video.removeAttribute('src');video.load();if(url)URL.revokeObjectURL(url);url=null;
  for(const e of Object.values(engines))try{e.close()}catch{}engines={};ctx.clearRect(0,0,overlay.width,overlay.height);input.width=input.height=1;overlay.width=overlay.height=1;
  clearCountdown();faceFit=neutral=lastFace=null;lastTime=-1;lastScan=0;lastFrame=0;paused=false;sourceKind=null;sourceChoices=[];$('pauseCapture').textContent='Pause input';
 }
 function stop(keep=true,reason){
  if(!known()){clearCountdown();return}
  const had=active,retained=keep&&applied&&deadline===null;
  generation++;active=starting=false;release();if(had)finish(retained);applied=false;controls();
  status(reason|| (retained?'Pose frozen. Save or export the snapshot, or refine it in Pose / Detail.':'Capture closed; original character restored.'));
 }
 async function start(kind,file){
  if(known())return;
  clearCountdown();const choice=channels();if(!choice.length){status('Select Body, Face or Hands first.');return}
  if(kind==='file'&&(!file||!file.type.startsWith('video/'))){status('Choose a browser-supported video file.');return}
  const my=++generation;starting=true;sourceChoices=choice;sourceKind=kind;handSide=$('captureHandSide').value;applied=false;$('captureCounts').textContent='Waiting for landmarks…';$('calibrateFace').textContent='Calibrate neutral';controls();status('Preparing local capture…');
  try{
   if(kind==='camera'){
    if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera requires a secure browser page and permission.');
    const obtained=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:$('cameraFacing').value},width:{ideal:640},height:{ideal:480}}});
    if(my!==generation){obtained.getTracks().forEach(t=>t.stop());return}
    stream=obtained;video.srcObject=stream;stream.getVideoTracks().forEach(t=>t.addEventListener('ended',()=>{if(my===generation)stop(true,deadline!==null?'Camera disconnected during countdown; original pose restored.':'Camera disconnected; last captured pose kept if available.')}));video.loop=false;await video.play();if(my!==generation)return;
   }else{url=URL.createObjectURL(file);video.src=url;video.loop=false}
   // Decode a frame without starting playback during model downloads.
   await new Promise((resolve,reject)=>{
    if(video.readyState>=2){resolve();return}
    let id=setTimeout(()=>done(Error('Video could not be decoded.')),12000);
    function done(error){clearTimeout(id);video.removeEventListener('loadeddata',ready);video.removeEventListener('error',fail);error?reject(error):resolve()}
    function ready(){done()}function fail(){done(Error('Video format not supported. Try MP4.'))}
    video.addEventListener('loadeddata',ready,{once:true});video.addEventListener('error',fail,{once:true});
   });if(my!==generation)return;
   for(const channel of choice){
    status('Loading '+channel+' model locally…');const engine=await createVideoDetector(channel);
    if(my!==generation){engine.close();return}engines[channel]=engine;
   }
   if(choice.includes('face')){
    const bytes=await checkedBytes(new URL('./assets/face-binding.json',import.meta.url),BINDING_SHA);
    if(my!==generation)return;faceFit=prepareFace(JSON.parse(new TextDecoder().decode(bytes)));
   }
   if(my!==generation)return;
   begin();starting=false;active=true;controls();
   if(kind==='file'){$('captureTime').max=Number.isFinite(video.duration)?video.duration:1;video.currentTime=0}
   await video.play();if(my!==generation)return;
   status('Capturing locally. '+(choice.includes('face')?'Calibrate a relaxed face for expression transfer.':'Freeze when the pose looks right.'));
   raf=requestAnimationFrame(tick);
  }catch(e){if(my===generation){stop(false,'Capture unavailable: '+(e.message||e.name));say('Capture unavailable; original character unchanged.');}}
 }
 function paint(result){
  const w=input.width,h=input.height;if(!w||!h)return;
  if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h}
  ctx.clearRect(0,0,w,h);ctx.lineWidth=Math.max(1,w/320);
  function landmarks(points,links,color,rad){
   if(!points)return;ctx.strokeStyle=color;ctx.fillStyle=color;
   for(const [a,b] of links){if(!points[a]||!points[b])continue;ctx.beginPath();ctx.moveTo(points[a].x*w,points[a].y*h);ctx.lineTo(points[b].x*w,points[b].y*h);ctx.stroke()}
   for(const p of points){if((p.visibility??1)<.4)continue;ctx.beginPath();ctx.arc(p.x*w,p.y*h,rad,0,Math.PI*2);ctx.fill()}
  }
  landmarks(result.body?.landmarks?.[0],bodyLinks,'#63d4ff',Math.max(2,w/180));for(const hand of selectedHands(result.hands,result.body,handSide))landmarks(hand.image,handLinks,hand.side==='left'?'#ffc16e':'#9cdb8e',Math.max(1.5,w/240));
  landmarks(result.face?.faceLandmarks?.[0],[],'#62e6a0',Math.max(.8,w/500));
 }
 function tick(now){
  if(!active)return;
  raf=requestAnimationFrame(tick);
  if(deadline!==null){
   if(now>deadline+5000){clearCountdown();showTimerResult('Try again','No confident pose captured');status('Timer expired without confident selected landmarks. Capture is still live.');return}
   showCountdown(deadline-now);
  }
  const timerDue=deadline!==null&&now>=deadline;
  const seeking=video.seeking||video.readyState<2;
  if(seeking||video.currentTime===lastTime||now-lastScan<1000/+$('captureRate').value)return;
  lastTime=video.currentTime;lastScan=now;
  try{
   const scale=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight)),w=Math.max(1,Math.round(video.videoWidth*scale)),h=Math.max(1,Math.round(video.videoHeight*scale));
   if(input.width!==w||input.height!==h){input.width=w;input.height=h}inputCtx.drawImage(video,0,0,w,h);
   const result={};for(const [n,engine] of Object.entries(engines))result[n]=engine.detectForVideo(input,now);
   const aspect=w/h;lastFace=faceFit?observeFace(result.face,aspect,faceFit.ids):null;
   $('calibrateFace').disabled=!lastFace||!active;
   const alpha=paused?1:1-(+$('captureSmooth').value/100),info=sample(result,{aspect,threshold:.55,ground:$('captureGround').checked,alpha,faceFit,neutral,handSide,expressionStrength:+$('captureStrength').value/100,trackEyes:$('captureEyes').checked,snapWhen:stats=>timerDue&&canFreezeTimed(stats,sourceChoices,handSide)});
   const tracked=info.body>0||info.hands>0||info.face;applied||=tracked;updateFreeze();
   const elapsed=Math.max(1,performance.now()-now),fps=lastFrame?Math.round(1000/(now-lastFrame)):0;lastFrame=now;
   $('captureCounts').textContent='Body '+info.body+' joints · '+info.hands+' hand(s)'+(info.handSides?.length?' ('+info.handSides.join(', ')+')':'')+' · '+(lastFace?(neutral?(info.expression?'face calibrated':'head tracked'):'face ready to calibrate'):'no face')+(info.eyes?' · '+info.eyes+' eyes':'')+' · '+(fps||'—')+' scans/s';
   if(timerDue&&canFreezeTimed(info,sourceChoices,handSide)){clearCountdown();stop(true,'Timed pose captured. Camera stopped. Save, refine or export your snapshot.');showTimerResult('Captured!','Pose frozen • camera stopped');return}
   if(deadline!==null){status(timerDue?'Hold the pose. Waiting for confident selected landmarks…':'Countdown running. Strike your pose.')}
   else if(!tracked&&!lastFace)status('No confident landmarks. Holding the last valid pose.');
   else if(tracked)status('Local tracking · '+Math.round(elapsed)+' ms scan'+(paused?' · paused input':''));
   paint(result);
   if(sourceKind==='file'){$('captureTime').value=video.currentTime;$('captureTimeValue').textContent=video.currentTime.toFixed(1)+' s'}
  }catch(e){stop(true,'Capture stopped: '+(e.message||e.name)+(deadline!==null?'; countdown cancelled, original pose restored.':''))}
 }
 $('startCamera').onclick=()=>start('camera');$('chooseVideo').onclick=()=>$('captureFile').click();
 $('captureFile').onchange=e=>{let f=e.target.files[0];e.target.value='';if(f)start('file',f)};
 $('captureHands').onchange=controls;
 $('captureTimer').onchange=updateFreeze;
 $('cancelCapture').onclick=()=>stop(false);$('freezeCapture').onclick=()=>{
  if(deadline!==null){clearCountdown();status('Countdown cancelled; capture is still live.');return}
  if(seconds()>0){armCountdown();return}stop(true);
 };
 $('calibrateFace').onclick=()=>{if(!lastFace||!active)return;neutral=neutralFace(lastFace);status('Neutral calibrated. Move your face or head.');$('calibrateFace').textContent='Recalibrate neutral';lastTime=-1};
 $('captureSmooth').oninput=()=>$('captureSmoothValue').textContent=$('captureSmooth').value+'%';
 $('captureStrength').oninput=()=>$('captureStrengthValue').textContent=$('captureStrength').value+'%';
 $('pauseCapture').onclick=async()=>{if(!active)return;
  if(!paused){clearCountdown();video.pause();paused=true;updateFreeze();$('pauseCapture').textContent='Resume input';status('Input paused. Freeze or scrub the local video.')}
  else{if(video.ended)video.currentTime=0;try{await video.play();paused=false;updateFreeze();$('pauseCapture').textContent='Pause input'}catch(e){status(e.message)}}
 };
 $('captureTime').oninput=()=>{if(active&&sourceKind==='file'){video.pause();paused=true;$('pauseCapture').textContent='Resume input';lastFace=null;$('calibrateFace').disabled=true;video.currentTime=+$('captureTime').value;lastTime=-1}};
 video.addEventListener('ended',()=>{if(active&&sourceKind==='file'){paused=true;$('pauseCapture').textContent='Replay video';status('Video ended. Freeze, scrub or replay.')}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&known())stop(true,deadline!==null?'Countdown cancelled when PoseLab went into the background; original pose restored.':'Capture stopped when PoseLab went into the background.')});
 window.addEventListener('pagehide',()=>stop(false));controls();
 return {element:el,stop,isActive:known};
}
