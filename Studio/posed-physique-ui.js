import {deviceProfile} from './device-profile.js?v=P61.0';
// P57/P58 experimental guided workflow. It deliberately opens separately
// from the accepted standing photo fit, which is still the default.
import {JOINT_GUIDES,JOINT_LABELS,GUIDE_LINKS,markerConstraints} from './posed-physique-fit.js?v=P60.0';
import {extractMask} from './physique-mask.js?v=P60.0';
import {openMaskEditor} from './physique-mask-editor.js?v=P60.0';
import {openComparison} from './physique-compare-ui.js?v=P60.0';
import {setLocalShape} from './local-shape.js?v=P51.0';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const label=(text,c)=>{const e=el('label',text);e.append(c);return e};
const aria=(e,text)=>{e.setAttribute('aria-label',text);return e};
async function loadPixels(file){
 if(!file||file.size>32*1024*1024)throw Error('Choose an image up to 32 MiB.');
 let image,cleanup=()=>{};
 try{image=await createImageBitmap(file);cleanup=()=>image.close()}
 catch{const u=URL.createObjectURL(file);cleanup=()=>URL.revokeObjectURL(u);try{image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('Could not decode photo. Try JPEG or PNG.'));im.src=u})}catch(error){cleanup();throw error}}
 try{const w=image.width||image.naturalWidth,h=image.height||image.naturalHeight,q=Math.min(1,768/Math.max(w,h)),c=el('canvas');c.width=Math.round(w*q);c.height=Math.round(h*q);if(c.width<64||c.height<64)throw Error('Choose a higher resolution full-body image.');const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,c.width,c.height);return ctx.getImageData(0,0,c.width,c.height)}finally{cleanup()}
}
function frameFor(view,flip){const m=view.mask;return {w:m.w,h:m.h,x0:m.x0,x1:m.x1,y0:m.y0,y1:m.y1,height:m.height,flip}}
function paint(canvas,view,points,predicted=null,active=null,showMask=true){
 const p=view.pixels;if(!p)return;
 if(canvas.width!==p.width||canvas.height!==p.height){canvas.width=p.width;canvas.height=p.height}
 const ctx=canvas.getContext('2d'),{width:w,height:h}=p;
 ctx.putImageData(p,0,0);
 const r=Math.max(6,Math.min(w,h)*.014);
 if(showMask&&view.mask){const m=view.mask.mask;ctx.fillStyle='rgba(94,244,159,.78)';for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const k=y*w+x;if(m[k]&&(!m[k-1]||!m[k+1]||!m[k-w]||!m[k+w]))ctx.fillRect(x,y,1,1)}}
 function line(a,b,color,dashes=false){ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,Math.min(w,h)/300);ctx.setLineDash(dashes?[4,4]:[]);ctx.beginPath();ctx.moveTo(a.x*w,a.y*h);ctx.lineTo(b.x*w,b.y*h);ctx.stroke();ctx.setLineDash([])}
 for(const [a,b] of GUIDE_LINKS){const x=points[JOINT_GUIDES[a]],y=points[JOINT_GUIDES[b]];if(x&&y)line(x,y,'#58d8f6b0')}
 for(const [name,p] of Object.entries(points)){const x=p.x*w,y=p.y*h,q=predicted?.[name],chosen=name===active;if(q){line(p,q,'#ffd58b',true);ctx.beginPath();ctx.arc(q.x*w,q.y*h,r*.8,0,Math.PI*2);ctx.strokeStyle='#85e9ac';ctx.lineWidth=2;ctx.stroke()}
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=chosen?'#ffd58b':'#58d8f6';ctx.fill();ctx.strokeStyle='#18212d';ctx.lineWidth=2;ctx.stroke();ctx.font='bold '+Math.max(11,r*1.45)+'px system-ui';ctx.fillStyle='#18212d';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(JOINT_GUIDES.indexOf(name)+1),x,y);
 }
}
function editGuides(view,onApply,onClose){
 let active=JOINT_GUIDES.find(n=>!view.points[n])??JOINT_GUIDES[0],draft=structuredClone(view.points),pid=null,prior=null,done=false;
 const dialog=el('dialog',null,'mask-editor-dialog');dialog.style.maxWidth='1024px';
 const header=el('h2',view.name+' · joint centres'),toolbar=el('div',null,'mask-editor-bar'),select=aria(el('select'),'Joint centre to place');
 JOINT_GUIDES.forEach((n,i)=>select.append(new Option((i+1)+'. '+JOINT_LABELS[i],n)));select.value=active;
 const next=el('button','Next joint'),remove=el('button','Clear selected'),clear=el('button','Clear all'),status=el('p',''),holder=el('div',null,'mask-editor-holder'),canvas=aria(el('canvas'),view.name+' anatomical landmark canvas');
 canvas.style.width='100%';canvas.style.height='auto';canvas.style.maxHeight='65dvh';canvas.style.objectFit='contain';canvas.style.touchAction='none';
 const apply=el('button','Use landmarks','accent'),cancel=el('button','Cancel'),footer=el('div',null,'mask-editor-footer');
 toolbar.append(label('Select joint, then touch/drag on the image',select),next,remove,clear);holder.append(canvas);footer.append(cancel,apply);dialog.append(header,toolbar,holder,status,footer);
 function draw(){paint(canvas,view,draft,null,active,false);status.textContent=Object.keys(draft).length+' / 12 marked · '+JOINT_LABELS[JOINT_GUIDES.indexOf(active)]+'. Left/right means character’s own side. Skip joints hidden in this view.';remove.disabled=!draft[active]}
 function location(e){const b=canvas.getBoundingClientRect(),scale=Math.min(b.width/canvas.width,b.height/canvas.height),w=canvas.width*scale,h=canvas.height*scale,x=(e.clientX-b.left-(b.width-w)/2)/w,y=(e.clientY-b.top-(b.height-h)/2)/h;return {x:Math.max(0,Math.min(1,x)),y:Math.max(0,Math.min(1,y))}}
 function place(e){draft[active]=location(e);draw()}
 canvas.onpointerdown=e=>{if(pid!==null||e.button!==0&&e.pointerType==='mouse')return;e.preventDefault();pid=e.pointerId;prior=structuredClone(draft);canvas.setPointerCapture(pid);place(e)};
 canvas.onpointermove=e=>{if(e.pointerId===pid){e.preventDefault();place(e)}};
 canvas.onpointerup=e=>{if(e.pointerId===pid){place(e);pid=null;prior=null}};
 const rollback=e=>{if(e.pointerId===pid){draft=prior;pid=null;prior=null;draw()}};
 canvas.onpointercancel=rollback;canvas.onlostpointercapture=rollback;
 select.onchange=()=>{active=select.value;draw()};next.onclick=()=>{active=JOINT_GUIDES[(JOINT_GUIDES.indexOf(active)+1)%JOINT_GUIDES.length];select.value=active;draw()};remove.onclick=()=>{delete draft[active];draw()};clear.onclick=()=>{draft={};draw()};
 function finish(valid){if(done)return;done=true;dialog.close();dialog.remove();if(valid)onApply(draft);onClose()}
 apply.onclick=()=>finish(true);cancel.onclick=()=>finish(false);dialog.oncancel=e=>{e.preventDefault();finish(false)};
 document.body.append(dialog);dialog.showModal();draw();return ()=>finish(false);
}
export function openPosedPhysiqueFit(api){
 const dialog=el('dialog',null,'physique-fit-dialog');dialog.id='posedPhysiqueDialog';
 const title=el('h2','Match physique in current pose · beta'),intro=el('p','Default: fit in your current pose, first align GNM manually or via Photo front + side. Optional: estimate a separate reference-only body pose from all twelve paired joint centres. This never changes the actual scene pose. Use same-character, same stationary pose, roughly orthographic front/side. Head, hand and foot orientation are not inferred by these guides; use current pose for significant twists, hidden or differently posed limbs. All photos stay local. Apply changes physique only and releases active foot locks.'),
 grid=el('div',null,'physique-fit-grid'),settings=el('section',null,'physique-fit-settings'),layout=el('div',null,'physique-fit-main'),status=el('p','Load views and mark joint centres.','fit-status'),controls=el('div',null,'physique-fit-controls');
 status.setAttribute('role','status');
 const height=aria(el('input'),'Known neutral body height (cm)');height.type='number';height.min=60;height.max=260;height.step=.1;height.value=api.height.toFixed(1);
 const side=aria(el('select'),'Posed side facing');side.append(new Option('Facing right','right'),new Option('Facing left','left'));
 const local=aria(el('input'),'Refine stylised local body fields');local.type='checkbox';
 const estimate=aria(el('input'),'Estimate separate reference pose');estimate.type='checkbox';
 const sample=el('button','Try known-pose sample'),differentSample=el('button','Try different-pose sample'),fit=el('button','Fit known-pose physique','accent'),review=el('button','Review full silhouette'),apply=el('button','Apply fitted physique (keep pose)','accent'),close=el('button','Close'),progress=el('progress');progress.max=1;progress.hidden=true;
 const views=[];let busy=false,closed=false,generation=0,worker=null,result=null,closeEditor=null,closeComparison=null;
 function setStatus(text){status.textContent=text}
 function payload(){return {identity:api.identity,rotations:api.rotations,height:Number(height.value)/100,localRefine:local.checked,estimatePose:estimate.checked,views:views.map((v,i)=>({frame:frameFor(v,i===1&&side.value==='left'),mask:v.mask.mask,points:v.points}))}}
 function ready(){if(!views.every(v=>v.mask))return false;const cm=Number(height.value);if(!Number.isFinite(cm)||cm<60||cm>260)return false;try{markerConstraints(payload().views);if(estimate.checked&&!views.every(v=>JOINT_GUIDES.every(n=>v.points[n])))return false;return true}catch{return false}}
 function controlsState(){fit.disabled=busy||!ready();sample.disabled=differentSample.disabled=busy;height.disabled=side.disabled=local.disabled=estimate.disabled=busy;review.disabled=busy||!result?.comparisons;apply.disabled=busy||!result?.acceptable;close.textContent=busy?'Cancel fit / close':'Close';progress.hidden=!busy;for(const v of views){for(const x of v.inputs)x.disabled=busy;v.mode.disabled=busy||!v.pixels;v.guide.disabled=busy||!v.pixels;v.editMask.disabled=busy||!v.pixels;v.info.textContent=v.mask?'Silhouette ready · '+Object.keys(v.points).length+' / 12 marked':v.pixels?'No usable silhouette; choose background mode or paint it.':'Choose a complete photo.'}}
 function invalidate(){result=null;controlsState();views.forEach((v,i)=>paint(v.canvas,v,v.points));if(views.every(v=>v.mask)){try{markerConstraints(payload().views);if(estimate.checked&&!views.every(v=>JOINT_GUIDES.every(n=>v.points[n])))throw Error('Reference pose estimation needs all twelve matching body joint centres in both views. If hidden, use current pose.');setStatus('Joint guides calibrated. Fit when ready.')}catch(e){setStatus(e.message)}}}
 function remask(v){v.mask=null;if(v.pixels)try{v.mask=extractMask(v.pixels.data,v.pixels.width,v.pixels.height,38,v.mode.value)}catch(e){setStatus(v.name+': '+e.message)}invalidate()}
 for(const [index,name] of ['Front','Side'].entries()){
  const card=el('section',null,'physique-fit-card'),canvas=aria(el('canvas'),name+' posed reference preview'),info=el('p'),picks=el('div',null,'fit-picks'),mode=aria(el('select'),name+' posed background'),guide=el('button','Edit '+name.toLowerCase()+' joint centres'),editMask=el('button','Edit '+name.toLowerCase()+' silhouette'),buttons=el('div',null,'fit-mask-tools'),inputs=[];
  canvas.width=canvas.height=260;canvas.style.height='28dvh';canvas.style.objectFit='contain';canvas.style.background='#151b23';
  mode.append(new Option('Auto background','auto'),new Option('Plain background','plain'),new Option('Light figure · shaded','light'),new Option('Dark figure · shaded','dark'),new Option('Textured studio photo','texture'));
  const view={index,name,card,canvas,info,mode,guide,editMask,inputs,pixels:null,mask:null,points:{},token:0};
  for(const [source,accept] of [['Photos','image/*'],['Files',null]]){const input=el('input');input.type='file';if(accept)input.accept=accept;input.setAttribute('aria-label',name+' posed '+source);const l=label(name+' '+source,input);l.className='fit-pick';picks.append(l);inputs.push(input);
   input.onchange=async()=>{const f=input.files?.[0];if(!f||busy||closed)return;const tok=++view.token;try{const pixels=await loadPixels(f);if(closed||busy||tok!==view.token)return;view.pixels=pixels;view.points={};remask(view)}catch(e){if(!closed)setStatus(e.message)}finally{input.value=''}}
  }
  mode.onchange=()=>remask(view);guide.onclick=()=>{if(busy||!view.pixels||closeEditor)return;closeEditor=editGuides(view,points=>{view.points=points;invalidate()},()=>{closeEditor=null})};editMask.onclick=()=>{if(busy||!view.pixels||closeEditor)return;closeEditor=openMaskEditor({name:view.name,pixels:view.pixels,mask:view.mask,onApply:m=>{view.mask=m;invalidate()},onClose:()=>{closeEditor=null}})};
  buttons.append(editMask,guide);card.append(el('h3',name+' of same pose'),canvas,picks,mode,buttons,info);grid.append(card);views.push(view);
 }
 function resetWorker(){worker?.terminate();worker=null;busy=false;controlsState()}
 function run(mode){
  if(busy||closed)return;if(mode==='fit'&&!ready())return;
  result=null;busy=true;const token=++generation,timing=mode==='fit'?deviceProfile.begin('Match posed physique',estimate.checked?'Estimate reference pose':'Current pose'):null;controlsState();progress.removeAttribute('value');setStatus(mode!=='fit'?'Creating actual GNM sample…':'Starting locally verified fit…');
  try{worker=new Worker(new URL('./posed-physique-worker.js?v=P60.0',import.meta.url),{type:'module'});worker.onmessage=e=>{
   if(closed||token!==generation)return;const d=e.data;if(d.stage){setStatus(d.stage);if(Number.isFinite(d.progress))progress.value=d.progress;return}
   resetWorker();deviceProfile.end(timing,!!d.result&&!d.error);if(d.error){setStatus(d.error+' Nothing changed.');return}
   if(d.sample){for(const [i,x] of d.sample.samples.entries()){const v=views[i],{frame,mask}=x,p=new ImageData(frame.w,frame.h);for(let j=0;j<mask.length;j++)p.data.set(mask[j]?[87,156,169,255]:[31,40,52,255],j*4);
     v.pixels=p;v.mask={...frame,mask,width:frame.x1-frame.x0+1};v.points=x.points;v.mode.value='auto';v.token++}
    side.value='right';estimate.checked=!!d.sample.differentPose;height.value=(d.sample.height*100).toFixed(1);invalidate();setStatus(d.sample.differentPose?'Real GNM sample in different '+d.sample.differentPose+' pose, independently of your scene. Estimate reference pose is enabled.':'Real GNM sample in current frozen pose, with known generated joint centres. Edit any guide or Fit.');return}
   result=d.result;const b=result.before,a=result.after,pct=v=>(100*v).toFixed(2)+'%',over=v=>v.map(x=>(100*x).toFixed(1)+'%').join(' / ');
   setStatus((result.referenceEstimate?'Estimated reference-only pose frozen. ':'')+'Outline '+pct(b.outlineRMS)+' → '+pct(a.outlineRMS)+' · landmarks '+pct(b.landmarkRMS)+' → '+pct(a.landmarkRMS)+' · complete front/side overlap '+over(b.overlap)+' → '+over(a.overlap)+'. Neutral height residual '+(100*a.heightError).toFixed(1)+' cm. '+result.localNote+' '+(result.acceptable?'Validated candidate; review then Apply.':'Not safe to apply. Align the current pose more closely, correct guides/masks or improve the reference angles.'));
   views.forEach((v,i)=>paint(v.canvas,v,v.points,result.points[i]));controlsState();
  };worker.onerror=e=>{if(!closed&&token===generation){resetWorker();deviceProfile.end(timing,false);setStatus('Fit worker failed: '+e.message)}};
  worker.postMessage(mode!=='fit'?{sample:true,differentPose:mode==='different',identity:api.identity,rotations:api.rotations}:payload());
  }catch(e){resetWorker();deviceProfile.end(timing,false);setStatus(e.message)}
 }
 sample.onclick=()=>run('sample');differentSample.onclick=()=>run('different');fit.onclick=()=>run('fit');height.onchange=side.onchange=local.onchange=estimate.onchange=invalidate;
 review.onclick=()=>{if(!result?.comparisons||busy||closeComparison)return;closeComparison=openComparison({views,comparisons:result.comparisons,onClose:()=>{closeComparison=null}})};
 function finish(){if(closed)return;closed=true;generation++;worker?.terminate();closeEditor?.();closeComparison?.();dialog.close();dialog.remove()}
 close.onclick=finish;dialog.oncancel=e=>{e.preventDefault();finish()};
 apply.onclick=()=>{if(!result?.acceptable||busy)return;const id=setLocalShape(Float32Array.from(result.identity),result.localShape);finish();api.apply(id)};
 controls.append(label('Known neutral body height (cm), not height of posed silhouette',height),label('Side direction',side),label('Estimate reference pose (both views fully marked)',estimate),label('Optional guarded stylised local body refinement',local));
 settings.append(sample,differentSample,controls,fit,review,apply,progress,status,close);layout.append(grid,settings);dialog.append(title,intro,layout);document.body.append(dialog);dialog.showModal();controlsState();return finish;
}
