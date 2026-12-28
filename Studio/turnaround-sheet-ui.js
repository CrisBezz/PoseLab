import {cropPixels,cropDragKind,dragCrop} from './turnaround-sheet.js?v=P44.0';
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
const defaultNames=['Front','Side','View 3','View 4'],colors=['#67cdfa','#f4bb69','#d7a0ff','#86e4ac','#ff8ca8'];
export function openTurnaroundSheet({pixels,onApply,onClose,names=defaultNames,maxSize=768,heading='Split turnaround sheet',instructions='Drag around each full figure using finger or Pencil. Assign Front, Side and optional other views. Leave a little background or use an already transparent crop; only assigned slots will change.'}){
 if(!Array.isArray(names)||!names.length||names.length>5)throw Error('Choose one to five reference slots.');
 const d=el('dialog',null,'turnaround-sheet-dialog'),c=el('canvas'),source=el('canvas');c.width=source.width=pixels.width;c.height=source.height=pixels.height;
 source.getContext('2d').putImageData(pixels,0,0);c.setAttribute('aria-label','Draw a reference crop on the turnaround sheet');
 const selection=el('select');selection.setAttribute('aria-label','Assign crop to reference');for(let i=0;i<names.length;i++)selection.append(new Option(names[i],i));
 const tools=el('div',null,'turnaround-sheet-controls'),assign=el('button','Assign crop','accent'),remove=el('button','Remove selected crop'),reset=el('button','Reset crop edit'),apply=el('button','Use selected references','accent'),cancel=el('button','Cancel'),info=el('p','Draw a rectangle. Drag inside to move it or drag its edges and corners to refine. Assign crop to keep it.','sheet-info'),counter=el('p',null,'sheet-info'),stage=el('div',null,'sheet-stage');
 const slots=new Map();let draft=null,gesture=null,pointer=null,closed=false;
 const ctx=c.getContext('2d'),slot=()=>+selection.value;
 const copy=r=>r?{...r}:null,same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h,dirty=()=>!!draft&&!same(draft,slots.get(slot()));
 const cursors={draw:'crosshair',move:'move',n:'ns-resize',s:'ns-resize',e:'ew-resize',w:'ew-resize',nw:'nwse-resize',se:'nwse-resize',ne:'nesw-resize',sw:'nesw-resize'};
 function render(){
  ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#121a22';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,0,0);
  const sc=Math.max(1,pixels.width/Math.max(1,c.clientWidth));ctx.lineWidth=2.5*sc;ctx.font='bold '+Math.round(15*sc)+'px sans-serif';
  function rectangle(r,color,label,dashed=false){ctx.strokeStyle=color;ctx.setLineDash(dashed?[8*sc,5*sc]:[]);ctx.strokeRect(r.x+sc,r.y+sc,r.w-2*sc,r.h-2*sc);ctx.setLineDash([]);const tw=ctx.measureText(label).width+12*sc;ctx.fillStyle=color;ctx.fillRect(r.x,r.y,tw,24*sc);ctx.fillStyle='#121a22';ctx.fillText(label,r.x+6*sc,r.y+17*sc)}
  for(const [i,r] of slots)if(!draft||i!==slot())rectangle(r,colors[i],names[i]);
  if(draft){
   rectangle(draft,'#ffffff',names[slot()]+' crop',true);
   const xs=[draft.x,draft.x+draft.w/2,draft.x+draft.w],ys=[draft.y,draft.y+draft.h/2,draft.y+draft.h];
   const radius=Math.min(5*sc,draft.w/5,draft.h/5);ctx.lineWidth=1.5*sc;ctx.fillStyle='#ffcf7d';ctx.strokeStyle='#121a22';
   for(let iy=0;iy<3;iy++)for(let ix=0;ix<3;ix++){if(ix===1&&iy===1)continue;ctx.beginPath();ctx.arc(xs[ix],ys[iy],radius,0,Math.PI*2);ctx.fill();ctx.stroke()}
  }
  selection.disabled=!!gesture;assign.disabled=!dirty()||!!gesture;remove.disabled=!slots.has(slot())||!!gesture;reset.disabled=!dirty()||!!gesture;apply.disabled=!slots.size||dirty()||!!gesture;
  const ready=slots.size?Array.from(slots.keys()).sort().map(i=>names[i]).join(' · ')+' ready':'No reference crops assigned';
  counter.textContent=ready+(dirty()?' · '+names[slot()]+' crop has unassigned edits':'');
 }
 function point(e){const r=c.getBoundingClientRect();return {x:Math.min(c.width,Math.max(0,(e.clientX-r.left)*c.width/r.width)),y:Math.min(c.height,Math.max(0,(e.clientY-r.top)*c.height/r.height))}}
 function hit(p){const r=c.getBoundingClientRect();return cropDragKind(draft,p,14*c.width/Math.max(1,r.width),14*c.height/Math.max(1,r.height))}
 c.addEventListener('pointerdown',e=>{
  if(pointer!==null||e.button!==0)return;e.preventDefault();pointer=e.pointerId;
  const start=point(e),kind=hit(start);gesture={start,kind,before:copy(draft),clientX:e.clientX,clientY:e.clientY};c.style.cursor=cursors[kind];c.setPointerCapture?.(pointer);render();
 });
 c.addEventListener('pointermove',e=>{
  const p=point(e);if(pointer===null){c.style.cursor=cursors[hit(p)];return}if(pointer!==e.pointerId||!gesture)return;e.preventDefault();
  const {kind,before,start}=gesture;draft=dragCrop(kind,before,start,p,c.width,c.height)||copy(before);render();
 });
 c.addEventListener('pointerup',e=>{
  if(pointer!==e.pointerId||!gesture)return;e.preventDefault();const {kind,before,start,clientX,clientY}=gesture,p=point(e);
  const tap=kind==='draw'&&Math.hypot(e.clientX-clientX,e.clientY-clientY)<5;
  draft=tap?copy(before):(dragCrop(kind,before,start,p,c.width,c.height)||copy(before));gesture=null;pointer=null;
  if(tap&&!dirty()){
   const selected=Array.from(slots.entries()).reverse().find(([,r])=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h);
   if(selected){selection.value=selected[0];draft=copy(selected[1]);info.textContent=names[slot()]+' crop selected. Refine using its handles, then Assign crop.'}
  }
  c.style.cursor=cursors[hit(p)];render();
 });
 for(const event of ['pointercancel','lostpointercapture'])c.addEventListener(event,e=>{if(pointer===e.pointerId&&gesture){draft=gesture.before;gesture=null;pointer=null;c.style.cursor='crosshair';render()}});
 assign.onclick=()=>{
  if(!draft||gesture)return;const i=slot(),editing=slots.has(i);slots.set(i,copy(draft));
  info.textContent=names[i]+' assigned. Tap an assigned crop or choose its view to refine it again.';
  const next=names.findIndex((_,i)=>!slots.has(i));if(!editing&&next>=0){selection.value=next;draft=null}else draft=copy(slots.get(i));render();
 };
 selection.onchange=()=>{if(gesture)return;draft=copy(slots.get(slot()));render()};
 reset.onclick=()=>{draft=copy(slots.get(slot()));render()};
 remove.onclick=()=>{slots.delete(slot());draft=null;render()};
 function finish(){if(closed)return;closed=true;observer.disconnect();d.remove();onClose?.()}
 cancel.onclick=finish;d.addEventListener('cancel',e=>{e.preventDefault();finish()});
 apply.onclick=()=>{if(!slots.size||dirty()||gesture)return;try{const out=Array.from(slots.entries()).map(([index,r])=>{const crop=cropPixels(pixels,r),raw=el('canvas');raw.width=crop.width;raw.height=crop.height;raw.getContext('2d').putImageData(new ImageData(crop.data,crop.width,crop.height),0,0);const scale=Math.min(1,maxSize/Math.max(crop.width,crop.height)),final=el('canvas');final.width=Math.round(crop.width*scale);final.height=Math.round(crop.height*scale);const fc=final.getContext('2d');fc.drawImage(raw,0,0,final.width,final.height);return {index,pixels:fc.getImageData(0,0,final.width,final.height)}});onApply(out);finish()}catch(e){info.textContent=e.message}};
 tools.append(selection,assign,reset,remove,cancel,apply);stage.append(c);d.append(el('h2',heading),el('p',instructions),tools,info,stage,counter);document.body.append(d);const observer=new ResizeObserver(render);observer.observe(c);d.showModal();render();return finish;
}
