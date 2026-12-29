import {deviceProfile} from './device-profile.js?v=P61.0';
import {setLocalShape} from './local-shape.js?v=P51.0';
import {extractMask,maskFeatures,detectSideDirection} from './physique-mask.js?v=P62.0';
import {ROWS} from './physique-fit.js?v=P62.0';
import {frontRegionConstraints} from './physique-regions.js?v=P60.0';
import {openMaskEditor} from './physique-mask-editor.js?v=P62.0';
import {encodeReferenceSet,readReferenceSet} from './reference-set.js?v=P62.0';
import {openComparison} from './physique-compare-ui.js?v=P60.0';
import {openTurnaroundSheet} from './turnaround-sheet-ui.js?v=P44.0';
import {validateFitFocus,validateFitFocuses,rowConfidence} from './physique-focus.js?v=P60.0';
import {alignmentForMask} from './physique-alignment.js?v=P60.0';
import {createViewCalibration} from './physique-alignment-ui.js?v=P60.0';
import {LOCAL_REGIONS,validateLocalRegions,localRegionNames} from './local-refinement-regions.js?v=P60.0';
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
async function imagePixels(file,maxSide=768){
 if(!file||file.size>32*1024*1024)throw Error('Choose a photo up to 32 MiB.');
 let image,cleanup=()=>{};try{image=await createImageBitmap(file);cleanup=()=>image.close()}catch{const src=URL.createObjectURL(file);cleanup=()=>URL.revokeObjectURL(src);try{image=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('Could not decode this photo. Try JPEG or PNG.'));i.src=src})}catch(e){cleanup();throw e}}
 try{const w=image.width||image.naturalWidth,h=image.height||image.naturalHeight,scale=Math.min(1,maxSide/Math.max(w,h));const c=el('canvas');c.width=Math.round(w*scale);c.height=Math.round(h*scale);const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0,c.width,c.height);return x.getImageData(0,0,c.width,c.height)}finally{cleanup()}
}
export function openPhysiqueFit(api){
 const artist=api.artist,allowLocal=!artist&&api.allowLocal!==false;
 const dialog=el('dialog',null,'physique-fit-dialog'),title=el('h2',artist?'Match artist blend · beta':'Match physique · beta');dialog.append(title,el('p',artist?'Choose complete front and side or extra orthographic views in the same upright stance as your authored sculpt endpoints. The fitter searches only the bounded artist blend weights, registered by height; it will not warp vertices, infer a new pose or make a new identity. No photos leave this device.':'Choose complete, same-character standing turnarounds at a consistent stance. Front and side are required; add up to two calibrated extra angles. Auto handles transparent PNGs, plain backgrounds and some soft-shaded studio backdrops. For patterned clothing or textured characters against a smooth backdrop, choose Textured studio photo for that view. Transparent cutouts may be tightly trimmed; check that the whole figure is present. Auto standing suits relaxed upright images; select T- or A-pose for exact matching turnarounds. Fit physique first, pose separately. No photos leave this device.'));
 const grid=el('div',null,'physique-fit-grid'),views=[],activeViews=()=>views.filter(v=>v.enabled),status=el('p');status.setAttribute('role','status');status.className='fit-status';let worker=null,result=null,busy=false,closed=false,generation=0,pendingLoads=0,closeEditor=null,closeComparison=null;
 const controls=el('div',null,'physique-fit-controls');
 const pose=el('select');pose.setAttribute('aria-label','Reference pose');pose.append(new Option('T-pose (arms horizontal)','tpose'),new Option('A-pose (arms angled down)','apose'),new Option('Auto standing (estimate symmetric stance)','standing'));pose.value='standing';
 const side=el('select');side.setAttribute('aria-label','Side reference direction');side.append(new Option('Auto · estimate from feet','auto'),new Option('Facing right','right'),new Option('Facing left','left'));
 const sideHint=el('p','Load a side reference for direction estimation.','fit-side-hint');sideHint.setAttribute('aria-live','polite');const sideDirection=()=>side.value==='auto'?detectSideDirection(views[1]?.mask):side.value;
 function refreshSideHint(){const direction=sideDirection();sideHint.textContent=side.value==='auto'?(direction?'Estimated facing '+direction+'. Override if incorrect.':'Direction uncertain; choose Facing left or right if needed.'):'Facing '+direction+' (manual).'}
 const cameraRefine=el('input');cameraRefine.type='checkbox';cameraRefine.setAttribute('aria-label','Refine camera angles');
 const localRefine=el('input');localRefine.type='checkbox';localRefine.checked=allowLocal&&api.replaceLocal===true;localRefine.setAttribute('aria-label','Refine with local body sculpt');
 // The global realistic fit remains unchanged. Only these local field
 // groups can subsequently move relative to that fitted normal body.
 const localSelection=el('fieldset',null,'fit-local-regions fit-focus-bands'),localGroupInputs=new Map();
 localSelection.append(el('legend','Local refine regions'));
 const localGroups=()=>validateLocalRegions([...localGroupInputs].filter(([,c])=>c.checked).map(([id])=>id));
 const resetLocalGroups=(saved=null)=>{const groups=validateLocalRegions(saved);for(const [id,c] of localGroupInputs)c.checked=!groups||groups.includes(id)};
 for(const g of LOCAL_REGIONS){
  const input=el('input');input.type='checkbox';input.checked=true;input.setAttribute('aria-label','Refine '+g.id);
  const tag=el('label',g.label,'fit-camera-toggle');tag.append(input);localSelection.append(tag);localGroupInputs.set(g.id,input);
  input.onchange=()=>{if(![...localGroupInputs.values()].some(c=>c.checked)){input.checked=true;setStatus('Choose at least one region for local refinement. Switch local refinement OFF to fit normally.');return}invalidate();setStatus('Local refinement regions changed. Fit again.')};
 }
 localSelection.append(el('small','Only selected feathered local fields change after the global GNM fit. Unselected fields stay zero; adjacent soft edges can overlap.','fit-side-hint'));
 function updateLocalGroups(){localSelection.hidden=!allowLocal||!localRefine.checked;for(const c of localGroupInputs.values())c.disabled=busy||localSelection.hidden}
 const bodyFocus=el('input');bodyFocus.type='checkbox';bodyFocus.setAttribute('aria-label','Prioritise body silhouette');
 const focusTop=el('input'),focusBottom=el('input'),focusTopText=el('span'),focusBottomText=el('span');
 for(const [c,max,value,name] of [[focusTop,25,20,'Hair confidence band'],[focusBottom,20,12,'Footwear confidence band']]){c.type='range';c.min=0;c.max=max;c.step=1;c.value=value;c.setAttribute('aria-label',name)}
 const focus=()=>!artist&&bodyFocus.checked?validateFitFocus({top:+focusTop.value,bottom:+focusBottom.value}):null;
 const viewGuides=v=>artist?null:v.calibration?.guides()??null;
 const effectiveFocus=v=>{const override=artist?null:v.calibration?.focusOverride();return override==null?focus():validateFitFocus(override)};
 const fitFocus=()=>activeViews().some(v=>!artist&&v.calibration?.focusOverride()!=null)?validateFitFocuses(activeViews().map(effectiveFocus),activeViews().length):focus();
 function updateFocus(){focusTopText.textContent='Top '+focusTop.value+'%';focusBottomText.textContent='Bottom '+focusBottom.value+'%';focusBands.hidden=!bodyFocus.checked||!!artist;focusTop.disabled=focusBottom.disabled=busy||!bodyFocus.checked||!!artist}
 const regionRefine=el('input');regionRefine.type='checkbox';regionRefine.setAttribute('aria-label','Fit anatomical limb gaps');const regionHint=el('p','Fit limb gaps when the front silhouette clearly separates them.','fit-side-hint');const constraints=()=>views[0]?.mask?frontRegionConstraints(views[0].mask,ROWS,viewGuides(views[0])).filter(r=>rowConfidence(ROWS[r.row],effectiveFocus(views[0]))>=.9):[];function updateRegionHint(){const n=constraints().length;regionRefine.disabled=!!artist||busy||n<12;regionHint.textContent=n>=12?n+' visible torso/limb spans. Optional detailed fit.':'Not enough separated limb spans in this front view.'}
 const height=el('input');height.type='number';height.min=60;height.max=260;height.step=.1;height.value=api.height.toFixed(1);height.setAttribute('aria-label','Character height (cm)');
 const sample=el('button','Try sample turnaround'),relaxed=el('button','Try relaxed standing sample'),multiSample=el('button','Try four-view sample'),offsetSample=el('button','Try angled camera sample'),localSample=el('button','Try local sculpt sample'),focusSample=el('button','Try accessory sample'),addView=el('button','+ Add reference view');const fitButton=el('button','Fit physique','accent'),apply=el('button','Apply fitted physique','accent'),applyStance=el('button','Apply shape + reference stance'),applyPhoto=el('button','Apply shape → Photo pose'),close=el('button','Close'),progress=el('progress');progress.hidden=true;progress.max=1;apply.disabled=applyStance.disabled=applyPhoto.disabled=true;fitButton.disabled=true;
 const review=el('button','Review full silhouette');review.disabled=true;review.onclick=()=>{if(busy||!result?.comparison||closeComparison)return;closeComparison=openComparison({views:activeViews(),comparisons:result.comparison,focus:result.focus,guides:activeViews().map(viewGuides),onClose:()=>{closeComparison=null}})};
 const preview=el('button','Preview fitted physique in 3D','accent');preview.disabled=true;preview.hidden=!!artist||!api.preview;
 const setStatus=t=>status.textContent=t;
 const referenceActions=el('div',null,'fit-reference-actions'),saveRefs=el('button','Save references'),openRefs=el('input'),openRefsLabel=el('label','Open references','fit-pick');openRefs.type='file';openRefs.setAttribute('aria-label','Open reference set');openRefsLabel.append(openRefs);saveRefs.disabled=true;referenceActions.append(saveRefs,openRefsLabel);
 const sheetInputs=[];
 for(const [label,accept] of [['Sheet · Photos','image/*'],['Sheet · Files',null]]){
  const l=el('label',label,'fit-pick'),input=el('input');input.type='file';if(accept)input.accept=accept;input.setAttribute('aria-label',label);l.append(input);referenceActions.append(l);sheetInputs.push(input);
  input.onchange=async()=>{const f=input.files?.[0];if(!f||busy||pendingLoads||closeEditor||closeComparison)return;const ready=!apply.disabled,priorStatus=status.textContent;let applied=false;setBusy(true);setStatus('Opening local turnaround sheet…');
   try{const pixels=await imagePixels(f,2048);if(closed)return;restoreButtons(ready);setStatus('Choose a crop for each reference view.');
    closeEditor=openTurnaroundSheet({pixels,onClose:()=>{closeEditor=null;if(!applied&&!closed)setStatus(priorStatus)},onApply:items=>{if(closed)return;applied=true;for(const {index,pixels} of items){const v=views[index];v.enabled=true;v.card.hidden=false;v.pixels=pixels;v.serial++;v.calibration?.setValues();remask(v)}syncAdd();invalidate();setStatus('Assigned '+items.length+' turnaround crops. Check silhouettes and set side direction or view angles.') }});
   }catch(e){if(!closed){restoreButtons(ready);setStatus(e.message)}}finally{input.value=''}
  };
 }

 function invalidate(){result=null;review.disabled=preview.disabled=true;apply.disabled=applyStance.disabled=applyPhoto.disabled=true;refreshSideHint();updateLocalGroups();updateFocus();updateRegionHint();for(const v of views){v.calibration?.updateDisabled(!busy&&!pendingLoads&&!!v.mask);draw(v)}fitButton.disabled=busy||pendingLoads>0||!activeViews().every(v=>v.mask)}
 function label(t,c){const l=el('label',t);l.append(c);return l}
 const cameraLabel=label('Refine camera angles ±15°',cameraRefine);cameraLabel.className='fit-camera-toggle';const regionLabel=label('Fit anatomical limb gaps',regionRefine);regionLabel.className='fit-camera-toggle';const directionBar=el('div',null,'fit-direction-bar');const directionLabel=label('Side reference direction',side);directionBar.append(directionLabel,sideHint);dialog.append(directionBar);controls.append(label('Reference pose',pose),label('Character height (cm)',height),cameraLabel,el('small','Optional: estimate slight yaw offsets for approximate orthographic views. Not perspective recovery.','fit-side-hint'),regionLabel,regionHint);const localLabel=label('Refine with local body sculpt · beta',localRefine),localHint=el('small','Optional. After realistic GNM fitting, adjust guarded local body regions only with improved overall coverage and no meaningful deterioration in any reference view. Does not reconstruct hidden anatomy; applying a local result enters Stylised mode.','fit-side-hint');localLabel.className='fit-camera-toggle';controls.append(localLabel,localHint,localSelection);updateLocalGroups();if(api.replaceLocal&&allowLocal)controls.append(el('small','Your previous local sculpt is preserved until Apply. This fits a fresh body from the underlying GNM coefficients; applying replaces the prior local sculpt. Undo restores it exactly. The initial outline/error refers to that underlying GNM body.','fit-side-hint'));if(!allowLocal){localLabel.hidden=localHint.hidden=localSample.hidden=true;localRefine.disabled=true}const focusLabel=label('Prioritise body silhouette',bodyFocus),focusHint=el('small','Reduce the influence of hair, headwear and shoes without deleting pixels. Shared bands are the default; Calibrate this view lets you override them and align actual crown, bare soles and horizontal midpoint. Enter actual barefoot height when known.','fit-side-hint');focusLabel.className='fit-camera-toggle';const focusBands=el('div',null,'fit-focus-bands');const upper=label('Hair / headwear',focusTop),lower=label('Shoes / feet',focusBottom);upper.append(focusTopText);lower.append(focusBottomText);focusBands.append(upper,lower,focusHint);controls.append(focusLabel,focusBands);focusLabel.hidden=!!artist;updateFocus();const layout=el('div',null,'physique-fit-main'),settings=el('section',null,'physique-fit-settings'),samples=el('div',null,'fit-samples');samples.append(sample,relaxed,multiSample,offsetSample,localSample,focusSample);settings.append(samples,referenceActions,addView,controls,status,progress,fitButton,review,preview,apply,applyStance,applyPhoto,close);layout.append(grid,settings);dialog.append(layout);
 if(artist){sample.textContent=artist.third?'Try known 35% + 25% artist sample':'Try known 62% artist sample';offsetSample.textContent='Try offset camera artist sample';for(const e of [relaxed,multiSample,localSample,focusSample,pose.parentElement,height.parentElement,regionLabel,regionHint,applyStance,applyPhoto])e.hidden=true;fitButton.textContent='Fit artist blend';apply.textContent='Use fitted blend strength'}
 function draw(v){
  const c=v.canvas,ctx=c.getContext('2d');c.width=280;c.height=320;ctx.fillStyle='#111820';ctx.fillRect(0,0,c.width,c.height);
  if(!v.pixels)return;
  const m=v.mask,w=v.pixels.width,h=v.pixels.height,scale=Math.min((c.width-16)/w,(c.height-16)/h),ox=(c.width-w*scale)/2,oy=(c.height-h*scale)/2;
  const registration=m&&alignmentForMask(m,viewGuides(v));
  function drawFocus(){const f=effectiveFocus(v);if(!f)return;ctx.save();ctx.fillStyle='#f0aa4b33';ctx.strokeStyle='#f0aa4b';ctx.setLineDash([4,3]);for(const [top,bottom] of [[m.y0,f.top?registration.crownY+registration.height*f.top/100:m.y0],[f.bottom?registration.soleY-registration.height*f.bottom/100:m.y1+1,m.y1+1]]){if(bottom<=top)continue;ctx.fillRect(ox,oy+top*scale,w*scale,(bottom-top)*scale);ctx.strokeRect(ox,oy+top*scale,w*scale,(bottom-top)*scale)}ctx.restore()}
  function drawGuides(){if(!m||!v.calibration?.showGuides())return;const a=registration;ctx.save();ctx.lineWidth=1.3;ctx.strokeStyle='#5ee2f5';ctx.fillStyle='#9becff';ctx.font='10px sans-serif';ctx.setLineDash([6,3]);for(const [name,y] of [['Crown',a.crownY],['Soles',a.soleY]]){ctx.beginPath();ctx.moveTo(ox,oy+y*scale);ctx.lineTo(ox+w*scale,oy+y*scale);ctx.stroke();ctx.fillText(name,ox+3,oy+y*scale-3)}ctx.beginPath();ctx.moveTo(ox+a.center*scale,oy+a.crownY*scale);ctx.lineTo(ox+a.center*scale,oy+a.soleY*scale);ctx.stroke();ctx.fillText('Centre',Math.min(c.width-39,ox+a.center*scale+3),oy+a.crownY*scale+11);ctx.restore()}

  const raw=el('canvas');raw.width=w;raw.height=h;const rc=raw.getContext('2d');
  if(!m||v.preview==='photo'){rc.putImageData(v.pixels,0,0);ctx.drawImage(raw,ox,oy,w*scale,h*scale);if(m){drawFocus();drawGuides()}return}
  const pixels=rc.createImageData(w,h);
  for(let i=0;i<m.mask.length;i++){
   const k=i*4;
   if(v.preview==='overlay'){
    const d=v.pixels.data,inside=m.mask[i],x=i%w,y=(i/w)|0,edge=inside&&(x===0||x===w-1||y===0||y===h-1||!m.mask[i-1]||!m.mask[i+1]||!m.mask[i-w]||!m.mask[i+w]);
    if(edge)pixels.data.set([94,244,159,255],k);
    else if(inside)pixels.data.set([Math.round(d[k]*.72+22),Math.round(d[k+1]*.72+66),Math.round(d[k+2]*.72+44),255],k);
    else pixels.data.set([Math.round(d[k]*.67),Math.round(d[k+1]*.67),Math.round(d[k+2]*.67),255],k);
   }else{const color=m.mask[i]?210:27;pixels.data.set([color,color,Math.min(255,color+10),255],k)}
  }
  rc.putImageData(pixels,0,0);ctx.drawImage(raw,ox,oy,w*scale,h*scale);drawFocus();drawGuides();
  if(!artist&&v.index===0&&regionRefine.checked&&v.preview==='overlay'){
   const colors={torso:'#67cdfa',rightArm:'#f0b16b',leftArm:'#e19cff',rightLeg:'#f0b16b',leftLeg:'#e19cff'},mid=registration.center;
   ctx.lineWidth=1.1;for(const r of constraints()){ctx.strokeStyle=colors[r.group];const y=oy+(registration.soleY-ROWS[r.row]*registration.height)*scale;ctx.beginPath();ctx.moveTo(ox+(mid+r.lo*registration.height)*scale,y);ctx.lineTo(ox+(mid+r.hi*registration.height)*scale,y);ctx.stroke()}
  }
  if(result&&v.enabled){
   const j=activeViews().indexOf(v),feat=result.fitFeatures.slice(j*ROWS.length*3,(j+1)*ROWS.length*3),base=result.initialFeatures.slice(j*ROWS.length*3,(j+1)*ROWS.length*3),mid=registration.center,flip=v.index===1&&sideDirection()==='left';
   for(const [arr,color] of [[base,'#f0b16b'],[feat,'#84e6ac']]){ctx.fillStyle=color;for(let i=0;i<ROWS.length;i++){const yy=oy+(registration.soleY-ROWS[i]*registration.height)*scale;for(const edge of [arr[i*3],arr[i*3+1]]){const xx=ox+(mid+(flip?-edge:edge)*registration.height)*scale;ctx.beginPath();ctx.arc(xx,yy,1.8,0,Math.PI*2);ctx.fill()}}}
  }
 }
 function setPreview(v,view){v.preview=view;v.toggle.textContent=view==='mask'?'View overlay':view==='overlay'?'View photo':'View silhouette';draw(v)}
 function describeMask(v){
  if(v.manual)return 'Silhouette ready · manually corrected. Check the full outline.';
  if(v.mask.alpha&&v.mask.tight)return 'Silhouette ready · tightly trimmed transparent PNG. Check the whole figure is present.';
  if(v.mask.method==='texture')return 'Silhouette ready · textured studio photo. Check the overlay; hair, clothing and shoes affect the outer shape.';
  if(v.mask.lowContrast)return 'Silhouette ready · low contrast, stable automatic tolerance. Check the overlay.';
  if(v.mask.method==='light'||v.mask.method==='dark')return 'Silhouette ready · '+v.mask.method+' figure on shaded background. Check the overlay.';
  return 'Silhouette ready · inspect the edges.';
 }
 function remask(v){
  v.mask=null;v.manual=false;v.toggle.disabled=true;v.edit.disabled=!v.pixels;v.autoReset.hidden=true;v.tolerance.disabled=v.mode.disabled=!v.pixels;
  if(v.pixels)try{
   v.mask=extractMask(v.pixels.data,v.pixels.width,v.pixels.height,+v.tolerance.value,v.mode.value);
   v.info.textContent=describeMask(v);
   v.toggle.disabled=false;
   if(v.mask.alpha)v.tolerance.disabled=v.mode.disabled=true;
  }catch(e){v.info.textContent=e.message+(v.mode.value==='auto'?' Try Textured studio photo for a patterned figure on a smooth backdrop, or edit the silhouette.':'')}
  setPreview(v,v.mask?.method==='texture'?'overlay':'mask');
 }
 for(const [index,name] of ['Front','Side','View 3','View 4'].entries()){
  const card=el('section',null,'physique-fit-card'),canvas=el('canvas'),info=el('p','Choose a complete '+name.toLowerCase()+' view.'),v={index,canvas,info,pixels:null,mask:null,serial:0,preview:'mask',enabled:index<2,card};card.hidden=!v.enabled;
  canvas.setAttribute('aria-label',name+' extracted silhouette');const picks=el('div',null,'fit-picks'),toggle=el('button','View overlay');toggle.disabled=true;toggle.onclick=()=>setPreview(v,v.preview==='mask'?'overlay':v.preview==='overlay'?'photo':'mask');v.toggle=toggle;
  const edit=el('button','Edit silhouette larger'),autoReset=el('button','Restore automatic mask');edit.setAttribute('aria-label','Edit '+name.toLowerCase()+' silhouette larger');edit.disabled=true;autoReset.hidden=true;v.edit=edit;v.autoReset=autoReset;
  edit.onclick=()=>{if(busy||pendingLoads||!v.pixels||closeEditor)return;closeEditor=openMaskEditor({name,pixels:v.pixels,mask:v.mask,onClose:()=>{closeEditor=null},onApply:m=>{if(closed)return;v.mask=m;v.manual=true;v.toggle.disabled=false;v.mode.disabled=v.tolerance.disabled=true;autoReset.hidden=false;v.info.textContent='Silhouette ready · manually corrected. Check the full outline.';setPreview(v,'overlay');invalidate();setStatus('Corrected '+name.toLowerCase()+' silhouette. Fit again.')}})};
  autoReset.onclick=()=>{if(busy||pendingLoads)return;remask(v);invalidate();setStatus('Automatic '+name.toLowerCase()+' silhouette restored.')};
  const tools=el('div',null,'fit-mask-tools');tools.append(toggle,edit,autoReset);card.append(el('h3',name+' reference'),canvas,tools,picks);
  for(const [source,accept] of [['Photos','image/*'],['Files',null]]){const input=el('input');input.type='file';if(accept)input.accept=accept;input.setAttribute('aria-label',name+' '+source);const l=el('label',name+' '+source,'fit-pick');l.append(input);picks.append(l);input.onchange=async()=>{const f=input.files?.[0];if(!f||closed||busy||!v.enabled)return;const token=++v.serial;pendingLoads++;syncAdd();invalidate();input.disabled=true;sample.disabled=relaxed.disabled=multiSample.disabled=offsetSample.disabled=localSample.disabled=focusSample.disabled=true;try{const px=await imagePixels(f);if(closed||v.serial!==token||!v.enabled)return;v.pixels=px;v.calibration?.setValues();remask(v);invalidate();setStatus('Review all reference silhouettes before fitting.')}catch(e){if(!closed&&v.serial===token){info.textContent=e.message}}finally{pendingLoads--;input.value='';input.disabled=busy;sample.disabled=relaxed.disabled=multiSample.disabled=offsetSample.disabled=localSample.disabled=focusSample.disabled=busy||pendingLoads>0;syncAdd();fitButton.disabled=busy||pendingLoads>0||!activeViews().every(v=>v.mask)}}}
  const tuning=el('div',null,'fit-view-tuning'),mode=el('select');mode.setAttribute('aria-label',name+' background method');mode.append(new Option('Auto','auto'),new Option('Plain background','plain'),new Option('Light figure · shaded','light'),new Option('Dark figure · shaded','dark'),new Option('Textured studio photo','texture'));mode.disabled=true;
  const tolerance=el('input');tolerance.type='range';tolerance.min=12;tolerance.max=105;tolerance.value=38;tolerance.setAttribute('aria-label',name+' background tolerance');tolerance.disabled=true;v.mode=mode;v.tolerance=tolerance;
  const change=()=>{remask(v);invalidate();setStatus('Check that all masks contain only the complete figure.')};
  mode.onchange=change;tolerance.oninput=change;tuning.append(label('Background',mode),label('Tolerance',tolerance));
  if(index>=2){
   const angles=el('select');angles.setAttribute('aria-label',name+' angle preset');
   angles.append(new Option('Front 3/4 · facing right','45'),new Option('Front 3/4 · facing left','-45'),new Option('Rear 3/4 · facing right','135'),new Option('Rear 3/4 · facing left','-135'),new Option('Rear','180'),new Option('Custom angle','custom'));angles.value=index===2?'45':'-45';
   const yaw=el('input');yaw.type='range';yaw.min=-180;yaw.max=180;yaw.step=1;yaw.value=angles.value;yaw.setAttribute('aria-label',name+' camera angle');const angleText=el('span','Camera angle '+yaw.value+'°');const yawLabel=label('',yaw);yawLabel.prepend(angleText);v.yaw=yaw;v.angles=angles;v.angleText=angleText;
   const angleChange=()=>{angleText.textContent='Camera angle '+yaw.value+'°';invalidate();setStatus('Extra view angle changed. Fit again.')};
   angles.onchange=()=>{if(angles.value!=='custom'){yaw.value=angles.value;angleChange()}};yaw.oninput=()=>{angles.value='custom';angleChange()};
   const remove=el('button','Remove '+name.toLowerCase());remove.onclick=()=>{if(busy||pendingLoads)return;clearExtra(v);invalidate();syncAdd();setStatus('Extra reference removed.')};v.remove=remove;
   tuning.prepend(label('Camera preset',angles),yawLabel,remove);
  }
  if(!artist){
   v.calibration=createViewCalibration({name,canvas,getMask:()=>v.mask,sharedFocus:focus,onChange:()=>{invalidate();setStatus(name+' calibration changed. Fit again.')},onDraw:()=>draw(v)});card.append(v.calibration.element);
  }
  card.append(tuning,info);grid.append(card);views.push(v);draw(v);
 }
 function clearExtra(v){v.enabled=false;v.card.hidden=true;v.pixels=null;v.mask=null;v.calibration?.setValues();v.manual=false;v.serial++;v.info.textContent='Choose an extra turnaround view.';v.mode.value='auto';v.tolerance.value=38;v.angles.value=v.index===2?'45':'-45';v.yaw.value=v.angles.value;v.angleText.textContent='Camera angle '+v.yaw.value+'°';remask(v)}
 function syncAdd(){for(const v of views)v.calibration?.updateDisabled(!busy&&!pendingLoads&&!!v.mask);for(const input of sheetInputs)input.disabled=busy||pendingLoads>0;saveRefs.disabled=busy||pendingLoads>0||!activeViews().some(v=>v.pixels);openRefs.disabled=busy||pendingLoads>0;addView.disabled=busy||pendingLoads>0||activeViews().length>=4;addView.textContent=activeViews().length>=4?'Four reference slots':'＋ Add reference view'}
 function settingsForReferences(){return {pose:pose.value,side:side.value,height:+height.value,refineCamera:cameraRefine.checked,regionRefine:regionRefine.checked,...(localRefine.checked&&allowLocal?{localRefine:true}:{}),...(allowLocal&&localGroups()?{localRegions:localGroups()}:{}),...(focus()?{focus:focus()}:{})}}
 function recordsForReferences(){return activeViews().map(v=>({index:v.index,pixels:v.pixels,mask:v.mask,manual:!!v.manual,...(viewGuides(v)?{guides:viewGuides(v)}:{}),...(!artist&&v.calibration?.focusOverride()!=null?{focusOverride:v.calibration.focusOverride()}:{}),mode:v.mode.value,tolerance:+v.tolerance.value,...(v.index>=2?{angle:+v.yaw.value}:{})}))}
 function restoreButtons(wasReady){setBusy(false);if(wasReady&&result){apply.disabled=applyStance.disabled=applyPhoto.disabled=preview.disabled=false}}
 saveRefs.onclick=async()=>{
  if(busy||pendingLoads||!activeViews().some(v=>v.pixels))return;
  const ready=!apply.disabled;setBusy(true);setStatus('Packing your private reference images and masks locally…');
  try{const blob=await encodeReferenceSet(settingsForReferences(),recordsForReferences());if(closed)return;api.downloadReferences(blob);setStatus('Reference set saved to Files. Photos, masks and angles retained; your character project is separate.')}
  catch(e){if(!closed)setStatus(e.message)}
  finally{if(!closed)restoreButtons(ready)}
 };
 openRefs.onchange=async()=>{
  const file=openRefs.files?.[0];if(!file||busy||pendingLoads)return;
  const ready=!apply.disabled;setBusy(true);setStatus('Reading saved reference set…');
  try{
   const pack=await readReferenceSet(file);if(closed)return;
   // The entire file has validated before any reference is replaced.
   for(const v of views){if(v.index>=2)clearExtra(v);else{v.pixels=null;v.calibration?.setValues();remask(v);v.info.textContent='Choose a complete reference.'}}
   pose.value=pack.config.pose;side.value=pack.config.side;height.value=pack.config.height;cameraRefine.checked=pack.config.refineCamera;regionRefine.checked=pack.config.regionRefine;localRefine.checked=allowLocal&&pack.config.localRefine===true;resetLocalGroups(pack.config.localRegions);bodyFocus.checked=!artist&&!!pack.config.focus;focusTop.value=pack.config.focus?.top??20;focusBottom.value=pack.config.focus?.bottom??12;
   for(const item of pack.views){
    const v=views[item.index];v.enabled=true;v.card.hidden=false;v.pixels=item.pixels?new ImageData(item.pixels.data,item.pixels.width,item.pixels.height):null;
    v.mode.value=item.mode;v.tolerance.value=item.tolerance;v.manual=item.manual;v.mask=item.mask;v.calibration?.setValues(item);
    if(v.index>=2){v.yaw.value=item.angle;v.angles.value='custom';v.angleText.textContent='Camera angle '+v.yaw.value+'°'}
    v.edit.disabled=!v.pixels;v.toggle.disabled=!v.mask;v.autoReset.hidden=!v.manual;
    v.info.textContent=v.mask?describeMask(v):v.pixels?'Reference loaded; choose a background method or edit silhouette to make a mask.':'Choose a reference image.';
    setPreview(v,v.manual||v.mask?.method==='texture'?'overlay':'mask');
   }
   invalidate();setStatus('Reference set restored, including masks and calibration. Fit again when ready.');
  }catch(e){if(!closed)setStatus(e.message+' Previous references kept.')}
  finally{if(!closed){openRefs.value='';restoreButtons(ready)}}
 };
 addView.onclick=()=>{if(busy||pendingLoads)return;const v=views.find(v=>!v.enabled);if(!v)return;v.enabled=true;v.card.hidden=false;syncAdd();invalidate();setStatus('Choose the additional complete view and its approximate camera angle.')};
  async function loadSample(name){if(busy||closed||pendingLoads)return;setStatus('Loading local turnaround sample…');for(const v of views.slice(2))clearExtra(v);syncAdd();pendingLoads++;syncAdd();invalidate();sample.disabled=relaxed.disabled=multiSample.disabled=offsetSample.disabled=localSample.disabled=focusSample.disabled=true;const tokens=views.map(v=>++v.serial);try{const r=await fetch(new URL('./assets/'+name,import.meta.url));if(!r.ok)throw Error('Sample turnaround unavailable.');const p=await r.json();if(p.format!=='PoseLab sample turnaround')throw Error('Invalid sample turnaround.');const extra=p.extra??[];if(!Array.isArray(extra)||extra.length>2||!extra.every(x=>Number.isFinite(x.angle)&&x.angle>=-180&&x.angle<=180&&typeof x.image==='string'))throw Error('Invalid calibrated sample views.');const decoded=await Promise.all([p.front,p.side,...extra.map(x=>x.image)].map(async src=>{const bytes=Uint8Array.from(atob(src),c=>c.charCodeAt(0));return imagePixels(new Blob([bytes],{type:'image/png'}))}));if(closed||views.some((v,i)=>v.serial!==tokens[i]))return;pose.value=p.pose;side.value=name==='physique-reference-focus.json'?'right':'auto';cameraRefine.checked=name==='physique-reference-offset.json';regionRefine.checked=false;localRefine.checked=allowLocal&&name==='physique-reference-local.json';resetLocalGroups();bodyFocus.checked=!artist&&name==='physique-reference-focus.json';focusTop.value=bodyFocus.checked?21:20;focusBottom.value=bodyFocus.checked?15:12;height.value=p.height;for(let i=0;i<decoded.length;i++){const v=views[i];v.enabled=true;v.card.hidden=false;v.pixels=decoded[i];v.calibration?.setValues();v.tolerance.value=38;v.mode.value='auto';if(i>=2){v.yaw.value=extra[i-2].angle;v.angles.value='custom';v.angleText.textContent='Camera angle '+v.yaw.value+'°'}remask(v)}invalidate();setStatus(name==='physique-reference-local.json'?'Sample: genuine GNM with guarded local sculpt edits. Local refinement enabled for this controlled test.':name==='physique-reference-focus.json'?'Sample: genuine rendered GNM with synthetic hair/footwear outline obstructions. Body priority enabled. Uncheck it and refit to compare.':'Sample: independently rendered original GNM figure with a different physique. Fit it, then try your own turnarounds.')}catch(e){if(!closed)setStatus(e.message)}finally{pendingLoads--;sample.disabled=relaxed.disabled=multiSample.disabled=offsetSample.disabled=localSample.disabled=focusSample.disabled=busy||pendingLoads>0;syncAdd();fitButton.disabled=busy||pendingLoads>0||!activeViews().every(v=>v.mask)}}
 async function loadArtistSample(offset=false){
  if(!artist||busy||closed||pendingLoads)return;
  invalidate();setBusy(true);setStatus('Rendering controlled artist sample locally…');const token=++generation;
  try{worker=new Worker(new URL('./physique-fit-worker.js?v=P62.0',import.meta.url),{type:'module'});worker.onmessage=e=>{if(closed||token!==generation)return;worker?.terminate();worker=null;setBusy(false);
   const d=e.data;if(d.error){setStatus(d.error);return}if(!d.samples||d.samples.length!==2){setStatus('No sample returned.');return}
   for(const v of views.slice(2))clearExtra(v);
   for(let i=0;i<2;i++){const v=views[i],p=d.samples[i];v.enabled=true;v.card.hidden=false;v.pixels=new ImageData(p.data,p.width,p.height);v.serial++;remask(v)}
   side.value='right';cameraRefine.checked=offset;syncAdd();invalidate();setStatus((offset?'Controlled sample: offset cameras 12° / 79°. ':'Controlled sample: ')+(artist.third?'Exact 35% imported + 25% additional sculpt.':'Exact 62% artist blend.'));
  };worker.onerror=e=>{if(closed||token!==generation)return;worker?.terminate();worker=null;setBusy(false);setStatus(e.message)};worker.postMessage({artist,artistSample:true,artistSampleOffset:offset})}
  catch(e){worker?.terminate();worker=null;setBusy(false);setStatus(e.message)}
 }
 sample.onclick=()=>artist?loadArtistSample():loadSample('physique-reference-sample.json');relaxed.onclick=()=>loadSample('physique-reference-relaxed.json');multiSample.onclick=()=>loadSample('physique-reference-multi.json');offsetSample.onclick=()=>artist?loadArtistSample(true):loadSample('physique-reference-offset.json');localSample.onclick=()=>loadSample('physique-reference-local.json');focusSample.onclick=()=>loadSample('physique-reference-focus.json');
 for(const c of [pose,side,height,cameraRefine,regionRefine,localRefine,bodyFocus])c.onchange=()=>{invalidate();setStatus('Reference settings changed. Fit again.')};
 for(const c of [focusTop,focusBottom])c.oninput=()=>{invalidate();setStatus('Confidence bands changed. Fit again.')};
 function setBusy(on){busy=on;review.disabled=on||!result?.comparison;sample.disabled=relaxed.disabled=multiSample.disabled=offsetSample.disabled=localSample.disabled=focusSample.disabled=on;for(const c of dialog.querySelectorAll('input,select'))c.disabled=on;localRefine.disabled=on||!allowLocal;updateLocalGroups();bodyFocus.disabled=on||!!artist;updateFocus();for(const v of views){v.mode.disabled=v.tolerance.disabled=on||!v.pixels||!!v.mask?.alpha||!!v.manual;v.edit.disabled=on||!v.pixels;v.autoReset.disabled=on;v.calibration?.updateDisabled(!on&&!pendingLoads&&!!v.mask);if(v.remove)v.remove.disabled=on;}syncAdd();updateRegionHint();fitButton.disabled=on||pendingLoads>0||!activeViews().every(v=>v.mask);progress.hidden=!on;close.textContent=on?'Cancel fit':'Close';apply.disabled=applyStance.disabled=applyPhoto.disabled=preview.disabled=true}
 function finish(){if(closed)return;closed=true;generation++;worker?.terminate();closeEditor?.();closeComparison?.();dialog.remove();api.closed?.()}
 dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});close.onclick=finish;
 fitButton.onclick=()=>{
  if(busy||pendingLoads||!activeViews().every(v=>v.mask))return;
  const cm=+height.value;if(!Number.isFinite(cm)||cm<60||cm>260){setStatus('Enter a character height between 60 and 260 cm.');return}
  const direction=sideDirection();if(!direction){setStatus('Side direction uncertain. Choose Facing left or Facing right at the top.');side.focus({preventScroll:true});return}
  const anatomical=!artist&&regionRefine.checked&&constraints().length>=12?constraints():[],extra=activeViews().slice(2),extraAngles=extra.map(v=>+v.yaw.value),requestedFocus=fitFocus(),registered=activeViews().some(v=>viewGuides(v)),target=[...maskFeatures(views[0].mask,false,viewGuides(views[0])),...maskFeatures(views[1].mask,direction==='left',viewGuides(views[1])),...extra.flatMap(v=>maskFeatures(v.mask,false,viewGuides(v))),cm/100*.7];
  invalidate();setBusy(true);setStatus(artist?'Preparing local artist blend fit…':'Preparing local GNM fit…');progress.removeAttribute('value');let token=++generation;const timing=deviceProfile.begin('Match Physique',artist?'Artist palette':requestedFocus?'Body priority':allowLocal&&localRefine.checked?'Local refinement':'Calibrated '+activeViews().length+' views');
  function done(){worker?.terminate();worker=null;setBusy(false)}
  try{worker=new Worker(new URL('./physique-fit-worker.js?v=P62.0',import.meta.url),{type:'module'});
  worker.onmessage=e=>{if(closed||token!==generation)return;const d=e.data;if(d.stage){setStatus(d.stage);if(Number.isFinite(d.progress))progress.value=d.progress;return}
   done();deviceProfile.end(timing,!!d.result&&!d.error);if(d.error){setStatus(d.error);return}if(!d.result){setStatus('No fit result returned.');return}
   result=d.result;review.disabled=!result.comparison;for(const v of views)setPreview(v,'mask');const before=result.shapeRMSBefore,after=result.shapeRMSAfter,valid=Number.isFinite(after)&&after<.025&&(!result.viewRMSAfter||result.viewRMSAfter.every(x=>x<.035))&&(result.regionRMS===null||result.regionRMS===undefined||result.regionRMS<.027)&&result.heightError<.075&&(after<before*.95||before<.008)&&(!artist||result.fullOverlapAfter?.every(x=>x>=.70))&&(!(result.focus||result.registered)||((result.fullShapeRMSAfter??after)<.06&&result.focusOverlapAfter?.every((v,i)=>v>=.70&&v>=result.focusOverlapBefore[i]-.01)&&result.focusOverlapAfter.reduce((a,b)=>a+b,0)>=result.focusOverlapBefore.reduce((a,b)=>a+b,0)-.001));
   if(artist)setStatus('Artist blend '+Math.round(result.artistStrength*100)+'%'+(artist.third?' + '+Math.round(result.artistThirdStrength*100)+'%':'')+' · silhouette error '+(before*100).toFixed(2)+'% → '+(after*100).toFixed(2)+'% of height. '+(result.fullOverlapAfter?'Full overlap '+result.fullOverlapAfter.map(x=>(x*100).toFixed(1)+'%').join(' / ')+'. ':'')+(result.cameraAngles?' Estimated yaw '+result.cameraAngles.map(x=>Math.round(x)+'°').join(' / ')+'. ':'')+(valid?'Review before taking the strength into the preview.':'Poor or out-of-range fit; current blend kept. Full overlap must reach 70% in each view.'));
   else setStatus('Silhouette error '+(before*100).toFixed(2)+'% → '+(after*100).toFixed(2)+'% of height · height residual '+(result.heightError*100).toFixed(1)+' cm. Amber: initial; green: fitted outlines. '+(result.referenceStance?' Reference stance estimated (does not change your body pose). ':' ')+(result.viewRMSAfter?.length>2?' View residuals: '+result.viewRMSAfter.map((x,i)=>activeViews()[i].index<2?(i===0?'Front ':'Side ')+(x*100).toFixed(2)+'%':'View '+(activeViews()[i].index+1)+' '+(x*100).toFixed(2)+'%').join(' · ')+'. ':'')+(Number.isFinite(result.regionRMS)?' Anatomical interval error '+(result.regionRMS*100).toFixed(2)+'%. ':'')+(result.cameraAngles?' Estimated camera yaw: '+result.cameraAngles.map((a,i)=>Math.round(i===1&&direction==='left'?a-180:a)+'°').join(' / ')+'. ':'')+(valid?'Review before applying.':'Poor or out-of-range fit; existing shape kept. Check view angles, use clearer aligned turnarounds or a closer starting physique.'));
   if(result.focus)setStatus(status.textContent+' Body-priority weighted residual above. Original masks are unchanged. Full outline residual '+(result.fullShapeRMSBefore*100).toFixed(2)+'% → '+(result.fullShapeRMSAfter*100).toFixed(2)+'%. '+(result.focusOverlapAfter?'Confidence-weighted coverage '+result.focusOverlapAfter.map(x=>(x*100).toFixed(1)+'%').join(' / ')+'. ':''));
   if(result.registered)setStatus(status.textContent+' Edited crown / sole / centre registration used. Original photo pixels retained. '+(!result.focus&&result.focusOverlapAfter?'Registered full coverage '+result.focusOverlapAfter.map(x=>(x*100).toFixed(1)+'%').join(' / ')+'. ':''));
   if(result.localRefinement){const l=result.localRefinement;setStatus(status.textContent+(l.applied?' Local refinement improved realistic fit '+(100*l.before).toFixed(2)+'% → '+(100*l.after).toFixed(2)+'% and full silhouette overlap '+l.overlapAfter.map(x=>(100*x).toFixed(1)+'%').join(' / ')+'. Applying enters Stylised mode.':' '+l.reason)+(l.regions?' Attempted local regions: '+localRegionNames(l.regions)+'. Unselected local fields kept unchanged.':''))}
   if(result.comparisonError)setStatus(status.textContent+' Full silhouette comparison unavailable: '+result.comparisonError);
   apply.disabled=applyStance.disabled=applyPhoto.disabled=preview.disabled=!valid;
  };worker.onerror=()=>{if(!closed&&token===generation){done();deviceProfile.end(timing,false);setStatus('Physique worker failed; existing shape kept. Try again.')}};
  const frames=activeViews().map(v=>({w:v.pixels.width,h:v.pixels.height,x0:v.mask.x0,x1:v.mask.x1,y0:v.mask.y0,y1:v.mask.y1,height:v.mask.height,flip:v.index===1&&direction==='left',...(viewGuides(v)?{guides:viewGuides(v)}:{})}));
  worker.postMessage({target,pose:pose.value,identity:artist?[]:Array.from(api.identity),extraAngles,refineCamera:cameraRefine.checked,regions:anatomical,frames,...(allowLocal&&localRefine.checked?{localRefine:true,localRegions:localGroups()}:{}),...((requestedFocus||registered||allowLocal&&localRefine.checked)?{focus:requestedFocus,referenceMasks:activeViews().map(v=>v.mask.mask)}:{}),...(artist?{artist,artistMasks:activeViews().map(v=>v.mask.mask)}:{})});
  }catch(e){done();deviceProfile.end(timing,false);setStatus(e.message)}
 };
 preview.onclick=()=>{
  if(preview.disabled||!result||artist||busy||closed||pendingLoads||closeEditor||closeComparison)return;
  const identity=setLocalShape(Float32Array.from(result.identity),result.localShape),scroll=dialog.scrollTop;
  try{
   api.preview(identity,{onCancel:()=>{if(!closed){dialog.showModal();dialog.scrollTop=scroll}},onApply:finish});
   dialog.close();
  }catch(e){setStatus(e.message)}
 };
 apply.onclick=()=>{if(apply.disabled||!result)return;if(artist){const strength=result.artistStrength,thirdStrength=result.artistThirdStrength;finish();api.applyArtist(strength,thirdStrength);return}const identity=setLocalShape(Float32Array.from(result.identity),result.localShape);finish();api.apply(identity)};
 applyStance.onclick=()=>{if(applyStance.disabled||!result)return;const identity=setLocalShape(Float32Array.from(result.identity),result.localShape),referencePose=pose.value,stance=result.referenceStance?.slice()??null;finish();api.applyStance(identity,referencePose,stance)};
 applyPhoto.onclick=()=>{
  if(applyPhoto.disabled||!result||!views[0].pixels)return;const identity=setLocalShape(Float32Array.from(result.identity),result.localShape),px=views[0].pixels,c=el('canvas');c.width=px.width;c.height=px.height;c.getContext('2d').putImageData(px,0,0);setBusy(true);setStatus('Preparing your front reference for Photo pose…');
  c.toBlob(blob=>{c.width=c.height=1;if(closed)return;if(!blob){setBusy(false);setStatus('Could not prepare the reference. Try Apply fitted physique instead.');apply.disabled=applyStance.disabled=applyPhoto.disabled=preview.disabled=false;return}finish();api.applyAndPhoto(identity,blob)},'image/png');
 };

 document.body.append(dialog);dialog.showModal();
}
