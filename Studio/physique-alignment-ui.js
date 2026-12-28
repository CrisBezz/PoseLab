// One view owns its calibration. The guide offsets never rewrite source RGBA or
// mask pixels. Sliders are keyboard/touch accessible; visible guides can also
// be dragged directly while this card's calibration editor is open.
import {validateAlignmentGuides,alignmentForMask} from './physique-alignment.js?v=P60.0';
import {validateFitFocus} from './physique-focus.js?v=P60.0';
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
export function createViewCalibration({name,canvas,getMask,sharedFocus,onChange,onDraw}){
 const details=el('details',null,'fit-view-calibration');details.append(el('summary','Calibrate this view'));
 const note=el('small','Cyan guides: actual crown (not hair/hat), bare soles and midpoint of the body silhouette. Move sliders or drag a guide. Use actual barefoot height above.','fit-side-hint');
 const row=el('div',null,'fit-guide-sliders'),fields={};
 function makeSlider(key,label,min,max,value,container){
  const lab=el('label',label),input=el('input'),readout=el('span');input.type='range';input.min=min;input.max=max;input.step=1;input.value=value;input.setAttribute('aria-label',name+' '+(key==='top'?'upper confidence band':key==='bottom'?'lower confidence band':label));
  lab.append(input,readout);container.append(lab);const field={input,readout};fields[key]=field;
  input.oninput=()=>{sync();onChange()};
 }
 makeSlider('crown','Crown guide',0,20,0,row);makeSlider('sole','Sole guide',0,20,0,row);makeSlider('centre','Centre guide',-25,25,0,row);
 const override=el('input');override.type='checkbox';override.setAttribute('aria-label',name+' custom confidence bands');
 const overLabel=el('label','Use custom confidence bands for this view','fit-camera-toggle');overLabel.append(override);
 const bands=el('div',null,'fit-focus-bands');makeSlider('top','Hair confidence band',0,25,20,bands);makeSlider('bottom','Footwear confidence band',0,20,12,bands);
 const reset=el('button','Reset this view calibration','fit-guide-reset');reset.type='button';const explain=el('small','Custom bands override the shared setting, including 0% / 0% for an unobstructed view. Amber bands affect fitting weight, not the original photo.','fit-side-hint');bands.append(explain);details.append(note,row,overLabel,bands,reset);
 let enabled=false,drag=null;
 const value=k=>+fields[k].input.value;
 const guideValues=()=>({crown:value('crown'),sole:value('sole'),centre:value('centre')});
 const guideSetting=()=>validateAlignmentGuides(guideValues());
 const overrideValue=()=>override.checked?{top:value('top'),bottom:value('bottom')}:null;
 function sync(){
  for(const [k,f] of Object.entries(fields)){const n=value(k);f.readout.textContent=(k==='centre'&&n>0?'+':'')+n+'%';f.input.disabled=!enabled||(['top','bottom'].includes(k)&&!override.checked)}
  bands.hidden=!override.checked;override.disabled=reset.disabled=!enabled;canvas.style.touchAction=details.open&&enabled?'none':'';
 }
 override.onchange=()=>{if(override.checked){const base=sharedFocus();fields.top.input.value=base?.top??20;fields.bottom.input.value=base?.bottom??12}sync();onChange()};
 function setValues(record={}){
  const g=validateAlignmentGuides(record.guides),f=record.focusOverride==null?null:validateFitFocus(record.focusOverride)??{top:0,bottom:0};
  fields.crown.input.value=g?.crown??0;fields.sole.input.value=g?.sole??0;fields.centre.input.value=g?.centre??0;fields.top.input.value=f?.top??20;fields.bottom.input.value=f?.bottom??12;override.checked=!!f;sync();
 }
 reset.onclick=()=>{setValues();onChange()};
 details.ontoggle=()=>{sync();onDraw()};
 function point(event,m){
  const rect=canvas.getBoundingClientRect(),displayScale=Math.min(rect.width/canvas.width,rect.height/canvas.height),x=(event.clientX-rect.left-(rect.width-canvas.width*displayScale)/2)/displayScale,y=(event.clientY-rect.top-(rect.height-canvas.height*displayScale)/2)/displayScale,scale=Math.min((canvas.width-16)/m.w,(canvas.height-16)/m.h),ox=(canvas.width-m.w*scale)/2,oy=(canvas.height-m.h*scale)/2;
  return {x:(x-ox)/scale,y:(y-oy)/scale,scale,tol:14/displayScale/scale};
 }
 canvas.addEventListener('pointerdown',e=>{
  const m=getMask();if(!enabled||!details.open||!m||drag||e.button>0)return;
  const p=point(e,m),g=alignmentForMask(m,guideSetting());const choices=[['crown',Math.abs(p.y-g.crownY)],['sole',Math.abs(p.y-g.soleY)],['centre',Math.abs(p.x-g.center)]].sort((a,b)=>a[1]-b[1]);if(choices[0][1]>p.tol)return;
  drag={pointer:e.pointerId,key:choices[0][0]};canvas.setPointerCapture(e.pointerId);e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{
  if(drag?.pointer!==e.pointerId)return;const m=getMask();if(!m||!enabled)return;
  const p=point(e,m),key=drag.key,f=fields[key].input,guess=key==='crown'?100*(p.y-m.y0)/m.height:key==='sole'?100*(m.y1+1-p.y)/m.height:100*(p.x-(m.x0+m.x1+1)/2)/(m.x1-m.x0+1);
  const next=Math.max(+f.min,Math.min(+f.max,Math.round(guess)));if(next!==+f.value){f.value=next;sync();onChange()}e.preventDefault();
 });
 function stop(e){if(drag?.pointer===e.pointerId){drag=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)}}
 canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);canvas.addEventListener('lostpointercapture',e=>{if(drag?.pointer===e.pointerId)drag=null});
 sync();
 return {element:details,guides:guideSetting,focusOverride:overrideValue,showGuides:()=>details.open||!!guideSetting(),setValues,updateDisabled:on=>{enabled=!!on;sync()}};
}
